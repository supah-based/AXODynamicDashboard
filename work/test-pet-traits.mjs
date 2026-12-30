// Real combat ticks and deterministic daily modifiers. No browser, network or wallet.
import assert from 'node:assert/strict';
import {fighter,reef,advance} from './axo-pet-reef.mjs';
import {kits,dailyKit,dailyPulse,dailySpecial,formMove} from './axo-pet-combat.mjs';
import {resolveMelee} from './axo-pet-melee.mjs';
import {traits,tickTraits,birthTraits,abilityText,matchup,passiveEdges,passiveMatchup,powerRank,weapons,protections,hitEffects,dailyAttackKind,dailyBonus,dailyEffects} from './axo-pet-traits.mjs';
import {begin,createPet,intent,moves,step} from './axo-pet-battle.mjs';

const setup=(form=0,count=2)=>{
 const roster=Array.from({length:count},(_,i)=>fighter(i,{form:i?0:form}));
 const g=reef(roster,count>2?'classic':'duel',false);g.frame=40;
 roster.forEach((p,i)=>Object.assign(p,{inv:0,x:1.89*i,z:0}));
 return {g,a:roster[0],b:roster[1],c:roster[2]};
};
const strike=(form=0,i=0,move=4)=>({i,move,skill:formMove(kits[form],move)});
assert.equal(kits.length,10);
assert.equal(traits.length,kits.length);
assert.equal(birthTraits.length,10);
assert.equal(new Set(birthTraits.map(t=>t.ability)).size,10);
assert.equal(passiveEdges.length,traits.length);
assert.deepEqual(birthTraits.map((_,id)=>dailyBonus(id)),['damage','block','damage','block','block','damage','block','damage','damage','block']);
assert.deepEqual([1,4,5,9,10,19,20,99].map(powerRank),[1,1,2,2,3,3,4,4]);
for(const bad of [undefined,null,NaN,'0',-1,10,1.5]){
 assert.equal(matchup(1,bad),0);assert.equal(matchup(bad,7),0);
 assert.equal(passiveMatchup(1,bad),0);assert.equal(passiveMatchup(bad,7),0);
 const invalid=fighter(0,{},1,bad,bad,bad);
 assert.deepEqual([invalid.trait,invalid.passive,invalid.styleRoll],[null,null,null]);
 assert.equal(abilityText(bad,1),'');
}
for(const [id,t] of birthTraits.entries()){
 assert.equal(new Set([id,...t.strong,...t.weak]).size,5);
 assert.equal(new Set([1,5,10,20].map(l=>abilityText(id,l))).size,4);
 const p=fighter(0,{form:9-id},1,id,id,id);
 assert.deepEqual([p.trait,p.passive,p.styleRoll],[id,id,id]);
 for(let other=0;other<10;other++){
  const sign=t.strong.includes(other)?1:t.weak.includes(other)?-1:0;
  assert.equal(matchup(id,other),sign);
  assert.equal(matchup(other,id)+sign,0);
  for(const move of [1,3,4,5,6,9,11,12]){
   const effect=hitEffects({trait:id},{trait:other},move,false);
   assert.equal(effect.hit,[4,5].includes(move)?sign*2:0);
  }
 }
}
for(const [id,t] of passiveEdges.entries()){
 assert.equal(new Set([id,...t.strong,...t.weak]).size,5);
 for(let other=0;other<10;other++){
  const sign=t.strong.includes(other)?1:t.weak.includes(other)?-1:0;
  assert.equal(passiveMatchup(id,other),sign);
  assert.equal(passiveMatchup(other,id)+sign,0);
  for(const move of [1,2,3,4,5,6,7,8,9,10,11,12,13]){
   const effect=hitEffects({gear:{form:0},passive:id},{gear:{form:0},passive:other},move,false);
   assert.equal(effect.hit,[3,9,10,12,13].includes(move)?sign:0);
  }
  const daily={passive:id,foePassive:other,form:9,foeForm:9,turn:4,foe:0};
  assert.deepEqual(dailyEffects({...daily,combo:2},'pulse',intent(daily)),{hit:sign,shield:sign});
  assert.deepEqual(dailyEffects({...daily,reply:true},'pulse',intent(daily)),{hit:sign,shield:sign});
  assert.deepEqual(dailyEffects(daily,'vault',intent(daily)),{hit:0,shield:0});
  assert.deepEqual(dailyEffects(daily,'pulse',intent(daily)),{hit:0,shield:sign});
 }
}
// The same hatch roll works on every body. Without a roll, even a perfect
// match for an old body-based trigger must not activate a passive.
for(const [form,k] of kits.entries())for(let passive=0;passive<traits.length;passive++){
 const {a,b,g}=setup(form);
 Object.assign(a,{passive,calm:59,damage:80,airUsed:1,guardHP:25,dash:4,petCool:71});
 if(passive===1)Object.assign(a,{evade:3,counter:2});
 if(passive===4)Object.assign(a,{struckAt:g.frame,swing:13});
 g.impacts=[{i:passive===0?1:0,j:passive===0?0:1,kind:'hit',at:g.frame,damage:18,dx:1,dz:0,move:[1,1,9,3,13,4,0,11,10,12][passive]}];
 const plain={...a,passive:null};tickTraits({...g,players:[plain,{...b}]});
 assert.equal(plain.traitAt,-120);
 tickTraits(g);
 assert.equal(a.traitAt,g.frame,k.name+' × '+traits[passive][0]);
 assert.equal(a.traitReady,g.frame+traits[passive][2]*30);
 assert([a.damage===68,a.dash===0,a.airUsed===0,a.guardHP===50,a.springJump,b.vx>.1,a.damage===72,a.petCool===11,a.guardHP===45,a.dash===0][passive]);
}
{
 const {a,b,g}=setup(4);a.passive=5;
 resolveMelee(g,[strike(4)]);const pull=b.vx;tickTraits(g);
 assert(b.vx<pull&&pull<0,'Frozen Assets strengthens a pull instead of reversing it');
}
for(const passive of [null,2]){
 const {a,b,g}=setup();
 a.passive=passive;b.passive=3;
 resolveMelee(g,[strike(0,0,12)]);
 assert.equal(g.impacts[0].passiveEdge,passive===null?undefined:1);
 assert.equal(b.damage,kits[0].launch.hit+(passive===null?0:1));
}
// Two simultaneous heavy hits straddle the damage threshold. Styles
// use pre-hit damage and impacts credit the actual per-fighter modifier.
for(const reverse of [true,false])for(const initial of [49,50]){
 const {a,b,c,g}=setup(0,3);a.styleRoll=2;c.styleRoll=3;b.damage=initial;
 const strikes=[strike(0,0,12),strike(0,2,12)];
 resolveMelee(g,reverse?strikes.reverse():strikes);
 assert.equal(g.impacts.length,2);
 for(const e of g.impacts){
  const expected=(initial<50?1:-1)*(e.i===0?1:-1);
  assert.equal(e.style,expected);
  assert.equal(e.damage,kits[0].launch.hit+expected);
 }
 assert.equal(b.damage,initial+kits[0].launch.hit*2);
 const board={styleRoll:2,enemy:100-initial};
 assert.equal(dailyEffects(board,'pulse').hit,0);
 for(const state of [{reply:true},{combo:2}]){
  assert.equal(dailyEffects({...board,...state},'pulse').hit,initial<50?1:-1);
 }
}
// Exercise the public fighter factory and ordinary input path together.
{
 const a=fighter(0,{form:8,tool:1},20,0),b=fighter(1,{form:9,float:2},1,1);
 const g=reef([a,b],'duel',false);g.frame=0;a.inv=b.inv=0;a.x=0;b.x=1.89;
 for(let n=0;n<=kits[8].super.windup;n++)advance(g,[{pet:n===0},{}]);
 assert.equal(b.damage,kits[8].super.hit+2+5);
 assert.equal(g.impacts[0].edge,1);
 assert.equal(g.impacts[0].birth,0);
 assert.equal(g.impacts[0].gear,undefined,'Matched weapon and floatie cancel');
 assert.equal(a.birthAt,g.frame);
}
// Test rank scaling on a real, confirmed skill. Level 20 caps each effect.
for(const level of [1,5,10,20,99]){
 for(const [trait,description] of birthTraits.entries()){
  const {a,b,g}=setup(),rank=powerRank(level);
  Object.assign(a,{level,trait,guardHP:30,dash:30,damage:50,petCool:90});
  resolveMelee(g,[strike()]);
  assert.equal(a.birthAt,g.frame,description.ability);
  assert.equal(g.impacts[0].birth,trait);
  assert.equal(b.damage,21+(trait===0?rank+1:0));
  assert.equal(a.guardHP,30+(trait===1?8+rank*4:0));
  assert.equal(b.guardHP,100-(trait===2?8+rank*4:0));
  assert.equal(a.dash,30-(trait===3?3+rank*3:0));
  assert.equal(a.damage,50-(trait===4?rank+1:0));
  assert.equal(a.petCool,90-(trait===5?8+rank*4:0));
  assert.equal(b.dash,trait===6?b.stun+3+rank*3:0);
  assert.equal(b.vx,.4*(trait===7?1+(2+rank*2)/100:1));
  assert.deepEqual(a.breakout,trait===8?{until:g.frame+90,amount:rank+1}:null);
  assert.deepEqual(a.hodl,trait===9?{until:g.frame+90,amount:rank+1}:null);
 }
}
{
 const {a,b,g}=setup();
 a.trait=8;b.trait=9;a.level=20;
 resolveMelee(g,[strike(),strike(0,1)]);
 assert(a.breakout&&b.hodl,'Trade does not consume new abilities on the same tick');
 g.frame++;b.inv=0;b.blocking=true;
 resolveMelee(g,[strike(0,0,12)]);
 assert(a.breakout&&b.hodl,'A block does not spend either buff');
 g.frame++;b.blocking=false;
 resolveMelee(g,[strike(0,0,1)]);
 assert(a.breakout&&!b.hodl,'Light contact uses only the protective charge');
 assert.equal(g.impacts.at(-1).damage,kits[0].combo[0].hit-2);
 g.frame++;b.inv=0;
 resolveMelee(g,[strike(0,0,12)]);
 assert.equal(g.impacts.at(-1).damage,kits[0].launch.hit+5);
 assert.equal(a.breakout,null);
}
for(const trait of [8,9]){
 const {a,g}=setup();a.trait=trait;
 const key=trait===8?'breakout':'hodl';
 resolveMelee(g,[strike()]);g.frame+=89;tickTraits(g);assert(a[key]);
 g.frame++;tickTraits(g);assert.equal(a[key],null);
 for(const lives of [2,1]){
  a.lives=lives;a[key]={until:g.frame+90,amount:4};a.x=11;a.freeze=0;
  advance(g,[{},{}]);assert.equal(a[key],null);assert.equal(a.lives,lives-1);
 }
 a[key]={until:300,amount:4};reef(g.players,'duel',false);assert.equal(a[key],null);
}
for(const defense of [{x:6},{guard:1},{evade:5},{blocking:true},{blocking:true,perfect:2},{inv:12}]){
 const {a,b,g}=setup();Object.assign(a,{trait:4,damage:55});Object.assign(b,defense);
 resolveMelee(g,[strike()]);assert.equal(a.damage,55);assert.equal(b.damage,0);
 assert.equal(a.birthAt,-120);
}
for(const blocked of [true,false]){
 const {a,b,c,g}=setup(0,3);
 Object.assign(a,{trait:4,damage:20,level:20});b.blocking=blocked;c.x=-2.2;
 resolveMelee(g,[strike()]);
 assert.equal(a.damage,15,'One ability per cast, even when surrounded');
 const procs=g.impacts.filter(e=>e.birth===4);
 assert.equal(procs.length,1);assert.equal(procs[0].j,blocked?2:1);
}
// A simultaneous drain or freeze must never depend on which fighter is seated first.
for(const reversed of [true,false]){
 for(const trait of [1,3]){
  const {a,b,g}=setup();a.trait=trait;b.trait=trait===1?2:6;
  const attacks=[strike(),strike(0,1)];
  resolveMelee(g,reversed?attacks.reverse():attacks);
  if(trait===1)assert.equal(a.guardHP,88);
  else assert.equal(a.dash,a.stun+6);
 }
}
// Equipment can be replaced without rerolling the body or ability. A safety
// check for every gear pair, including legacy bare fighters and Cat's echo.
for(let tool=0;tool<weapons.length;tool++)for(let float=0;float<protections.length;float++){
 const {a,b,g}=setup(2);a.gear.tool=tool;b.gear.float=float;
 const expected=(kind)=>(weapons[tool]?.[kind]||0)-(protections[float]?.[kind]||0);
 const classes={light:[1,2,7,8],heavy:[3,9,10,12,13],power:[4,5],toss:[11]};
 for(const [kind,moves] of Object.entries(classes))for(const move of moves){
  const {hit}=hitEffects(a,b,move,true);
  assert.equal(hit,expected(kind));assert(Math.abs(hit)<=4);
 }
 assert.equal(expected('light')*2+expected('heavy')+expected('power')+expected('toss'),0);
 resolveMelee(g,[strike(2)]);assert.equal(b.damage,kits[2].super.hit+expected('power'));
 b.inv=0;resolveMelee(g,[strike(2,0,6)]);
 assert.equal(b.damage,kits[2].super.hit+expected('power')+kits[2].echo.hit);
}
// The faster ground link still leaves room to parry and counter.
{
 const {a,b,g}=setup(8);
 const gap=kits[8].gap;
 for(let n=0;n<=gap;n++)advance(g,[{pulse:true},{block:n===gap}]);
 assert.deepEqual(g.impacts.map(e=>[e.move,e.kind]),[[1,'hit'],[2,'parry']]);
 assert.equal(a.chain,0);assert(b.counter>0);
}
// The lift needs a directed pursuit at mid-range. A defender who times
// an air dodge after the brief hit-stop can escape that first follow-up.
for(const dodge of [true,false]){
 const {a,b,g}=setup(8);b.x=2.3;
 const lift=kits[8].super;
 for(let n=0;n<=lift.windup;n++)advance(g,[{pet:n===0},{}]);
 advance(g,[{},{}]);advance(g,[{jump:true,x:1},{}]);
 for(let n=0;n<8;n++)advance(g,[{pulse:true,x:1},{dash:dodge&&n===7,x:dodge&&n===7?1:0}]);
 assert.equal(g.impacts.at(-1).move,7);
 assert.equal(g.impacts.at(-1).kind,dodge?'dodge':'hit');
 assert.equal(a.pursuit,0);
}
{
 const {a,g}=setup(8);
 advance(g,[{pet:true},{}]);
 advance(g,[{},{pulse:true}]);
 assert.equal(a.cast,0,'The windup remains interruptible');
 assert(a.damage>0);
}
for(const form of [8,9]){
 const {a,b,g}=setup(form);
 const k=kits[form];
 for(let n=0;n<=k.super.windup;n++)advance(g,[{pet:n===0},{}]);
 assert.equal(b.damage,k.super.hit);
 if(form===8){
  assert.equal(a.pursuit,14);
  advance(g,[{},{}]);advance(g,[{jump:true,x:1},{}]);
  for(let n=0;n<10;n++)advance(g,[{pulse:true,x:1},{}]);
  assert(g.impacts.some(e=>e.kind==='hit'&&e.move===7));
 }else assert(a.x>.55);
 const {a:p,g:match}=setup(form);
 Object.assign(p,{passive:form,guardHP:25,dash:4,countering:1});
 resolveMelee(match,[strike(form,0,form===8?10:12)]);tickTraits(match);
 assert.equal(p.traitReady,match.frame+300);
 if(form===8)assert.equal(p.guardHP,45);
 else assert.equal(p.dash,0);
 const {a:sender,b:target,g:room}=setup(form);sender.gear.tool=2;target.x=3;
 for(let n=0;n<20;n++)advance(room,[{toss:n===0},{}]);
 assert.equal(target.damage,k.toss.hit+2);
 const day={form};
 assert.equal(dailyKit(day),k);
 assert.equal(dailySpecial(day).hit,k.super.hit);
 assert(Number.isFinite(dailySpecial(day).shield));
 for(const flight of [true,false])for(let combo=0;combo<=2;combo++)
  assert.equal(dailyPulse({form,combo,flight}).name,(flight?k.air:k.combo)[combo].name);
}
for(let foe=0;foe<6;foe++){
 const attacks=new Set();
 for(let turn=1;turn<=7;turn++){
  const b={foe,turn,trait:0,foeTrait:1,level:20,gear:{tool:1,float:1}};
  const rival=intent(b);attacks.add(dailyAttackKind(b,rival));
  assert.equal(dailyEffects(b,'pet',rival).hit,8);
  assert.equal(dailyEffects(b,'burst',rival).hit,4);
  assert.equal(dailyEffects(b,'pulse',rival).hit,-1);
  assert.deepEqual(dailyEffects(b,'vault',rival),{hit:0,shield:0});
  assert.deepEqual(dailyEffects({},'pet',rival),{hit:0,shield:0});
 }
 assert.equal(attacks.size,4);
}
{
 const pet={...createPet(),birth:{trait:0},gear:{form:8,tool:1,float:1}};
 const b=begin(pet,86400000);
 pet.gear.tool=3;pet.gear.float=4;
 assert.equal(b.gear.tool,1);assert.equal(b.gear.float,1);
 assert(moves(b).find(m=>m[0]==='pet')[2].includes('+5 hit'));
 step(b,'pet');
 assert.equal(b.log[0].dealt,kits[8].super.hit+5);
 assert.equal(b.hp,100-15+dailySpecial(b).shield+1);
}
console.log('PASS 10 fighters × 10 passives, 10 hatch abilities, two reciprocal wheels, 25 loadouts, timed buffs, KO resets and daily attacks.');
