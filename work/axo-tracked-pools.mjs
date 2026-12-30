// Forward-lab orders and positions can outlive a chain's ranked sample.
// Refresh only their exact pools, through the existing shared provider limits.
// Never use the token's deepest alternative venue or turn a retry into a tick.
import {normalizeGecko} from './axo-chain-api.mjs';
import {GECKO_NETWORKS,geckoPublic} from './axo-public-json.mjs';
import {normalizePair} from './axo-project-model.mjs';
import {publicSources} from './axo-source-cache.mjs';
import Stream from './axo-stream-schema.cjs';
import Desk from './axo-trading-desk-model.cjs';

const providerOf=p=>['DEX Screener','DEXScreener','DEX Screener · exact launch pool'].includes(p.provider)?'dex':
 ['GeckoTerminal','CoinGecko Onchain / GeckoTerminal'].includes(p.provider)?'gecko':null;
const keyOf=p=>Desk.poolKey(p)+'|'+p.provider;
const age=120000;
export function createTrackedPoolReader({dex=publicSources,gecko=geckoPublic,now=Date.now}={}){
 const cache=new Map(),attempted=new Map(),pending=new Set(),offset=new Map();
 const limits={dex:2,gecko:1};
 let started=-Infinity;
 function groupsFor(tracked){
  const groups=new Map();
  for(const p of tracked){
   if(!p||!providerOf(p)||!Desk.CHAIN_IDS.includes(p.chain))continue;
   let identity;
   try{identity=Stream.exact(p,true);}catch{continue;}
   const source=providerOf(p),id=source+':'+p.chain;
   if(!groups.has(id))groups.set(id,{id,source,chain:p.chain,targets:new Map()});
   groups.get(id).targets.set(keyOf(p),{...identity,provider:p.provider});
  }
  return groups;
 }
 async function collect({id,source,chain,targets}){
  // The desk puts held positions and orders ahead of research-only targets.
  // Reserve the first slots for urgent checks; rotate the remaining slots.
  const all=[...new Set([...targets.values()].map(p=>p.pool))];
  const reserved=all.slice(0,12),rotating=all.slice(12);
  const start=(offset.get(id)||0)%Math.max(1,rotating.length);
  const tail=rotating.concat(rotating).slice(start,start+Math.min(18,rotating.length));
  const batch=[...reserved,...tail].sort();
  offset.set(id,start+tail.length);
  const pools=batch.join(',');
  const g=source==='gecko';
  const url=g?'https://api.geckoterminal.com/api/v2/networks/'+GECKO_NETWORKS[chain]+'/pools/multi/'+pools+'?include=base_token,quote_token':
   'https://api.dexscreener.com/latest/dex/pairs/'+chain+'/'+pools;
  pending.add(id);attempted.set(id,now());
  try{
   const r=g?await gecko.get(url,45000):await dex.get(url,{ttl:30000});
   if(!Desk.fresh(r?.at,now(),age)||r.delivery?.startsWith('stale'))return;
   const rows=g?normalizeGecko(r.data,chain,r.at,'paper follow-up'):
    (r.data.pairs||[]).filter(pair=>pair?.chainId===chain).map(pair=>normalizePair(pair,r.at));
   const matches=new Map();
   for(const p of rows){
    let ref;
    try{ref=Stream.exact(p,true);}catch{continue;}
    const key=Desk.poolKey(ref);
    // Duplicate rows from one response leave the price ambiguous.
    matches.set(key,matches.has(key)?null:p);
   }
   for(const [key,ref] of targets){
    if(!batch.includes(ref.pool))continue;
    const row=matches.get(Desk.poolKey(ref));
    if(row&&row.seenAt>(cache.get(key)?.seenAt||0))cache.set(key,{...row,provider:ref.provider});
   }
  }finally{pending.delete(id);}
 }
 async function refresh(tracked){
  const t=now();
  if(t-started<15000)return;
  started=t;
  const groups=groupsFor(tracked),active=new Set(tracked.filter(Boolean).map(keyOf));
  for(const [key,p] of cache)if(!active.has(key)||!Desk.fresh(p.seenAt,t,age))cache.delete(key);
  // Fair rotation between chains. At most four Gecko and eight DEX batch
  // reads per minute total, independent of lane count or number of viewers.
  const due=[...groups.values()].filter(g=>!pending.has(g.id)&&t-(attempted.get(g.id)??-Infinity)>=(g.source==='gecko'?45000:30000))
   .sort((a,b)=>(attempted.get(a.id)??-Infinity)-(attempted.get(b.id)??-Infinity));
  await Promise.allSettled(Object.entries(limits).flatMap(([source,limit])=>due.filter(g=>g.source===source).slice(0,limit).map(collect)));
 }
 function current(tracked){
  const keys=new Set(tracked.filter(Boolean).map(keyOf)),at=now();
  return [...cache].filter(([key,p])=>keys.has(key)&&Desk.fresh(p.seenAt,at,age)).map(([,p])=>p);
 }
 return {refresh,current};
}
