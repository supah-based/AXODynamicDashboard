// The HUD and the server read the same fighter cadence. All tests advance
// actual shared physics with ordinary directional and button inputs.
import assert from 'node:assert/strict';
import {advance,reef,fighter} from './axo-pet-reef.mjs';
import {kits,precisionWindow} from './axo-pet-combat.mjs';

const attack={pulse:true};
function room(form=0,mode='duel'){
 const players=[fighter(0,{form}),fighter(1)];
 if(mode==='classic')players.push(fighter(2));
 const g=reef(players,mode,false),[a,b,c]=players;
 g.frame=0;
 players.forEach((p,i)=>Object.assign(p,{x:[0,1.89,-6][i],z:0,inv:0}));
 return {g,a,b,c};
}
function play(g,n,input={},other={}){
 for(let i=0;i<n;i++)advance(g,[input,other]);
}
function twoHits(form=0,air=false,mode='duel'){
 const start=room(form,mode),gap=air?7:kits[form].gap;
 play(start.g,1,{jump:air,pulse:true});
 play(start.g,gap,attack);
 assert.equal(start.a.chain,2);
 return {...start,gap};
}
function launch(mode='duel'){
 const start=twoHits(0,false,mode);
 play(start.g,start.gap,attack);
 assert.equal(start.b.steerLeft,4);
 return start;
}
for(const [form,k] of kits.entries())for(const air of [false,true]){
 const sequence=air?k.air:k.combo,base=sequence.reduce((n,x)=>n+x.hit,0);
 const held=twoHits(form,air);
 play(held.g,held.gap,attack);
 assert.equal(held.b.damage,base);
 assert.equal(held.a.precisionAt,-120);
 assert.equal(held.g.impacts.at(-1).precision,undefined);
 for(const offset of [-5,-4,-2,0,1,2]){
  const {a,b,g,gap}=twoHits(form,air);
  const qualifies=offset>=-4&&offset<=1;
  play(g,gap+offset-1);
  assert.equal(precisionWindow(a),qualifies);
  play(g,1,attack);
  if(offset<0){
   assert.equal(a.precisionTap,qualifies?1:-1);
   assert(!precisionWindow(a));
   play(g,-offset);
  }
  const hit=g.impacts.at(-1);
  assert.equal(hit.move,air?9:3);
  assert.equal(!!hit.precision,qualifies);
  assert.equal(hit.damage,sequence[2].hit+(qualifies?4:0));
  assert.equal(a.dealt,b.damage);
  assert.equal(b.damage,base+(qualifies?4:0));
  assert.equal(a.precisionAt,qualifies?g.frame:-120);
  assert(!a.precisionTap&&!a.chain&&!precisionWindow(a));
  if(qualifies&&offset<=0)assert(b.vx>held.b.vx*1.1);
 }
}
{
 const {a,b,g,gap}=twoHits();
 // Mashing after an early tap cannot upgrade the same pending finisher.
 for(let t=1;t<=gap;t++)play(g,1,t%2?{}:attack);
 assert.equal(b.damage,52);assert.equal(a.precisionAt,-120);
}
{
 // Keep the normal cap on already lethal launches. The KO recording
 // retains the actual finisher, including its bonus, after the hit expires.
 const runs=[room(),room()];
 for(const [i,{g,a,b}] of runs.entries()){
  a.x-=2;b.x-=2;b.damage=150;b.lives=1;
  play(g,9,attack);play(g,4,i?{}:attack);play(g,4,attack);
 }
 assert.equal(runs[0].b.vx,runs[1].b.vx);
 const {g}=runs[1];play(g,30);
 assert(g.over&&g.finish.hit.precision);
 assert.equal(g.finish.hit.damage,kits[0].combo[2].hit+4);
}
for(const stop of ['block','dash','miss','retarget','interrupt','skill']){
 const {a,b,c,g,gap}=twoHits(0,false,stop==='retarget'?'classic':'duel');
 play(g,gap-4);play(g,1,attack);
 assert.equal(a.precisionTap,1);
 play(g,1,stop==='skill'?{pet:true}:{},stop==='interrupt'?attack:{});
 if(stop==='miss'||stop==='retarget')b.x=7;
 if(c)c.x=a.x-1.89;
 play(g,2,{},stop==='block'?{block:true}:stop==='dash'?{dash:true}:{});
 assert(!a.precisionTap&&!g.impacts.some(e=>e.precision),stop);
 assert.equal(a.precisionAt,-120);
 assert.equal(b.damage,30,stop);
 if(c){assert.equal(c.damage,18);assert.equal(a.swing,1);}
 if(stop==='skill')assert(a.cast);
}
{
 const {g,b}=launch();
 const {x,vx,vy,stun,damage}=b;
 play(g,1,{}, {x:-1});
 assert.equal(b.steerAt,g.frame);
 assert.equal(b.steerLeft,0);
 assert(Math.abs(b.vx-vx*.84)<1e-8);
 play(g,1,{}, {x:-1,z:1});
 assert.equal(b.x,x);assert.equal(b.stun,stun);
 assert.equal(b.damage,damage);assert.equal(b.vy,vy);
 assert(Math.abs(b.vx-vx*.84)<1e-8&&!b.vz);
}
for(const side of [-1,1]){
 const {g,b}=launch();
 const speed=b.vx;
 play(g,1,{}, {z:side});
 assert(Math.abs(Math.hypot(b.vx,b.vz)-speed)<1e-8);
 assert(b.vz*side>speed*.25&&b.vx>0);
}
{
 const {b,g}=launch('climb');
 play(g,1,{}, {z:-1});
 assert(!b.vz&&b.steerLeft===4,'A platform fighter stays in its own plane');
 play(g,1,{}, {x:-5,z:1});
 assert(!b.vz&&b.steerAt===g.frame);
}
for(const delay of [3,4]){
 const {b,g}=launch();
 play(g,2,{}, {x:-.17});
 assert.equal(b.steerLeft,4,'Stick drift during hit-stop does not spend the window');
 play(g,delay,{}, {x:1});
 play(g,1,{}, {x:-1});
 assert.equal(b.steerAt,delay===3?g.frame:-120);
}
{
 const left=launch(),right=launch();
 play(left.g,1,{}, {x:-1});play(left.g,27);play(right.g,28);
 assert.equal(left.b.lives,2,'A well-aimed response can save a marginal launch');
 assert.equal(right.b.lives,1);
 assert(right.b.steerAt<0&&!right.b.steerLeft&&!right.b.precisionTap);
}
{
 const {g,a,b}=room();
 play(g,1,{smash:true});
 assert(a.pursuit>0&&!b.steerLeft,'Lifts leave a manual pursuit opportunity');
 const combo=twoHits();
 assert(!combo.b.steerLeft,'No steering through setup jabs');
 const grab=room(4);
 play(grab.g,1,{pet:true});play(grab.g,kits[4].super.windup);
 assert(grab.a.hooked&&!grab.b.steerLeft,'A pull cannot trigger launch steering');
}
console.log('PASS Precision timing on 10 ground and air kits, contested hits, one-shot launch steering and edge recoveries.');
