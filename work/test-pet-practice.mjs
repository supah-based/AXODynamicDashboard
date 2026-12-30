// The scorebook consumes completed, local simulations. No XP or wallet calls.
import assert from 'node:assert/strict';
import {advance,capacity,cpu,fighter,modes,reef,ticks} from './axo-pet-reef.mjs';
import {kits} from './axo-pet-combat.mjs';
import {challengeBot,goals,loadRival,newAttempt,progress,record,rivals,setRival,starCount} from './axo-pet-practice.mjs';
const store=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
const pair=()=>[fighter(0,{form:0}),fighter(1,{form:1})];
assert.equal(loadRival(),'match');
setRival('ace');setRival('bad');assert.equal(loadRival(),'ace');
assert.equal(progress().total,0);
assert.deepEqual(Object.keys(progress().marks).sort(),Object.keys(modes).sort());
assert.equal(starCount(5),2);
assert.equal(starCount(7),3);
function groundPractice(precise,train){
 const g=reef(pair(),'duel',false),a=newAttempt(g.mode,'match');
 g.frame=0;g.players.forEach((p,i)=>Object.assign(p,{x:i?1:-1,z:0,inv:0}));
 for(let i=0;i<32;i++){
  const gap=kits[0].gap;
  advance(g,[{pulse:!precise||i<=gap||i===gap*2},{}]);
  record(a,g,!train||i!==3);
 }
 return {g,a};
}
const first=groundPractice(false,false);
assert.equal(first.a.current,1);
assert.equal(progress().total,0,'A match in progress is never written');
first.g.players[1].lives=0;
advance(first.g,[{},{}]);record(first.a,first.g);
assert.equal(progress().marks.duel,5);
const drill=groundPractice(true,true);
assert.equal(drill.a.current,3);
drill.g.players[1].lives=0;advance(drill.g,[{},{}]);record(drill.a,drill.g);
assert.equal(drill.a.saved,false);
assert.equal(progress().marks.duel,5,'Changing speed even briefly pauses stars for the round');
const next=groundPractice(true,false);
next.g.players[0].lives=0;advance(next.g,[{},{}]);record(next.a,next.g);
assert.equal(progress().marks.duel,7,'Merge distinct skills without losing the previous win');
record(next.a,next.g);assert.equal(progress().total,3);
const idle=reef(pair(),'duel',false);
idle.frame=0;idle.players[1].lives=0;advance(idle,[{},{}]);
const noPlay=newAttempt('duel','ace');record(noPlay,idle);
assert.equal(noPlay.current,0);
const team=reef([...pair(),...pair()],'vault'),relay=newAttempt('vault','ace');
team.players[0].active=8;
team.frame=40;team.vault.relay={at:40,from:1,to:3};record(relay,team);
assert.equal(relay.current,0);
team.frame++;team.vault.relay={at:41,from:0,to:2};record(relay,team);assert.equal(relay.current,2);
const hot=reef(pair(),'wallet'),pass=newAttempt('wallet','match');
hot.players[0].active=10;hot.frame=1;hot.sky.wallet.owner=0;record(pass,hot);
hot.frame=2;Object.assign(hot.sky.wallet,{owner:1,passed:2,at:2+ticks*3});
hot.impacts=[{kind:'hit',i:0,j:1,at:2}];record(pass,hot);assert.equal(pass.current,3);
for(const mode of Object.keys(modes)){
 assert.equal(goals(mode).length,3);
 for(const level of Object.keys(rivals)){
  const g=reef(Array.from({length:capacity(mode)},(_,i)=>fighter(i,{form:i})),mode);
  const a=newAttempt(mode,level);
  for(let f=0;f<3500&&!g.over;f++){
   const inputs=g.players.map((_,i)=>challengeBot(g,i,cpu(g,i),level));
   advance(g,inputs);record(a,g);
  }
  assert(g.over&&a.done,mode+' '+level+' did not finish');
  assert(g.players.every(p=>Number.isFinite(p.x+p.z+p.h+p.damage)));
 }
}
store.set('axo-arcade-stars-v1','invalid');assert.equal(progress().total,0);
delete globalThis.localStorage;
assert.equal(progress().total,0);
console.log('PASS 33 practice matchups, skill and win credit, team identity, training exclusion, storage and replay safety.');
