// Contributors never receive account credentials or permission to publish.
// The only X write is a manager's explicit approval of an immutable proposal.
import {createHash} from 'node:crypto';
import {publicOrigin} from './axo-request-origin.mjs';
import {parseUnits} from 'ethers';
import {body,check,id,send} from './axo-community-store.mjs';
import {normalizeProjectToken} from './axo-project-raids-token.mjs';

const day=86400000, hash=v=>createHash('sha256').update(v).digest('hex');
const status=(r,t)=>r.status==='pending'&&t>=r.at+2*day?'expired':
 r.status==='publishing'&&t>=r.attempt+120000?'unconfirmed':r.status;
const missing='That draft is no longer available.';
const changed='The project changed. Reload the studio before continuing.';

// Returning from X lacks the Strict wallet cookie. Commit an actual same-site
// document first. It removes the code from browser history and posts it once.
function callback(res){
 const nonce=id();
 res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store',
  'referrer-policy':'no-referrer','x-content-type-options':'nosniff',
  'content-security-policy':`default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`});
 res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AXO · Connect X</title>
 <p>Returning to AXO Raids…</p><script nonce="${nonce}">
 (async()=>{
  const q=new URLSearchParams(location.search);
  history.replaceState(null,'',location.pathname);
  let result='error';
  try{
   if(q.get('state')&&q.get('code')&&!q.has('error')){
    const r=await fetch('/api/raids/projects/x/complete',{method:'POST',headers:{'Content-Type':'application/json','x-axo-request':'1'},
     body:JSON.stringify({state:q.get('state'),code:q.get('code')}),signal:AbortSignal.timeout(30000)});
    if(r.ok&&(await r.json()).ok===true)result='connected';
   }
  }catch{}
  location.replace('/raids/?raidTab=studio&xResult='+result);
 })()</script>`);
 return true;
}
function content(d){
 const text=typeof d.text==='string'?d.text.normalize('NFC').trim():'';
 const alt=typeof d.alt==='string'?d.alt.normalize('NFC').trim():'';
 const clean=s=>!/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
 let count=0;
 for(const part of text.split(/(\s+)/u)){
  let n=0;
  for(const char of part){
   const c=char.codePointAt(0);
   n+=c<=4351||c>=8192&&c<=8205||c>=8208&&c<=8223||c>=8242&&c<=8247?1:2;
  }
  count+=/^https?:\/\/\S+$/i.test(part)?Math.max(23,n):n;
 }
 check(count>=1&&count<=280&&clean(text)&&/[\p{L}\d\p{So}]/u.test(text),'Write a post within the 280-character limit.');
 check(clean(alt)&&Array.from(alt).length<=500,'Use up to 500 characters of image description.');
 const image=d.image||null;
 if(image){
  check(typeof image==='string'&&image.length<1400000,'Choose an image of up to 1 MiB.');
  const m=/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
  check(m,'Choose a JPEG or PNG.');
  const b=Buffer.from(m[2],'base64');
  check(b.length>=24&&b.length<=1048576&&b.toString('base64')===m[2]&&
   (m[1]==='jpeg'?b.readUIntBE(0,3)===0xffd8ff&&b.readUInt16BE(b.length-2)===0xffd9:
    b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&b.toString('ascii',12,16)==='IHDR'&&b.subarray(-8).toString('hex')==='49454e44ae426082'&&!b.includes('acTL')),
  'Select a complete static JPEG or PNG under 1 MiB.');
 }
 check(!alt||image,'Add the image first.');
 return {text,image,alt};
}
function retire(p){
 for(const r of p.proposals||[])if(r.status==='pending'){r.status='expired';delete r.image;}
 delete p.studio;
}
const matches=(q,s,m)=>q.owner===s.owner&&q.uid===m.uid;
const visible=(r,t,s,m)=>({id:r.id,at:r.at,text:r.text,username:r.username,image:!!r.image&&status(r,t)==='pending',alt:r.alt,
 status:status(r,t),mine:matches(r,s,m),author:'Contributor '+r.alias,...(r.url?{url:r.url}:{})});

// Store at most 12 pending drafts per project. Images never leave the private
// store except in a gated preview or the manager-approved upload to X.
function prune(data,t){
 for(const p of data.projects)if(p.proposals){
  for(const r of p.proposals){
   r.status=status(r,t);
   if(r.status!=='pending')delete r.image;
  }
  p.proposals=p.proposals.filter(r=>t-r.at<7*day).slice(0,60);
 }
}
export function createXStudio({db,x,now,enabled,control,qualified,reader,limit}){
 const busy=new Set();
 const ready=()=>check(x.enabled,'The host has not configured X access yet.',503);
 async function state(res,{s,m,live}){
  const owner=s?.owner??null, linked=!!m;
  const projects=(await db.read()).projects.filter(p=>enabled&&p.lock.unlockAt>now()||p.owner===owner)
   .map(p=>{
    const {id,name,chain,token,symbol,threshold,paused,studio}=p,managed=owner===p.owner;
    return {id,name,chain,token,symbol,threshold,managed,paused:!!paused,studio:studio?
     {username:studio.username,threshold:studio.threshold,...(managed?{key:studio.key}:{})}:null};
   });
  const apps=s&&x.enabled?await x.apps(owner):[],accounts=s&&x.enabled?await x.accounts(owner):[];
  if(s)live();
  return send(res,{enabled:!!x.enabled,shared:!!x.shared,selfServe:!!x.selfServe&&!x.shared,callbackUrl:publicOrigin()+'/api/raids/projects/x/callback',raids:enabled,signed:!!s,owner,linked,projects,apps,accounts});
 }
 return async function handle(req,res,route,actor){
  if(route==='/callback'&&req.method==='GET')return callback(res);
  if(!route&&req.method==='GET')return state(res,actor);
  const {s,m,live}=actor;
  live();
  limit('studio:'+s.owner,30);limit('studio:all',240);
  const d=await body(req,false,route==='/submit'?1410000:8192);
  const {owner}=s;
  if(route==='/complete'){
   ready();
   await x.finish({owner,session:s.id,state:d.state,code:d.code,checkLive:live});
   live();return send(res,{ok:true});
  }
  check(d.owner===owner,'Your wallet changed. Sign in again.',401);
  if(route==='/add-app'||route==='/remove-app'){
   check((x.selfServe||x.shared)&&req.headers.origin===publicOrigin(),'Use the secure public dashboard for X app setup.',403);
   limit('apps:'+owner,6);limit('apps:global',24);
   live();
   if(route==='/remove-app'){
    await x.removeApp({owner,key:d.key});return send(res,{ok:true});
   }
   const {label,userId,clientId,clientSecret,readOnly}=d;
   const app=await x.addApp({owner,label,userId,clientId,clientSecret,readOnly});
   return send(res,{key:app.key});
  }
  if(route==='/connect'){
   ready();const result=await x.begin({owner,session:s.id,key:d.key});
   live();return send(res,{url:result.url});
  }
  if(route==='/disconnect'){
   ready();
   const a=(await x.accounts(owner)).find(a=>a.key===d.key&&a.userId===d.userId);
   check(a,changed,409);
   check(!busy.has(a.userId),'A post is in progress. Try again after checking its status.',409);
   live();busy.add(a.userId);
   try{
    await db.update(data=>{
     live();
     for(const p of data.projects)if(p.owner===owner&&p.studio?.key===a.key)retire(p);
    });
    await x.disconnect({owner,key:a.key});
    return send(res,{ok:true});
   }finally{busy.delete(a.userId);}
  }
  check(enabled,'Project Raids is offline.',503);
  check(m,'Link Telegram for this wallet under Projects.',401);
  const p=(await db.read()).projects.find(p=>p.id===d.id);
  check(p,'Choose a registered community.',404);
  const managed=p.owner===owner&&p.admin===m.uid;
  const config=p.studio;
  function edit(data,allowPaused=false){
   live();const q=data.projects.find(q=>q.id===p.id);
   check(q&&q.studio?.version===config?.version&&(allowPaused||!q.paused&&q.lock.unlockAt>now()),changed,409);
   return q;
  }
  if(route==='/disable'){
   check(managed,'Only the project manager can disable publishing.',403);
   check(!busy.has(config?.userId),'Check the active post first.',409);
   await db.update(data=>retire(edit(data,true)));
   return send(res,{ok:true});
  }
  if(route==='/configure'){
   ready();
   await control(req,s,m,p);
   const {threshold}=normalizeProjectToken({...p,threshold:d.threshold});
   check(parseUnits(threshold,18)>parseUnits(p.threshold,18),'Set a higher threshold than the Telegram posting threshold.');
   await reader({...p,threshold},owner);
   const a=(await x.accounts(owner)).find(a=>a.key===d.key&&!a.readOnly);
   check(a,'Connect a project account with publishing permission.',403);
   const verified=await x.verify({owner,key:a.key,userId:a.userId});
   check(!verified.readOnly&&a.userId===verified.userId,changed,409);
   await db.update(data=>{
    const q=edit(data);
    check(q.threshold===p.threshold,changed,409);
    check(!busy.has(a.userId)&&!busy.has(config?.userId),'Review the current post first.',409);
    check(!data.projects.some(k=>k.id!==q.id&&k.studio?.userId===a.userId&&k.lock.unlockAt>now()),'That X account is already assigned to a community.',409);
    if(q.studio?.userId===a.userId&&q.studio.key===a.key&&q.studio.username===verified.username&&q.studio.threshold===threshold)return false;
    retire(q);q.studio={key:a.key,userId:a.userId,username:verified.username,threshold,version:id()};
   });
   return send(res,{ok:true});
  }
  const r=p.proposals?.find(r=>r.id===d.draft),mine=r&&matches(r,s,m);
  const findPending=q=>{
   const proposal=q.proposals?.find(a=>a.id===d.draft);
   check(proposal&&status(proposal,now())==='pending'&&proposal.version===q.studio?.version,missing,409);
   return proposal;
  };
  if(route==='/withdraw'||route==='/decline'){
   check(route==='/withdraw'?mine:managed,'This draft is private.',403);
   await db.update(data=>{
    const a=findPending(edit(data,true));
    a.status=route==='/withdraw'?'withdrawn':'declined';delete a.image;
   });
   return send(res,{ok:true});
  }
  if(route==='/desk'||route==='/image'){
   if(managed)await control(req,s,m,p,true);
   else check(config,'This studio is closed.',403);
   let balance=null,eligible=false;
   if(route==='/desk'&&config&&!p.paused&&p.lock.unlockAt>now()){
    const data=await qualified(req,s,m,{...p,threshold:config.threshold});
    balance=data.holder.balance;eligible=data.holder.eligible;
   }
   const q=edit(await db.read(),true);
   if(route==='/image'){
    check(managed||mine,missing,403);
    const a=findPending(q);
    check(a.image,missing,404);
    return send(res,{image:a.image});
   }
   return send(res,{balance,eligible,drafts:(q.proposals||[]).filter(a=>now()-a.at<7*day&&(managed||matches(a,s,m)))
     .map(a=>visible(a,now(),s,m))});
  }
  ready();
  check(config,'Connect the project’s X account first.',409);
  if(route==='/submit'){
   check(config.username===d.username&&config.threshold===d.threshold,changed,409);
   const fields=content(d);
   const {holder}=await qualified(req,s,m,{...p,threshold:config.threshold});
   check(holder.eligible,'You need more than the X Studio threshold to contribute.',403);
   const digest=hash(fields.text+'|'+(fields.image||''));
   const alias=hash(p.id+owner).slice(0,6).toUpperCase();
   await db.update(data=>{
    const q=edit(data),at=now();
    prune(data,at);
    check(at-holder.blockAt<=90000,'Please recheck the project balance.',409);
    const list=q.proposals??=[];
    check(!list.some(a=>a.digest===digest&&!['declined','withdrawn','expired'].includes(a.status)),'This post has already been submitted.',409);
    check(list.filter(a=>at-a.at<day&&(a.owner===owner||a.uid===m.uid)).length<3,'Each contributor may submit three drafts per 24 hours.',429);
    check(list.filter(a=>a.status==='pending').length<12&&list.length<60,'The review queue is full. Try again later.',429);
    if(fields.image)check(data.projects.reduce((n,j)=>n+(j.proposals||[]).filter(a=>a.image).length,0)<64,'The image queue is full. Try again later.',429);
    list.unshift({id:id(),version:config.version,owner,uid:m.uid,alias,username:config.username,at,status:'pending',digest,...fields});
   });
   return send(res,{ok:true});
  }
  check(route==='/publish','Unknown studio action.',404);
  check(managed,'Only the verified project manager can approve publication.',403);
  findPending(p);
  check(!busy.has(config.userId),'A post is in progress. Review its status first.',409);
  busy.add(config.userId);
  try{
   // Author and approver may be different people. Check both again.
   await control(req,s,m,p);
   const author=await qualified(req,s,m,{...p,threshold:config.threshold},{owner:r.owner,uid:r.uid});
   check(author.holder.eligible,'The contributor no longer meets the X Studio threshold.',403);
   const a=await x.verify({owner,key:config.key,userId:config.userId});
   check(!a.readOnly&&a.userId===config.userId&&a.username===config.username,'Review the changed account before publishing.',409);
   const draft=await db.update(data=>{
    const q=edit(data),v=findPending(q),t=now();
    check(t-author.holder.blockAt<=90000&&t-author.proof.checkedAt<60000,'Refresh project eligibility before publishing.',409);
    check(!q.proposals.some(b=>['publishing','posted','unconfirmed'].includes(b.status)&&t-b.attempt<60000),'Wait one minute between publications.',429);
    v.status='publishing';v.attempt=t;
    return structuredClone(v);
   });
   let result,failed;
   try{
    const beforeSend=async username=>{
     // Upload can take several seconds. Never outlive the session, approval
     // target, holder observation, or lock that authorized this attempt.
     const q=edit(await db.read()),t=now();
     check(username===config.username&&author.proof.unlockAt>t&&t-author.proof.checkedAt<60000&&
      t-author.holder.blockAt<=90000&&t-draft.at<2*day&&!res.destroyed&&
      q.proposals.some(v=>v.id===draft.id&&v.status==='publishing'&&v.attempt===draft.attempt),changed,409);
    };
    result=await x.publish({owner,key:config.key,userId:config.userId,text:draft.text,image:draft.image||null,alt:draft.alt,beforeSend});
   }catch(e){failed=e;}
   const next=failed?.delivery==='not_sent'?'pending':result?.url?'posted':'unconfirmed';
   await db.update(data=>{
    const a=data.projects.find(q=>q.id===p.id)?.proposals?.find(q=>q.id===draft.id);
    if(!a||a.status!=='publishing')return false;
    a.status=next;
    if(next!=='pending')delete a.image;
    if(result?.url)a.url=result.url;
   });
   if(next==='pending')return send(res,{error:failed.publicMessage||'Review your account and try again.',delivery:'not_sent'},failed.status||503);
   return send(res,{status:next,url:result?.url});
  }finally{busy.delete(config.userId);}
 };
}
