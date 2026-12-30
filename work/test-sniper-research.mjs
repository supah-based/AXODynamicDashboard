// Forward paper only. Deterministic quotations and a disposable v2 file.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createTraderLab} from './axo-trader-lab.mjs';
import {comparison} from './axo-sniper-performance.mjs';
import {createPreflight,policy} from './axo-sniper-research.mjs';
import {rules} from './axo-sniper-patterns.mjs';

const minute=60000,day=1440*minute,epoch=Date.UTC(2026,11,29,12);
const addr=i=>'0x'+i.toString(16).padStart(40,'0');
function observation(at,price,i=1,chain='base'){
 const project={chain,address:addr(i),pair:addr(100+i),provider:'DEX Screener',symbol:'S'+i,
  seenAt:at,createdAt:epoch-60*minute,price,liquidity:120000,marketCap:800000,volume1:22000,volume5:6000,
  transactions:{m5:{buys:28,sells:15},h1:{buys:120,sells:85}},changes:{m5:2,h1:4,h24:16},change1:4,change24:16};
 return {project,quality:'current',promotion:'clear',promotionAt:at,promoted:false,
  risk:{status:'screened',fresh:true,observedAt:at,sniper:{status:'passed',source:'GoPlus',at,buyTax:0,sellTax:0}},
  execution:{status:'simulated',source:'Honeypot.is',at,exact:true,buyTax:0,sellTax:0}};
}
const prices=[100,95,93,91,89,87,86,86,86,86,86,86,88];
const lane=(lab,style='dip',chain='base')=>lab.view().study.lanes.find(l=>l.chain===chain&&l.style===style);
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'streams-study-'));
let clock=epoch;
const now=()=>clock,at=n=>epoch+n*minute;
function labFor(options={}){return createTraderLab({now,...options});}
async function scan(lab,n,price,patch=null){
 clock=at(n);
 const row=observation(clock,price);
 const rows=patch?.(row)||[row];
 await lab.observe({asOf:clock,rows});
 assert.notEqual(lab.view().status,'storage error');
}
async function setup(lab,patch){
 for(const [i,p] of prices.entries())await scan(lab,i,p,patch);
}
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
async function reopen(file,options={}){
 const lab=labFor({file,...options});await lab.load();
 assert.notEqual(lab.view().status,'storage error');return lab;
}
try{
 assert.throws(()=>policy({risk:.9}));
 assert.throws(()=>policy({perPattern:1.5}));
 assert.throws(()=>policy({unknown:1}));
 const file=path.join(tmp,'forward.json');
 let lab=labFor({file});
 await scan(lab,-1,100);
 // Exercise a pre-upgrade v2 ledger and a nonzero historical missed count.
 const saved=await read(file);delete saved.study;saved.lanes[0].missed=4;
 await fs.writeFile(file,JSON.stringify(saved));
 lab=await reopen(file);
 assert.equal(lab.view().lanes.length,15);
 assert.equal(lab.view().study.lanes.length,20);
 await setup(lab);
 assert.equal(lab.view().study.performance.find(r=>r.version==='control-2'&&r.style===saved.lanes[0].style&&!r.chain).missed,0);
 assert.equal(lab.view().study.opportunities[0].state,'confirming');
 assert.equal(lane(lab).order,null);
 lab=await reopen(file);
 await scan(lab,12.5,88,()=>[observation(at(12),88)]);
 assert.equal(lane(lab).order,null,'cached timestamp cannot confirm');
 await scan(lab,13,89);
 assert.ok(lane(lab).order);
 const frozen=lane(lab).order.setup.test;
 assert.equal(frozen.at,lane(lab).order.signalAt);
 assert.equal(frozen.vote,'skip','First bounce without a higher low is omitted only in the comparison');
 assert.equal(lane(lab).open,null);
 lab=await reopen(file);
 await scan(lab,13.5,89,()=>[observation(at(13),89)]);
 assert.equal(lane(lab).open,null);
 await scan(lab,14,90);
 let pos=lane(lab).open;
 assert.equal(pos.price,90);
 assert.deepEqual(pos.setup.test,frozen);
 assert.equal(lab.view().study.experiments[0].results[0].open,1);
 assert.ok(pos.entryAt>pos.signalAt&&pos.signalAt>pos.firstAt);
 assert.ok(pos.quote.pnl<0&&pos.entryCosts.impact>0);
 assert.equal(lab.researchTargets()[0].sniperRefresh,true);
 lab=await reopen(file);
 // A trigger cannot fill on its own timestamp, nor on an unsupported sell.
 await scan(lab,15,85);
 assert.equal(lane(lab).open.exit.reason,'Stop');
 await scan(lab,16,80,row=>{row.execution.status='restriction';return [row]});
 assert.equal(lane(lab).open.quote,null);
 assert.equal(lane(lab).closed,0);
 lab=await reopen(file);
 clock=at(16.5);await lab.monitor([observation(clock,79)]);
 assert.equal(lane(lab).closed,1);
 assert.equal(lab.view().study.portfolio.open,0);
 assert.ok(!lab.view().study.opportunities.some(r=>r.state==='exiting'||r.state==='unpriced'));
 const closed=lane(lab).recent[0];
 assert.equal(closed.pnl,closed.finalNet-closed.debit);
 assert.equal(closed.exitPrice,79);
 assert.deepEqual(closed.setup.test,frozen);
 const tested=lab.view().study.experiments[0].results[0];
 assert.deepEqual([tested.closed,tested.skipped,tested.filtered,tested.net],[1,1,0,closed.pnl]);
 assert.ok(tested.stressDelta>0);
 assert.equal(tested.status,'collecting');
 assert.equal(lane(lab).stats.review,'insufficient');
 assert.equal(lane(lab).stats.proven,false);
 assert.ok(closed.costs>pos.fee);
 assert.ok(closed.plan.baseline.closedAt&&closed.plan.trailing.closedAt);
 lab=await reopen(file);
 const stat=lab.view().study.performance.find(r=>r.style==='dip'&&!r.chain);
 assert.equal(stat.net,closed.pnl);assert.equal(stat.paired,1);assert.equal(stat.streak,1);
 assert.ok(lab.view().study.cohorts.some(r=>r.dimension==='exit reason'&&r.net===stat.net));
 assert.equal(lab.view().lanes[0].missed,4);
 const corrupted=await read(file);corrupted.study.lanes.reverse();
 await fs.writeFile(file,JSON.stringify(corrupted));
 lab=labFor({file});await lab.load();assert.equal(lab.view().status,'storage error');
 await lab.observe({asOf:clock,rows:[]});assert.deepEqual(await read(file),corrupted);
 // A loss at a gap can exceed the planned stop. The daily circuit breaker latches.
 lab=labFor({limits:{dayLoss:.001}});await setup(lab);await scan(lab,13,89);await scan(lab,14,90);
 await scan(lab,15,80);await scan(lab,16,70);
 assert.equal(lab.view().study.health.pausedReason,'Daily loss halt');
 // A lost data feed must not book a synthetic exit. Recover only on a later same-venue, sellable observation.
 const reserve=path.join(tmp,'reserve.json');
 lab=labFor({file:reserve});await setup(lab);await scan(lab,13,89);await scan(lab,14,90);
 await scan(lab,15,81);
 await scan(lab,16,80,()=>[]);
 await scan(lab,390,80,()=>[]);
 assert.equal(lane(lab).reserved.length,1);assert.equal(lane(lab).closed,0);
 lab=await reopen(reserve);
 await scan(lab,391,80,r=>{r.project.provider='Other';return [r]});
 assert.equal(lane(lab).closed,0);
 await scan(lab,392,78);assert.equal(lane(lab).closed,1);assert.equal(lane(lab).reserve,0);
 await reopen(reserve);
 // Safety, delay, conflict, chasing and identity gates at confirmation/fill.
 for(const mode of ['regression','chase','conflict','unsupported','expired','identity','high tax']){
  lab=labFor();await setup(lab);await scan(lab,13,89);
  await scan(lab,mode==='expired'?16:14,mode==='chase'?92:90,row=>{
   if(mode==='conflict')return [row,observation(clock,89)];
   if(mode==='regression')row.project.seenAt=at(12.9);
   if(mode==='unsupported')row.execution.status='unsupported';
   if(mode==='identity')row.project.provider='Elsewhere';
   if(mode==='high tax')row.execution.sellTax=8;
   return [row];
  });
  assert.equal(lane(lab).open,null,mode);
  if(mode!=='identity')assert.equal(lane(lab).missed,1,mode);
 }
 lab=labFor({halt:true});await setup(lab);await scan(lab,13,89);
 assert.equal(lab.view().study.status,'paused');assert.ok(lab.view().study.lanes.every(l=>!l.order&&!l.open));
 const both=r=>[r,observation(clock,r.project.price,2,'bsc')];
 lab=labFor({limits:{maxOpen:1}});await setup(lab,both);await scan(lab,13,89,both);
 assert.equal(lab.view().study.portfolio.pending,1);
 await scan(lab,14,90,both);assert.equal(lab.view().study.portfolio.open,1);
 assert.ok(lab.view().study.shadow.some(r=>r.reason==='Portfolio slot limit'));
 // Shadow price observations cannot count as realized or hypothetical fills.
 const missing=r=>{r.execution.status='unknown';return [r]};
 lab=labFor();await setup(lab,missing);await scan(lab,13,89,missing);
 const first=lab.view().study.shadow[0];assert.equal(first.at,at(12));
 await scan(lab,17,100,missing);await scan(lab,35,102,missing);
 const shadow=lab.view().study.shadow;
 assert.equal(shadow.length,1);
 assert.equal(shadow[0].marks[0].status,'measured');assert.equal(shadow[0].marks[0].executable,false);
 assert.equal(shadow[0].marks[1].status,'missing');assert.equal(lane(lab).closed,0);
 // All patterns must progress through their own signal → confirmation →
 // later fill, even where one token satisfies three dip definitions.
 const series=[
  ['reclaim',[100,98,94,91,89,84,78,79,80,82,84],2,85],
  ['absorb',[100,92,88,84,80,79,77,76,74,73,71,71,69,68,67,68,69,70,72,74],1,75],
  ['confirm',[94,95,96,94,95,96,98,97,96,98,99,100],2.5,102]
 ];
 for(const [style,history,interval,trigger] of series){
  const n=history.length*interval;
  const broad=r=>[r,...Array.from({length:8},(_,i)=>observation(clock,5,20+i))];
  const warm=async model=>{
   for(const [i,p] of history.entries())await scan(model,i*interval,p,r=>{r.promotion='unknown';return broad(r)});
   await scan(model,n,trigger,broad);
  };
  lab=labFor();await warm(lab);await scan(lab,n+1,trigger+.5,broad);
  assert.ok(lane(lab,style).order,style+' confirm');
  await scan(lab,n+2,trigger+1,broad);
  assert.ok(lane(lab,style).open,style+' fill');
  assert.equal(lab.view().study.portfolio.open,1);
  if(style==='confirm'){
   assert.equal(lane(lab,style).open.setup.resistance,100);
   lab=labFor();await warm(lab);await scan(lab,n+1,102.5,broad);
   await scan(lab,n+2,99,broad);
   assert.equal(lane(lab,style).open,null);
   assert.equal(lane(lab,style).missed,1);
  }
 }
 lab=labFor();await setup(lab);await scan(lab,16,92,()=>[]);
 assert.ok(lab.view().study.shadow.some(r=>r.reason==='No timely confirmation'));
 // Later quotes complete alternative exits without rewriting the actual close.
 lab=labFor();await setup(lab);await scan(lab,13,89);await scan(lab,14,90);
 await scan(lab,15,101);await scan(lab,16,100);await scan(lab,17,98);await scan(lab,18,96);
 const done=lane(lab).recent[0];assert.ok(done);
 await scan(lab,19,95);await scan(lab,20,94);
 assert.equal(lane(lab).recent[0].pnl,done.pnl);
 assert.ok(lane(lab).recent[0].plan.trailing?.closedAt);
 // Test analytical denominators, outlier removal, time split and unmatched baselines.
 const rows=[600,-200,-100].map((pnl,i)=>({...closed,signalAt:epoch+i*day,entryAt:epoch+i*day+minute,
  closedAt:epoch+i*day+2*minute,pnl,debit:10000,plan:{mfePct:i===0?24:-1,maePct:-4,baseline:{at:50,closedAt:80,pnl:300}}}));
 const input={version:'sniper-1',asOf:epoch+2*day+5*minute,startedAt:epoch,lanes:[{chain:'base',style:'dip',results:rows,closed:3,missed:0}]};
 const summary=comparison(input,{lanes:[]},rules).performance[0];
 assert.deepEqual([summary.capture,summary.withoutBest,summary.profitFactor,summary.expectancy,summary.holdoutNet,summary.streak,summary.paired,summary.tokens],[25,-300,2,100,-100,2,0,1]);
 assert.equal(summary.review,'insufficient');
 const risk=[],sim=[];
 const check=createPreflight({risk:p=>{risk.push(p);throw Error('offline')},simulation:p=>sim.push(p.pool)});
 const targets=Array.from({length:10},(_,i)=>({...observation(clock,1,i).project,sniperRefresh:i<3}));
 await check([...targets,{...targets[0],chain:'arc'}]);await check(targets);
 assert.equal(risk.length,11);assert.equal(sim.length,11);
 assert.equal(risk.filter(p=>p.chain==='arc').length,1);
 assert.ok(sim.includes(targets[5].pair));
 console.log('PASS unified Sniper v2 migration, fail-closed persistence, timestamped checks, after-cost ledger, risk caps, reserve recovery, shadows, cohorts and preflight.');
}finally{
 for(const name of await fs.readdir(tmp))await fs.unlink(path.join(tmp,name));
 await fs.rmdir(tmp);
}
