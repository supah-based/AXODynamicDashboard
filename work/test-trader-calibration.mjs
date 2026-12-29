/* No provider, wallet, network or production state. All monetary values in cents. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createTraderLab} from './axo-trader-lab.mjs';

const minute=60000,hour=60*minute,day=24*hour,seed=50000;
let at=Date.UTC(2026,1,1,1);
const now=()=>at;
const address=n=>'0x'+n.toString(16).padStart(40,'0');
function pool(index=1,price=1,opts={}){
 const project={chain:'base',provider:'A',address:address(index),pair:address(index+1000),symbol:'P'+index,
  price,seenAt:at,liquidity:120000,marketCap:800000,volume1:50000,volume5:11000,
  transactions:{m5:{buys:32,sells:18}},change1:-7,changes:{m5:3},createdAt:at-6*day,...opts};
 return {quality:'current',risk:{status:'screened',fresh:true,observedAt:at},activity:{pace:2,sustained:true},project};
}
const assessEntry=()=>({conviction:55,checked:true,stage:'watch'});
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-calibration-'));
const file=path.join(dir,'trader.json');
let lab;
const lane=(style='flip')=>lab.view().lanes.find(l=>l.chain==='base'&&l.style===style);
const scan=async(...rows)=>{await lab.observe({asOf:at,rows});assert.equal(lab.view().status,'running');};
const advance=async(delta=minute,index=1,price=1,opts)=>{at+=delta;await scan(pool(index,price,opts));};
try{
 lab=createTraderLab({now,file,assessEntry});
 await scan(pool());
 await advance();
 const original=lane(),pos=original.open;
 at=pos.until;
 await scan();
 assert.equal(lane().open.exit.reason,'Time limit');
 at+=6*hour-minute;
 await scan();
 assert.ok(lane().open);
 at+=minute;
 await lab.monitor([]);
 const marked=lane();
 assert.equal(marked.open,null);
 assert.equal(marked.cash,original.cash,'No refund on quarantine');
 assert.equal(marked.reserve,pos.debit);
 assert.equal(marked.realized,-pos.debit);
 assert.equal(marked.reserved[0].fees,pos.fee);
 assert.equal(marked.closed,0);
 assert.ok(marked.maxDrawdown>=7.5&&marked.paused);
 assert.equal(marked.stats.risk,.5);
 assert.equal(lab.tracked(true).length,1);
 const reservedFile=await fs.readFile(file,'utf8');
 lab=createTraderLab({now,file,assessEntry});await lab.load();
 assert.deepEqual(lane(),marked);
 for(const wrong of [
  ()=>pool(1,1,{provider:'B'}),()=>pool(1,1,{pair:address(7777)}),
  ()=>pool(1,1,{volume5:10}),()=>pool(1,1,{transactions:{m5:{sells:0}}}),
  ()=>({...pool(),execution:{status:'restriction'}}),()=>pool(1,1,{seenAt:marked.reserved[0].reservedAt})
 ]){
  at+=minute;await lab.monitor([wrong()]);
  assert.equal(lane().reserved.length,1);
  assert.equal(lane().cash,original.cash);
 }
 at+=day;
 await scan(pool(1,1,{provider:'B'}),pool(2));
 assert.equal(lane().order.symbol,'P2','Reserved token is blocked even at a different venue');
 assert.equal(lane().order.limit,Math.floor(original.cash*.05));
 await advance(minute,2);
 const second=lane().open;
 assert.equal(lab.tracked().length,2);
 at+=minute;
 await lab.monitor([pool(1,.75)]);
 const recovered=lane(),trade=recovered.recent[0];
 assert.equal(recovered.reserve,0);
 assert.equal(recovered.recovered,1);
 assert.equal(recovered.closed,1);
 assert.equal(recovered.recoveryNet,trade.finalNet);
 assert.equal(recovered.realized,trade.pnl);
 assert.equal(recovered.cash,original.cash-second.debit+trade.finalNet);
 assert.equal(recovered.costs,pos.fee+trade.finalFee);
 assert.equal(trade.recoveredAt,at);
 assert.equal(trade.reservedAt,marked.reserved[0].reservedAt);
 assert.equal(trade.exitReason,'Time limit');
 assert.deepEqual(recovered.open,second,'Recovering an old position must not close the active one');
 lab=createTraderLab({now,file,assessEntry});await lab.load();
 at+=minute;await lab.monitor([pool(1,1.8)]);
 assert.equal(lane().cash,recovered.cash,'Never repeat recovery after restart');
 assert.equal(lane().closed,1);
 const bad=JSON.parse(reservedFile),broken=bad.lanes.find(l=>l.reserved?.length);
 broken.reserved.push({...broken.reserved[0]});
 await fs.writeFile(file,JSON.stringify(bad));
 lab=createTraderLab({now,file,assessEntry});await lab.load();
 assert.equal(lab.view().status,'storage error','Duplicate pending recovery refused');

 // Prior trims remain credited. Their basis and costs cannot be deducted twice.
 lab=createTraderLab({now,assessEntry:()=>({conviction:67,checked:true,stage:'watch'})});
 await scan(pool());await advance();await advance(3*minute,1,1.2);await advance(minute,1,1.21);
 const partial=lane(),trim=partial.open.plan.legs[0];
 assert.ok(trim.net>0);
 at=partial.open.until+6*hour;await scan();
 assert.equal(lane().reserved.length,1,'A missing token needs no further ticks to age out');
 assert.equal(lane().reserve,partial.open.basis);
 assert.equal(lane().realized,trim.net-partial.open.debit);
 assert.equal(lane().reserved[0].fees,partial.open.fee+trim.fee);
 await advance(minute,1,.6);
 const closed=lane().recent[0];
 assert.equal(seed+closed.pnl,lane().cash);
 assert.equal(closed.pnl,trim.net+closed.finalNet-partial.open.debit);
 assert.equal(lane().costs,partial.open.fee+trim.fee+closed.finalFee);

 // A shallow scalp cannot cover a modeled round trip within its stop.
 lab=createTraderLab({now,assessEntry});
 await scan(pool(1,1,{change1:3,volume5:2000}),pool(2,1,{chain:'arc',marketCap:null}));
 const d=lab.view().diagnostics;
 assert.equal(d.arc.seen,1);assert.equal(d.arc.reason,'Missing market cap');
 assert.equal(d.base.qualified,0);assert.equal(d.base.reason,'Round trip too expensive');
 assert.equal(d.solana.reason,'No pools in sample');
 assert.equal(lane('scalp').order,null);
 await advance(minute,1,1,{change1:3});
 assert.ok(lane('scalp').order);
 await advance(minute,1,1,{change1:3,volume5:2000});
 assert.equal(lane('scalp').lastMiss.reason,'Round trip too expensive');

 // No lookahead: only completed attempts affect future order size.
 lab=createTraderLab({now,assessEntry});
 for(let i=1;i<=20;i++){
  await advance(minute,i);
  assert.equal(lane().order.limit,3750);
  at+=4*minute;await scan();
 }
 assert.equal(lane().stats.fillRate,0);
 assert.equal(lane().stats.risk,.5);
 await advance(minute,20);
 assert.equal(lane().order,null);
 await advance(minute,21);
 assert.equal(lane().order.limit,2500);
 assert.equal(lane().stats.hitRate,null);
 assert.equal(lane().stats.proven,false);

 lab=createTraderLab({now,assessEntry});
 const lose=async()=>{await advance();await advance(minute,1,.9);await advance(minute,1,.89);};
 await scan(pool());await lose();
 assert.equal(lane().closed,1);
 await advance(hour);
 assert.equal(lane().order,null);
 await advance(6*hour);
 assert.ok(lane().order);
 await lose();
 assert.equal(lane().closed,2);
 await advance(day);
 assert.equal(lane().order,null);
 assert.equal(lane().stats.hitRate,0);
 assert.ok(lane().stats.net<0);
 await advance(3*day);
 assert.ok(lane().order);
 console.log('PASS paper reserve and recovery, partial trims, persistence, cost gates, cooldowns, diagnostics and historical sizing.');
}finally{
 await fs.rm(file,{force:true});await fs.rmdir(dir);
}
