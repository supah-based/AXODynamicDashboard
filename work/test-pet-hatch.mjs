import assert from 'node:assert/strict';
import {arenaProgress,begin,bindHatch,canWear,createPet,hatchRoll,play} from './axo-pet-battle.mjs';
import {powerRank} from './axo-pet-traits.mjs';
const now=Date.now(),pairs=new Map();
for(let n=0;n<256;n++){
 const roll=hatchRoll('AXO-00000000'+n.toString(16).padStart(2,'0').toUpperCase());
 assert(roll.form>=0&&roll.form<8&&roll.trait>=0&&roll.trait<8);
 const k=roll.form*8+roll.trait;
 pairs.set(k,(pairs.get(k)||0)+1);
}
assert.equal(pairs.size,64);
for(const n of pairs.values())assert.equal(n,4);
for(const id of [null,undefined,'','AXO-000000000Z','AXO-1','AXO-0000000000 '])assert.throws(()=>hatchRoll(id));
const pet={...createPet(),playXP:3000,gear:{form:6,tool:3,float:1}};
const source={genesisId:'AXO-000000003A',lineageId:'rose_bloom',xp:0};
const equip=(slot,choice)=>play(pet,{action:'gear',slot,choice},now);
assert.throws(()=>play(pet,{action:'bind',...source},now));
bindHatch(pet,source,now);
assert.equal(pet.birth.form,2);assert.equal(pet.birth.trait,7);
assert.equal(pet.species,4);
assert.deepEqual(pet.gear,{form:2,tool:3,float:1});
assert.throws(()=>bindHatch(pet,{...source,genesisId:'AXO-000000007A'},now),'Identical roll, different passport');
assert.throws(()=>play(pet,{action:'select',species:0},now));
assert.throws(()=>equip('form',0));
for(const choice of ['1',-1,5,3.5])assert.throws(()=>equip('float',choice));
for(const [xp,level,ability] of [[0,1,1],[279,4,1],[280,5,2],[1199,9,2],[1200,19,3],[3100,20,4]]){
 bindHatch(pet,{...source,xp},now);
 const rank=arenaProgress(pet).rank;
 assert.equal(rank,level);assert.equal(powerRank(rank),ability);
 assert.equal(canWear(pet,8),rank>=5);assert.equal(canWear(pet,9),rank>=10);
 assert.equal(begin(pet,now).level,rank);
 if(rank>=5)equip('form',8);else assert.throws(()=>equip('form',8));
 if(rank>=10)equip('form',9);else assert.throws(()=>equip('form',9));
 assert.equal(pet.birth.trait,7);assert.equal(pet.birth.form,2);
}
play(pet,{action:'begin'},now);
assert.equal(pet.battle.form,9);assert.equal(pet.battle.trait,7);
for(const slot of ['tool','float'])assert.throws(()=>equip(slot,2));
assert.deepEqual(pet.battle.gear,{tool:3,float:1});
console.log('PASS 64 uniform hatch pairs, permanent birth, level gates, gear locks and daily snapshots.');
