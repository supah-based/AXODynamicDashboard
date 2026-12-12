import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import {createSignalBook,entryEvidence} from './axo-signal-book.mjs';
import {createTraderLab} from './axo-trader-lab.mjs';
import {whole,sellQuote} from './axo-trader-exits.mjs';

const minute=60000;
let at=Date.UTC(2026,0,1,1);
const now=()=>at;
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-runner-'));
const file=path.join(dir,'v2.json'),legacyFile=path.join(dir,'v1.json');
function row(price,chain='base',hour=-7){
 const address=chain==='solana'?'7'.repeat(38):'0x'+'1'.repeat(40);
 const pair=chain==='solana'?'8'.repeat(38):'0x'+'2'.repeat(40);
 return {quality:'current',risk:{status:'screened',fresh:true,observedAt:at},activity:{pace:4,sustained:true,liquidityChange:0},
  project:{chain,address,pair,provider:'Test',price,seenAt:at,symbol:'TEST',liquidity:350000,marketCap:800000,volume1:70000,volume5:21000,
   transactions:{m5:{buys:32,sells:18}},change1:hour,changes:{m5:3},createdAt:at-120*minute}};
}
function reviewed(r,at){
 const p=r.project;
 return entryEvidence(r,at,{status:'available',height:101,kind:p.chain==='solana'?'mint':'contract',observedAt:at},
  {identity:p,at,technical:{...p,at,receivedAt:at,atrPct:5,rsi14:55,status:'available'},
   execution:{at,status:'simulated-route-observed'},entry:{status:'aligned'},eligible:true});
}
let lab;
const lane=(chain='base',style='flip')=>lab.view().lanes.find(l=>l.chain===chain&&l.style===style);
async function tick(price,{skip=minute,change=null,hour=-7}={}){
 at+=skip;
 const rows=price===null?[]:Desk.CHAIN_IDS.map(chain=>row(price,chain,hour));
 if(change)rows.forEach(change);
 await lab.observe({asOf:at,rows});
 assert.equal(lab.view().status,'running');
 return lane();
}
async function begin(opts={},settings={}){
 lab=createTraderLab({now,...opts});
 await lab.load();
 await tick(1,settings);
 return tick(1,settings);
}
try{
 const book=createSignalBook({now});
 assert.equal(book.assessEntry(row(1)).conviction,65);
 const start=await begin({file,assessEntry:book.assessEntry});
 const original=start.open,seed=lab.view().seed;
 assert.equal(original.plan.level,'runner');
 assert.equal(original.plan.minutes,360);
 assert.equal(original.plan.remaining,whole);
 const high=await tick(1.20,{skip:3*minute});
 assert.equal(high.open.exit.step,20);
 assert.equal(high.open.plan.legs.length,0);
 assert.equal(high.realized,0);
 const planned=high.open.exit.parts;
 const delayed=await tick(1.22,{change:r=>r.project.seenAt-=minute});
 assert.equal(delayed.open.plan.legs.length,0,'A repeated quote never fills');
 const one=await tick(1.23);
 assert.equal(one.open.plan.legs[0].parts,planned);
 assert.equal(one.open.plan.legs[0].price,1.23);
 assert.equal(one.realized,one.open.plan.legs[0].pnl);
 assert.equal(seed+one.realized+one.open.quote.pnl,one.cash+one.open.quote.net);
 assert.ok(one.open.plan.received>=original.debit*.25);
 assert.equal(one.closed,0);
 assert.ok(one.open.plan.baseline?.closedAt);
 lab=createTraderLab({file,now});await lab.load();
 assert.deepEqual(lane(),one,'Recovery progress survives restart');
 const stops=[one.open.plan.stop];
 for(const step of [50,100,150,200,250]){
  const price=1+step/100;
  const signal=await tick(price,{skip:3*minute});
  assert.equal(signal.open.exit.step,step);
  const fill=await tick(price);
  const a=fill.open.plan;
  assert.equal(a.through,step);assert.equal(a.legs.at(-1).step,step);
  assert.equal(fill.closed,0);assert.ok(a.remaining>0);
  assert.ok(a.stop>=stops.at(-1));stops.push(a.stop);
  if(step===100)assert.ok(a.received>=original.debit&&a.recoveredAt,'Net principal recovered by the 2× fill');
  assert.equal(a.remaining+a.legs.reduce((s,t)=>s+t.parts,0),whole);
  assert.equal(seed+fill.realized+fill.open.quote.pnl,fill.cash+fill.open.quote.net);
 }
 assert.equal(lane().open.plan.legs.length,6);
 const long=lane().open;
 const dropped=await tick(long.plan.stop*.98);
 assert.equal(dropped.open.exit.reason,'Trailing stop');
 const missing=await tick(null);
 assert.equal(missing.open.quote,null);assert.equal(missing.closed,0);
 assert.equal(missing.realized,dropped.realized);
 const back=await tick(1.60);
 const trade=back.recent[0];
 assert.equal(trade.exitReason,'Trailing stop');assert.equal(trade.exitPrice,1.60);
 assert.equal(trade.pnl,trade.finalNet+trade.plan.received-trade.debit);
 assert.equal(trade.pnl,trade.plan.legs.reduce((sum,t)=>sum+t.pnl,0)+trade.finalNet-long.basis);
 assert.equal(trade.costs,original.fee+trade.finalFee+trade.plan.legs.reduce((sum,t)=>sum+t.fee,0));
 assert.equal(back.realized,back.cash-seed);
 assert.equal(back.stats.paired,1);assert.equal(back.stats.lift,trade.pnl-trade.plan.baseline.pnl);
 for(const chain of Desk.CHAIN_IDS)assert.equal(lane(chain).realized,trade.pnl);

 const legacy=JSON.parse(await fs.readFile(file,'utf8'));
 legacy.version=1;
 for(const l of legacy.lanes)for(const t of l.results)delete t.plan;
 await fs.writeFile(legacyFile,JSON.stringify(legacy));await fs.unlink(file);
 lab=createTraderLab({now,file,legacyFile});await lab.load();
 assert.equal(lane().realized,trade.pnl);assert.equal(lane().stats.n,0);
 await tick(null);assert.equal(JSON.parse(await fs.readFile(file,'utf8')).version,2);
 assert.equal(JSON.parse(await fs.readFile(legacyFile,'utf8')).version,1);
 const old=legacy.lanes.find(l=>l.chain==='base'&&l.style==='flip');
 old.open=structuredClone(original);
 delete old.open.plan;
 old.open.until=old.open.entryAt+45*minute;
 old.cash-=old.open.debit;
 await fs.writeFile(legacyFile,JSON.stringify(legacy));await fs.unlink(file);
 lab=createTraderLab({now,file,legacyFile});await lab.load();
 assert.equal((await tick(1.20)).open.exit.reason,'Target','A v1 open keeps its original full exit');
 const settled=await tick(1.21);
 assert.ok(settled.closed===2&&settled.stats.n===0&&settled.realized===settled.cash-seed);
 lab=createTraderLab({now,file,legacyFile});await lab.load();
 assert.deepEqual(lane(),settled);

 const strong=await begin({assessEntry:reviewed});
 assert.equal(strong.open.plan.level,'extended');assert.equal(strong.open.plan.minutes,720);
 const slow=await tick(1.20,{skip:3*minute});
 assert.ok(slow.open.exit.parts<planned,'Higher conviction keeps more units');
 await begin({assessEntry:reviewed});
 const fast=await tick(1.10);
 assert.equal(fast.open.exit.step,10);assert.ok(fast.open.exit.fast);
 const surge=await tick(1.20);
 assert.equal(surge.open.plan.legs.length,1);assert.equal(surge.open.exit.step,20);
 await begin({assessEntry:reviewed});
 const fast20=await tick(1.20);
 assert.ok(fast20.open.exit.parts>slow.open.exit.parts&&fast20.open.plan.stop>slow.open.plan.stop);
 const gap=await tick(3.12);
 assert.equal(gap.open.exit.step,200);
 const combined=await tick(3.10);
 assert.equal(combined.open.plan.legs.length,2,'Crossed rungs produce one real next-quote fill');
 assert.equal(combined.open.plan.legs[1].price,3.10);
 assert.equal((await tick(3.10)).open.exit,null,'Do not repeat a crossed level');
 await begin();
 await tick(2);
 const slip=await tick(1.50);
 assert.ok(slip.open.plan.received<slip.open.debit&&!slip.open.plan.recoveredAt);
 assert.equal(slip.open.exit.reason,'Trailing stop');
 const loss=await tick(.1);
 assert.ok(loss.realized<0&&loss.wins===0,'A profitable trim does not make the entire trade a win');

 await begin();
 await tick(1.5);
 const blocked=await tick(1.6,{change:r=>r.execution={status:'restriction'}});
 assert.equal(blocked.open.quote,null);assert.equal(blocked.open.exit.reason,'Risk flagged');
 assert.equal((await tick(1.62)).recent[0].plan.legs.length,0);
 await begin();
 const timeout=await tick(1.01,{skip:361*minute});assert.equal(timeout.open.exit.reason,'Time limit');
 const stale=await begin({},{change:r=>r.risk.observedAt=at-600000});
 assert.equal(stale.open.plan.level,'standard');
 assert.equal((await tick(1.11)).open.exit.reason,'Target');
 await begin({assessEntry:reviewed},{hour:4});
 for(const style of ['scalp','break'])assert.equal(lane('arc',style).open.plan.level,'extended');
 const wrong=sellQuote(original,{price:1,liquidity:500,volume5:0});
 assert.equal(wrong,null);
 await begin();
 const fullAt=lab.view().asOf;
 at+=15000;
 const flash=row(1.11);
 await lab.monitor([flash,row(1,'arc',5)]);
 assert.equal(lane().open.exit.step,10);
 assert.equal(lane('arc','scalp').order,null,'Exit checks cannot create new positions');
 assert.equal(lane('arc').open.quote.mark,1,'Missing rows on a fast check do not erase other marks');
 at+=15000;await lab.monitor([flash]);
 assert.equal(lane().open.plan.legs.length,0);
 at+=15000;await lab.monitor([row(1.12)]);
 assert.equal(lane().open.plan.legs.length,1);
 assert.equal(lab.view().asOf,fullAt,'Partial exit checks preserve the last universe scan');
 await tick(1.12,{skip:15000});
 assert.equal(lab.view().asOf,at,'Regular scan proceeds on time');
 await begin();
 await tick(1.2);await tick(1.2);
 const invalid=JSON.parse(await fs.readFile(file,'utf8'));
 invalid.lanes.find(l=>l.chain==='base'&&l.style==='flip').open=structuredClone(lane().open);
 invalid.lanes.find(l=>l.open).open.plan.remaining++;
 await fs.writeFile(file,JSON.stringify(invalid));
 lab=createTraderLab({now,file,legacyFile});await lab.load();
 assert.equal(lab.view().status,'storage error','Invalid partial ledger never falls back to v1');
 console.log('PASS five-chain runners, fast trims, 2× and 3× ladders, net recovery, gaps, trail, realized costs, paired exits, restart and migration.');
}finally{
 for(const f of [file,legacyFile])await fs.rm(f,{force:true});
 await fs.rmdir(dir);
}
