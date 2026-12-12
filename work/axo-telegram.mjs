/* One-way publishing from public market and on-chain data only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import D from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {opportunityPost,communityPost,pickArt,makePhoto} from './axo-telegram-post.mjs';
import {policy,shortlist,qualify,quietUntil,repeated,markReports,performance,dailyPlan,sampleCrossings,calibration,weakHistory} from './axo-telegram-policy.mjs';

const hour=3600000,minute=60000;
const actions={interest:'shared research interest',watch:'shared watch signals',like:'liked research',note:'shared sourced notes'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const link=(chain,p)=>{
 const url=new URL('https://streams.axo.vision/');
 url.searchParams.set('view','compact-intel');
 url.searchParams.set('stream',p?'project':chain?'chain':'home');
 if(chain)url.searchParams.set('chain',chain);
 if(p){url.searchParams.set('address',p.address);url.searchParams.set('pool',p.pair);}
 return url.href;
};
function reports(leads,at,readSetup){
 const results=[];
 for(const lead of leads){
  if(lead.researchOnly)continue;
  const p=lead.row.project;
  const setup=readSetup(p);
  // The desk evaluates its cached research on read, sometimes just after the scan.
  const qualified=qualify(lead,setup,typeof at==='function'?at():at);
  if(!qualified)continue;
  const {kind,triggerAt,priority,factor,expiresAt,score}=qualified;
  const id=hash(D.poolKey(p)+'|'+kind+'|'+triggerAt);
  results.push({...opportunityPost(qualified),id,at:p.seenAt,chain:p.chain,key:D.tokenKey(p),
   url:link(p.chain,p)+'&report='+id,priority,urgency:3,expiresAt,
   entry:{provider:p.provider,price:p.price,kind,score,factor}});
 }
 return results.sort((a,b)=>b.priority-a.priority||b.at-a.at);
}
export function majorEvents(sample,buys,at,readSetup=()=>null){
 return reports(shortlist(sample,buys,at),at,readSetup).filter(c=>c.priority>=policy.minConviction);
}

// Kept for opt-in aggregate previews. The selective channel never sends a digest.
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

export function createTelegramReporter({env=process.env,file,now=Date.now,request=fetch,prepare=async()=>{},
 readSetup=()=>null,research=null,recheck=null,followPools=null}){
 const token=env.AXO_TELEGRAM_BOT_TOKEN||'',channel=String(env.AXO_TELEGRAM_CHAT_ID||'').trim();
 const enabled=env.AXO_TELEGRAM_ENABLED==='1';
 const configured=/^\d{5,17}:[a-zA-Z0-9_-]{20,}$/.test(token)&&/^(@[a-zA-Z0-9_]{5,32}|-100\d{5,16})$/.test(channel);
 let state=enabled?(configured?'starting':'missing-config'):'disabled',verified=0,busy=false,retry=0,log=null;
 let lastScan=null,decision=null,lastResearch=0;
 const researched=new Map();
 const destination=hash(channel.toLowerCase());
 const status=()=>{
  const at=now(),history=log?.records||[],until=quietUntil(history,at);
  return {active:enabled&&configured&&state==='ready',state,community:false,policy,lastScan,decision,
   channel:state==='ready'&&channel.startsWith('@')?channel:null,lastSent:log?.lastSent||null,
   quietUntil:until>at?until:null,...dailyPlan(history,at),paper30d:performance(history,at),
   sampled30d:calibration(log?.trials||[],at)};
 };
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
  log.trials??=[];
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
   return {ok:true,state:'verified',enabled,community:false,policy};
  }catch(e){return {ok:false,state:e?.wait?'rate-limited':'verification-failed'};}
 }
 async function tick(sample,buys=[]){
  const at=now();
  if(!enabled||!configured||busy||at<retry)return;
  busy=true;
  let reserved=null;
  try{
   await load();
   lastScan=at;
   const before=log.records.length+log.trials.length;
   log.records=log.records.filter(x=>x.time>at-30*24*hour);
   log.trials=log.trials.filter(x=>x.time>at-30*24*hour);
   const history=[...log.records,...log.trials];
   const due=history.filter(r=>r.entry&&[1,6].some(h=>!r.results[h]&&at>=r.time+h*hour&&at<=r.time+h*hour+10*minute));
   const marks=followPools&&due.length?{rows:followPools(due.map(r=>r.report.project))}:sample;
   if(markReports(history,marks,at)||before!==history.length)await save();
   if(!verified||at-verified>=15*minute||state!=='ready')await verify(at);
   const quiet=quietUntil(log.records,at)>at;
   const {threshold}=dailyPlan(log.records,at);
   const performanceByKind=calibration(log.trials,at).byKind;
   const available=p=>!repeated(log.records,p,at)&&
    !log.records.some(r=>r.time>at-policy.tokenGapHours*hour&&r.key===hash(D.tokenKey(p)));
   const canSend=c=>available(c.project)&&c.priority>=threshold&&!weakHistory(performanceByKind[c.entry.kind]);
   const prepareEarly=!!(!quiet&&research&&recheck&&at-lastResearch>=minute);
   // Keep observing cached scores after a post. If 80 becomes 90 later, the
   // higher cutoff needs its own price, without a second post or research job.
   const leads=shortlist(sample,buys,at,{prepareEarly});
   if(!leads.length){decision=quiet?'cooldown':'no-candidate';return;}
   let candidates=reports(leads,now,readSetup);
   const pending=leads.filter(l=>available(l.row.project));
   // One bounded job in the shared queue, behind user work. Re-read all
   // evidence after research so short-lived routes can qualify in this scan.
   for(const [key,job] of researched)if(at-job.at>=5*minute)researched.delete(key);
   const lastCheck=l=>researched.get(D.poolKey(l.row.project));
   const target=prepareEarly&&!candidates.some(canSend)&&(
    pending.find(l=>!l.researchOnly&&(!lastCheck(l)||lastCheck(l).early))||
    pending.find(l=>!lastCheck(l))||
    pending.filter(l=>!l.researchOnly&&at-lastCheck(l).at>=2*minute)
     .sort((a,b)=>lastCheck(a).at-lastCheck(b).at)[0]);
   if(target){
    lastResearch=at;
    researched.set(D.poolKey(target.row.project),{at,early:!!target.researchOnly});
    await research(Stream.exact(target.row.project,true));
    const updated=recheck();
    candidates=reports(shortlist(updated.sample,updated.buys,now()),now,readSetup);
   }
   let sampled=false;
   for(const c of candidates){
    if(sampleCrossings(log.trials,hash(c.key),c,now()))sampled=true;
   }
   if(sampled){log.trials=log.trials.slice(-3000);await save();}
   if(quiet){decision='cooldown';return;}
   if(candidates.length&&!candidates.some(c=>available(c.project))){decision='repeat';return;}
   let best=candidates.find(canSend);
   if(!best){decision=!candidates.length?'checks-incomplete':candidates.some(c=>available(c.project)&&c.priority>=threshold)?'weak-history':'below-threshold';return;}
   const snapshot=c=>({id:c.id,chain:c.chain,project:c.project,at:c.at,title:c.title,why:c.why,values:c.values});
   let timeout;
   try{
    await Promise.race([Promise.resolve().then(()=>prepare(snapshot(best))).catch(()=>{}),
     new Promise(resolve=>{timeout=setTimeout(resolve,4500);timeout.unref?.();})]);
   }finally{clearTimeout(timeout);}
   // Warmup may uncover a restriction, an expired quote, a newer market
   // reading or a sale. Do not send a stale item or substitute another token.
   const updated=recheck?recheck():{sample,buys};
   const latest=shortlist(updated.sample,updated.buys,now());
   best=reports(latest,now,readSetup).find(c=>c.id===best.id&&c.entry.provider===best.entry.provider&&canSend(c));
   if(!best){decision='withdrawn';return;}
   const asset=pickArt(best.theme,log.recentArt||[]);
   const photo=await makePhoto(best,asset,log.chatId);
   if(best.expiresAt<=now()){decision='expired';return;}
   // Reserve before delivery. A lost response must not duplicate a channel post.
   reserved={id:best.id,key:hash(best.key),time:now()};
   log.records.push(reserved);await save();
   if(best.expiresAt<=now()){
    log.records.pop();await save();decision='expired';return;
   }
   const sent=await api('sendPhoto',photo);
   if(sent?.chat?.id!==log.chatId||!sent.message_id)throw Error('Missing receipt');
   reserved.time=Math.max(reserved.time,now());
   reserved.report=snapshot(best);
   reserved.entry=best.entry;
   reserved.results={};
   log.recentArt=[...(log.recentArt||[]),asset].slice(-24);
   log.lastSent=reserved.time;decision='sent';await save();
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
