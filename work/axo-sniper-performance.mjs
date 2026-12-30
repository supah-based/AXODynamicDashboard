// Forward, closed-trade comparisons. Totals in cents. Marked positions and
// rejected setups belong to the positions and shadow views, never the P&L.
import Desk from './axo-trading-desk-model.cjs';
const minute=60000,day=1440*minute;
const sum=(list,value)=>list.reduce((a,t)=>a+value(t),0);
const net=list=>sum(list,t=>t.pnl);
const average=(list,fn)=>list.length?sum(list,fn)/list.length:null;
const unique=list=>new Set(list).size;
const costs=t=>t.costs;
const gain=t=>t.pnl>0;
const measured=t=>Number.isFinite(t.plan?.mfePct)&&Number.isFinite(t.plan?.maePct);
const paired=t=>[t.plan?.baseline,t.plan?.trailing].every(b=>b?.closedAt>b?.at&&Number.isSafeInteger(b.pnl));
function basic(trades){
 const closed=trades.length,total=net(trades);
 return {closed,wins:trades.filter(gain).length,net:total,fees:sum(trades,costs),
  withoutBest:closed?total-Math.max(0,...trades.map(t=>t.pnl)):null,expectancy:closed?total/closed:null};
}
function stats(list,capital,holdoutFrom){
 const trades=list.slice().sort((a,b)=>a.closedAt-b.closedAt);
 const wins=trades.filter(gain),losses=trades.filter(t=>t.pnl<0);
 const later=trades.filter(t=>t.signalAt>=holdoutFrom),earlier=trades.filter(t=>t.signalAt<holdoutFrom);
 const pairs=trades.filter(paired),moves=trades.filter(measured),peaks=moves.filter(t=>t.plan.mfePct>0);
 let high=capital,equity=capital,drawdownPct=0,streak=0,run=0;
 for(const t of trades){
  equity+=t.pnl;high=Math.max(high,equity);
  drawdownPct=Math.max(drawdownPct,(high-equity)/high*100);
  run=t.pnl<0?run+1:0;streak=Math.max(streak,run);
 }
 const dollarsAtPeak=sum(peaks,t=>t.debit*t.plan.mfePct/100);
 const result={...basic(trades),meanWin:average(wins,t=>t.pnl),meanLoss:average(losses,t=>t.pnl),
  profitFactor:losses.length?net(wins)/-net(losses):null,drawdownPct,streak,
  days:unique(trades.map(t=>Math.floor(t.entryAt/day))),tokens:unique(trades.map(Desk.tokenKey)),
  minutes:average(trades,t=>(t.closedAt-t.entryAt)/minute),
  mfe:average(moves,t=>t.plan.mfePct),mae:average(moves,t=>t.plan.maePct),
  capture:dollarsAtPeak>0?net(peaks)/dollarsAtPeak*100:null,
  holdoutNet:later.length?net(later):null,holdoutCount:later.length,
  paired:pairs.length,vsFixed:pairs.length?sum(pairs,t=>t.pnl-t.plan.baseline.pnl):null,
  vsTrail:pairs.length?sum(pairs,t=>t.pnl-t.plan.trailing.pnl):null};
 // This is a sample-size warning, never an instruction to switch strategies.
 result.review=trades.some(t=>t.setup?.paper)?'model':result.days<7||result.tokens<10||earlier.length<20||later.length<10?'insufficient':
  net(earlier)>0&&net(later)>0&&result.withoutBest>0?'review':'weak';
 return result;
}
function segments(t){
 const a=t.setup;
 function bin(n,limits,labels){
  if(!Number.isFinite(n))return 'Unknown';
  const i=limits.findIndex(v=>n<v);
  return labels[i<0?limits.length:i];
 }
 const hour=new Date(t.entryAt).getUTCHours();
 return {
  'execution model':a.paper?a.paper.venue+' · '+(a.paper.holdersMeasured?'holder sample':'partial checks'):'Honeypot.is simulation',
  'exit reason':t.exitReason,'exit plan':t.plan.profile,'regime':a.regime,
  'age':bin(a.ageMinutes,[60,360,1440],['<1h','1–6h','6–24h','24h+']),
  'liquidity':bin(a.liquidity,[100000,500000],['<$100k','$100k–500k','$500k+']),
  'market cap':bin(a.marketCap,[500000,2000000,10000000],['<$500k','$500k–2M','$2M–10M','$10M+']),
  '5m volume':bin(a.volume5,[5000,20000],['<$5k','$5k–20k','$20k+']),
  'buys per sell':bin(a.buyRatio,[1.5,2],['<1.5×','1.5–2×','2×+']),
  'volatility':bin(a.volatility,[1,3],['<1%','1–3%','3%+']),
  'entry score':bin(a.score,[90,95],['<90','90–94','95–100']),
  'confirmation':t.rule,'entry hour':String(hour).padStart(2,'0')+' UTC',
  'hold':bin((t.closedAt-t.entryAt)/minute,[5,15,30],['<5m','5–15m','15–30m','30m+']),
  'cost / debit':bin(t.costs/t.debit*100,[2,3,5],['<2%','2–3%','3–5%','5%+'])
 };
}
function cohorts(trades,version){
 const groups=new Map();
 for(const t of trades)for(const [dimension,bucket] of Object.entries(segments(t))){
  const k=JSON.stringify([dimension,bucket]);
  if(!groups.has(k))groups.set(k,{dimension,bucket,trades:[]});
  groups.get(k).trades.push(t);
 }
 return [...groups.values()].map(({dimension,bucket,trades})=>({dimension,bucket,chain:'',style:'',version,...basic(trades)}));
}
const cache=new WeakMap();
export function comparison(s,control,rules,seed=50000){
 if(cache.has(s))return cache.get(s);
 // Once a lane rolls past its 120 retained closes, exclude earlier signals
 // in every arm. The rolling temporal slice is diagnostic, not a locked test.
 const all=[...s.lanes,...control.lanes];
 const from=Math.max(s.startedAt||0,...all.filter(l=>l.closed>l.results.length).map(l=>l.results[0].closedAt+1));
 const through=Math.max(s.asOf,...all.map(l=>l.results.at(-1)?.closedAt||0));
 const holdoutFrom=Math.floor(from+(through-from)*.7);
 const recent=l=>l.results.filter(t=>t.signalAt>=from&&t.closedAt<=through);
 const performance=[];
 for(const group of [s,control]){
  const styles=group===s?rules.map(r=>r.key):[...new Set(control.lanes.map(l=>l.style))];
  for(const style of styles)for(const chain of ['',...Desk.CHAIN_IDS]){
   const lanes=group.lanes.filter(l=>l.style===style&&(!chain||l.chain===chain));
   const missed=sum(lanes,l=>l.missed-(group===control?(s.initialMisses?.[l.chain+':'+style]??l.missed):0));
   performance.push({version:group===s?s.version:'control-2',chain,style,missed:Math.max(0,missed),
    ...stats(lanes.flatMap(recent),seed*lanes.length,holdoutFrom)});
  }
 }
 const result={performance,cohorts:cohorts(s.lanes.flatMap(recent),s.version),period:{from:from||null,through:through||null,holdoutFrom:holdoutFrom||null}};
 cache.set(s,result);return result;
}
