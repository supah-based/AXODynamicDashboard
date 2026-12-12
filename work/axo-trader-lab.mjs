/* A forward-only, paper-only experiment. No wallet, signer, swap API or model calls.
   Keep the shared operator ledger separate. An HTTP read never places a paper order. */
import fs from 'node:fs/promises';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';
import {entryEvidence} from './axo-signal-book.mjs';
import {basis,cost,makePlan,compareTarget,decideExit,sellQuote,recordTrim,validPlan} from './axo-trader-exits.mjs';

const minute=60000,day=1440*minute,seed=50000;
export const styles=[
 {key:'scalp',label:'Scalp',target:4,stop:2,minutes:10,description:'Rising 5m and 1h price, at least 1.5× volume pace and 55% buys.'},
 {key:'flip',label:'Dip flip',target:8,stop:4,minutes:45,description:'Down 3–35% in an hour, then a 5m recovery with at least 53% buys.'},
 {key:'break',label:'New breakout',target:12,stop:5,minutes:90,description:'Pool under 72h old, positive 1h trend, at least 2% in 5m and 57% buys.'}
];
const empty=()=>({version:2,startedAt:null,asOf:0,lanes:Desk.CHAIN_IDS.flatMap(chain=>styles.map(s=>({
 chain,style:s.key,cash:seed,high:seed,maxDrawdown:0,closed:0,wins:0,costs:0,day:null,dayStart:seed,
 pauseUntil:0,open:null,order:null,results:[],missed:0,flags:0
})))});
const key=p=>Desk.poolKey(p);
const fresh=(p,at)=>Desk.fresh(p.seenAt,at,2*minute);
const positive=n=>Number.isFinite(n)&&n>0;
const identity=p=>({chain:p.chain,address:p.address,pair:p.pair||p.pool,provider:p.provider||null,symbol:String(p.symbol||p.name||'Token').slice(0,40)});
function usable(r,at){
 const p=r?.project;
 if(!p||!Desk.CHAIN_IDS.includes(p.chain)||p.observationStatus==='stale'||r.quality!=='current'||!fresh(p,at)||!positive(p.price)||!positive(p.liquidity))return false;
 try{return !!Stream.exact(p,true);}catch{return false;}
}
const blocked=r=>r.risk?.excluded||['flagged','blocked','excluded','warning'].includes(r.risk?.status)||r.execution?.status==='restriction';
function candidate(r,style,at){
 const p=r.project,t=p.transactions?.m5,d=p.changes?.m5,h=p.change1;
 if(blocked(r)||r.promoted||!Assets.isSuggestedProject(p)||!positive(p.marketCap)||p.marketCap>25e6||
    p.liquidity<50000||!(p.volume5>=2000)||!(t?.buys>0&&t.sells>0)||t.buys+t.sells<20||
    !Number.isFinite(d)||!Number.isFinite(h)||d<.5||d>20||h>=100)return null;
 const share=t.buys/(t.buys+t.sells),pace=r.activity?.pace;
 if(style==='scalp'&&!(h>0&&d<=12&&share>=.55&&pace>=1.5))return null;
 if(style==='flip'&&!(h<=-3&&h>=-35&&share>=.53))return null;
 if(style==='break'&&!(h>=2&&d>=2&&share>=.57&&Desk.fresh(p.createdAt,at,72*60*minute)))return null;
 return {row:r,score:Math.min(d,8)+share*20+Math.min(pace||0,5)+Math.log1p(p.volume5),
  reason:'5m +'+d.toFixed(1)+'% · 1h '+h.toFixed(1)+'% · '+Math.round(share*100)+'% buys'};
}
function exitQuote(open,r,at){
 const p=r?.project;
 if(!usable(r,at)||blocked(r)||p.seenAt<(open.lastMarkAt||open.entryAt)||!(p.transactions?.m5?.sells>0))return null;
 return sellQuote(open,p);
}
function summary(lane){
 // Validate on the later observations. Require persistence after extra round-trip friction.
 const rows=lane.results.filter(t=>t.plan).slice(-60),n=rows.length,split=Math.floor(n/2);
 const mean=items=>items.length?items.reduce((s,t)=>s+t.returnPct,0)/items.length:null;
 const train=mean(rows.slice(0,split)),test=mean(rows.slice(split));
 const average=mean(rows),tail=mean(rows.slice(-10));
 const tokens=new Set(rows.map(r=>r.address)).size;
 const days=new Set(rows.map(r=>Math.floor(r.closedAt/day))).size;
 const proven=n>=30&&days>=7&&tokens>=10&&train>0&&test>1&&average>1&&lane.maxDrawdown<10&&
  rows.reduce((v,r)=>v+r.returnPct,0)>Math.max(...rows.map(r=>r.returnPct));
 // Adjust only subsequent paper sizing. Do not select on future results or escalate to live.
 const risk=n>=10&&tail<=0 ? .5 : proven ? 1 : .75;
 const runners=rows.filter(t=>t.plan.level!=='standard'),paired=runners.filter(t=>t.plan.baseline?.closedAt);
 const lift=paired.reduce((sum,t)=>sum+t.pnl-t.plan.baseline.pnl,0);
 return {n,tokens,days,train,test,average,risk,proven:proven&&risk===1,runners:runners.length,paired:paired.length,lift};
}
function trackDrawdown(lane){
 const realized=lane.cash+basis(lane.open);
 lane.high=Math.max(lane.high,realized);
 lane.maxDrawdown=Math.max(lane.maxDrawdown,100*(lane.high-realized)/lane.high);
}
function step(lane,all,rows,at,assessEntry){
 const rule=styles.find(s=>s.key===lane.style);
 if(lane.day!==Math.floor(at/day)){lane.day=Math.floor(at/day);lane.dayStart=lane.cash+basis(lane.open);}
 const order=lane.order;
 const quoteFor=t=>all.get(JSON.stringify([key(t),t.provider||null]));
 if(lane.open){
  const pos=lane.open,r=quoteFor(pos),q=exitQuote(pos,r,at);
  if(!q){
   if(!pos.missingSince)pos.missingSince=at;
   pos.quote=null;
   if((!pos.exit||pos.exit.parts)&&(blocked(r||{})||at>=pos.until))pos.exit={at,reason:blocked(r||{})?'Risk flagged':'Time limit'};
   return;
  }
  pos.missingSince=null;
  pos.quote=q;pos.lastMarkAt=q.markAt;
  compareTarget(pos,rule,r.project,at);
  if(pos.exit){
   if(q.markAt<=pos.exit.at||q.markAt<=pos.entryAt)return;
   if(pos.exit.parts){
    const fill=sellQuote(pos,r.project,pos.exit.parts);
    if(!fill)return;
    recordTrim(pos,pos.exit,fill);
    lane.cash+=fill.net;
    trackDrawdown(lane);
    pos.quote=sellQuote(pos,r.project);
    pos.exit=decideExit(pos,rule,pos.quote,r.project,at);
    return;
   }
   const pnl=(pos.plan?.received||0)+q.net-pos.debit;
   const closed={...identity(pos),rule:rule.label,entryAt:pos.entryAt,signalAt:pos.signalAt,closedAt:q.markAt,
    price:pos.price,exitPrice:q.mark,exitReason:pos.exit.reason,exitSignalAt:pos.exit.at,reason:pos.reason,
    debit:pos.debit,pnl,returnPct:pnl/pos.debit*100,costs:pos.fee+(pos.plan?.fees||0)+q.fee,checked:pos.checked,
    ...(pos.plan?{plan:pos.plan}:{}),finalNet:q.net,finalFee:q.fee};
   lane.cash+=q.net;lane.costs+=closed.costs;
   lane.closed++;if(pnl>0)lane.wins++;
   lane.results.push(closed);lane.results=lane.results.slice(-120);
   lane.pauseUntil=at+5*minute;lane.open=null;trackDrawdown(lane);return;
  }
  pos.exit=decideExit(pos,rule,q,r.project,at);
  return;
 }
 if(order){
  const r=quoteFor(order),p=r?.project;
  const skip=reason=>{
   lane.lastMiss={...identity(order),at,reason};lane.order=null;lane.missed++;
  };
  if(r&&blocked(r))return skip('Risk restriction');
  if(at-order.signalAt>3*minute)return skip('No qualifying quote within 3m');
  if(!p||p.seenAt<=order.signalAt)return;
  if(p.price>order.price*1.03)return skip('Price ran above the 3% entry limit');
  if(!candidate(r,lane.style,at))return skip('Momentum or liquidity no longer qualifies');
  const evidence=assessEntry(r,at);
  if(!evidence)return skip('Entry evidence rejected');
  const plan=makePlan(rule,p,evidence);
  const amount=Math.floor(Math.min(order.limit,p.liquidity*.1,p.volume5*.5));
  const fee=cost(amount,p),debit=amount+fee,units=amount/100/p.price;
  if(amount<1000||debit>lane.cash||!positive(units))return skip('Insufficient depth or available cash');
  lane.order=null;
  lane.cash-=debit;
  lane.open={...identity(p),signalAt:order.signalAt,entryAt:p.seenAt,price:p.price,units,debit,fee,
   reason:order.reason,until:p.seenAt+plan.minutes*minute,checked:evidence.checked,plan,
   exit:null,quote:null,missingSince:null};
  lane.open.quote=exitQuote(lane.open,r,at);
  return;
 }
 if(at<lane.pauseUntil||lane.cash<lane.dayStart*.95||lane.cash<seed*.8)return;
 const best=rows.map(r=>candidate(r,lane.style,at)).filter(Boolean).sort((a,b)=>b.score-a.score)[0];
 if(!best)return;
 const p=best.row.project;
 if(p.seenAt<=lane.lastObservation)return;
 lane.lastObservation=p.seenAt;
 lane.flags++;
 lane.order={...identity(p),signalAt:at,price:p.price,reason:best.reason,limit:Math.floor(Math.min(5000,lane.cash*.1)*summary(lane).risk)};
}
function validLane(a,l){
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const matches=p=>p?.chain===l.chain&&!!Stream.exact(p,true)&&positive(p.price)&&positive(p.signalAt);
 if(a?.chain!==l.chain||a.style!==l.style||!Array.isArray(a.results)||a.order&&a.open)return false;
 if(![a.cash,a.high,a.costs,a.closed,a.wins,a.missed,a.flags,a.dayStart,a.pauseUntil].every(count)||
    a.high<seed||a.wins>a.closed||a.results.length!==Math.min(a.closed,120)||!Number.isFinite(a.maxDrawdown))return false;
 if(a.open&&!(matches(a.open)&&positive(a.open.entryAt)&&positive(a.open.until)&&positive(a.open.units)&&
    count(a.open.debit)&&count(a.open.fee)&&(!a.open.exit||positive(a.open.exit.at))&&validPlan(a.open)))return false;
 if(a.order&&!(matches(a.order)&&count(a.order.limit)))return false;
 return a.results.every(p=>matches(p)&&positive(p.exitPrice)&&positive(p.closedAt)&&Number.isSafeInteger(p.pnl)&&Number.isFinite(p.returnPct)&&validPlan(p));
}
export function createTraderLab({file=null,legacyFile=null,enabled=true,now=Date.now,assessEntry=entryEvidence}={}){
 let state=empty(),fault=false,busy=false;
 async function load(){
  if(!file||!enabled)return;
  try{
   let raw;
   try{raw=await fs.readFile(file,'utf8');}catch(e){
    if(e.code!=='ENOENT'||!legacyFile)throw e;
    raw=await fs.readFile(legacyFile,'utf8');
   }
   const saved=JSON.parse(raw);
   if(![1,2].includes(saved?.version)||!positive(saved.asOf)||!positive(saved.startedAt)||saved.lanes?.length!==state.lanes.length||
    !state.lanes.every((l,i)=>validLane(saved.lanes[i],l)))throw Error('Invalid experiment');
   state={...saved,version:2};
  }catch(e){if(e.code!=='ENOENT')fault=true;}
 }
 const tracked=(heldOnly=false)=>state.lanes.flatMap(l=>{
  const t=l.open||(!heldOnly&&l.order);
  return t?[identity(t)]:[];
 });
 async function observe(sample,followups=[],heldOnly=false){
  const at=now();
  if(!enabled||busy||fault||!Desk.fresh(sample?.asOf,at,2*minute)||at-state.asOf<(heldOnly?5000:30000))return;
  busy=true;
  try{
   const next=structuredClone(state),rows=sample.rows.filter(r=>usable(r,at));
   const all=new Map();
   for(const r of [...rows,...followups]){
    if(!usable(r,at))continue;
    const id=JSON.stringify([key(r.project),r.project.provider||null]),previous=all.get(id);
    if(!previous||r.project.seenAt>previous.project.seenAt||r.project.seenAt===previous.project.seenAt&&blocked(r))all.set(id,r);
   }
   if(heldOnly){
    // Between broad scans only advance an existing position when an independent
    // observation arrived. Never open another order or change the scan clock.
    let updated=false;
    for(const lane of next.lanes){
     const pos=lane.open;
     if(!pos)continue;
     const r=all.get(JSON.stringify([key(pos),pos.provider||null]));
     if(!r||r.project.seenAt<=(pos.lastCheckAt||pos.lastMarkAt||pos.entryAt))continue;
     pos.lastCheckAt=r.project.seenAt;
     step(lane,all,[],at,assessEntry);
     updated=true;
    }
    if(!updated)return;
   }else{
    next.coverage=Object.fromEntries(Desk.CHAIN_IDS.map(chain=>[chain,rows.filter(r=>r.project.chain===chain).length]));
    next.asOf=at;next.startedAt??=at;
    for(const lane of next.lanes)step(lane,all,rows.filter(r=>r.project.chain===lane.chain),at,assessEntry);
   }
   if(file){
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});
    await fs.rename(file+'.tmp',file);
   }
   state=next;
  }catch(error){
   fault=true;
   console.warn('AXO paper scan halted',error.code||error.name);
  }finally{busy=false;}
 }
 function view(){
  const at=now();
  const status=fault?'storage error':!enabled?'paused':!state.asOf?'waiting':!Desk.fresh(state.asOf,at,3*minute)?'dated':'running';
  const lanes=state.lanes.map(l=>{
   const {results,open,...rest}=l;
   const quote=status==='running'&&open?.quote&&Desk.fresh(open.quote.markAt,at,2*minute)?open.quote:null;
   const realized=l.cash+basis(open)-seed;
   return {...rest,open:open?{...open,quote,basis:basis(open)}:null,stats:summary(l),recent:results.slice(-10).reverse(),
    paused:seed+realized<Math.max(seed*.8,l.dayStart*.95),realized};
  });
  return {version:state.version,mode:'paper-only',status,asOf:state.asOf,startedAt:state.startedAt,coverage:state.coverage||{},seed,styles,lanes};
 }
 const monitor=rows=>observe({asOf:now(),rows:[]},rows,true);
 return {observe,load,view,tracked,monitor};
}
