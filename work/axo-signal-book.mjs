import fs from 'node:fs/promises';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import Market from './axo-market-intel.cjs';
import Stream from './axo-stream-schema.cjs';
import {STRATEGY_DEFAULTS} from './axo-trade-strategy.mjs';

const HOUR=3600000,DAY=24*HOUR,GRACE=10*60000;
const HORIZONS=[1,6],MAX_CALLS=3000,VERSION='pool-watch-v1';
const COST_BPS=STRATEGY_DEFAULTS.feeBps+STRATEGY_DEFAULTS.slippageBps;
const ROUND_TRIP=(10000+COST_BPS)/(10000-COST_BPS);
const paperReturn=(entry,mark)=>(mark/(entry*ROUND_TRIP)-1)*100;
const MATCH_MINIMUM={resolved:30,assets:8,days:7,coverage:.8};
const fresh=Desk.fresh;
const positive=value=>Number.isFinite(value)&&value>0;
const identity=p=>({chain:p.chain,address:p.address,pool:p.pair||p.pool});
const sameSource=(call,p)=>call.provider===p.provider&&Desk.poolKey(call)===Desk.poolKey(p);
const bucket=score=>score>=75?'75–100':score>=50?'50–74':'0–49';
const patternNames={momentum:'Momentum',reclaim:'Dip recovery',strength:'Steady climb',early:'Opening activity'};
const cohortKey=call=>[call.chain,call.pattern,bucket(call.conviction)].join('/');
const median=sorted=>sorted.length?(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2:null;

function currentBitcoin(bitcoin,at){
 return positive(bitcoin?.price)&&fresh(bitcoin.at,at)?{price:bitcoin.price,at:bitcoin.at,source:bitcoin.source}:null;
}

// A market pattern starts research. Only a separate, current strategy and route check can clear review.
function patternFor(row,at){
 const p=row.project,a=row.activity,tx=p.transactions?.m5;
 if(row.promoted||row.risk?.excluded||row.risk?.status==='warning'||row.execution?.status==='restriction'||
    row.quality!=='current'||p.observationStatus==='stale'||!fresh(p.seenAt,at)||!p.provider||!positive(p.price)||
    !(p.liquidity>=25000&&p.volume1>=5000&&a.trades5>=8&&tx?.buys>=1&&tx.sells>=1)||
    !(p.change1>0&&p.changes?.m5>0)||a.liquidityChange<=-25)return null;
 const age=p.seenAt-p.createdAt;
 if(age>=300000&&age<HOUR&&p.liquidity>=50000&&p.volume5>=2000&&a.trades5>=20&&tx.sells>=5&&tx.buys/a.trades5>=.55)return 'early';
 if(Desk.qualifies(row,'rebound',at)&&a.pace>=1)return 'reclaim';
 if(Desk.qualifies(row,'momentum',at))return 'momentum';
 if(p.change1>=1&&p.volume1>=10000&&a.pace>=.8&&tx.buys/a.trades5>=.55)return 'strength';
 return null;
}

function score(row,pattern,rpc,setup,at){
 const p=row.project,a=row.activity;
 const onchain=fresh(rpc?.observedAt,at)&&rpc.status==='available'&&positive(rpc.height)&&
  rpc.kind===(p.chain==='solana'?'mint':'contract');
 if(rpc?.status==='unconfirmed'&&fresh(rpc.observedAt,at)||onchain&&rpc.freezeAuthority==='active')return null;
 const checked=row.risk?.status==='screened'&&row.risk.fresh&&fresh(row.risk.observedAt,at);
 const exact=setup?.identity&&Desk.poolKey(setup.identity)===Desk.poolKey(p)&&fresh(setup.at,at);
 if(exact&&(setup.riskExcluded||setup.riskStatus==='warning'))return null;
 const t=setup?.technical;
 const technical=exact&&t?.status==='available'&&Desk.poolKey(t)===Desk.poolKey(p)&&
  fresh(t.at,at,2*HOUR)&&fresh(t.receivedAt,at)&&[t.rsi14,t.atrPct].every(Number.isFinite)?t:null;
 const aligned=technical&&setup.entry?.status==='aligned';
 const execution=exact?setup.execution:null;
 const simulated=execution?.status==='simulated-route-observed'&&fresh(execution.at,at);
 const quoted=execution?.status==='quoted-route-observed'&&fresh(execution.at,at,30000)&&execution.expiresAt>at;
 const route=simulated||quoted;
 const buyShare=p.transactions.m5.buys/a.trades5;
 const depth=p.liquidity>=250000?15:p.liquidity>=100000?12:p.liquidity>=50000?8:4;
 const factors={
  trend:10+(aligned?5:0),pace:a.pace>=3?15:a.pace>=1.5?11:a.pace>0?5:0,
  participation:(a.trades5>=20?5:2)+(buyShare>=.55?5:0),depth,
  confirmation:(a.sustained?6:0)+(Number.isFinite(a.liquidityChange)&&a.liquidityChange>=0?4:0),
  screening:checked?15:0,onchain:onchain?10:0,exit:route?10:0
 };
 const blockers=[];
 if(!checked)blockers.push('Complete core contract checks');
 if(!onchain)blockers.push('Confirm the token on-chain');
 if(onchain&&rpc.mintAuthority==='active')blockers.push('Review active mint authority');
 if(p.change24>=300)blockers.push('Review the extended daily move');
 if(p.volume1>10*p.liquidity)blockers.push('Check unusual turnover for artificial activity');
 if(row.holders?.concentration?.share>=.5&&fresh(row.holders.at,at))blockers.push('Review concentrated holdings');
 if(!route)blockers.push('Verify entry and exit costs');
 if(!aligned)blockers.push(technical?'Wait for trend alignment':'Check closed hourly candles');
 if(!a.sustained)blockers.push('Confirm pace over three readings');
 if(!exact||!setup.eligible)blockers.push('Recheck the paper strategy');
 const stage=blockers.length?'watch':'review';
 const ceiling=!checked?59:stage==='watch'?74:100;
 const conviction=Math.min(ceiling,Object.values(factors).reduce((sum,n)=>sum+n,0));
 const expiry=[p.seenAt+Desk.MARKET_MAX_AGE];
 if(checked)expiry.push(row.risk.observedAt+300000);
 if(onchain)expiry.push(rpc.observedAt+300000);
 if(route)expiry.push(quoted?Math.min(execution.expiresAt,execution.at+30000):execution.at+300000);
 if(technical)expiry.push(technical.at+2*HOUR,technical.receivedAt+300000);
 if(expiry.some(x=>!Number.isFinite(x)||x<=at))return null;
 return {
  ...identity(p),pattern,stage,conviction,ceiling,factors,blockers,buyShare,
  expiresAt:Math.min(...expiry),observedAt:p.seenAt,provider:p.provider,
  rpc:onchain?{provider:rpc.provider,kind:rpc.kind,height:rpc.height,at:rpc.observedAt,
   mintAuthority:rpc.mintAuthority,freezeAuthority:rpc.freezeAuthority}:null,
  technical:technical?{trend:technical.trend,rsi:technical.rsi14,atrPct:technical.atrPct,at:technical.at}:null,
  route:route?{kind:simulated?'simulation':'token quote',at:execution.at,source:execution.source}:null
 };
}

function evaluate(calls,hours,at){
 const resolved=[],excess=[],tokens=new Set();
 let missing=0,pending=0,first=Infinity,last=-Infinity;
 for(const call of calls){
  const result=call.results[hours];
  if(!result||result.at>at){pending++;continue;}
  if(result.missing){missing++;continue;}
  resolved.push(result.net);
  if(Number.isFinite(result.btcExcess))excess.push(result.btcExcess);
  tokens.add(Desk.tokenKey(call));
  first=Math.min(first,call.issuedAt);last=Math.max(last,call.issuedAt);
 }
 const n=resolved.length,days=n?Math.floor((last-first)/DAY):0;
 const wins=resolved.filter(v=>v>0).length,losses=resolved.filter(v=>v<0).length;
 const mature=n>=MATCH_MINIMUM.resolved&&tokens.size>=MATCH_MINIMUM.assets&&days>=MATCH_MINIMUM.days;
 const coverage=n+missing?n/(n+missing):null;
 const ready=mature&&coverage>=MATCH_MINIMUM.coverage;
 const middle=median(resolved.sort((a,b)=>a-b));
 // Wilson interval describes observed outcomes, conditional on the available exits.
 let rate=null,interval=null;
 if(ready){
  const p=wins/n,z=1.96,d=1+z*z/n,center=(p+z*z/(2*n))/d;
  const radius=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d;
  rate=p;interval=[Math.max(0,center-radius),Math.min(1,center+radius)];
 }
 const penalty=mature&&!ready?8:ready&&middle<0&&rate<.5?12:0;
 return {resolved:n,wins,losses,flat:n-wins-losses,missing,pending,assets:tokens.size,days,coverage,
  rate,interval,median:middle,btcExcess:median(excess.sort((a,b)=>a-b)),benchmarked:excess.length,penalty};
}

function settle(call,market,bitcoin,now){
 let changed=false;
 if(market&&market.seenAt>call.lastAt&&market.seenAt<=call.issuedAt+6*HOUR+GRACE){
  call.lastAt=market.seenAt;
  if(!call.brokenAt&&(market.price<call.floor||market.liquidity<call.liquidity*.75))call.brokenAt=market.seenAt;
  changed=true;
 }
 for(const hours of HORIZONS){
  const due=call.issuedAt+hours*HOUR;
  if(call.results[hours]||now<due)continue;
  if(market&&positive(market.liquidity)&&market.seenAt>=due&&market.seenAt<=due+GRACE){
   const ratio=market.price/call.price,net=paperReturn(call.price,market.price);
   if(!Number.isFinite(net)){
    if(now>due+GRACE){call.results[hours]={at:now,missing:true};changed=true;}
    continue;
   }
   const benchmark=call.btc&&bitcoin&&bitcoin.source===call.btc.source&&bitcoin.at>=due&&bitcoin.at<=due+GRACE;
   call.results[hours]={at:now,observedAt:market.seenAt,price:market.price,net,
    btcExcess:benchmark?(ratio-bitcoin.price/call.btc.price)*100:null};
  }else if(now>due+GRACE)call.results[hours]={at:now,missing:true};
  else continue;
  changed=true;
 }
 return changed;
}

function validCall(c,at){
 try{
  Stream.exact(identity(c),true);
  if(!Desk.CHAIN_IDS.includes(c.chain)||!Object.hasOwn(patternNames,c.pattern)||!fresh(c.issuedAt,at,30*DAY)||
   !positive(c.price)||!positive(c.floor)||!positive(c.liquidity)||!Number.isInteger(c.conviction)||
   c.conviction<0||c.conviction>100||typeof c.provider!=='string'||typeof c.symbol!=='string'||
   !fresh(c.observedAt,c.issuedAt)||!fresh(c.lastAt,at,31*DAY)||!c.results||typeof c.results!=='object')return false;
  return HORIZONS.every(h=>{
   const r=c.results[h],due=c.issuedAt+h*HOUR;
   return !r||r.at>=due&&r.at<=at&&(r.missing===true||Number.isFinite(r.net)&&positive(r.price)&&
    r.observedAt>=due&&r.observedAt<=due+GRACE&&r.observedAt<=r.at);
  });
 }catch{return false;}
}

export function createSignalBook({file=null,now=Date.now,getContract,getSetup=()=>null,enqueue}={}){
 let calls=[],storage=file?'starting':'memory',running=false,lastScan=null,nextChain=0,ready=false;
 const checks=new Map(),history=new Map();
 let lastResearch=-Infinity,researching=false;
 async function load(){
  if(ready)return;
  if(file)try{
   const content=JSON.parse(await fs.readFile(file,'utf8'));
   if(content.version!==VERSION||content.costBps!==COST_BPS||!Array.isArray(content.calls))throw Error('Incompatible signal history');
   calls=content.calls.slice(-MAX_CALLS).filter(call=>validCall(call,now()));
   storage='local';
  }catch(error){storage=error.code==='ENOENT'?'local':'unavailable';}
  ready=true;
 }
 async function save(){
  if(!file||storage==='unavailable')return;
  try{
   await fs.mkdir(path.dirname(file),{recursive:true});
   await fs.writeFile(file+'.tmp',JSON.stringify({version:VERSION,costBps:COST_BPS,calls}),{mode:0o600});
   await fs.rename(file+'.tmp',file);
   storage='local';
  }catch{storage='write_error';}
 }
 function assessments(sample,at){
  const current=[];
  for(const row of sample.rows){
   const pattern=patternFor(row,at);
   if(!pattern)continue;
   const p=row.project,rpc=checks.get(Desk.tokenKey(p))?.evidence;
   const setup=getSetup(p);
   // The cached strategy evaluates on read. Its timestamp may follow the start of the scan.
   const analysis=score(row,pattern,rpc,setup,now());
   if(analysis)current.push({row,analysis});
  }
  return current;
 }
 async function confirm(p){
  const key=Desk.tokenKey(p),at=now(),old=checks.get(key);
  if(old&&fresh(old.at,at,old.evidence?.status==='available'?240000:60000))return;
  try{
   const evidence=await getContract?.(identity(p));
   const matches=(!evidence?.chain||evidence.chain===p.chain)&&(!evidence?.address||Desk.tokenKey({...p,address:evidence.address})===key);
   checks.set(key,{at,evidence:matches?evidence:null});
  }catch{checks.set(key,{at,evidence:null});}
 }
 async function research(leads,at){
  if(researching||at-lastResearch<60000||!leads.length||!getContract&&!enqueue)return;
  for(let i=0;i<Desk.CHAIN_IDS.length;i++){
   const chain=Desk.CHAIN_IDS[nextChain];
   nextChain=(nextChain+1)%Desk.CHAIN_IDS.length;
   const target=leads.filter(({row:{project:p}})=>p.chain===chain&&at-(checks.get(Desk.tokenKey(p))?.at??-Infinity)>=240000)
    .sort((a,b)=>b.analysis.conviction-a.analysis.conviction||b.row.project.volume5-a.row.project.volume5)[0];
   if(!target)continue;
   const p=target.row.project,key=Desk.tokenKey(p);
   lastResearch=at;researching=true;
   try{
    enqueue?.(identity(p));
    await confirm(p);
   }catch{checks.set(key,{at,evidence:null});}
   finally{researching=false;}
   break;
  }
 }
 function observePrices(rows,at){
  for(const row of rows){
   const p=row.project;
   if(row.quality!=='current'||!p.provider||!positive(p.price)||!fresh(p.seenAt,at))continue;
   const key=Desk.poolKey(p),old=history.get(key);
   const points=old?.provider===p.provider?old.points:[];
   if(points.length&&p.seenAt-points.at(-1)[0]<60000)continue;
   points.push([p.seenAt,p.price]);
   const activity=old?.provider===p.provider?old.activity:[];
   activity.push({at:p.seenAt,volume:p.volume5,trades:row.activity?.trades5,liquidity:p.liquidity});
   history.set(key,{provider:p.provider,points:points.filter(([t])=>p.seenAt-t<=HOUR).slice(-61),
    activity:activity.filter(a=>p.seenAt-a.at<=900000)});
  }
  for(const [key,entry] of history)if(!fresh(entry.points.at(-1)[0],at,HOUR))history.delete(key);
  while(history.size>600)history.delete(history.keys().next().value);
 }
 async function observe(sample,pools){
  if(running)return;
  running=true;
  try{
   await load();
   const at=now(),btc=currentBitcoin(sample.bitcoin,at),priorCount=calls.length;
   calls=calls.filter(c=>fresh(c.issuedAt,at,30*DAY));
   let changed=priorCount!==calls.length;
   const marks=new Map();
   for(const p of pools){
    if(!p?.chain||!p.address||!(p.pair||p.pool)||!p.provider||!positive(p.price)||!(p.liquidity===0||positive(p.liquidity))||
     Market.quality(p,at).status!=='current')continue;
    const k=Desk.poolKey(p)+'|'+p.provider;
    if(!marks.has(k)||marks.get(k).seenAt<p.seenAt)marks.set(k,p);
   }
   for(const c of calls){
    if(c.results[6])continue;
    const p=marks.get(Desk.poolKey(c)+'|'+c.provider);
    if(settle(c,p,btc,at))changed=true;
   }
   for(const [key,check] of checks)if(at-check.at>600000)checks.delete(key);
   observePrices(sample.rows,at);
   const leads=assessments(sample,at);
   const recent=new Set(calls.filter(c=>at-c.issuedAt<=6*HOUR+GRACE).map(Desk.tokenKey));
   for(const {row,analysis} of leads){
    const p=row.project,key=Desk.tokenKey(p);
    if(recent.has(key))continue;
    const floor=p.price/(1+(analysis.pattern==='early'?p.changes.m5:p.change1)/100);
    if(!positive(floor))continue;
    calls.push({...identity(p),symbol:p.symbol||p.name,provider:p.provider,issuedAt:at,observedAt:p.seenAt,lastAt:p.seenAt,
     price:p.price,liquidity:p.liquidity,floor,btc,pattern:analysis.pattern,conviction:analysis.conviction,
     stage:analysis.stage,pace:row.activity.pace,change1:p.change1,results:{}});
    changed=true;recent.add(key);
   }
   calls=calls.slice(-MAX_CALLS);
   lastScan=at;
   if(changed||storage==='write_error')await save();
   await research(leads,at);
  }finally{running=false;}
 }
 function view(sample){
  const at=now(),live=[],groups=new Map(),active=new Map(),current=calls.filter(c=>fresh(c.issuedAt,at,30*DAY));
  for(const c of current){
   const key=cohortKey(c);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(c);
   if(!c.brokenAt&&at-c.issuedAt<6*HOUR)active.set(Desk.poolKey(c),c);
  }
  const summaries=group=>Object.fromEntries(HORIZONS.map(h=>[h,evaluate(group,h,at)]));
  const outcomes=new Map([...groups].map(([key,rows])=>[key,summaries(rows)]));
  for(const {row,analysis} of assessments(sample,at)){
   const p=row.project,key=Desk.poolKey(p),c=active.get(key);
   if(!c||!sameSource(c,p)||p.seenAt<c.lastAt||p.price<c.floor||p.liquidity<c.liquidity*.75||c.pattern!==analysis.pattern)continue;
   // Compare today's evidence to records that already had this strength at issue.
   // Changes in evidence must never rewrite the earlier conviction or its results.
   const stats=outcomes.get(cohortKey(analysis))||summaries([]);
   const series=history.get(key);
   const points=series?.provider===p.provider?series.points.filter(([t])=>t<=p.seenAt&&p.seenAt-t<=HOUR):[];
   live.push({...analysis,key,issuedAt:c.issuedAt,reference:c.price,floor:c.floor,liquidityFloor:c.liquidity*.75,
    breakEven:c.price*ROUND_TRIP,netNow:paperReturn(c.price,p.price),initialConviction:c.conviction,
    band:bucket(analysis.conviction),stats,points,expiresAt:Math.min(analysis.expiresAt,c.issuedAt+6*HOUR)});
  }
  const breakdown=[null,...Desk.CHAIN_IDS].map(chain=>{
   const group=chain?current.filter(c=>c.chain===chain):current;
   return {chain,stats:summaries(group),recent:group.slice(-20).reverse()};
  });
  const adjustments=[...outcomes].flatMap(([key,stats])=>{
   const [chain,pattern,band]=key.split('/');
   return HORIZONS.filter(h=>stats[h].penalty).map(h=>({chain,pattern,band,hours:h,penalty:stats[h].penalty,
    resolved:stats[h].resolved,coverage:stats[h].coverage,median:stats[h].median}));
  });
  return {version:VERSION,asOf:at,lastScan,storage,live,breakdown,adjustments,minimum:MATCH_MINIMUM,costBps:COST_BPS,
   horizons:HORIZONS,graceMinutes:GRACE/60000,patterns:patternNames,capacity:MAX_CALLS};
 }
 // Use the same evidence and caps for a paper entry even when a negative
 // hourly return means it is not eligible for the public momentum shortlist.
 function assessEntry(row){
  const p=row.project,rpc=checks.get(Desk.tokenKey(p))?.evidence;
  const setup=getSetup(p);
  return entryEvidence(row,now(),rpc,setup);
 }
 // The compact card can show the same entry evidence for a pool that has
 // no issued signal. This read never issues a call or queues research.
 function cardConviction(row){
  const p=row.project,tx=p.transactions?.m5;
  if(row.quality!=='current'||row.promoted||row.risk?.excluded||row.risk?.status==='warning'||
     row.execution?.status==='restriction'||p.observationStatus==='stale'||!p.provider||!fresh(p.seenAt,now())||
     !positive(p.price)||!positive(p.liquidity)||!Number.isFinite(p.change1)||
     !Number.isSafeInteger(tx?.buys)||!Number.isSafeInteger(tx.sells)||tx.buys<1||tx.sells<1)return null;
  const entry=assessEntry(row);
  return entry&&{conviction:entry.conviction,observedAt:p.seenAt,provider:p.provider,expiresAt:entry.expiresAt};
 }
 function lab(){
  const at=now(),sample=calls.filter(c=>fresh(c.issuedAt,at,30*DAY));
  const groups=[];
  for(const chain of [null,...Desk.CHAIN_IDS]){
   const cohort=sample.filter(c=>!chain||c.chain===chain);
   const rows=[];
   for(const band of ['75–100','50–74','0–49']){
    const bandRows=cohort.filter(c=>bucket(c.conviction)===band);
    rows.push({band,issued:bandRows.length,results:Object.fromEntries(HORIZONS.map(h=>[h,evaluate(bandRows,h,at)]))});
   }
   const patterns=Object.entries(patternNames).map(([pattern,label])=>{
    const subset=cohort.filter(c=>c.pattern===pattern);
    return {pattern,label,issued:subset.length,results:Object.fromEntries(HORIZONS.map(h=>[h,evaluate(subset,h,at)]))};
   });
   groups.push({chain,rows,patterns,issued:cohort.length});
  }
  return {groups,minimum:MATCH_MINIMUM,costBps:COST_BPS,storage};
 }
 function trend(project){
  const series=history.get(Desk.poolKey(project)),at=now();
  if(!series||series.provider!==project.provider)return [];
  return series.points.filter(([t])=>t<=project.seenAt&&fresh(t,at,HOUR)).slice(-30);
 }
 function priorActivity(p){
  const series=history.get(Desk.poolKey(p));
  if(series?.provider!==p.provider)return null;
  // Use only non-overlapping five-minute observations from this source.
  return series.activity.findLast(a=>fresh(a.at,p.seenAt,12*60000)&&p.seenAt-a.at>=300000)??null;
 }
 return {load,observe,view,assessEntry,cardConviction,lab,trend,priorActivity,confirm,
  contract:p=>checks.get(Desk.tokenKey(p))?.evidence??null};
}

export function entryEvidence(row,at,rpc=null,setup=null){
 const tx=row.project.transactions.m5;
 const activity={...row.activity,trades5:tx.buys+tx.sells};
 const info=score({...row,activity},'paper',rpc,setup,at);
 if(!info)return null;
 const points=Object.values(info.factors).reduce((n,v)=>n+v,0);
 const conviction=Math.min(info.ceiling,points-(row.project.change1<0?10:0));
 return {conviction,expiresAt:info.expiresAt,checked:info.factors.screening>0,stage:info.stage,atr:info.technical?.atrPct??null};
}
