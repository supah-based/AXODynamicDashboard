// Read-only constant-product quotes. Both directions use the same finalized
// snapshot, so the hypothetical buy does not improve its own exit price.
// No wallet, signer, transaction builder, aggregator routing or instruction RPC.
import {PublicKey} from '@solana/web3.js';

const PUMP='pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA';
const CURVE='6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P';
const FEE='pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ';
const RAY='CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
const SPL='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const SPL22='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const ATA='ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
const SOL='So11111111111111111111111111111111111111112';
const USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const maxRaw=(1n<<64n)-1n, bytes=key=>new PublicKey(key).toBuffer();
const pda=(program,seed,...rest)=>PublicKey.findProgramAddressSync([Buffer.from(seed),...rest],new PublicKey(program));
const associated=(owner,program,mint)=>pda(ATA,bytes(owner),bytes(program),bytes(mint))[0].toBase58();
const [globalConfig]=pda(PUMP,'global_config'), [feeConfig,feeBump]=pda(FEE,'fee_config',bytes(PUMP));
const [rayAuthority,rayBump]=pda(RAY,'vault_and_lp_mint_auth_seed');
const keyAt=(data,i)=>new PublicKey(data.subarray(i,i+32)).toBase58();
const keyValid=s=>{try{return typeof s==='string'&&s.length>=32&&s.length<=44&&new PublicKey(s).toBase58()===s;}catch{return false;}};
const u64=(d,i)=>d.readBigUInt64LE(i), u128=(d,i)=>u64(d,i)+(u64(d,i+8)<<64n);
const ceilFee=(amount,rate,scale)=>(amount*rate+scale-1n)/scale;

class NoQuote extends Error {}
function check(ok,message){if(!ok)throw new NoQuote(message);}
function buffer(account,owner,min,discriminator){
 check(account?.owner===owner&&account.executable===false&&account.data?.[1]==='base64'&&typeof account.data[0]==='string'&&account.data[0].length<=65536,'Missing or unexpected Solana account.');
 const d=Buffer.from(account.data[0],'base64');
 check(d.length>=min&&d.toString('base64')===account.data[0]&&(!discriminator||d.toString('hex',0,8)===discriminator),'Unsupported account layout.');
 return d;
}
// SPL Token-2022 extensions use TLV after the padded 165-byte base. Permit
// metadata on mints and immutable owner on ATAs only. Unknown extensions,
// transfer hooks, fee schedules and delegated controls must fail closed.
function tokenData(account,mint){
 const size=mint?82:165;
 check([SPL,SPL22].includes(account?.owner),'Unknown token program.');
 const d=buffer(account,account.owner,size);
 if(d.length===size)return d;
 check(account.owner===SPL22&&d.length>=166&&d[165]===(mint?1:2)&&!d.subarray(size,165).some(Boolean),'Unsupported SPL layout.');
 const seen=new Set();
 for(let i=166;i<d.length;){
  if(!d.subarray(i).some(Boolean))break;
  check(i+4<=d.length,'Truncated token extension.');
  const kind=d.readUInt16LE(i), len=d.readUInt16LE(i+2);
  check(!seen.has(kind)&&i+4+len<=d.length&&(mint?((kind===18&&len===64)||(kind===19&&len>=80)):(kind===7&&len===0)),'Unsupported SPL token extension.');
  seen.add(kind);i+=4+len;
 }
 return d;
}
function mintData(account,quote=null){
 const d=tokenData(account,true);
 check(d[45]===1&&d[44]<=18,'Invalid token mint.');
 if(quote)check(account.owner===SPL&&d[44]===(quote===SOL?9:6),'Invalid quote asset.');
 else check(u64(d,36)>0n&&d.readUInt32LE(0)===0&&d.readUInt32LE(46)===0,'Mint or freeze authority enabled, or missing supply.');
 return {decimals:d[44],supply:u64(d,36),program:account.owner};
}
function vault(account,program,mint,authority){
 const d=tokenData(account,false);
 check(account.owner===program&&keyAt(d,0)===mint&&keyAt(d,32)===authority&&d[108]===1&&d.readUInt32LE(72)===0&&d.readUInt32LE(129)===0&&u64(d,64)>0n,'Mismatched, restricted or empty pool vault.');
 return u64(d,64);
}
function decodePool(account,{address,pool}){
 const programId=account?.owner;
 check([PUMP,RAY].includes(programId),'Only PumpSwap and Raydium CPMM pools are modeled.');
 const isPump=programId===PUMP;
 const data=isPump?buffer(account,PUMP,287,'f19a6d0411b16dbc'):buffer(account,RAY,637,'f7ede3f5d7c3de46');
 const mint0=keyAt(data,isPump?43:168),mint1=keyAt(data,isPump?75:200);
 const baseIndex=mint0===address?0:1,quoteToken=baseIndex?mint0:mint1;
 check(mint0!==mint1&&(baseIndex?mint1:mint0)===address&&[SOL,USDC].includes(quoteToken),'Requested token and supported quote asset do not match this pool.');
 const vaults=[keyAt(data,isPump?139:72),keyAt(data,isPump?171:104)];
 let config,poolAuthority;
 if(isPump){
  const [expected,bump]=pda(PUMP,'pool',data.subarray(9,11),data.subarray(11,43),bytes(mint0),bytes(mint1));
  check(!baseIndex&&pool===expected.toBase58()&&data[8]===bump,'PumpSwap pool identity or orientation mismatch.');
  config=[globalConfig.toBase58(),feeConfig.toBase58()];poolAuthority=pool;
 }else{
  check(data[328]===rayBump&&!(data[329]&4),'Raydium swaps disabled or pool authority mismatch.');
  for(let i=0;i<2;i++)check(vaults[i]===pda(RAY,'pool_vault',bytes(pool),bytes(i?mint1:mint0))[0].toBase58(),'Raydium vault address mismatch.');
  config=[keyAt(data,8)];poolAuthority=rayAuthority.toBase58();
 }
 const baseVault=vaults[baseIndex],quoteVault=vaults[1-baseIndex];
 const keys=[pool,address,quoteToken,baseVault,quoteVault,...config];
 check(new Set(keys).size===keys.length,'Duplicate pool accounts.');
 return {data,keys,programId,poolAuthority,baseIndex,quoteToken,baseVault,quoteVault};
}

// PumpSwap IDL and SDK v2.2.0, including virtual quote reserves and accrued
// fee buckets. https://github.com/pump-fun/pump-public-docs/tree/main/idl
function pumpFees(d,global,fees,marketCap,stable){
 const f=buffer(fees,FEE,69,'8f3492bbdb7b4c9b');
 check(f[8]===feeBump,'Unexpected fee authority.');
 let offset=41;
 const canonical=pda(CURVE,'pool-authority',d.subarray(43,75))[0].toBase58()===keyAt(d,11);
 if(canonical){
  const count=f.readUInt32LE(65),stableStart=69+count*40;
  check(count>0&&stableStart+4<=f.length,'Invalid PumpSwap fee tiers.');
  const stableCount=f.readUInt32LE(stableStart);
  check(stableStart+4+stableCount*40<=f.length,'Invalid stable fee tiers.');
  const useStable=stable&&stableCount>0, start=useStable?stableStart+4:69;
  let previous=-1n;
  for(let i=0;i<(useStable?stableCount:count);i++){
   const pos=start+i*40,threshold=u128(f,pos);
   check(threshold>previous,'Invalid PumpSwap fee order.');
   if(!i||marketCap>=threshold)offset=pos+16;
   previous=threshold;
  }
 }
 const creator=global[940]===1&&u64(d,261)>0n?u64(d,261):u64(f,offset+16);
 const rates=[u64(f,offset),u64(f,offset+8),d.subarray(211,243).some(Boolean)?creator:0n];
 check(rates.reduce((a,b)=>a+b)<10000n,'Unsupported PumpSwap fee rate.');
 return rates;
}
function pumpQuote({data:d,quoteToken},[g,f],token,base,quote,input){
 const global=buffer(g,PUMP,949,'95089ccaa0fcb0d9');
 check(global[56]===0&&global[940]<=1&&d[243]<=1&&d[244]<=1,'PumpSwap disabled or unsupported configuration.');
 const effective=quote+BigInt.asIntN(128,u128(d,245)),available=quote-u64(d,271)-u64(d,279);
 check(effective>0n&&effective+input<=maxRaw&&available>0n,'Insufficient usable quote reserve.');
 const marketCap=effective*(d[243]===1?1000000000000000n:token.supply)/base;
 const rates=pumpFees(d,global,f,marketCap,quoteToken===USDC),bps=rates.reduce((a,b)=>a+b);
 const charge=amount=>rates.reduce((total,rate)=>total+ceilFee(amount,rate,10000n),0n);
 let net=input*10000n/(10000n+bps);
 const excess=net+charge(net)-input;
 if(excess>0n)net-=excess;
 check(net>1n,'PumpSwap input below fee minimum.');
 // SDK buyQuoteInput reserves one quote unit for exact-out rounding.
 const buy=base*(net-1n)/(effective+net-1n);
 const gross=effective*buy/(base+buy);
 check(gross-ceilFee(gross,rates[0],10000n)<=available,'Real quote balance cannot cover the exit.');
 return {buy,sell:gross-charge(gross),feeBps:Number(bps),venue:'PumpSwap'};
}

// Raydium CP-Swap, not the CLMM, legacy AMM or a token-wide best route.
// https://github.com/raydium-io/raydium-cp-swap/tree/master/programs/cp-swap/src
function rayQuote({data:d,baseIndex:i,quoteDecimals},[config],token,base,quote,input,blockTime){
 const cfg=buffer(config,RAY,116,'daf42168cbcb2b6f');
 const other=1-i;
 check(keyAt(d,232+i*32)===token.program&&keyAt(d,232+other*32)===SPL&&d[331+i]===token.decimals&&d[331+other]===quoteDecimals,'Raydium token program or decimals mismatch.');
 check(u64(d,373)<=BigInt(blockTime)&&d[389]<=2&&d[390]<=1,'Raydium pool pending or unsupported fee mode.');
 const available=(reserve,index)=>reserve-u64(d,341+index*8)-u64(d,357+index*8)-u64(d,397+index*8);
 const x=available(base,i),y=available(quote,other),trade=u64(cfg,12),creator=d[390]?u64(cfg,108):0n;
 check(x>0n&&y>0n&&trade+creator<1000000n,'No usable Raydium liquidity or fees.');
 function output(amount,from,to,index){
  const onInput=d[389]===0||d[389]===index+1;
  const net=amount-ceilFee(amount,trade+(onInput?creator:0n),1000000n);
  const gross=to*net/(from+net);
  return onInput?gross:gross-ceilFee(gross,creator,1000000n);
 }
 const buy=output(input,y,x,other);
 return {buy,sell:output(buy,x,y,i),feeBps:Number(trade+creator)/100,venue:'Raydium CPMM'};
}

function dated(response,now){
 check(Number.isSafeInteger(response?.at)&&response.at>0&&response.at<=now&&now-response.at<30000,'Stale Solana snapshot.');
 return response.data;
}
async function readAccounts(rpc,keys,now,minContextSlot){
 const r=await rpc('getMultipleAccounts',[keys,{encoding:'base64',commitment:'finalized',...(minContextSlot?{minContextSlot}:{})}],10000);
 const data=dated(r,now()),block=data?.context?.slot;
 check(Number.isSafeInteger(block)&&block>0&&block>=(minContextSlot||0)&&Array.isArray(data.value)&&data.value.length===keys.length,'Incomplete or older Solana snapshot.');
 return {accounts:data.value,block,receivedAt:r.at};
}
export function createSolanaSimulation({withPaperRpc,now=Date.now}={}){
 return async function simulate(q={}){
  const {chain,address,pool}=q,identity={chain,address,pool};
  if(chain!=='solana'||!keyValid(address)||!keyValid(pool)||pool===address||typeof withPaperRpc!=='function')return {...identity,status:'unsupported',message:'A valid Solana mint, exact pool and read-only RPC are required.'};
  try{
   const result=await withPaperRpc(chain,async rpc=>{
    try{
     const first=await readAccounts(rpc,[pool],now);
     const initial=decodePool(first.accounts[0],identity);
     const {accounts,block,receivedAt}=await readAccounts(rpc,initial.keys,now,first.block);
     const [current,asset,quoteAsset,baseAccount,quoteAccount,...configs]=accounts;
     const info=decodePool(current,identity);
     check(initial.programId===info.programId&&initial.keys.every((k,i)=>info.keys[i]===k),'Pool changed between reads.');
     const {programId,poolAuthority,quoteToken,baseVault,quoteVault}=info;
     const token=mintData(asset),quote=mintData(quoteAsset,quoteToken);
     if(programId===PUMP)check(associated(pool,token.program,address)===baseVault&&associated(pool,quote.program,quoteToken)===quoteVault,'PumpSwap associated vault mismatch.');
     const base=vault(baseAccount,token.program,address,poolAuthority),reserve=vault(quoteAccount,quote.program,quoteToken,poolAuthority);
     const standard=quoteToken===USDC?50000000n:400000000n;
     check(q.buyInRaw===undefined||typeof q.buyInRaw==='string'&&/^[1-9]\d{0,10}$/.test(q.buyInRaw),'Invalid requested raw amount.');
     const input=q.buyInRaw===undefined?standard:BigInt(q.buyInRaw);
     check(input<=5n*standard&&reserve+input<=maxRaw&&base<=token.supply,'Requested amount or vault balance out of bounds.');
     const time=await rpc('getBlockTime',[block],10000);
     const blockTime=dated(time,now());
     check(Number.isSafeInteger(blockTime)&&blockTime>0&&blockTime*1000<=now()+5000&&now()-blockTime*1000<90000&&now()-receivedAt<30000,'Slot timestamp missing or out of date.');
     const model=programId===PUMP?pumpQuote:rayQuote;
     const {buy,sell,feeBps,venue}=model({...info,quoteDecimals:quote.decimals},configs,token,base,reserve,input,blockTime);
     check(buy>0n&&buy<base&&base+buy<=maxRaw&&sell>0n&&sell<input,'No positive supported two-way output.');
     return {status:'available',source:venue,venue,method:'reserve-model',block,receivedAt,blockAt:blockTime*1000,
      quoteToken,quoteDecimals:quote.decimals,quoteUsd:quoteToken===USDC?1:null,tokenDecimals:token.decimals,
      maxBuyInRaw:String(standard*5n),buyInRaw:String(input),buyOutRaw:String(buy),sellInRaw:String(buy),sellOutRaw:String(sell),
      programId,poolAuthority,baseVault,quoteVault,vaults:[baseVault,quoteVault],feeBps,buyTax:0,sellTax:0,
      message:'Finalized pool reserve model with observed fees. Both legs use one snapshot. No transaction or wallet simulation.'};
    }catch(error){
     if(!(error instanceof NoQuote))throw error;
     return {status:'unavailable',message:error.message};
    }
   });
   if(result?.status==='available'||result?.message)return {...identity,...result};
  }catch{}
  return {...identity,status:'unavailable',message:'Read-only Solana pool data unavailable.'};
 };
}
