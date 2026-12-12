/* This policy affects only the public Telegram channel. Signals, account alerts
 * and research stay available on the dashboard even on a silent day. */
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {eligible} from './axo-sentinel-engine.mjs';
import {LARGE_BUY_USD} from './axo-wallet-flow.mjs';
import {paperExecutionCosts} from './axo-paper-execution-policy.mjs';
import {STRATEGY_DEFAULTS} from './axo-trade-strategy.mjs';

const minute=60000,hour=60*minute,day=24*hour;
const finite=Number.isFinite;
export const policy=Object.freeze({
 mode:'selective',maxPer24h:2,minimumGapHours:6,tokenGapHours:72,
 minBuyUsd:LARGE_BUY_USD,minConviction:90,limitedHistoryConviction:95,
 minLiquidityUsd:150000,minVolume24Usd:100000
});

// A watch can be worth a bounded research request without being publishable.
function market(row,at){
 const p=row?.project,tx=p?.transactions?.m5;
 if(!p||!eligible(row,at)||!finite(p.price)||!finite(p.liquidity)||p.liquidity<policy.minLiquidityUsd||
    !finite(p.volume24)||p.volume24<policy.minVolume24Usd||!finite(p.volume1)||p.volume1>10*p.liquidity||
    !finite(p.volume5)||p.volume5<5000||p.volume5>p.volume1||p.volume1>p.volume24||
    !finite(p.change24)||p.change24>=150||!finite(p.change1)||p.change1<=0||p.change1>35||
    !finite(p.changes?.m5)||p.changes.m5<=0||p.changes.m5>12||
    !Number.isSafeInteger(tx?.buys)||!Number.isSafeInteger(tx.sells)||tx.sells<3||tx.buys+tx.sells<20||
    tx.buys/(tx.buys+tx.sells)<.60||row.holders?.concentration?.share>=.5||
    (finite(row.activity?.liquidityChange)&&row.activity.liquidityChange<0))return false;
 try{Stream.exact(p,true);}catch{return false;}
 return true;
}

function purchase(b,p,at){
 return b?.verified===true&&b.poolObserved===true&&b.amountMatched===true&&
  finite(b.followThroughUsd)&&b.followThroughUsd>=b.usd*.10&&Desk.poolKey(b)===Desk.poolKey(p)&&Desk.fresh(b.at,at,10*minute)&&
  Desk.fresh(b.latest,at,3*minute)&&b.latest>=b.at+minute&&p.seenAt>=b.at+minute&&
  finite(b.usd)&&b.usd>=policy.minBuyUsd&&b.usd>=p.liquidity*.005&&b.usd<=p.liquidity*.10&&
  p.liquidity>=250000&&p.volume1>=b.usd&&Number.isSafeInteger(b.buyers)&&b.buyers>=3&&
  finite(b.unitPrice)&&b.unitPrice>0&&p.price>=b.unitPrice&&p.price<=1.10*b.unitPrice;
}
function surge(s,row,at){
 const p=row.project;
 if(!s||s.key!==Desk.poolKey(p)||s.key!==Desk.poolKey(s)||s.provider!==p.provider||s.observedAt!==p.seenAt||
    !['momentum','strength','reclaim'].includes(s.pattern)||!Desk.fresh(s.issuedAt,at,15*minute)||
    !finite(s.expiresAt)||s.expiresAt<=at||!finite(s.reference)||s.reference<=0||p.price>1.08*s.reference||
    !finite(s.floor)||s.floor<=0||p.price<=s.floor||!finite(s.liquidityFloor)||p.liquidity<=s.liquidityFloor||
    !row.activity?.sustained||!finite(row.activity.pace)||row.activity.pace<2||!finite(row.activity.liquidityChange))return false;
 const trend=Desk.followThrough(row,at);
 return trend.state==='building'&&trend.m5.pace>=2&&trend.h1.pace>=1.5;
}
export function shortlist(sample,buys,at){
 const signals=new Map();
 if(Desk.fresh(sample.signals?.lastScan,at,3*minute))
  for(const s of sample.signals.live||[])signals.set(s.key,s);
 const leads=[];
 for(const row of sample.rows||[]){
  if(!market(row,at))continue;
  const p=row.project,key=Desk.poolKey(p),s=signals.get(key);
  const buy=buys.find(b=>purchase(b,p,at));
  const setup=surge(s,row,at)?s:null;
  if(buy||setup)leads.push({row,buy,setup});
 }
 return leads.sort((a,b)=>Number(!!b.buy)-Number(!!a.buy)||(b.buy?.usd||0)-(a.buy?.usd||0)||
  (b.setup?.conviction||0)-(a.setup?.conviction||0)||b.row.project.volume5-a.row.project.volume5);
}

// Comparable one-hour and six-hour cohorts come from the signal book. It
// withholds rates until it has enough days, assets, exits and coverage.
function reviewed(s,at,haircutFactor){
 if(s?.stage!=='review'||s.blockers?.length!==0||!Number.isSafeInteger(s.conviction)||s.conviction>100||
    !Desk.fresh(s.rpc?.at,at)||!Desk.fresh(s.technical?.at,at,2*hour)||!s.route)return null;
 const history=[s.stats?.[1],s.stats?.[6]];
 // The book already models base fees and slippage. Check that the median
 // can also cover this route's additional tax or quote allowance.
 const threshold=(1/haircutFactor-1)*100;
 if(history.some(h=>!h||h.penalty!==0||(h.resolved>=10&&finite(h.median)&&h.median<=threshold)||
    finite(h.rate)&&(!finite(h.median)||h.median<=threshold||h.rate<=.5)))return null;
 const limited=history.some(h=>!finite(h.rate));
 if(s.conviction<(limited?policy.limitedHistoryConviction:policy.minConviction))return null;
 return {...s,limited};
}

export function qualify({row,buy,setup},research,at){
 const p=row.project,risk=row.risk;
 if(risk?.status!=='screened'||!risk.fresh||!Desk.fresh(risk.observedAt,at)||
    !research?.identity||Desk.poolKey(research.identity)!==Desk.poolKey(p)||!Desk.fresh(research.at,at)||
    research.riskExcluded||research.riskStatus!=='screened')return null;
 const execution=research.execution,costs=paperExecutionCosts(execution);
 if(!costs||!Desk.fresh(execution.at,at)||costs.buyHaircutPct+costs.sellHaircutPct>4)return null;
 const quoted=execution.status==='quoted-route-observed';
 if(quoted&&(execution.side!=='buy'||!execution.identity||Desk.poolKey(execution.identity)!==Desk.poolKey(p)||
    !finite(execution.expiresAt)||!Desk.fresh(execution.at,at,30000)||execution.expiresAt<=at))return null;
 const haircut=(1-costs.buyHaircutPct/100)*(1-costs.sellHaircutPct/100);
 const signal=research.eligible&&research.entry?.status==='aligned'?reviewed(setup,at,haircut):null;
 if(!buy&&!signal)return null;
 const fee=(STRATEGY_DEFAULTS.feeBps+STRATEGY_DEFAULTS.slippageBps)/10000;
 const factor=(1-fee)/(1+fee)*haircut;
 const expiry=[p.seenAt+3*minute,risk.observedAt+5*minute,
  quoted?Math.min(execution.expiresAt,execution.at+30000):execution.at+5*minute];
 if(signal)expiry.push(signal.expiresAt,signal.issuedAt+15*minute);
 if(buy)expiry.push(buy.at+10*minute,buy.latest+3*minute);
 const expiresAt=Math.min(...expiry);
 if(!(expiresAt>at))return null;
 return {row,buy,signal,quoted,factor,expiresAt,kind:buy?'large-buy':'setup',
  priority:(buy?100:0)+(signal?.conviction||0),triggerAt:buy?.at??signal.issuedAt};
}

export function quietUntil(records,at){
 const recent=records.filter(r=>r.time>at-day).map(r=>r.time).sort((a,b)=>b-a);
 if(!recent.length)return 0;
 return Math.max(recent[0]+policy.minimumGapHours*hour,(recent[policy.maxPer24h-1]??-day)+day);
}
export function repeated(records,p,at){
 return records.some(r=>r.time>at-policy.tokenGapHours*hour&&r.report?.project&&
  Desk.tokenKey(r.report.project)===Desk.tokenKey(p));
}

// Score only received posts, on the original pool and market source. A missed
// exit is counted explicitly. Never select a later, more favorable mark.
export function markReports(records,sample,at){
 let changed=false;
 for(const r of records){
  if(!r.entry||!r.report?.project)continue;
  for(const h of [1,6]){
   const due=r.time+h*hour;
   if(r.results[h]||at<due)continue;
   const match=sample.rows?.find(({project:p,quality})=>quality==='current'&&p?.provider===r.entry.provider&&
    Desk.poolKey(p)===Desk.poolKey(r.report.project)&&p.observationStatus!=='stale'&&
    Desk.fresh(p.seenAt,at)&&Desk.fresh(p.seenAt,due+10*minute,10*minute)&&finite(p.price)&&p.price>0&&p.liquidity>0);
   if(match){
    const net=(match.project.price/r.entry.price*r.entry.factor-1)*100;
    if(finite(net))r.results[h]={at:match.project.seenAt,net};
   }
   if(!r.results[h]&&at>due+10*minute)r.results[h]={missing:true};
   if(r.results[h])changed=true;
  }
 }
 return changed;
}
export function performance(records,at){
 const posts=records.filter(r=>r.entry&&r.report&&r.time>at-30*day);
 return Object.fromEntries([1,6].map(h=>{
  const rows=posts.map(r=>r.results[h]),nets=rows.map(r=>r?.net).filter(finite).sort((a,b)=>a-b);
  const n=nets.length,missing=rows.filter(r=>r?.missing).length;
  return [h,{resolved:n,positive:nets.filter(x=>x>0).length,missing,pending:rows.length-n-missing,
   medianNetPct:n?Number(((nets[Math.floor((n-1)/2)]+nets[Math.floor(n/2)])/2).toFixed(2)):null}];
 }));
}
