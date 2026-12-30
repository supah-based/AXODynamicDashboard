/* Paper exits only. A decision fixes the number of units to sell. A later
   eligible observation supplies the price, even when it gaps through the stop. */
import Sentinel from './axo-sentinel-model.cjs';
import {studySale,validCosts} from './axo-sniper-costs.mjs';
import {eligibleScreen,security} from './axo-sniper-patterns.mjs';
export {studyEntry,studyCosts} from './axo-sniper-costs.mjs';
const minute=60000;
export const whole=1_000_000;
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
export const basis=pos=>pos?Math.round(pos.debit*(pos.plan?.remaining??whole)/whole):0;
export const cost=Sentinel.cost;
const net=(gross,p)=>Math.max(0,gross-cost(gross,p));
const reached=(price,entry,gain)=>price/entry+1e-10>=1+gain/100;
const gainAt=(price,entry)=>(price/entry-1)*100;

export function makePlan(rule,p,evidence,setup={}){
 if(research.has(rule.key))return researchPlan(rule,p,evidence,setup);
 const early=rule.key==='flip'||rule.key==='break'||p.marketCap<=2e6;
 const level=evidence.checked&&evidence.conviction>=75&&evidence.stage==='review'?'extended':
  evidence.checked&&early&&evidence.conviction>=65?'runner':'standard';
 const minutes=level==='extended'?720:level==='runner'?360:rule.minutes;
 return {level,minutes,conviction:evidence.conviction,remaining:whole,received:0,fees:0,legs:[],
  peak:p.price,previous:p.price,previousAt:p.seenAt,fast:false,volatility:clamp((evidence.atr||0)/4,0,15),
  stop:null,trailPct:null,through:0,baseline:null};
}

export function sellQuote(pos,p,parts=pos.plan?.remaining??whole,row={}){
 if(pos.study&&(!Number.isSafeInteger(parts)||parts<=0||parts>(pos.plan?.remaining??whole)))return null;
 const value=pos.units*(parts/whole)*p.price*100;
 // Resolve round-off at an exact cent, without rounding up fractional cents.
 const gross=Math.floor(pos.study?value+value*Number.EPSILON*3:value);
 // Maximum 0.5% of liquidity and 1% of five-minute volume per exit.
 if(!Number.isSafeInteger(gross)||gross<0||gross>p.liquidity*.5||!(p.volume5>=gross))return null;
 const leg=pos.study?studySale(pos,p,gross,row):null;
 if(pos.study&&!leg)return null;
 const proceeds=leg?gross-leg.fee:net(gross,p);
 const basisSold=basis(pos)-Math.round(pos.debit*((pos.plan?.remaining??whole)-parts)/whole);
 return {mark:p.price,markAt:p.seenAt,gross,fee:gross-proceeds,net:proceeds,pnl:proceeds-basisSold,
  ...(leg?{costs:leg.costs,impactPct:leg.impactPct}:{})};
}

// Smallest gross amount that would meet a net cash target at the observed
// pool depth. Rounding happens on every leg, including the network allowance.
function grossFor(target,p){
 if(target<=0)return 0;
 let low=target,high=2*target+20;
 while(low<high){
  const mid=Math.floor((low+high)/2);
  if(net(mid,p)>=target)high=mid;
  else low=mid+1;
 }
 return low;
}
function updateTrail(pos,rule,p){
 const a=pos.plan,runner=a.level!=='standard';
 if(p.seenAt<=a.previousAt)return;
 const elapsed=(p.seenAt-a.previousAt)/minute;
 const delta=gainAt(p.price,a.previous);
 const move=Math.min(25,Math.abs(delta)/Math.sqrt(Math.max(1,elapsed)));
 a.volatility=.65*a.volatility+.35*move;
 a.fast=(reached(p.price,a.previous,10)&&elapsed<=2)||p.changes?.m5>=15;
 a.previous=p.price;a.previousAt=p.seenAt;
 a.peak=Math.max(a.peak,p.price);
 if(!reached(a.peak,pos.price,runner?10:Math.max(3,rule.target/2)))return;
 // A surge tightens the trail. Noise otherwise allows a wider band. Never
 // move the active stop down when volatility or liquidity changes.
 const gap=runner?(a.fast?8:clamp((a.level==='extended'?15:11)+a.volatility,11,24)):
  clamp(rule.stop*.8+a.volatility/2,1.5,rule.stop+1);
 const reserve=Math.max(0,Math.ceil(pos.debit*(runner?1.02:1.005))-a.received);
 const floor=grossFor(reserve,p)/(100*pos.units*(a.remaining/whole));
 const stop=Math.max(a.peak*(1-gap/100),Math.min(floor,a.peak*.995));
 if(stop>(a.stop||0)){a.stop=stop;a.trailPct=gap;}
}

// Freeze the original one-shot target as a same-entry comparison. A matched
// baseline only exists when a subsequent quote for the entire size exists.
export function compareTarget(pos,rule,p,at,row){
 if(pos.study)return matchedStudy(pos,rule,p,at,row);
 const a=pos.plan;
 if(!a||a.level==='standard'||a.baseline?.closedAt)return;
 const original=sellQuote({...pos,plan:undefined},p);
 if(!original)return;
 if(a.baseline){
  if(p.seenAt>a.baseline.at)Object.assign(a.baseline,{closedAt:p.seenAt,pnl:original.pnl});
  return;
 }
 const pct=100*original.pnl/pos.debit;
 if(pct>=rule.target||pct<=-rule.stop||at>=pos.entryAt+rule.minutes*minute)a.baseline={at};
}

function ladder(pos,p,at){
 const a=pos.plan,extended=a.level==='extended';
 if(a.legs.length>=32)return null;
 const pct=gainAt(p.price,pos.price);
 const step=reached(p.price,pos.price,100)?Math.floor((pct+1e-7)/50)*50:
  reached(p.price,pos.price,50)?50:reached(p.price,pos.price,20)?20:
  a.fast&&reached(p.price,pos.price,10)?10:0;
 if(!Number.isSafeInteger(step)||step<=a.through)return null;
 // Each threshold targets a cumulative share of the actual entry debit.
 // After recovery keep trimming the remaining units every additional +50%.
 const [first,second,trim]=a.fast ? [.35,.80,.25] : extended ? [.15,.45,.12] : [.25,.65,.18];
 const goal=step>=100 ? 1 : step===50 ? second : step===20 ? first : .12;
 const due=Math.max(0,Math.ceil(pos.debit*goal)-a.received);
 let parts=Math.ceil(grossFor(due,p)*whole/(100*p.price*pos.units));
 const extra=Math.max(0,(step-Math.max(100,a.through))/50);
 if(extra){
  parts+=Math.ceil(Math.max(0,a.remaining-parts)*(1-(1-trim)**extra));
 }
 if(parts<=0)return null;
 // Never manufacture fills at crossed intermediate levels after a gap.
 parts=Math.min(parts,a.remaining);
 if(parts<1||parts>=a.remaining)return {at,reason:'Ladder complete'};
 return {at,reason:(a.fast?'Fast trim ':'Scale out ')+'+'+step+'%',parts,step,fast:a.fast};
}

export function decideExit(pos,rule,q,p,at,row){
 if(pos.study)return researchExit(pos,rule,q,p,at,row);
 const a=pos.plan;
 const pct=100*((a?.received||0)+q.net-pos.debit)/pos.debit;
 if(a)updateTrail(pos,rule,p);
 if(a?.stop&&q.mark<=a.stop)return {at,reason:'Trailing stop'};
 if(pct<=-rule.stop)return {at,reason:'Stop'};
 if(at>=pos.until)return {at,reason:'Time limit'};
 if(!a||a.level==='standard')return pct>=rule.target?{at,reason:'Target'}:null;
 return ladder(pos,p,at);
}

export function recordTrim(pos,exit,quote){
 const a=pos.plan;
 if(pos.study&&(a.profile!=='quarters'||quote.markAt<=exit.at||exit.at<(a.legs.at(-1)?.at??pos.entryAt)||
    !Number.isSafeInteger(exit.parts)||exit.parts<=0||exit.parts!==(quarters.indexOf(exit.step)+1)*whole/4-(whole-a.remaining)||
    !validCosts(quote.costs,quote.fee)))throw Error('Unconfirmed research trim');
 a.remaining-=exit.parts;
 a.received+=quote.net;
 a.fees+=quote.fee;
 a.through=exit.step;
 a.legs.push({at:quote.markAt,signalAt:exit.at,price:quote.mark,parts:exit.parts,step:exit.step,
  net:quote.net,fee:quote.fee,pnl:quote.pnl,fast:exit.fast,...(pos.study?{costs:quote.costs}:{})});
 if(a.received>=pos.debit&&!a.recoveredAt)a.recoveredAt=quote.markAt;
}

export function validPlan(pos){
 const a=pos.plan;
 if(a===undefined)return !pos.study&&!pos.exit?.parts;
 if(pos.study&&!a?.study)return false;
 const cents=n=>Number.isSafeInteger(n)&&n>=0;
 if(!a||!['standard','runner','extended'].includes(a.level)||!cents(a.conviction)||a.conviction>100||
  !cents(a.remaining)||!a.remaining||a.remaining>whole||!Array.isArray(a.legs)||a.legs.length>32||
  ![a.peak,a.previous,a.previousAt].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(a.volatility)||
  a.stop!==null&&!(a.stop>0&&a.stop<=a.peak))return false;
 if(a.study&&!validResearch(pos,a))return false;
 let left=whole,received=0,fees=0,step=0,at=pos.entryAt;
 for(const leg of a.legs){
  if(!cents(leg.parts)||!leg.parts||!cents(leg.fee)||!cents(leg.net)||!(leg.price>0)||
    leg.pnl!==leg.net-Math.round(pos.debit*left/whole)+Math.round(pos.debit*(left-leg.parts)/whole)||
    !(leg.step>step&&leg.at>leg.signalAt&&leg.signalAt>=at))return false;
  left-=leg.parts;received+=leg.net;fees+=leg.fee;step=leg.step;at=leg.at;
 }
 const exit=pos.exit;
 if(pos.closedAt&&(!cents(pos.finalNet)||pos.pnl!==pos.finalNet+received-pos.debit))return false;
 if(a.baseline?.closedAt&&(!Number.isSafeInteger(a.baseline.pnl)||!(a.baseline.closedAt>a.baseline.at)))return false;
 if(exit?.parts!==undefined&&(!cents(exit.parts)||!exit.parts||exit.parts>=left||!(exit.step>step)))return false;
 return left===a.remaining&&received===a.received&&fees===a.fees&&step===a.through;
}

// Research profiles share accounting and timing with the existing controls.
// Net thresholds include the entry debit, realized trims and the estimated
// cost of selling the entire remaining size on this observation.
const research=new Set(['dip','reclaim','absorb','confirm']);
const quarters=[5,10,20];
const netReturn=(pos,q)=>100*((pos.plan.received+q.net)-pos.debit)/pos.debit;
function researchPlan(rule,p,evidence,setup){
 const runner=rule.runner??(evidence.checked===true&&setup.score>=95);
 const volatility=Number.isFinite(setup.volatility)?setup.volatility:0;
 return {study:true,profile:runner?'quarters':'protected',level:runner?'runner':'standard',minutes:rule.minutes,
  conviction:Math.round(clamp(evidence.conviction??setup.score??0,0,100)),remaining:whole,received:0,fees:0,legs:[],
  peak:p.price,previous:p.price,previousAt:p.seenAt,fast:false,volatility:clamp(volatility,0,15),
  stop:null,trailPct:null,through:0,baseline:null,trailing:null,fullPeakPct:null,
  mfePct:null,maePct:null,protectedPct:null,trailFloor:null,lockPct:null,lastSampleAt:null};
}
export function invalidStudyExit(pos,row,at){
 if(!pos.study||!row)return null;
 const p=row.project,screen=security(row,at);
 if(screen.status==='stale')return 'Security data expired';
 if(!eligibleScreen(screen))return row.execution?.status==='simulated'?'Security check lost':'Sell route unavailable';
 if(Number.isFinite(p?.liquidity)&&p.liquidity<=pos.entryLiquidity*.75||row.activity?.liquidityChange<=-25)return 'Liquidity deterioration';
 return null;
}
function updateResearch(pos,p,q){
 const a=pos.plan;
 if(p.seenAt<=a.lastSampleAt)return;
 const pct=netReturn(pos,q);
 a.mfePct=a.mfePct===null?pct:Math.max(a.mfePct,pct);
 a.maePct=a.maePct===null?pct:Math.min(a.maePct,pct);
 a.lastSampleAt=p.seenAt;
 if(p.seenAt>a.previousAt){
  const elapsed=(p.seenAt-a.previousAt)/minute,delta=gainAt(p.price,a.previous);
  const move=Math.min(25,Math.abs(delta)/Math.sqrt(Math.max(1,elapsed)));
  a.volatility=.65*a.volatility+.35*move;
  a.fast=delta>=10&&elapsed<=2||p.changes?.m5>=15;
  a.previous=p.price;a.previousAt=p.seenAt;a.peak=Math.max(a.peak,p.price);
 }
 const peak=a.mfePct;
 a.lockPct=peak>=16?12:peak>=11?7:peak>=7?3:peak>=4 ? .5 : null;
 if(peak>=5){
  const gap=a.fast?2.5:clamp(2.5+a.volatility*.45,2.5,6);
  // A quiet print after a surge cannot lower a previously armed floor.
  a.trailPct=gap;
  a.trailFloor=Math.max(a.trailFloor??0,peak-gap);
 }
 if(peak>=3)a.protectedPct=Math.max(a.protectedPct??0,.25,a.lockPct??0,a.trailFloor??0);
}
function matchedStudy(pos,rule,p,at,row){
 const a=pos.plan;
 if(p.seenAt<=a.lastSampleAt||p.seenAt>at||at-p.seenAt>2*minute)return;
 const remaining=sellQuote(pos,p,a.remaining,row);
 if(!remaining)return;
 updateResearch(pos,p,remaining);
 // Both controls carry the original size, the original entry debit and the
 // same executable quote requirement. Unpaired paths never become returns.
 const q=sellQuote({...pos,plan:undefined},p,whole,row);
 if(!q||p.seenAt<=pos.entryAt)return;
 compareAlternatives(pos,rule,q,row,at);
}
// The actual position may close before either full-size control. Continue
// their independent timelines without extending its realized or peak record.
export function followAlternative(closed,rule,row,at){
 const a=closed?.plan,p=row?.project;
 if(!closed?.study||!a?.study||!research.has(rule?.key)||!p||!Number.isFinite(at)||
    !Number.isFinite(closed.closedAt)||closed.closedAt<=closed.entryAt||
    a.baseline?.closedAt&&a.trailing?.closedAt||
    !(p.seenAt>Math.max(closed.closedAt,a.alternativeAt??0))||p.seenAt>at||
    at-p.seenAt>2*minute||!eligibleScreen(security(row,at)))return false;
 const costs=closed.entryCosts;
 const fee=['fee','network','impact','slippage','tax'].reduce((sum,k)=>sum+costs?.[k],0);
 const original=closed.debit-fee;
 if(!validCosts(costs,fee)||!Number.isSafeInteger(original)||original<=0||
    !Number.isFinite(closed.price)||closed.price<=0)return false;
 const pos={...closed,units:original/100/closed.price,until:closed.entryAt+rule.minutes*minute};
 const q=sellQuote({...pos,plan:undefined},p,whole,row);
 if(!q)return false;
 compareAlternatives(pos,rule,q,row,at);
 a.alternativeAt=p.seenAt;
 return true;
}
function compareAlternatives(pos,rule,q,row,at){
 const a=pos.plan;
 const pct=100*q.pnl/pos.debit;
 a.fullPeakPct=a.fullPeakPct===null?pct:Math.max(a.fullPeakPct,pct);
 const common=invalidStudyExit(pos,row,at)||(pct<=-rule.stop?'Stop':null);
 for(const id of ['baseline','trailing']){
  const b=a[id];
  if(b){
   if(!b.closedAt&&q.markAt>b.at&&(!pos.setup?.paper||row.execution?.at>b.at&&row.execution.block>pos.setup.paper.block))Object.assign(b,{closedAt:q.markAt,pnl:q.pnl,price:q.mark,fee:q.fee});
   continue;
  }
  const trigger=id==='baseline'?(pct>=rule.target?'Target':null):
   (a.fullPeakPct>=5&&pct<=a.fullPeakPct-3?'Trailing stop':null);
  const reason=common||trigger||(at>=pos.until?'Time limit':null);
  if(reason)a[id]={at,reason};
 }
}
function researchExit(pos,rule,q,p,at,row,pending=false){
 const a=pos.plan,setup=pos.setup||{};
 const critical=invalidStudyExit(pos,row,at);
 if(critical)return {at,reason:critical};
 if(!q||q.markAt!==p.seenAt||p.seenAt>at||at-p.seenAt>2*minute)return null;
 updateResearch(pos,p,q);
 const pct=netReturn(pos,q);
 if(pct<=-rule.stop)return {at,reason:'Stop'};
 const floor=rule.key==='confirm'?setup.resistance:setup.support;
 if(Number.isFinite(floor)&&floor>0&&p.price<floor*.995)return {at,reason:'Structure invalidated'};
 if(a.profile==='protected'&&pct>=rule.target)return {at,reason:'Target'};
 if(a.lockPct!==null&&pct<=a.lockPct)return {at,reason:'Profit lock'};
 if(a.trailFloor!==null&&pct<=a.trailFloor)return {at,reason:'Trailing stop'};
 if(a.mfePct>=3&&pct<=.25)return {at,reason:'Round-trip protection'};
 const elapsed=at-pos.entryAt,tx=p.transactions?.m5;
 if(elapsed>=15*minute&&a.mfePct<.6&&pct<=-.75)return {at,reason:'No follow-through'};
 if(elapsed>=5*minute&&p.changes?.m5<=-1&&tx?.sells>tx?.buys*1.5&&tx.sells>=10)
  return {at,reason:'Momentum faded'};
 if(at>=pos.until)return {at,reason:'Time limit'};
 if(pending||a.profile!=='quarters')return null;
 const steps=quarters.filter(s=>s>a.through&&pct>=s);
 if(!steps.length)return null;
 // Gaps produce a single order at the next observation. Always leave the
 // last original quarter to the trailing exit. Never run the legacy ladder.
 const step=steps.at(-1),parts=steps.length*whole/4;
 return {at,reason:'Quarter ladder +'+step+'%',parts,step,fast:a.fast};
}
export function vetoTrim(pos,rule,q,p,at,row){
 if(!pos.study||!pos.exit?.parts)return null;
 return researchExit(pos,rule,q,p,at,row,true);
}
function validResearch(pos,a){
 const finite=Number.isFinite;
 if(a.alternativeAt!==undefined&&(!finite(a.alternativeAt)||!pos.closedAt||a.alternativeAt<=pos.closedAt))return false;
 if(!['quarters','protected'].includes(a.profile)||a.legs.length>3||
    a.profile==='protected'&&(a.legs.length||pos.exit?.parts)||a.profile==='quarters'&&a.remaining<whole/4)return false;
 for(const k of ['mfePct','maePct','protectedPct','trailFloor','lockPct','fullPeakPct','lastSampleAt'])
  if(a[k]!==null&&!finite(a[k]))return false;
 if((a.mfePct===null)!==(a.maePct===null)||a.mfePct<a.maePct||a.protectedPct!==null&&
   (a.protectedPct<=0||a.protectedPct>a.mfePct))return false;
 for(const b of [a.baseline,a.trailing]){
  if(b!==null&&(!finite(b?.at)||b.at<pos.entryAt||!b.reason||
   b.closedAt!==undefined&&(!Number.isSafeInteger(b.pnl)||!finite(b.closedAt)||b.closedAt<=b.at)))return false;
 }
 let done=0;
 for(const leg of a.legs){
  const index=quarters.indexOf(leg.step)+1;
  if(index<=done||leg.parts!==(index-done)*whole/4||!validCosts(leg.costs,leg.fee))return false;
  done=index;
 }
 if(pos.exit?.parts&&pos.exit.parts!==(quarters.indexOf(pos.exit.step)+1-done)*whole/4)return false;
 return pos.closedAt?validCosts(pos.costBreakdown,pos.costs):
  pos.study===true&&validCosts(pos.entryCosts,pos.fee)&&finite(pos.entryLiquidity)&&pos.entryLiquidity>0;
}
