// Read-only GemPad simulation and verification of standard token locks on Robinhood mainnet. Configuration,
// ABI provenance and proxy upgrade handling are documented in PROJECT_LOCK.md.
import {Interface,MaxUint256,ZeroAddress,formatUnits,getAddress,parseUnits} from 'ethers';
import {AXO} from './axo-identity.mjs';
import {check} from './axo-community-store.mjs';

const locker='0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682';
const implementation='0x4e3D4493f6AD5e4FA50f25fd6F982F02F06D3b91';
const implementationSlot='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const implementationWord='0x'+implementation.toLowerCase().slice(2).padStart(64,'0');
const tuple='(uint256 id,address token,address owner,uint256 amount,uint40 lockDate,uint40 tgeDate,uint24 tgeBps,uint40 cycle,uint24 cycleBps,uint256 unlockedAmount,string description,address nftManager,uint256 nftId)';
const gem=new Interface([
 'function fee() view returns (uint256,uint256,uint256,uint256,uint256)',
 'function isExcludedFromFee(address) view returns (bool)',
 'function getProject(address) view returns (address,string,address[])',
 'function allowance(address,address) view returns (uint256)',
 'function approve(address,uint256) returns (bool)',
 'function multipleLock(address[],address,bool,uint256[],uint40,string,string,address,address) payable returns (uint256[])',
 'event LockAdded(uint256 indexed id,'+tuple+' lock,(address,address,uint256) cumulativeLockInfo,address owner,string metaData,address referrer,address locker)',
 'function getTotalLockCount() view returns (uint256)',
 'function getLockAt(uint256) view returns ('+tuple+')',
 'function normalLockCountForUser(address) view returns (uint256)',
 'function normalLockForUserAtIndex(address,uint256) view returns ('+tuple+')',
 'function cumulativeLockInfo(address) view returns (address projectToken,address factory,uint256 amount)',
 'function decimals() view returns (uint8)',
 'function balanceOf(address) view returns (uint256)'
]);
const show=raw=>formatUnits(raw,AXO.decimals).replace(/\.0$/,'');
const hex=s=>typeof s==='string'&&/^0x[0-9a-f]+$/i.test(s);
const requireRpc=pass=>{if(!pass)throw Error('Missing chain evidence');};

async function raidQuote({rpc,read,wallet,block,blockAt,reviewBlockAt,count}){
 const stamp=reviewBlockAt??blockAt;
 check(Number.isSafeInteger(stamp)&&stamp%1000===0&&stamp<=blockAt&&blockAt-stamp<=90000,
  'The lock preview expired. Review the current unlock time again.',409);
 const unlockAt=stamp+30*86400000;
 const [[balance],[allowance],fees,[project],[excluded],eth,gas]=await Promise.all([
  read(AXO.address,'balanceOf',[wallet]),read(AXO.address,'allowance',[wallet,locker]),
  read(locker,'fee'),read(locker,'getProject',[AXO.address]),read(locker,'isExcludedFromFee',[wallet]),
  rpc('eth_getBalance',[wallet,block]),rpc('eth_gasPrice')
 ]);
 requireRpc(hex(eth)&&hex(gas)&&BigInt(gas)>0n);
 const fee=excluded?0n:fees[3]+(project===ZeroAddress?fees[0]:0n),amount=parseUnits('5000000',18);
 const info={owner:wallet.toLowerCase(),blockAt:stamp,unlockAt,feeWei:String(fee),balance:String(balance),
  allowance:String(allowance),nativeWei:String(BigInt(eth))};
 if(balance<amount)return {...info,action:'fund'};
 if(BigInt(eth)<=fee)return {...info,action:'gas'};
 // There is no state override. Simulate the precise approval(s) the user would
 // sign and the single normal token lock in one ephemeral block.
 const calls=[];
 function add(to,name,args,value=0n){
  const tx={from:wallet,to,data:gem.encodeFunctionData(name,args),value:'0x'+value.toString(16)};
  calls.push(tx);
  return tx;
 }
 const balances=()=>[wallet,locker].forEach(who=>add(AXO.address,'balanceOf',[who]));
 balances();
 if(allowance<amount){
  if(allowance>0n)add(AXO.address,'approve',[locker,0n]);
  add(AXO.address,'approve',[locker,amount]);
 }
 add(locker,'multipleLock',[[wallet],AXO.address,false,[amount],unlockAt/1000,'AXO Raids','',AXO.address,ZeroAddress],fee);
 balances();
 let sim;
 try{
  [sim]=await rpc('eth_simulateV1',[{blockStateCalls:[{calls}],validation:false},block]);
 }catch{}
 const rows=sim?.calls;
 check(rows?.length===calls.length&&rows.every(r=>r.status==='0x1'),
  'Robinhood could not simulate this lock. No transaction sent. Recheck your balances and retry.',503);
 const value=i=>gem.decodeFunctionResult('balanceOf',rows.at(i).returnData)[0];
 const result=rows.at(-3),[ids]=gem.decodeFunctionResult('multipleLock',result.returnData);
 const logs=result.logs.filter(l=>l.address?.toLowerCase()===locker.toLowerCase()&&l.topics?.[0]===gem.getEvent('LockAdded').topicHash);
 const event=logs.length===1&&gem.parseLog(logs[0])?.args;
 check(event&&event.id===count&&ids.length===1&&ids[0]===event.id&&event.lock.id===event.id&&
  event.lock.token.toLowerCase()===AXO.address&&event.lock.owner===wallet&&event.locker===wallet&&
  event.lock.amount===amount&&event.lock.tgeDate===BigInt(unlockAt/1000)&&
  value(0)===balance&&balance-value(-2)===amount&&value(-1)-value(1)===amount,
  'Simulation did not confirm the full 5,000,000 AXO deposit and unlock date. No transaction sent.',409);
 let gasUnits=0n;
 for(const [index,row] of rows.slice(2,-2).entries()){
  if(index<rows.length-5)requireRpc(gem.decodeFunctionResult('approve',row.returnData)[0]===true);
  requireRpc(hex(row.gasUsed)&&BigInt(row.gasUsed)>0n);
  gasUnits+=BigInt(row.gasUsed);
 }
 const gasWei=gasUnits*BigInt(gas);
 const action=BigInt(eth)<fee+gasWei?'gas':allowance>=amount?'lock':allowance>0n?'reset':'approve';
 // Expose the next simulated call only. The client must match its own fixed
 // encoding before it will request a wallet confirmation.
 return {...info,action,gasWei:String(gasWei),calldata:action==='gas'?null:calls[2].data};
}

export function createProjectLock({env=process.env,fetchImpl=fetch,now=Date.now}={}){
 const amount=env.AXO_RAID_LOCK_AMOUNT??'5000000';
 let minimum=0n;
 if(typeof amount==='string'&&/^(?:0|[1-9]\d{0,59})(?:\.\d{1,18})?$/.test(amount)){
  try{minimum=parseUnits(amount,AXO.decimals);}catch{}
 }
 const enabled=minimum>0n&&minimum<=MaxUint256;
 const config=Object.freeze({
  enabled,chainId:AXO.chainId,contract:locker,token:AXO.address,days:0,
  amount:enabled?show(minimum):null,url:'https://gempad.app/create/lock'
 });
 const apiKey=env.AXO_ALCHEMY_API_KEY||env.ALCHEMY_API_KEY;
 const publicRpc='https://rpc.mainnet.chain.robinhood.com';

 async function snapshot({owner,lockId,reviewBlockAt},listing){
  // Use one node for the entire simulated block. Never forward provider credentials to public RPC.
  const key=listing==='quote'?null:apiKey;
  const url=key?'https://robinhood-mainnet.g.alchemy.com/v2':publicRpc;
  check(enabled,'GemPad access is unavailable until AXO lock settings are configured.',503);
  if(!listing)check(typeof lockId==='string'&&/^(0|[1-9]\d{0,77})$/.test(lockId)&&BigInt(lockId)<=MaxUint256,
   'Enter the numeric GemPad lock ID from Robinhood Chain.');
  let wallet;
  try{wallet=getAddress(owner);}catch{}
  check(wallet&&wallet!==ZeroAddress,'Sign in with the wallet that owns the lock.',401);
  const index=listing?null:BigInt(lockId),signal=AbortSignal.timeout(10000);
  const headers={'content-type':'application/json'};
  if(key)headers.authorization='Bearer '+key;
  let seq=0;
  async function rpc(method,params=[]){
   const id=++seq,response=await fetchImpl(url,{method:'POST',headers,signal,redirect:'error',cache:'no-store',
    body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
   const data=response.ok&&await response.json();
   requireRpc(data&&data.jsonrpc==='2.0'&&data.id===id&&!data.error&&data.result!=null);
   return data.result;
  }
  try{
   const [network,head]=await Promise.all([rpc('eth_chainId'),rpc('eth_getBlockByNumber',['latest',false])]);
   const block=head.number,blockAt=Number(head.timestamp)*1000;
   requireRpc(hex(network)&&BigInt(network)===BigInt(AXO.chainId)&&hex(block)&&BigInt(block)>0n&&
    hex(head.hash)&&head.hash.length===66&&hex(head.timestamp)&&Number.isSafeInteger(blockAt)&&
    now()-blockAt<=90000&&blockAt<=now()+15000);
   async function read(to,name,args=[]){
    const raw=await rpc('eth_call',[{to,data:gem.encodeFunctionData(name,args)},block]);
    requireRpc(hex(raw)&&raw.length<=131074);
    const decoded=gem.decodeFunctionResult(name,raw);
    requireRpc(gem.encodeFunctionResult(name,decoded)===raw.toLowerCase());
    return decoded;
   }
   const [active,[count],[decimals]]=await Promise.all([
    rpc('eth_getStorageAt',[locker,implementationSlot,block]),read(locker,'getTotalLockCount'),read(AXO.address,'decimals')
   ]);
   check(hex(active)&&active.toLowerCase()===implementationWord,'GemPad implementation changed. Recheck locker support before registering.',503);
   requireRpc(decimals===BigInt(AXO.decimals));
   if(listing==='readiness'||listing==='quote'){
    const quote=listing==='quote'?await raidQuote({rpc,read,wallet,block,blockAt,reviewBlockAt,count}):null;
    const again=await rpc('eth_getBlockByNumber',[block,false]);
    requireRpc(again.hash===head.hash&&again.number===block&&again.timestamp===head.timestamp&&now()-blockAt<=90000);
    if(quote)check(Math.abs(now()-quote.blockAt)<=90000,'The lock preview expired. Review it again.',409);
    return {checkedAt:now(),block,blockAt,...quote};
   }
   const rows=[];
   function consider(entry){
    requireRpc(entry.id<count&&(listing||entry.id===index));
    const eligible=(ok,msg)=>{if(!listing)check(ok,msg,403);return ok;};
    if(!eligible(entry.token.toLowerCase()===AXO.address&&entry.nftManager===ZeroAddress&&entry.nftId===0n,
     'Choose a standard AXO token lock on Robinhood Chain.'))return;
    if(!eligible(entry.owner===wallet,'The signed wallet must be the current GemPad lock owner.'))return;
    if(!eligible(entry.cycle===0n&&entry.tgeBps===0n&&entry.cycleBps===0n,
     'Use a standard timed lock. Vesting schedules are unsupported.'))return;
    const lockedAt=Number(entry.lockDate)*1000,unlockAt=Number(entry.tgeDate)*1000;
    requireRpc(lockedAt>0&&lockedAt<=blockAt&&unlockAt>lockedAt);
    if(!eligible(entry.unlockedAmount===0n&&unlockAt>Math.max(blockAt,now()),'This GemPad lock expired or was released.'))return;
    if(!eligible(entry.amount>=minimum,'Lock at least '+config.amount+' AXO in one active GemPad token lock.'))return;
    rows.push({lockId:entry.id.toString(),raw:entry.amount,lockedAt,unlockAt});
   }
   if(listing){
    // Only the signed manager's normal token index. Full verification by ID
    // still runs independently during activation and every publication.
    const [size]=await read(locker,'normalLockCountForUser',[wallet]);
    requireRpc(size<=count);
    const limit=Number(size>12n?12n:size);
    for(let i=0;i<limit;i+=4){
     const batch=Array.from({length:Math.min(4,limit-i)},(_,k)=>
      read(locker,'normalLockForUserAtIndex',[wallet,size-1n-BigInt(i+k)]));
     for(const [entry] of await Promise.all(batch))consider(entry);
    }
    if(!rows.length)return [];
   }else{
    check(index<count,'GemPad did not return this Robinhood lock ID.',404);
    const [entry]=await read(locker,'getLockAt',[index]);
    consider(entry);
   }
   const [totals,[held],again]=await Promise.all([
    read(locker,'cumulativeLockInfo',[AXO.address]),read(AXO.address,'balanceOf',[locker]),
    rpc('eth_getBlockByNumber',[block,false])
   ]);
   requireRpc(totals.projectToken.toLowerCase()===AXO.address&&totals.factory===ZeroAddress&&
    totals.amount>=rows.reduce((sum,row)=>sum+row.raw,0n)&&held>=totals.amount&&
    again.number===block&&again.hash===head.hash&&again.timestamp===head.timestamp);
   const checkedAt=now();
   requireRpc(checkedAt-blockAt<=90000);
   const activeRows=rows.filter(row=>row.unlockAt>checkedAt)
    .map(({lockId,raw,lockedAt,unlockAt})=>({lockId,amount:show(raw),lockedAt,unlockAt}));
   if(listing)return activeRows;
   check(activeRows.length,'The GemPad lock expired during verification.',403);
   return {...activeRows[0],checkedAt,block,blockAt};
  }catch(e){
   if(e?.publicMessage)throw e;
   check(false,'A fresh Robinhood GemPad lock could not be verified. Try again shortly.',503);
  }
 }
 return {config,quote:input=>snapshot(input,'quote'),readiness:()=>snapshot({owner:AXO.address},'readiness'),verify:input=>snapshot(input,false),find:input=>snapshot(input,true)};
}
