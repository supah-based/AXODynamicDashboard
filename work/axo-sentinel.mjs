import fs from 'node:fs/promises';
import path from 'node:path';
import {isAxoOrigin} from './axo-request-origin.mjs';
import {walletKey} from './axo-personal-model.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {pushEndpoint} from './axo-sentinel-push.mjs';
import {createRule,evaluateRule,stepPlan,createPlan,hour,day} from './axo-sentinel-engine.mjs';
const minute=60000,MAX_OWNERS=500;
const empty=()=>({rules:[],alerts:[],plans:[],lastPush:0,endpoint:null});
const active=p=>['waiting','open'].includes(p.status);
const safe=message=>Object.assign(Error(message),{status:400,publicMessage:message});
function checked(action){try{return action();}catch(e){throw safe(e.message);}}
function send(res,status,value){
 res.writeHead(status,{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify(value));
}
function ruleKey(r){return JSON.stringify([r.kind,r.chain,r.scope,r.identity,r.tokens,r.kind==='conviction'?r.min:null]);}
export function createSentinel({file,auth,desk,flow,push,book,review,changes,now=Date.now}){
 let owners={},loading,queue=Promise.resolve(),running=false,publicCache=null;
 const gates=new Map();
 function load(){
  return loading||=(async()=>{
   if(!file)return;
   try{
    const d=JSON.parse(await fs.readFile(file,'utf8'));
    if(d.version!==1||!d.owners||Object.entries(d.owners).some(([key,w])=>walletKey(w.wallet)!==key||
     ![w.rules,w.alerts,w.plans].every(Array.isArray)))throw Error();
    owners=d.owners;
   }catch(e){if(e.code!=='ENOENT')throw Error('Sentinel storage unavailable');}
  })();
 }
 function transaction(fn){
  const job=queue.then(async()=>{
   await load();
   const draft={...owners};
   const result=await fn(draft);
   if(file){
    await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
    await fs.writeFile(file+'.tmp',JSON.stringify({version:1,owners:draft}),{mode:0o600});
    await fs.rename(file+'.tmp',file);
   }
   owners=draft;
   return result;
  });
  queue=job.catch(()=>{});return job;
 }
 function state(owner,endpoint){
  const w=owner||empty();
  return {at:now(),rules:w.rules.map(({baseline,tokens,matches,...r})=>({...r,tokenCount:tokens.length,
    matches:w.suspended||r.paused||now()>=r.until?[]:(matches||[]).filter(m=>Desk.fresh(m.at,now(),180000))})),
   alerts:w.alerts,plans:w.plans.map(t=>({...t,mark:Desk.fresh(t.mark?.at,now(),180000)?t.mark:null})),
   monitoredAt:w.monitoredAt||null,suspended:w.suspended||false,mutedUntil:w.mutedUntil||0,
   pushKey:push?.publicKey||null,notifications:!!w.endpoint,onDevice:!!endpoint&&endpoint===w.endpoint,
   delivery:w.delivery||null};
 }
 async function view(wallet){
  await load();await queue;
  return state(owners[walletKey(wallet)]);
 }
 function publicView(){
  const at=now();
  if(!publicCache||at-publicCache.at>=60000){
   const report=review?.()||{};
   publicCache={at,lab:book.lab(),changes:(changes?.().events||[]).slice(0,60),
    review:{ready:report.ready,asOf:report.asOf,observations:report.observations,missed:report.missedCandidates,failed:report.failedSignals,
     gaps:report.coverageGaps,unresolved:report.unobservableOutcomes,examples:report.examples},flow:flow?.view()||null};
  }
  return publicCache;
 }
 function signals(){
  return new Map(Desk.rankedSignals(desk.snapshot().signals,null,1,now()).map(s=>[s.key,s]));
 }
 async function change(wallet,body){
  const key=walletKey(wallet);
  return transaction(draft=>{
   const at=now();
   if(body.action==='clear'){delete draft[key];gates.delete(key);return state();}
   if(!draft[key]&&Object.keys(draft).length>=MAX_OWNERS)throw safe('Sentinel is at capacity.');
   const w=draft[key]=structuredClone(draft[key]||{...empty(),wallet});
   w.updatedAt=at;
   const rule=w.rules.find(r=>r.id===body.id),plan=w.plans.find(t=>t.id===body.id);
   switch(body.action){
    case 'watch':{
     if(w.rules.length>=12)throw safe('Remove an old monitor before adding another.');
     const r=checked(()=>createRule(body,at));
     if(w.rules.some(other=>ruleKey(other)===ruleKey(r)))throw safe('This monitor already exists. Renew it from Monitors.');
     evaluateRule(r,desk.sentinelRows(r.identity?[r.identity]:[],r.tokens),signals(),at);
     w.rules.unshift(r);break;
    }
    case 'pause':case 'resume':case 'remove':{
     if(!rule)throw safe('Monitor unavailable.');
     if(body.action==='remove')w.rules=w.rules.filter(r=>r!==rule);
     else{
      rule.paused=body.action==='pause';rule.baseline={};rule.covered=0;rule.matches=[];
      if(!rule.paused){rule.until=at+7*day;rule.checkedAt=null;}
     }
     break;
    }
    case 'plan':{
     const i=checked(()=>Stream.exact(body.identity,true));
     if(w.plans.filter(active).length>=10)throw safe('Ten paper plans are already active.');
     if(w.plans.some(t=>active(t)&&Desk.poolKey(t.identity)===Desk.poolKey(i)))throw safe('This pool already has a paper plan.');
     const row=desk.sentinelRows([i]).find(r=>Desk.poolKey(r.project)===Desk.poolKey(i));
     const t=checked(()=>createPlan(row,body,at));
     w.plans=[t,...w.plans.filter(active),...w.plans.filter(x=>!active(x)).slice(0,49)];break;
    }
    case 'cancel':if(!plan||plan.status!=='waiting')throw safe('Only unfilled entries can be cancelled.');
     plan.status='cancelled';plan.note='Cancelled before entry';break;
    case 'exit':if(!plan||plan.status!=='open')throw safe('No open paper position.');
     plan.exit={at,parts:plan.remaining,reason:'Manual paper exit'};break;
    case 'dismiss':w.alerts=w.alerts.filter(a=>a.id!==body.id);break;
    case 'read':for(const a of w.alerts)a.read=true;break;
    case 'mute':w.mutedUntil=body.enabled?at+day:0;break;
    case 'push':{
     if(!push)throw safe('Push is not configured.');
     const endpoint=checked(()=>pushEndpoint(body.endpoint));
     if(Object.values(draft).some(o=>o!==w&&o.endpoint===endpoint))throw safe('This browser is already linked. Disable its previous subscription first.');
     w.endpoint=endpoint;w.delivery='enabled';break;
    }
    case 'unpush':{
     const onDevice=!!w.endpoint&&w.endpoint===body.endpoint;
     w.endpoint=null;w.delivery=null;
     return {...state(w),onDevice};
    }
    default:throw safe('Unknown Sentinel action.');
   }
   return state(w,body.endpoint);
  });
 }
 async function tick(){
  if(running)return;
  running=true;
  try{
   await load();const at=now();
   const all=Object.entries(owners);
   if(!all.length)return;
   const allowed=new Map(),ids=[],tokens=new Set();
   let next=0;
   async function verify(){
    while(next<all.length){
     const [key,w]=all[next++];
     const rules=w.rules.filter(r=>!r.paused&&r.until>at),plans=w.plans.filter(active);
     if(!rules.length&&!plans.length)continue;
     let gate=gates.get(key);
     if(!gate||gate.until<=at){
      try{gate={ok:await auth.checkWalletFeature(w.wallet,'projectMonitoring'),until:at+60000};}
      catch{gate={ok:false,until:at+60000};}
      if(owners[key])gates.set(key,gate);
     }
     allowed.set(key,gate.ok);
     if(gate.ok){
      ids.push(...rules.map(r=>r.identity).filter(Boolean),...plans.map(p=>p.identity));
      for(const r of rules)for(const token of r.tokens)tokens.add(token);
     }
    }
   }
   await Promise.all(Array.from({length:Math.min(4,all.length)},verify));
   const duePrune=all.some(([,w])=>at-(w.updatedAt||0)>31*day);
   if(!allowed.size&&!duePrune)return;
   const market=desk.snapshot().rows,rows=desk.sentinelRows([],[...tokens]),live=signals();
   const index=new Map(desk.sentinelRows(ids).map(r=>[Desk.poolKey(r.project),r]));
   const alerts=await transaction(draft=>{
    const notify=[];
    for(const [key,original] of all){
     if(!draft[key]||draft[key]!==original)continue;
     if(!allowed.has(key)){
      if(at-(original.updatedAt||0)>31*day){delete draft[key];gates.delete(key);}
      continue;
     }
     const w=draft[key]=structuredClone(original);
     w.suspended=!allowed.get(key);
     if(w.suspended){for(const r of w.rules){r.baseline={};r.covered=0;}continue;}
     w.monitoredAt=at;
     // A private exact-pool follow-up must never broaden another user's market scan.
     const events=w.rules.flatMap(r=>{
      const inputs=r.identity?[index.get(Desk.poolKey(r.identity))].filter(Boolean):r.scope==='market'?market:rows;
      return evaluateRule(r,inputs,live,at);
     });
     for(const t of w.plans)if(active(t)){
      const before=t.status,legs=t.legs.length;
      stepPlan(t,index.get(Desk.poolKey(t.identity)),at);
      if(before!==t.status||legs!==t.legs.length)events.push({
       id:t.id+'-'+t.status+'-'+t.legs.length,kind:'paper',title:'Paper '+(t.legs.length>legs?t.legs.at(-1).reason:t.status),
       at:t.lastAt||at,symbol:t.symbol,identity:t.identity,timing:t.status,provider:t.provider,
       why:t.status==='closed'?'Net $'+(t.pnl/100).toFixed(2):t.note||'Simulated fill at a later observation'});
     }
     const ordered=events.sort((a,b)=>Number(b.kind==='risk')-Number(a.kind==='risk')||(b.conviction||0)-(a.conviction||0));
     w.alerts=[...ordered,...w.alerts].slice(0,80);
     if(ordered.length&&w.endpoint&&push&&at-w.lastPush>=30*minute&&!(w.mutedUntil>at)){
      w.lastPush=at;notify.push([key,w.endpoint]);
     }
    }
    return notify;
   });
   for(const [key,endpoint] of alerts){
    if(owners[key]?.endpoint!==endpoint)continue;
    const code=await push.send(endpoint).catch(()=>0);
    await transaction(draft=>{
     if(draft[key]?.endpoint!==endpoint)return;
     const gone=[404,410].includes(code);
     draft[key]={...draft[key],delivery:gone?'expired':code>=200&&code<300?'accepted':'unconfirmed',endpoint:gone?null:endpoint};
    });
   }
  }finally{running=false;}
 }
 function signed(req){
  const {address}=auth.verifiedSession(req);
  if(req.headers['x-axo-owner']!==address)throw Object.assign(Error('Wallet changed.'),{status:401});
  return address;
 }
 async function handle(req,res,u){
  if(u.pathname!=='/api/sentinel')return false;
  try{
   if(req.method==='GET'&&!u.searchParams.has('private'))send(res,200,publicView());
   else if(req.method==='GET')send(res,200,await view(signed(req)));
   else if(req.method==='POST'){
    if(!isAxoOrigin(req)||req.headers['x-axo-request']!=='1'||!(req.headers['content-type']||'').startsWith('application/json'))throw safe('Use the dashboard.');
    const address=signed(req);
    let text='';for await(const chunk of req){text+=chunk;if(text.length>20000)throw safe('Request too large.');}
    const body=checked(()=>JSON.parse(text));
    if(!body||typeof body.action!=='string')throw safe('Choose an action.');
    if(['watch','plan','resume','push'].includes(body.action))await auth.checkFeature(req,'projectMonitoring');
    if(auth.verifiedSession(req).address!==address)throw safe('Wallet changed.');
    send(res,200,await change(address,body));
   }else send(res,405,{error:'GET or POST required.'});
  }catch(e){send(res,e.status||503,{error:e.publicMessage||(e.status===401?'Sign in again.':e.status===403?'Improved holder access required.':'Sentinel is unavailable. Try again.')});}
  return true;
 }
 return {load,view,publicView,tick,handle,change,forgetOwner:wallet=>change(wallet,{action:'clear'})};
}
