// Predeclared veto experiments. Decide at confirmation, before the next
// possible entry. Comparisons only remove actual trades, never invent a
// replacement fill or reallocate the released money to another token.
import Desk from './axo-trading-desk-model.cjs';
import {stressTrade} from './axo-sniper-performance.mjs';

const day=86400000,span=28*day,revision='filters-1';
const tests={
 dip:'Higher low after the bounce',
 reclaim:'Hold the first recovery price',
 absorb:'Liquidity holds through the dip',
 confirm:'Broader hourly buyer count'
};
const finite=Number.isFinite,positive=x=>finite(x)&&x>0;
const sum=(list,f)=>list.reduce((v,t)=>v+f(t),0);
const decided=t=>t?.setup?.test?.revision===revision&&t.setup.test.at===t.signalAt&&
 ['keep','skip','unknown'].includes(t.setup.test.vote);
export function verdict(style,first,row,history,at){
 const p=row.project,anchor=first?.anchor;
 const result=(vote,reference=null,current=null)=>({revision,at,vote,reference,current});
 const judge=(ok,a,b)=>result(ok?'keep':'skip',a,b);
 if(!anchor||!positive(first.price)||!(first.at<p.seenAt&&p.seenAt<=at))return result('unknown');
 if(style==='dip'){
  // A distinct second trough after a rise, then a later upward tick.
  const floor=anchor.support;
  if(!positive(floor))return result('unknown');
  const prices=[...history.map(o=>o.price),p.price];
  const start=prices.lastIndexOf(floor);
  if(start<0)return result('unknown');
  for(let i=prices.length-2;i>start;i--){
   const low=prices[i];
   if(prices[i-1]>low&&prices[i+1]>low)
    return judge(low>floor&&p.price>low,floor,low);
  }
  return result('skip',floor);
 }
 if(style==='reclaim'){
  // Keep the original observed reclaim level fixed rather than chasing
  // a moving average that can fall as earlier observations roll off.
  const path=history.filter(h=>h.seenAt>first.at).map(h=>h.price);
  const low=Math.min(p.price,...path);
  return judge(low>=first.price,first.price,low);
 }
 if(style==='absorb'){
  // TVL persistence is a proxy only. Actual two-way checks run separately.
  const window=history.filter(h=>h.seenAt>=first.at-5*60000);
  if(window.length<3||!window.every(h=>positive(h.liquidity))||
   window[0].seenAt>first.at-3*60000||!positive(p.liquidity))return result('unknown');
  const peak=Math.max(...window.filter(h=>h.seenAt<=first.at).map(h=>h.liquidity));
  const low=Math.min(p.liquidity,...window.filter(h=>h.seenAt>=first.at).map(h=>h.liquidity));
  return judge(low>=peak*.97,peak,low);
 }
 if(style==='confirm'){
  const prior=anchor.buyers1,current=row.activity?.buyers1;
  if(![prior,current].every(n=>Number.isSafeInteger(n)&&n>=10))return result('unknown');
  return judge(current>prior,prior,current);
 }
 return result('unknown');
}

// The budget already includes normal costs and distance to stop. Use the
// untrimmed price gap beyond the stop, so costs are not charged twice.
// Never increase size and never use an unresolved position as a sample.
export function stopBuffer(lane,rule,at){
 const losses=lane.results.filter(t=>t.exitReason==='Stop'&&t.closedAt<at&&
   t.entryAt<t.exitSignalAt&&t.exitSignalAt<t.closedAt&&positive(t.price)&&positive(t.exitPrice)&&
   !(t.plan?.legs?.length)).sort((a,b)=>a.closedAt-b.closedAt).slice(-20)
   .map(t=>Math.max(0,100*(1-t.exitPrice/t.price)-rule.stop)).sort((a,b)=>a-b);
 const n=losses.length;
 return {samples:n,points:n<5?0:Math.max(0,Math.ceil(losses[Math.ceil(.8*n)-1]*100-1e-8)/100)};
}

function sample(lanes,style,start,end,now){
 const closed=[],open=[];
 let clipped=false;
 for(const lane of lanes){
  if(lane.closed>lane.results.length&&lane.results[0]?.closedAt>=start)clipped=true;
  const enrolled=t=>decided(t)&&t.signalAt>=start&&t.signalAt<end;
  closed.push(...lane.results.filter(t=>enrolled(t)&&t.closedAt<=now));
  open.push(...[lane.open,...(lane.reserved||[])].filter(enrolled));
 }
 const outcomes=closed.map(t=>({...t,stress:stressTrade(t,50)}));
 const kept=outcomes.filter(t=>t.setup.test.vote!=='skip');
 const skipped=outcomes.filter(t=>t.setup.test.vote==='skip');
 // Missing input is logged and follows the original trade. It cannot
 // improve the filter by excluding losing trades with missing data.
 const unknown=outcomes.filter(t=>t.setup.test.vote==='unknown').length;
 const known=closed.length-unknown;
 const measurable=outcomes.length>0&&outcomes.every(t=>Number.isSafeInteger(t.stress));
 const net=rows=>sum(rows,t=>t.pnl),stress=rows=>sum(rows,t=>t.stress);
 const netAll=closed.length?net(outcomes):null,netFiltered=closed.length?net(kept):null;
 const delta=measurable?stress(kept)-stress(outcomes):null;
 const half=start+span/2;
 const periods=[outcomes.filter(t=>t.signalAt<half),outcomes.filter(t=>t.signalAt>=half)];
 const token=t=>Desk.tokenKey(t),date=t=>Math.floor(t.signalAt/day);
 const positiveBoth=measurable&&periods.every(rows=>{
  const selected=rows.filter(t=>t.setup.test.vote!=='skip');
  return selected.length>=5&&stress(selected)>0&&stress(selected)>stress(rows);
 });
 const survives=key=>{
  const groups=new Map();
  for(const t of skipped)groups.set(key(t),(groups.get(key(t))||0)-t.stress);
  return delta>Math.max(0,...groups.values());
 };
 const judged=outcomes.filter(t=>t.setup.test.vote!=='unknown');
 const tokens=new Set(judged.map(token)).size,days=new Set(judged.map(date)).size;
 const status=clipped?'truncated':now<end?'collecting':open.length?'unresolved':
  !measurable||known<30||skipped.length<10||known-skipped.length<10||tokens<10||days<7||unknown>closed.length*.2?
   'insufficient':positiveBoth&&survives(token)&&survives(date)?'repeat':'weak';
 return {style,label:tests[style],closed:closed.length,open:open.length,skipped:skipped.length,unknown,days,tokens,
  net:netAll,filtered:netFiltered,stressDelta:delta,stressFiltered:measurable?stress(kept):null,status};
}

export function experiments(s){
 // An exact-pool exit may arrive between two broad scans.
 const origin=s.testStart,now=Math.max(s.asOf,...s.lanes.map(l=>l.results.at(-1)?.closedAt||0));
 if(!Number.isSafeInteger(origin)||origin<=0||origin>now)return [];
 const current=origin+Math.floor((now-origin)/span)*span;
 const rounds=[];
 for(const start of [current,current-span].filter(t=>t>=origin)){
  const end=start+span,results=[];
  for(const style of Object.keys(tests)){
   const group=s.lanes.filter(l=>l.style===style);
   for(const chain of ['',...Desk.CHAIN_IDS]){
    const lanes=group.filter(l=>!chain||l.chain===chain);
    if(lanes.length)results.push({chain,...sample(lanes,style,start,end,now)});
   }
  }
  rounds.push({revision,start,end,results});
 }
 return rounds;
}
