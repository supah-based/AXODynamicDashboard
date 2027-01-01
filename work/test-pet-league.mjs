// Isolated league and radar checks. Native XP amounts are fixture receipts.
// Identity and upstream issuance are tested separately in test-hatchery-heat.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {publicOrigin} from './axo-request-origin.mjs';
import {createPetService,petPools} from './axo-pet-service.mjs';
import {createPet} from './axo-pet-battle.mjs';
import {discovery,leagueView,reviewLeague,playHunt,recordForecast,alphaRadar} from './axo-pet-league.mjs';

const hour=3600000,day=24*hour,monday=Date.UTC(2026,11,28),start=monday+8*hour;
const addr=n=>'0x'+String(n).padStart(40,'0');
const A=addr(101),B=addr(102);
const sample=(n,seenAt=start,over={})=>({project:{
 address:addr(n),chain:'base',pair:addr(1000+n),provider:'Sample',seenAt,
 symbol:'FISH'+n,observationStatus:'available',price:n*2,
 liquidity:20000*n,volume1:1000*n*n,transactions:{h1:{buys:8,sells:4}},...over
},risk:{status:'screened',fresh:true,observedAt:seenAt}});
const pools=(rows,t=start)=>petPools({rows},t);
const candidates=pools([sample(1),sample(2),sample(3)]);
const receipt=(n,patch={})=>({source:'hatchery',status:'confirmed',id:'private-scout-'+n,chain:'base',address:addr(n),
 pool:addr(1000+n),symbol:'FISH'+n,at:start,petXP:9,epochXP:3,epoch:'AXO-2026-W53',share:true,radar:true,...patch});
const blank=()=>({players:{[A]:createPet(),[B]:createPet()}});
const state=blank();
const mine=(data,t=start)=>leagueView(data,A,t).mine;
assert.equal(candidates.size,3);
for(const patch of [{source:'solana'},{petXP:0},{petXP:-3},{status:'pending'},{firstScout:false},{at:start+1},{at:monday-1}]){
 discovery(state,A,receipt(1,patch),candidates,start);
}
assert.equal(mine(state),null);
for(const owner of [A,B]){
 for(const i of [1,1,2,3,4])discovery(state,owner,receipt(i),candidates,start);
 for(let i=1;i<=5;i++)recordForecast(state,owner,{at:start+i,chain:'base',address:addr(i),result:'matched',marked:start+hour+i},start+hour+i);
}
assert.equal(mine(state).today,3);
assert.equal(mine(state).row.finds,3);
assert.equal(mine(state).row.calls,3);
assert.equal(mine(state).row.points,9);
assert.deepEqual(leagueView(state,null,start).leaders.map(r=>r.rank),[1,1]);
const publicView=JSON.stringify(leagueView(state,null,start));
for(const prohibited of [A,B,addr(1),'private-scout-','petXP','epochXP','discoveries'])assert.ok(!publicView.includes(prohibited));
const sign=mine(state).row.alias;
discovery(state,A,receipt(4,{at:start+day}),new Map(),start+day);
assert.equal(mine(state,start+day).row.finds,4);
assert.equal(mine(state,start+day).today,1);
assert.equal(leagueView(state,A,monday+7*day-1).total,2);
assert.equal(leagueView(state,A,monday+7*day).total,0);
assert.equal(mine(state,monday+7*day),null);
discovery(state,A,receipt(1,{at:start+7*day}),new Map(),start+7*day);
assert.equal(mine(state,start+7*day).row.alias,sign);
assert.equal(mine(state,start+7*day).row.points,2);

const trail=blank();
const begin=(p,t)=>playHunt(trail,A,{action:'huntStart'},p,t);
assert.throws(()=>begin(new Map(),start),e=>e.status===409);
assert.throws(()=>begin(pools([sample(1),sample(1,start,{pair:addr(9)}),sample(2)]),start),e=>e.status===409);
assert.throws(()=>begin(candidates,start+420001),e=>e.status===409);
begin(candidates,start);
const expired=mine(trail).hunt;
assert.equal(expired.moves.length,0);
assert.equal(expired.clue.best,undefined);
assert.equal(mine(trail,expired.expires).hunt.expired,true);
const answer=(id,step,pick,time)=>playHunt(trail,A,{action:'huntPick',id,step,pick},new Map(),time);
assert.throws(()=>answer(expired.id,0,1,expired.expires),e=>e.status===409);
const t=expired.expires;
begin(candidates,t);
const hunt=mine(trail,t).hunt;
assert.notEqual(hunt.id,expired.id);
assert.throws(()=>answer(expired.id,0,1,t),e=>e.status===409);
assert.throws(()=>answer(hunt.id,0,-1,t),e=>e.status===400);
assert.throws(()=>answer(hunt.id,1,1,t),e=>e.status===409);
for(const [step,winner] of [1,3,3].entries()){
 const best=hunt.pools.findIndex(p=>p.address===addr(winner));
 const pick=step===1?(best+1)%3:best;
 answer(hunt.id,step,pick,t+step);
 const current=mine(trail,t+step).hunt;
 assert.equal(current.moves[step].best,best);
 assert.equal(current.moves[step].pick,pick);
 assert.throws(()=>answer(hunt.id,step,best,t+step),e=>e.status===409);
}
assert.equal(mine(trail,t+3).row.points,2);
assert.equal(mine(trail,t+3).hunt.done,true);
assert.throws(()=>begin(candidates,t+4),e=>e.status===409);
const tomorrow=start+day;
begin(pools([1,2,3].map(i=>sample(i,tomorrow)),tomorrow),tomorrow);
assert.equal(mine(trail,tomorrow).hunt.moves.length,0);

const baseline=blank(),entry=receipt(1);
baseline.players[A].scouts=[entry];
discovery(baseline,A,entry,candidates,start);
const due=start+hour;
const sustained=sample(1,due,{liquidity:18000,volume1:1250});
const wrongPool=sample(1,due,{pair:addr(8888),volume1:99999});
assert.equal(reviewLeague(baseline,pools([wrongPool],due),due),false);
assert.equal(reviewLeague(baseline,pools([sustained],due),due),true);
assert.equal(reviewLeague(baseline,pools([sustained],due),due),false);
assert.equal(mine(baseline,due).row.points,5);
for(const [condition,expected] of [
 [[], 'missing'], [[wrongPool],'missing'], [[{...sustained,risk:{excluded:true}}],'excluded'],
 [[sample(1,due,{liquidity:17999,volume1:1250})],'reviewed'], [[sample(1,due,{volume1:1249})],'reviewed']
]){
 const data=blank();discovery(data,A,receipt(1),candidates,start);
 assert.ok(reviewLeague(data,pools(condition,due),due+600001));
 assert.equal(mine(data,due).discoveries[0].closed,expected);
 assert.equal(mine(data,due).row.points,2);
}
const delayed=blank(),later=receipt(1,{pool:null});
delayed.players[A].scouts=[later];
discovery(delayed,A,later,new Map(),start);
later.pool=addr(1001);
assert.equal(reviewLeague(delayed,candidates,start+1000),true);
assert.equal(mine(delayed).discoveries[0].pool,addr(1001));
assert.equal(mine(delayed).discoveries[0].base.liquidity,20000);

// Shared and paid are independent requirements. Nothing links public signals
// to wallet identifiers, account nicknames, private XP or raw receipt IDs.
const radar=(data,rows,time=due)=>alphaRadar(data,pools(rows,time),time).rows;
for(const patch of [{share:false},{radar:false},{source:'solana'},{status:'pending'},{firstScout:false},{petXP:0},{pool:addr(8)},{at:due-day}]){
 const data=blank();data.players[A].scouts=[receipt(1,patch)];
 assert.equal(radar(data,[sustained]).length,0);
}
baseline.players[A].scouts.push({...entry});
assert.equal(radar(baseline,[sustained])[0].scouts,1);
baseline.players[B].scouts=[receipt(1)];
const hot=radar(baseline,[sustained])[0];
assert.equal(hot.signal,'building');
assert.equal(hot.scouts,2);
assert.equal(hot.buy,67);
assert.equal(radar(blank(),[sample(1,due,{volume1:7000,transactions:{h1:{buys:6,sells:5}}})]).length,0);
assert.equal(radar(baseline,[sample(1,due,{volume1:7000,transactions:{h1:{buys:6,sells:5}}})])[0].signal,'watching');
assert.equal(hot.growth.volume,25);
assert.equal(hot.from,start);
assert.equal(radar(baseline,[{...sustained,risk:{status:'screened',fresh:false}}])[0].signal,'watching');
assert.equal(radar(baseline,[sample(1,due,{volume1:1500,transactions:{h1:{buys:9,sells:0}}})])[0].signal,'watching');
assert.equal(radar(baseline,[sample(1,due,{volume1:1500,liquidity:16000})])[0].signal,'losing depth');
assert.equal(radar(baseline,[sample(1,due,{liquidity:9999})]).length,0);
assert.equal(radar(baseline,[sustained],due+600001).length,0);
for(const bad of [{risk:{excluded:true}},{risk:{status:'warning'}},{promoted:true},{execution:{status:'restriction'}}])
 assert.equal(radar(baseline,[{...sustained,...bad}]).length,0);
const scanned=radar(blank(),[sample(1,due,{volume1:5000})])[0];
assert.equal(scanned.signal,'market scan');assert.equal(scanned.scouts,0);
assert.equal(scanned.growth,null);
for(const hidden of [A,B,'petXP','epochXP','private-scout-','alias'])assert.ok(!JSON.stringify(hot).includes(hidden));

// Use the production HTTP service, persistent receipt path and scheduled review.
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-league-'));
let clock=start,rows=[sample(1),sample(2),sample(3)],app;
const file=path.join(dir,'private.json');
const options={file,snapshot:()=>({rows}),now:()=>clock,
 cachedPetXP:(req,owner,mode)=>mode==='play'&&req.headers['x-fixture-wallet']===owner?
  {xp:0,character:{identityVerified:true},genesisId:'AXO-'+owner.slice(-10).toUpperCase(),lineageId:'sapphire_tide'}:null,
 auth:{verifiedSession(req){
 const address=req.headers['x-fixture-wallet'];
 if(!address)throw Object.assign(Error(),{status:401});
 return {address};
}}};
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
try{
 app=createPetService(options);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 async function request(route,owner,params,status=200){
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/pet/'+route,{
   method:params?'POST':'GET',headers:{origin:publicOrigin(),'x-axo-request':'1','content-type':'application/json',...(owner?{'x-fixture-wallet':owner}:{})},
   body:params&&JSON.stringify({owner,...params})
  });
  const result=await res.json();
  assert.equal(res.headers.get('cache-control'),'private, no-store');
  assert.equal(res.status,status,JSON.stringify(result).slice(0,200));
  return result;
 }
 const act=(params,status)=>request('action',A,params,status);
 await request('action',null,{action:'huntStart'},401);
 await act({action:'huntStart',owner:B},401);
 const h=(await act({action:'huntStart'})).league.mine.hunt;
 const pick={action:'huntPick',id:h.id,step:0,pick:h.pools.findIndex(p=>p.address===addr(1))};
 assert.equal((await act(pick)).league.mine.hunt.moves.length,1);
 await act(pick,409);
 const feed=(await request('state',A)).candidates[0];
 await act({action:'feed',key:feed.key,seenAt:feed.seenAt,metric:'price',call:'higher',share:false});
 const target=await app.scouts.prepare(A,{reference:addr(1),chain:'base',pool:addr(1001)});
 await app.scouts.reserve(A,target,true,true);
 assert.equal((await request('radar')).rows.length,0);
 const award={petXP:11,epochXP:4,epoch:'AXO-2026-W53',firstScout:true};
 await app.scouts.complete(A,target,award);
 await assert.rejects(app.scouts.complete(A,target,award));
 const reading=(await request('state',A)).league.mine.discoveries[0];
 assert.equal(reading.petXP,11);assert.equal(reading.epochXP,4);
 assert.equal((await request('radar')).rows[0].scouts,1);
 assert.equal((await request('state',B)).league.mine,null);
 assert.equal((await request('state')).league.mine,null);
 app.stop();app=createPetService(options);
 clock=due;rows=[{...sustained,project:{...sustained.project,price:3}}];
 await app.review();await app.review();
 const after=await request('state',A);
 assert.equal(after.league.mine.row.points,6);
 assert.equal(after.league.mine.row.calls,1);
 assert.equal(after.league.mine.row.held,1);
 assert.equal(after.pet.history[0].result,'matched');
 assert.equal((await request('radar')).rows[0].signal,'building');
 await act({action:'hideScout',id:target.id,owner:B},401);
 await act({action:'hideScout',id:target.id});
 assert.equal((await request('radar')).rows.length,0);
 assert.equal((await request('calls')).scouts.length,0);
 assert.equal((await request('state',A)).league.mine.row.points,6);
 console.log('Scout League passed • privacy, ties, rollover, daily caps, timed Fox Hunt, receipt replay, exact-pool review, radar evidence, unsharing and persistence.');
}finally{
 app?.stop();server.close();await fs.rm(dir,{recursive:true,force:true});
}
