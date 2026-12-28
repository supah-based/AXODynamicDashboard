// No browser, signatures, or persistent writes. Test the same melee rules
// used by the socket and the practice simulator.
import assert from 'node:assert/strict';
import {advance,reef,fighter,techniques,cpu} from './axo-pet-reef.mjs';
import {kits,formOf} from './axo-pet-combat.mjs';
import {begin,createPet,play,step,moves} from './axo-pet-battle.mjs';
const setup=(form,species=0,distance=1.89)=>{
 const a=fighter(species,{form}),b=fighter((species+1)%6,{form:0});
 const g=reef([a,b],'duel',false);g.frame=0;a.inv=b.inv=0;a.x=0;b.x=distance;
 return {g,a,b};
};
const tick=(g,n,u={},v={})=>{for(let i=0;i<n;++i)advance(g,[u,v]);};
const punches=g=>g.impacts.filter(e=>e.kind==='hit');
const attack={pulse:true};
assert.equal(new Set(kits.map(k=>k.super.name)).size,5);
assert.equal(new Set(kits.flatMap(k=>k.combo.map(h=>h.name))).size,15);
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
 assert.equal(a.chain,0);assert.equal(b.damage,11);assert.equal(g.impacts.at(-1).kind,'miss');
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
console.log('Combat passed • 30 fighter/style pairings, 15 strikes, five specials, launch pause, dodge, armor, knockouts, trades and daily duels.');

// Repeatable tuning check, independent of render speed. Swap sides as well
// as styles. Bot win rates are diagnostics, not targets for human matches.
if(process.argv.includes('--balance')){
 const stats=kits.map(k=>({fighter:k.name,rounds:0,wins:0,finishers:0,specialHits:0}));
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
