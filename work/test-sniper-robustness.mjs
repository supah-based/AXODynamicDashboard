import assert from 'node:assert/strict';
import {comparison,stressTrade} from './axo-sniper-performance.mjs';

const day=86400000,minute=60000,epoch=Date.UTC(2026,0,1);
const rules=[{key:'dip'}],chain='base',style='dip';
const address=n=>'0x'+String(n+1).padStart(40,'0');
function trade(i,pnl=100){
 const date=i<20?i%7:7+i%3,signalAt=epoch+date*day+i*minute;
 const entryAt=signalAt+minute,closedAt=entryAt+5*minute;
 return {chain,style,address:address(i%10),signalAt,entryAt,closedAt,debit:2500,pnl,costs:40,
  entryCosts:{fee:5,network:5,tax:0,slippage:5,impact:5},finalNet:2500+pnl,finalFee:20,
  setup:{score:90},plan:{profile:'protected',fees:0,received:0,legs:[]}};
}
const full=()=>Array.from({length:30},(_,i)=>trade(i));
const lane=(results,extra={})=>({chain,style,closed:results.length,results,missed:0,...extra});
const state=(results,extra)=>({version:'sniper-1',asOf:epoch+10*day,startedAt:epoch,lanes:[lane(results,extra)]});
const stats=(results,extra)=>comparison(state(results,extra),{lanes:[]},rules).performance[0];

// Entry principal 2480 and gross sale 2620 cost an extra 13+14 cents at 50bp.
// These are incremental costs. Existing fees have already reduced reported P&L.
const single=trade(0);
assert.equal(stressTrade(single,0),100);
assert.equal(stressTrade(single,50),73);
assert.equal(stressTrade(single,100),48);
const trimmed={...single,plan:{legs:[{net:980,fee:21}],received:980,fees:21},costs:61,finalNet:1620};
assert.equal(stressTrade(trimmed,50),72,'round the entry, trim and final exit independently');
assert.equal(stressTrade(trimmed,100),47);
assert.equal(stressTrade({...trimmed,entryCosts:undefined},50),72,'legacy control fees are recoverable');
assert.equal(stressTrade({...single,entryCosts:undefined,costs:undefined},50),null);
for(const corrupt of [{pnl:110},{finalFee:-1},{costs:50},{entryCosts:{}},{finalNet:null},
 {plan:{legs:[{fee:12}]}},{plan:{...trimmed.plan,fees:0}},{plan:{...trimmed.plan,received:981}}]){
 assert.equal(stressTrade({...trimmed,...corrupt},50),null);
}
for(const bps of [-1,0.5,NaN,null,'50',10001])assert.equal(stressTrade(single,bps),null);
const baseline=full(),before=JSON.stringify(baseline),score=stats(baseline);
assert.equal(JSON.stringify(baseline),before);
assert.equal(score.review,'review');
assert.deepEqual([score.trainCount,score.holdoutCount,score.purgedCount,score.holdoutDays,score.holdoutTokens],[20,10,0,3,10]);
assert.deepEqual([score.stressCount,score.stressed50,score.stressed100,score.holdoutStressed50],[30,2190,1440,730]);
assert.deepEqual([score.debit,score.roiPct,score.stressRoiPct,score.conservativeNet],[75000,4,2.92,2190]);
assert.deepEqual([stats([]).roiPct,stats([]).stressed50,stats([]).conservativeNet],[null,null,null]);

// The holdout begins exactly seven days after start. An overlapping decision
// stays in total P&L but was unresolved at the cutoff and must not train.
const overlap=full();overlap[0].closedAt=epoch+7*day;
const boundary=stats(overlap);
assert.deepEqual([boundary.net,boundary.trainCount,boundary.holdoutCount,boundary.purgedCount,boundary.review],[3000,19,10,1,'insufficient']);
const start=full();start[0].signalAt=epoch+7*day;start[0].entryAt=start[0].signalAt+minute;start[0].closedAt=start[0].entryAt+minute;
assert.equal(stats(start).holdoutCount,11);
const thin=full();for(const t of thin.slice(-10))t.address=address(1);
assert.equal(stats(thin).review,'insufficient','ten observations of one asset are not ten independent assets');
const concentrated=full().map((t,i)=>trade(i,i<20||i%3===0?100:10));
assert.equal(stats(concentrated).review,'weak','the later profit disappears without one strong day');
const byAsset=full().map((t,i)=>trade(i,i<20||i%5===0?150:10));
for(const [i,t] of byAsset.entries())if(i>=20)t.address=address(i%5);
assert.equal(stats(byAsset).review,'weak','repeated wins on a single token cannot carry the later sample');
assert.equal(stats(full().map((_,i)=>trade(i,10))).review,'weak','friction erased nominal gains');
const broken=full();delete broken[3].finalFee;
const partial=stats(broken);
assert.deepEqual([partial.stressCount,partial.stressed50,partial.stressed100,partial.stressRoiPct,partial.conservativeNet,partial.review],[29,null,null,null,null,'insufficient']);
const model=full();model[0].setup.paper={venue:'PumpSwap'};
assert.equal(stats(model).review,'model');

// Unpriced reserves and live risk neither fabricate closes nor add marked wins.
// Realized trims reduce the principal still at risk, with zero downside floor.
const unresolved=stats(full(),{reserved:[{debit:2500,plan:{received:500}},{debit:1200,plan:{received:1350}}],open:{debit:1500,quote:{net:9999}}});
assert.deepEqual([unresolved.closed,unresolved.net,unresolved.openCount,unresolved.reserveCount,unresolved.reserveRisk,unresolved.conservativeNet,unresolved.review],[30,3000,1,2,2000,-1310,'insufficient']);
assert.equal(stats([],{reserved:[{debit:2500}]}).conservativeNet,-2500);
assert.equal(stats(full(),{open:{debit:10}}).review,'insufficient');
assert.equal(stats(full(),{reserved:[{debit:10}]}).review,'insufficient');

// Paired arm coverage is independent. A missing or future comparison quote
// must not erase a valid match for the other arm or manufacture a zero return.
const pairs=full();
const close=(t,pnl)=>({pnl,at:t.entryAt+minute,closedAt:t.entryAt+2*minute});
pairs[0].plan.baseline=close(pairs[0],110);
pairs[1].plan.trailing=close(pairs[1],50);
pairs[2].plan.baseline=close(pairs[2],120);pairs[2].plan.trailing=close(pairs[2],130);
pairs[3].plan.baseline={...close(pairs[3],500),closedAt:epoch+11*day};
pairs[3].plan.trailing={...close(pairs[3],500),at:pairs[3].entryAt-1};
const matches=stats(pairs);
assert.deepEqual([matches.paired,matches.fixedPairs,matches.trailPairs,matches.vsFixed,matches.vsTrail],[1,2,2,-30,20]);
const independent=stats(pairs.slice(0,1));
assert.deepEqual([independent.paired,independent.fixedPairs,independent.trailPairs,independent.vsFixed,independent.vsTrail],[0,1,0,-10,null]);
const shared=state(full());
comparison(shared,{lanes:[]},rules);
const refreshed=comparison(shared,{lanes:[lane([trade(0)])]},rules);
assert.ok(refreshed.performance.some(r=>r.version==='control-2'&&r.closed===1));
console.log('PASS Sniper per-fill stress, open downside, purged split, evidence concentration and independent alternative coverage.');
