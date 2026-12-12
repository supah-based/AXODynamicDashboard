/* One-way publishing. Inputs are public market readings and thresholded public contribution counts only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import D from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';

import {changePost,setupPost,communityPost,pickArt,makePhoto} from './axo-telegram-post.mjs';

const hour=3600000,minute=60000;
const actions={interest:'shared research interest',watch:'shared watch signals',like:'liked research',note:'shared sourced notes'};
const thresholds={price:20,liquidity:25,volume24:70,chainVolume:30,chainTvl:12,stablecoinSupply:8};
const hash=s=>createHash('sha256').update(s).digest('hex');
const link=(chain,p)=>{
 const url=new URL('https://streams.axo.vision/');
 url.searchParams.set('view','compact-intel');
 url.searchParams.set('stream',p?'project':chain?'chain':'home');
 if(chain)url.searchParams.set('chain',chain);
 if(p){url.searchParams.set('address',p.address);url.searchParams.set('pool',p.pair);}
 return url.href;
};
function poolRows(sample,at){
 const map=new Map();
 for(const r of sample.rows||[]){
  const p=r.project;
  if(!p||!D.CHAIN_IDS.includes(p.chain)||!p.provider||p.observationStatus==='stale'||!D.fresh(p.seenAt,at,180000)||
    r.quality!=='current'||r.promoted||r.risk?.excluded||['warning','flagged','blocked','excluded'].includes(r.risk?.status)||
    r.execution?.status==='restriction'||!Assets.isSuggestedProject(p)||![p.price,p.volume24,p.liquidity].every(Number.isFinite)||
    !(p.price>0&&p.volume24>=25000&&p.liquidity>=50000))continue;
  try{Stream.exact(p,true);}catch{continue;}
  map.set(D.poolKey(p),r);
 }
 return map;
}
export function majorEvents(sample,events,at){
 const pools=poolRows(sample,at),result=[];
 for(const e of events||[]){
  if(!D.CHAIN_IDS.includes(e.chain)||!Object.hasOwn(thresholds,e.metric)||!D.fresh(e.toAt,at,10*minute)||
    !D.fresh(e.fromAt,e.toAt,24*hour)||e.fromAt===e.toAt||!Number.isFinite(e.from)||!Number.isFinite(e.to)||e.from<=0||e.to<0)continue;
  const delta=(e.to/e.from-1)*100;
  if(!Number.isFinite(delta)||Math.abs(delta)<thresholds[e.metric]-1e-8)continue;
  const scope=e.kind==='chain',r=scope?null:pools.get(D.poolKey(e)),p=r?.project;
  if(scope){
   if(!['chainVolume','chainTvl','stablecoinSupply'].includes(e.metric)||Math.min(e.from,e.to)<1000000||
      typeof e.source!=='string'||!e.source.trim())continue;
  }else if(e.kind!=='project'||!p||!['price','liquidity','volume24'].includes(e.metric)||
    p.provider!==e.source||p.seenAt<e.toAt||!Number.isFinite(p[e.metric])||Math.sign(p[e.metric]-e.from)!==Math.sign(delta)||
    Math.abs((p[e.metric]/e.from-1)*100)<thresholds[e.metric]*.8)continue;
  const topic=scope?e.chain:D.poolKey(p);
  result.push({...changePost(e,r,delta),chain:e.chain,key:topic+'|'+e.metric+'|'+Math.sign(delta),id:hash(topic+'|'+e.metric+'|'+e.toAt),at:e.toAt,
   urgency:e.metric==='liquidity'&&delta<0?5:scope?4:2,url:link(e.chain,p)});
 }
 const book=sample.signals;
 if(D.fresh(book?.lastScan,at,180000))for(const s of book.live||[]){
  const r=pools.get(s.key),p=r?.project;
  if(!p||D.poolKey(s)!==s.key||s.provider!==p.provider||s.observedAt!==p.seenAt||!D.fresh(s.issuedAt,at,10*minute)||
     !(s.expiresAt>at)||s.stage!=='review'||!Number.isFinite(s.conviction)||!(s.conviction>=75&&s.conviction<=100)||
     r.risk?.status!=='screened'||!r.risk.fresh)continue;
  result.push({key:s.key+'|setup',id:hash(s.key+'|setup|'+s.issuedAt),at:s.observedAt,urgency:3,expiresAt:s.expiresAt,url:link(p.chain,p),chain:p.chain,...setupPost(s,r)});
 }
 return result.sort((a,b)=>b.urgency-a.urgency||b.at-a.at);
}

// SQL returns category counts only. Ignore withdrawn contributions, balances, private follows
// and anything published before the account separately opted into Telegram reporting.
export async function communityDigest(store,end){
 const start=end-hour;
 const result=await store.query(`SELECT c.kind,COUNT(DISTINCT c.owner_key)::integer AS members
 FROM axo_community_contributions c JOIN axo_wallet_workspaces w ON w.wallet_key=c.owner_key
 WHERE c.withdrawn_at IS NULL AND c.kind IN ('watch','like','interest','note')
 AND c.updated_at>=to_timestamp($1/1000.0) AND c.updated_at<to_timestamp($2/1000.0)
 AND w.payload->'preferences'->>'communitySharing'='true'
 AND (w.payload->'preferences'->>'telegramSince')::bigint > 0
 AND c.updated_at>=to_timestamp((w.payload->'preferences'->>'telegramSince')::bigint/1000.0)
 GROUP BY c.kind HAVING COUNT(DISTINCT c.owner_key)>=5 ORDER BY c.kind`,[start,end]);
 const lines=result.rows.filter(x=>Object.hasOwn(actions,x.kind)&&Number.isSafeInteger(x.members)&&x.members>=5)
  .map(x=>x.members+' accounts '+actions[x.kind]);
 if(!lines.length)return null;
 return {key:'community',id:hash('community|'+end),at:end,urgency:1,url:link(),...communityPost(lines,end)};
}

export function createTelegramReporter({env=process.env,store,file,now=Date.now,request=fetch,prepare=async()=>{}}){
 const token=env.AXO_TELEGRAM_BOT_TOKEN||'',channel=String(env.AXO_TELEGRAM_CHAT_ID||'').trim();
 const enabled=env.AXO_TELEGRAM_ENABLED==='1',community=env.AXO_TELEGRAM_COMMUNITY==='1';
 const configured=/^\d{5,17}:[a-zA-Z0-9_-]{20,}$/.test(token)&&/^(@[a-zA-Z0-9_]{5,32}|-100\d{5,16})$/.test(channel);
 let state=enabled?(configured?'starting':'missing-config'):'disabled',verified=0,busy=false,retry=0,log=null;
 const destination=hash(channel.toLowerCase());
 const status=()=>({active:enabled&&configured&&state==='ready',state,community:community&&state==='ready',
  channel:state==='ready'&&channel.startsWith('@')?channel:null,lastSent:log?.lastSent||null});
 async function api(method,body={}){
  const res=await request('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',redirect:'error',
   ...(body instanceof FormData?{body}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)}),
   signal:AbortSignal.timeout(method==='sendPhoto'?20000:8000)});
  const data=await res.json();
  if(!res.ok||data.ok!==true){
   if(res.status===429||data.error_code===429)throw {wait:Math.max(1,Number(data.parameters?.retry_after)||60)};
   throw Error('Telegram rejected request');
  }
  return data.result;
 }
 async function load(){
  if(log)return;
  let saved;
  try{saved=JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw Error('History unavailable');}
  if(saved&&(!Array.isArray(saved.records)||saved.version!==1))throw Error('Invalid history');
  log=saved?.destination===destination?saved:{version:1,destination,records:[]};
 }
 async function save(){
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file+'.tmp',JSON.stringify(log),{mode:0o600});
  await fs.rename(file+'.tmp',file);
 }
 async function verify(at,onlyCheck=false){
  const me=await api('getMe'),chat=await api('getChat',{chat_id:channel});
  if(!me?.is_bot||!me.id||!Number.isSafeInteger(chat.id)||chat.id>=0||!['channel','supergroup'].includes(chat.type)||
   (channel.startsWith('@')?'@'+String(chat.username).toLowerCase()!==channel.toLowerCase():String(chat.id)!==channel)||
   log?.chatId&&log.chatId!==chat.id)throw Error('Destination mismatch');
  const role=await api('getChatMember',{chat_id:chat.id,user_id:me.id});
  if(role.user?.id!==me.id||role.status!=='administrator'||chat.type==='channel'&&role.can_post_messages!==true)throw Error('Not a channel publisher');
  if(onlyCheck)return;
  log.chatId=chat.id;await save();verified=at;state='ready';
 }
 async function check(){
  if(!configured)return {ok:false,state:'missing-config'};
  try{
   if(file)await load();
   await verify(now(),true);
   return {ok:true,state:'verified',enabled,community};
  }catch(e){return {ok:false,state:e?.wait?'rate-limited':'verification-failed'};}
 }
 async function tick(sample,events){
  const at=now();
  if(!enabled||!configured||busy||at<retry)return;
  busy=true;
  let reserved=null;
  try{
   await load();
   if(!verified||at-verified>=15*minute||state!=='ready')await verify(at);
   log.records=log.records.filter(x=>x.time>at-24*hour);
   if(log.records.some(x=>x.time>at-10*minute)||log.records.filter(x=>x.time>at-hour).length>=4||log.records.length>=24)return;
   const candidates=majorEvents(sample,events,at),end=Math.floor(at/hour)*hour;
   if(community&&store&&at-end<30*minute&&!log.records.some(r=>r.id===hash('community|'+end))){
    const digest=await communityDigest(store,end).catch(()=>null);
    if(digest)candidates.push(digest);
   }
   const best=candidates.find(c=>!log.records.some(r=>r.id===c.id||r.key===hash(c.key)&&r.time>at-(c.key==='community'?30*minute:2*hour)));
   if(!best)return;
   const asset=pickArt(best.theme,log.recentArt||[]);
   const report=best.chain?{id:best.id,chain:best.chain,project:best.project,at:best.at,
    title:best.title,why:best.why,values:best.values}:null;
   if(report){
    best.url+='&report='+best.id;
    // Warm the same read-only caches as the public project page. Slow providers
    // may finish in the background without holding up a time-sensitive alert.
    let timeout;
    try{
     await Promise.race([Promise.resolve().then(()=>prepare(report)).catch(()=>{}),
      new Promise(resolve=>{timeout=setTimeout(resolve,4500);timeout.unref?.();})]);
    }finally{clearTimeout(timeout);}
   }
   if((best.expiresAt&&best.expiresAt<=now())||(report&&now()-best.at>10*minute))return;
   const photo=await makePhoto(best,asset,log.chatId);
   // Reserve before delivery. A lost response must not duplicate a channel post.
   reserved={id:best.id,key:hash(best.key),time:at};
   log.records.push(reserved);await save();
   const sent=await api('sendPhoto',photo);
   if(sent?.chat?.id!==log.chatId||!sent.message_id)throw Error('Missing receipt');
   if(report)reserved.report=report;
   log.recentArt=[...(log.recentArt||[]),asset].slice(-24);
   log.lastSent=at;await save();
  }catch(e){
   // Never log provider URLs, credentials, response bodies, or private input.
   state=e?.wait?'rate-limited':'unavailable';
   retry=at+(e?.wait||300)*1000;
   if(e?.wait&&reserved){log.records=log.records.filter(x=>x!==reserved);await save().catch(()=>{});}
  }finally{busy=false;}
 }
 function handle(req,res,u){
  if(u.pathname==='/api/telegram/report'&&req.method==='GET'){
   const id=u.searchParams.get('id');
   const row=/^[a-f0-9]{64}$/.test(id||'')?log?.records.find(r=>r.id===id&&r.time>now()-24*hour&&r.time<=now()):null;
   res.writeHead(row?.report?200:404,{'content-type':'application/json','cache-control':'no-store'});
   res.end(JSON.stringify(row?.report||{error:'Report expired or unavailable'}));return true;
  }
  if(u.pathname!=='/api/telegram/status'||req.method!=='GET')return false;
  res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify(status()));return true;
 }
 async function restore(){
  if(enabled&&configured)await load().catch(()=>{state='unavailable';});
 }
 return {tick,status,handle,check,restore};
}
