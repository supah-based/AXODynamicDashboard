/* Synthetic observations only. Tests the shared paper ledger's alternate
   research plan without calling a wallet or quote service. */
import assert from 'node:assert/strict';
import {rules} from './axo-sniper-patterns.mjs';
import {studyEntry,studyCosts,whole,basis,makePlan,compareTarget,decideExit,sellQuote,
 recordTrim,validPlan,invalidStudyExit,vetoTrim,followAlternative} from './axo-trader-exits.mjs';

const start=Date.UTC(2026,1,1),minute=60000;
const rule=rules.find(r=>r.key==='confirm');
const address='0x'+'1'.repeat(40),pair='0x'+'2'.repeat(40);
function row(min=0,price=1){
 const at=start+min*minute;
 const project={price,chain:'base',provider:'Fixture',address,pair,liquidity:500000,volume5:20000,
  changes:{m5:1},transactions:{m5:{buys:32,sells:18}},seenAt:at};
 return {project,quality:'current',risk:{fresh:true,status:'screened',observedAt:at,
  sniper:{source:'GoPlus',status:'passed',at,buyTax:0,sellTax:0}},
  execution:{status:'simulated',source:'Honeypot.is',exact:true,at,buyTax:0,sellTax:0}};
}
function position(score=80,settings={},r=row()){
 const p=r.project,setup={score,volatility:1,...settings};
 const e=studyEntry(5000,p,setup,r);
 const pos={study:true,entryLiquidity:p.liquidity,entryCosts:e.costs,sellTax:e.sellTax,setup,
  chain:p.chain,address:p.address,pair:p.pair,provider:p.provider,
  entryAt:start,price:1,fee:e.fee,units:e.units,debit:e.debit,until:start+rule.minutes*minute,
  plan:makePlan(rule,p,{conviction:70,checked:true},setup)};
 compareTarget(pos,rule,p,start,r);
 assert.ok(validPlan(pos));
 return pos;
}
function read(pos,min,price,r=row(min,price)){
 const p=r.project,q=sellQuote(pos,p,undefined,r);
 assert.ok(q);
 compareTarget(pos,rule,p,p.seenAt,r);
 return decideExit(pos,rule,q,p,p.seenAt,r);
}
const total=c=>c.fee+c.network+c.impact+c.slippage+c.tax;
for(const r of rules){
 const p=row().project,checked={conviction:95,checked:true};
 assert.equal(makePlan(r,p,checked,{score:94}).profile,'protected');
 assert.equal(makePlan(r,p,checked,{score:95}).profile,'quarters');
 assert.equal(makePlan(r,p,{...checked,checked:false},{score:100}).profile,'protected');
 assert.equal(makePlan(r,p,checked,{score:95}).minutes,r.minutes);
}
{
 const a=row();
 a.risk.sniper.buyTax=2;a.execution.sellTax=1;
 const e=studyEntry(5000,a.project,{volatility:1},a);
 assert.equal(e.costs.tax,103,'gross up incoming tokens');
 assert.equal(total(e.costs),e.fee);
 assert.equal(e.debit,5000+e.fee);
 const pos=position(82,{},a),b=row(1);
 b.execution.sellTax=1;
 const q=sellQuote(pos,b.project,undefined,b);
 assert.equal(q.costs.tax,50);
 assert.equal(q.fee,total(q.costs));
 assert.equal(e.friction,-q.pnl*100/e.debit);
 assert.equal(pos.plan.mfePct,-e.friction);
 assert.equal(pos.plan.maePct,-e.friction);
 const expensive=studyEntry(5000,a.project,{costModel:{venueBps:45,networkCents:20},volatility:15},a);
 assert.ok(expensive.fee>e.fee&&expensive.costs.network===20);
 assert.equal(studyEntry(5000,a.project,{costModel:{networkCents:-10}},a),null);
 const unsupported=row();
 unsupported.project.pair='0x'+'2'.repeat(64);
 assert.equal(studyEntry(5000,unsupported.project,{},unsupported),null,'No simulation for a 32-byte pool');
 const unknown=row();
 delete unknown.risk.sniper.buyTax;
 assert.equal(studyEntry(5000,unknown.project,{},unknown),null,'An unknown GoPlus tax is not zero');
 assert.equal(studyEntry(5000,{...a.project,liquidity:50000},{},a),null);
 assert.equal(studyEntry(5000,{...a.project,volume5:3000},{},a),null);
 for(const mutate of [
  b=>b.project.pair='0x'+'3'.repeat(64),b=>b.project.provider='Other',b=>b.project.liquidity=100,
  b=>b.project.volume5=1,b=>b.project.transactions.m5.sells=0,b=>b.risk.excluded=true,
  b=>b.execution.exact=false,b=>b.risk.sniper.sellTax=3,b=>b.risk.sniper.status='insufficient',
  b=>b.execution.sellTax=null,b=>b.execution.sellTax=100,b=>b.execution.status='unavailable',
  b=>b.execution.at-=6*minute,b=>b.project.seenAt-=2*minute
 ]){
  const c=row(1);mutate(c);
  assert.equal(sellQuote(pos,c.project,undefined,c),null,String(mutate));
 }
}
{
 const pos=position(),a=pos.plan;
 assert.equal(a.profile,'protected');
 let floor=0;
 for(const [min,price,required] of [[1,1.05,.25],[2,1.06,.5],[3,1.1,3],[4,1.14,7],[5,1.19,12]]){
  assert.equal(read(pos,min,price),null);
  assert.ok(a.protectedPct>=required&&a.protectedPct>=floor);
  floor=a.protectedPct;
 }
 const stop=read(pos,6,1.13);
 assert.equal(stop.reason,'Profit lock');
 assert.ok(a.mfePct>=16&&a.maePct<0&&a.protectedPct===floor);
 assert.ok(validPlan(pos));
 const b=position();
 read(b,2,1.05);
 assert.equal(read(b,3,1.017).reason,'Round-trip protection');
 assert.equal(read(position(),1,.9).reason,'Stop');
 assert.equal(read(position(80,{resistance:1}),1,.99).reason,'Structure invalidated');
 assert.equal(read(position(),15,1).reason,'No follow-through');
 assert.equal(read(position(),75,1.025).reason,'Time limit');
 const weak=row(6,.999);weak.project.changes.m5=-2;weak.project.transactions.m5={buys:10,sells:21};
 assert.equal(read(position(),6,.999,weak).reason,'Momentum faded');
 const thin=row(1,.8);thin.project.liquidity=300000;
 assert.equal(read(position(),1,.8,thin).reason,'Liquidity deterioration');
 thin.risk.excluded=true;
 assert.equal(invalidStudyExit(position(),thin,thin.project.seenAt),'Security check lost');
 const winner=position();
 const future=row(2,2);
 compareTarget(winner,rule,future.project,start+minute,future);
 assert.equal(winner.plan.baseline,null,'Future quotes cannot trigger comparisons');
 assert.equal(read(winner,1,1.25).reason,'Target');
 assert.ok(!winner.plan.baseline.closedAt);
}
{
 const pos=position(95),a=pos.plan;
 assert.equal(a.profile,'quarters');
 for(const [min,price,step] of [[1,1.08,5],[3,1.15,10],[5,1.36,20]]){
  pos.exit=read(pos,min,price);
  assert.equal(pos.exit.parts,whole/4);
  assert.equal(pos.exit.step,step);
  assert.ok(validPlan(pos));
  const b=row(min+1,price+.01),p=b.project;
  const repeated=row(min,price);
  assert.throws(()=>recordTrim(pos,pos.exit,sellQuote(pos,repeated.project,pos.exit.parts,repeated)),/Unconfirmed/);
  compareTarget(pos,rule,p,p.seenAt,b);
  assert.equal(vetoTrim(pos,rule,sellQuote(pos,p,undefined,b),p,p.seenAt,b),null);
  recordTrim(pos,pos.exit,sellQuote(pos,p,pos.exit.parts,b));pos.exit=null;
  assert.ok(validPlan(pos));
 }
 assert.equal(a.legs.length,3);assert.equal(a.remaining,whole/4);
 assert.equal(a.baseline.closedAt,start+6*minute);
 assert.equal(read(pos,7,1.38),null);
 const trigger=read(pos,8,1.10);
 assert.ok(['Profit lock','Trailing stop'].includes(trigger.reason));
 assert.ok(!a.trailing.closedAt,'no fill at the trigger');
 const last=row(9,.88),p=last.project,q=sellQuote(pos,p,undefined,last);
 compareTarget(pos,rule,p,p.seenAt,last);
 assert.equal(a.trailing.closedAt,p.seenAt);
 assert.ok(a.trailing.pnl<0,'gaps can erase a previously protected gain');
 const costs=studyCosts(pos,q),pnl=a.received+q.net-pos.debit;
 assert.equal(total(costs),pos.fee+a.fees+q.fee);
 assert.equal(costs.network,25,'network charged on buy and all four sales');
 assert.equal(pnl,a.legs.reduce((s,l)=>s+l.pnl,0)+q.net-basis(pos));
 const closed={...pos,pnl,finalNet:q.net,costs:total(costs),costBreakdown:costs,closedAt:p.seenAt};
 assert.ok(validPlan(closed));
 assert.equal(validPlan({...closed,costs:closed.costs+1}),false);
 const gap=position(96);
 gap.exit=read(gap,1,1.4);
 assert.equal(gap.exit.parts,3*whole/4,'gap becomes one queued sale');
 const down=row(2,.87);
 assert.equal(vetoTrim(gap,rule,sellQuote(gap,down.project,undefined,down),down.project,down.project.seenAt,down).reason,'Stop');
 assert.equal(gap.plan.legs.length,0);
}
{
 // Close the actual strategy with a quarter already sold. Neither of the
 // full-size comparisons may inherit the reduced size or actual proceeds.
 const pos=position(96),first=read(pos,1,1.08),trim=row(2,1.09);
 recordTrim(pos,first,sellQuote(pos,trim.project,first.parts,trim));
 const exit=row(3,1.10),q=sellQuote(pos,exit.project,undefined,exit);
 compareTarget(pos,rule,exit.project,exit.project.seenAt,exit);
 const costs=studyCosts(pos,q),pnl=pos.plan.received+q.net-pos.debit;
 const closed={...pos,pnl,finalNet:q.net,costs:total(costs),costBreakdown:costs,closedAt:q.markAt};
 delete closed.fee;delete closed.units;delete closed.until;
 assert.ok(validPlan(closed));
 const original=structuredClone(closed);
 const follow=(r,at=r.project.seenAt)=>followAlternative(closed,rule,r,at);
 assert.equal(follow(exit),false);
 assert.equal(follow(row(4,1.23),start+3*minute),false);
 assert.equal(follow(row(4,1.23),start+7*minute),false);
 for(const mutate of [r=>r.project.pair=address,r=>r.project.provider='Other',r=>r.project.transactions.m5.sells=0,
   r=>r.execution.exact=false,r=>r.risk.excluded=true,r=>r.project.liquidity=100]){
  const bad=row(4,1.25);mutate(bad);assert.equal(follow(bad),false);
 }
 assert.deepEqual(closed,original);
 assert.equal(follow(row(4,1.25)),true);
 assert.equal(closed.plan.baseline.reason,'Target');
 assert.equal(closed.plan.baseline.closedAt,undefined);
 assert.equal(follow(row(4,1.28)),false);
 const retrace=row(5,1.16);
 assert.equal(follow(retrace),true);
 const expected=sellQuote({...pos,plan:undefined},retrace.project,whole,retrace);
 assert.equal(closed.plan.baseline.pnl,expected.pnl);
 assert.equal(closed.plan.trailing.reason,'Trailing stop');
 assert.equal(closed.plan.trailing.closedAt,undefined);
 assert.equal(follow(row(6,.9)),true);
 assert.ok(closed.plan.trailing.pnl<0);
 assert.equal(closed.plan.alternativeAt,start+6*minute);
 assert.equal(follow(row(7,1.3)),false);
 assert.ok(validPlan(closed));
 for(const key of ['baseline','trailing','fullPeakPct','alternativeAt']){
  delete closed.plan[key];delete original.plan[key];
 }
 assert.deepEqual(closed,original,'Realized accounting, MFE, MAE and actual decision time stay frozen');
}
console.log('PASS research depth, route, tax, full-cost returns, trigger priority, profit locks, dynamic trail, alternate quarters and same-entry controls.');
