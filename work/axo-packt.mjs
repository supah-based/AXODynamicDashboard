// PACKT is an in-app collaboration board. It only uses the identity side of
// the project X adapter. No member can publish for a different account.
import {body,check,id,line,send,store} from './axo-community-store.mjs';
import {createProjectLock} from './axo-project-lock.mjs';

const day=86400000;
const tier={host:'5000000',member:'1000000'};
const hostOf=g=>g.seats[0];
const active=(r,t)=>r.unlockAt>t&&(!r.pending||r.appliedAt+7*day>t);
const pending=(r,t)=>r.pending&&active(r,t);
const identity=r=>({id:r.id,username:r.username,role:r.role});
const owns=(r,a)=>a?.key===r.key&&a?.userId===r.userId;
const noUrls=(v,max)=>{
 const text=line(v,max);
 check(!/(?:https?:|@|www\.)/iu.test(text),'Give your group a name and a short description without handles or URLs.');
 return text;
};
function sourceLink(value,username){
 if(!value)return '';
 const m=typeof value==='string'&&value.length<=400&&/^https:\/\/(?:www\.)?x\.com\/([a-z0-9_]{1,15})\/status\/([1-9]\d{0,19})\/?(?:[?#]\S*)?$/i.exec(value.trim());
 check(m&&m[1].toLowerCase()===username.toLowerCase(),'Use a link to this project’s own X post or leave the source blank.');
 return 'https://x.com/'+username+'/status/'+m[2];
}
function unique(data,seat,t){
 const reserved=data.groups.some(g=>g.seats.some(r=>r.id!==seat.id&&r.lockId===seat.lockId&&(!r.pending||active(r,t))));
 check(!reserved&&(!data.used[seat.lockId]||data.used[seat.lockId]===seat.id),'This lock is already assigned to another PACKT seat.',409);
}
function directory(g,owner,t){
 const host=hostOf(g);
 return {id:g.id,name:g.name,about:g.about,host:host.username,open:active(host,t),
  count:g.seats.filter(r=>!r.pending&&active(r,t)).length,
  mine:g.seats.filter(r=>r.owner===owner&&(!r.pending||active(r,t))).map(r=>({...identity(r),
   unlockAt:r.unlockAt,pending:r.pending,lockId:r.lockId,expires:r.pending?Math.min(r.unlockAt,r.appliedAt+7*day):r.unlockAt}))};
}
function view(g,seat,t){
 return {expires:Math.min(hostOf(g).unlockAt,seat.unlockAt),as:identity(seat),team:g.seats.filter(r=>!r.pending&&active(r,t)).map(identity),
  requests:seat.role==='host'?g.seats.filter(r=>pending(r,t)).map(r=>({...identity(r),message:r.message})):[],
  notes:g.notes.map(({id,by,username,kind,text,when,link,at,closed,offers})=>({
   id,username,kind,text,when,link,at,closed,mine:by===seat.id,
   offers:offers.map(o=>({username:o.username,text:o.text,mine:o.by===seat.id}))
  }))};
}
function updateBoard(g,r,d,t){
 if(d.op==='write'){
  check(['update','brief','event'].includes(d.kind),'Select a project update, brief or event.');
  const when=d.kind==='event'?d.when:null;
  if(d.kind==='event')check(Number.isSafeInteger(when)&&when>t&&when-t<=90*day,'Pick an event in the next 90 days.');
  const text=line(d.text,550,8),link=sourceLink(d.link,r.username);
  check(!/https?:\/\/|www\./iu.test(text),'Put your optional X link in the source field.');
  check(!g.notes.some(n=>n.by===r.id&&(n.at>t-30000||n.text===text&&n.at>t-day)),'Wait 30 seconds between updates and avoid duplicate messages.',429);
  g.notes.unshift({id:id(),by:r.id,username:r.username,kind:d.kind,text,link,at:t,when,closed:false,offers:[]});
  g.notes.length=Math.min(100,g.notes.length);
  return;
 }
 const n=g.notes.find(n=>n.id===d.note);
 check(n,'That item is no longer on the board.',404);
 if(d.op==='hide'||d.op==='close'){
  check(n.by===r.id||r.role==='host','Only the author or group host can moderate this item.',403);
  if(d.op==='hide')g.notes=g.notes.filter(q=>q.id!==n.id);
  else n.closed=true;
  return;
 }
 check(d.op==='offer'&&n.kind!=='update'&&!n.closed&&(!n.when||n.when>t)&&n.by!==r.id,'Choose an open collaboration from another project.',409);
 const offer={by:r.id,username:r.username,text:line(d.text,200,4)};
 check(!/https?:\/\/|www\./iu.test(offer.text),'Keep your offer inside the group.');
 n.offers=n.offers.filter(o=>o.by!==r.id);
 n.offers.unshift(offer);
 n.offers.length=Math.min(50,n.offers.length);
}

export function createPackt({file,env=process.env,now=Date.now,fetchImpl,x,limit,locks}){
 const db=store(file,()=>({version:1,groups:[],used:{}}));
 const makeLock=amount=>createProjectLock({env:{...env,AXO_RAID_LOCK_AMOUNT:amount},now,fetchImpl});
 locks??={host:makeLock(tier.host),member:makeLock(tier.member)};
 const enabled=Boolean(x?.enabled&&locks.host.config.enabled&&locks.member.config.enabled);
 async function state(req,res,s,live){
  const owner=s?.owner??null;
  const accounts=enabled&&owner?(await x.accounts(owner)).map(({key,username})=>({key,username})):[];
  const data=await db.read(),t=now();
  if(s)live();
  return send(res,{enabled,owner,accounts,tier,token:locks.host.config.token,
   groups:enabled?data.groups.filter(g=>active(hostOf(g),t)||g.seats.some(r=>r.owner===owner)).map(g=>directory(g,owner,t)):[]});
 }
 function fresh(r,t){
  check(Number.isSafeInteger(r.checkedAt)&&Math.abs(t-r.checkedAt)<60000&&Number.isSafeInteger(r.unlockAt)&&r.unlockAt>t,
   'Your GemPad lock expired or could not be verified. Check it again.',403);
 }
 async function verify(r,lockId=r.lockId){
  check(typeof lockId==='string'&&/^(0|[1-9]\d{0,77})$/.test(lockId),'Use the numeric GemPad lock ID.');
  const proof=await locks[r.role].verify({owner:r.owner,lockId});
  check(proof?.lockId===lockId,'GemPad returned another lock.',403);
  fresh(proof,now());
  const a=await x.verify({owner:r.owner,key:r.key,userId:r.userId});
  check(owns(r,a)&&/^[A-Za-z0-9_]{1,15}$/.test(a.username),'Reconnect the original project account in X Studio.',403);
  return {...r,lockId,unlockAt:proof.unlockAt,checkedAt:proof.checkedAt,username:a.username};
 }
 async function enroll(d,s,live){
  const host=d.op==='create',role=host?'host':'member';
  const account=(await x.accounts(s.owner)).find(a=>a.key===d.key);
  check(account,'Connect this project in X Studio first.',403);
  const seat=await verify({id:id(),role,owner:s.owner,key:account.key,userId:account.userId,pending:!host,appliedAt:now(),
   message:host?'':line(d.message,160,4)},d.lockId);
  let group,hostProof;
  if(!host){
   // Do not bill another team's X app for a duplicate or ineligible request.
   const data=await db.read(),t=now();
   unique(data,seat,t);
   group=data.groups.find(g=>g.id===d.group);
   check(group&&active(hostOf(group),t),'This group is unavailable.',409);
   check(!group.seats.some(r=>r.userId===seat.userId&&(!r.pending||active(r,t))),'That project already has a seat or a pending request.',409);
   limit('packt:request:'+s.owner+':'+group.id,4);
   hostProof=await verify(hostOf(group));
  }
  return db.update(data=>{
   live();const t=now();fresh(seat,t);unique(data,seat,t);
   if(host){
    const name=noUrls(d.name,36),about=noUrls(d.about,140);
    check(!data.groups.some(g=>g.name.toLowerCase()===name.toLowerCase()),'That name is taken. Pick another name.',409);
    const g={id:id(),name,about,seats:[seat],notes:[]};
    data.used[seat.lockId]=seat.id;
    data.groups.unshift(g);
    return {group:g.id,seat:seat.id};
   }
   const g=data.groups.find(g=>g.id===group.id);
   fresh(hostProof,t);
   check(g&&active(hostOf(g),t)&&hostOf(g).lockId===hostProof.lockId,'The host changed. Try again.',409);
   g.seats=g.seats.filter(r=>!r.pending||active(r,t));
   check(!g.seats.some(r=>r.userId===seat.userId),'That project already has a seat or a pending request.',409);
   check(g.seats.length<50,'This group is full.',409);
   g.seats.push(seat);
   return {group:g.id,seat:seat.id};
  });
 }
 async function operate(d,s,live){
  const before=(await db.read()).groups.find(g=>g.id===d.group);
  const actor=before?.seats.find(r=>r.id===d.seat&&r.owner===s.owner);
  check(actor,'Choose one of your projects.',403);
  if(d.op==='leave'){
   check(actor.role!=='host','A host cannot leave the group.',403);
   return db.update(data=>{
    live();
    const g=data.groups.find(g=>g.id===before.id);
    const r=g.seats.find(r=>r.id===actor.id);
    check(r&&r.pending===actor.pending,'Membership changed. Refresh first.',409);
    g.seats=g.seats.filter(r=>r.id!==actor.id);
    return {group:g.id};
   });
  }
  const renewal=d.op==='renew';
  check(!actor.pending&&(renewal||active(actor,now())),'Renew the seat or wait for approval first.',403);
  const verified=await verify(actor,renewal?d.lockId:actor.lockId);
  let hostProof=verified;
  if(actor.role!=='host'){
   check(active(hostOf(before),now()),'The host needs to renew its lock.',403);
   hostProof=await verify(hostOf(before));
  }
  let accepted;
  if(d.op==='accept'){
   const candidate=before.seats.find(r=>r.id===d.target);
   check(actor.role==='host'&&candidate&&pending(candidate,now()),'Choose a pending application as the host.',403);
   accepted=await verify(candidate);
  }
  function commit(data){
   live();const t=now(),g=data.groups.find(g=>g.id===before.id);
   const r=g.seats.find(r=>r.id===actor.id);
   check(r&&r.lockId===actor.lockId&&hostOf(g).lockId===hostOf(before).lockId,'Membership changed. Refresh first.',409);
   fresh(verified,t);fresh(hostProof,t);
   if(renewal){
    unique(data,verified,t);
    data.used[verified.lockId]=r.id;
    r.lockId=verified.lockId;
    r.unlockAt=verified.unlockAt;
    return {group:g.id,seat:r.id};
   }
   check(active(r,t)&&active(hostOf(g),t),'A lock expired. Renew it before continuing.',409);
   if(d.op==='open')return {board:view(g,r,t)};
   r.username=verified.username;
   if(['accept','remove','decline'].includes(d.op)){
    const target=g.seats.find(q=>q.id===d.target);
    check(r.role==='host'&&target?.role==='member','Only a host can manage group members.',403);
    check(d.op==='remove'?!target.pending:pending(target,t),'Membership changed. Refresh first.',409);
    if(accepted){
     fresh(accepted,t);
     unique(data,accepted,t);
     data.used[target.lockId]=target.id;
     target.username=accepted.username;
     target.pending=false;
     delete target.message;
    }else g.seats=g.seats.filter(q=>q.id!==target.id);
   }else updateBoard(g,r,d,t);
   return {board:view(g,r,t)};
  }
  return d.op==='open'?commit(await db.read()):db.update(commit);
 }
 async function handle(req,res,route,{s,live}){
  if(route===''&&req.method==='GET')return state(req,res,s,live);
  check(s,'Verify the wallet that owns your lock.',401);
  const d=await body(req);
  check(typeof d.owner==='string'&&d.owner.toLowerCase()===s.owner,'Your wallet changed. Refresh first.',401);
  check(enabled,'PACKT needs the X Studio connection before groups open.',503);
  limit('packt:all',180);limit('packt:'+s.owner,25);
  check(/^\/(create|apply|open|accept|remove|decline|renew|leave|write|hide|close|offer)$/.test(route),'Unknown PACKT action.',404);
  d.op=route.slice(1);
  const out=d.op==='create'||d.op==='apply'?await enroll(d,s,live):await operate(d,s,live);
  return send(res,out);
 }
 return {handle};
}
