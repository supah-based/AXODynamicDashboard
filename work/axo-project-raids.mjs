// Separate from the AXO pilot room. One signed manager and one external
// GemPad lock per Telegram destination. Only the separate manager-reviewed Studio can publish to X.
import {createHash,randomInt} from 'node:crypto';
import {activity,totals,recordCheck,roomStats,brandView,updateBrand,sendArt} from './axo-raid-hub.mjs';
import {parseUnits} from 'ethers';
import {body,check,id,line,send,store} from './axo-community-store.mjs';
import {isSecureAxoRequest,publicOrigin} from './axo-request-origin.mjs';
import {AXO} from './axo-identity.mjs';
import {createProjectX} from './axo-project-x.mjs';
import {createXStudio} from './axo-x-studio.mjs';
import {createPackt} from './axo-packt.mjs';
import {createProjectActivities} from './axo-raid-services.mjs';
import {createProjectLock} from './axo-project-lock.mjs';
import {createProjectTokenReader,normalizeProjectToken,projectChains} from './axo-project-raids-token.mjs';

const day=86400000,minute=60000,admin=m=>['creator','administrator'].includes(m.status);
const raidAmount='5000000',raidDays=30;
// GemPad accepts an absolute unlock timestamp. Allow up to ten minutes
// between reading the chain clock and inclusion in a block. Compare the
// original lock interval, never the remaining time or the browser clock.
function matchesRaidTerms({amount,lockedAt,unlockAt}){
 const term=unlockAt-lockedAt;
 return amount===raidAmount&&Number.isSafeInteger(lockedAt)&&lockedAt>0&&Number.isSafeInteger(unlockAt)&&
  term>=raidDays*day-10*minute&&term<=raidDays*day;
}
const digest=s=>createHash('sha256').update(s).digest('hex');
const cookieName='axo-project-raid';
const chatPattern=/^-[1-9]\d{4,15}$/,handlePattern=/^@[a-z][a-z0-9_]{3,31}$/i;
const validUsername=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{2,31}$/i.test(s);
const cardLink=pid=>publicOrigin()+'/raids/?projectRaid='+pid;
function xPost(raw){
 const m=typeof raw==='string'&&raw.length<=512&&/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([a-z0-9_]{1,15})\/status\/([1-9]\d{0,19})\/?(?:[?#]\S*)?$/i.exec(raw.trim());
 check(m&&BigInt(m[2])<2n**64n,'Use a public X post link with its numeric post ID.');
 return {link:'https://x.com/'+m[1]+'/status/'+m[2],postId:m[2]};
}
function listPosts(p){
 return p.posts.slice(0,8).map(({link,at,status})=>({link,at,status}));
}
const lockSummary=({lockId,amount,lockedAt,unlockAt})=>({lockId,amount,lockedAt,unlockAt});
function unusedLock(data,lockId){
 check(!data.projects.some(p=>p.lock.lockId===lockId),'This GemPad lock already backs a community.',409);
}
function cooldown(value=60){
 if(typeof value==='string'&&/^[1-9]\d{0,4}$/.test(value))value=Number(value);
 check(Number.isInteger(value)&&value>=1&&value<=10080,'Set the member cooldown to 1–10,080 whole minutes.');
 return value;
}
function postingIdentity(p,s,m){
 return {member:digest(p.chatId+':member:'+m.uid),wallet:digest(p.chatId+':wallet:'+s.owner)};
}
// Destination limits survive a new manager or a replacement lock. Keep each
// registration's visible activity private to that project.
function postingWindow(projects,p,post,now){
 const recent=projects.filter(q=>q.chatId===p.chatId).flatMap(q=>q.posts.filter(r=>now-r.at<7*day));
 if(post.postId)check(!recent.some(r=>r.postId===post.postId),'This X post is already in this community’s history.',409);
 const minutes=cooldown(p.cooldownMinutes);
 let nextPostAt=null,reason;
 function wait(until,message){
  if(until>now&&until>nextPostAt){nextPostAt=until;reason=message;}
 }
 for(const r of recent){
  wait(r.at+10*minute,'Allow ten minutes between community posts.');
  if(post.member===r.member||post.wallet===r.wallet)wait(r.at+minutes*minute,'Your member cooldown is still active.');
 }
 const eighth=recent.map(r=>r.at).sort((a,b)=>b-a)[7];
 if(eighth!=null)wait(eighth+day,'This community has reached eight posts in 24 hours.');
 return {nextPostAt,reason};
}
function saveCookie(req,res,k,seconds){
 res.setHeader('Set-Cookie',cookieName+'='+k+'; Path=/api/raids/projects; HttpOnly; SameSite=Lax; Max-Age='+seconds+(isSecureAxoRequest(req)?'; Secure':''));
}
const session=req=>/(?:^|; *)axo-project-raid=([\w-]+)/.exec(req.headers.cookie||'')?.[1];

export function createProjectRaids({file,auth,bot,env,fetchImpl,now,limit,projectLock,projectX}){
 const lock=projectLock||createProjectLock({env,fetchImpl,now});
 const reader=createProjectTokenReader({env,fetchImpl,now});
 const db=store(file,()=>({version:1,drafts:{},projects:[]}));
 const setupOnly=env.AXO_PROJECT_RAIDS_SETUP_ONLY==='1';
 // Packt uses the shared lock reader with its own amounts. Only Raids
 // registrations use this fixed tier. Reject incompatible legacy overrides.
 const configured=env.AXO_RAID_LOCK_AMOUNT??raidAmount;
 const lockConfig=Object.freeze({...lock.config,amount:raidAmount,days:raidDays,enabled:lock.config.enabled===true&&
  lock.config.amount===raidAmount&&typeof configured==='string'&&/^5000000(?:\.0{1,18})?$/.test(configured)});
 const enabled=bot.projectEnabled&&lockConfig.enabled;
 const x=projectX||createProjectX({env,file:file+'.x.json',now,fetchImpl});
 const packt=createPackt({file:file+'.packt.json',env,now,fetchImpl,x,limit});
 const features={db,now,enabled,limit,control,qualified,reader};
 const studio=createXStudio({...features,x,file});
 const activities=createProjectActivities(features);
 const sessions=new Map(),pending=new Map();
 const pilotChat=String(env.AXO_RAID_CHAT_ID||'').trim();
 let me;
 async function botIdentity(){
  if(!me||me.until<=now()){
   const user=await bot.call('getMe');
   check(user?.is_bot&&Number.isSafeInteger(user.id)&&validUsername(user.username),'Could not check the community bot.',503);
   me={id:user.id,username:user.username,until:now()+5*minute};
  }
  return me;
 }
 function signed(req){
  let s;
  try{s=auth.verifiedSession(req);}catch{}
  if(typeof s?.id!=='string'||!s.id||!/^0x[0-9a-f]{40}$/i.test(s.address)||!(s.expiresAt>now()))return null;
  return {id:s.id,owner:s.address.toLowerCase(),expiresAt:s.expiresAt};
 }
 function prune(){
  for(const rows of [pending,sessions])for(const [key,row] of rows)if(row.until<=now())rows.delete(key);
 }
 function member(req,s){
  prune();const m=sessions.get(session(req));
  if(m&&s&&m.sid===s.id&&m.owner===s.owner)return m;
  return null;
 }
 function live(req,s,m){
  const active=signed(req);
  check(active?.id===s.id&&active.owner===s.owner&&(!m||member(req,s)===m),'Session changed. Sign in again.',401);
 }
 function forget(req){
  pending.delete(session(req));sessions.delete(session(req));
 }
 async function start(req,res,s){
  limit('pr:start',60);limit('pr:dm:'+s.owner,5);
  check(pending.size<300,'Too many pending links. Try again later.',429);
  const {username}=await botIdentity();
  live(req,s);
  const k=id(),nonce=id();
  forget(req);
  pending.set(k,{sid:s.id,owner:s.owner,nonce,until:now()+5*minute,attempts:0});
  saveCookie(req,res,k,300);
  return send(res,{url:'https://t.me/'+username+'?start=pr_'+nonce,username});
 }
 async function receive(data){
  const msg=data?.message;
  const match=msg?.chat?.type==='private'&&/^\/start(?:@(\w+))? pr_([\w-]{24})$/.exec(msg.text||'');
  if(!match||!enabled)return false;
  prune();
  if(!Number.isSafeInteger(data.update_id)||msg.sender_chat||msg.from?.is_bot||!Number.isSafeInteger(msg.from?.id)||
    msg.from.id<=0||msg.chat.id!==msg.from.id||!Number.isFinite(msg.date)||Math.abs(now()-msg.date*1000)>120000)return true;
  if(match[1]&&match[1].toLowerCase()!==(await botIdentity()).username.toLowerCase())return true;
  const row=[...pending.values()].find(c=>c.nonce===match[2]&&!c.used);
  if(!row)return true;
  row.used=true;
  const code=String(randomInt(100000,1000000));
  await bot.call('sendMessage',{chat_id:msg.from.id,text:'AXO · Project Raids\nCode '+code+' · '+row.owner.slice(0,6)+'…'+row.owner.slice(-4)+
   '\nEnter only in the Streams tab where you signed in with this wallet. Never share this code.'});
  row.uid=msg.from.id;row.code=code;
  return true;
 }
 function verify(req,res,s,code){
  const row=pending.get(session(req));
  check(row?.uid&&row.sid===s.id&&s.owner===row.owner,'Start from this wallet and open the Telegram bot first.',401);
  if(++row.attempts>=5)pending.delete(session(req));
  check(typeof code==='string'&&/^\d{6}$/.test(code)&&code===row.code,'Check your six-digit Telegram code.',401);
  forget(req);
  const k=id();
  sessions.set(k,{sid:s.id,owner:s.owner,uid:row.uid,until:s.expiresAt});
  saveCookie(req,res,k,Math.max(1,Math.floor((s.expiresAt-now())/1000)));
  return send(res,{ok:true});
 }
 async function community(raw,uid,adminRequired=true,pilotCheck=false){
  check(typeof raw==='string'&&(chatPattern.test(raw)||handlePattern.test(raw)),'Enter a numeric Telegram chat ID or @channel.');
  const self=await botIdentity();
  const group=await bot.call('getChat',{chat_id:raw});
  const chatId=String(group?.id);
  check(chatPattern.test(chatId)&&Number.isSafeInteger(group.id)&&['group','supergroup','channel'].includes(group.type)&&
   (chatPattern.test(raw)?chatId===raw:'@'+String(group.username).toLowerCase()===raw.toLowerCase()),
   'Check the destination and add the bot as an administrator.',403);
  if(pilotCheck)check(bot.enabled&&chatId===pilotChat&&adminRequired,'AXO pilot check unavailable.',403);
  else check(chatId!==pilotChat,'AXO’s community is reserved. Add the bot to your own Telegram group or channel.',409);
  const get=user_id=>bot.call('getChatMember',{chat_id:chatId,user_id});
  const [rights,person]=await Promise.all([get(self.id),get(uid)]);
  const channel=group.type==='channel';
  check(rights?.user?.id===self.id&&rights.user.is_bot===true&&rights.status==='administrator'&&(!channel||rights.can_post_messages===true),
   'Add the AXO bot as admin with permission to post here.',403);
  check(person?.user?.id===uid&&!person.user.is_bot&&(admin(person)||person.status==='member'||person.status==='restricted'&&person.is_member===true),
   'Join this Telegram community first.',403);
  check(person.status!=='restricted'||person.can_send_messages===true,'Telegram has restricted your posting permissions here.',403);
  check(!adminRequired||admin(person)&&(!channel||person.status==='creator'||person.can_post_messages===true),
   'A Telegram administrator with posting permission is required.',403);
  return {chatId,chatTitle:String(group.title||'Telegram community').slice(0,128),channel,get};
 }
 function available(data,chatId){
  check(!data.projects.some(p=>p.chatId===chatId&&p.lock.unlockAt>now()),'This community already has an active project.',409);
 }
 function publicProject(p,owner){
  const {id,name,chain,token,symbol,threshold,paused}=p;
  const managed=owner===p.owner;
  const publisher=x.enabled&&p.studio?{username:p.studio.username,threshold:p.studio.threshold}:null;
  return {id,name,chain,token,symbol,threshold,publisher,brand:brandView(p),activity:activity(p,now()),cooldownMinutes:cooldown(p.cooldownMinutes),paused:!!paused,managed,posts:managed?listPosts(p):[],
   ...(managed?{owner,chatId:p.chatId,chatTitle:p.chatTitle,lock:p.lock,...(p.lock?{stats:roomStats(p,now())}:{})}:{})};
 }
 const draftView=d=>d&&d.until>now()?{...publicProject(d,d.owner),until:d.until,checkedAt:d.checkedAt,lock:lockConfig}:null;
 async function state(req,res,s,m){
  const data=await db.read();
  const owner=s?.owner??null;
  let username=validUsername(env.AXO_RAID_BOT_USERNAME)?env.AXO_RAID_BOT_USERNAME:null;
  // Guests browse the directory without triggering Telegram API traffic.
  if(enabled&&s&&m)try{username=(await botIdentity()).username;}catch{username=null;}
  if(s)live(req,s);
  const draft=draftView(data.drafts[owner]);
  const projects=data.projects.filter(p=>p.owner===owner||enabled&&p.lock.unlockAt>now()).map(p=>publicProject(p,owner));
  return send(res,{enabled,setupOnly,pilotEnabled:!!bot.enabled,signed:!!s,linked:!!m,username,owner,chains:projectChains,lock:lockConfig,projects,draft,totals:enabled?totals(data.projects,now()):null});
 }
 async function prepare(req,res,s,m,d){
  const name=line(d.name,48,2);
  check(/^[\p{L}\d $&/_()'+-]+$/u.test(name),'Use a project name without links, tags or emoji.');
  const normalized=normalizeProjectToken(d);
  const cooldownMinutes=cooldown(d.cooldownMinutes);
  const {chatId,chatTitle}=await community(d.chatId,m.uid);
  const [{symbol,decimals,blockAt},ready]=await Promise.all([reader(normalized,s.owner),lock.readiness()]);
  check(ready?.checkedAt>now()-60000&&now()-blockAt<=90000,'Verify the project token and Robinhood locker again before locking.',503);
  const draft={...normalized,id:id(),name,owner:s.owner,symbol,decimals,chatId,chatTitle,cooldownMinutes,admin:m.uid,checkedAt:now(),until:now()+day,posts:[]};
  await db.update(data=>{
   live(req,s,m);
   for(const [key,p] of Object.entries(data.drafts))if(p.until<=now())delete data.drafts[key];
   available(data,chatId);
   data.drafts[s.owner]=draft;
  });
  return send(res,{draft:draftView(draft)});
 }
 async function quoteLock(req,res,s,m,d){
  check(typeof d.id==='string'&&Object.keys(d).every(k=>['owner','id','reviewBlockAt'].includes(k)),'Only the verified project draft can be quoted.');
  const {reviewBlockAt}=d;
  if(reviewBlockAt!==undefined)check(Number.isSafeInteger(reviewBlockAt)&&reviewBlockAt>0&&reviewBlockAt%1000===0&&
   reviewBlockAt<=now()+15000&&reviewBlockAt>=now()-90000,'Refresh the lock review and check the new unlock date.');
  limit('pr:lock-quote:'+s.owner,10);
  async function current(){
   const data=await db.read(),draft=data.drafts[s.owner],t=now();
   live(req,s,m);
   check(draft&&draft.id===d.id&&draft.owner===s.owner&&draft.admin===m.uid&&draft.until>t&&
    Number.isSafeInteger(draft.checkedAt)&&draft.checkedAt<=t&&t-draft.checkedAt<10*minute,
    'Recheck the project and Telegram destination before locking AXO.',409);
   available(data,draft.chatId);
   return draft;
  }
  const draft=await current();
  const [,token]=await Promise.all([community(draft.chatId,m.uid),reader(draft,s.owner)]);
  await current();
  const quote=await lock.quote({owner:s.owner,reviewBlockAt});
  await current();
  check(now()-token.blockAt<=90000,'Recheck the project token before locking AXO.',503);
  return send(res,{quote});
 }
 async function verifyLock(owner,lockId){
  check(typeof lockId==='string'&&/^(0|[1-9]\d{0,77})$/.test(lockId),'Enter your numeric GemPad lock ID.');
  const proof=await lock.verify({owner,lockId});
  check(proof?.lockId===lockId&&Number.isSafeInteger(proof.unlockAt)&&proof.unlockAt>now()&&
   Number.isSafeInteger(proof.checkedAt)&&Math.abs(now()-proof.checkedAt)<60000,'A current, active GemPad lock is required.',403);
  const {amount,unlockAt,lockedAt,checkedAt}=proof;
  return {...lock.config,amount,unlockAt,lockedAt,checkedAt,lockId:proof.lockId};
 }
 // Existing rooms can retain an earlier lock or extend it in GemPad.
 // Enforce the fixed initial terms on new registrations and previews only.
 async function activationLock(owner,lockId){
  const proof=await verifyLock(owner,lockId);
  check(matchesRaidTerms(proof),'Choose a 5,000,000 AXO lock with a 30-day term.',403);
  return {...proof,days:raidDays};
 }
 // The manager can inspect their own locks before linking Telegram. This
 // issues no grant or reservation. Registration checks everything again.
 async function previewLocks(req,res,s,route,d){
  const single=route==='/verify-lock';
  limit((single?'pr:verify-lock:':'pr:locks:')+s.owner,5);
  const rows=single?[await activationLock(s.owner,d.lockId)]:await lock.find({owner:s.owner});
  const data=await db.read();
  live(req,s);
  if(single){
   unusedLock(data,rows[0].lockId);
   check(rows[0].unlockAt>now(),'This GemPad lock expired. Choose another lock.',403);
   return send(res,{lock:lockSummary(rows[0])});
  }
  const consumed=new Set(data.projects.map(p=>p.lock.lockId));
  return send(res,{locks:rows.filter(p=>!consumed.has(p.lockId)&&p.unlockAt>now()&&matchesRaidTerms(p)).map(lockSummary)});
 }
 async function register(req,res,s,m,d){
  const draft=(await db.read()).drafts[s.owner];
  check(draft&&draft.id===d.id&&draft.admin===m.uid&&draft.until>now(),'Check your project and Telegram destination again.',409);
  const {chatTitle}=await community(draft.chatId,m.uid);
  await reader(draft,s.owner);
  const proof=await activationLock(s.owner,d.lockId);
  const project={...draft,lock:proof,chatTitle,paused:false};
  delete project.until;
  await db.update(data=>{
   live(req,s,m);
   check(data.drafts[s.owner]?.id===draft.id&&draft.until>now()&&proof.unlockAt>now(),'Draft or lock expired. Check your project again.',409);
   unusedLock(data,proof.lockId);
   available(data,draft.chatId);
   data.projects.unshift(project);
   delete data.drafts[s.owner];
  });
  return send(res,{project:publicProject(project,s.owner)});
 }
 // Holding a project token cannot confer manager powers. Check both the
 // original signed owner and the paired Telegram admin on every request.
 async function control(req,s,m,p,allowPaused=false){
  check(p.owner===s.owner&&p.admin===m.uid,'Only the registered wallet and Telegram admin can do that.',403);
  check(allowPaused||!p.paused,'The project is paused.',409);
  check(p.lock.contract===lock.config.contract&&p.lock.unlockAt>now(),'Refresh the project lock first.',403);
  const [,proof]=await Promise.all([community(p.chatId,m.uid),verifyLock(s.owner,p.lock.lockId)]);
  check(proof.lockId===p.lock.lockId,'Check the community lock again.',403);
  live(req,s,m);
  return proof;
 }
 async function settings(req,res,s,m,p,d){
  const proof=await control(req,s,m,p,true);
  check(!['chatId','token','chain'].some(field=>field in d&&d[field]!==p[field]),'The registered chat and token are fixed for this lock.',409);
  const {threshold}=normalizeProjectToken({...p,threshold:d.threshold});
  check(d.cooldownMinutes!==undefined,'Enter a member cooldown in minutes.');
  const cooldownMinutes=cooldown(d.cooldownMinutes);
  const token=await reader({...p,threshold},s.owner);
  const project=await db.update(data=>{
   live(req,s,m);
   const current=data.projects.find(q=>q.id===p.id),t=now();
   check(current&&current.threshold===p.threshold&&current.cooldownMinutes===p.cooldownMinutes&&
    current.lock.unlockAt>t&&proof.unlockAt>t&&t-proof.checkedAt<60000&&t-token.blockAt<=90000,
    'Refresh your project settings before saving again.',409);
   check(!current.studio||parseUnits(threshold,18)<parseUnits(current.studio.threshold,18),
    'Keep the Telegram threshold below the X Studio threshold. Raise the X threshold first if needed.',409);
   current.threshold=threshold;current.cooldownMinutes=cooldownMinutes;
   return publicProject(current,s.owner);
  });
  return send(res,{project});
 }
 async function qualified(req,s,m,p,author={owner:s.owner,uid:m.uid}){
  check(!p.paused,'The project manager paused new posts.',409);
  check(p.lock.unlockAt>now()&&p.lock.contract===lock.config.contract,'The project’s GemPad lock is unavailable or expired.',403);
  const {chatTitle,channel,get}=await community(p.chatId,author.uid,false);
  // An old manager losing their Telegram role also stops the bot.
  const manager=await get(p.admin);
  check(manager?.user?.id===p.admin&&!manager.user.is_bot&&admin(manager)&&
   (!channel||manager.status==='creator'||manager.can_post_messages===true),'This project’s Telegram admin must reauthorize posting.',403);
  const [proof,holder]=await Promise.all([verifyLock(p.owner,p.lock.lockId),reader(p,author.owner)]);
  check(proof.lockId===p.lock.lockId,'The verified lock does not match this community.',403);
  live(req,s,m);
  return {holder,chatTitle,proof};
 }
 async function reserve(req,s,m,p,post){
  const {holder,proof}=await qualified(req,s,m,p);
  check(holder.eligible,'Posting requires a balance strictly above the project threshold.',403);
  // Reserve before Telegram. A lost HTTP response must not send a second card.
  await db.update(data=>{
   live(req,s,m);
   const current=data.projects.find(q=>q.id===p.id);
   post.at=now();
   check(current&&current.chatId===p.chatId&&current.threshold===p.threshold&&!current.paused&&current.lock.unlockAt>post.at&&proof.unlockAt>post.at&&
    post.at-holder.blockAt<=90000&&post.at-proof.checkedAt<60000,'Refresh project eligibility before posting.',409);
   const {nextPostAt,reason}=postingWindow(data.projects,current,post,post.at);
   check(nextPostAt===null,reason,429);
   current.posts=[post,...current.posts.filter(entry=>post.at-entry.at<7*day)];
  });
  live(req,s,m);
 }
 async function publish(req,res,s,m,p,link){
  const post={...xPost(link),at:now(),...postingIdentity(p,s,m),status:'unconfirmed'};
  try{
   await reserve(req,s,m,p,post);
  }catch(e){
   if(e.status&&e.status<500)throw e;
   const status=Number.isInteger(e.status)&&e.status>=500&&e.status<=599?e.status:503;
   return send(res,{error:e.publicMessage||'Could not verify this post. Check access and try again.',delivery:'not_sent'},status);
  }
  let result;
  try{
   result=await bot.call('sendMessage',{chat_id:p.chatId,
    text:'📣 '+p.name+' · Community discussion\nA member shared this X post. Read it and bring your own perspective. Participation is optional.',
    link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:[[
     {text:'Read on X',url:post.link},{text:'Project room',url:cardLink(p.id)}
    ]]}});
  }catch{}
  if(!Number.isSafeInteger(result?.message_id)||result.message_id<=0||String(result?.chat?.id)!==p.chatId)return send(res,{ok:true,status:'unconfirmed'});
  await db.update(data=>{
   const record=data.projects.find(q=>q.id===p.id)?.posts.find(q=>q.postId===post.postId&&q.at===post.at);
   if(!record)return false;
   record.status='posted';record.messageId=result.message_id;
  });
  const fresh=(await db.read()).projects.find(q=>q.id===p.id);
  if(!fresh||member(req,signed(req))!==m||fresh.paused||fresh.lock.unlockAt<=now())return send(res,{ok:true,status:'posted'});
  return send(res,{ok:true,status:'posted',stats:roomStats(fresh,now(),post.member),posts:listPosts(fresh)});
 }
 async function handle(req,res,route){
  const s=signed(req),m=member(req,s);
  const actor={s,m,live:()=>{check(s,'Verify your wallet first.',401);live(req,s,m);}};
  if(route==='/packt'||route.startsWith('/packt/'))return packt.handle(req,res,route.slice(6),actor);
  if(route==='/x'||route.startsWith('/x/'))return studio(req,res,route.slice(2),actor);
  if(route.startsWith('/community/'))return activities(req,res,route.slice(10),actor);
  const art=req.method==='GET'&&/^\/art\/([\w-]{24})\/(logo|banner)$/.exec(route);
  if(art){
   const p=(await db.read()).projects.find(q=>q.id===art[1]&&(q.owner===s?.owner||enabled&&q.lock.unlockAt>now()));
   return sendArt(res,p,art[2]);
  }
  if(req.method==='GET'&&route==='')return state(req,res,s,m);
  check(s,'Verify the wallet you want to use in Streams.',401);
  if(req.method==='GET'&&route==='/draft')return send(res,{draft:draftView((await db.read()).drafts[s.owner])});
  const d=await body(req,false,route==='/brand'?225000:8192);
  check(typeof d.owner==='string'&&d.owner.toLowerCase()===s.owner,'Your wallet changed. Refresh first.',401);
  if(route==='/logout'){forget(req);saveCookie(req,res,'',0);return send(res,{ok:true});}
  check(enabled,'Project Raids are offline until the bot and GemPad verification are enabled.',503);
  limit('pr:all',240);limit('pr:'+s.owner,35);
  if(route==='/check-token'){
   limit('pr:inspect:'+s.owner,10);
   const meta=normalizeProjectToken({chain:d.chain,token:d.token,threshold:'1'});
   const {symbol,decimals,blockAt}=await reader(meta,s.owner,true);
   live(req,s);
   return send(res,{chain:meta.chain,token:meta.token,symbol,decimals,blockAt});
  }
  if(route==='/locks'||route==='/verify-lock')return previewLocks(req,res,s,route,d);
  if(route==='/link')return start(req,res,s);
  if(route==='/verify')return verify(req,res,s,d.code);
  check(m,'Link Telegram for this wallet first.',401);
  if(route==='/pilot-check'){
   check(bot.enabled,'The AXO pilot is unavailable.',503);
   check(Object.keys(d).every(k=>['owner','threshold','cooldownMinutes'].includes(k)),'The AXO test uses the configured community and token.');
   limit('pr:pilot:'+s.owner,5);
   const token=normalizeProjectToken({chain:AXO.chain,token:AXO.address,threshold:d.threshold});
   const cooldownMinutes=cooldown(d.cooldownMinutes);
   const {chatTitle}=await community(pilotChat,m.uid,true,true);
   const [user,ready]=await Promise.all([reader(token,s.owner),lock.readiness()]);
   check(ready?.checkedAt>now()-60000&&now()-user.blockAt<=90000&&user.decimals===AXO.decimals,'Recheck AXO and the locker.',503);
   live(req,s,m);
   return send(res,{test:true,checkedAt:now(),token:AXO.address,chatTitle,threshold:d.threshold,cooldownMinutes,
    eligible:user.eligible,balance:user.balance,blockAt:user.blockAt,lockAmount:lock.config.amount});
  }
  if(route==='/destination'){
   const {chatId,chatTitle}=await community(d.chatId,m.uid);
   available(await db.read(),chatId);
   live(req,s,m);
   return send(res,{chatId,chatTitle});
  }
  if(route==='/prepare')return prepare(req,res,s,m,d);
  if(route==='/register'||route==='/lock-quote'){
   check(!setupOnly,'Only setup checks are available during the pilot. Wait to lock AXO.',409);
   if(route==='/lock-quote')return quoteLock(req,res,s,m,d);
   return register(req,res,s,m,d);
  }
  const p=(await db.read()).projects.find(r=>r.id===d.id);
  check(p,'Choose a registered community.',404);
  if(route==='/campaign'){
   check(typeof d.pin==='boolean','Choose whether to feature the post.');
   const {link}=xPost(d.link),proof=await control(req,s,m,p);
   await db.update(data=>{
    live(req,s,m);
    const q=data.projects.find(r=>r.id===p.id),t=now();
    check(q&&!q.paused&&q.lock.unlockAt>t&&proof.unlockAt>t&&t-proof.checkedAt<60000,'Recheck the project lock.',409);
    const post=q.posts.find(r=>r.link===link&&r.status==='posted'&&t-r.at<7*day);
    check(post,'Choose a confirmed discussion from the last seven days.',409);
    if(!d.pin){delete post.campaignUntil;return;}
    if(post.campaignUntil>t)return false;
    check(q.posts.filter(r=>r.campaignUntil>t).length<3,'End a campaign before featuring another post.',409);
    post.campaignUntil=Math.min(t+day,post.at+7*day,q.lock.unlockAt,proof.unlockAt);
   });
   return send(res,{ok:true});
  }
  if(route==='/diagnostics'||route==='/brand'){
   check(p.owner===s.owner&&p.admin===m.uid,'Only the registered manager can check or edit this community.',403);
   if(route==='/diagnostics'){
    limit('pr:diagnostics:'+s.owner,6);
    const results=await Promise.allSettled([community(p.chatId,m.uid),reader(p,s.owner),verifyLock(s.owner,p.lock.lockId)]);
    live(req,s,m);
    const [telegram,token,gem]=results.map(r=>r.status==='fulfilled'?true:r.reason?.publicMessage||'Could not verify. Try again.');
    return send(res,{checkedAt:now(),telegram,token,gem,unlockAt:results[2].value?.unlockAt});
   }
   const proof=await control(req,s,m,p,true);
   const brand=await db.update(data=>{
    live(req,s,m);
    const q=data.projects.find(q=>q.id===p.id);
    check(q&&q.lock.unlockAt>now()&&proof.unlockAt>now()&&now()-proof.checkedAt<60000,'Recheck the project lock.',409);
    updateBrand(q,d,now());
    return brandView(q);
   });
   return send(res,{brand});
  }
  if(route==='/settings')return settings(req,res,s,m,p,d);
  if(route==='/renew'){
   check(p.owner===s.owner&&p.admin===m.uid,'Only the registered manager can refresh the original lock.',403);
   const {chatTitle}=await community(p.chatId,m.uid);
   const proof=await verifyLock(s.owner,p.lock.lockId);
   check(p.lock.contract===proof.contract&&p.lock.lockId===proof.lockId,'Check the original GemPad lock.',409);
   await db.update(data=>{
    live(req,s,m);
    const current=data.projects.find(q=>q.id===p.id);
    check(!data.projects.some(q=>q.id!==p.id&&q.chatId===p.chatId&&q.lock.unlockAt>now()),'This destination is linked to another active project.',409);
    check(proof.unlockAt>now()&&proof.unlockAt>=current.lock.unlockAt,'The original lock has not been extended.',409);
    current.lock={...proof,days:current.lock.days??proof.days};current.chatTitle=chatTitle;
   });
   return send(res,{ok:true});
  }
  if(route==='/pause'){
   check(p.owner===s.owner&&p.admin===m.uid&&typeof d.paused==='boolean','Only the registered manager can pause or resume.',403);
   if(!d.paused){await community(p.chatId,m.uid);await verifyLock(s.owner,p.lock.lockId);}
   await db.update(data=>{live(req,s,m);data.projects.find(q=>q.id===p.id).paused=d.paused;});
   return send(res,{ok:true});
  }
  if(route==='/eligibility'){
   const {holder,chatTitle,proof}=await qualified(req,s,m,p);
   const result=await db.update(data=>{
    live(req,s,m);
    const current=data.projects.find(q=>q.id===p.id),t=now();
    check(current&&!current.paused&&current.threshold===p.threshold&&current.lock.unlockAt>t&&proof.unlockAt>t&&
     t-proof.checkedAt<60000&&t-holder.blockAt<=90000,'Check your project eligibility again.',409);
    const who=postingIdentity(current,s,m);
    recordCheck(current,who.member,holder.eligible,t);
    const {nextPostAt}=postingWindow(data.projects,current,who,t);
    return {...holder,chatTitle,threshold:p.threshold,cooldownMinutes:cooldown(current.cooldownMinutes),nextPostAt,
     locked:true,member:true,posts:listPosts(current),...(holder.eligible?{stats:roomStats(current,t,who.member)}:{})};
   });
   return send(res,result);
  }
  check(route==='/post','Unknown project action.',404);
  return publish(req,res,s,m,p,d.link);
 }
 return {receive,handle};
}
