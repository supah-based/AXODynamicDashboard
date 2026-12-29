import assert from 'node:assert/strict';
import {createPet,level,play,previewXP,day,exercise,forms} from './axo-pet-battle.mjs';
import {snacks,activities,bond,drill,friends,companionVoice,temperaments} from './axo-pet-friends.mjs';

const t=Date.parse('2026-12-29T23:59:58Z'),tomorrow=t+3000;
const p=createPet();
assert.equal(friends.length,forms.length);
assert.equal(new Set(temperaments.map((_,i)=>companionVoice(i,{}).trait)).size,6);
assert.equal(companionVoice(0,{energy:0,happiness:25}).need,'energy');
assert.equal(companionVoice(1,{energy:null}).need,undefined);
assert.equal(snacks.length,forms.length);
for(const k of Object.keys(friends[0]))assert.equal(new Set(friends.map(f=>f[k])).size,forms.length,k);
for(let form=0;form<forms.length;form++){
 play(p,{action:'gear',slot:'form',choice:form},t);
 const d={action:'bond',form,kind:'train',combo:drill(form),answer:exercise(t).answer,day:day(t)};
 for(const wrong of [{form:(form+1)%forms.length},{form:String(form)},{combo:[]},{combo:'test'},{combo:drill((form+1)%forms.length)},{kind:'__proto__'},{kind:'snack',snack:null},{kind:'snack',snack:8},{day:day(tomorrow)},{answer:'invalid'}]){
  const before=structuredClone(p);
  assert.throws(()=>play(p,{...d,...wrong},t));
  assert.deepEqual(p,before);
 }
 for(const kind of activities){
  const cmd={...d,kind,snack:(form+1)%forms.length,hearts:1000,playXP:5000};
  play(p,cmd,t);const once=structuredClone(p);play(p,cmd,t);assert.deepEqual(p,once);
 }
 assert.equal(bond(p,form,day(t)).favorite,false);
 play(p,{...d,kind:'snack',snack:form},t);
 assert.deepEqual(bond(p,form,day(t)),{hearts:4,favorite:true,done:activities,title:'Buddies'});
 assert.equal(previewXP(p),15);
}
assert.equal(p.history.length,0);assert.equal(p.feeds,0);assert.equal(level(previewXP(p)),1);
assert.deepEqual(bond(p,7,day(tomorrow)),{hearts:4,favorite:true,done:[],title:'Buddies'});
play(p,{action:'bond',kind:'rest',form:7,day:day(tomorrow)},tomorrow);
assert.equal(previewXP(p),20);assert.equal(p.friends[7].hearts,5);
const old=createPet();
old.nickname='Max';old.gear={head:1};old.feeds=3;
play(old,{action:'care'},t);
play(old,{action:'bond',kind:'care',form:0,day:day(t)},t);
assert.equal(old.nickname,'Max');assert.equal(previewXP(old),65);assert.equal(old.gear.head,1);
play(old,{action:'gear',slot:'form',choice:3},t);
assert.equal(old.nickname,undefined);
play(old,{action:'name',name:'Chip'},t);
play(old,{action:'gear',slot:'form',choice:0},t);
assert.equal(old.nickname,'Max');
play(old,{action:'gear',slot:'form',choice:3},t);
assert.equal(old.nickname,'Chip');
console.log('Pet bonds passed for all forms, stale and invalid actions, replays, shared XP, legacy saves and UTC rollover.');
