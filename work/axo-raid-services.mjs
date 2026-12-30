// Community events and preference polls share the project's existing lock.
// Polls collect one choice per wallet and Telegram account, never voting power.
import {createHash} from 'node:crypto';
import {body,check,id,line,send} from './axo-community-store.mjs';

const hour=3600000,day=24*hour,closed=(item,t)=>item.closed||item.when<=t;
const choices=rows=>rows.map(v=>line(v,54,1));
const actorKey=(seed,value)=>createHash('sha256').update(seed+':'+value).digest('hex');
function participation(item,s,m){
 const wallet=actorKey(item.id,s.owner),telegram=actorKey(item.id,m.uid);
 const prior=item.responses.find(r=>r.wallet===wallet||r.telegram===telegram);
 return {prior,wallet,telegram,same:prior&&prior.wallet===wallet&&prior.telegram===telegram};
}
function preview(item,s,m,t){
 const {id,kind,title,details,when,options,responses}=item;
 const {prior,same}=participation(item,s,m);
 return {id,kind,title,details,when,options,closed:!!closed(item,t),cancelled:!!item.closed&&kind==='event',
  count:responses.length,choice:same?prior.choice:null,
  counts:options?.map((_,i)=>responses.filter(r=>r.choice===i).length)};
}
function proposal(d,t){
 const {kind,when}=d;
 check(['event','poll'].includes(kind),'Choose Events or Polls.');
 check(Number.isSafeInteger(when)&&when>=t+60000&&when<=t+90*day,'Pick a time between one minute and 90 days from now.');
 const item={id:id(),kind,title:line(d.title,90,3),details:d.details?line(d.details,320,1):'',when,at:t,responses:[]};
 if(kind==='poll'){
  check(Array.isArray(d.options)&&d.options.length>=2&&d.options.length<=4,'Use two to four choices.');
  item.options=choices(d.options);
  check(new Set(item.options.map(o=>o.toLowerCase())).size===item.options.length,'Each answer must be different.');
 }
 return item;
}

export function createProjectActivities({db,enabled,now,control,qualified,limit}){
 return async function handle(req,res,route,{s,m,live}){
  live();
  check(enabled&&m,'Link your Telegram membership in Projects to continue.',403);
  const d=await body(req);
  check(d.owner===s.owner,'Verify the same wallet again.',401);
  limit('community:'+s.owner,30);limit('community:all',240);
  const p=(await db.read()).projects.find(q=>q.id===d.id);
  check(p,'Choose a community.',404);
  const manager=p.owner===s.owner&&p.admin===m.uid;
  const managing=['/create','/close'].includes(route);
  const adminOnly=managing||manager&&route==='/list';
  const proof=adminOnly?await control(req,s,m,p):await qualified(req,s,m,p);
  if(!adminOnly)check(proof.holder.eligible,'You need more than '+p.threshold+' '+p.symbol+' to participate.',403);
  function current(data){
   live();const q=data.projects.find(q=>q.id===p.id);
   check(q&&q.threshold===p.threshold&&!q.paused&&q.lock.unlockAt>now()&&now()-(proof.proof||proof).checkedAt<60000,'Recheck community access.',409);
   return q;
  }
  if(route==='/list'){
   const q=current(await db.read());
   return send(res,{manager,items:(q.activities||[]).filter(a=>a.when>=now()-7*day).map(r=>preview(r,s,m,now()))});
  }
  await db.update(data=>{
   const q=current(data),t=now();
   q.activities=(q.activities||[]).filter(a=>a.when>=t-7*day);
   if(route==='/create'){
    check(q.activities.length<40&&q.activities.filter(a=>t-a.at<day).length<8,'This community has reached its activity limit.',429);
    const item=proposal(d,t);
    check(!q.activities.some(a=>a.title===item.title&&a.kind===item.kind&&!closed(a,t)),'That activity is already open.',409);
    q.activities.unshift(item);return;
   }
   const a=q.activities.find(v=>v.id===d.item);
   check(a&&!closed(a,t),'This activity has closed. Refresh for the latest results.',409);
   if(route==='/close'){a.closed=true;return;}
   check(route==='/respond','Unknown activity.',404);
   const {wallet,telegram,prior,same}=participation(a,s,m);
   check(!prior||same,'This wallet or Telegram account has already responded.',409);
   if(a.kind==='poll')check(Number.isInteger(d.choice)&&d.choice>=0&&d.choice<a.options.length,'Choose one answer.');
   else check(typeof d.choice==='boolean','Choose whether to attend.');
   if(prior)a.responses.splice(a.responses.indexOf(prior),1);
   if(d.choice!==false){
    check(a.responses.length<5000,'This activity is full.',409);
    a.responses.push({wallet,telegram,choice:d.choice});
   }
  });
  return send(res,{ok:true});
 };
}
