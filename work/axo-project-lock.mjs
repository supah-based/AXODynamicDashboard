// Read-only GemPad standard token locks on Robinhood mainnet. Configuration,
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
 const url=apiKey?'https://robinhood-mainnet.g.alchemy.com/v2':'https://rpc.mainnet.chain.robinhood.com';

 async function snapshot({owner,lockId},listing){
  check(enabled,'GemPad access is unavailable until AXO lock settings are configured.',503);
  if(!listing)check(typeof lockId==='string'&&/^(0|[1-9]\d{0,77})$/.test(lockId)&&BigInt(lockId)<=MaxUint256,
   'Enter the numeric GemPad lock ID from Robinhood Chain.');
  let wallet;
  try{wallet=getAddress(owner);}catch{}
  check(wallet&&wallet!==ZeroAddress,'Sign in with the wallet that owns the lock.',401);
  const index=listing?null:BigInt(lockId),signal=AbortSignal.timeout(10000);
  const headers={'content-type':'application/json'};
  if(apiKey)headers.authorization='Bearer '+apiKey;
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
   if(listing==='readiness'){
    const again=await rpc('eth_getBlockByNumber',[block,false]);
    requireRpc(again.hash===head.hash&&again.number===block&&again.timestamp===head.timestamp&&now()-blockAt<=90000);
    return {checkedAt:now(),block,blockAt};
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
 return {config,readiness:()=>snapshot({owner:AXO.address},'readiness'),verify:input=>snapshot(input,false),find:input=>snapshot(input,true)};
}
