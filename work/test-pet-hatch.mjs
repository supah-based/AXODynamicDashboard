import assert from 'node:assert/strict';
import {arenaProgress,begin,bindHatch,canWear,createPet,hatchRoll,play,withBirthRolls} from './axo-pet-battle.mjs';
import {powerRank} from './axo-pet-traits.mjs';
import {rarity,styleHit} from './axo-pet-genetics.mjs';
const now=Date.now(),id=n=>'AXO-'+n.toString(16).padStart(10,'0').toUpperCase();
for(const bad of [null,undefined,'','AXO-000000000Z','AXO-1','AXO-0000000000 '])assert.throws(()=>hatchRoll(bad));
for(const [field,place] of [['trait',10],['passive',1000],['styleRoll',100000]]){
 const distribution={};
 for(let i=0;i<100;i++){
  const r=hatchRoll(id(i*place+9));
  assert.equal(r.form,9);
  const tier=rarity(r[field]).name;distribution[tier]=(distribution[tier]||0)+1;
 }
 assert.deepEqual(distribution,{Common:60,Uncommon:30,Rare:10});
}
const choices=[0,12,24,36,48,60,70,80,90,95];
const combinations=new Set();
for(let form=0;form<10;form++)for(const a of choices)for(const b of choices)for(const c of choices){
 const roll=hatchRoll(id(form+10*a+1000*b+100000*c));
 assert.equal(roll.form,form);
 combinations.add([form,roll.trait,roll.passive,roll.styleRoll].join('/'));
}
assert.equal(combinations.size,10000);
for(const [move,live,amount] of [['pulse',1,1],['heavy',3,1],['skill',11,1],['pet',4,2],['burst',5,3]]){
 for(let i=0;i<10;i++){
  assert.equal(styleHit(i,move,49),styleHit(i,live,49));
  assert.equal(styleHit(i,move,50),-styleHit(i,move,49)||0);
  assert.equal(styleHit(i,'guard',12),0);
 }
 assert.equal(Math.max(...choices.map((_,i)=>styleHit(i,move,49))),amount);
}
for(let form=0;form<10;form++){
 const pet={...createPet(),playXP:3000,gear:{form:6,tool:3,float:1}};
 const source={genesisId:id(9960600+form),lineageId:'rose_bloom',xp:0};
 const equip=(slot,choice)=>play(pet,{action:'gear',slot,choice},now);
 assert.throws(()=>play(pet,{action:'bind',...source},now));
 bindHatch(pet,source,now);
 assert.deepEqual(pet.gear,{form,tool:3,float:1});
 assert.equal(pet.species,4);
 assert.throws(()=>bindHatch(pet,{...source,genesisId:id(19960600+form)},now),'Matching rolls cannot replace a passport');
 assert.throws(()=>play(pet,{action:'select',species:0},now));
 for(const choice of ['1',-1,5,3.5])assert.throws(()=>equip('float',choice));
 for(const [xp,level,ability] of [[0,1,1],[279,4,1],[280,5,2],[1199,9,2],[1200,19,3],[3100,20,4]]){
  bindHatch(pet,{...source,xp},now);
  const rank=arenaProgress(pet).rank;
  assert.equal(rank,level);assert.equal(powerRank(rank),ability);
  assert.equal(begin(pet,now).level,rank);
  for(let i=0;i<10;i++){
   assert.equal(canWear(pet,i),i===form);
   if(i!==form)assert.throws(()=>equip('form',i));
  }
  assert.equal(pet.birth.form,form);assert.equal(pet.birth.trait,5);
  assert.equal(pet.birth.passive,5);assert.equal(pet.birth.styleRoll,9);
 }
 play(pet,{action:'begin'},now);
 assert.equal(pet.battle.form,form);
 for(const key of ['trait','passive','styleRoll'])assert.equal(pet.battle[key],pet.birth[key]);
 for(const slot of ['tool','float'])assert.throws(()=>equip(slot,2));
 assert.deepEqual(pet.battle.gear,{tool:3,float:1});
}
// Old rolls and unlocked gear survive sync and lobby reads.
const old={...createPet(),birth:{version:1,genesisId:id(9560608),form:4,trait:2,xp:1200,species:0},gear:{form:9}};
const fresh=withBirthRolls(old);
assert.equal(old.birth.styleRoll,undefined);
bindHatch(old,{...old.birth,lineageId:'sapphire_tide'},now);
assert.deepEqual(old.birth,fresh.birth);
assert.equal(old.birth.form,4);assert.equal(old.birth.trait,2);
assert.equal(old.gear.form,9);
console.log('PASS 10,000 independent hatch builds, 60/30/10 per slot, mirrored style effects, stable rolls, legacy saves and daily snapshots.');
