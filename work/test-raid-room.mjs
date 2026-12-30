import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {createRaidForwarder} from './axo-raid-forwarder.mjs';
import {raidBot,checkRaidConfiguration} from './axo-raid-telegram.mjs';
import {createRaidRoom} from './axo-raid-room.mjs';
import {publicOrigin} from './axo-request-origin.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-raids-'));
const chat=-1000090909,secret='r'.repeat(48),env={AXO_RAIDS_ENABLED:'1',AXO_RAID_CHAT_ID:String(chat),AXO_RAID_WEBHOOK_SECRET:secret,AXO_TELEGRAM_BOT_TOKEN:'test'};
const calls=[],removed=new Set();
let time=Date.now(),sends=0,update=1,tier='holder',failSend=false;
async function mock(url,init){
 const name=url.split('/').pop(),d=JSON.parse(init.body);
 calls.push({name,d});
 let result;
 if(name==='getMe')result={id:99,is_bot:true,username:'AxoTestBot'};
 else if(name==='getChat')result={id:chat,title:'Pilot',type:'supergroup'};
 else if(name==='getChatMember'){
  assert.equal(String(chat),d.chat_id);
  result={status:removed.has(d.user_id)?'left':[99,1].includes(d.user_id)?'administrator':'member',user:{id:d.user_id,is_bot:d.user_id===99}};
 }else if(name==='answerCallbackQuery')result=true;
 else if(name==='editMessageText')result={message_id:d.message_id};
 else if(name==='sendMessage'){
  if(failSend&&String(d.chat_id)===String(chat))throw Error('uncertain');
  result={message_id:++sends};
 }else assert.fail(name);
 return Response.json({ok:true,result});
}
const options={file:path.join(dir,'state.json'),env,now:()=>time,fetchImpl:mock,auth:{
 verifiedSession:()=>({address:'wallet'}),
 checkRaidHost:async()=>({b:{tier:{id:tier}}})
}};
let app=createRaidRoom(options);
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/api/raids/';
const cookies={};
async function request(who,route,d,status=200,extra={}){
 const r=await fetch(base+route,{method:d?'POST':'GET',headers:{origin:publicOrigin(),'x-axo-request':'1',cookie:cookies[who]||'','content-type':'application/json',...extra},body:d&&JSON.stringify(d)});
 const j=await r.json();assert.equal(r.status,status,JSON.stringify(j).slice(0,200));
 if(r.headers.get('set-cookie'))cookies[who]=r.headers.get('set-cookie').split(';')[0];return j;
}
const relay=d=>request(0,'telegram',{update_id:update++,...d},200,{'x-telegram-bot-api-secret-token':secret});
const auth=async who=>{
 const link=await request(who,'link',{});
 const msg={message:{from:{id:who},chat:{id:who,type:'private'},date:Math.floor(time/1000),text:'/start '+new URL(link.url).searchParams.get('start')}};
 await relay(msg);
 const dm=calls.at(-1);assert.equal(dm.d.chat_id,who);
 await relay(msg);assert.equal(calls.at(-1),dm);
 const code=dm.d.text.match(/\d{6}/)[0];
 await request(who,'verify',{code:'000000'},401);
 await request(who,'verify',{code});
 await request(who,'verify',{code},401);
 return (await request(who,'state')).me;
};
const wait=async fn=>{for(let i=0;i<80;i++){if(await fn())return;await new Promise(r=>setTimeout(r,10));}assert.fail('Timed out');};
const posts=()=>calls.filter(x=>x.name==='sendMessage'&&String(x.d.chat_id)===String(chat));
try{
 const forward=createRaidForwarder({env,fetchImpl:(_,init)=>fetch(base+'telegram',init)});
 assert.equal(await forward({update_id:111,message:{chat:{id:chat},text:'unrelated chat'}}),false);
 assert.equal(await forward({update_id:112,message:{chat:{id:chat+1},text:'/raid'}}),false);
 assert.equal(await forward({update_id:113,message:{chat:{id:chat},from:{id:2},date:Math.floor(time/1000),text:'/room'}}),true);
 assert.equal(posts()[0].d.reply_markup.inline_keyboard[0][0].url,publicOrigin()+'/raids/?raidTab=raid');
 calls.length=0;
 await request(0,'telegram',{},403);
 await request(0,'action',{},403,{origin:'https://example.org'});
 await request(0,'action',{action:'join'},401);
 const host=await auth(1),member=await auth(2),other=await auth(3);
 assert.notEqual(host,member);assert.notEqual(member,other);
 const raid={action:'create',type:'raid',title:'Build a guide',brief:'Team up on a useful answer.',roles:['Editor','Artist'],minutes:10};
 tier='public';await request(2,'action',raid,403);tier='holder';
 await request(1,'action',{...raid,link:'https://example.org'},400);
 const first=(await request(1,'action',raid)).rooms[0];
 await wait(async()=> (await request(1,'state')).rooms[0].delivery==='Posted');
 assert.equal(posts().length,1);assert(!posts()[0].d.text.includes(raid.brief));
 assert.equal((await request(0,'state')).rooms,undefined);
 await request(1,'action',raid,409);
 const act=(who,action,rest={},status=200)=>request(who,'action',{round:first.id,index:0,action,...rest},status);
 const cb={id:'join',from:{id:2},message:{chat:{id:chat},message_id:sends},data:posts()[0].d.reply_markup.inline_keyboard[0][0].callback_data};
 await relay({callback_query:{...cb,message:{...cb.message,message_id:94}}});
 assert.equal((await request(1,'state')).rooms[0].joined.length,1);
 await relay({callback_query:cb});
 assert.equal((await request(1,'state')).rooms[0].joined.length,2);
 const verifyQuest=(n,type,at=time)=>app.petQuest({headers:{cookie:cookies[n]}},type,new Date(at).toISOString().slice(0,10));
 await assert.rejects(verifyQuest(0,'raid'),{status:401});
 await act(2,'claim');await assert.rejects(verifyQuest(2,'raid'),{status:409});await act(3,'claim',{},409);
 await act(3,'submit',{work:'wrong owner'},403);
 await act(3,'help',{owner:member,work:'Use the new receipt.'});
 await act(2,'submit',{work:'Check source dates.'});
 const receipt=await verifyQuest(2,'raid');assert.match(receipt,/^[a-f0-9]{64}$/);
 assert.notEqual(await verifyQuest(3,'raid'),receipt);
 await assert.rejects(verifyQuest(3,'raid',time+86400000),{status:409});
 assert.equal((await request(1,'state')).rooms[0].contributions,undefined);
 await act(3,'thanks');await act(3,'thanks',{},400);
 await act(3,'close',{},403);await act(1,'close');
 time+=6000;await app.flush();assert.equal(calls.at(-1).name,'editMessageText');
 assert.equal(posts().length,1);
 const hunt=(await request(1,'action',{...raid,type:'hunt'})).rooms[0];
 const thread={round:hunt.id,link:'https://x.com/Example/status/12345?s=2',question:'How does it work?'};
 await act(2,'thread',thread);await act(3,'thread',{...thread,link:'https://twitter.com/other/status/12345'},409);
 assert.notEqual(await verifyQuest(2,'hunt'),receipt);
 removed.add(2);await assert.rejects(verifyQuest(2,'hunt'),{status:403});await act(2,'claim',{round:hunt.id},401);
 await request(3,'action',{action:'pause'},403);
 time+=610000;await app.flush();await act(3,'claim',{round:hunt.id},409);
 assert((await request(1,'state')).rooms.every(r=>r.done));
 await request(1,'action',{action:'pause'});await request(1,'action',raid,409);
 await request(1,'action',{action:'resume'});
 failSend=true;time+=6000;await request(1,'action',raid);
 await wait(()=>calls.filter(x=>x.name==='sendMessage'&&x.d.text.includes(raid.title)).length===2);
 await new Promise(r=>setTimeout(r,60));
 const before=posts().length;app=createRaidRoom(options);time+=6000;await app.flush();
 assert.equal(posts().length,before);assert.equal((await request(1,'state')).me,undefined);
 assert(!(await fs.readFile(options.file,'utf8')).includes(secret));
 assert(!calls.some(x=>['getUpdates','setWebhook'].includes(x.name)));

 // The receiver tells us its own authenticated ID. Never reuse the market bot
 // or accept a different receiver just because it has the relay secret.
 const dedicated='99:'+'x'.repeat(35);
 const selected={...env,AXO_RAID_TELEGRAM_BOT_TOKEN:dedicated,AXO_RAID_BOT_USERNAME:'@aXoTestBot',AXO_PROJECT_RAIDS_ENABLED:'1'};
 const configured={...options,file:path.join(dir,'dedicated.json'),env:selected,
  auth:{verifiedSession:()=>({id:'session',address:'0x'+'b'.repeat(40),expiresAt:time+60000})},
  fetchImpl:(url,init)=>{
   assert.ok(url.startsWith('https://api.telegram.org/bot'+dedicated+'/'));
   return mock(url,init);
  }};
 const dedicatedBot=raidBot(configured);
 assert.notEqual(dedicatedBot.scope,raidBot(options).scope);
 calls.length=0;
 await assert.rejects(checkRaidConfiguration({...options,requireDedicated:true}),{status:503});
 await assert.rejects(checkRaidConfiguration({...configured,env:{...selected,AXO_RAID_CHAT_ID:''}}),{status:503});
 assert.equal(calls.length,0);
 const projectsOnly=await checkRaidConfiguration({...configured,env:{...selected,AXO_RAIDS_ENABLED:'0',AXO_RAID_CHAT_ID:''},requireDedicated:true});
 assert.deepEqual(projectsOnly,{mode:'dedicated',username:'AxoTestBot',projects:true,pilot:null});
 assert.deepEqual(calls.map(c=>c.name),['getMe']);
 assert.deepEqual(await checkRaidConfiguration(options),{mode:'shared',username:'AxoTestBot',projects:false,pilot:{title:'Pilot',type:'supergroup'}});
 assert.deepEqual(calls.map(c=>c.name),['getMe','getMe','getChat','getChatMember']);
 for(const name of ['RAID_TG_BOT','raid_tg_bot']){
  const alias=raidBot({...configured,env:{...env,[name]:dedicated}});
  assert.equal(alias.scope,dedicatedBot.scope);
  assert.equal((await alias.setup()).username,'AxoTestBot');
 }
 assert.equal(raidBot({...options,env:{...env,RAID_TG_BOT:'@raid_tg_bot'}}).scope,raidBot(options).scope);
 for(const change of [{AXO_RAID_TELEGRAM_BOT_TOKEN:'@raid_tg_bot'},{AXO_RAID_TELEGRAM_BOT_TOKEN:'99:invalid'}]){
  const offline=raidBot({...configured,env:{...selected,...change}});
  assert(!offline.enabled&&!offline.projectEnabled);
 }
 app=createRaidRoom(configured);
 const receiver=botId=>createRaidForwarder({env:selected,botId,fetchImpl:(_,init)=>fetch(base+'telegram',init)});
 const command={update_id:update++,message:{chat:{id:chat},from:{id:3},date:Math.floor(time/1000),text:'/room'}};
 calls.length=0;failSend=false;
 await assert.rejects(receiver()(command),/403/);
 await assert.rejects(receiver(98)(command),/403/);
 assert.equal(await receiver(99)({callback_query:{data:'rr:join:'+'x'.repeat(24),message:{chat:{id:chat},from:{id:98}}}}),false);
 assert.equal(calls.length,0);
 assert.equal(await receiver(99)(command),true);
 assert.equal(calls[0].name,'getMe');assert.equal(posts().length,1);
 const manager={owner:'0x'+'b'.repeat(40)};
 const projectLink=await request(0,'projects/link',manager);
 assert.ok(projectLink.url.startsWith('https://t.me/AxoTestBot?start=pr_'));
 assert(!JSON.stringify(projectLink).includes(dedicated));
 assert.ok((await request(0,'link',{})).url.startsWith('https://t.me/AxoTestBot?start=rr_'));
 for(const change of [{AXO_RAID_BOT_USERNAME:'WrongBot'},{AXO_RAID_TELEGRAM_BOT_TOKEN:'98:'+'x'.repeat(35)}]){
  app=createRaidRoom({...configured,env:{...selected,...change},fetchImpl:mock});
  calls.length=0;
  await request(0,'projects/link',manager,503);
  await request(0,'link',{},503);
  await assert.rejects(receiver(change.AXO_RAID_TELEGRAM_BOT_TOKEN?98:99)(command),/503/);
  assert(calls.every(c=>c.name==='getMe'));
 }
 console.log('Raid Room • verified pairing, membership, origin, claims, recaps, bot edits, pause, expiry and restart passed.');
}finally{server.close();await fs.rm(dir,{recursive:true,force:true});}
