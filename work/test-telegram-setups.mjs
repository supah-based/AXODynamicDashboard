import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fixture,hex} from './test-telegram-fixture.mjs';
import {majorEvents} from './axo-telegram.mjs';
import {keyboard} from './axo-telegram-post.mjs';
import {participation,holderChange,catalyst} from './axo-telegram-setups.mjs';
import {dailyPlan,calibration,weakHistory,quietUntil,sampleCrossings,shortlist,qualify} from './axo-telegram-policy.mjs';
import {createSecurityApi} from './axo-security-api.mjs';
import {createHolderHistory} from './axo-holder-history.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';

const hour=3600000,min=60000,day=24*hour,at=Date.UTC(2026,11,11,12);
function candidate(prices=[1.91,1.94,1.92,1.95,1.98],chain='base'){
 const f=fixture(at,1,chain);
 f.sample.signals.live=[];
 f.row.points=prices.map((p,i)=>[at-(prices.length-i)*2*min,p]);
 f.research.contract={...f.identity,kind:chain==='solana'?'mint':'contract',status:'available',height:80,observedAt:at};
 f.research.eligible=false;
 f.research.entry.status='unknown';
 f.row.activity.sustained=false;
 return f;
}
const alerts=f=>majorEvents(f.sample,[],at,f.readSetup);
for(const chain of ['solana','base','bsc','arc','robinhood']){
 const f=candidate(undefined,chain);
 assert.equal(alerts(f)[0].entry.kind,'breakout');
 assert.equal(alerts(f)[0].entry.score,87);
 assert.match(alerts(f)[0].caption,/2.6% above prior high/);
 assert.equal(alerts(f)[0].caption.includes('undefined'),false);
}
for(const edit of [
 f=>f.row.points.splice(-2),f=>f.row.points.reverse(),f=>f.row.points.forEach(r=>r[0]=at-min),
 f=>f.row.points[4][1]=1.72,f=>f.row.points[4][1]=2.33,
 f=>f.project.price=2.48,f=>f.project.transactions.h1.buys=800,
 f=>f.project.transactions.h1.buys=null,f=>f.project.volume1=700000,
 f=>f.row.activity.buyers5=2,f=>f.row.activity.liquidityChange=null,
 f=>f.research.contract.address=hex(40),f=>f.research.contract.mintAuthority='active',
 f=>f.research.contract.observedAt=at-6*min,f=>f.research.contract=null,
 f=>f.research.entry.status='wait · extended',f=>f.research.technical={status:'available',rsi14:83},
 f=>f.research.riskStatus='unknown',f=>f.research.execution.status='unknown',
 f=>f.row.promoted=true,f=>f.row.quality='conflict'
]){
 const f=candidate();edit(f);assert.equal(alerts(f).length,0,String(edit));
}
const young=candidate();young.project.createdAt=at-18*min;
const forming=candidate([1.93,1.94,1.97,1.95,1.96]);
const early=shortlist(forming.sample,[],at,{prepareEarly:true});
assert.equal(early[0].researchOnly,true);
assert.equal(qualify(early[0],forming.research,at),null);
assert.equal(alerts(forming).length,0,'one crossing can start research only');
assert.equal(participation(young.row),null);
young.row.activity.prior={at:at-6*min,volume:12000,trades:20,liquidity:740000};
assert.equal(alerts(young)[0].entry.kind,'breakout');
assert.match(alerts(young)[0].caption,/earlier 5m/);
young.row.activity.prior.at=at-4*min;
assert.equal(alerts(young).length,0);
const bounce=candidate([2.35,2.1,1.88,1.90,1.94]);
bounce.project.change1=-9;bounce.project.change24=-27;
assert.equal(alerts(bounce)[0].entry.kind,'bounce');
assert.match(alerts(bounce)[0].caption,/27.0% dip/);
bounce.row.points.at(-1)[1]=1.89;assert.equal(alerts(bounce).length,0);
bounce.row.points.at(-1)[1]=1.94;bounce.project.price=2.15;assert.equal(alerts(bounce).length,0);

const growth=candidate([1.98,2.01,1.95,1.96,1.99]);
assert.equal(alerts(growth).length,0);
const holder={status:'available',source:'GoPlus',before:1000,after:1030,delta:30,from:at-hour,to:at};
growth.row.holders={count:1030,at,trends:{h1:holder}};
assert.equal(alerts(growth)[0].entry.kind,'accumulation');
assert.match(alerts(growth)[0].caption,/1,030 holders · \+30 \(\+3\.0%\) in 1h/);
for(const bad of [{from:at-20*min},{to:at+1},{source:'Other'},{delta:100},{after:1040},{before:0}]){
 growth.row.holders.trends.h1={...holder,...bad};
 assert.equal(alerts(growth).length,0);
}
growth.row.holders.trends.h24={...holder,from:at-day};
assert.equal(holderChange(growth.row,at).minutes,1440);
const profile='https://x.com/fixture',url=profile+'/status/1291441';
const post={text:'Mainnet is now live',url,publishedAt:at-2*hour};
const social={profile,identity:{...growth.identity,conflict:false},direct:{status:'available',checkedAt:at,url:profile,posts:[post]}};
growth.research.social=social;
const event=alerts(growth)[0];
assert.match(event.caption,/Project reports launch/);assert(!event.caption.includes(post.text));
assert.equal(keyboard(event).inline_keyboard.at(-1)[0].url,url);
for(const bad of [{publishedAt:at-day-1},{publishedAt:at+1},{text:'Mainnet is not live'},{text:'Mainnet is now live?'},
 {text:'We will launch soon'},{text:'High volume!'},{pinned:true},{url:'https://x.com/another/status/89911'}]){
 social.direct.posts=[{...post,...bad}];assert.equal(catalyst(growth.project,{social},at),null);
}
social.direct.posts=[post];social.identity.conflict=true;
assert.equal(catalyst(growth.project,{social},at),null);
const launch={...growth.identity,graduated:true,graduatedAt:at-hour,originEvidence:{...growth.identity,kind:'launchpad',observedAt:at}};
assert.match(catalyst(growth.project,{launch},at).label,/graduation/);
launch.pool=hex(888);assert.equal(catalyst(growth.project,{launch},at),null);

const sent=[1,2,3].map(i=>({time:at-i*hour,report:{}}));
const ladder=[];
const level=(score,price,time)=>sampleCrossings(ladder,'token',{entry:{score,price,kind:'breakout'},project:growth.identity},time);
assert(level(76,1,at-20*min));
assert(level(86,1.1,at-15*min));
assert(!level(87,1.2,at-10*min));
assert(level(90,1.3,at-5*min));
assert.deepEqual(ladder.map(t=>t.thresholds),[[75],[80,85],[90]]);
assert.equal(ladder[2].entry.price,1.3);
assert.equal(calibration(ladder,at).byKind.breakout.count,1);
assert.equal(calibration(ladder,at).byScore[75].count,1);
assert(level(90,1.1,at+day-12*min));
assert.deepEqual(ladder.at(-1).thresholds,[75,80,85]);
assert.deepEqual(dailyPlan(sent,at),{posted:3,threshold:85});
assert.equal(dailyPlan(sent,at+day-2*hour).threshold,80);
assert.equal(quietUntil(sent,at),at-hour+15*min);
const trials=Array.from({length:12},(_,i)=>({key:String(i),time:at-i*8*hour,report:{},
 entry:{score:80+i,kind:'bounce'},results:{1:{net:i<8?-4:1},6:{missing:true}}}));
const stats=calibration(trials,at);
assert.equal(stats.byScore[80].count,12);
assert.equal(stats.byScore[85].count,7);
assert.equal(stats.byScore[90].count,2);
assert.equal(stats.byKind.bounce.results[6].missing,12);
assert(weakHistory(stats.byKind.bounce));
const losses=calibration(trials.map((t,i)=>({...t,results:{1:{net:i===0?-50:2}}})),at).byKind.bounce;
assert.equal(losses.results[1].medianNetPct,2);
assert.equal(losses.results[1].meanNetPct,-2.33);
assert.equal(losses.results[1].worstNetPct,-50);
assert(weakHistory(losses),'frequent minor gains cannot mask a larger loss');
assert(!weakHistory(stats.byScore[90]));
assert(!weakHistory(calibration(trials.map(t=>({...t,key:'one'})),at).byKind.bounce));
assert(!weakHistory(calibration(trials.map((t,i)=>i<10?{...t,time:at-i*min}:{...t,results:{}}),at).byKind.bounce),
 'pending observations on other days cannot establish historical coverage');

// Check the actual cache plumbing, exact-provider observations and the signal
// book with a pool that has less than one hour of history.
const dir=await mkdtemp(path.join(tmpdir(),'axo-holder-observations-'));
try{
 let clock=at-hour,count=1000;
 const now=()=>clock,holders=createHolderHistory({path:path.join(dir,'sample.json'),now});
 const f=candidate();
 const security=createSecurityApi({now,observeHolders:holders.observe,fetchImpl:async()=>({ok:true,json:async()=>({result:{
  [f.identity.address]:{holder_count:count,is_honeypot:0,cannot_sell_all:0,owner_change_balance:0}
 }})})});
 await security.security(f.identity);clock=at-10*min;count=1030;await security.security(f.identity);
 assert.equal(security.local(f.identity).holderTrends.h1.delta,30);
 const book=createSignalBook({now,getContract:async p=>({...p,observedAt:clock,kind:'contract',height:907,status:'available'})});
 const desk=createTradingDesk({now,signalBook:book,getRisk:security.local,getPools:()=>[f.project]});
 const prices=[1.91,1.94,1.92,1.95,1.98,2];
 for(const [i,price] of prices.entries()){
  clock=at-(5-i)*2*min;
  Object.assign(f.project,{price,createdAt:at-28*min,seenAt:clock,volume5:i===5?50000:14000});
  f.project.transactions.m5=i===5?{buys:45,sells:15}:{buys:12,sells:7};
  await security.security(f.identity);
  await desk.scan();
 }
 await book.confirm(f.identity);
 const sample=desk.snapshot({refresh:true});
 const current=sample.rows[0];
 assert.equal(current.activity.prior.at,at-6*min);
 assert.equal(current.points.length,6);
 assert.equal(holderChange(current,at).delta,30);
 assert.equal(majorEvents(sample,[],at,()=>({...f.research,contract:book.contract(f.identity)}))[0].entry.kind,'breakout');
 assert.equal(book.priorActivity({...f.project,provider:'Different'}),null);
}finally{await rm(dir,{recursive:true,force:true});}
console.log('PASS observed breakouts, early pools, dip repair, holder growth, dated catalysts, cost tracking, threshold comparison, weak groups and live desk cache paths.');
