// The forward lab owns time, transactions and persistence. This module only
// builds decisions from observations already collected by Trading Desk.
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {quoteKind,quoteChains,fitsModel} from './axo-paper-pool.mjs';
import {rules,regimes,evaluate,security} from './axo-sniper-patterns.mjs';
import {basis,studyEntry,whole,followAlternative} from './axo-trader-exits.mjs';
import {experiments,stopBuffer,verdict} from './axo-sniper-tuning.mjs';
import {comparison} from './axo-sniper-performance.mjs';

const minute=60000,day=1440*minute,windows=[5,15,30,60,360,1440];
export const version='sniper-1';
const defaults={maxOpen:6,perChain:2,perPattern:3,allocation:.08,risk:.006,dayLoss:3,drawdown:10};
export function policy(settings={}){
 if(!settings||Array.isArray(settings)||typeof settings!=='object')throw Error('Sniper limits must be an object');
 // Configuration can tighten the research ceilings. Invalid input stops
 // startup instead of silently turning off a capital constraint.
 const limits={...defaults};
 for(const [k,n] of Object.entries(settings)){
  if(!Object.hasOwn(defaults,k)||!Number.isFinite(n)||n<=0||n>defaults[k]||
   ['maxOpen','perChain','perPattern'].includes(k)&&!Number.isInteger(n))throw Error('Invalid Sniper limit: '+k);
  limits[k]=n;
 }
 return limits;
}
const finite=n=>Number.isFinite(n)?n:null;
const fresh=(n,t,ttl=2*minute)=>Desk.fresh(n,t,ttl);
const key=p=>JSON.stringify([Desk.poolKey(p),p.provider]);
const id=p=>({chain:p.chain,address:p.address,pair:p.pair||p.pool,provider:p.provider,symbol:String(p.symbol||p.name||'Token').slice(0,40)});
const same=(a,b)=>Desk.tokenKey(a)===Desk.tokenKey(b);
const tokenId=Desk.tokenKey;
const top=o=>Object.keys(o).sort((a,b)=>o[b]-o[a])[0]||'No fresh observations';
const increment=(o,k)=>{o[k]=(o[k]||0)+1;};
const withRule=style=>rules.find(r=>r.key===style);
const observation=p=>[p.seenAt,p.price,p.liquidity,finite(p.volume5),finite(p.transactions?.m5?.buys),finite(p.transactions?.m5?.sells)];
const unpack=([seenAt,price,liquidity,volume5,buys,sells])=>({seenAt,price,liquidity,volume5,buys,sells});
const bound=(entries,n)=>Object.fromEntries(entries.slice(0,n));
const checkedRef=p=>{
 try{return typeof p.provider==='string'&&p.provider.trim().length>0&&p.provider.length<=100&&!!Stream.exact(p,true);}
 catch{return false;}
};
export function newStudy(lanes){
 return {version,lanes,startedAt:null,asOf:0,history:{},watch:{},episodes:[],opportunities:[],targets:[],regimes:{},diagnostics:{},health:{},portfolio:{}};
}
const qualifying=a=>a?.security==='passed'||a?.security==='modeled'&&a.paper?.kind===quoteKind;
export function validStudy(s,expected,validLane){
 if(!s||s.version!==version||!Array.isArray(s.lanes)||s.lanes.length!==expected.lanes.length||
    ![s.portfolio,s.history,s.watch,s.health,s.regimes,s.diagnostics].every(o=>o&&typeof o==='object'&&!Array.isArray(o))||!Array.isArray(s.episodes)||!Array.isArray(s.targets)||!Array.isArray(s.opportunities)||
    ![s.asOf,s.startedAt].every(t=>Number.isSafeInteger(t)&&t>0)||s.asOf<s.startedAt)return false;
 const matches=o=>o.study===true&&o.version===version&&checkedRef(o)&&o.setup?.score>=0&&o.setup.score<=100&&
  qualifying(o.setup)&&o.setup.ok===true&&o.firstAt>0&&o.firstAt<=o.signalAt&&o.confirmedAt-o.firstAt>=30000&&o.confirmedAt<=o.signalAt&&o.confirmedAt-o.firstAt<=3*minute;
 const trade=o=>matches(o)&&o.entryAt>o.signalAt&&o.plan?.study===true;
 if(!expected.lanes.every((lane,i)=>{
  const l=s.lanes[i];
  return l?.study===true&&validLane(l,lane)&&
   (!l.order||matches(l.order)&&l.order.firstPrice>0&&key(l.order.snapshot)===key(l.order))&&
   [l.open,...(l.reserved||[])].filter(Boolean).every(p=>trade(p)&&key(p.snapshot)===key(p))&&
   l.results.every(p=>trade(p)&&p.closedAt>p.exitSignalAt&&p.exitSignalAt>=p.entryAt&&
    p.costs===p.finalFee+p.plan.fees+['fee','network','impact','slippage','tax'].reduce((n,k)=>n+p.entryCosts[k],0));
 }))return false;
 if(Object.keys(s.history).length>300||Object.keys(s.watch).length>256||s.episodes.length>360)return false;
 for(const [k,rows] of Object.entries(s.history)){
  if(!Array.isArray(rows)||rows.length>96||!rows.length||!rows.every((r,i)=>Array.isArray(r)&&r.length===6&&
   r[0]>(i?rows[i-1][0]:0)&&r[0]<=s.asOf&&r[1]>0&&r[2]>0&&r.every(n=>n===null||Number.isFinite(n))))return false;
  const [pool,provider]=JSON.parse(k);
  if(!pool||typeof provider!=='string')return false;
 }
 for(const [k,w] of Object.entries(s.watch)){
  if(!checkedRef(w)||!withRule(w.style)||k!==key(w)+w.style||!fresh(w.at,s.asOf,3*minute)||
    !(w.price>0)||!w.anchor?.ok||!qualifying(w.anchor))return false;
 }
 return s.opportunities.every(checkedRef)&&s.targets.every(checkedRef)&&s.episodes.every(p=>checkedRef(p)&&p.at>0&&p.at<=s.asOf&&p.price>0&&
  Array.isArray(p.marks)&&p.marks.length===windows.length&&p.marks.every((m,i)=>m.minutes===windows[i]));
}
function quoteRows(sample,followups,at,usable){
 const all=new Map(),conflicts=new Set(),allowed=new Set();
 for(const r of sample.rows)if(r?.project&&checkedRef(r.project))allowed.add(key(r.project));
 for(const r of [...sample.rows,...followups]){
  const p=r?.project;
  if(!p||!checkedRef(p)||!fresh(p.seenAt,at))continue;
  const k=key(p),prev=all.get(k),q=prev?.project;
  if(q&&p.seenAt<q.seenAt)continue;
  if(q&&p.seenAt===q.seenAt){
   if(JSON.stringify(observation(p))!==JSON.stringify(observation(q))||
      r.risk?.status!==prev.risk?.status||r.execution?.status!==prev.execution?.status||
      JSON.stringify(security(r,at))!==JSON.stringify(security(prev,at))||
      !!r.promoted!==!!prev.promoted||r.promotion!==prev.promotion||r.quality!==prev.quality)conflicts.add(k);
   continue;
  }
  conflicts.delete(k);all.set(k,r);
 }
 for(const [k,r] of all)if(conflicts.has(k)||!usable(r,at))all.delete(k);
 return {all,allowed,conflicts};
}
export function researchQuotes(sample,followups,at,usable){
 return quoteRows(sample,followups,at,usable);
}
function ledger(s,t,limits,seed){
 const capital=s.lanes.length*seed;
 let nav=0,unpriced=0,used=0,open=0,pending=0,reserved=0;
 for(const l of s.lanes){
  nav+=l.cash;
  if(l.open){
   open++;used+=basis(l.open);
   if(l.open.quote&&fresh(l.open.quote.markAt,t))nav+=l.open.quote.net;
   else unpriced++;
  }
  if(l.order){pending++;used+=l.order.limit;}
  reserved+=l.reserved?.length||0;
 }
 const dayKey=Math.floor(t/day),p=s.portfolio;
 if(p.day!==dayKey){p.day=dayKey;p.start=p.last??nav;p.dailyHalt=false;}
 const high=Math.max(p.high||capital,nav),dayPct=100*(nav-p.start)/Math.max(p.start,1);
 const drawdownPct=100*(high-nav)/high;
 p.dailyHalt||=dayPct<=-limits.dayLoss;
 p.halt||=drawdownPct>=limits.drawdown;
 const reason=p.halt?'Portfolio drawdown halt':p.dailyHalt?'Daily loss halt':null;
 return Object.assign(p,{last:nav,high,dayPct,drawdownPct,peakDrawdownPct:Math.max(p.peakDrawdownPct||0,drawdownPct),
  open,pending,reserved,unpriced,used,limit:limits.maxOpen,reason});
}
function exposure(s,l,p,t,limits,seed,halt){
 if(halt)return 'Emergency pause';
 if(s.portfolio.reason)return s.portfolio.reason;
 if(t<l.pauseUntil||l.cash<l.dayStart*.95||l.cash<seed*.8)return 'Lane cooldown or capital floor';
 const recent=l.results.slice(-12),last=recent.at(-1);
 if(last&&recent.length>=3&&recent.slice(-3).every(r=>r.pnl<=0)&&t-last.closedAt<6*60*minute)return 'Three losses · six-hour pause';
 if(last&&recent.length>=12&&recent.reduce((n,r)=>n+r.pnl,0)<0&&t-last.closedAt<day)return 'Negative last 12 · one-day pause';
 let count=0,chain=0,pattern=0;
 for(const lane of s.lanes){
  if(lane.reserved?.some(r=>same(p,r)))return 'Token has an unpriced reserve';
  const bet=lane.open||lane.order;
  if(lane!==l&&bet){
   if(same(bet,p))return 'Already exposed to this token';
   count++;
   if(bet.chain===p.chain)chain++;
   if(lane.style===l.style)pattern++;
  }
  if(lane.chain===p.chain&&lane.results.some(r=>r.pnl<=0&&same(p,r)&&fresh(r.closedAt,t,6*60*minute)))return 'Recent loss on this token';
  if(lane.recentMisses?.some(r=>same(r,p)&&fresh(r.at,t,10*minute)))return 'Recent unavailable fill';
 }
 if(count>=limits.maxOpen)return 'Portfolio slot limit';
 if(chain>=limits.perChain)return 'Chain exposure limit';
 if(pattern>=limits.perPattern)return 'Correlated strategy limit';
 return null;
}
function terms(l,r,setup,rule,regime,limits,cap=Infinity){
 const p=r.project,vol=Math.max(0,setup.volatility||0);
 const model=setup.paper;
 const confidence=model?(model.holdersMeasured?.7:.5):1;
 const adjust=confidence/(1+vol/7)*(regime.label==='bearish'?.55:regime.label==='volatile'?.65:1);
 const riskBudget=Math.floor(l.cash*limits.risk*adjust);
 const budgetStop=rule.stop+setup.stopBuffer.points;
 const depth=Math.min(p.liquidity,p.activeLiquidity??p.liquidity/2);
 const grossLimit=Math.min(depth*.1,p.volume5*.35,model?model.units*p.price*95:Infinity)*(1-(setup.buyTax??.5)/100);
 const nominal=Math.floor(Math.min(cap,l.cash*limits.allocation*adjust,grossLimit,riskBudget*100/budgetStop));
 if(nominal<1000)return null;
 // Size from a conservative stop + modeled round trip. Reprice the actual
 // size to include the non-linear impact and the minimum fee per leg.
 const first=studyEntry(nominal,p,setup,r);
 if(!first)return null;
 const n=Math.min(nominal,Math.floor(riskBudget*100/(budgetStop+first.friction)));
 if(n<1000)return null;
 const entry=n===nominal?first:studyEntry(n,p,setup,r);
 if(!entry||entry.debit>l.cash||entry.friction>=Math.min(rule.target*.5,rule.stop)||
  Math.ceil(n*(budgetStop+entry.friction)/100)>riskBudget+1)return null;
 return entry;
}
function snapshot(row,rule,a,regime,observations,at){
 const p=row.project,m=p.transactions?.m5;
 return {...id(p),name:p.name||p.symbol,imageUrl:p.imageUrl||null,ageMinutes:finite(a.ageMinutes),
  price:p.price,liquidity:p.liquidity,volume5:finite(p.volume5),volume1:finite(p.volume1),seenAt:p.seenAt,
  buys:finite(m?.buys),sells:finite(m?.sells),buyRatio:m?.sells?finite(m.buys/m.sells):null,
  change5:finite(p.changes?.m5),change1:finite(p.change1),route:row.execution?.status||'unknown',
  style:rule.key,label:rule.label,score:a.score,parts:a.parts,security:a.security,stop:rule.stop,target:rule.target,
  support:finite(a.support),resistance:finite(a.resistance),buyTax:a.buyTax,sellTax:a.sellTax,
  securityReason:security(row,at).reason,paper:a.paper||null,
  holderShare:a.paper?.share??finite(row.risk?.sniper?.share),largestShare:a.paper?.largest??finite(row.risk?.sniper?.largest),
  minutes:rule.minutes,regime:regime.label,observations,firstAt:null,friction:null};
}
function shadow(s,item,at){
 // One opportunity episode per chain/token per day. Never imply that a later
 // price move was available as an executable gain.
 if(s.episodes.some(e=>same(e,item)&&Math.abs(at-e.at)<day)||s.episodes.length>=360)return;
 s.episodes.unshift({...id(item),style:item.style,label:item.label,reason:item.reason,security:item.security,
  state:item.state,price:item.price,at,marks:windows.map(minutes=>({minutes,status:'pending',change:null,executable:false}))});
}
function review(s,all,at){
 s.episodes=s.episodes.filter(e=>at-e.at<3*day);
 for(const e of s.episodes){
  const row=all.get(key(e)),p=row?.project;
  for(const m of e.marks){
   const due=e.at+m.minutes*minute,grace=m.minutes<30?2*minute:5*minute;
   if(m.status!=='pending'||at<due)continue;
   if(p?.seenAt>=due&&p.seenAt<=due+grace){
    const value=(p.price/e.price-1)*100;
    if(!Number.isFinite(value))continue;
    m.status='measured';m.change=value;m.seenAt=p.seenAt;
    m.exitEvidence=security(row,at).status==='passed'&&p.liquidity>=50000&&p.transactions?.m5?.sells>0;
    // There is no matched delayed entry and sale on a shadow observation.
    m.executable=false;
   }else if(at>due+grace)m.status='missing';
  }
 }
}
const priority={exiting:0,unpriced:1,protected:2,open:3,pending:4,confirming:5,watching:6,blocked:7};
const order=(a,b)=>priority[a.state]-priority[b.state]||b.score-a.score||b.seenAt-a.seenAt;

function positions(l,all,at,cards){
  for(const t of [l.open,l.order,...(l.reserved||[])].filter(Boolean)){
   const current=all.get(key(t)),p=current?.project;
   const status=l.order===t?'pending':!t.quote?'unpriced':t.exit?'exiting':t.plan.protectedPct>0?'protected':'open';
   const item={...t.snapshot,score:t.setup.score,parts:t.setup.parts,setupAt:t.setup.observation,state:status,reason:t.exit?.reason||l.scan.reason||t.reason,firstAt:t.firstAt};
   const evidence=p&&security(current,at);
   if(p)Object.assign(item,{
    ageMinutes:p.createdAt>0&&p.createdAt<=p.seenAt?(p.seenAt-p.createdAt)/minute:null,
    holderShare:evidence.paper?.share??finite(current.risk?.sniper?.share),largestShare:evidence.paper?.largest??finite(current.risk?.sniper?.largest),paper:evidence.paper||null,
    securityReason:evidence.reason,buyTax:evidence.buyTax,sellTax:evidence.sellTax,
    buys:finite(p.transactions?.m5?.buys),sells:finite(p.transactions?.m5?.sells),
    buyRatio:p.transactions?.m5?.sells?finite(p.transactions.m5.buys/p.transactions.m5.sells):null,
    price:p.price,liquidity:p.liquidity,volume5:p.volume5,volume1:p.volume1,seenAt:p.seenAt,
    change5:finite(p.changes?.m5),change1:finite(p.change1),security:evidence.status,route:current.execution?.status||'unknown'});
   else if(!fresh(item.seenAt,at)){item.security='stale';item.route='unknown';}
   cards.push(item);
  }

}
export function refreshStudy(s,quotes,at,{limits,seed}){
 ledger(s,at,limits,seed);
 const cards=s.opportunities.filter(x=>['confirming','watching','blocked'].includes(x.state));
 for(const l of s.lanes)positions(l,quotes.all,at,cards);
 s.opportunities=cards.sort(order).slice(0,75);
}
// Continue comparing the original full size after the adaptive close.
// If the comparison lacks a later route by 15m past its horizon, leave it
// unpaired. Marks never change actual cash, peak gain, or the realized trade.
const needsAlternative=(t,rule,at)=>!(t.plan.baseline?.closedAt&&t.plan.trailing?.closedAt)&&
 at<=t.entryAt+(rule.minutes+15)*minute;

// On a regular scan, resolve earlier orders before allocating any new ones.
// Only the lab's shared step() handles debits, fills, trims and final closes.
export function scanStudy(s,sample,quotes,at,ctx){
 const {all,allowed,conflicts}=quotes,{limits,seed,halt,startDay,recover,advance}=ctx;
 s.asOf=at;s.startedAt??=at;s.testStart??=at;
 for(const l of s.lanes){
  const rule=withRule(l.style);
  for(const t of l.results)if(needsAlternative(t,rule,at)){
   const r=all.get(key(t));
   if(r?.project.transactions?.m5?.sells>0)followAlternative(t,rule,r,at);
  }
  startDay(l,at);recover(l,all,at);
  if(l.open)advance(l,all,at);
 }
 ledger(s,at,limits,seed);
 review(s,all,at);
 const latest=[...all].filter(([k])=>allowed.has(k)).map(([,r])=>r);
 s.regimes=regimes(latest,at);
 s.coverage={};s.diagnostics={};
 const relevant=new Set([...allowed,...Object.values(s.watch).map(key),...s.lanes.filter(l=>l.order).map(l=>key(l.order))]);
 const cards=[],newOrders=[],checks=new Map(),sampled=new Set(),shadowCandidates=[];
 const addTarget=(p,rank)=>{
  const k=key(p);
  if(rank>(checks.get(k)?.rank??-Infinity))checks.set(k,{rank,p:id(p)});
 };
 for(const [k,w] of Object.entries(s.watch))if(!fresh(w.at,at,3*minute)||conflicts.has(key(w))){
  shadow(s,{...w,label:withRule(w.style).label,security:w.anchor.security,state:'blocked',
   reason:conflicts.has(key(w))?'Conflicting confirmation':'No timely confirmation'},w.at);
  delete s.watch[k];
 }
 for(const c of Desk.CHAIN_IDS){
  const count=sample.rows.filter(r=>r?.project?.chain===c).length;
  const freshCount=latest.filter(r=>r.project.chain===c).length;
  s.coverage[c]=freshCount;
  s.diagnostics[c]={at,seen:count,fresh:freshCount,qualified:0,reason:'',rejections:{}};
 }
 for(const l of s.lanes){
  const d=s.diagnostics[l.chain];
  l.scan={at,seen:d.seen,fresh:d.fresh,qualified:0,rejections:{},reason:l.open?'Managing position':l.order?'Awaiting a later quote':''};
 }
 const records=[];
 for(const k of relevant){
  const row=all.get(k);
  if(!row)continue;
  const p=row.project;
  let past=s.history[k]||[];
  const previous=past.at(-1);
  if(previous&&p.seenAt-previous[0]>7*minute)past=[];
  const novel=!past.length||p.seenAt>past.at(-1)[0];
  const conflict=!novel&&(p.seenAt!==past.at(-1)[0]||JSON.stringify(observation(p))!==JSON.stringify(past.at(-1)));
  if(conflict){
   conflicts.add(k);
   for(const rule of rules)delete s.watch[k+rule.key];
   continue;
  }
  const history=(novel?past:past.slice(0,-1)).filter(v=>v[0]>=p.seenAt-120*minute).map(unpack);
  if(novel)s.history[k]=past.concat([observation(p)]).slice(-96);
  const regime=s.regimes[p.chain];
  for(const l of s.lanes){
   if(l.chain!==p.chain||l.open||l.order&&key(l.order)!==k)continue;
   const rule=withRule(l.style),wk=k+rule.key,w=s.watch[wk],pending=l.order;
   const anchor=pending?.setup||w?.anchor;
   const a=evaluate(rule,row,history,regime,at,anchor);
   const item=snapshot(row,rule,a,regime,history.length+1,at);
   const previousAt=pending?.firstAt||w?.at;
   item.firstAt=previousAt||null;
   const block=reason=>{
    item.state='blocked';item.reason=reason;
    increment(l.scan.rejections,reason);increment(s.diagnostics[l.chain].rejections,reason);
   };
   const rec={item,l,rule,row,wk,novel,a,pending};
   records.push(rec);
   if(pending&&!novel&&qualifying(a)&&!['promotion','security','market'].includes(a.stage)){
    item.state='pending';item.reason='Waiting for a new timestamp';continue;
   }
   if(!a.ok){
    if(w&&(novel||!qualifying(a)||a.stage==='promotion')){
     if(!a.pattern)shadow(s,{...w,label:rule.label,state:'blocked',security:w.anchor.security,reason:'Confirmation failed · '+a.reason},w.at);
     delete s.watch[wk];
    }
    if(a.stage==='pattern'&&qualifying(a)){
     item.state='watching';item.reason=a.reason;
     increment(l.scan.rejections,a.reason);increment(s.diagnostics[l.chain].rejections,a.reason);
    }else block(a.reason);
    if(a.pattern)addTarget(p,50+a.score);
    continue;
   }
   if(!a.pattern||!qualifying(a)){block('Research checks incomplete');delete s.watch[wk];continue;}
   if(anchor&&(anchor.paper||a.paper)&&!fitsModel(anchor.paper,a.paper)){
    block('Pool model or quote currency changed');delete s.watch[wk];continue;
   }
   if(halt){block('Emergency pause');delete s.watch[wk];continue;}
   const setup={...a,regime:regime.label,liquidity:p.liquidity,volume5:p.volume5,marketCap:finite(p.marketCap),
    stopBuffer:stopBuffer(l,rule,at),buyers1:finite(row.activity?.buyers1),test:pending?.setup?.test||null,
    change1:p.change1,buyRatio:item.buyRatio,ageMinutes:item.ageMinutes};
   rec.setup=setup;
   const entry=terms(l,row,setup,rule,regime,limits,pending?.limit);
   if(!entry){block('Depth, costs or risk budget');delete s.watch[wk];continue;}
   item.friction=entry.friction;rec.entry=entry;
   const ref=pending?.firstPrice||w?.price;
   if(previousAt&&(at-previousAt>3*minute||p.price>ref*1.03)){
    block(at-previousAt>3*minute?'Confirmation expired':'Price ran above the 3% limit');
    delete s.watch[wk];continue;
   }
   if(pending){
    item.state='pending';item.reason='Later quote received';continue;
   }
   if(!w&&novel){
    item.firstAt=p.seenAt;
    s.watch[wk]={...id(p),style:l.style,at:p.seenAt,price:p.price,decisionAt:at,anchor:setup};
   }
   if(!w||!novel||a.paper&&(a.paper.at<=w.decisionAt||a.paper.block<=w.anchor.paper.block)||p.seenAt-w.at<30000||p.seenAt<=w.decisionAt||at-w.decisionAt<30000){
    item.state=w||novel?'confirming':'watching';
    item.reason='Need another matching reading at least 30s later';
    if(s.watch[wk])addTarget(p,200+a.score);
    continue;
   }
   item.state='pending';item.reason='Confirmed · waiting for a later quote';
   rec.firstPrice=w.price;
   // Freeze this before the delayed fill. It never vetoes the control.
   setup.test=verdict(l.style,w,row,history,at);
   newOrders.push(rec);delete s.watch[wk];
  }
 }
 for(const l of s.lanes.filter(l=>l.order)){
  const order=l.order,k=key(order),rec=records.find(r=>r.pending===order);
  const row=all.get(k),p=row?.project;
  let reject=halt?'Emergency pause':conflicts.has(k)?'Conflicting observations':
   at-order.firstAt>3*minute?'Confirmation expired':null;
  if(!reject&&rec&&['blocked','watching'].includes(rec.item.state))reject=rec.item.reason;
  if(!reject&&(!rec?.novel||p.seenAt<=order.signalAt||rec.a.paper&&(rec.a.paper.at<=order.signalAt||rec.a.paper.block<=order.setup.paper.block)))continue;
  if(!reject)reject=exposure(s,l,p,at,limits,seed,halt);
  const meta=reject?null:{...order,setup:rec.setup,entry:rec.entry};
  advance(l,all,at,{research:true,reject,meta});
  if(l.lastMiss?.at===at){
   const item=rec?.item||{...order.snapshot};
   item.reason=l.lastMiss.reason;item.state='blocked';shadow(s,item,rec?at:order.signalAt);
   if(!rec)cards.push(item);
  }
  ledger(s,at,limits,seed);
 }
 // When the same token qualifies under overlapping dip definitions, use
 // the more specific correction on a tied score. Never stack paper bets.
 const specificity={absorb:3,reclaim:2,dip:1,confirm:1};
 newOrders.sort((a,b)=>b.item.score-a.item.score||specificity[b.l.style]-specificity[a.l.style]||
  a.entry.friction-b.entry.friction||a.item.pair.localeCompare(b.item.pair));
 for(const rec of newOrders){
  const {item,l,row,entry,firstPrice,setup}=rec;
  const reason=l.open||l.order?'Strategy slot occupied':exposure(s,l,item,at,limits,seed,halt);
  if(reason){
   item.reason=reason;item.state='blocked';increment(l.scan.rejections,reason);
   increment(s.diagnostics[l.chain].rejections,reason);continue;
  }
  l.scan.qualified++;sampled.add(tokenId(item));
  advance(l,all,at,{research:true,limit:entry.amount,best:{row,reason:setup.reason,meta:{
   study:true,version,firstAt:item.firstAt,firstPrice,confirmedAt:item.seenAt,setup,snapshot:{...item}
  }}});
  ledger(s,at,limits,seed);
 }
 for(const r of records){
  const {l,item,a}=r;
  if(l.open&&key(l.open)===key(item)||l.order&&key(l.order)===key(item))continue;
  if(a.pattern||item.state!=='blocked'||item.observations>=2)cards.push(item);
  if(a.pattern&&item.state==='blocked')shadowCandidates.push(item);
 }
 // Keep the most relevant reason per token, with independent price-only
 // measurements. Never manufacture a rejected episode from every idle scan.
 shadowCandidates.sort(order);
 for(const item of shadowCandidates.slice(0,12)){
  if(s.lanes.some(l=>[l.open,l.order].some(p=>p&&same(p,item))))continue;
  shadow(s,item,at);
 }
 for(const l of s.lanes){
  positions(l,all,at,cards);
  if(!l.scan.reason)l.scan.reason=cards.some(c=>c.chain===l.chain&&c.style===l.style&&c.state==='confirming')?'Confirming':top(l.scan.rejections);
 }
 s.watch=bound(Object.entries(s.watch).sort((a,b)=>b[1].anchor.score-a[1].anchor.score),256);
 s.history=bound(Object.entries(s.history).filter(([,h])=>fresh(h.at(-1)[0],at,7*minute)).sort((a,b)=>b[1].at(-1)[0]-a[1].at(-1)[0]),300);
 s.opportunities=[];
 const picks=new Map();
 for(const item of cards.sort(order)){
  const k=key(item);
  if(picks.has(k)&&['watching','blocked'].includes(item.state))continue;
  picks.set(k,true);
  if(['watching','blocked'].includes(item.state)&&s.opportunities.filter(r=>r.chain===item.chain&&r.state===item.state).length>=5)continue;
  s.opportunities.push(item);
  if(s.opportunities.length>=75)break;
 }
 // Scope the extra reads. Warming a limited number of candidates also makes
 // a second reading possible on slower chains without changing scan clocks.
 for(const item of cards)if(item.observations>=4&&item.volume5>=2000&&item.liquidity>=50000&&item.security!=='rejected')addTarget(item,item.score);
 // Reserve one representative per new chain so a busy venue cannot
 // monopolize the preflight queue. A probe cannot qualify a market entry.
 for(const row of latest){
  const p=row.project;
  if(!quoteChains.includes(p.chain)||row.risk?.excluded||!(p.liquidity>0)||row.promoted)continue;
  const age=(at-p.createdAt)/minute,young=age>=10&&age<=4320;
  const priority=(young?12:0)+(p.volume5>=2000?8:0)+(p.volume1>=5000?6:0);
  addTarget(p,-100+priority+Math.log10(p.liquidity));
  // Venue hints only order the reads. The adapter verifies the pool
  // program or factory on chain before any price can enter the ledger.
  const item=checks.get(key(p));
  if(p.chain==='solana'&&!/pump[-_ ]?swap|raydium/i.test(p.dex||''))item.rank-=300;
  if(row.execution?.status==='unavailable')item.rank-=40;
 }
 const ranked=[...checks.values()].sort((a,b)=>b.rank-a.rank);
 const first=quoteChains.flatMap(c=>ranked.filter(r=>r.p.chain===c).slice(0,2));
 s.targets=[...new Set([...first,...ranked])].slice(0,15).map(r=>r.p);
 for(const [chain,d] of Object.entries(s.diagnostics)){
  const pendingCount=s.lanes.filter(l=>l.chain===chain&&l.order).length;
  d.qualified=[...sampled].filter(k=>k.startsWith(chain+':')).length;
  d.reason=!d.fresh?'No usable market data':pendingCount?'Waiting for a later quote':
    s.lanes.some(l=>l.chain===chain&&l.open)?'Managing positions':
    Object.values(s.watch).some(w=>w.chain===chain)?'Confirming':top(d.rejections);
 }
 const providerAt=Math.max(0,...latest.map(r=>r.project.seenAt))||null;
 const ok=providerAt&&providerAt>(s.health.providerAt||0);
 s.health={attemptAt:at,successAt:ok?at:s.health.successAt||null,providerAt:ok?providerAt:s.health.providerAt||null,
  usable:latest.length,total:sample.rows.length,history:Object.keys(s.history).length,
  models:quoteChains.map(chain=>{
   const rows=latest.filter(r=>r.project.chain===chain);
   const quoted=rows.filter(r=>r.execution?.status==='paper-quoted'&&r.execution.expiresAt>at);
   return {chain,observed:rows.length,quoted:quoted.length,usable:quoted.filter(r=>security(r,at).status==='modeled').length};
  }),
  missingChains:Desk.CHAIN_IDS.filter(c=>!s.coverage[c]),pausedReason:halt?'Emergency pause':s.portfolio.reason};
}
// Warm only public, supported exact pools. Background failures leave
// evidence missing and cannot turn an observation into a fill.
export function createPreflight({risk,simulation}){
 let tick=0,refreshing=false,scanning=false;
 const rotations=new Map();
 return async function check(list,heldOnly=false){
  if(heldOnly?refreshing:scanning)return;
  const pools=list.filter(p=>checkedRef(p)&&(
   quoteChains.includes(p.chain)||!heldOnly&&['base','bsc'].includes(p.chain)&&/^0x[0-9a-f]{40}$/i.test(p.pair)));
  if(!pools.length)return;
  const active=pools.filter(p=>p.sniperRefresh).slice(0,6);
  const rest=pools.filter(p=>!p.sniperRefresh&&!quoteChains.includes(p.chain));
  const selected=active.concat(rest.length>1?[rest[0],rest[1+(tick++%(rest.length-1))]]:rest);
  if(!heldOnly)for(const chain of quoteChains){
   const others=pools.filter(p=>!p.sniperRefresh&&p.chain===chain);
   if(!others.length)continue;
   const i=rotations.get(chain)||0;rotations.set(chain,i+1);
   selected.push(others[i%others.length]);
  }
  if(heldOnly)refreshing=true;else scanning=true;
  try{
   // Run different RPC networks independently. Avoid making a slow
   // provider consume another chain's quote validity window.
   await Promise.allSettled(Desk.CHAIN_IDS.map(async chain=>{
    for(const p of selected.filter(item=>item.chain===chain)){
     await Promise.allSettled([
      Promise.resolve().then(()=>risk(p)),Promise.resolve().then(()=>simulation({...p,pool:p.pair,sniperScan:true}))
     ]);
    }
   }));
  }finally{if(heldOnly)refreshing=false;else scanning=false;}
 };
}
export function targets(s,at){
 const priorities=s.lanes.map(l=>l.open||l.order).filter(Boolean);
 const active=new Set([...priorities,...Object.values(s.watch)].map(key));
 const reserves=s.lanes.flatMap(l=>l.reserved||[]);
 const alternatives=s.lanes.flatMap(l=>l.results.filter(t=>needsAlternative(t,withRule(l.style),at)));
 const due=s.episodes.filter(e=>e.marks.some(m=>m.status==='pending'&&e.at+m.minutes*minute<=at+minute&&e.at+m.minutes*minute>=at-5*minute));
 const todo=[...priorities,...Object.values(s.watch),...alternatives,...s.targets,...reserves,...due.slice(0,15)];
 const unique=new Map();
 for(const p of todo){
  const k=key(p),prev=unique.get(k);
  const lot=p.units>0?p.units*p.plan.remaining/whole:0;
  if(!prev)unique.set(k,{...id(p),sniperRefresh:active.has(k),requiredUnits:lot});
  else if(lot>prev.requiredUnits)prev.requiredUnits=lot;
 }
 return [...unique.values()];
}
export function studyView(s,control,book,now,halt){
 const health={...s.health,pausedReason:halt?'Emergency pause':s.portfolio.reason||null};
 const stale=!fresh(health.successAt,now,3*minute)||!fresh(health.providerAt,now,3*minute);
 const scores=comparison(s,control,rules,book.seed);
 // The legacy sizing statistic alone cannot validate a study account.
 const lanes=book.lanes.map(l=>{
  const review=scores.performance.find(p=>p.version===version&&p.chain===l.chain&&p.style===l.style)?.review;
  const stats={...l.stats,review,proven:l.stats.proven===true&&review==='review'};
  if(l.stats.proven&&!stats.proven)stats.sizingReason='Further paper evidence required';
  return {...l,stats};
 });
 return {...book,lanes,version,health,regimes:s.regimes,portfolio:s.portfolio,
  status:book.status==='running'&&stale?'dated':book.status,opportunities:s.opportunities.map(item=>
   fresh(item.seenAt,now)?item:{...item,state:item.state==='pending'||item.state==='open'||item.state==='protected'?'unpriced':item.state,security:'stale',reason:'Dated · '+item.reason}),
  experiments:experiments(s),stopBuffers:s.lanes.map(l=>({chain:l.chain,style:l.style,...stopBuffer(l,withRule(l.style),s.asOf)})),
  shadow:s.episodes.slice(0,60),...scores};
}
