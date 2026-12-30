/* A forward-only, paper-only experiment. No wallet, signer, swap API or model calls.
   Keep the shared operator ledger separate. An HTTP read never places a paper order. */
import fs from 'node:fs/promises';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';
import {entryEvidence} from './axo-signal-book.mjs';
import {basis,cost,makePlan,compareTarget,decideExit,sellQuote,recordTrim,validPlan,studyCosts,vetoTrim,invalidStudyExit} from './axo-trader-exits.mjs';
import {rules,security,eligibleScreen} from './axo-sniper-patterns.mjs';
import {newStudy,validStudy,researchQuotes,studyView,scanStudy,targets,policy,refreshStudy} from './axo-sniper-research.mjs';

const minute=60000,day=1440*minute,seed=50000;
export const styles=[
 {key:'scalp',label:'Scalp',target:4,stop:2,minutes:10,description:'Rising 5m and 1h price, at least 1.5× volume pace and 55% buys.'},
 {key:'flip',label:'Dip flip',target:8,stop:4,minutes:45,description:'Down 3–35% in an hour, then a 5m recovery with at least 53% buys.'},
 {key:'break',label:'New breakout',target:12,stop:5,minutes:90,description:'Pool under 72h old, positive 1h trend, at least 2% in 5m and 57% buys.'}
];
const accounts=(rules,study=false)=>Desk.CHAIN_IDS.flatMap(chain=>rules.map(s=>({
 ...(study?{study:true}:{}),
 chain,style:s.key,cash:seed,high:seed,maxDrawdown:0,closed:0,wins:0,costs:0,day:null,dayStart:seed,
 pauseUntil:0,open:null,order:null,results:[],missed:0,flags:0
 })));
const empty=()=>({version:2,startedAt:null,asOf:0,lanes:accounts(styles),study:newStudy(accounts(rules,true))});
const ruleFor=lane=>(lane.study?rules:styles).find(s=>s.key===lane.style);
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
// Entry screens are evaluated on both the signal and the later fill. "Target"
// is a rule threshold, not a forecast of the return on this token.
const reserveHours=6,reserveDelay=reserveHours*60*minute;
function candidate(r,rule,at,limit,stats,cooldown,assessEntry){
 const p=r.project,t=p.transactions?.m5,d=p.changes?.m5,h=p.change1,style=rule.key;
 if(blocked(r))return 'Risk restriction';
 if(r.promoted||!Assets.isSuggestedProject(p))return 'Promotion or excluded asset';
 if(!positive(p.marketCap))return 'Missing market cap';
 if(p.marketCap>25e6)return 'Market cap above $25M';
 if(p.liquidity<50000)return 'Liquidity below $50k';
 if(!(p.volume5>=2000))return '5m volume missing or below $2k';
 if(!(t?.buys>0&&t.sells>0)||t.buys+t.sells<20)return 'Need 20 two-sided trades in 5m';
 if(!Number.isFinite(d)||!Number.isFinite(h))return 'Missing 5m or 1h move';
 if(d<.5||d>20||h>=100||p.change24>=300)return 'Outside price window';
 if(r.activity?.liquidityChange<=-25||r.holders?.concentration?.share>=.5)return 'Depth or concentration risk';
 const share=t.buys/(t.buys+t.sells),pace=r.activity?.pace;
 if(style==='scalp'&&!(h>0&&d<=12&&share>=.55&&pace>=1.5))return 'No scalp pattern';
 if(style==='flip'&&!(h<=-3&&h>=-35&&share>=.53))return 'No dip recovery';
 if(style==='break'&&!(h>=2&&d>=2&&share>=.57&&Desk.fresh(p.createdAt,at,72*60*minute)))return 'No young breakout';
 if(cooldown.has(Desk.tokenKey(p)))return 'Token cooling or awaiting recovery';
 const amount=Math.floor(Math.min(limit,p.liquidity*.1,p.volume5*.5));
 if(amount<1000)return 'Insufficient size';
 const fee=cost(amount,p),friction=200*fee/(amount+fee);
 if(!(friction<Math.min(rule.stop,rule.target/2)))return 'Round trip too expensive';
 const evidence=assessEntry(r,at);
 if(!evidence||evidence.expiresAt<=at)return 'Entry evidence rejected';
 if(stats.risk<=.5&&(!evidence.checked||share<.6||t.buys+t.sells<25))return 'Need stronger screened activity';
 const score=Math.min(d,8)+share*20+Math.min(pace||0,5)+Math.log1p(p.volume5)+
  evidence.conviction*.1+(evidence.checked?3:0)+(r.activity?.sustained?2:0)-friction*3;
 return {row:r,score,amount,fee,evidence,friction,
  reason:'5m +'+d.toFixed(1)+'% · 1h '+h.toFixed(1)+'% · '+Math.round(share*100)+'% buys · '+friction.toFixed(2)+'% est. costs'};
}
// Repeated losses apply to the token on the chain, including alternate pools.
// Keep the strategies independent for ordinary misses outside of that window.
function cooling(lanes,at){
 const out=new Set(),losses=new Map();
 for(const l of lanes){
  for(const p of l.reserved||[])out.add(Desk.tokenKey(p));
  for(const t of l.results){
   if(t.pnl>=0||!Desk.fresh(t.closedAt,at,6*day))continue;
   const token=Desk.tokenKey(t);
   const times=losses.get(token)||[];
   times.push(t.closedAt);losses.set(token,times);
  }
  for(const miss of l.recentMisses||[])if(Desk.fresh(miss.at,at,10*minute))out.add(Desk.tokenKey(miss));
 }
 for(const [token,times] of losses){
  times.sort((a,b)=>b-a);
  if(at-times[0]<day/4||times.length>=2&&times[0]-times[1]<=3*day&&at-times[0]<3*day)out.add(token);
 }
 return out;
}
const addReason=(counts,reason)=>{counts[reason]=(counts[reason]||0)+1;};
const topReason=counts=>Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]||'No pools in sample';
function scanChain(lanes,raw,all,at,assessEntry){
 const cooldown=cooling(lanes,at);
 const seen=raw.length,rows=[...new Set(raw.filter(r=>usable(r,at)).map(r=>all.get(quoteKey(r.project))))];
 const fresh=rows.length,counts=()=>fresh<seen?{'Stale or incomplete quote':seen-fresh}:{};
 const rejections=counts(),accepted=new Set(),scans=[];
 for(const lane of lanes){
  const rule=styles.find(s=>s.key===lane.style),stats=summary(lane);
  const limit=Math.floor(Math.min(5000,lane.cash*.1)*stats.risk);
  const reasons=counts(),picks=new Map();
  for(const row of rows){
   const item=candidate(row,rule,at,limit,stats,cooldown,assessEntry);
   if(typeof item==='string')addReason(reasons,item);
   else accepted.add(row);
   picks.set(row,item);
  }
  const eligible=[...picks.values()].filter(i=>typeof i!=='string').sort((a,b)=>b.score-a.score);
  const best=eligible.find(i=>!lane.lastObservation||i.row.project.seenAt>lane.lastObservation);
  const reason=lane.open?'Managing position':lane.order?'Awaiting a later quote':
   paused(lane,at)?'Risk pause':best?'Entry candidate':eligible.length?'Awaiting newer observation':topReason(reasons);
  lane.scan={at,seen,fresh,qualified:eligible.length,reason,rejections:reasons};
  scans.push({lane,limit,stats,best,picks,cooldown});
 }
 for(const row of rows)if(!accepted.has(row)){
  const why=scans.map(s=>s.picks.get(row));
  addReason(rejections,why.every(s=>s.startsWith('No '))?'No matching pattern':why.find(s=>!s.startsWith('No '))||why[0]);
 }
 const qualified=new Set([...accepted].map(r=>Desk.tokenKey(r.project))).size;
 const reason=qualified?(scans.find(s=>s.lane.scan.reason==='Entry candidate')||scans.find(s=>s.best))?.lane.scan.reason||'Awaiting newer observation':topReason(rejections);
 return {scans,diagnostic:{at,seen,fresh,qualified,reason,rejections}};
}
const quoteKey=p=>JSON.stringify([key(p),p.provider||null]);
const paused=(lane,at)=>at<lane.pauseUntil||lane.cash<lane.dayStart*.95||lane.cash<seed*.8;
function exitQuote(open,r,at){
 const p=r?.project;
 if(!usable(r,at)||blocked(r)||p.seenAt<(open.lastMarkAt||open.entryAt)||!(p.transactions?.m5?.sells>0))return null;
 if(open.study&&!eligibleScreen(security(r,at)))return null;
 return sellQuote(open,p,undefined,r);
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
 const fills=lane.closed+Number(!!lane.open)+(lane.reserved?.length||0),attempts=fills+lane.missed;
 const fillRate=attempts?fills/attempts:null,hitRate=n?rows.filter(t=>t.pnl>0).length/n:null;
 const net=rows.reduce((s,t)=>s+t.pnl,0),recent=rows.slice(-10).reduce((s,t)=>s+t.pnl,0);
 const reason=lane.reserved?.length?'Unpriced position':n>=10&&(tail<=0||recent<=0)?'Weak last 10 after costs':
  attempts>=20&&fillRate<.25?'Low fill reliability':'';
 const risk=reason ? .5 : proven ? 1 : .75;
 const sizingReason=reason||(proven?'Validated across samples':'Building evidence');
 const runners=rows.filter(t=>t.plan.level!=='standard'),paired=runners.filter(t=>t.plan.baseline?.closedAt);
 const lift=paired.reduce((sum,t)=>sum+t.pnl-t.plan.baseline.pnl,0);
 return {n,tokens,days,train,test,average,risk,sizingReason,fillRate,hitRate,net,proven:proven&&risk===1,runners:runners.length,paired:paired.length,lift};
}
function trackDrawdown(lane){
 const realized=lane.cash+basis(lane.open);
 lane.high=Math.max(lane.high,realized);
 lane.maxDrawdown=Math.max(lane.maxDrawdown,100*(lane.high-realized)/lane.high);
}
function startDay(lane,at){
 if(lane.day!==Math.floor(at/day)){lane.day=Math.floor(at/day);lane.dayStart=lane.cash+basis(lane.open);}
}
function finish(lane,pos,q,rule,at){
 const pnl=(pos.plan?.received||0)+q.net-pos.debit;
 const closed={...identity(pos),rule:rule.label,entryAt:pos.entryAt,signalAt:pos.signalAt,closedAt:q.markAt,
  price:pos.price,exitPrice:q.mark,exitReason:pos.exit.reason,exitSignalAt:pos.exit.at,reason:pos.reason,
  debit:pos.debit,pnl,returnPct:pnl/pos.debit*100,costs:pos.fee+(pos.plan?.fees||0)+q.fee,checked:pos.checked,
  ...(pos.plan?{plan:pos.plan}:{}),finalNet:q.net,finalFee:q.fee};
 if(pos.study){
  const {version,setup,firstAt,confirmedAt,entryLiquidity,entryCosts,sellTax}=pos;
  Object.assign(closed,{study:true,version,setup,firstAt,confirmedAt,entryLiquidity,entryCosts,sellTax,costBreakdown:studyCosts(pos,q)});
 }
 if(pos.reservedAt){
  closed.reservedAt=pos.reservedAt;closed.recoveredAt=q.markAt;
  lane.recovered=(lane.recovered||0)+1;
  lane.recoveryNet=(lane.recoveryNet||0)+q.net;
 }else lane.open=null;
 lane.cash+=q.net;lane.costs+=closed.costs;
 lane.closed++;if(pnl>0)lane.wins++;
 lane.results.push(closed);lane.results=lane.results.slice(-120);
 lane.pauseUntil=Math.max(lane.pauseUntil,at+5*minute);trackDrawdown(lane);
}
const overdue=(pos,at)=>at-Math.max(pos.lastMarkAt||pos.quote?.markAt||pos.entryAt,
 Math.min(pos.exit&&!pos.exit.parts?pos.exit.at:Infinity,pos.until))>=reserveDelay;
// The full entry was debited on fill. Removing remaining basis marks the
// unpriced position at zero, without fabricating a sale or changing cash.
function quarantine(lane,pos,at){
 pos.reservedAt=at;
 (lane.reserved??=[]).push(pos);
 lane.open=null;lane.pauseUntil=Math.max(lane.pauseUntil,at+5*minute);
 trackDrawdown(lane);
}
function recover(lane,all,at){
 if(!lane.reserved?.length)return false;
 const count=lane.reserved.length;
 lane.reserved=lane.reserved.filter(pos=>{
  const q=exitQuote(pos,all.get(quoteKey(pos)),at);
  if(!q||q.markAt<=Math.max(pos.reservedAt,pos.exit.at,pos.entryAt))return true;
  startDay(lane,at);
  const rule=ruleFor(lane),r=all.get(quoteKey(pos));
  if(pos.study)compareTarget(pos,rule,r.project,at,r);
  finish(lane,pos,q,rule,at);
  return false;
 });
 return lane.reserved.length<count;
}
function step(lane,all,at,assessEntry,scan){
 const rule=ruleFor(lane);
 startDay(lane,at);
 const order=lane.order;
 const quoteFor=t=>all.get(quoteKey(t));
 if(lane.open){
  const pos=lane.open,r=quoteFor(pos),q=exitQuote(pos,r,at);
  if(!q){
   if(!pos.missingSince)pos.missingSince=at;
   pos.quote=null;
   const lost=pos.study&&r?(invalidStudyExit(pos,r,at)||(!eligibleScreen(security(r,at))?'Security evidence lost':null)):null;
   if((!pos.exit||pos.exit.parts)&&(lost||blocked(r||{})||at>=pos.until))pos.exit={at,reason:lost||(blocked(r||{})?'Risk flagged':'Time limit')};
   if(pos.exit&&!pos.exit.parts&&overdue(pos,at))quarantine(lane,pos,at);
   return;
  }
  pos.missingSince=null;
  pos.quote=q;pos.lastMarkAt=q.markAt;
  compareTarget(pos,rule,r.project,at,r);
  if(pos.exit){
   if(q.markAt<=pos.exit.at||q.markAt<=pos.entryAt)return;
   if(pos.exit.parts){
    const veto=pos.study&&vetoTrim(pos,rule,q,r.project,at,r);
    if(veto){pos.exit=veto;return;}
    const fill=sellQuote(pos,r.project,pos.exit.parts,r);
    if(!fill)return;
    recordTrim(pos,pos.exit,fill);
    lane.cash+=fill.net;
    trackDrawdown(lane);
    pos.quote=sellQuote(pos,r.project,undefined,r);
    pos.exit=decideExit(pos,rule,pos.quote,r.project,at,r);
    return;
   }
   finish(lane,pos,q,rule,at);return;
  }
  pos.exit=decideExit(pos,rule,q,r.project,at,r);
  return;
 }
 if(!scan)return;
 if(order){
  const r=quoteFor(order),p=r?.project;
  const skip=reason=>{
   lane.lastMiss={...identity(order),at,reason};lane.order=null;lane.missed++;
   lane.recentMisses=[...(lane.recentMisses||[]).filter(m=>Desk.fresh(m.at,at,10*minute)),lane.lastMiss].slice(-24);
   lane.scan.reason=reason;
  };
  if(scan.research&&scan.reject)return skip(scan.reject);
  if(r&&blocked(r))return skip('Risk restriction');
  if(at-order.signalAt>3*minute)return skip('No qualifying quote within 3m');
  if(!p||p.seenAt<=order.signalAt)return;
  if(p.price>order.price*1.03)return skip('Price ran above the 3% entry limit');
  if(paused(lane,at))return skip('Risk pause');
  const setup=scan.meta?.setup;
  const fill=lane.study?scan.meta?.entry:candidate(r,rule,at,Math.min(order.limit,scan.limit),scan.stats,scan.cooldown,assessEntry);
  if(!fill)return skip('Missing fill evidence');
  if(typeof fill==='string')return skip(fill);
  const {amount,fee}=fill;
  const evidence=lane.study?{checked:setup.security==='passed',conviction:setup.score}:fill.evidence;
  const plan=makePlan(rule,p,evidence,setup);
  const debit=amount+fee,units=amount/100/p.price;
  if(debit>lane.cash||!positive(units))return skip('Insufficient depth or available cash');
  lane.order=null;
  lane.cash-=debit;
  const extra=lane.study?{study:true,version:order.version,firstAt:order.firstAt,confirmedAt:order.confirmedAt,
   snapshot:order.snapshot,setup,entryLiquidity:p.liquidity,entryCosts:fill.costs,sellTax:fill.sellTax}:{};
  lane.open={...identity(p),...extra,signalAt:order.signalAt,entryAt:p.seenAt,price:p.price,units,debit,fee,
   reason:order.reason,until:p.seenAt+plan.minutes*minute,checked:evidence.checked,plan,
   exit:null,quote:null,missingSince:null};
  lane.open.quote=exitQuote(lane.open,r,at);
  if(lane.study)compareTarget(lane.open,rule,p,at,r);
  lane.scan.reason='Managing position';
  return;
 }
 if(paused(lane,at)||!scan.best)return;
 const {best,limit}=scan,p=best.row.project;
 lane.lastObservation=p.seenAt;
 lane.flags++;
 lane.order={...identity(p),...best.meta,signalAt:at,price:p.price,reason:best.reason,limit};
 lane.scan.reason='Awaiting a later quote';
}
function validLane(a,l){
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const matches=p=>p?.chain===l.chain&&!!Stream.exact(p,true)&&positive(p.price)&&positive(p.signalAt);
 if(!!a?.study!==!!l.study||a?.chain!==l.chain||a.style!==l.style||!Array.isArray(a.results)||a.order&&a.open)return false;
 if(![a.cash,a.high,a.costs,a.closed,a.wins,a.missed,a.flags,a.dayStart,a.pauseUntil].every(count)||
    a.high<seed||a.wins>a.closed||a.results.length!==Math.min(a.closed,120)||!Number.isFinite(a.maxDrawdown))return false;
 const validPosition=p=>matches(p)&&positive(p.entryAt)&&positive(p.until)&&positive(p.units)&&
  count(p.debit)&&count(p.fee)&&(!p.exit||positive(p.exit.at))&&validPlan(p);
 if(a.open&&!validPosition(a.open))return false;
 if(!count(a.recovered??0)||!count(a.recoveryNet??0)||(a.recovered||0)>a.closed)return false;
 const occupied=new Set();
 if(a.open||a.order)occupied.add(Desk.tokenKey(a.open||a.order));
 if(a.reserved!==undefined){
  if(!Array.isArray(a.reserved))return false;
  for(const p of a.reserved){
   if(!validPosition(p)||p.quote||p.closedAt||!p.exit||p.exit.parts||!positive(p.reservedAt)||
      p.reservedAt<p.exit.at||!overdue(p,p.reservedAt)||occupied.has(Desk.tokenKey(p))||
      a.results.some(r=>r.entryAt===p.entryAt&&key(r)===key(p)))return false;
   occupied.add(Desk.tokenKey(p));
  }
 }
 if(a.recentMisses!==undefined&&(!Array.isArray(a.recentMisses)||!a.recentMisses.every(m=>m.chain===a.chain&&positive(m.at)&&Stream.exact(m,true))))return false;
 if(a.order&&!(matches(a.order)&&count(a.order.limit)))return false;
 return a.results.every(p=>matches(p)&&positive(p.exitPrice)&&positive(p.closedAt)&&Number.isSafeInteger(p.pnl)&&Number.isFinite(p.returnPct)&&validPlan(p));
}
export function createTraderLab({file=null,legacyFile=null,enabled=true,now=Date.now,assessEntry=entryEvidence,limits:custom={},halt=false}={}){
 const limits=policy(custom);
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
   // v1/v2 have exactly 15 legacy lanes. The named sidecar is folded into
   // the same atomic document without rewriting any existing position.
   if(Object.hasOwn(saved,'study')&&!validStudy(saved.study,state.study,validLane))throw Error('Invalid Sniper study');
   state={...saved,version:2,study:saved.study??state.study};
  }catch(e){if(e.code!=='ENOENT')fault=true;}
 }
 const researchTargets=()=>!enabled||fault?[]:targets(state.study,now());
 const tracked=(heldOnly=false)=>!enabled||fault?[]:[...state.lanes,...state.study.lanes].flatMap(l=>{
  const t=l.open||(!heldOnly&&l.order);
  return [...(t?[identity(t)]:[]),...(l.reserved||[]).map(identity)];
 });
 const advance=(lane,all,at,scan)=>step(lane,all,at,assessEntry,scan);
 async function observe(sample,followups=[],heldOnly=false){
  const at=now();
  if(!enabled||busy||fault||!Desk.fresh(sample?.asOf,at,2*minute)||at-state.asOf<(heldOnly?5000:30000))return;
  busy=true;
  try{
   const next=structuredClone(state),rows=sample.rows.filter(r=>usable(r,at));
   const all=new Map();
   for(const r of [...rows,...followups]){
    if(!usable(r,at))continue;
    const id=quoteKey(r.project),previous=all.get(id);
    if(!previous||r.project.seenAt>previous.project.seenAt||r.project.seenAt===previous.project.seenAt&&blocked(r))all.set(id,r);
   }
   const quotes=researchQuotes(sample,followups,at,usable);
   if(!next.study.startedAt){
    next.study.startedAt=at;next.study.asOf=at;
    next.study.initialMisses=Object.fromEntries(next.lanes.map(l=>[l.chain+':'+l.style,l.missed]));
   }
   if(heldOnly){
    // Never open a position or advance the broad clock on exit-only checks.
    let updated=false;
    for(const lane of [...next.lanes,...next.study.lanes]){
     const prices=lane.study?quotes.all:all;
     if(recover(lane,prices,at))updated=true;
     const pos=lane.open;
     if(!pos)continue;
     const r=prices.get(quoteKey(pos));
     if(r&&r.project.seenAt>(pos.lastCheckAt||pos.lastMarkAt||pos.entryAt))pos.lastCheckAt=r.project.seenAt;
     else if(!overdue(pos,at))continue;
     advance(lane,prices,at);
     updated=true;
    }
    if(!updated)return;
    refreshStudy(next.study,quotes,at,{limits,seed});
   }else{
    next.coverage=Object.fromEntries(Desk.CHAIN_IDS.map(chain=>[chain,rows.filter(r=>r.project.chain===chain).length]));
    next.asOf=at;next.startedAt??=at;
    next.diagnostics={};
    for(const chain of Desk.CHAIN_IDS){
     const lanes=next.lanes.filter(l=>l.chain===chain);
     for(const lane of lanes){startDay(lane,at);recover(lane,all,at);}
     const {scans,diagnostic}=scanChain(lanes,sample.rows.filter(r=>r.project?.chain===chain),all,at,assessEntry);
     next.diagnostics[chain]=diagnostic;
     for(const scan of scans){
      if(halt&&!scan.lane.open){
       scan.lane.scan.reason='Emergency pause';
       if(scan.lane.order){scan.lane.order=null;scan.lane.missed++;}
      }else advance(scan.lane,all,at,scan);
     }
    }
    scanStudy(next.study,sample,quotes,at,{seed,limits,halt,startDay,recover,advance});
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
 function bookView(state,styles,at){
  const status=fault?'storage error':!enabled||halt?'paused':!state.asOf?'waiting':!Desk.fresh(state.asOf,at,3*minute)?'dated':'running';
  const lanes=state.lanes.map(l=>{
   const {results,open,reserved=[],recentMisses,...rest}=l;
   const reserve=reserved.reduce((total,t)=>total+basis(t),0);
   const quote=status==='running'&&open?.quote&&Desk.fresh(open.quote.markAt,at,2*minute)?open.quote:null;
   const realized=l.cash+basis(open)-seed;
   return {...rest,reserve,recovered:l.recovered||0,recoveryNet:l.recoveryNet||0,reserved:reserved.map(t=>({
    ...identity(t),debit:t.debit,basis:basis(t),entryAt:t.entryAt,reservedAt:t.reservedAt,missingSince:t.missingSince,
    reason:t.exit.reason,received:t.plan?.received||0,fees:t.fee+(t.plan?.fees||0)
   })),open:open?{...open,quote,basis:basis(open)}:null,stats:summary(l),recent:results.slice(-10).reverse(),
    paused:seed+realized<Math.max(seed*.8,l.dayStart*.95),realized};
  });
  return {version:state.version,mode:'paper-only',status,asOf:state.asOf,startedAt:state.startedAt,coverage:state.coverage||{},diagnostics:state.diagnostics||{},reserveHours,seed,styles,lanes};
 }
 function view(){
  const at=now();
  return {...bookView(state,styles,at),study:studyView(state.study,state,bookView(state.study,rules,at),at,halt)};
 }
 const monitor=rows=>observe({asOf:now(),rows:[]},rows,true);
 return {observe,load,view,tracked,monitor,researchTargets};
}
