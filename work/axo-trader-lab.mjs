/* A forward-only, paper-only experiment. No wallet, signer, swap API or model calls.
   Keep the shared operator ledger separate. An HTTP read never places a paper order. */
import fs from 'node:fs/promises';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';

const minute=60000,day=1440*minute,seed=50000;
export const styles=[
 {key:'scalp',label:'Scalp',target:4,stop:2,minutes:10,description:'Rising 5m and 1h price, at least 1.5× volume pace and 55% buys.'},
 {key:'flip',label:'Dip flip',target:8,stop:4,minutes:45,description:'Down 3–35% in an hour, then a 5m recovery with at least 53% buys.'},
 {key:'break',label:'New breakout',target:12,stop:5,minutes:90,description:'Pool under 72h old, positive 1h trend, at least 2% in 5m and 57% buys.'}
];
const empty=()=>({version:1,startedAt:null,asOf:0,lanes:Desk.CHAIN_IDS.flatMap(chain=>styles.map(s=>({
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
const blocked=r=>r.risk?.excluded||['flagged','blocked','excluded'].includes(r.risk?.status)||r.execution?.status==='restriction';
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
// Cash and costs are integer cents. One-sided impact uses half of reported USD liquidity.
// These estimates are a stressable model, not an actual executable quote.
function cost(cents,p){
 const impact=cents/(p.liquidity*50+cents);
 return Math.ceil(cents*(.003+.003+impact))+5;
}
function exitQuote(open,r,at){
 const p=r?.project;
 if(!usable(r,at)||blocked(r)||p.seenAt<(open.lastMarkAt||open.entryAt)||!(p.transactions?.m5?.sells>0))return null;
 const gross=Math.floor(open.units*p.price*100);
 if(!Number.isSafeInteger(gross)||gross<0||gross>p.liquidity*.5||!(p.volume5>=gross))return null;
 const fee=cost(gross,p);
 return {mark:p.price,markAt:p.seenAt,gross,fee,net:Math.max(0,gross-fee),pnl:Math.max(0,gross-fee)-open.debit};
}
function summary(lane){
 // Validate on the later observations. Require persistence after extra round-trip friction.
 const rows=lane.results.slice(-60),n=rows.length,split=Math.floor(n/2);
 const mean=items=>items.length?items.reduce((s,t)=>s+t.returnPct,0)/items.length:null;
 const train=mean(rows.slice(0,split)),test=mean(rows.slice(split));
 const average=mean(rows),tail=mean(rows.slice(-10));
 const tokens=new Set(rows.map(r=>r.address)).size;
 const days=new Set(rows.map(r=>Math.floor(r.closedAt/day))).size;
 const proven=n>=30&&days>=7&&tokens>=10&&train>0&&test>1&&average>1&&lane.maxDrawdown<10&&
  rows.reduce((v,r)=>v+r.returnPct,0)>Math.max(...rows.map(r=>r.returnPct));
 // Adjust only subsequent paper sizing. Do not select on future results or escalate to live.
 const risk=n>=10&&tail<=0 ? .5 : proven ? 1 : .75;
 return {n,tokens,days,train,test,average,risk,proven:proven&&risk===1};
}
function step(lane,all,rows,at){
 const rule=styles.find(s=>s.key===lane.style);
 if(lane.day!==Math.floor(at/day)){lane.day=Math.floor(at/day);lane.dayStart=lane.cash+(lane.open?.debit||0);}
 const order=lane.order;
 const quoteFor=t=>all.get(JSON.stringify([key(t),t.provider||null]));
 if(lane.open){
  const pos=lane.open,r=quoteFor(pos),q=exitQuote(pos,r,at);
  if(!q){
   if(!pos.missingSince)pos.missingSince=at;
   pos.quote=null;
   if(!pos.exit&&(blocked(r||{})||at>=pos.until))pos.exit={at,reason:blocked(r||{})?'Risk flagged':'Time limit'};
   return;
  }
  pos.missingSince=null;
  pos.quote=q;pos.lastMarkAt=q.markAt;
  if(pos.exit){
   if(q.markAt<=pos.exit.at||q.markAt<=pos.entryAt)return;
   const closed={...identity(pos),rule:rule.label,entryAt:pos.entryAt,signalAt:pos.signalAt,closedAt:q.markAt,
    price:pos.price,exitPrice:q.mark,exitReason:pos.exit.reason,exitSignalAt:pos.exit.at,reason:pos.reason,
    debit:pos.debit,pnl:q.pnl,returnPct:q.pnl/pos.debit*100,costs:pos.fee+Math.min(q.gross,q.fee),checked:pos.checked};
   lane.cash+=q.net;lane.costs+=closed.costs;
   lane.closed++;if(q.pnl>0)lane.wins++;
   lane.results.push(closed);lane.results=lane.results.slice(-120);
   lane.high=Math.max(lane.high,lane.cash);
   lane.maxDrawdown=Math.max(lane.maxDrawdown,100*(lane.high-lane.cash)/lane.high);
   lane.pauseUntil=at+5*minute;lane.open=null;return;
  }
  const pct=q.pnl/pos.debit*100;
  const why=pct<=-rule.stop?'Stop':pct>=rule.target?'Target':at>=pos.until?'Time limit':null;
  if(why)pos.exit={at,reason:why};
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
  const amount=Math.floor(Math.min(order.limit,p.liquidity*.1,p.volume5*.5));
  const fee=cost(amount,p),debit=amount+fee,units=amount/100/p.price;
  if(amount<1000||debit>lane.cash||!positive(units))return skip('Insufficient depth or available cash');
  lane.order=null;
  lane.cash-=debit;
  lane.open={...identity(p),signalAt:order.signalAt,entryAt:p.seenAt,price:p.price,units,debit,fee,
   reason:order.reason,until:p.seenAt+rule.minutes*minute,checked:r.risk?.fresh===true&&r.risk.status==='screened',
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
    count(a.open.debit)&&count(a.open.fee)&&(!a.open.exit||positive(a.open.exit.at))))return false;
 if(a.order&&!(matches(a.order)&&count(a.order.limit)))return false;
 return a.results.every(p=>matches(p)&&positive(p.exitPrice)&&positive(p.closedAt)&&Number.isSafeInteger(p.pnl)&&Number.isFinite(p.returnPct));
}
export function createTraderLab({file=null,enabled=true,now=Date.now}={}){
 let state=empty(),fault=false,busy=false;
 async function load(){
  if(!file||!enabled)return;
  try{
   const saved=JSON.parse(await fs.readFile(file,'utf8'));
   if(saved?.version!==1||!positive(saved.asOf)||!positive(saved.startedAt)||saved.lanes?.length!==state.lanes.length||
    !state.lanes.every((l,i)=>validLane(saved.lanes[i],l)))throw Error('Invalid experiment');
   state=saved;
  }catch(e){if(e.code!=='ENOENT')fault=true;}
 }
 const tracked=()=>state.lanes.flatMap(l=>l.open||l.order?[identity(l.open||l.order)]:[]);
 async function observe(sample,followups=[]){
  const at=now();
  if(!enabled||busy||fault||!Desk.fresh(sample?.asOf,at,2*minute)||at-state.asOf<30000)return;
  busy=true;
  try{
   const next=structuredClone(state),rows=sample.rows.filter(r=>usable(r,at));
   const all=new Map();
   for(const r of [...rows,...followups]){
    if(!usable(r,at))continue;
    const id=JSON.stringify([key(r.project),r.project.provider||null]),previous=all.get(id);
    if(!previous||r.project.seenAt>previous.project.seenAt||r.project.seenAt===previous.project.seenAt&&blocked(r))all.set(id,r);
   }
   next.coverage=Object.fromEntries(Desk.CHAIN_IDS.map(chain=>[chain,rows.filter(r=>r.project.chain===chain).length]));
   next.asOf=at;next.startedAt??=at;
   for(const lane of next.lanes)step(lane,all,rows.filter(r=>r.project.chain===lane.chain),at);
   if(file){
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});
    await fs.rename(file+'.tmp',file);
   }
   state=next;
  }catch{fault=true;}finally{busy=false;}
 }
 function view(){
  const at=now();
  const status=fault?'storage error':!enabled?'paused':!state.asOf?'waiting':!Desk.fresh(state.asOf,at,3*minute)?'dated':'running';
  const lanes=state.lanes.map(l=>{
   const {results,open,...rest}=l;
   const quote=status==='running'&&open?.quote&&Desk.fresh(open.quote.markAt,at,2*minute)?open.quote:null;
   return {...rest,open:open?{...open,quote}:null,stats:summary(l),recent:results.slice(-10).reverse(),
    paused:l.cash+(open?.debit||0)<Math.max(seed*.8,l.dayStart*.95),realized:l.cash+(open?.debit||0)-seed};
  });
  return {version:1,mode:'paper-only',status,asOf:state.asOf,startedAt:state.startedAt,coverage:state.coverage||{},seed,styles,lanes};
 }
 return {observe,load,view,tracked};
}
