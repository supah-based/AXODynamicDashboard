import assert from 'node:assert/strict';
import {PublicKey} from '@solana/web3.js';
import {createSolanaSimulation} from './axo-solana-simulation.mjs';

const PUMP='pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA';
const RAY='CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C';
const FEE='pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ';
const SPL='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const SPL22='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const SOL='So11111111111111111111111111111111111111112';
const USDC='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const GLOBAL='ADyA8hdefvWN2dbGGWFotbzWxrAvLW83WG6QCVXvJKqw';
const address='12NerdZoKxShGJXvqk6BsuiVVW1kd8kKPaw2hKp8pump';
const now=1780000000000;
const bytes=k=>new PublicKey(k).toBuffer(),put=(d,i,k)=>bytes(k).copy(d,i);
const pda=(program,...seeds)=>PublicKey.findProgramAddressSync(seeds.map(s=>Buffer.from(s)),new PublicKey(program));
const ata=(account,program,mint)=>pda('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',bytes(account),bytes(program),bytes(mint))[0].toBase58();
const feeRates=(d,i,a,b,c)=>{for(const n of [a,b,c])i=d.writeBigUInt64LE(n,i);};
const chain='solana';

function fixture({ray=false,stable=false,canonical=true}={}){
 const chosen=stable?USDC:SOL, tokenProgram=ray?SPL:SPL22;
 const accounts=new Map(),add=(k,owner,len,tag='')=>{
  const d=Buffer.alloc(len);d.write(tag,0,'hex');accounts.set(k,{owner,d});return d;
 };
 const creator=canonical?pda('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P','pool-authority',bytes(address))[0]:new PublicKey(GLOBAL);
 const [key,bump]=pda(PUMP,'pool',Buffer.alloc(2),bytes(creator),bytes(address),bytes(chosen));
 const pool=ray?'Q2sPHPdUWFMg7M7wwrQKLrn619cAucfRsmhVJffodSp':key.toBase58();
 const auth=ray?'GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL':pool;
 const vault=(mint,program)=>ray?pda(RAY,'pool_vault',bytes(pool),bytes(mint))[0].toBase58():ata(auth,program,mint);
 const baseVault=vault(address,tokenProgram),quoteVault=vault(chosen,SPL);
 const b=add(baseVault,tokenProgram,ray?165:170),q=add(quoteVault,SPL,165);
 put(b,0,address);put(q,0,chosen);
 for(const d of [b,q]){put(d,32,auth);d[108]=1;}
 b.writeBigUInt64LE(500000000000000n,64);q.writeBigUInt64LE(100000000000n,64);
 const mint=add(address,tokenProgram,ray?82:234),quote=add(chosen,SPL,82);
 mint.writeBigUInt64LE(1000000000000000n,36);mint[45]=quote[45]=1;mint[44]=6;quote[44]=stable?6:9;
 let poolState,fees,global;
 if(!ray){
  b[165]=2;b[166]=7;mint[165]=1;mint[166]=18;mint[168]=64;
  const d=poolState=add(pool,PUMP,301,'f19a6d0411b16dbc');
  d[8]=bump;put(d,11,creator);put(d,43,address);put(d,75,chosen);put(d,139,baseVault);put(d,171,quoteVault);put(d,211,address);
  global=add(GLOBAL,PUMP,949,'95089ccaa0fcb0d9');
  const [config,feeBump]=pda(FEE,'fee_config',bytes(PUMP));
  const f=fees=add(config.toBase58(),FEE,4097,'8f3492bbdb7b4c9b');
  f[8]=feeBump;feeRates(f,41,20n,3n,2n);
  f.writeUInt32LE(2,65);feeRates(f,85,5n,95n,25n);f.writeBigUInt64LE(300000000000n,109);feeRates(f,125,5n,10n,15n);
  f.writeUInt32LE(1,149);feeRates(f,169,10n,10n,15n);
 }else{
  const d=poolState=add(pool,RAY,637,'f7ede3f5d7c3de46'),cfg='D4FPEruKEHrG5TenZ2mpDGEfu1iUvTiqBxvpU8HLBvC2';
  put(d,8,cfg);put(d,72,quoteVault);put(d,104,baseVault);put(d,168,chosen);put(d,200,address);put(d,232,SPL);put(d,264,SPL);
  d[328]=253;d[331]=quote[44];d[332]=6;
  fees=add(cfg,RAY,236,'daf42168cbcb2b6f');fees.writeBigUInt64LE(2500n,12);fees.writeBigUInt64LE(500n,108);
 }
 const calls=[],fault={};
 const withPaperRpc=async (name,work)=>{
  assert.equal(name,chain);
  return work(async (method,[ids,opts])=>{
   calls.push(method);
   if(method==='getBlockTime'){
    assert.equal(ids,45678);
    return {data:now/1000-(fault.slotAge??12),at:now};
   }
   assert.equal(method,'getMultipleAccounts');
   assert.equal(opts.commitment,'finalized');assert.equal(opts.encoding,'base64');
   if(calls.length===2){
    assert.equal(opts.minContextSlot,45677);assert.deepEqual(ids.slice(0,5),[pool,address,chosen,baseVault,quoteVault]);
    fault.beforeSnapshot?.();
   }
   const value=ids.map(k=>{
    const account=accounts.get(k);
    return account?{executable:false,owner:account.owner,data:[account.d.toString('base64'),'base64']}:null;
   });
   return {data:{context:{slot:calls.length===1?45677:fault.slot??45678},value},at:now-(fault.age??200)};
  });
 };
 const run=(overrides={})=>createSolanaSimulation({now:()=>now,withPaperRpc})({chain,address,pool,...overrides});
 return {run,calls,accounts,pool,poolState,mint,fees,b,q,global,fault,baseVault,quoteVault};
}
async function unavailable(change,opt={},args={}){
 const fixtureData=fixture(opt);
 change(fixtureData);
 const r=await fixtureData.run(args);
 assert.notEqual(r.status,'available',String(change));
 assert.ok(r.message);assert.equal(r.sellOutRaw,undefined);
}
const pump=fixture();
const result=await pump.run();
assert.deepEqual(pump.calls,['getMultipleAccounts','getMultipleAccounts','getBlockTime']);
assert.equal(result.status,'available',result.message);
assert.equal(result.block,45678);assert.equal(result.receivedAt,now-200);assert.equal(result.blockAt,now-12000);
assert.equal(result.method,'reserve-model');assert.equal(result.venue,'PumpSwap');assert.equal(result.feeBps,125);
assert.equal(result.buyInRaw,'400000000');assert.equal(result.buyOutRaw,'1967535649702');
assert.equal(result.maxBuyInRaw,'2000000000');
assert.equal(result.sellInRaw,result.buyOutRaw);assert.equal(result.sellOutRaw,'387065160');
assert.equal(result.quoteUsd,null);assert.equal(result.poolAuthority,pump.pool);assert.deepEqual(result.vaults,[pump.baseVault,pump.quoteVault]);
assert.equal(result.simulationSuccess,undefined);assert.equal(result.isHoneypot,undefined);
assert.equal((await fixture({canonical:false}).run()).feeBps,25);
const stable=await fixture({stable:true}).run({buyInRaw:'250000000'});
assert.equal(stable.maxBuyInRaw,'250000000');
assert.equal(stable.quoteToken,USDC);assert.equal(stable.feeBps,35);assert.equal(stable.quoteUsd,1);assert.equal(stable.buyInRaw,'250000000');
const high=fixture();high.poolState.writeBigUInt64LE(50000000000n,245);
assert.equal((await high.run()).feeBps,30,'inclusive fee tier uses virtual reserves');
const custom=fixture();custom.global[940]=1;custom.poolState.writeBigUInt64LE(44n,261);
assert.equal((await custom.run()).feeBps,144);
const ray=await fixture({ray:true}).run();
assert.equal(ray.status,'available',ray.message);assert.equal(ray.venue,'Raydium CPMM');assert.equal(ray.feeBps,25);
assert.equal(ray.buyOutRaw,'1987071584378');assert.equal(ray.sellInRaw,ray.buyOutRaw);assert.equal(ray.sellOutRaw,'394855491');
const creator=fixture({ray:true});creator.poolState[389]=1;creator.poolState[390]=1;
const withFees=await creator.run();assert.equal(withFees.feeBps,30);assert.ok(BigInt(withFees.sellOutRaw)<BigInt(ray.sellOutRaw));

for(const change of [
 f=>f.accounts.delete(f.baseVault), f=>f.accounts.get(f.pool).owner=SPL,f=>f.poolState[0]=0,
 f=>f.poolState[8]++,f=>put(f.poolState,43,GLOBAL),f=>put(f.poolState,139,GLOBAL),
 f=>put(f.b,32,GLOBAL),f=>put(f.q,0,address),f=>f.q[108]=2,f=>f.b[72]=1,f=>f.b[129]=1,
 f=>f.b[166]=15,f=>f.mint[166]=14,f=>f.mint[166]=1,f=>f.mint[168]=75,f=>f.mint[0]=1,f=>f.mint[46]=1,
 f=>f.global[56]=8,f=>f.fees[8]++,f=>f.fees.writeUInt32LE(0,65),f=>f.fees.writeUInt32LE(999999,65),
 f=>f.poolState.writeBigUInt64LE(99999999999n,271),f=>f.q.writeBigUInt64LE(0n,64),
 f=>f.fault.beforeSnapshot=()=>put(f.poolState,171,GLOBAL),f=>f.fault.slotAge=90,
 f=>f.fault.age=30000,f=>f.fault.slotAge=-7,f=>f.fault.slot=45676
])await unavailable(change);
for(const change of [
 f=>f.poolState[329]=4,f=>f.poolState[331]++,f=>f.poolState[389]=3,
 f=>f.poolState.writeBigUInt64LE(9999999999n,373),f=>f.poolState.writeBigUInt64LE(100000000000n,341),
 f=>put(f.poolState,72,GLOBAL),f=>put(f.poolState,232,SPL22),f=>f.fees.writeBigUInt64LE(1000000n,12)
])await unavailable(change,{ray:true});
for(const buyInRaw of ['0','01','-1','1e9',null,10,'2000000001','2'])await unavailable(()=>{},{},{buyInRaw});
await unavailable(()=>{},{stable:true},{buyInRaw:'250000001'});
for(const q of [{chain:'arc'},{address:'invalid'},{address:GLOBAL},{pool:address}])await unavailable(()=>{},{},q);
const failed=await createSolanaSimulation({withPaperRpc:async()=>{throw Error('private provider details');}})({chain,address,pool:pump.pool});
assert.equal(failed.status,'unavailable');assert.doesNotMatch(failed.message,/private/);
console.log('Solana finalized exact-pool reserve models, fee tiers, raw units, unsupported controls and stale/identity checks passed.');
