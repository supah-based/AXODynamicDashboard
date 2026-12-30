// Forward comparisons in cents. The realized ledger includes closes only.
// A separate zero-recovery scenario shows unresolved principal at risk.
import Desk from './axo-trading-desk-model.cjs';
const minute=60000,day=1440*minute;
const sum=(list,value)=>list.reduce((a,t)=>a+value(t),0);
const net=list=>sum(list,t=>t.pnl);
const average=(list,fn)=>list.length?sum(list,fn)/list.length:null;
const unique=list=>new Set(list).size;
const costs=t=>t.costs;
const gain=t=>t.pnl>0;
const measured=t=>Number.isFinite(t.plan?.mfePct)&&Number.isFinite(t.plan?.maePct);
const cents=n=>Number.isSafeInteger(n)&&n>=0;
const matches=(t,k,end)=>{
 const b=t.plan?.[k];
 return b?.at>=t.entryAt&&b.closedAt>b.at&&b.closedAt<=end&&Number.isSafeInteger(b.pnl);
};
// Reconstruct each traded notional, including partial sales only once. The
// legacy control lanes record total fees instead of separate entry components.
// If the original ledger cannot be reconciled, leave the stress result unknown.
export function stressTrade(t,bps){
 if(!cents(bps)||bps>10000||!cents(t?.debit)||!t.debit||!Number.isSafeInteger(t.pnl)||
    !cents(t.finalNet)||!cents(t.finalFee))return null;
 const legs=t.plan?.legs??[];
 if(!Array.isArray(legs)||legs.some(l=>!cents(l?.net)||!cents(l.fee)))return null;
 const received=sum(legs,l=>l.net),fees=sum(legs,l=>l.fee);
 if(!cents(received+t.finalNet)||!cents(fees+t.finalFee)||received+t.finalNet-t.debit!==t.pnl||
    t.plan?.received!=null&&received!==t.plan.received||t.plan?.fees!=null&&fees!==t.plan.fees)return null;
 let entryFee;
 if(t.entryCosts!=null){
  const amounts=['fee','network','impact','slippage','tax'].map(k=>t.entryCosts[k]);
  if(!amounts.every(cents))return null;
  entryFee=sum(amounts,x=>x);
 }else if(cents(t.costs))entryFee=t.costs-fees-t.finalFee;
 if(!cents(entryFee)||entryFee>=t.debit||t.costs!=null&&(!cents(t.costs)||entryFee+fees+t.finalFee!==t.costs))return null;
 const gross=[t.debit-entryFee,...legs.map(l=>l.net+l.fee),t.finalNet+t.finalFee];
 if(!gross.every(cents))return null;
 // Extra friction per fill, with a separate adverse cent rounding per leg.
 const stressed=gross.reduce((n,amount)=>n-(BigInt(amount)*BigInt(bps)+9999n)/10000n,BigInt(t.pnl));
 return Number.isSafeInteger(Number(stressed))?Number(stressed):null;
}
const dayOf=t=>Math.floor(t.signalAt/day);
function stressWindow(trades,stress){
 const assets=new Map(),days=new Map();
 let total=0,best=0;
 for(const t of trades){
  const value=stress.get(t);
  if(!Number.isSafeInteger(value))return null;
  total+=value;best=Math.max(best,value);
  const key=Desk.tokenKey(t),date=dayOf(t);
  assets.set(key,(assets.get(key)||0)+value);days.set(date,(days.get(date)||0)+value);
 }
 // Removing each most profitable cluster independently tests concentration.
 // Repeated fills in one asset/day are not independent statistical evidence.
 return {total,assets:assets.size,days:days.size,
  withoutBest:total-Math.max(best,...assets.values(),...days.values())};
}
function exposure(lanes){
 const open=lanes.map(l=>l.open).filter(Boolean),reserved=lanes.flatMap(l=>l.reserved||[]);
 const risk=positions=>sum(positions,p=>Math.max(0,p.debit-(p.plan?.received??0)));
 return {reserveCount:reserved.length,reserveRisk:risk(reserved),openCount:open.length,openRisk:risk(open)};
}
function basic(trades){
 const closed=trades.length,total=net(trades);
 return {closed,wins:trades.filter(gain).length,net:total,fees:sum(trades,costs),
  withoutBest:closed?total-Math.max(0,...trades.map(t=>t.pnl)):null,expectancy:closed?total/closed:null};
}
function stats(list,capital,holdoutFrom,through,lanes){
 const trades=list.slice().sort((a,b)=>a.closedAt-b.closedAt);
 const wins=trades.filter(gain),losses=trades.filter(t=>t.pnl<0);
 // A pre-split decision closed at/after the cutoff was unknowable at the
 // split. Its realized P&L remains in the overall ledger, never either fold.
 const later=trades.filter(t=>t.signalAt>=holdoutFrom);
 const earlier=trades.filter(t=>t.signalAt<holdoutFrom&&t.closedAt<holdoutFrom);
 const fixed=trades.filter(t=>matches(t,'baseline',through)),trail=trades.filter(t=>matches(t,'trailing',through));
 const moves=trades.filter(measured),peaks=moves.filter(t=>t.plan.mfePct>0);
 const stress=new Map(),pending=exposure(lanes);
 let stressCount=0,net50=0,net100=0;
 for(const t of trades){
  const a=stressTrade(t,50),b=stressTrade(t,100);
  if(a===null||b===null)continue;
  stress.set(t,a);stressCount++;net50+=a;net100+=b;
 }
 const complete=stressCount===trades.length&&Number.isSafeInteger(net50)&&Number.isSafeInteger(net100);
 const debit=sum(trades,t=>t.debit);
 const trained=stressWindow(earlier,stress),tested=stressWindow(later,stress);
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
  holdoutNet:later.length?net(later):null,holdoutCount:later.length,trainCount:earlier.length,
  purgedCount:trades.length-later.length-earlier.length,holdoutDays:unique(later.map(dayOf)),holdoutTokens:unique(later.map(Desk.tokenKey)),
  holdoutStressed50:later.length&&tested?tested.total:null,
  paired:fixed.filter(t=>matches(t,'trailing',through)).length,fixedPairs:fixed.length,trailPairs:trail.length,
  vsFixed:fixed.length?sum(fixed,t=>t.pnl-t.plan.baseline.pnl):null,
  vsTrail:trail.length?sum(trail,t=>t.pnl-t.plan.trailing.pnl):null,
  ...pending,stressCount,debit,stressed50:complete&&stressCount?net50:null,stressed100:complete&&stressCount?net100:null,
  roiPct:debit>0?100*net(trades)/debit:null,stressRoiPct:complete&&debit>0?100*net50/debit:null,
  conservativeNet:complete&&(stressCount||pending.openCount||pending.reserveCount)?net50-pending.openRisk-pending.reserveRisk:null};
 // Rolling robustness diagnostic only. Require evidence in each time slice,
 // including multiple assets and days after the cutoff. Keep risk from
 // unresolved positions visible even if a position predates retained closes.
 const folds=[...earlier,...later];
 const enough=complete&&!pending.openCount&&!pending.reserveCount&&earlier.length>=20&&later.length>=10&&
  unique(folds.map(dayOf))>=7&&unique(folds.map(Desk.tokenKey))>=10&&
  trained?.days>=4&&trained.assets>=5&&tested?.days>=3&&tested.assets>=5;
 result.review=trades.some(t=>t.setup?.paper)?'model':!enough?'insufficient':
  trained.withoutBest>0&&tested.withoutBest>0&&net50>0&&result.withoutBest>0?'review':'weak';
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
 const prior=cache.get(s);
 if(prior&&prior.control===control&&prior.rules===rules&&prior.seed===seed)return prior.result;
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
    ...stats(lanes.flatMap(recent),seed*lanes.length,holdoutFrom,through,lanes)});
  }
 }
 const result={performance,cohorts:cohorts(s.lanes.flatMap(recent),s.version),period:{from:from||null,through:through||null,holdoutFrom:holdoutFrom||null}};
 cache.set(s,{control,rules,seed,result});return result;
}
