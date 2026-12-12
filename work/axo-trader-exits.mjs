/* Paper exits only. A decision fixes the number of units to sell. A later
   eligible observation supplies the price, even when it gaps through the stop. */
const minute=60000;
export const whole=1_000_000;
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
export const basis=pos=>pos?Math.round(pos.debit*(pos.plan?.remaining??whole)/whole):0;
export const cost=(cents,p)=>Math.ceil(cents*(.006+cents/(p.liquidity*50+cents)))+5;
const net=(gross,p)=>Math.max(0,gross-cost(gross,p));
const reached=(price,entry,gain)=>price/entry+1e-10>=1+gain/100;
const gainAt=(price,entry)=>(price/entry-1)*100;

export function makePlan(rule,p,evidence){
 const early=rule.key==='flip'||rule.key==='break'||p.marketCap<=2e6;
 const level=evidence.checked&&evidence.conviction>=75&&evidence.stage==='review'?'extended':
  evidence.checked&&early&&evidence.conviction>=65?'runner':'standard';
 const minutes=level==='extended'?720:level==='runner'?360:rule.minutes;
 return {level,minutes,conviction:evidence.conviction,remaining:whole,received:0,fees:0,legs:[],
  peak:p.price,previous:p.price,previousAt:p.seenAt,fast:false,volatility:clamp((evidence.atr||0)/4,0,15),
  stop:null,trailPct:null,through:0,baseline:null};
}

export function sellQuote(pos,p,parts=pos.plan?.remaining??whole){
 const gross=Math.floor(pos.units*(parts/whole)*p.price*100);
 // Maximum 0.5% of liquidity and 1% of five-minute volume per exit.
 if(!Number.isSafeInteger(gross)||gross<0||gross>p.liquidity*.5||!(p.volume5>=gross))return null;
 const proceeds=net(gross,p);
 const basisSold=basis(pos)-Math.round(pos.debit*((pos.plan?.remaining??whole)-parts)/whole);
 return {mark:p.price,markAt:p.seenAt,gross,fee:gross-proceeds,net:proceeds,pnl:proceeds-basisSold};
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
export function compareTarget(pos,rule,p,at){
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

export function decideExit(pos,rule,q,p,at){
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
 a.remaining-=exit.parts;
 a.received+=quote.net;
 a.fees+=quote.fee;
 a.through=exit.step;
 a.legs.push({at:quote.markAt,signalAt:exit.at,price:quote.mark,parts:exit.parts,step:exit.step,
  net:quote.net,fee:quote.fee,pnl:quote.pnl,fast:exit.fast});
 if(a.received>=pos.debit&&!a.recoveredAt)a.recoveredAt=quote.markAt;
}

export function validPlan(pos){
 const a=pos.plan;
 if(a===undefined)return !pos.exit?.parts;
 const cents=n=>Number.isSafeInteger(n)&&n>=0;
 if(!a||!['standard','runner','extended'].includes(a.level)||!cents(a.conviction)||a.conviction>100||
  !cents(a.remaining)||!a.remaining||a.remaining>whole||!Array.isArray(a.legs)||a.legs.length>32||
  ![a.peak,a.previous,a.previousAt].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(a.volatility)||
  a.stop!==null&&!(a.stop>0&&a.stop<=a.peak))return false;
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
