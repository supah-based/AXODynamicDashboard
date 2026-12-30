import assert from 'node:assert/strict';
import {arenaProgress,arenaSteps,supplyPath,petAge,ageNames,level,levels,createPet,previewXP,
 play,feed,begin,forms,pets,slots,styles} from './axo-pet-battle.mjs';
import {powers} from './axo-pet-field.mjs';

const now=Date.parse('2026-12-29T09:00:00Z');
const original=[0,40,100,180,280,400,550,730,940,1200];
const arcade=[...original,1300,1420,1560,1720,1900,2100,2320,2560,2820,3100];
assert.deepEqual(levels,original);
assert.deepEqual(arenaSteps,arcade);
assert.deepEqual(ageNames,['Baby','Kid','Teen','Grown']);
assert.equal(supplyPath.length,10);
assert.deepEqual(new Set(supplyPath),new Set([...Object.keys(powers),'cycle']));
assert.equal(supplyPath.at(-1),'cycle');

const earned=playXP=>({...createPet(),playXP});
for(const [i,xp] of arcade.entries()){
 const rank=i+1;
 const stage=i<3?0:i<6?1:i<9?2:3;
 const saved=Object.freeze(earned(xp));
 const result=arenaProgress(saved);
 assert.equal(result.rank,rank);
 assert.equal(result.age,stage);
 assert.equal(petAge(rank),stage);
 assert.equal(result.next,arcade[i+1]??null);
 assert.equal(result.progress,i===19?100:0);
 assert.equal(result.verified,null);
 assert.deepEqual(result.unlocked,supplyPath.slice(0,Math.max(0,rank-10)));
 assert.equal(level(xp),Math.min(10,rank));
 assert.equal(begin(saved,now).stage,Math.min(10,rank),'Daily duels keep original levels.');
 if(!i)continue;
 const previous=arenaProgress(earned(xp-1));
 assert.equal(previous.rank,i);assert.equal(previous.next,xp);
 assert(previous.progress>=0&&previous.progress<100);
 const half=arenaProgress(earned((xp+arcade[i-1])/2));
 assert.equal(half.rank,i);assert.equal(half.progress,50);
}
{
 // AXO.pet supplies levels 1–10. At level ten the larger verified or
 // arcade ledger counts, including when both credited the same discovery.
 for(const [playXP,native,score] of [
  [3100,0,0],[3100,1199,1199],[3100,1200,3100],[0,1200,1200],
  [800,1300,1300],[1180,1201,1201],[1460,1420,1460],[1560,1560,1560],
  [2600,2800,2800],[9999,5000,9999]
 ]){
  const companion={xp:native,level:level(native),epochXp:99000};
  const source=earned(playXP),before=structuredClone({source,companion});
  const result=arenaProgress(source,companion);
  assert.equal(result.score,score);
  assert.equal(result.play,playXP);assert.equal(result.verified,native);
  assert.equal(result.rank,arcade.filter(x=>x<=score).length);
  assert.deepEqual({source,companion},before);
 }
 const max=arenaProgress(earned(9000));
 assert.equal(max.rank,20);assert.equal(max.progress,100);assert.equal(max.next,null);
 for(const bad of [null,undefined,'3200',-1,12.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
  const fallback=arenaProgress(earned(55),{xp:bad});
  assert.equal(fallback.verified,null);assert.equal(fallback.score,55);
  assert.equal(arenaProgress(earned(bad)).score,0);
 }
}
{
 // Only the supported actions can change the underlying arcade save.
 // Forged XP, rank, level and unlock fields in user commands have no effect.
 const p=earned(1380),forge={playXP:30000,xp:30000,epochXp:30000,rank:20,level:20,unlocked:supplyPath,feeds:999};
 assert.throws(()=>play(p,{action:'award',...forge},now));
 assert.throws(()=>play(p,{action:'gear',slot:'playXP',choice:2,...forge},now));
 const signal={chain:'base',address:'0x'+'b'.repeat(40),pool:'0x'+'c'.repeat(40),symbol:'TEST',price:1,seenAt:now};
 feed(p,signal,{metric:'price',call:'higher',...forge},now);
 assert.throws(()=>feed(p,signal,{metric:'price',call:'higher',...forge},now));
 play(p,{action:'care',...forge},now);
 assert.throws(()=>play(p,{action:'care',...forge},now));
 assert.equal(p.playXP,1380);assert.equal(p.feeds,1);
 assert.equal(previewXP(p),1405);
 const native={xp:1200,level:10,epochXp:35};
 const before=arenaProgress(p,native);
 assert.equal(before.rank,11);assert.deepEqual(before.unlocked,['gas']);
 const swap=d=>{
  play(p,{...d,...forge},now);
  assert.equal(p.playXP,1380);
  assert.deepEqual(arenaProgress(p,native),before);
  for(const key of ['unlocked','xp','epochXp','rank','level'])assert(!Object.hasOwn(p,key));
 };
 for(const [species] of pets.entries()){
  assert(styles[species]);
  swap({action:'select',species,companion:true});
  swap({action:'select',species});
 }
 for(const [choice] of forms.entries()){
  swap({action:'gear',slot:'form',choice});
  swap({action:'name',name:'Pip '+choice});
 }
 for(const [slot,...items] of slots){
  for(let choice=items.length;choice>=0;choice--)swap({action:'gear',slot,choice});
  for(const choice of [items.length+1,-1,1.5,'1',NaN])assert.throws(()=>swap({action:'gear',slot,choice}),/fitting/);
 }
 assert.deepEqual(arenaProgress(JSON.parse(JSON.stringify(p)),native),before);
}
console.log('PASS 20 Arena ranks, 4 growth stages, 10 original levels, separate XP ledgers, legitimate actions and cosmetic changes.');
