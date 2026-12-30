// An omitted boosts.active field is not a zero. Accept a complete, dated
// token-order response for the last 24h instead. This is DEX Screener
// coverage only, not a finding about campaigns on other platforms.
import {publicSources} from './axo-source-cache.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';

const ttl=240000;
function classify(p,r,at){
 const {orders,boosts}=r?.data||{};
 if(!Desk.fresh(r?.at,at,ttl)||r.delivery?.startsWith('stale')||!Array.isArray(orders)||!Array.isArray(boosts))return null;
 const matches=x=>x?.chainId===p.chain&&typeof x.tokenAddress==='string'&&
  Desk.tokenKey({chain:p.chain,address:x.tokenAddress})===Desk.tokenKey(p)&&Number.isSafeInteger(x.paymentTimestamp)&&
  x.paymentTimestamp>0&&x.paymentTimestamp<=r.at;
 if(!boosts.every(x=>matches(x)&&Number.isFinite(x.amount)&&x.amount>0)||
    !orders.every(x=>matches(x)&&typeof x.type==='string'&&typeof x.status==='string'))return null;
 const paid=[...boosts,...orders.filter(x=>x.type!=='tokenProfile'&&!['cancelled','rejected'].includes(x.status))];
 return {status:paid.some(x=>r.at-x.paymentTimestamp<=86400000)?'promoted':'clear',at:r.at,source:'DEX Screener orders'};
}
export function createPromotionReader({source=publicSources,now=Date.now,enabled=process.env.AXO_TRADER_LAB_ENABLED!=='0'}={}){
 const cache=new Map(),tried=new Map();
 let last=-Infinity,busy=false;
 const local=p=>{
  const found=cache.get(Desk.tokenKey(p));
  return found&&Desk.fresh(found.at,now(),ttl)?found:null;
 };
 async function refresh(priority,rows){
  const t=now();
  if(!enabled||busy||t-last<55000)return;
  last=t;busy=true;
  try{
   for(const [key,at] of tried)if(t-at>300000){tried.delete(key);cache.delete(key);}
   const candidates=rows.filter(r=>r.quality==='current'&&!r.promoted&&!r.risk.excluded&&
    r.project.liquidity>=50000&&r.project.volume5>=2000&&r.project.volume1>=5000&&r.activity.trades5>=20)
    .map(r=>r.project);
   const targets=new Map();
   for(const p of [...priority,...candidates]){
    if(!Desk.CHAIN_IDS.includes(p?.chain))continue;
    let token;
    try{token=Stream.exact(p);}catch{continue;}
    const key=Desk.tokenKey(token);
    if(!targets.has(key)&&!local(token)&&t-(tried.get(key)??-Infinity)>=55000)targets.set(key,token);
   }
   await Promise.allSettled([...targets].slice(0,5).map(async([key,p])=>{
    tried.set(key,t);
    const raw=await source.get('https://api.dexscreener.com/orders/v1/'+p.chain+'/'+p.address,{ttl});
    const result=classify(p,raw,now());
    if(result)cache.set(key,result);
   }));
  }finally{busy=false;}
 }
 return {local,refresh};
}
