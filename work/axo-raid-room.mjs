import {body,check,fail,id,line,send,store} from './axo-community-store.mjs';
import {createHash} from 'node:crypto';
import {raidBot} from './axo-raid-telegram.mjs';
import {createPilotReadiness} from './axo-raid-pilot.mjs';
import {createProjectRaids} from './axo-project-raids.mjs';

function xlink(raw){
 const m=typeof raw==='string'&&raw.length<=400&&/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([a-z0-9_]{1,15})\/status\/([1-9]\d{0,21})(?:[/?#].*)?$/i.exec(raw.trim());
 check(m,'Use the public X post link with its numeric post ID.');
 return 'https://x.com/'+m[1]+'/status/'+m[2];
}
function plain(v,max){
 const s=line(v,max);
 check(!/(?:https?:|@|www\.|[\p{L}\d]\.[\p{L}]{2,})/iu.test(s),'Keep links and mentions out of the round name.');
 return s;
}
const item=(title,link='')=>({title,owner:null,out:'',link,help:[],thanks:[]});
function join(r,key){
 if(r.joined.includes(key))return;
 check(r.joined.length<150,'The pilot room is full.',409);
 r.joined.push(key);
}
// Keep the time of a qualifying contribution private. An assignment alone earns nothing.
function contributed(r,key,time){
 r.contributions??={};
 r.contributions[key]=time;
}
function close(r,time){r.done=true;r.closedAt=time;r.dirty=true;}
export function createRaidRoom({file,auth,now=Date.now,env=process.env,fetchImpl,projectLock,projectX}){
 const bot=raidBot({now,env,fetchImpl}),db=store(file,()=>({version:1,scope:bot.scope,paused:false,rooms:[]}));
 const projects=createProjectRaids({file:file+'.projects.json',auth,bot,env,fetchImpl,now,limit,projectLock,projectX});
 let timer,running=false,lastSend=0;
 const limits=new Map();
 function limit(k,n){
  const at=now();
  for(const [key,v] of limits)if(v.until<=at)limits.delete(key);
  const a=limits.get(k)||{count:0,until:at+60000};
  check(++a.count<=n,'Slow down and try again in a minute.',429);limits.set(k,a);
 }
 const validate=db=>check(db.scope===bot.scope,'Community configuration changed. Review the pilot store before reopening.',503);
 const pilot=createPilotReadiness({env,fetchImpl,now,bot,read:async()=>{
  const data=await db.read();
  validate(data);
  return data;
 }});
 async function expire(){
  const state=await db.read();validate(state);
  if(!state.rooms.some(r=>!r.done&&r.end<=now()))return;
  await db.update(s=>{for(const r of s.rooms)if(!r.done&&r.end<=now())close(r,now());});
 }
 // Reserve first sends durably. A timeout is ambiguous, so never retry a new post automatically.
 async function flush(){
  if(!bot.enabled||running)return;
  running=true;
  try{
   await expire();
   if(now()-lastSend<3500)return;
   const data=await db.read();
   const target=data.rooms.find(r=>r.dirty&&(!r.retryAt||r.retryAt<=now())&&(r.messageId||!r.attempted&&!data.paused&&!r.done));
   if(!target)return;
   const find=s=>s.rooms.find(r=>r.id===target.id);
   const snapshot=await db.update(s=>{
    const r=find(s);
    if(!r||!r.dirty||!r.messageId&&(s.paused||r.done||r.end<=now()||r.attempted))return false;
    r.dirty=false;r.attempted=true;return structuredClone(r);
   });
   if(!snapshot)return;
   lastSend=now();
   let message;
   try{message=await bot.card(snapshot);}catch{}
   await db.update(s=>{
    const r=find(s);if(!r)return false;
    if(Number.isSafeInteger(message?.message_id)&&(!r.messageId||r.messageId===message.message_id)){
     r.messageId=message.message_id;r.editedAt=now();r.retryAt=0;r.retries=0;
    }else if(r.messageId){
     r.retries=(r.retries||0)+1;r.retryAt=now()+60000;r.dirty=r.retries<4;
    }
   });
  }finally{running=false;}
 }
 function tick(){void flush().catch(()=>console.warn('Raid Room update unavailable. Check the private store.'));}
 function start(){if(bot.enabled&&!timer){tick();timer=setInterval(tick,5000);timer.unref();}}
 function stop(){clearInterval(timer);timer=null;}
 async function action(person,d,req){
  const key=person.key,a=d.action;
  limit('member:'+key,35);
  if(a==='create'){
   check(req,'Sign in through Streams.',401);
   let b;
   try{({b}=await auth.checkRaidHost(req));}
   catch(e){check(false,e.status===401?'Sign in to your Streams wallet.':'Unable to confirm AXO holdings. Try again.',e.status===401?401:503);}
   check(b?.tier&&['holder','enhanced','top','whale'].includes(b.tier.id),'Hosting requires at least 1,000,000 AXO in your verified wallet.',403);
   await bot.setup();
  }
  await db.update(s=>{
   validate(s);
   const time=now();
   if(a==='pause'||a==='resume'){
    check(person.mod,'Group admins only.',403);
    s.paused=a==='pause';
    if(s.paused)for(const r of s.rooms)if(!r.done)close(r,time);
    return;
   }
   check(!s.paused,'An administrator paused the room.',409);
   if(a==='create'){
    const {type,minutes}=d,hunt=type==='hunt';
    check((hunt||type==='raid')&&[10,15,30].includes(minutes),'Choose a round and a duration.');
    check(!s.rooms.some(r=>r.type===type&&!r.done&&r.end>time),'Join the current round first.',409);
    check(!s.rooms.some(r=>r.type===type&&time-r.start<300000),'Allow five minutes between rounds of this type.',429);
    const roles=hunt?[]:d.roles;
    check(Array.isArray(roles)&&(hunt||roles.length>=1&&roles.length<=6),'Choose 1–6 team roles.');
    const items=roles.map(x=>item(line(x,60,2)));
    check(new Set(items.map(x=>x.title.toLowerCase())).size===items.length,'Use different roles.');
    const link=!hunt&&d.link?xlink(d.link):'';
    s.rooms.unshift({type,id:id(),host:key,title:plain(d.title,54),brief:line(d.brief,180),link,items,joined:[key],
     start:time,end:time+minutes*60000,done:false,dirty:true});
    s.rooms=s.rooms.filter((r,i)=>i<32||!r.done||r.dirty&&r.messageId);
    return;
   }
   const r=s.rooms.find(x=>x.id===d.round);
   check(r&&!r.done&&r.end>time,'This round is closed.',409);
   if(d.messageId!==undefined)check(r.messageId&&d.messageId===r.messageId,'Use the current Telegram card.',409);
   if(a==='close'){
    check(key===r.host||person.mod,'Only the host or a group admin can end this round.',403);
    close(r,time);return;
   }
   if(a==='leave'){
    check(key!==r.host&&!r.items.some(g=>g.owner===key&&g.out||g.help.some(x=>x.user===key)||g.scout===key||g.thanks.includes(key)),'Your work stays in the recap. You can step away now.');
    r.joined=r.joined.filter(k=>k!==key);
    for(const g of r.items)if(g.owner===key)g.owner=null;
    r.dirty=true;return;
   }
   const old=r.joined.length;join(r,key);
   if(old!==r.joined.length)r.dirty=true;
   if(a==='join')return;
   if(a==='thread'){
    check(r.type==='hunt'&&r.items.length<24,'This hunt is full or no longer active.');
    const link=xlink(d.link);
    check(!r.items.some(g=>g.link.split('/').pop()===link.split('/').pop()),'This thread is already in the hunt.',409);
    check(r.items.filter(g=>g.scout===key).length<4,'Four threads per scout. Help with an existing thread.');
    r.items.push({...item(line(d.question,150),link),scout:key});contributed(r,key,time);r.dirty=true;return;
   }
   const g=Number.isInteger(d.index)&&r.items[d.index];
   check(g,'Select a role or thread.');
   if(a==='claim'){
    check(!g.owner&&!r.items.some(j=>j.owner===key&&!j.out),'Role taken or you already have work in progress.',409);g.owner=key;
   }else if(a==='thanks'){
    check(g.out&&g.owner!==key&&!g.thanks.includes(key),'Thank another member once.');g.thanks.push(key);
   }else if(a==='help'){
    check(g.owner&&g.owner!==key&&!g.out&&g.owner===d.owner,'The assignment changed. Refresh first.',409);
    g.help=g.help.filter(x=>x.user!==key);
    check(g.help.length<12,'This assignment already has enough notes.');
    g.help.push({user:key,text:line(d.work,400)});contributed(r,key,time);
   }else{
    check(g.owner===key&&!g.out,'Claim this assignment first.',403);
    if(a==='submit'){g.out=line(d.work,400);contributed(r,key,time);r.dirty=true;}
    else if(a==='release')g.owner=null;
    else check(false,'Unknown action.');
   }
  });
  tick();
 }
 async function view(req,person){
  if(!bot.enabled)return {enabled:false};
  const data=await db.read();validate(data);
  const base={enabled:true,paused:data.paused,now:now(),me:person?.key,mod:person?.mod};
  if(!person)return base;
  let signed=false;
  try{signed=!!auth.verifiedSession(req);}catch{}
  const {title}=await bot.setup();
  return {...base,signed,title,rooms:data.rooms.map(({id,type,host,title,link,items,joined,brief,end,start,done,dirty,retries,attempted,messageId})=>({
   id,type,host,title,link,items,joined,brief,end,start,done,
   delivery:messageId?(retries?'Edit delayed':dirty?'Updating':'Posted'):attempted?'Delivery unconfirmed':done?'Unsent':'Queued'
  }))};
 }
 const actions={
  join:(round,messageId,p)=>action(p,{action:'join',round,messageId}),
  async command(cmd,args,p){
   if(cmd==='pause'||cmd==='resume')return action(p,{action:cmd});
   const type=cmd==='found'||/^hunt|^foxhunt/.test(args)?'hunt':'raid';
   const current=(await db.read()).rooms.find(r=>r.type===type&&!r.done);
   check(current,'No active round.');
   const [link,...rest]=args.split(/\s+/);
   return action(p,cmd==='found'?{action:'thread',round:current.id,link,question:rest.join(' ')}:{action:'close',round:current.id});
  }
 };
 async function handle(req,res,u){
  if(!u.pathname.startsWith('/api/raids/'))return false;
  try{
   const method=u.pathname.slice('/api/raids/'.length);
   if(method==='projects'||method.startsWith('projects/'))return await projects.handle(req,res,method.slice(8));
   if(method==='pilot'){
    check(req.method==='GET','Use GET.',405);
    return send(res,await pilot());
   }
   if(method==='state'&&req.method==='GET'){
    if(!bot.enabled)return send(res,{enabled:false});
    await expire();return send(res,await view(req,await bot.member(req)));
   }
   if(method==='telegram'){
    bot.authorize(req);
    const data=await body(req,true);
    if(await projects.receive(data))return send(res,{ok:true});
    check(bot.enabled,'Pilot offline.',503);
    try{await bot.receive(data,actions);}catch(e){if(!e.publicMessage||e.status>=500)throw e;return send(res,{ok:true,accepted:false,reason:e.publicMessage});}
    return send(res,{ok:true});
   }
   check(bot.enabled,'Pilot offline.',503);
   const d=await body(req);
   if(method==='logout'){bot.logout(req,res);return send(res,{ok:true});}
   if(method==='link'){limit('links',80);return send(res,await bot.link(req,res));}
   if(method==='verify'){bot.verify(req,res,d.code);return send(res,{ok:true});}
   check(method==='action','Not found.',404);
   const person=await bot.member(req,true);
   check(person,'Link Telegram first.',401);
   await expire();await action(person,d,req);
   return send(res,await view(req,person));
  }catch(e){return fail(res,e);}
 }
 async function petQuest(req,type,day){
  check(bot.enabled,'Community quests are offline.',503);
  check(type==='raid'||type==='hunt','Unknown community quest.');
  const person=await bot.member(req,true);
  check(person,'Link Telegram in the Raid Room first.',401);
  const data=await db.read();validate(data);
  check(!data.paused,'An administrator paused the room.',409);
  const qualified=data.rooms.some(r=>{
   const at=r.contributions?.[person.key];
   return r.type===type&&Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===day;
  });
  check(qualified,type==='hunt'?'Add a thread or contribute to a Fox Hunt today.':'Submit a draft or help a teammate in a raid today.',409);
  // A one-day redemption code. The pet store never needs a Telegram ID or room content.
  return createHash('sha256').update([bot.scope,day,type,person.key].join('|')).digest('hex');
 }
 return {handle,start,stop,flush,petQuest,questsEnabled:bot.enabled};
}
