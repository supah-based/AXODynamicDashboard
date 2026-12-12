/* One-way publishing. Inputs are public market readings and thresholded public contribution counts only. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import D from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';

const hour=3600000,minute=60000;
const names={solana:'Solana',base:'Base',bsc:'BNB Chain',robinhood:'Robinhood',arc:'Arc'};
const actions={interest:'shared research interest',watch:'shared watch signals',like:'liked research',note:'shared sourced notes'};
const thresholds={price:20,liquidity:25,volume24:70,chainVolume:30,chainTvl:12,stablecoinSupply:8};
const labels={price:'Pool price',liquidity:'Pool liquidity',volume24:'Rolling 24h volume',chainVolume:'Rolling 24h DEX volume',chainTvl:'USD value locked',stablecoinSupply:'Stablecoin supply'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const symbol=p=>/^[a-z0-9_-]{1,14}$/i.test(p.symbol||'')?p.symbol:'Token';
const date=at=>new Date(at).toISOString().slice(0,16).replace('T',' ')+' UTC';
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
    r.execution?.status==='restriction'||!Assets.isSuggestedProject(p)||!(p.price>0&&p.volume24>=25000&&p.liquidity>=50000))continue;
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
  const title=scope?names[e.chain]:symbol(p)+' · '+names[e.chain];
  const pct=(delta>0?'+':'')+delta.toFixed(1)+'%';
  const source=/^[a-z0-9 ()_-]{1,36}$/i.test(e.source||'')?e.source:'AXO observations';
  const meta=scope?'USD snapshot change. This does not isolate net inflows.':
   'Liquidity $'+Math.round(p.liquidity).toLocaleString('en-US')+' · '+(r.risk?.status==='screened'&&r.risk.fresh?'Core screened':'Checks incomplete')+'\nToken '+p.address;
  result.push({key:topic+'|'+e.metric+'|'+Math.sign(delta),id:hash(topic+'|'+e.metric+'|'+e.toAt),at:e.toAt,
   urgency:e.metric==='liquidity'&&delta<0?5:scope?4:2,url:link(e.chain,p),
   text:'AXO · '+title+'\n'+labels[e.metric]+' '+pct+' in '+Math.max(1,Math.round((e.toAt-e.fromAt)/minute))+' min\n'+meta+
    '\n'+source+' · '+date(e.toAt)+'\nResearch alert · DYOR'});
 }
 const book=sample.signals;
 if(D.fresh(book?.lastScan,at,180000))for(const s of book.live||[]){
  const r=pools.get(s.key),p=r?.project;
  if(!p||D.poolKey(s)!==s.key||s.provider!==p.provider||s.observedAt!==p.seenAt||!D.fresh(s.issuedAt,at,10*minute)||
     !(s.expiresAt>at)||s.stage!=='review'||!Number.isFinite(s.conviction)||!(s.conviction>=75&&s.conviction<=100)||
     r.risk?.status!=='screened'||!r.risk.fresh)continue;
  result.push({key:s.key+'|setup',id:hash(s.key+'|setup|'+s.issuedAt),at:s.observedAt,urgency:3,url:link(p.chain,p),
   text:'AXO · New setup for review\n'+symbol(p)+' · '+names[p.chain]+' · Conviction '+s.conviction+'/100\n'+
    'Token '+p.address+'\nAXO Signals · '+date(s.observedAt)+'\nSetup strength only. Profit is uncertain.'});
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
 return {key:'community',id:hash('community|'+end),at:end,urgency:1,url:link(),
  text:'AXO · Community activity\nHour ending '+date(end)+'\n'+lines.join('\n')+
   '\nOpt-in public actions only. Accounts can appear in more than one category.'};
}

export function createTelegramReporter({env=process.env,store,file,now=Date.now,request=fetch}){
 const token=env.AXO_TELEGRAM_BOT_TOKEN||'',channel=String(env.AXO_TELEGRAM_CHAT_ID||'').trim();
 const enabled=env.AXO_TELEGRAM_ENABLED==='1',community=env.AXO_TELEGRAM_COMMUNITY==='1';
 const configured=/^\d{5,17}:[a-zA-Z0-9_-]{20,}$/.test(token)&&/^(@[a-zA-Z0-9_]{5,32}|-100\d{5,16})$/.test(channel);
 let state=enabled?(configured?'starting':'missing-config'):'disabled',verified=0,busy=false,retry=0,log=null;
 const destination=hash(channel.toLowerCase());
 const status=()=>({active:enabled&&configured&&state==='ready',state,community:community&&state==='ready',
  channel:state==='ready'&&channel.startsWith('@')?channel:null,lastSent:log?.lastSent||null});
 async function api(method,body={}){
  const res=await request('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',redirect:'error',
   headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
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
   // Reserve before delivery. A lost response must not duplicate a channel post.
   reserved={id:best.id,key:hash(best.key),time:at};
   log.records.push(reserved);await save();
   const sent=await api('sendMessage',{chat_id:log.chatId,text:best.text,link_preview_options:{is_disabled:true},
    disable_notification:best.urgency<4,reply_markup:{inline_keyboard:[[{text:'Open AXO Streams',url:best.url}]]}});
   if(sent?.chat?.id!==log.chatId||!sent.message_id)throw Error('Missing receipt');
   log.lastSent=at;await save();
  }catch(e){
   // Never log provider URLs, credentials, response bodies, or private input.
   state=e?.wait?'rate-limited':'unavailable';
   retry=at+(e?.wait||300)*1000;
   if(e?.wait&&reserved){log.records=log.records.filter(x=>x!==reserved);await save().catch(()=>{});}
  }finally{busy=false;}
 }
 function handle(req,res,u){
  if(u.pathname!=='/api/telegram/status'||req.method!=='GET')return false;
  res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify(status()));return true;
 }
 return {tick,status,handle,check};
}
