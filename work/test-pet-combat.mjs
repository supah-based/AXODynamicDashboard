// No browser, signatures, or persistent writes. Test the same melee rules
// used by the socket and the practice simulator.
import assert from 'node:assert/strict';
import {advance,reef,fighter,techniques,cpu} from './axo-pet-reef.mjs';
import {kits,formOf,formMove} from './axo-pet-combat.mjs';
import {finishFrame,contactMs,outMs,cutMs,duelClock} from './axo-pet-finish.mjs';
import {begin,createPet,play,step,moves,timing} from './axo-pet-battle.mjs';
const setup=(form,species=0,distance=1.89)=>{
 const a=fighter(species,{form}),b=fighter((species+1)%6,{form:0});
 const g=reef([a,b],'duel',false);g.frame=0;a.inv=b.inv=0;a.x=0;b.x=distance;
 return {g,a,b};
};
const tick=(g,n,u={},v={})=>{for(let i=0;i<n;++i)advance(g,[u,v]);};
const punches=g=>g.impacts.filter(e=>e.kind==='hit');
const attack={pulse:true};
// A quick second tap must reach the next legal link even on
// the slowest fighter. No movement input, no change to ranges or cadence.
for(const [form,k] of kits.entries()){
 for(const distance of [1.73,2.1,2.5,k.combo[0].range-.05])for(const hp of [0,50,100]){
  const {a,b,g}=setup(form,0,distance);
  a.x=-1;b.x=distance-1;b.damage=hp;
  const hits=[];
  for(let n=0;n<=2*k.gap;n++){
   tick(g,1,{pulse:n===0||n===2||n===k.gap+1});
   for(const e of punches(g))if(e.at===g.frame)hits.push([e.move,n]);
  }
  assert.deepEqual(hits,[[1,0],[2,k.gap],[3,2*k.gap]],k.name+' d='+distance+' hp='+hp);
 }
 {
  const {a,g}=setup(form);
  tick(g,3,attack);tick(g,k.gap+1);
  assert.equal(a.hits,1,'One short press should not auto-repeat');
 }
 for(const button of ['pet','special']){
  const {a,g}=setup(form);
  tick(g,1,attack);tick(g,1,{[button]:true});
  tick(g,k.gap-2,attack);assert(!a.cast&&!a.charge);
  tick(g,1,attack);
  assert.equal(a.pulse,0);
  assert.equal(button==='pet'?a.cast:a.charge,button==='pet'?k.super.windup:techniques[0].windup);
 }
 const {g}=setup(form);
 const sequence=[];
 for(let n=0;n<26;n++){
  tick(g,1,{smash:n===0,x:n>0&&n<=9?1:0,jump:n===1,pulse:n===1||n===12||n===19});
  for(const e of punches(g))if(e.at===g.frame)sequence.push([e.move,n]);
 }
 assert.deepEqual(sequence,[[12,0],[7,10],[8,17],[9,24]]);
}
{
 const {a,b,g}=setup(3);
 tick(g,1,attack);tick(g,1,{pet:true});tick(g,1,{dash:true});tick(g,15);
 assert.equal(a.cast,0);assert.equal(a.buffer,0);assert.equal(b.damage,kits[3].combo[0].hit);
}
for(const state of ['guard','miss','noJump','escape']){
 const {a,b,g}=setup(0,0,state==='miss'?4:1.9);
 if(state==='guard')b.guard=1;
 tick(g,1,{smash:true});
 assert.equal(!!a.pursuit,['noJump','escape'].includes(state));
 for(let n=1;n<14;n++)tick(g,1,{jump:state!=='noJump'&&n===1,x:1,pulse:true},{dash:state==='escape'&&n===9});
 assert(!punches(g).some(e=>e.move===7));
 if(state==='escape')assert(g.impacts.some(e=>e.kind==='dodge'));
}
{
 // Knockout on the contact tick still has distinct freeze and release positions.
 const {a,b,g}=setup(0);b.lives=1;
 tick(g,4);
 b.x=g.stretch*(g.radius+.17);a.x=b.x-2;
 tick(g,1,attack);
 assert(g.over&&g.finish?.hit);
 const before=finishFrame(g,contactMs-1),hit=finishFrame(g,contactMs),pause=finishFrame(g,contactMs+65);
 assert(!before.impacts.length);
 assert.equal(hit.players[1].x,g.finish.hit.x);
 assert.equal(pause.players[1].x,hit.players[1].x);
 assert(finishFrame(g,outMs).players[1].x>pause.players[1].x);
}
// A fresh defensive input may break a landing, but never undo an out.
for(const scenario of ['timed','held','low','early','old','edge','diving']){
 const {a,g}=setup(0,0,4);
 Object.assign(a,{h:scenario==='early'?2.4:.24,vy:-.29,vx:.38,stun:4,
  hitAt:scenario==='old'?-45:0,guardHeld:scenario==='held',guardHP:scenario==='low'?20:100});
 if(scenario==='edge')a.x=g.radius*g.stretch+.5;
 if(scenario==='diving'){a.stun=0;a.diving=true;}
 tick(g,scenario==='early'?8:1,{block:true});
 assert.equal(a.saves,Number(scenario==='timed'),scenario);
 if(scenario==='timed'){
  assert.equal(a.guardHP,78);assert.equal(a.stun,0);assert(a.vx<.1);
  assert.equal(g.impacts.at(-1).kind,'tech');
 }
 if(scenario==='edge')assert.equal(a.lives,1);
}
for(const key of ['toss','smash']){
 const {g,a}=setup(0);
 a.pulse=4;tick(g,1,{[key]:true});
 assert(!a[key+'Cool']);tick(g,3);assert(a[key+'Cool']);
 const late=setup(0);
 late.a.pulse=6;tick(late.g,1,{[key]:true});tick(late.g,6);
 assert(!late.a[key+'Cool']);
}
{
 const {a,g,b}=setup(0);tick(g,1,attack);
 assert.equal(a.hits,1);assert.equal(a.dealt,b.damage);
 assert.equal(b.hits,0);assert.equal(b.dealt,0);
}
// New signatures have gameplay effects beyond their presentation.
{
 const {a,b,g}=setup(5,0,4.73);tick(g,1,{pet:true,x:1});tick(g,kits[5].super.windup);
 assert(b.damage===kits[5].super.hit&&a.x>2);
}
{
 const {a,b,g}=setup(6);
 a.guardHP=24;a.guardRest=22;tick(g,1,{pet:true});tick(g,kits[6].super.windup);
 assert.equal(a.guardHP,69);assert(b.vy>.25);
}
{
 for(const buff of ['gas','cover']){
  const {a,b,g}=setup(7);b.buff=buff;b.left=36;
  tick(g,1,{pet:true});tick(g,kits[7].super.windup);
  if(buff==='cover'){assert(!a.buff&&!b.damage);continue;}
  assert.equal(a.buff,'gas');assert.equal(a.left,36);
  assert(!b.buff&&!b.left);assert.equal(b.damage,18);
 }
 const {a,b,g}=setup(7);b.buff='pump';b.left=40;
 tick(g,1,{pet:true});tick(g,kits[7].super.windup,{}, {block:true});
 assert(!a.buff&&!b.damage);assert.equal(b.buff,'pump');
}
{
 const {a,b,g}=setup(7,0,7);b.z=3;
 tick(g,1,{toss:true,x:1});tick(g,18);
 assert(g.shots[0]?.returning&&g.shots[0].dx<0);
 b.x=4;b.z=0;tick(g,9);assert.equal(b.damage,kits[7].toss.hit);assert(!a.damage);
}
assert.equal(new Set(kits.flatMap(k=>[k.super.name,k.ultimate.name])).size,2*kits.length);
assert.equal(new Set(kits.flatMap(k=>k.combo.map(h=>h.name))).size,3*kits.length);
assert.equal(formOf({form:-1}),0);
assert.equal(formOf({form:'2'}),0);
for(const [form,k] of kits.entries()){
 for(let species=0;species<6;species++){
  const {a,b,g}=setup(form,species);
  let total=0;
  for(let n=0;n<3;n++){
   tick(g,n?k.gap:1,attack);
   total+=k.combo[n].hit;
   assert.equal(b.damage,total,k.name+' link '+(n+1));
   assert.equal(a.swing,n+1);
   assert.equal(punches(g).at(-1).move,n+1);
   assert.equal(a.chain,n===2?0:n+1);
   if(n<2)assert(b.vx>0&&b.vx<.23);
  }
  assert(b.vx>.32&&b.h>0&&a.freeze===2&&b.freeze===2);
  const position=b.x;tick(g,2);assert.equal(position,b.x);tick(g,1);assert(b.x>position);
  assert(!a.cool&&!a.petCool);
  const f=setup(form,species);
  tick(f.g,1,{special:true});tick(f.g,techniques[species].windup);
  assert.equal(f.b.damage,techniques[species].hit);assert.equal(f.a.petCool,0);
  assert.equal(punches(f.g).at(-1).move,5);
  assert.equal(formMove(k,5).name,k.ultimate.name);
  const finisher=begin({...createPet(),gear:{form},species},0);
  finisher.power=4;finisher.enemy=42;
  assert.equal(moves(finisher)[3][1],k.ultimate.name);
  step(finisher,'burst');assert.equal(finisher.enemy,0);assert.equal(finisher.power,0);
  const spot=timing('burst'),ko=duelClock(spot,finisher.log[0],finisher);
  assert.equal(ko.impact*ko.ms,spot.impact*spot.ms);
  assert(ko.ms>spot.ms);
  const turn=begin({...createPet(),gear:{form},species},0);
  for(let i=0;i<3;i++){
   assert.equal(moves(turn)[0][1],k.combo[i].name);step(turn,'pulse');
   assert.equal(turn.log[0].stage,i+1);
  }
  assert.equal(turn.combo,0);
  const special=begin({...createPet(),gear:{form},species},0);
  assert.equal(moves(special)[4][1],k.super.name);
  step(special,'pet');assert.equal(special.log[0].dealt,k.super.hit+(k.echo?.hit||0));
  assert.throws(()=>step(special,'pet'));
 }
 const {a,b,g}=setup(form,0,form===4?4.5:form===1?3.72:1.9);
 tick(g,1,{pet:true});assert.equal(a.cast,k.super.windup);assert.equal(a.petCool,k.super.cool);
 tick(g,k.super.windup-1);assert.equal(b.damage,0);
 tick(g,1);assert.equal(b.damage,k.super.hit,k.name);
 assert.equal(a.cool,0);assert(a.petCool>0);
 if(!form)assert(b.vy>.31);
 if(form===1)assert(a.x>1.5);
 if(form===2){tick(g,7);assert.equal(b.damage,k.super.hit+k.echo.hit);}
 if(form===3)assert(b.vx>.48);
 if(form===4){assert(b.vx<0);tick(g,10);assert(b.x<2.66&&b.x>0);}
 tick(g,35,{pet:true});assert.equal(a.cast,0);
}
{
 const {a,b,g}=setup(2);
 tick(g,1,attack);tick(g,kits[2].gap-1);tick(g,1,attack,{dash:true,x:1});
 assert.equal(a.chain,0);assert.equal(b.damage,11);assert.equal(g.impacts.at(-1).kind,'dodge');assert(b.counter);
}
{
 const {a,b,g}=setup(0);
 b.buff='cover';b.left=32;tick(g,1,attack);
 assert(!a.chain&&b.damage===0);assert.equal(g.impacts.at(-1).kind,'block');
}
{
 const {a,b,g}=setup(0);tick(g,1,attack);tick(g,25);
 assert.equal(a.chain,0);tick(g,1,attack);assert.equal(a.swing,1);
 assert.equal(b.damage,36);
}
{
 const {a,b,g}=setup(0);tick(g,1,attack);tick(g,5);tick(g,1,{},attack);
 assert.equal(a.chain,0);assert(a.damage>0&&b.chain===1);
}
{
 const {a,b,g}=setup(3);tick(g,1,{pet:true});tick(g,1,{},attack);
 assert(!a.damage&&!a.guard&&a.cast>0);assert.equal(g.impacts.at(-1).kind,'block');
 tick(g,11);assert.equal(b.damage,27);
}
{
 const {a,b,g}=setup(0);tick(g,1,{pet:true});tick(g,1,{},attack);
 assert.equal(a.cast,0);tick(g,9);assert.equal(b.damage,0);
}
{
 const {a,b,g}=setup(0);tick(g,1,attack,attack);
 assert(a.damage&&b.damage&&!a.chain&&!b.chain);
}
{
 const ps=[0,1,2].map(n=>fighter(n)),g=reef(ps,'classic',false);
 g.frame=0;
 ps.forEach((p,i)=>{p.x=[0,1.9,6][i];p.z=0;p.inv=0;});
 tick(g,1,attack);tick(g,8);ps[1].x=6;ps[2].x=-1.42;
 tick(g,1,attack);
 assert.equal(ps[2].damage,18);assert.equal(ps[0].chain,1);
}
{
 const {a,b,g}=setup(0);tick(g,1,attack);b.x=9;b.h=0;
 tick(g,1);assert.equal(b.lives,1);assert(!b.stun&&!b.cast&&!b.freeze);
 assert.equal(a.ko,1);assert.equal(g.impacts.at(-1).kind,'out');
 tick(g,22);assert.equal(g.impacts.length,0);
}
{
 const p=createPet();
 play(p,{action:'begin'},0);
 assert.throws(()=>play(p,{action:'gear',slot:'form',choice:3},0),/duel/);
}
{
 // A confirmed pull cancels into a normal strike at tick nine, but never
 // while the target is invulnerable. Missing leaves full recovery.
 const {a,b,g}=setup(4,0,4.5);
 tick(g,1,{pet:true});tick(g,kits[4].super.windup);
 assert(a.hooked);tick(g,9,attack);assert.equal(b.damage,14);
 tick(g,1,attack);assert.equal(a.chain,1);assert.equal(b.damage,29);assert(!a.hooked);
 const dodge=setup(4,0,4.5);
 tick(dodge.g,1,{pet:true});tick(dodge.g,kits[4].super.windup);
 tick(dodge.g,10,attack,{x:1,dash:true});
 assert(dodge.b.dash>0);assert.equal(dodge.b.damage,14);
 const missed=setup(4,0,5.3);
 tick(missed.g,1,{pet:true});tick(missed.g,kits[4].super.windup);
 tick(missed.g,12,attack);assert.equal(missed.a.swing,4);assert(!missed.a.hooked);
}
{
 // Skill taps just before the chain window compete with a held attack.
 const {a,g}=setup(2);
 tick(g,1,attack);tick(g,4,attack);tick(g,1,{...attack,pet:true});
 assert.equal(a.cast,0);
 tick(g,kits[2].gap-5,attack);assert.equal(a.cast,kits[2].super.windup);assert.equal(a.chain,0);
}
{
 const p={...createPet(),gear:{form:4}};
 play(p,{action:'begin'},0);delete p.battle.form;p.battle.power=0;
 play(p,{action:'move',move:'pet',turn:1,number:1},0);
 assert.equal(p.battle.form,4);assert.equal(p.battle.power,0);
}
// Air routes, counter windows and guard exhaustion are tick-based.
for(const [form,k] of kits.entries()){
 for(let species=0;species<6;species++){
  const {a,b,g}=setup(form,species);
  tick(g,1,{jump:true,pulse:true});
  assert.equal(a.swing,7);assert(a.h>0&&b.h>0&&a.airChain);
  tick(g,7,attack);assert.equal(a.swing,8);assert(a.h>0&&b.h>0&&a.airChain);
  tick(g,7,attack);assert.equal(a.swing,9);assert(b.vy<0&&a.vy<0&&!a.chain);
  assert.equal(b.damage,k.air.reduce((sum,m)=>sum+m.hit,0));
  assert(b.freeze===2&&b.vx>.35);
  const c=setup(form,species);
  tick(c.g,1,{block:true},attack);assert(c.a.counter&&!c.a.damage);
  assert.equal(c.g.impacts.at(-1).kind,'parry');
  tick(c.g,1,{block:true,pulse:true});
  assert.equal(c.a.swing,10);assert.equal(c.b.damage,k.counter.hit);
  assert(!c.a.counter&&!c.a.blocking&&!c.b.chain);
 }
}
{
 const {a,b,g}=setup(2);
 tick(g,1,{jump:true,pulse:true});tick(g,4,attack);tick(g,1,attack,{dash:true});tick(g,2,attack);
 assert(!a.chain&&b.counter&&b.evade);
 assert.equal(g.impacts.at(-1).kind,'dodge');
 tick(g,1,{},attack);assert.equal(b.swing,10);assert.equal(a.damage,24);
}
{
 const {a,b,g}=setup(2);
 tick(g,1,{dash:true},attack);assert(a.counter&&!a.damage);
 tick(g,17);assert(!a.counter);
 tick(g,1,attack);assert.equal(a.swing,1);assert.equal(b.damage,kits[2].combo[0].hit);
}
{
 const {a,b,g}=setup(0);
 tick(g,6,{block:true});tick(g,1,{block:true},attack);
 assert.equal(g.impacts.at(-1).kind,'block');assert(!a.counter&&!a.damage&&!b.chain);
 const hp=a.guardHP;tick(g,3);assert(!a.blocking);
 tick(g,1,{block:true});assert(!a.perfect);
 tick(g,22);assert(a.guardHP>hp);
}
{
 const {a,b,g}=setup(1);
 tick(g,6,{block:true});a.guardHP=20;
 tick(g,1,{block:true},attack);assert(!a.blocking&&a.stun&&!a.counter);
 assert.equal(g.impacts.at(-1).kind,'break');
 tick(g,1,{block:true});assert(!a.blocking);
 tick(g,48,{block:true});assert(!a.blocking&&a.guardHP===0);
 tick(g,14);assert(a.guardHP>18);
}
{
 const {a,b,g}=setup(2);
 tick(g,1,{block:true},attack);b.x=5.1;tick(g,1,attack);
 assert(!a.counter&&!b.damage);assert.equal(g.impacts.at(-1).kind,'miss');
}
{
 const {a,b,g}=setup(0);
 b.damage=80;b.lives=1;
 tick(g,6);tick(g,1,{jump:true,pulse:true});tick(g,62,attack);
 assert(g.over);assert.equal(g.winner,0);assert.equal(g.finish.hit.move,9);
 assert(g.finish.poses.length<=32);
 const frozen=JSON.stringify(g),other=JSON.parse(frozen);
 assert(frozen.length<16000);
 let frame=-1;
 for(let ms=0;ms<=cutMs;ms+=10){
  const scene=finishFrame(g,ms);
  assert(scene.frame>=frame);frame=scene.frame;
  assert.equal(scene.players[1].lives,1);
  assert.equal(scene.impacts.length,ms<contactMs?0:1);
  assert.deepEqual(scene.players,finishFrame(other,ms).players);
  if(ms>=outMs)assert.equal(scene.frame,g.frame);
 }
 assert.equal(frozen,JSON.stringify(g));
 assert.equal(a.ko,1);assert.equal(b.lives,0);
}
{
 const {b,g}=setup(0);tick(g,3);b.x=9;tick(g,1);
 assert(!g.finish);assert.equal(b.lives,1);
 g.frame=2699;tick(g,1);
 assert(g.over&&!g.finish);
 const draw=setup(0);tick(draw.g,4);draw.a.lives=draw.b.lives=1;
 draw.a.x=-9;draw.b.x=9;tick(draw.g,1);
 assert(draw.g.over&&!draw.g.finish);
}
for(let form=0;form<kits.length;form++){
 const pet={...createPet(),gear:{form}};
 const b=begin(pet,0);step(b,'vault');
 assert.equal(b.hp,100);assert.equal(b.power,0);assert.equal(b.log[0].strike,7);
 assert.throws(()=>step(b,'guard'));assert.throws(()=>step(b,'vault'));
 assert.equal(moves(b)[0][1],kits[form].air[1].name);
 step(b,'pulse');assert.equal(b.log[0].strike,8);
 step(b,'pulse');assert.equal(b.log[0].strike,9);
 assert(!b.flight);assert.equal(b.combo,0);
 const c=begin(pet,0);step(c,'guard');assert(c.reply);step(c,'pulse');
 assert(!c.reply);assert.equal(c.log[0].strike,10);
 const d=begin(pet,0);d.turn=4;step(d,'guard');
 assert(!d.reply);assert.equal(d.hp,94);
}
for(const enemy of [0,20]){
 const t=timing('pulse'),clock=duelClock(t,{}, {enemy,hp:enemy?0:15});
 const at=enemy?t.counter:t.impact;
 assert(clock.ms>t.ms);assert.equal(clock.beat(at*t.ms),at);
 assert(Math.abs(clock.beat(clock.ms)-1)<1e-8);
 assert(clock.beat(at*t.ms+580)-at<.07);
}
console.log('Combat passed • 60 fighter/style pairings, air combos, guard breaks, dodge counters, armor, daily duels and immutable KO replay.');

// Repeatable tuning check, independent of render speed. Swap sides as well
// as styles. Bot win rates are diagnostics, not targets for human matches.
if(process.argv.includes('--balance')){
 const stats=kits.map(k=>({fighter:k.name,rounds:0,wins:0,finishers:0,air:0,counters:0,specialHits:0}));
 let games=0,frames=0;
 for(const terrain of [false,true])for(const [a,first] of stats.entries())for(const [b,second] of stats.entries()){
  if(a===b)continue;
  for(let i=0;i<techniques.length;i++)for(let j=0;j<techniques.length;j++){
   const g=reef([fighter(i,{form:a}),fighter(j,{form:b})],'duel',terrain);
   first.rounds++;second.rounds++;games++;
   while(!g.over){
    const packet=g.serial;
    advance(g,[cpu(g,0),cpu(g,1)]);
    assert(g.frame<=2700);
    for(const e of g.impacts){
     if(e.id<=packet||e.kind!=='hit')continue;
     const entry=e.i===0?first:second;
     if(e.move===3)entry.finishers++;
     if(e.move===9)entry.air++;
     if(e.move===10)entry.counters++;
     if(e.move===4)entry.specialHits++;
    }
   }
   frames+=g.frame;
   if(g.winner!==null)(g.winner===0?first:second).wins++;
  }
 }
 console.log(games+' bot duels · '+(frames/games/30).toFixed(1)+' seconds on average');
 console.table(stats.map(s=>({...s,winRate:(s.wins/s.rounds*100).toFixed(1)+'%'})));
}
