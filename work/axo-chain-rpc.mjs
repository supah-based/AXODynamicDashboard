import {publicSources} from './axo-source-cache.mjs';
import {chainAddress} from './axo-chain-api.mjs';
import {exactAmount} from './axo-portfolio-api.mjs';

const networks={
 ethereum:{slug:'eth-mainnet',identity:1,url:'https://ethereum-rpc.publicnode.com'},
 solana:{slug:'solana-mainnet',identity:'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',url:'https://api.mainnet.solana.com'},
 base:{slug:'base-mainnet',identity:8453,url:'https://mainnet.base.org'},
 bsc:{slug:'bnb-mainnet',identity:56,url:'https://bsc-dataseed.bnbchain.org'},
 robinhood:{slug:'robinhood-mainnet',identity:4663,url:'https://rpc.mainnet.chain.robinhood.com'},
 arc:{slug:'arc-mainnet',identity:5042,url:'https://rpc.mainnet.arc.io'}
};
const tokenPrograms=new Set(['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']);
const observedHeight=value=>Number.isSafeInteger(value)&&value>0;
const hexBlock=value=>typeof value==='string'&&/^0x[0-9a-f]{1,16}$/i.test(value)&&observedHeight(Number(value));
const rawUint=value=>typeof value==='string'&&/^0x[0-9a-f]{64}$/i.test(value)?BigInt(value):null;
const authority=value=>value===null?'disabled':chainAddress(value,'solana')?'active':'unknown';
const metadataText=(value,limit)=>typeof value==='string'
 ?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,limit)||null:null;

async function tokenMetadata(rpc,address){
 let deadline;
 try{
  const result=await Promise.race([
   rpc('alchemy_getTokenMetadata',[address],21600000),
   new Promise(resolve=>{deadline=setTimeout(()=>resolve(null),2500);})
  ]);
  const name=metadataText(result?.data?.name,100),symbol=metadataText(result?.data?.symbol,32);
  return name||symbol?{name,symbol,observedAt:result.at}:null;
 }catch{return null;}
 finally{clearTimeout(deadline);}
}

export function createChainRpc({apiKey=null,source=publicSources,now=Date.now}={}){
 const key=typeof apiKey==='string'&&/^[a-zA-Z0-9_-]{16,120}$/.test(apiKey)?apiKey:null;
 const denied=new Map(),heads=new Map();

 async function read(url,credentials,method,params,ttl){
  const headers={'content-type':'application/json'};
  if(credentials)headers.authorization='Bearer '+credentials;
  const r=await source.get(url,{headers,method:'POST',ttl,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
  const payload=r.data;
  if(payload?.jsonrpc!=='2.0'||payload.id!==1||payload.error||!Object.hasOwn(payload,'result')||
   !Number.isFinite(r.at)||r.at<=0||r.at>now()||now()-r.at>ttl||String(r.delivery).startsWith('stale-')){
   throw Error('Invalid RPC observation');
  }
  return {data:payload.result,at:r.at};
 }

 async function onNetwork(chain,operation,alchemyOnly=false){
  const config=Object.hasOwn(networks,chain)?networks[chain]:null;
  if(!config)return {status:'unsupported',provider:null,observedAt:null};
  const alchemy={provider:'Alchemy',url:'https://'+config.slug+'.g.alchemy.com/v2',credentials:key};
  const fallback={provider:'Public RPC',url:config.url,credentials:null};
  const canTry=key&&(denied.get(chain)??0)<=now();
  let alchemyStatus=!key?'not_configured':canTry?'unavailable':'access_denied';
  const sources=[...(canTry?[alchemy]:[]),...(alchemyOnly?[]:[fallback])];
  for(const endpoint of sources){
   const rpc=(method,params=[],ttl=60000)=>read(endpoint.url,endpoint.credentials,method,params,ttl);
   try{
    const identity=(await rpc(chain==='solana'?'getGenesisHash':'eth_chainId',[],3600000)).data;
    if((chain==='solana'?identity:Number(identity))!==config.identity)throw Error('Wrong chain RPC');
    return {provider:endpoint.provider,alchemyStatus:endpoint.credentials?'available':alchemyStatus,...await operation(rpc,endpoint.provider)};
   }catch(error){
    if(endpoint.credentials&&[401,403].includes(error?.status)){denied.set(chain,now()+1800000);alchemyStatus='access_denied';}
    else if(endpoint.credentials&&error?.status===429)alchemyStatus='rate_limited';
   }
  }
  return {status:'unavailable',provider:null,observedAt:null,alchemyStatus};
 }

 async function head(chain){
  const result=await onNetwork(chain,async rpc=>{
   const solana=chain==='solana';
   const readout=solana?await rpc('getSlot',[{commitment:'finalized'}]):await rpc('eth_blockNumber');
   const valid=solana?observedHeight(readout.data):hexBlock(readout.data);
   if(!valid)throw Error('Invalid RPC height');
   return {status:'available',kind:solana?'slot':'block',height:Number(readout.data),observedAt:readout.at};
  });
  if(Object.hasOwn(networks,chain))heads.set(chain,result);
  return result;
 }

 async function token({chain,address}){
  if(!chainAddress(address,chain))return {status:'unsupported',provider:null,observedAt:null};
  const token=await onNetwork(chain,async (rpc,provider)=>{
   if(chain==='solana'){
    const response=await rpc('getAccountInfo',[address,{encoding:'jsonParsed',commitment:'finalized'}],300000);
    const slot=response.data?.context?.slot,value=response.data?.value,parsed=value?.data?.parsed;
    if(!observedHeight(slot))throw Error('Missing mint slot');
    const base={kind:'mint',height:slot,observedAt:response.at};
    const info=parsed?.info;
    if(!tokenPrograms.has(value?.owner)||parsed?.type!=='mint'||info?.isInitialized!==true)return {...base,status:'unconfirmed'};
    const decimals=Number.isSafeInteger(info.decimals)&&info.decimals>=0&&info.decimals<=255?info.decimals:null;
    const units=typeof info.supply==='string'&&/^\d{1,20}$/.test(info.supply)&&BigInt(info.supply)<=18446744073709551615n?info.supply:null;
    return {...base,status:'available',decimals,units,mintAuthority:authority(info.mintAuthority),freezeAuthority:authority(info.freezeAuthority)};
   }
   const block=await rpc('eth_blockNumber');
   if(!hexBlock(block.data))throw Error('Invalid RPC block');
   const code=await rpc('eth_getCode',[address,block.data],300000);
   const base={kind:'contract',height:Number(block.data),observedAt:block.at};
   if(code.data==='0x')return {...base,status:'unconfirmed'};
   if(typeof code.data!=='string'||code.data.length%2||!/^0x[0-9a-f]+$/i.test(code.data))throw Error('Invalid contract bytecode');
   const [decimalsResult,supplyResult,metadataResult]=await Promise.allSettled([
    rpc('eth_call',[{to:address,data:'0x313ce567'},block.data],300000),
    rpc('eth_call',[{to:address,data:'0x18160ddd'},block.data],300000),
    provider==='Alchemy'?tokenMetadata(rpc,address):null
   ]);
   const decimals=rawUint(decimalsResult.value?.data),supply=rawUint(supplyResult.value?.data);
   return {...base,status:'available',decimals:decimals!==null&&decimals<=255n?Number(decimals):null,
    units:supply?.toString()??null,metadata:metadataResult.value??null};
  });
  const amount=token.units!==null&&token.units!==undefined&&Number.isSafeInteger(token.decimals)&&token.decimals<=36
   ?exactAmount(token.units,token.decimals):null;
  return {...token,amount};
 }
 async function metadata({chain,address}){
  if(!key||chain==='solana'||!Object.hasOwn(networks,chain)||!chainAddress(address,chain))return null;
  const normalized=address.toLowerCase();
  const result=await onNetwork(chain,async rpc=>{
   const data=await tokenMetadata(rpc,normalized);
   if(!data)throw Error('Token metadata unavailable');
   return {status:'available',chain,address:normalized,...data};
  },true);
  return result.status==='available'?{status:result.status,source:'Alchemy Token API',chain,address:normalized,name:result.name,symbol:result.symbol,observedAt:result.observedAt}:null;
 }
 // Only exact, provider-reported trades are submitted by the bounded server sampler.
 async function checkTrade(t,{verifyAmount=false}={}){
  // Compare the sender's net receipt to the provider's token quantity. A
  // multi-hop transaction that routes almost everything back out cannot pass.
  function amountMatches(units,decimals){
   if(!Number.isInteger(decimals)||decimals<0||decimals>36||!Number.isFinite(t.amount)||t.amount<=0)return false;
   const ratio=Number(units)/10**decimals/t.amount;
   return ratio>=.98&&ratio<=1.02;
  }
  return onNetwork(t.chain,async rpc=>{
   if(t.chain==='solana'){
    const {data:tx}=await rpc('getTransaction',[t.tx,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:0}],3600000);
    const keys=tx?.transaction?.message?.accountKeys||[];
    if(tx?.meta?.err!==null||tx.transaction.signatures?.[0]!==t.tx||!keys.some(k=>k.signer&&k.pubkey===t.wallet)||
     !keys.some(k=>k.pubkey===t.pool)||Math.abs(tx.blockTime*1000-t.at)>90000)return {verified:false};
    const sum=rows=>rows.filter(r=>r.owner===t.wallet&&r.mint===t.address).reduce((n,r)=>n+BigInt(r.uiTokenAmount.amount),0n);
    const delta=sum(tx.meta.postTokenBalances)-sum(tx.meta.preTokenBalances);
    const balance=tx.meta.postTokenBalances.find(r=>r.owner===t.wallet&&r.mint===t.address);
    return {verified:(t.side==='buy'?delta>0n:delta<0n)&&Number.isSafeInteger(tx.blockTime),
     poolObserved:tx.slot===t.block,amountMatched:verifyAmount&&amountMatches(delta,balance?.uiTokenAmount?.decimals)};
   }
   const {data:tx}=await rpc('eth_getTransactionReceipt',[t.tx],3600000);
   if(tx?.status!=='0x1'||tx.transactionHash?.toLowerCase()!==t.tx||tx.from?.toLowerCase()!==t.wallet||
     Number(tx.blockNumber)!==t.block)return {verified:false};
   const event='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
   let net=0n,poolObserved=false;
   for(const log of tx.logs||[]){
    // A transfer to the sender alone cannot tie the swap to this pool. A V4
    // pool ID is indexed on the pool manager's event rather than its address.
    if(!log.removed&&(t.pool?.length===42?log.address?.toLowerCase()===t.pool:
      t.pool?.length===66&&log.topics?.[1]?.toLowerCase()===t.pool))poolObserved=true;
    if(log.removed||log.address?.toLowerCase()!==t.address||log.topics?.length!==3||
       log.topics[0]!==event||!rawUint(log.data))continue;
    if(log.topics[1].slice(-40).toLowerCase()===t.wallet.slice(2))net-=BigInt(log.data);
    if(log.topics[2].slice(-40).toLowerCase()===t.wallet.slice(2))net+=BigInt(log.data);
   }
   let amountMatched=false;
   if(verifyAmount&&poolObserved&&net>0n&&hexBlock(tx.blockNumber)){
    const result=await rpc('eth_call',[{to:t.address,data:'0x313ce567'},tx.blockNumber],3600000).catch(()=>null);
    const decimals=rawUint(result?.data);
    amountMatched=decimals!==null&&amountMatches(net,Number(decimals));
   }
   return {verified:t.side==='buy'?net>0n:net<0n,poolObserved,amountMatched};
  });
 }
 async function settlement(chain,hash){
  return onNetwork(chain,async rpc=>{
   if(chain==='solana'){
    const tx=await rpc('getTransaction',[hash,{encoding:'base64',commitment:'finalized',maxSupportedTransactionVersion:0}],5000);
    return {tx:tx.data};
   }
   const receipt=await rpc('eth_getTransactionReceipt',[hash],5000);
   if(!receipt.data)return {receipt:null};
   const [tx,head]=await Promise.all([rpc('eth_getTransactionByHash',[hash],5000),rpc('eth_blockNumber',[],3000)]);
   return {tx:tx.data,receipt:receipt.data,tip:head.data};
  });
 }
 // Internal transport for paper observations only. No raw send, account
 // management, signing, or caller-supplied URLs are exposed to adapters.
 const readMethods={
  solana:new Set(['getSlot','getBlockTime','getAccountInfo','getTokenLargestAccounts','getMultipleAccounts','getTokenSupply']),
  evm:new Set(['eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_getStorageAt'])
 };
 function withPaperRpc(chain,operation){
  if(!['robinhood','arc','solana'].includes(chain)||typeof operation!=='function')return Promise.resolve({status:'unsupported'});
  const allow=chain==='solana'?readMethods.solana:readMethods.evm;
  return onNetwork(chain,(rpc,provider)=>operation((method,params=[],ttl=15000)=>{
   if(!allow.has(method)||!Array.isArray(params)||!Number.isSafeInteger(ttl)||ttl<=0)throw Error('Unsupported paper read');
   return rpc(method,params,Math.min(ttl,300000));
  },provider));
 }
 return {head,token,metadata,checkTrade,settlement,withPaperRpc,localHead:chain=>heads.get(chain)||null,configured:Boolean(key)};
}
