// Isolated HTTP boundary with synthetic sessions. No traffic leaves loopback.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {AbiCoder} from 'ethers';
import {createRaidForwarder} from './axo-raid-forwarder.mjs';
import {createRaidRoom} from './axo-raid-room.mjs';
import {publicOrigin} from './axo-request-origin.mjs';
import {AXO} from './axo-identity.mjs';
import {check} from './axo-community-store.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-projects-'));
const file=path.join(dir,'pilot.json');
const env={AXO_PROJECT_RAIDS_ENABLED:'1',AXO_RAID_WEBHOOK_SECRET:'p'.repeat(48),AXO_TELEGRAM_BOT_TOKEN:'test'};
const wallet=i=>'0x'+String(i).padStart(40,'0');
const chat=-10055555555,other=-10055555556,unit=10n**18n;
const word=n=>'0x'+n.toString(16).padStart(64,'0');
let time=Date.now(),update=1,now=()=>time,botReads=0,currentSalt='',held=unit,wrongNetwork=false,stale=false,botAllowed=true,
 managerAllowed=true,removed=false,failSend=false,locked=true,badToken=false,chainChanged=false;
let duringCheck=null,restricted=null;
const sent=[],dm=[],calls=[],verified=[],config={enabled:true,contract:wallet(17),token:wallet(4),amount:'5000000',days:0,chainId:4663,url:'https://gempad.app/create/lock'};
const raidTerm=30*86400000;
let expires=time+3*86400000;
const lock={config,async readiness(){return {checkedAt:now()};},async find({owner}){
 if(owner===wallet(2))return [];
 assert.equal(owner,wallet(1));
 return [{lockId:'10',amount:config.amount,unlockAt:expires,lockedAt:expires-raidTerm},{lockId:'9',unlockAt:time-1}];
},async verify({owner,lockId}){
 verified.push({owner,lockId});
 check(locked&&owner===wallet(1)&&['10','12'].includes(lockId),'Invalid GemPad owner',403);
 if(duringCheck){const f=duringCheck;duringCheck=null;await f();}
 return {lockId,amount:config.amount,unlockAt:expires,lockedAt:expires-raidTerm,checkedAt:now()};
}};
async function mock(url,init){
 const data=JSON.parse(init.body);
 if(url.startsWith('https://api.telegram.org/')){
  const method=url.split('/').pop();
  let result;
  if(method==='getMe'){botReads++;result={id:99,is_bot:true,username:'AxoTestBot'};}
  else if(method==='getChat'){
   const which=data.chat_id==='@AxoCrew'?chat:Number(data.chat_id);
   assert.ok([chat,other].includes(which));
   result={id:which,type:which===chat?'channel':'supergroup',title:'Private crew',username:'AxoCrew'};
  }else if(method==='getChatMember'){
   const uid=data.user_id;
   const bot=uid===99,admin=uid===1;
   result={user:{id:uid,is_bot:bot},status:bot||admin?'administrator':uid===3||removed?'left':'member',
    can_post_messages:bot?botAllowed:admin&&managerAllowed};
   if(uid===2&&restricted!==null)Object.assign(result,{status:'restricted',is_member:true,can_send_messages:restricted});
  }else if(method==='sendMessage'){
   if(Number(data.chat_id)>0)dm.push(data);
   else{sent.push(data);if(failSend)throw Error('response lost');}
   result={message_id:sent.length+dm.length,chat:{id:Number(data.chat_id)}};
  }else throw Error('Unexpected bot method');
  return Response.json({ok:true,result});
 }
 const axoNet=url==='https://rpc.mainnet.chain.robinhood.com';
 if(!axoNet)assert.equal(url,'https://mainnet.base.org');
 calls.push(data);
 const {id,method,params}=data;
 let result;
 if(method==='eth_chainId')result=wrongNetwork?'0x1':axoNet?'0x1237':'0x2105';
 else if(method==='eth_getBlockByNumber'){
  assert.ok(['latest','0xa'].includes(params[0]));
  result={number:'0xa',hash:word(chainChanged&&params[0]!=='latest'?4:3),timestamp:'0x'+Math.floor(now()/1000-(stale?180:1)).toString(16)};
 }else if(method==='eth_getCode')result=badToken?'0x':'0x6080';
 else if(method==='eth_call'){
  assert.equal(params[0].to,axoNet?AXO.address:wallet(7));
  assert.equal(params[1],'0xa');
  const selector=params[0].data.slice(0,10);
  result={'0x18160ddd':word(unit*20n),'0x313ce567':word(18),'0x95d89b41':AbiCoder.defaultAbiCoder().encode(['string'],['FISH']),'0x70a08231':word(held)}[selector];
  assert.ok(result);
 }else throw Error('Unexpected RPC method');
 return Response.json({id,jsonrpc:'2.0',result});
}
const auth={verifiedSession(req){
 const n=Number(req.headers['x-player']);
 if(!n)throw Error();
 return {address:wallet(n),id:'s'+n+currentSalt,expiresAt:now()+7200000};
}};
const options={file,auth,env,projectLock:lock,now,fetchImpl:mock};
let room=createRaidRoom(options);
const server=http.createServer((req,res)=>room.handle(req,res,new URL(req.url,'http://localhost')));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/api/raids',cookies={};
const forward=createRaidForwarder({env,fetchImpl:(url,data)=>fetch(base+'/telegram',data)});
async function request(who,route='',d,status=200,extra={}){
 const r=await fetch(base+'/projects'+route,{method:d?'POST':'GET',headers:{origin:publicOrigin(),'x-axo-request':'1',cookie:cookies[who]||'',
  'content-type':'application/json','x-player':String(who),...extra},body:d&&JSON.stringify({owner:wallet(who),...d})});
 const j=await r.json();if(status)assert.equal(r.status,status,JSON.stringify(j).slice(0,200));
 assert.equal(r.headers.get('cache-control'),'private, no-store');
 if(r.headers.get('set-cookie'))cookies[who]=r.headers.get('set-cookie').split(';')[0];
 return status?j:r.status;
}
async function link(who){
 const {url}=await request(who,'/link',{});
 assert.match(url,/^https:\/\/t\.me\/AxoTestBot\?start=pr_[\w-]{24}$/);
 const msg={message:{from:{id:who},chat:{id:who,type:'private'},date:Math.floor(time/1000),text:'/start '+new URL(url).searchParams.get('start')}};
 assert.ok(await forward({update_id:update++,...msg}));
 const message=dm.at(-1);assert.equal(message.chat_id,who);
 await forward({update_id:update++,...msg});assert.equal(dm.at(-1),message);
 const code=message.text.match(/\d{6}/)[0];
 await request(who,'/verify',{},401);
 await request(who,'/verify',{code:'000000'},401);
 await request(who,'/verify',{code});
 await request(who,'/verify',{code},401);
 assert.ok((await request(who)).linked);
}
const draft={chatId:'@AxoCrew',chain:'base',token:wallet(7),threshold:'1',name:'Fish Tank'};
try{
 await verifyLockPreview();
 assert.equal((await request(0)).enabled,true);
 assert.equal((await request(0)).signed,false);
 assert.equal(botReads,0);
 await request(0,'/prepare',draft,401);
 await request(1,'/prepare',draft,401);
 await request(1,'/link',{},403,{origin:'https://example.com'});
 await request(1,'/link',{owner:wallet(2)},401);
 assert.equal(await forward({message:{chat:{type:'private'},text:'unrelated'}}),false);
 assert.equal((await fetch(base+'/telegram',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,403);
 await link(1);await link(2);await link(3);
 assert.equal((await request(1)).username,'AxoTestBot');assert.equal(botReads,1);
 currentSalt='changed';assert.equal((await request(1)).linked,false);currentSalt='';
 await request(2,'/prepare',draft,403);
 botAllowed=false;await request(1,'/prepare',draft,403);botAllowed=true;
 managerAllowed=false;await request(1,'/prepare',draft,403);managerAllowed=true;
 wrongNetwork=true;await request(1,'/prepare',draft,503);wrongNetwork=false;
 stale=true;await request(1,'/prepare',draft,503);stale=false;
 badToken=true;await request(1,'/prepare',draft,503);badToken=false;
 chainChanged=true;await request(1,'/prepare',draft,503);chainChanged=false;
 await request(1,'/prepare',{...draft,threshold:'1e2'},400);
 await request(1,'/prepare',{...draft,threshold:'20'},422);
 await request(1,'/prepare',{...draft,chatId:'https://example.com'},400);
 const prepared=(await request(1,'/prepare',draft)).draft;
 assert.equal(prepared.chatTitle,'Private crew');
 assert.equal(prepared.symbol,'FISH');
 const {id}=prepared;
 assert.equal((await request(2)).draft,null);
 assert.equal((await request(1)).draft.id,id);
 assert.deepEqual((await request(1,'/locks',{})).locks.map(p=>p.lockId),['10']);
 assert.deepEqual((await request(2,'/locks',{})).locks,[]);
 // A valid preview cannot replace the lock ownership check at activation.
 locked=false;await request(1,'/register',{id,lockId:'10'},403);locked=true;
 await request(1,'/register',{id,lockId:'11'},403);
 await request(2,'/register',{id,lockId:'10'},409);
 assert.ok((await request(1,'/register',{id,lockId:'10'})).project.managed);
 assert.equal((await request(1)).draft,null);
 assert.equal((await request(1)).projects[0].lock.lockId,'10');
 await request(1,'/verify-lock',{lockId:'10'},409);
 await request(1,'/prepare',draft,409);
 const duplicate=(await request(1,'/prepare',{...draft,chatId:String(other)})).draft;
 assert.deepEqual((await request(1,'/locks',{})).locks,[]);
 await request(1,'/register',{id:duplicate.id,lockId:'10'},409);
 await request(2,'/pause',{id,paused:true},403);
 await request(1,'/pause',{id,paused:true});
 await request(2,'/eligibility',{id},409);
 await request(1,'/pause',{id,paused:false});
 await request(3,'/eligibility',{id},403);
 const post={id,link:'https://twitter.com/fish/status/12345?tracking=yes'};
 await request(2,'/post',{id,link:'https://example.org/fish/status/12345'},400);
 await request(2,'/post',{id,link:'https://x.com.evil.example/fish/status/12345'},400);
 assert.equal((await request(2,'/eligibility',{id})).eligible,false);
 await request(2,'/post',post,403);
 held=unit+1n;
 const approved=await request(2,'/eligibility',{id});
 assert.equal(approved.balance,'1.000000000000000001');assert.ok(approved.eligible);
 assert.equal(approved.chatTitle,'Private crew');
 held=0n;await request(2,'/post',post,403);held=unit+1n;
 stale=true;
 const failed=await request(2,'/post',post,503);
 assert.equal(failed.delivery,'not_sent');
 assert.match(failed.error,/fresh project token/);
 stale=false;
 locked=false;await request(2,'/post',post,403);locked=true;
 removed=true;await request(2,'/post',post,403);removed=false;
 restricted=false;
 await request(2,'/eligibility',{id},403);
 await request(2,'/post',post,403);
 restricted=true;assert.ok((await request(2,'/eligibility',{id})).eligible);
 restricted=null;
 managerAllowed=false;await request(2,'/post',post,403);managerAllowed=true;
 botAllowed=false;await request(2,'/post',post,403);botAllowed=true;
 duringCheck=()=>{currentSalt='expired';};await request(2,'/post',post,401);currentSalt='';
 assert.equal(sent.length,0);
 const receipts=await Promise.all([request(2,'/post',post,null),request(2,'/post',post,null)]);
 assert.deepEqual(receipts.sort(),[200,409]);
 assert.equal(sent.length,1);
 const first=sent[0];
 assert.equal(first.chat_id,String(chat));
 assert.equal(first.reply_markup.inline_keyboard[0][0].url,'https://x.com/fish/status/12345');
 assert.match(first.reply_markup.inline_keyboard[0][1].url,new RegExp(id+'$'));
 assert.ok(!JSON.stringify(first).includes(wallet(2)));
 const guest=JSON.stringify(await request(0));
 for(const hidden of [wallet(1),wallet(2),'Private crew',String(chat),'lockId','12345'])assert.ok(!guest.includes(hidden),hidden);
 await request(2,'/post',{id,link:'https://x.com/alias/status/12345'},409);
 const second={id,link:'https://x.com/i/status/11223344'};
 await request(2,'/post',second,429);time+=61*60000;
 failSend=true;
 const uncertain=await request(2,'/post',second);
 assert.equal(uncertain.status,'unconfirmed');
 assert.equal(uncertain.delivery,undefined);
 failSend=false;
 room=createRaidRoom(options);await link(2);
 await request(2,'/post',second,409);
 assert.equal((await request(2,'/eligibility',{id})).posts[0].status,'unconfirmed');
 assert.equal(sent.length,2);
 assert.ok(verified.length>=6&&calls.length>20);
 await request(2,'/logout',{});assert.equal((await request(2)).linked,false);
 await link(2);time=expires;
 await request(2,'/post',post,401);await link(2);
 await request(2,'/post',post,403);
 assert.equal((await request(0)).projects.length,0);
 await link(1);
 await request(1,'/renew',{id},403);
 expires+=86400000;
 await request(2,'/renew',{id},403);
 await request(1,'/renew',{id});
 assert.equal((await request(1)).projects[0].lock.unlockAt,expires);
 assert.equal((await request(0)).projects.length,1);
 // A replacement registration cannot reset the original chat's delivery
 // limits, even though no history is copied into its project directory.
 time=expires-60000;
 await link(1);await link(2);
 const beforeExpiry='https://x.com/fox/status/7733';
 assert.equal((await request(2,'/post',{id,link:beforeExpiry})).status,'posted');
 time=expires;expires+=86400000;
 const nextDraft=(await request(1,'/prepare',{...draft,chatId:String(chat)})).draft;
 const replacement=(await request(1,'/register',{id:nextDraft.id,lockId:'12'})).project;
 assert.deepEqual(replacement.posts,[]);
 const fresh={id:replacement.id,link:'https://x.com/fish/status/7788'};
 await request(1,'/post',{...fresh,link:beforeExpiry},409);
 await request(1,'/post',fresh,429);
 time+=11*60000;
 await request(2,'/post',fresh,429);
 await request(2,'/post',{...fresh,link:second.link},409);
 assert.equal((await request(1,'/post',fresh)).status,'posted');
 assert.deepEqual((await request(2,'/eligibility',{id:fresh.id})).posts.map(p=>p.link),[fresh.link]);
 room=createRaidRoom({...options,env:{}});
 assert.equal((await request(1)).enabled,false);
 await request(1,'/locks',{},503);
 await request(1,'/verify-lock',{lockId:'10'},503);
 assert.equal((await request(1)).projects[0].lock.lockId,'12');
 assert.equal(sent.length,4);
 const state=await fs.readFile(file+'.projects.json','utf8');
 for(const hidden of [env.AXO_RAID_WEBHOOK_SECRET,cookies[1],cookies[2],wallet(2)])assert.ok(!state.includes(hidden));
 await verifyServices(replacement.id);
 await verifyControls();
 await verifyDirectory();
 await verifyFixedTerms();
 console.log('Project Raids passed • signed manager, Telegram admin and membership, lock replay, exact balance gates, moderation, single dispatch, privacy, expiry and restart.');
}finally{
 server.close();await fs.rm(dir,{recursive:true,force:true});
}

async function verifyLockPreview(){
 const payload={lockId:'10'};
 for(const route of ['/locks','/verify-lock']){
  await request(0,route,payload,401);
  await request(1,route,{...payload,owner:wallet(2)},401);
  await request(1,route,payload,403,{origin:'https://example.com'});
  await request(1,route,undefined,405);
 }
 assert.equal(verified.length,0);
 assert.deepEqual(await request(2,'/locks',{}),{locks:[]});
 await request(2,'/verify-lock',payload,403);
 assert.deepEqual(verified.at(-1),{owner:wallet(2),lockId:'10'});
 await request(1,'/verify-lock',{lockId:'010'},400);
 await request(1,'/verify-lock',{lockId:10},400);
 const until=expires;
 expires=time;
 await request(1,'/verify-lock',payload,403);
 expires=until;
 duringCheck=()=>{currentSalt='expired';};
 await request(1,'/verify-lock',payload,401);
 currentSalt='';
 assert.deepEqual(await request(1,'/verify-lock',payload),{lock:{...payload,amount:config.amount,lockedAt:expires-raidTerm,unlockAt:expires}});
 await request(1,'/verify-lock',payload,429);
 for(let n=0;n<5;n++)assert.deepEqual(await request(1,'/locks',{}),{locks:[{...payload,amount:config.amount,lockedAt:expires-raidTerm,unlockAt:expires}]});
 await request(1,'/locks',{},429);
 time+=61000;
 await request(1,'/verify-lock',payload);
 const state=await request(1);
 assert.equal(state.linked,false);assert.equal(state.draft,null);assert.deepEqual(state.projects,[]);
 await request(1,'/register',payload,401);
 await assert.rejects(fs.stat(file+'.projects.json'),{code:'ENOENT'});
 assert.equal(botReads+dm.length+sent.length+calls.length,0);
 console.log('Lock preview passed • signed wallet, private summary, unused lock, session expiry, throttles and no Telegram or registration writes.');
}

async function verifyServices(id){
 const writes=[],account={key:'fish',userId:'555',username:'FishTeam'};
 let linked=true,uncertain=false,duringUpload=null;
 const projectX={
  enabled:true,shared:true,selfServe:true,
  apps:async owner=>owner===wallet(1)?[{key:'fish',label:'Fish Tank'}]:[],
  accounts:async owner=>owner===wallet(1)&&linked?[account]:[],
  begin:async ({session})=>({url:'https://x.com/i/oauth2/authorize?session='+session}),
  finish:async ({session,state,code})=>check(session==='s1'&&state==='nonce'&&code==='response','Check login.',403),
  verify:async ({owner,userId})=>{assert.equal(owner,wallet(1));assert.equal(userId,account.userId);return account;},
  publish:async payload=>{
   if(duringUpload)await duringUpload();
   try{await payload.beforeSend(account.username);}catch(e){e.delivery='not_sent';throw e;}
   writes.push(payload);if(uncertain)throw Error('response lost');return {url:'https://x.com/FishTeam/status/554321',postId:'554321'};},
  disconnect:async()=>{linked=false;}
 };
 room=createRaidRoom({...options,projectX});await link(1);await link(2);await link(4);
 const body={id,key:account.key,threshold:'3'},holder={id,username:account.username,threshold:'3'};
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFgAI/ScL1WQAAAABJRU5ErkJggg==';
 const submission={...holder,text:'A new community build 🐟',image,alt:'A mark'};
 const callback=await fetch(base+'/projects/x/callback?state=sensitive&code=secret');
 assert.equal(callback.status,200);assert.equal(callback.headers.get('referrer-policy'),'no-referrer');
 assert.doesNotMatch(await callback.text(),/secret|sensitive/);
 await request(2,'/x/complete',{state:'nonce',code:'response'},403);
 await request(1,'/x/complete',{state:'nonce',code:'response'});
 assert.equal((await request(0,'/x')).accounts.length,0);
 assert.equal((await request(1,'/x')).shared,true);
 assert.equal((await request(1,'/x')).selfServe,false);
 await request(1,'/x/add-app',{},403,{origin:'https://unrelated.example'});
 await request(2,'/x/configure',body,403);
 await request(1,'/x/configure',{...body,threshold:'1'},400);
 await request(1,'/x/configure',body);
 await request(1,'/settings',{id,threshold:'3',cooldownMinutes:30},409);
 await request(1,'/settings',{id,threshold:'3.000000000000000001',cooldownMinutes:30},409);
 assert.equal((await request(0)).projects[0].threshold,'1');
 assert.equal((await request(2,'/x')).projects[0].studio.key,undefined);
 held=unit*3n;
 assert.equal((await request(2,'/x/desk',{id})).eligible,false);
 await request(2,'/x/submit',submission,403);
 held++;
 await request(2,'/x/submit',{...submission,image:'data:text/html;base64,YQ=='},400);
 await request(2,'/x/submit',{...submission,threshold:'2'},409);
 await request(2,'/x/submit',{...submission,text:'🐟'.repeat(141)},400);
 await request(2,'/x/submit',submission);
 await request(2,'/x/submit',submission,409);
 const first=(await request(1,'/x/desk',{id})).drafts[0],review={id,draft:first.id};
 assert.equal(first.status,'pending');assert.equal(first.mine,false);assert.equal(first.image,true);
 assert.equal((await request(1,'/x/image',review)).image,image);
 assert.equal((await request(4,'/x/desk',{id})).drafts.length,0);
 await request(4,'/x/image',review,403);
 await request(2,'/x/publish',review,403);
 held=0n;await request(1,'/x/publish',review,403);held=unit*4n;
 restricted=false;await request(1,'/x/publish',review,403);restricted=null;
 locked=false;await request(1,'/x/publish',review,403);locked=true;
 duringUpload=()=>request(1,'/pause',{id,paused:true});
 assert.equal((await request(1,'/x/publish',review,409)).delivery,'not_sent');
 duringUpload=null;
 await request(1,'/pause',{id,paused:false});
 assert.equal(writes.length,0);
 const attempt=()=>request(1,'/x/publish',{...review,text:'tampered'},0);
 const pair=await Promise.all([attempt(),attempt()]);
 assert.deepEqual(pair.sort(),[200,409]);assert.equal(writes.length,1);
 assert.equal(writes[0].text,submission.text);assert.equal(writes[0].image,image);
 assert.equal(writes[0].owner,wallet(1));assert.equal(writes[0].userId,account.userId);
 assert.equal((await request(2,'/x/desk',{id})).drafts[0].status,'posted');
 time+=61000;
 await request(2,'/x/submit',{...submission,text:'Second update',image:null,alt:''});
 const second={id,draft:(await request(1,'/x/desk',{id})).drafts[0].id};
 uncertain=true;assert.equal((await request(1,'/x/publish',second)).status,'unconfirmed');
 await request(1,'/x/publish',second,409);assert.equal(writes.length,2);
 await request(2,'/x/submit',{...submission,text:'Another draft'});
 await request(1,'/x/disconnect',account);
 assert.equal((await request(2,'/x')).projects[0].studio,null);
 const poll={id,kind:'poll',title:'Which game?',when:time+3600000,options:['Scout Rush','Fox Hunt']};
 await request(2,'/community/create',poll,403);
 await request(1,'/community/create',{...poll,options:['A','a']},400);
 await request(1,'/community/create',poll);
 const a={id,item:(await request(2,'/community/list',{id})).items[0].id};
 await request(2,'/community/respond',{...a,choice:0});
 await request(2,'/community/respond',{...a,choice:1});
 const counts=(await request(1,'/community/list',{id})).items[0];
 assert.equal(counts.choice,null);assert.deepEqual(counts.counts,[0,1]);assert.equal(counts.responses,undefined);
 await request(1,'/community/close',a);
 await request(2,'/community/respond',{...a,choice:0},409);
 await request(1,'/community/create',{id,kind:'event',title:'Launch AMA',when:time+7200000});
 const event={id,item:(await request(2,'/community/list',{id})).items[0].id};
 await request(2,'/community/respond',{...event,choice:true});
 assert.equal((await request(1,'/community/list',{id})).items[0].count,1);
 await request(2,'/community/respond',{...event,choice:false});
 held=unit;
 await request(2,'/community/respond',{...event,choice:true},403);
 assert.equal((await request(1,'/community/list',{id})).items[0].count,0);
 assert.equal(sent.length,4);
 console.log('Community services passed • X approval, exact payload, author recheck, uncertain delivery, polls and event permissions.');
}

async function verifyControls(){
 const setup={...options,file:path.join(dir,'settings.json'),env:{...env,AXO_RAIDS_ENABLED:'1',AXO_RAID_CHAT_ID:String(chat)}};
 room=createRaidRoom(setup);
 const dest={chatId:'@AxoCrew'},secondDest={chatId:String(other)};
 await request(0,'/destination',secondDest,401);
 await request(1,'/destination',secondDest,401);
 await link(1);await link(2);
 const rules={threshold:'1',cooldownMinutes:30},published=sent.length;
 const testRoom=createRaidRoom({...setup,env:{...setup.env,AXO_PROJECT_RAIDS_SETUP_ONLY:'1'}});
 const production=room;
 room=testRoom;await link(1);
 assert.equal((await request(0)).setupOnly,true);
 await request(1,'/register',{id:'disabled',lockId:'10'},409);
 room=production;await link(1);
 await request(2,'/pilot-check',rules,403);
 await request(1,'/pilot-check',{...rules,chatId:String(other)},400);
 botAllowed=false;await request(1,'/pilot-check',rules,403);botAllowed=true;
 const pilot=await request(1,'/pilot-check',rules);
 assert.equal(pilot.test,true);assert.equal(pilot.token,AXO.address);
 assert.equal(pilot.chatTitle,'Private crew');assert.equal(pilot.balance,'1.0');
 assert.equal(pilot.eligible,false);assert.equal(pilot.cooldownMinutes,30);
 assert.equal((await request(1)).draft,null);assert.equal(sent.length,published);
 assert.deepEqual((await request(0)).projects,[]);
 await request(1,'/destination',dest,409);
 await request(1,'/prepare',{...draft,chatId:String(chat)},409);
 assert.deepEqual(await request(1,'/destination',secondDest),{...secondDest,chatTitle:'Private crew'});
 await request(2,'/destination',secondDest,403);
 setup.env={...setup.env,AXO_RAID_CHAT_ID:'-10011111111'};
 room=createRaidRoom(setup);await link(1);await link(2);
 botAllowed=false;await request(1,'/destination',dest,403);botAllowed=true;
 managerAllowed=false;await request(1,'/destination',dest,403);managerAllowed=true;
 assert.deepEqual(await request(1,'/destination',dest),{chatId:String(chat),chatTitle:'Private crew'});
 assert.equal((await request(1)).draft,null);
 for(const cooldownMinutes of [0,null,'1e2',-1,1.5,true,'10081',[],{}]){
  await request(1,'/prepare',{...draft,cooldownMinutes},400);
 }
 const primary=(await request(1,'/prepare',{...draft,cooldownMinutes:'75'})).draft;
 assert.equal(primary.cooldownMinutes,75);assert.equal(primary.chatId,String(chat));
 const {id}=primary;
 managerAllowed=false;await request(1,'/register',{id,lockId:'10'},403);managerAllowed=true;
 const first=(await request(1,'/register',{id,lockId:'10'})).project;
 assert.equal(first.cooldownMinutes,75);
 await request(1,'/destination',dest,409);
 const otherDraft=(await request(1,'/prepare',{...draft,...secondDest})).draft;
 assert.equal(otherDraft.cooldownMinutes,60);
 const second=(await request(1,'/register',{id:otherDraft.id,lockId:'12'})).project;
 const baseline=sent.length;
 assert.equal((await request(0)).projects.find(p=>p.id===id).chatId,undefined);
 assert.equal((await request(0)).projects.find(p=>p.id===id).cooldownMinutes,75);
 const change={id,threshold:'2',cooldownMinutes:30};
 time+=61000;
 await request(2,'/settings',change,403);
 await request(1,'/settings',{...change,...secondDest},409);
 await request(1,'/settings',{...change,token:wallet(9)},409);
 await request(1,'/settings',{...change,threshold:'20'},422);
 await request(1,'/settings',{...change,cooldownMinutes:''},400);
 locked=false;await request(1,'/settings',change,403);locked=true;
 managerAllowed=false;await request(1,'/settings',change,403);managerAllowed=true;
 assert.equal(sent.length,baseline);
 const post={id,chatId:String(other),link:'https://x.com/fox/status/9977'};
 held=unit+1n;
 assert.equal((await request(2,'/eligibility',{id})).nextPostAt,null);
 await request(2,'/post',post);
 const started=time;
 const checkWindow=async target=>(await request(2,'/eligibility',{id:target})).nextPostAt;
 assert.equal(await checkWindow(id),started+75*60000);
 assert.equal(await checkWindow(second.id),null);
 await request(2,'/post',{...post,id:second.id,chatId:String(chat)});
 assert.deepEqual(sent.slice(baseline).map(p=>p.chat_id),[String(chat),String(other)]);
 const edited=(await request(1,'/settings',change)).project;
 assert.equal(edited.threshold,'2');assert.equal(edited.cooldownMinutes,30);
 assert.equal(await checkWindow(id),started+30*60000);
 assert.equal(await checkWindow(second.id),started+60*60000);
 held=2n*unit;
 const next={id,link:'https://x.com/fox/status/9988'};
 await request(2,'/post',next,403);
 held++;
 time=started+30*60000-1;
 await request(2,'/post',next,429);
 time++;
 await request(2,'/post',next);
 await request(1,'/settings',{...change,cooldownMinutes:1});
 assert.equal(await checkWindow(id),time+10*60000);
 room=createRaidRoom(setup);await link(1);await link(2);
 assert.equal((await request(1)).projects.find(q=>q.id===id).cooldownMinutes,1);
 time+=10*60000;
 const third={id,link:'https://x.com/fox/status/9999'};
 duringCheck=()=>request(1,'/settings',{...change,threshold:'3',cooldownMinutes:10080});
 await request(2,'/post',third,409);
 assert.equal(await checkWindow(id),started+(30+10080)*60000);
 assert.equal(sent.length,baseline+3);
 // A manager editing member rules during X authorization must not create
 // a lower X threshold than the newly saved Telegram posting threshold.
 await request(1,'/settings',change);
 const account={key:'fish',userId:'555',username:'FishTeam'};
 const projectX={enabled:true,accounts:async()=>[account],verify:async()=>{
  await request(1,'/settings',{...change,threshold:'4'});return account;
 }};
 room=createRaidRoom({...setup,projectX});await link(1);
 await request(1,'/x/configure',{id,key:'fish',threshold:'3'},409);
 assert.equal((await request(0,'/x')).projects.find(q=>q.id===id).studio,null);
 // A pre-upgrade registration with no cooldown field keeps the one-hour rule.
 const registry=setup.file+'.projects.json';
 const legacy=JSON.parse(await fs.readFile(registry,'utf8'));
 delete legacy.projects.find(q=>q.id===second.id).cooldownMinutes;
 await fs.writeFile(registry,JSON.stringify(legacy));
 room=createRaidRoom(setup);await link(1);await link(2);
 assert.equal(await checkWindow(second.id),started+60*60000);
 await request(1,'/settings',{...change,cooldownMinutes:1});
 for(let i=0;i<6;i++){
  await request(2,'/post',{id,link:'https://x.com/fox/status/500'+i});
  time+=10*60000;
 }
 assert.equal(await checkWindow(id),started+86400000);
 assert.equal(await checkWindow(second.id),null);
 await request(2,'/post',third,429);
 assert.equal(sent.length,baseline+9);
 console.log('Project controls passed • destination preflight, pilot isolation, project routing, threshold races, cooldown boundaries, persistence and manager access.');
}

// Rehearse one complete third-party setup with isolated project, clock and
// delivery state. All Telegram methods, wallet proofs and chain reads are local.
async function verifyDirectory(){
 const day=86400000,verifiedStart=verified.length,botStart=botReads,
  sentStart=sent.length,dmStart=dm.length;
 const local=path.join(dir,'directory.json');
 let readiness='ok';
 expires=time+3*day;
 const lockedAt=expires-raidTerm;
 const projectLock={...lock,
  async readiness(){
   if(readiness==='down')throw Error('private upstream details');
   return {checkedAt:now()-(readiness==='stale'?60000:0)};
  },
  async verify(input){
   const proof=await lock.verify(input);
   return {...proof,lockedAt};
  }
 };
 room=createRaidRoom({...options,file:local,projectLock});
 const token={chain:draft.chain,token:draft.token};
 await request(0,'/check-token',token,401);
 await request(1,'/check-token',{...token,owner:wallet(2)},401);
 await request(1,'/check-token',{...token,chain:'unknown'},400);
 wrongNetwork=true;await request(1,'/check-token',token,503);wrongNetwork=false;
 // A project manager need not personally hold the project token.
 held=0n;
 assert.deepEqual(await request(1,'/check-token',token),{
  ...token,symbol:'FISH',decimals:18,blockAt:Math.floor(time/1000-1)*1000
 });
 assert.equal((await request(1)).linked,false);
 assert.equal(botReads,botStart);assert.equal(dm.length,dmStart);
 assert.equal((await request(1)).draft,null);
 await link(1);await link(2);
 for(readiness of ['down','stale']){
  const blocked=await request(1,'/prepare',draft,503);
  assert(!JSON.stringify(blocked).includes('private upstream details'));
  assert.equal((await request(1)).draft,null);
 }
 readiness='ok';
 const prepared=(await request(1,'/prepare',draft)).draft;
 assert.equal(prepared.checkedAt,time);
 assert.equal(prepared.until,time+day);
 assert.deepEqual((await request(1,'/draft')).draft,prepared);
 assert.equal((await request(0)).draft,null);
 assert.equal(verified.length,verifiedStart);
 assert.equal(sent.length,sentStart);
 assert.equal((await request(0)).totals.active,0);
 const {id}=prepared;
 await request(1,'/register',{id,lockId:'10'});
 const empty=await request(0);
 assert.deepEqual(empty.totals,{active:1,locked:'5000000',posts:0,contributors:0,asOf:time,oldestCheck:time});
 assert.equal(empty.projects[0].brand,null);
 for(const route of ['/diagnostics','/brand']){
  await request(0,route,{id},401);
  await request(2,route,{id},403);
 }
 assert.deepEqual(await request(1,'/diagnostics',{id}),{checkedAt:time,telegram:true,token:true,gem:true,unlockAt:expires});
 botAllowed=false;wrongNetwork=true;locked=false;
 const blocked=await request(1,'/diagnostics',{id});
 assert.match(blocked.telegram,/permission/i);assert.match(blocked.token,/token balance/i);
 assert.match(blocked.gem,/GemPad owner/i);assert.equal(blocked.unlockAt,undefined);
 botAllowed=true;wrongNetwork=false;locked=true;
 duringCheck=()=>{currentSalt='expired';};await request(1,'/diagnostics',{id},401);currentSalt='';
 time+=61000;
 const tagline='Weekly scout meetings';
 await request(1,'/brand',{id,tagline,logo:'https://example.test/asset.jpg'},400);
 await request(1,'/brand',{id,tagline,banner:'data:image/svg+xml;base64,PHN2Zy8+'},400);
 managerAllowed=false;await request(1,'/brand',{id,tagline},403);managerAllowed=true;
 const {brand}=await request(1,'/brand',{id,tagline});
 assert.deepEqual(brand,{tagline,logo:false,banner:false,updatedAt:time});
 assert.deepEqual((await request(0)).projects[0].brand,brand);
 await request(0,'/art/'+id+'/logo',undefined,404);
 // A manager can record an extension before expiry. Diagnostics alone are
 // read-only. Neither a different member nor a shorter term can replace it.
 const previous=expires;
 expires+=7*day;
 assert.equal((await request(1,'/diagnostics',{id})).unlockAt,expires);
 assert.equal((await request(1)).projects[0].lock.unlockAt,previous);
 await request(2,'/renew',{id},403);
 await request(1,'/renew',{id});
 const renewedAt=time,until=expires;
 assert.equal((await request(1)).projects[0].lock.unlockAt,until);
 assert.equal((await request(1)).projects[0].lock.days,30);
 expires=previous;await request(1,'/renew',{id},409);expires=until;
 assert.equal((await request(0)).totals.oldestCheck,renewedAt);
 assert.equal(sent.length,sentStart);
 await request(1,'/pause',{id,paused:true});
 assert.equal((await request(0)).totals.active,0);
 await request(1,'/pause',{id,paused:false});
 const event={id,kind:'event',title:'Private discussion',when:time+8640000};
 await request(1,'/community/create',event);
 held=unit;
 const below=await request(2,'/eligibility',{id});
 assert.equal(below.eligible,false);assert.equal(below.stats,undefined);
 assert.equal((await request(1)).projects[0].stats.eligible,0);
 held=unit+1n;
 const review=await request(2,'/eligibility',{id});
 assert.equal(review.stats.reviewed,1);
 assert.equal(review.stats.eligible,1);
 assert.equal(review.stats.upcoming[0].title,event.title);
 const post={id,link:'https://x.com/fox/status/93740271'};
 assert.equal((await request(2,'/post',post)).status,'posted');
 const postedAt=time;
 const campaign={...post,pin:true};
 await request(2,'/campaign',campaign,403);
 await request(1,'/campaign',campaign);
 assert.equal(sent.length,sentStart+1);
 assert.equal((await request(2,'/eligibility',{id})).stats.campaigns[0].link,post.link);
 await request(1,'/campaign',{...campaign,pin:false});
 assert.deepEqual((await request(1)).projects[0].stats.campaigns,[]);
 await request(1,'/campaign',campaign);
 time+=61*60000;
 failSend=true;
 assert.equal((await request(2,'/post',{id,link:'https://x.com/fox/status/93740272'})).status,'unconfirmed');
 failSend=false;
 const holder=(await request(2,'/eligibility',{id})).stats;
 assert.equal(holder.reviewed,1);assert.equal(holder.mine,1);
 assert.deepEqual(holder.daily,[0,0,0,0,0,0,1]);
 assert.equal(holder.leaders.length,1);assert.equal(holder.leaders[0].me,true);
 assert.match(holder.leaders[0].alias,/^Scout [0-9A-F]{6}$/);
 assert.equal(holder.leaders[0].count,1);assert.equal(holder.uncertain,1);
 const manager=(await request(1)).projects[0].stats;
 assert.equal(manager.leaders[0].me,false);assert.equal(manager.mine,0);
 assert.equal(manager.leaders[0].alias,holder.leaders[0].alias);
 const guest=await request(0),entry=guest.projects[0];
 assert.deepEqual(guest.totals,{active:1,locked:'5000000',posts:1,contributors:1,asOf:time,oldestCheck:renewedAt});
 assert.deepEqual(entry.activity,{posts:1,contributors:1,events:1,polls:0,lastPost:postedAt});
 assert.equal(entry.stats,undefined);assert.deepEqual(entry.posts,[]);
 assert.equal((await request(2)).projects[0].stats,undefined);
 for(const secret of [wallet(1),wallet(2),'Private crew',String(chat),'lockId',holder.leaders[0].alias,
  '93740271',event.title,'leaders','upcoming','checks','reviewed','eligible','member','wallet']){
  assert(!JSON.stringify(guest).includes(secret),secret);
 }
 for(const stat of [holder,manager])assert(!/[a-f0-9]{64}/.test(JSON.stringify(stat)));
 time=postedAt+day;
 assert.deepEqual((await request(1)).projects[0].stats.campaigns,[]);
 assert.deepEqual((await request(1)).projects[0].stats.daily,[0,0,0,0,0,1,0]);
 time=postedAt+7*day;
 assert.equal((await request(0)).totals.posts,0);
 time+=day;
 const aged=(await request(1)).projects[0].stats;
 assert.equal(aged.reviewed,0);assert.equal(aged.leaders.length,0);
 assert.equal(aged.uncertain,0);assert.deepEqual(aged.upcoming,[]);
 time=until;
 const expired=await request(0);
 assert.deepEqual(expired.projects,[]);
 assert.deepEqual(expired.totals,{active:0,locked:'0',posts:0,contributors:0,asOf:time,oldestCheck:null});
 assert.equal((await request(1)).projects[0].lock.unlockAt,until);
 assert.equal(sent.length,sentStart+2);
 console.log('Directory passed • pre-lock checks, manager diagnostics, branding, early renewal, private ranks, rolling activity, public counts and expiry.');
}

async function verifyFixedTerms(){
 const minute=60000,published=sent.length;
 const preview={lockId:'10'},fixed={...preview,amount:'5000000',lockedAt:time-minute,unlockAt:time-minute+raidTerm};
 let proof=fixed,duringQuote;
 const quoted=[],sample={amount:'5000000',days:30,owner:wallet(1)};
 const projectLock={...lock,
  async quote(input){
   quoted.push(input);
   if(duringQuote){const change=duringQuote;duringQuote=null;await change();}
   return sample;
  },
  async find(){return [proof];},
  async verify(){return {...proof,checkedAt:now()};}
 };
 const setup={...options,file:path.join(dir,'terms.json'),projectLock};
 for(const variant of [
  {env:{...env,AXO_RAID_LOCK_AMOUNT:'1000000'}},
  {projectLock:{...projectLock,config:{...config,amount:'6000000'}}}
 ]){
  room=createRaidRoom({...setup,...variant});
  const state=await request(0);
  assert.equal(state.enabled,false);assert.equal(state.lock.enabled,false);
  await request(1,'/lock-quote',{id:'disabled'},503);
  await request(1,'/register',{id:'disabled',...preview},503);
 }
 room=createRaidRoom({...setup,env:{...env,AXO_PROJECT_RAIDS_SETUP_ONLY:'1'}});
 await link(1);
 const prepared=(await request(1,'/prepare',draft)).draft;
 assert.equal(prepared.lock.days,30);assert.equal(prepared.lock.amount,'5000000');
 let id=prepared.id;
 const quote='/lock-quote';
 await request(1,quote,{id},409);
 await request(1,'/register',{id,...preview},409);
 room=createRaidRoom(setup);
 assert.equal((await request(0)).lock.days,30);
 await request(0,quote,{id},401);
 await request(1,quote,{id},401);
 await link(1);await link(2);
 await request(1,quote,undefined,405);
 await request(1,quote,{id},403,{origin:'https://example.com'});
 await request(1,quote,{id,owner:wallet(2)},401);
 await request(2,quote,{id},409);
 await request(1,quote,{id:'unknown'},409);
 for(const field of ['amount','days','chatId','token','to','data','value']){
  await request(1,quote,{id,[field]:'1'},400);
 }
 const stamp=Math.floor(time/1000)*1000;
 for(const reviewBlockAt of [null,0,stamp-91000,stamp+16000,stamp+1,String(stamp)]){
  await request(1,quote,{id,reviewBlockAt},400);
 }
 managerAllowed=false;await request(1,quote,{id},403);managerAllowed=true;
 botAllowed=false;await request(1,quote,{id},403);botAllowed=true;
 wrongNetwork=true;await request(1,quote,{id},503);wrongNetwork=false;
 assert.equal(quoted.length,0);
 assert.deepEqual(await request(1,quote,{id}),{quote:sample});
 assert.deepEqual(quoted.at(-1),{owner:wallet(1),reviewBlockAt:undefined});
 assert.deepEqual(await request(1,quote,{id,reviewBlockAt:stamp}),{quote:sample});
 assert.deepEqual(quoted.at(-1),{owner:wallet(1),reviewBlockAt:stamp});
 duringQuote=()=>{currentSalt='expired';};await request(1,quote,{id},401);currentSalt='';
 duringQuote=()=>request(1,'/prepare',draft);
 await request(1,quote,{id},409);
 id=(await request(1)).draft.id;
 duringQuote=()=>{time+=10*minute;};
 await request(1,quote,{id},409);
 await request(1,quote,{id},409);
 assert.equal(quoted.length,5);
 time+=minute;
 id=(await request(1,'/prepare',draft)).draft.id;
 for(let i=0;i<10;i++)await request(1,quote,{id});
 await request(1,quote,{id},429);
 assert.equal(quoted.length,15);
 time+=minute;
 for(const patch of [
  {amount:'4999999.999999999999999999'},{amount:'5000000.000000000000000001'},
  {unlockAt:fixed.unlockAt-10*minute-1000},{unlockAt:fixed.unlockAt+1000},{lockedAt:undefined}
 ]){
  proof={...fixed,...patch};
  assert.deepEqual((await request(1,'/locks',{})).locks,[]);
  await request(1,'/verify-lock',preview,403);
  await request(1,'/register',{id,...preview},403);
 }
 time+=minute;
 proof={...fixed,unlockAt:fixed.unlockAt-10*minute};
 assert.deepEqual((await request(1,'/locks',{})).locks,[proof]);
 assert.deepEqual((await request(1,'/verify-lock',preview)).lock,proof);
 const project=(await request(1,'/register',{id,...preview})).project;
 assert.equal(project.lock.days,30);
 await request(1,quote,{id},409);
 assert.equal(sent.length,published);
 console.log('GemPad Raids passed • signed private quotes, setup-only and stale draft guards, fixed 5M AXO, 30 days and mining window.');
}
