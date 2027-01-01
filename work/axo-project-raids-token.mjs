// Read only from server-selected mainnets, never a user-supplied RPC or a stale
// token index. Resolve a fresh block, pin each read and check the same hash.
import {AbiCoder,decodeBytes32String,formatUnits,getAddress,parseUnits} from 'ethers';
import {check} from './axo-community-store.mjs';

const networks={
 ethereum:[1,'eth-mainnet','https://ethereum-rpc.publicnode.com'],
 base:[8453,'base-mainnet','https://mainnet.base.org'],
 bsc:[56,'bnb-mainnet','https://bsc-dataseed.bnbchain.org'],
 robinhood:[4663,'robinhood-mainnet','https://rpc.mainnet.chain.robinhood.com'],
 arc:[5042,'arc-mainnet','https://rpc.mainnet.arc.io']
};
export const projectChains=Object.keys(networks);
const word=raw=>typeof raw==='string'&&/^0x[0-9a-f]{64}$/i.test(raw);
function readSymbol(raw){
 try{
  if(typeof raw!=='string'||raw.length>320)return null;
  const s=word(raw)?decodeBytes32String(raw):AbiCoder.defaultAbiCoder().decode(['string'],raw)[0];
  return /^[a-z0-9_$-]{1,24}$/i.test(s)?s:null;
 }catch{return null;}
}
export function normalizeProjectToken(d){
 const {chain}=d;
 check(projectChains.includes(chain),'Choose a supported EVM chain.');
 let token;
 try{token=getAddress(d.token).toLowerCase();}catch{}
 check(token&&/^0x[0-9a-f]{40}$/i.test(d.token)&&BigInt(token)>0n,'Use the project token contract on this chain.');
 check(typeof d.threshold==='string'&&/^(0|[1-9]\d{0,77})(?:\.\d{1,18})?$/.test(d.threshold)&&/[1-9]/.test(d.threshold),
  'Enter a positive token threshold as a decimal number.');
 return {chain,token,threshold:d.threshold};
}
export function createProjectTokenReader({env=process.env,fetchImpl=fetch,now=Date.now}={}){
 const key=env.AXO_ALCHEMY_API_KEY||env.ALCHEMY_API_KEY;
 return async function read(project,owner,inspect=false){
  const {chain,token,threshold}=normalizeProjectToken(project);
  const [network,slug,endpoint]=networks[chain];
  const headers={'content-type':'application/json'};
  const url=key?'https://'+slug+'.g.alchemy.com/v2':endpoint;
  if(key)headers.authorization='Bearer '+key;
  const signal=AbortSignal.timeout(9000);
  let index=0;
  async function rpc(method,params=[]){
   const id=++index,r=await fetchImpl(url,{method:'POST',headers,signal,redirect:'error',cache:'no-store',
    body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
   const data=r.ok&&await r.json();
   if(!data||data.jsonrpc!=='2.0'||data.id!==id||data.error||data.result==null)throw Error();
   return data.result;
  }
  try{
   const [identity,block]=await Promise.all([rpc('eth_chainId'),rpc('eth_getBlockByNumber',['latest',false])]);
   if(!/^0x[0-9a-f]+$/i.test(identity)||Number(identity)!==network||!word(block.hash)||!/^0x[1-9a-f][0-9a-f]*$/i.test(block.number)||
      !/^0x[0-9a-f]+$/i.test(block.timestamp))throw Error();
   const blockAt=Number(block.timestamp)*1000;
   if(!Number.isSafeInteger(blockAt)||blockAt>now()+10000||now()-blockAt>90000)throw Error();
   const call=data=>rpc('eth_call',[{to:token,data},block.number]);
   const [code,precision,total,holdings,name]=await Promise.all([
    rpc('eth_getCode',[token,block.number]),call('0x313ce567'),call('0x18160ddd'),
    call('0x70a08231'+getAddress(owner).slice(2).padStart(64,'0')),call('0x95d89b41').catch(()=>null)
   ]);
   if(!/^0x(?:[0-9a-f]{2})+$/i.test(code)||!word(precision)||!word(total)||!word(holdings)||BigInt(holdings)>BigInt(total))throw Error();
   const decimals=Number(precision);
   check(decimals<=36,'Unsupported project token precision.',422);
   let minimum;
   try{minimum=parseUnits(threshold,decimals);}catch{}
   if(inspect)check(BigInt(total)>1n,'This token supply cannot support a positive holder threshold.',422);
   else check(minimum>0n&&minimum<BigInt(total),'Use a threshold below token supply, with no more than '+decimals+' decimal places.',422);
   const pin=await rpc('eth_getBlockByNumber',[block.number,false]);
   if(pin.hash!==block.hash||pin.number!==block.number||now()-blockAt>90000)throw Error();
   const symbol=readSymbol(name)||token.slice(0,6)+'…'+token.slice(-4);
   check(project.decimals==null||project.decimals===decimals&&project.symbol===symbol,'Token metadata changed. Review the project before posting.',409);
   return {eligible:!inspect&&BigInt(holdings)>minimum,balance:formatUnits(holdings,decimals),symbol,decimals,blockAt,block:block.number};
  }catch(e){if(e?.publicMessage)throw e;check(false,'Could not verify a fresh project token balance on this chain.',503);}
 };
}
