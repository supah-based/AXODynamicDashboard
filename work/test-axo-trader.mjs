import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import {createTraderLab,styles} from './axo-trader-lab.mjs';

let at=Date.now()-50*86400000;
const now=()=>at;
const base=at;
export function fixtureRows(seenAt,index=1,price=1){
 return Desk.CHAIN_IDS.flatMap(chain=>styles.map(({key},i)=>{
  const n=index*3+i;
  const id=k=>chain==='solana'?('6'.repeat(30)+String(k).replace(/0/g,'A').padStart(6,'B')):'0x'+k.toString(16).padStart(40,'0');
  return {quality:'current',risk:{status:'screened',fresh:true},activity:{pace:2},
   project:{chain,price,address:id(n),pair:id(10100+n),symbol:['ALFA','BETA','GAMMA'][i],liquidity:180000,marketCap:800000,volume5:10500,
    transactions:{m5:{buys:32,sells:18}},change1:key==='flip'?-8:5,changes:{m5:key==='break'?4:1},createdAt:seenAt-(i===2?2:120)*3600000,seenAt}};
 }));
}
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-trader-'));
try{
 const file=path.join(dir,'trader.json');
 let lab=createTraderLab({now,file});await lab.load();
 const scan=async(rows)=>{await lab.observe({asOf:at,rows});return lab.view().lanes;};
 const tick=(delta=60000)=>{at+=delta;};
 const rows=fixtureRows(at);
 const first=await scan(rows);
 assert.equal(first.length,15);
 assert.ok(first.every(l=>l.order&&!l.open));
 assert.deepEqual(first,await scan(rows));
 tick();assert.ok((await scan(rows)).every(l=>!l.open),'Same quote cannot fill an order');
 tick();
 const afterFill=await scan(fixtureRows(at));
 assert.ok(afterFill.every(l=>l.open&&l.open.quote.pnl<0&&l.realized===0),'Entry and estimated exit costs');
 lab=createTraderLab({now,file});await lab.load();
 assert.deepEqual(lab.view().lanes,afterFill);
 tick();
 const high=await scan(fixtureRows(at,1,1.22));
 assert.ok(high.every(l=>l.open.exit.reason==='Target'&&!l.closed),'No fill at triggering price');
 tick();
 const other=fixtureRows(at,2);
 assert.ok((await scan(other)).every(l=>l.open&&!l.open.quote),'Unknown marks stay unresolved on pool change');
 tick();
 const closed=await scan(fixtureRows(at,1,1.15));
 assert.ok(closed.every(l=>l.wins===1&&l.closed===1&&l.realized>0&&l.recent[0].exitPrice===1.15));
 assert.ok(closed.every(l=>l.realized===l.recent[0].pnl&&l.cash===lab.view().seed+l.realized));
 tick(360000);
 const blocked=fixtureRows(at,3);
 for(const r of blocked)r.risk.excluded=true;
 assert.ok((await scan(blocked)).every(l=>!l.order));
 tick();const old=fixtureRows(at-121000);
 assert.ok((await scan(old)).every(l=>!l.order));
 tick();await scan(fixtureRows(at,4));tick(4*60000);
 assert.ok((await scan(fixtureRows(at,4))).every(l=>!l.open&&l.missed===1));
 tick();await scan(fixtureRows(at,5));tick();await scan(fixtureRows(at,5));
 tick();await scan(fixtureRows(at,5,.8));tick();
 const loss=await scan(fixtureRows(at,5,.7));
 assert.ok(loss.every(l=>l.closed===2&&l.recent[0].exitReason==='Stop'&&l.realized<0&&l.maxDrawdown>0));
 at=base;
 lab=createTraderLab({now});
 for(let i=1;i<=31;i++){
  tick(86400000);await scan(fixtureRows(at,i));
  tick();await scan(fixtureRows(at,i));
  tick();await scan(fixtureRows(at,i,1.21));
  tick();await scan(fixtureRows(at,i,1.17));
  assert.ok(lab.view().lanes.every(l=>l.stats.proven===(i>=30)));
 }
 assert.ok(lab.view().lanes.every(l=>l.stats.risk===1));
 tick(300000);assert.equal(lab.view().status,'dated');
 lab=createTraderLab({now});
 const disqualified=fixtureRows(at);
 disqualified.forEach((r,i)=>{
  if(i%3===0)r.project.change1=1100;
  else if(i%3===1)r.project.observationStatus='stale';
  else r.risk.status='flagged';
 });
 assert.ok((await scan(disqualified)).every(l=>!l.order));
 const source=()=>fixtureRows(at).map(r=>({...r,project:{...r.project,provider:'A'}}));
 tick();await scan(source());assert.equal(lab.tracked().length,15);
 tick();assert.ok((await scan(fixtureRows(at))).every(l=>l.order&&!l.open),'Never switch quote providers mid-trade');
 tick();await lab.observe({rows:[],asOf:at},source());
 assert.ok(lab.view().lanes.every(l=>l.open),'Can follow a pool after it drops from the shortlist');
 tick();const dangerous=source();dangerous.forEach(r=>r.execution={status:'restriction'});
 assert.ok((await scan(dangerous)).every(l=>l.open.exit.reason==='Risk flagged'&&!l.open.quote));
 tick();assert.ok((await scan(source())).every(l=>l.closed===1&&l.realized<0));
 lab=createTraderLab({now});
 for(let i=1;i<=10;i++){
  tick(86400000);await scan(fixtureRows(at,i));
  tick();await scan(fixtureRows(at,i));tick();await scan(fixtureRows(at,i,.90));tick();await scan(fixtureRows(at,i,.90));
 }
 assert.ok(lab.view().lanes.every(l=>l.stats.risk===.5&&!l.stats.proven),'Trim subsequent sizes after weak results');
 const corrupt=JSON.parse(await fs.readFile(file,'utf8'));corrupt.lanes[1].results[0].returnPct=null;
 await fs.writeFile(file,JSON.stringify(corrupt));
 const invalid=createTraderLab({file,now});await invalid.load();assert.equal(invalid.view().status,'storage error');
 await fs.writeFile(file,'bad file');const broken=createTraderLab({file,now});await broken.load();
 assert.equal(broken.view().status,'storage error');assert.equal(await fs.readFile(file,'utf8'),'bad file');
 assert.equal(createTraderLab({enabled:false,now}).view().status,'paused');
 console.log('PASS 5 chains × 3 strategies, dated fills, fees, stops, missing exits, atomic reload, corrupt-state refusal and 31 simulated days of size calibration.');
}finally{await fs.rm(path.join(dir,'trader.json'),{force:true});await fs.rmdir(dir);}
