import assert from 'node:assert/strict';
import {verdict,experiments,stopBuffer} from './axo-sniper-tuning.mjs';

const day=86400000,start=Date.UTC(2026,11,30),at=start+day;
const first={at:at-60000,price:98,anchor:{support:90,buyers1:15}};
const row={project:{price:99,liquidity:100000,seenAt:at},activity:{buyers1:18}};
const ticks=a=>a.map((price,i)=>({price,liquidity:100000,seenAt:at-(a.length-i)*60000}));
const hist=ticks([110,90,95,93,97,98]);
const trial=(style,h=hist,r=row)=>verdict(style,first,r,h,at).vote;
for(const style of ['dip','reclaim','absorb','confirm'])assert.equal(trial(style),'keep',style);
assert.equal(trial('dip',ticks([110,90,94,96,98])),'skip');
assert.equal(trial('dip',ticks([110,91,92,94,98])),'unknown');
assert.equal(trial('reclaim',hist.concat({seenAt:at-30000,price:97})),'skip');
assert.equal(trial('absorb',hist,{project:{...row.project,liquidity:96999}}),'skip');
assert.equal(trial('absorb',hist.slice(-1)),'unknown');
assert.equal(trial('confirm',hist,{...row,activity:{buyers1:15}}),'skip');
assert.equal(trial('confirm',hist,{project:row.project}),'unknown');
assert.equal(trial('confirm',hist,{...row,project:{...row.project,seenAt:first.at}}),'unknown');

// Sizing reads prior closes in this lane. No still-pending or same-tick data.
const stop={entryAt:at-60000,exitSignalAt:at-30000,closedAt:at-1000,price:100,exitReason:'Stop'};
const results=[96,95,94,93,80].map(exitPrice=>({...stop,exitPrice}));
const buffer=r=>stopBuffer({results:r},{stop:4},at);
assert.equal(buffer(results.slice(1)).points,0);
assert.deepEqual(buffer([...results,{...stop,exitPrice:20,closedAt:at},
 {...stop,exitPrice:50,plan:{legs:[{}]}},{...stop,exitPrice:20,exitReason:'Trailing stop'}]),{samples:5,points:3});
assert.deepEqual(buffer([...results,...Array(20).fill({...stop,closedAt:at-500,exitPrice:96})]),{samples:20,points:0});

function trade(i,skip){
 const signalAt=start+Math.floor(i/2)*day+1000*i;
 const pnl=skip?-200:400;
 return {signalAt,closedAt:signalAt+60000,chain:'base',address:'0x'+(i+1).toString(16).padStart(40,'0'),
  pnl,debit:10000,finalNet:10000+pnl,finalFee:20,costs:40,setup:{test:{revision:'filters-1',at:signalAt,vote:skip?'skip':'keep'}}};
}
const rows=Array.from({length:44},(_,i)=>trade(i,i%2===1));
const state={asOf:start+28*day,testStart:start,lanes:[{chain:'base',style:'dip',closed:44,results:rows}]};
const previous=()=>experiments(state)[1].results[0];
assert.equal(previous().status,'repeat');
assert.equal(previous().filtered,8800);
assert.equal(previous().net,4400);
assert.ok(previous().stressDelta>4400);
assert.equal(experiments(state)[0].results[0].closed,0);
state.lanes[0].reserved=[trade(20,true)];
assert.equal(previous().status,'unresolved');
state.lanes[0].reserved=[];
rows[1].setup.test.vote='unknown';
assert.equal(previous().filtered,8600);
assert.equal(previous().unknown,1);
rows[1].setup.test.at+=1;
assert.equal(previous().closed,43);
delete rows[2].setup.test;
assert.equal(previous().closed,42);
rows[3].pnl=0;
assert.equal(previous().stressDelta,null);
assert.equal(previous().status,'insufficient');
state.lanes[0].closed=45;
assert.equal(previous().status,'truncated');
console.log('PASS four frozen entry filters, same fills, missing data, fixed periods, reserves, rollover and lagged stop buffer.');
