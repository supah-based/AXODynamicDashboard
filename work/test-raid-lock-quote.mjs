// Standalone public JSON-RPC fixtures. Nothing is signed, sent or fetched.
import assert from 'node:assert/strict';
import {Interface,ZeroAddress,parseUnits,toQuantity} from 'ethers';
import {AXO} from './axo-identity.mjs';
import {createProjectLock} from './axo-project-lock.mjs';
// Keep these types independent of the production encoder.
const lockTuple='(uint256,address,address,uint256,uint40,uint40,uint24,uint40,uint24,uint256,string,address,uint256)';
const api=new Interface([
 'function getTotalLockCount() view returns (uint256)',
 'function decimals() view returns (uint8)',
 'function allowance(address,address) view returns (uint256)',
 'function balanceOf(address) view returns (uint256)',
 'function approve(address,uint256) returns (bool)',
 'function fee() view returns (uint256,uint256,uint256,uint256,uint256)',
 'function getProject(address) view returns (address,string,address[])',
 'function isExcludedFromFee(address) view returns (bool)',
 'function multipleLock(address[],address,bool,uint256[],uint40,string,string,address,address) payable returns (uint256[])',
 'event LockAdded(uint256 indexed id,'+lockTuple+' entry,(address,address,uint256) totals,address projectOwner,string metaData,address referrer,address locker)'
]);
const owner='0x'+'11'.repeat(20),other='0x'+'22'.repeat(20);
const locker='0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682';
const impl='0x'+'0'.repeat(24)+'4e3d4493f6ad5e4fa50f25fd6f982f02f06d3b91';
const slot='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const amount=parseUnits('5000000',18),duration=30*86400,headTime=1810000000;
const pinned={number:'0xabc',hash:'0x'+'b2'.repeat(32),timestamp:toQuantity(headTime)};
const packed=(name,...args)=>api.encodeFunctionResult(name,args);
const gas=1_000_000_000n;

function simulate(payload,row){
 const until=(row.stamp??headTime)+duration;
 const tx=(to,name,args,value=0n)=>({from:owner,to,data:api.encodeFunctionData(name,args),value:toQuantity(value)});
 const books=[owner,locker].map(w=>tx(AXO.address,'balanceOf',[w]));
 const approvals=row.allowed>=amount?[]:row.allowed===0n?[amount]:[0n,amount];
 const create=tx(locker,'multipleLock',[[owner],AXO.address,false,[amount],until,'AXO Raids','',AXO.address,ZeroAddress],row.fee);
 assert.equal(create.data.slice(0,10),'0x4a92715a');
 const calls=[...books,...approvals.map(n=>tx(AXO.address,'approve',[locker,n])),create,...books];
 // No overrides, arbitrary recipient, allowance increase or redirected fees.
 assert.deepEqual(payload,{blockStateCalls:[{calls}],validation:false});
 const entry=[row.count,AXO.address,owner,amount,headTime+12,until,0,0,0,0,'AXO Raids',ZeroAddress,0];
 Object.assign(entry,row.entry);
 // The project owner in the top-level event may differ from the lock owner.
 const log={address:row.emitter??locker,...api.encodeEventLog('LockAdded',[
  row.count,entry,[AXO.address,ZeroAddress,row.held+amount],other,'some CID',ZeroAddress,row.sender??owner
 ])};
 const ok=(returnData,gasUsed,logs=[])=>({status:'0x1',returnData,gasUsed:toQuantity(gasUsed),logs});
 const bal=n=>ok(packed('balanceOf',n),22000);
 const logs=row.logs===0?[]:row.logs===2?[log,log]:[log];
 const rows=[
  bal(row.start??row.balance),bal(row.held),
  ...approvals.map(()=>ok(packed('approve',!row.rejected),45000)),
  ok(packed('multipleLock',row.ids??[row.count]),row.gasUsed??750000,logs),
  bal(row.balance-(row.debit??amount)),bal(row.held+(row.credit??amount))
 ];
 if(row.reverted)rows.at(-3).status='0x0';
 if(row.truncated)rows.pop();
 return [{calls:rows}];
}

function fixture(overrides={},env={}){
 const row={
  native:10n**18n,balance:amount,allowed:0n,exempt:false,project:other,
  fees:[91n,92n,93n,94n,95n],fee:94n,count:12n,held:456n,precision:18,implementation:impl,...overrides
 };
 const methods=[];
 let millis=(headTime+1)*1000,failure;
 function read({to,data}){
  const {name,args}=api.parseTransaction({data});
  assert.equal(to,['balanceOf','decimals','allowance'].includes(name)?AXO.address:locker);
  if(row.malformed===name)return '0x';
  switch(name){
   case 'getTotalLockCount':return packed(name,row.count);
   case 'fee':return packed(name,...row.fees);
   case 'decimals':return packed(name,row.precision);
   case 'getProject':
    assert.equal(args[0].toLowerCase(),AXO.address);
    return packed(name,row.project,'some CID',[]);
   case 'isExcludedFromFee':
    assert.equal(args[0],owner);
    return packed(name,row.exempt);
   case 'allowance':
    assert.deepEqual([...args],[owner,locker]);
    return packed(name,row.allowed);
   case 'balanceOf':
    assert.equal(args[0],owner);
    return packed(name,row.balance);
   default:assert.fail('Unexpected read '+name);
  }
 }
 async function fetchImpl(url,init){
  try{
   assert.equal(url,'https://rpc.mainnet.chain.robinhood.com');
   assert.equal(init.redirect,'error');
   assert.equal(new Headers(init.headers).has('authorization'),false);
   const {id,method,params}=JSON.parse(init.body);
   methods.push(method);
   let result;
   switch(method){
    case 'eth_chainId':result=row.network??'0x1237';break;
    case 'eth_getBlockByNumber':
     assert.equal(params[1],false);
     if(params[0]==='latest')result=pinned;
     else{
      assert.equal(params[0],pinned.number);
      if(row.delay)millis+=row.delay;
      result=row.reorg?{...pinned,hash:'0x'+'78'.repeat(32)}:pinned;
     }
     break;
    case 'eth_getStorageAt':
     assert.deepEqual(params,[locker,slot,pinned.number]);
     result=row.implementation;
     break;
    case 'eth_call':
     assert.equal(params[1],pinned.number);
     result=read(params[0]);
     break;
    case 'eth_getBalance':
     assert.deepEqual(params,[owner,pinned.number]);
     result=toQuantity(row.native);
     break;
    case 'eth_gasPrice':result=toQuantity(row.gas??gas);break;
    case 'eth_simulateV1':
     assert.equal(params[1],pinned.number);
     if(row.simUnavailable)return Response.json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method unavailable'}});
     result=simulate(params[0],row);
     break;
    default:assert.fail('Unexpected RPC '+method);
   }
   return Response.json({jsonrpc:'2.0',id,result});
  }catch(e){failure??=e;throw e;}
 }
 const service=createProjectLock({fetchImpl,env,now:()=>millis});
 async function quote(input={}){
  try{return await service.quote({owner,...input});}
  finally{if(failure)throw failure;} // Surface assertion failures even when RPC errors are sanitized.
 }
 return {quote,methods};
}

const funded=fixture({},{ALCHEMY_API_KEY:'test-private-key'});
assert.deepEqual(await funded.quote(),{
 owner,checkedAt:(headTime+1)*1000,block:pinned.number,blockAt:headTime*1000,
 unlockAt:(headTime+duration)*1000,balance:String(amount),allowance:'0',
 nativeWei:String(10n**18n),feeWei:'94',action:'approve',gasWei:String(795000n*gas),
 calldata:api.encodeFunctionData('approve',[locker,amount])
});
assert.equal(funded.methods.filter(m=>m==='eth_simulateV1').length,1);
for(const [allowed,action,units] of [
 [amount-1n,'reset',840000n],[amount,'lock',750000n],[amount+1n,'lock',750000n]
]){
 const quote=await fixture({allowed}).quote();
 assert.equal(quote.action,action);
 assert.equal(quote.gasWei,String(units*gas));
 assert.equal(quote.calldata,action==='reset'?api.encodeFunctionData('approve',[locker,0n]):
  api.encodeFunctionData('multipleLock',[[owner],AXO.address,false,[amount],headTime+duration,'AXO Raids','',AXO.address,ZeroAddress]));
}
for(const patch of [
 {project:ZeroAddress,fee:185n},{exempt:true,project:ZeroAddress,fee:0n},
 {fees:[0n,0n,0n,0n,0n],count:0n,fee:0n}
]){
 const quote=await fixture(patch).quote();
 assert.equal(quote.feeWei,String(patch.fee));
 assert.equal(quote.action,'approve');
}
for(const [patch,action] of [[{balance:amount-1n},'fund'],[{native:94n},'gas']]){
 const f=fixture(patch),quote=await f.quote();
 assert.equal(quote.action,action);
 assert.ok(!quote.calldata);
 assert.equal(f.methods.includes('eth_simulateV1'),false);
}
const lowGas=await fixture({native:795000n*gas+93n}).quote();
assert.equal(lowGas.action,'gas');
assert.ok(!lowGas.calldata);
assert.equal((await fixture({native:795000n*gas+94n}).quote()).action,'approve');

const stamp=headTime-89;
const fresh=await fixture({stamp}).quote({reviewBlockAt:stamp*1000});
assert.equal(fresh.unlockAt,(stamp+duration)*1000);
for(const reviewBlockAt of [(stamp-1)*1000,(stamp-2)*1000,(headTime+1)*1000,stamp*1000+1,String(stamp*1000)]){
 await assert.rejects(fixture({stamp:reviewBlockAt/1000}).quote({reviewBlockAt}),{status:409});
}
for(const wallet of [ZeroAddress,'invalid']){
 const f=fixture();
 await assert.rejects(f.quote({owner:wallet}),{status:401});
 assert.equal(f.methods.length,0);
}
for(const bad of [
 {reorg:true},{network:'0x1'},{implementation:pinned.hash},{delay:91000},
 {malformed:'getProject'},{precision:6},{gas:0n},{gasUsed:0},{rejected:true},
 {simUnavailable:true},{reverted:true},{truncated:true}
])await assert.rejects(fixture(bad).quote(),{status:503});
for(const bad of [
 {logs:0},{logs:2},{emitter:other},{sender:other},{ids:[13n]},{ids:[12n,13n]},
 {start:amount+1n},{credit:amount-1n},{debit:amount-1n},
 {entry:{0:14n}},{entry:{1:other}},{entry:{2:other}},{entry:{3:amount-1n}},
 {entry:{5:headTime+duration-1}}
])await assert.rejects(fixture(bad).quote(),{status:409});
console.log('Raids lock preview passed • pinned reads, fixed 5M and 30 days, approval reset, fees, gas, event and exact AXO settlement.');
