import assert from 'node:assert/strict';
import {arenaProgress,begin,bindHatch,canWear,createPet,day,hatchRoll,hatchRollFor,hatchView,play,withBirthRolls} from './axo-pet-battle.mjs';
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
// Only a locked character for this exact genesis changes the rendered form.
// The signed snapshot is allowed to supply a form, never the combat rolls.
const origin={genesisId:old.birth.genesisId,lineageId:'sapphire_tide',xp:1250};
const locked={genesisId:origin.genesisId,form:0,source:'legacy',locked:true};
const baseRoll=hatchRoll(origin.genesisId);
for(const bad of [{locked:false},{locked:1},{source:'guest'},{genesisId:id(2)},
 ...[-1,10,1.1,'0',null].map(form=>({form}))]){
 const malformed={...origin,character:{...locked,...bad}};
 assert.deepEqual(hatchRollFor(malformed),baseRoll);
 assert.strictEqual(hatchView(old,malformed,now),old);
}
for(const source of ['legacy','hatch'])for(let form=0;form<10;form++){
 const original={...origin,character:{...locked,form,source,trait:9,passive:7,styleRoll:2}};
 assert.deepEqual(hatchRollFor(original),{...baseRoll,form});
 const pet=createPet();
 bindHatch(pet,original,now);
 assert.equal(pet.gear.form,form);
 for(const field of ['trait','passive','styleRoll'])assert.equal(pet.birth[field],baseRoll[field]);
 const previous={...structuredClone(old),playXP:2300,wins:4,nickname:'Pip',gear:{form:9,float:3,tool:2},
  friends:{9:{hearts:19,day:day(now),done:['train'],favorite:true},0:{hearts:3,day:day(now),done:['rest']}}};
 const before=structuredClone(previous),preview=hatchView(previous,original,now);
 assert.deepEqual(previous,before);
 assert.equal(preview.gear.form,form);
 assert.equal(preview.birth.form,form);
 assert.equal(preview.birth.formLocked,true);
 bindHatch(previous,original,now);
 assert.deepEqual(previous,preview);
 assert.equal(previous.nickname,'Pip');
 assert.equal(previous.friends[form].hearts,19);
 assert(previous.friends[form].done.includes('train'));
 if(form===0)assert(previous.friends[form].done.includes('rest'));
 assert.equal(previous.wins,4);
 assert.equal(previous.playXP,2300);
 assert.deepEqual(previous.gear,{form,float:3,tool:2});
 for(const field of ['trait','passive','styleRoll','version'])assert.equal(previous.birth[field],old.birth[field]);
 for(let i=0;i<10;i++)assert.equal(canWear(previous,i),form===i);
 bindHatch(previous,origin,now); // An older host without the field cannot unlock or reset the selection.
 assert.deepEqual(previous,preview);
}
const signed={...origin,character:locked};
assert.strictEqual(hatchView(old,{...signed,lineageId:'rose_bloom'},now),old);
play(old,{action:'begin'},now);
const fighting=structuredClone(old);
assert.strictEqual(hatchView(old,signed,now),old);
assert.throws(()=>bindHatch(old,signed,now),/Finish this duel/);
assert.deepEqual(old,fighting);
old.battle.result='won';
bindHatch(old,signed,now);
assert.equal(old.battle.form,9);
assert.equal(old.gear.form,0);
console.log('PASS 10,000 independent hatch builds, 60/30/10 per slot, mirrored style effects, stable rolls, legacy saves and daily snapshots.');
