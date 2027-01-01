// Isolated JSON-RPC evidence. No signed wallet, funds or network calls required.
import assert from 'node:assert/strict';
import {Interface,ZeroAddress,parseUnits} from 'ethers';
import {AXO} from './axo-identity.mjs';
import {createProjectLock} from './axo-project-lock.mjs';

const gem=new Interface([
 'function normalLockCountForUser(address) view returns (uint256)',
 'function normalLockForUserAtIndex(address,uint256) view returns ((uint256,address,address,uint256,uint40,uint40,uint24,uint40,uint24,uint256,string,address,uint256))',
 'function getTotalLockCount() view returns (uint256)',
 'function getLockAt(uint256) view returns ((uint256,address,address,uint256,uint40,uint40,uint24,uint40,uint24,uint256,string,address,uint256))',
 'function cumulativeLockInfo(address) view returns (address,address,uint256)',
 'function balanceOf(address) view returns (uint256)',
 'function decimals() view returns (uint8)'
]);
const owner='0x'+'aa'.repeat(20),rival='0x'+'bc'.repeat(20);
const locker='0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682';
const impl='0x'+'0'.repeat(24)+'4e3d4493f6ad5e4fa50f25fd6f982f02f06d3b91';
const time=1_810_000_000,threshold=parseUnits('5000000',18);
const word='0x'+'b2'.repeat(32);
function fixture(changes={},env={}){
 const row={id:9n,token:AXO.address,owner,amount:threshold,start:time-200,end:time+800,
  bps:0n,cycle:0n,cycleBps:0n,unlockedAmount:0n,nftManager:ZeroAddress,nftId:0n,
  network:'0x1237',precision:18,headTime:time-1,implementation:impl,count:10n,
  total:threshold,balance:threshold,factory:ZeroAddress,projectToken:AXO.address,...changes};
 const block={number:'0xabc',hash:word,timestamp:'0x'+row.headTime.toString(16)};
 let millis=time*1000;
 const calls=[];
 async function fetchImpl(url,init){
  assert.equal(url,'https://rpc.mainnet.chain.robinhood.com');
  assert.equal(init.redirect,'error');
  const {id,method,params}=JSON.parse(init.body);
  calls.push(method);
  let result;
  if(method==='eth_chainId')result=row.network;
  else if(method==='eth_getBlockByNumber'){
   assert.equal(params[1],false);
   if(params[0]==='latest')result=block;
   else{
    assert.equal(params[0],block.number);
    result=row.reorg?{...block,hash:'0x'+'c3'.repeat(32)}:block;
    if(row.delay)millis+=row.delay;
   }
  }else if(method==='eth_getStorageAt'){
   assert.deepEqual(params,[locker,'0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',block.number]);
   result=row.implementation;
  }else{
   assert.equal(method,'eth_call');
   const [{to,data},tag]=params;
   assert.equal(tag,block.number);
   const {name,args}=gem.parseTransaction({data});
   assert.equal(to,['balanceOf','decimals'].includes(name)?AXO.address:locker);
   const values={
    getTotalLockCount:[row.count],decimals:[row.precision],balanceOf:[row.balance],
    cumulativeLockInfo:[row.projectToken,row.factory,row.total],
    getLockAt:[[row.id,row.token,row.owner,row.amount,row.start,row.end,row.bps,row.cycle,row.cycleBps,row.unlockedAmount,'public description',row.nftManager,row.nftId]]
   };
   if(name==='normalLockCountForUser'){
    assert.equal(args[0].toLowerCase(),owner);
    values[name]=[BigInt(row.size??1)];
   }
   if(name==='normalLockForUserAtIndex'){
    assert.equal(args[0].toLowerCase(),owner);
    values[name]=values.getLockAt;
    if(row.size){
     values[name][0][0]=args[1];
     if(args[1]!==17n)values[name][0][1]=rival;
    }
   }
   if(name==='getLockAt')assert.equal(args[0],BigInt(row.idOverride??row.id));
   if(name==='balanceOf')assert.equal(args[0],locker);
   if(name==='cumulativeLockInfo')assert.equal(args[0].toLowerCase(),AXO.address);
   result=row.badData===name?'0x':gem.encodeFunctionResult(name,values[name]);
  }
  return Response.json({jsonrpc:'2.0',id:row.wrongId?0:id,result});
 }
 const service=createProjectLock({fetchImpl,now:()=>millis,env});
 return {calls,...service,read:(lockId='9')=>service.verify({owner,lockId})};
}
const good=fixture();
// Preflight has no lock ID or wallet. It must still reject unsupported
// deployments and reorgs before sending a project owner to GemPad.
const service=fixture({count:0n,size:0});
assert.deepEqual(await service.readiness(),{checkedAt:time*1000,block:'0xabc',blockAt:(time-1)*1000});
assert.deepEqual(service.calls,['eth_chainId','eth_getBlockByNumber','eth_getStorageAt','eth_call','eth_call','eth_getBlockByNumber']);
for(const bad of [{network:'0x1'},{implementation:word},{precision:6},{headTime:time-120},
 {headTime:time+60},{badData:'getTotalLockCount'},{badData:'decimals'},{reorg:true},{delay:91000},{wrongId:true}]){
 await assert.rejects(fixture(bad).readiness(),{status:503});
}
assert.equal(good.config.amount,'5000000');
assert.equal(good.config.url,'https://gempad.app/create/lock');
assert.equal(good.config.chainId,4663);
assert.deepEqual(await good.read(),{lockId:'9',amount:'5000000',lockedAt:(time-200)*1000,
 unlockAt:(time+800)*1000,checkedAt:time*1000,block:'0xabc',blockAt:(time-1)*1000});
assert.equal(good.calls.filter(k=>k==='eth_call').length,5);
assert.equal((await fixture({id:0n,end:time+1}).read('0')).lockId,'0');
assert.equal((await fixture({amount:threshold-1n},{AXO_RAID_LOCK_AMOUNT:'4999999.999999999999999999'}).read()).amount,'4999999.999999999999999999');
for(const bad of ['','09','0a','+9','-1','1.0','9 ',9,'0x9',(1n<<256n).toString()]){
 const f=fixture();await assert.rejects(f.read(bad),e=>e.status===400);
 assert.equal(f.calls.length,0);
}
for(const amount of ['0','5e6','',-1,'0.0000000000000000001']){
 const f=fixture({},{AXO_RAID_LOCK_AMOUNT:amount});
 assert.equal(f.config.enabled,false);
 await assert.rejects(f.readiness(),e=>e.status===503);
 await assert.rejects(f.read(),e=>e.status===503);
 assert.equal(f.calls.length,0);
}
for(const patch of [
 {network:'0x1'},{implementation:word},{precision:6},{count:9n},{headTime:time-120},{headTime:time+60},
 {reorg:true},{start:time+1},{end:time},{end:time+1,delay:1250},{amount:threshold-1n},{unlockedAmount:1n},
 {id:8n,idOverride:9n},{token:rival},{owner:rival},{nftManager:owner},{nftId:3n},{bps:1n},{cycle:3600n},{cycleBps:1n},
 {total:threshold-1n},{balance:threshold-1n},{factory:rival},{projectToken:rival},{badData:'getLockAt'},{wrongId:true}
])await assert.rejects(fixture(patch).read(),e=>[403,404,503].includes(e.status));
const found=fixture({size:20,count:21n});
assert.deepEqual(await found.find({owner}),[{lockId:'17',amount:'5000000',lockedAt:(time-200)*1000,unlockAt:(time+800)*1000}]);
assert.equal(found.calls.filter(k=>k==='eth_call').length,17,'Bounded owner-only lookup');
for(const patch of [{size:0},{owner:rival},{token:rival},{end:time},{cycle:3600n},{amount:threshold-1n}]){
 assert.deepEqual(await fixture(patch).find({owner}),[]);
}
await assert.rejects(fixture({reorg:true}).find({owner}),e=>e.status===503);
console.log('GemPad passed • known proxy and implementation, pinned fresh block, exact AXO and threshold, ID zero, ownership, expiry, no partial unlocks, malformed results, ledger coverage and reorgs.');
