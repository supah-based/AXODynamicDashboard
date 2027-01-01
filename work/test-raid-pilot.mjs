// This rehearsal runs only on localhost. No wallet, Telegram or RPC calls
// reach any real provider. Fixtures contain no account credentials.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {Interface,encodeBytes32String,toBeHex} from 'ethers';
import {AXO} from './axo-identity.mjs';
import {createRaidRoom} from './axo-raid-room.mjs';
import {raidBot} from './axo-raid-telegram.mjs';
import {inspectPilot} from './axo-raid-pilot.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-pilot-check-'));
const file=path.join(dir,'pilot.json');
const chat=-1000099999,bot=81;
const env={
 AXO_RAIDS_ENABLED:'1',AXO_PROJECT_RAIDS_ENABLED:'1',AXO_RAID_CHAT_ID:String(chat),
 AXO_RAID_WEBHOOK_SECRET:'p'.repeat(48),AXO_RAID_TELEGRAM_BOT_TOKEN:bot+':'+'x'.repeat(42),
 AXO_RAID_BOT_USERNAME:'PilotTestBot'
};
let time=1_860_000_000_000,mode='';
const calls=[],forbidden=[];
const gem=new Interface(['function getTotalLockCount() view returns (uint256)']);
const hex=n=>toBeHex(n,32);
async function simulate(url,init){
 const input=JSON.parse(init.body);
 function reject(name){forbidden.push(name);throw Error('Unexpected request');}
 if(url.startsWith('https://api.telegram.org/')){
  const method=url.split('/').pop();
  calls.push(method);
  if(method!=='getMe'&&input.chat_id!==String(chat))reject('wrong destination');
  let result;
  if(method==='getMe')result={id:mode==='wrongBot'?82:bot,username:'PilotTestBot',is_bot:true};
  else if(method==='getChat')result={id:mode==='mismatch'?chat-1:chat,title:'Private pilot title',type:mode==='group'?'supergroup':'channel'};
  else if(method==='getChatMember'&&input.user_id===bot)result={
   user:{id:bot,is_bot:mode!=='human'},status:mode==='removed'?'member':'administrator',
   can_post_messages:mode==='group'?undefined:mode!=='restricted'
  };
  else reject(method);
  return Response.json({ok:true,result});
 }
 if(url!=='https://rpc.mainnet.chain.robinhood.com')reject('wrong network');
 const {id,method,params}=input;
 calls.push(method);
 const number='0x20',hash=hex(7);
 let result;
 if(method==='eth_chainId')result=mode==='wrongChain'?'0x1':'0x1237';
 else if(method==='eth_getBlockByNumber')result={
  number,hash:mode==='reorg'&&params[0]===number?hex(8):hash,
  timestamp:'0x'+(time/1000-(mode==='stale'?120:1)).toString(16)
 };
 else if(method==='eth_getStorageAt')result=mode==='changedLocker'?hex(0):'0x'+'0'.repeat(24)+'4e3d4493f6ad5e4fa50f25fd6f982f02f06d3b91';
 else if(method==='eth_getCode'&&params[0]===AXO.address)result='0xabc0';
 else if(method==='eth_call'){
  const [{to,data},tag]=params;
  if(tag!==number)reject('unpinned');
  if(to===AXO.address){
   if(data==='0x313ce567')result=hex(mode==='decimals'?6:18);
   else if(data==='0x18160ddd')result=hex(10n**28n);
   else if(data==='0x95d89b41')result=encodeBytes32String('AXO');
   else if(data.toLowerCase()==='0x70a08231'+AXO.address.slice(2).padStart(64,'0'))result=hex(0);
   else reject('other token call');
  }else if(data===gem.encodeFunctionData('getTotalLockCount'))result=hex(20);
  else reject('unexpected locker read');
 }else reject(method);
 return Response.json({id,jsonrpc:'2.0',result});
}
const options={file,env,fetchImpl:simulate,now:()=>time};
const scope=raidBot(options).scope;
const room={id:'private',joined:['alias'],host:'private alias',title:'Private title',brief:'Private brief',
 items:[],done:false,dirty:true,type:'raid',end:time+30000};
const fixture={version:1,scope,rooms:[room,{...room,type:'hunt'},{...room,end:time-2000},{...room,done:true}]};
const raw=JSON.stringify(fixture);
let app=createRaidRoom({...options,env:{...env,AXO_RAIDS_ENABLED:'0'}});
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/api/raids/pilot';
async function query(status=200,method='GET'){
 const r=await fetch(base+'?chat=other&refresh=1',{method});
 assert.equal(r.status,status);
 assert.match(r.headers.get('cache-control'),/no-store/);
 return r.json();
}
try{
 assert.equal((await query()).telegram,'offline');
 assert.deepEqual(calls,[]);
 await fs.writeFile(file,raw);
 app=createRaidRoom(options);
 await query(405,'POST');
 assert.deepEqual(calls,[]);
 const results=await Promise.all(Array.from({length:12},()=>query()));
 for(const result of results)assert.deepEqual(result,{
  enabled:true,paused:false,ready:true,checkedAt:time,telegram:'verified',
  token:'verified',blockAt:time-1000,liveRaids:1,liveHunts:1
 });
 for(const key of ['getMe','getChat','getChatMember','eth_chainId'])assert.equal(calls.filter(s=>s===key).length,1);
 const n=calls.length;
 time+=30000;
 assert.equal((await query()).liveRaids,0);
 assert.equal(calls.length,n);
 time+=30000;mode='restricted';
 let limited=await query();
 assert.equal(limited.ready,false);assert.equal(limited.telegram,'unavailable');
 const errors=calls.length;await query();assert.equal(calls.length,errors);
 for(const wrong of ['wrongBot','human','mismatch','removed','wrongChain','stale','reorg','decimals']){
  mode=wrong;time+=60000;
  const r=await query();
  assert.equal(r.ready,false,wrong);
  const tokenIssue=['wrongChain','stale','reorg','decimals'].includes(wrong);
  assert.equal(r[tokenIssue?'token':'telegram'],'unavailable',wrong);
  if(tokenIssue)assert.equal(r.blockAt,null);
 }
 mode='group';time+=60000;
 assert.equal((await query()).ready,true);
 assert.equal(await fs.readFile(file,'utf8'),raw);
 assert.deepEqual(await fs.readdir(dir),['pilot.json']);
 await fs.writeFile(file,JSON.stringify({...fixture,paused:true}));
 app=createRaidRoom(options);
 const paused=await query();
 assert.equal(paused.paused,true);assert.equal(paused.ready,false);
 await fs.writeFile(file,JSON.stringify({...fixture,scope:'elsewhere'}));
 app=createRaidRoom(options);
 const prior=calls.length;
 await query(503);
 assert.equal(prior,calls.length);
 await assert.rejects(inspectPilot({...options,env:{...env,AXO_RAIDS_ENABLED:'0'}}));
 await assert.rejects(inspectPilot({...options,env:{...env,AXO_RAID_TELEGRAM_BOT_TOKEN:'',AXO_TELEGRAM_BOT_TOKEN:'fixture'}}));
 assert.equal(prior,calls.length);
 assert.deepEqual(await inspectPilot(options),{projects:true,blockAt:time-1000,lockAmount:'5000000'});
 mode='changedLocker';await assert.rejects(inspectPilot(options),/implementation changed/);
 assert.deepEqual(forbidden,[]);
 console.log('AXO pilot passed • isolated bot admin and channel permissions, reserved chat, exact AXO and GemPad reads, expiry, concurrent checks, no leaked IDs or dispatches.');
}finally{
 server.close();
 await fs.rm(file,{force:true});
 await fs.rmdir(dir);
}
