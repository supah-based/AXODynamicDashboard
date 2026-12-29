import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createPet} from './axo-pet-battle.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {store} from './axo-community-store.mjs';
import {recordRushRank,prepareRushRanks,rushRanks} from './axo-pet-ranks.mjs';

const day=86400000,t=Date.UTC(2026,11,28),wallet=n=>'0x'+String(n).padStart(40,'0');
const home=wallet(1),other=wallet(2);
let next=0;
function duel(data,owner,opponent,now,correct,won,gameId='match-'+(++next)){
 const pet=data.players[owner]??=createPet();
 pet.nickname='private nickname';pet.gear={form:5};
 const r=pet.rush;
 pet.rush={games:(r?.games||0)+1,wins:(r?.wins||0)+Number(won),correct:(r?.correct||0)+correct,last:gameId};
 const before=JSON.stringify(pet);
 const ranked=recordRushRank(data,owner,opponent,pet,{now,correct,won,gameId});
 assert.equal(JSON.stringify(pet),before,'rank award must not modify pet XP, claims or statistics');
 return ranked;
}
const data={players:{}};
const lobby=rushRanks(data,null,t);
assert.equal(lobby.played,null);
assert.equal(lobby.weekEnd,t+7*day);
assert.equal(lobby.weekStart,t);
assert.equal(lobby.weekly.total,0);
assert.equal(lobby.career.mine,null);
assert.ok(duel(data,home,other,t,3,true,'first'));
const pet=data.players[home];
const unique=rushRanks(data,home,t);
assert.equal(unique.weekly.mine.rank,1);
assert.equal(unique.weekly.mine.form,5);
assert.equal(unique.weekly.mine.points,4);
assert.equal(unique.career.mine.games,1);
assert.equal(unique.played,1);
assert.equal(recordRushRank(data,home,other,pet,{now:t+day,correct:3,won:true,gameId:'first'}),false);
assert.equal(recordRushRank(data,home,home,pet,{now:t,correct:3,won:true,gameId:'self'}),false);
assert.equal(recordRushRank(data,home,other,pet,{now:t,correct:4,won:true,gameId:'wrong'}),false);
assert.equal(duel(data,home,other,t+2,3,true),false);
assert.ok(duel(data,home,wallet(3),t+3,2,false));
assert.ok(duel(data,home,wallet(4),t+4,0,false));
assert.equal(duel(data,home,wallet(5),t+5,3,true),false);
const capped=rushRanks(data,home,t+day-1);
assert.equal(capped.weekly.mine.points,6);
assert.equal(capped.weekly.mine.games,3);
assert.equal(capped.played,3);
assert.equal(rushRanks(data,home,t+day).played,0);
assert.ok(duel(data,home,other,t+day,1,true));
assert.equal(rushRanks(data,home,t+7*day-1).weekly.mine.points,8);
assert.equal(rushRanks(data,home,t+7*day).weekly.mine,null);
assert.ok(duel(data,home,other,t+7*day,1,false));
const rolled=rushRanks(data,home,t+7*day);
assert.equal(rolled.weekly.mine.points,1);
assert.equal(rolled.career.mine.points,9);
assert.equal(rolled.weekly.mine.alias,unique.weekly.mine.alias);
assert.equal(data.rushRanks[home].today.rivals.length,1);

const many={players:{}};
for(let i=1;i<=38;i++)duel(many,wallet(i),wallet(100),t,i===38?0:3,i!==38);
const top=rushRanks(many,wallet(38),t);
assert.equal(top.weekly.rows.length,25);
assert.equal(top.weekly.total,38);
assert.equal(top.weekly.mine.rank,38);
assert.ok(top.weekly.rows.every(row=>row.rank===1&&!row.me));
assert.equal(top.career.mine.rank,38);
const publicBoard=rushRanks(many,null,t);
assert.equal(publicBoard.career.mine,null);
assert.equal(publicBoard.weekly.mine,null);
assert.equal(publicBoard.played,null);
for(const board of [publicBoard,top]){
 assert.doesNotMatch(JSON.stringify(board),/0x\d{40}|private nickname|match-|rivals|nickname/);
}
assert.deepEqual(rushRanks(JSON.parse(JSON.stringify(many)),null,t),publicBoard);
const ties={players:{}};
duel(ties,home,other,t,1,true);
duel(ties,other,home,t,2,false);
assert.equal(rushRanks(ties,home,t).career.mine.rank,2,'higher accuracy wins a point tie');
duel(ties,wallet(3),other,t,1,true);
duel(ties,wallet(3),home,t,1,true);
duel(ties,wallet(4),home,t,2,false);
duel(ties,wallet(4),other,t,0,false);
duel(ties,wallet(4),wallet(3),t,1,true);
assert.equal(rushRanks(ties,wallet(3),t).career.mine.rank,1,'wins break equal point and accuracy ties');

const old=()=>({version:1,players:{[home]:{...createPet(),rush:{games:7,wins:4,correct:15,last:'prior'}}}});
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'axo-rush-rank-'));
try{
 const file=path.join(tmp,'pets.json');
 const db=store(file,old);
 await Promise.all([prepareRushRanks(db),prepareRushRanks(db)]);
 const initial=await fs.readFile(file,'utf8');
 const legacy=rushRanks(await store(file,old).read(),home,t);
 assert.equal(legacy.weekly.total,0);
 assert.equal(legacy.career.mine.games,7);
 assert.equal(legacy.career.mine.points,19);
 await prepareRushRanks(db);
 assert.equal(await fs.readFile(file,'utf8'),initial);
 await db.update(d=>duel(d,home,other,t,2,true));
 const current=rushRanks(await db.read(),home,t);
 assert.equal(current.career.mine.alias,legacy.career.mine.alias);
 assert.equal(current.career.mine.points,22);
 assert.equal(current.weekly.mine.points,3);
 // Exercise the real read-only route with signed and anonymous callers.
 const api=createPetService({file,auth:{verifiedSession(req){
  if(req.owner)return {address:req.owner};
  throw Object.assign(Error(),{status:401});
 }},snapshot:()=>({rows:[]}),now:()=>t,rushSecret:''});
 const url=new URL('http://127.0.0.1/api/pet/ranks');
 const persisted=await fs.readFile(file,'utf8');
 for(const owner of [null,home,other]){
  let response;
  const handled=await api.handle({method:'GET',owner},{
   writeHead(status,headers){assert.equal(status,200);assert.equal(headers['cache-control'],'private, no-store');},
   end(payload){response=JSON.parse(payload);}
  },url);
  assert.ok(handled);
  assert.equal(!!response.weekly.mine,owner===home);
  assert.equal(response.played,owner===home?1:owner?0:null);
  assert.doesNotMatch(JSON.stringify(response),/0x[0-9a-f]{40}|private nickname|match-/);
 }
 assert.equal(await fs.readFile(file,'utf8'),persisted);
 const late=old();
 duel(late,home,other,t,2,true);
 assert.equal(rushRanks(late,home,t).career.mine.points,22);
 assert.equal(rushRanks(late,home,t).weekly.mine.points,3);
}finally{
 await fs.rm(tmp,{recursive:true,force:true});
}
console.log('Scout rankings passed • legacy records, privacy, score ties, weekly and daily reset, unique rivals, saved aliases and personal rank.');
