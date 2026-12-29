import assert from 'node:assert/strict';
import {advance,capacity,cpu,fighter,modes,reef,ticks,ringRadius} from './axo-pet-reef.mjs';
import {blocked,contacts,collect,fieldTick} from './axo-pet-field.mjs';

function setup(mode='duel',arcade=true){
 const a=fighter(0),b=fighter(1),g=reef([a,b],mode,arcade);
 g.frame=0;a.inv=b.inv=0;
 return {g,a,b};
}
const place=(p,o,x=0,z=0)=>Object.assign(p,{x:o.x+x,z:o.z+z,h:0,vx:0,vz:0,vy:0});
const item=(g,p,kind)=>g.field.drops.push({x:p.x,z:p.z,kind,ready:0,until:201});
{
 const {g,a,b}=setup();
 const chest=g.field.props[0];
 place(a,chest,-1.2);place(b,chest,1.2);
 assert(blocked(g,a,b));
 advance(g,[{pulse:true}]);assert.equal(b.damage,0);assert.equal(chest.hp,1);
 a.pulse=0;advance(g,[{pulse:true}]);assert.equal(chest.hp,0);
 assert(!blocked(g,a,b));assert.equal(g.field.drops[0].kind,'pump');
 place(a,chest);collect(g);assert.equal(a.buff,null);
 for(let i=0;i<8;i++)advance(g,[]);
 assert.equal(a.buff,'pump');assert.equal(g.field.drops.length,0);
 a.pulse=0;advance(g,[{pulse:true}]);assert.equal(a.buff,null);assert(b.vx>.4);
 g.frame=chest.hit+13*ticks;fieldTick(g);assert.equal(chest.hp,0);
 place(a,{x:0,z:0});place(b,{x:-2,z:0});fieldTick(g);assert.equal(chest.hp,2);
}
{
 const {g,a,b}=setup();
 const deck=g.field.props.find(o=>o.kind==='deck');
 place(a,deck,-1.44);contacts(g,a,0);assert(a.x<=deck.x-deck.r-.36);
 place(a,deck);a.h=.95;a.vy=-.12;contacts(g,a,1.18);
 assert(a.deck>=0);assert.equal(a.h,deck.h);
 advance(g,[{jump:true}]);assert(a.h>deck.h);assert.equal(a.deck,-1);
 const pad=g.field.props.find(o=>o.kind==='jet');
 place(b,pad);advance(g,[]);assert(b.vy>.4&&b.spring);
 for(let i=0;i<10;i++)advance(g,[]);
 assert(b.h>2.4);
}
{
 const {g,a}=setup('bags');
 const bumper=g.field.props.find(o=>o.kind==='bumper');
 const z=bumper.z;advance(g,[]);assert.notEqual(bumper.z,z);
 place(a,bumper,-.64);contacts(g,a,0);assert(a.vx<-.32&&a.bounce);
 a.vx=0;contacts(g,a,0);assert.equal(a.vx,0);
}
{
 const {g,a,b}=setup();
 a.x=-.8;b.x=.8;a.z=b.z=0;
 item(g,{x:0,z:0},'cover');collect(g);assert(!a.buff&&!b.buff);
 b.x=1;collect(g);assert.equal(a.buff,'cover');
 advance(g,[{},{pulse:true}]);assert.equal(a.damage,0);assert.equal(a.buff,null);
 a.damage=52;item(g,a,'heal');collect(g);assert.equal(a.damage,16);
 item(g,a,'gas');collect(g);advance(g,[{x:-1}]);assert(a.vx<-.04);
 for(let i=0;i<5*ticks;i++)fieldTick(g);
 assert(!a.buff);
 g.frame=2*ticks;fieldTick(g);assert.equal(g.field.drops.length,1);
 const first=g.field.drops[0];g.frame+=7*ticks;fieldTick(g);
 assert(!g.field.drops.includes(first));assert.equal(g.field.drops.length,1);
 assert(g.field.drops[0].h>0);
}
{
 for(const move of ['stay','jump','deck','shield','dash']){
  const {g,a}=setup('classic');
  // Begin on the warning tick. Then test the same moving crest at the centre.
  g.frame=6*ticks-1;advance(g,[]);assert.equal(g.field.wave.age,-54);
  g.frame+=98;
  place(a,{x:0,z:0});
  if(move==='deck'){
   const deck=g.field.props.find(o=>o.kind==='deck');
   place(a,deck);a.h=deck.h;g.frame-=17;
  }
  if(move==='shield'){item(g,a,'cover');collect(g);}
  if(move==='jump'){a.h=.76;a.vy=.02;}
  for(let i=0;i<5;i++)advance(g,[move==='dash'?{x:1,dash:true}:{}]);
  assert.equal(a.damage,move==='stay'?12:0,move);
  assert.equal(a.crossed,0,move);
  if(move==='shield')assert.equal(a.buff,null);
 }
}
// High terraces stay separate as the ring shrinks. The low pair can
// clear a tower while remaining reachable with one unboosted jump.
for(const mode of ['classic','duel','bags','rug','diamond']){
 const {g,a}=setup(mode);
 const rails=g.field.props.filter(o=>o.kind==='rail');
 for(const rail of rails){
  assert(rail.r>=1.57);
  place(a,rail,1.37);a.h=rail.h-.08;a.vy=-.3;
  contacts(g,a,rail.h+.12);assert.equal(g.field.props[a.deck],rail);
 }
 a.deck=-1;
 for(g.frame=0;g.frame<=90*ticks;g.frame++){
  g.radius=ringRadius-Math.max(0,g.frame-45*ticks)/(45*ticks)*(ringRadius-3.4);fieldTick(g);
  for(const [i,rail] of rails.entries()){
   assert(Math.abs(rail.x)>rail.r+.1);
   if(i<2)assert(rail.h>1.38&&rail.h<=1.488);
  }
 }
}
let rounds=0;
for(const mode of Object.keys(modes)){
 const clean=setup(mode,false);advance(clean.g,[]);assert(!clean.g.field);
 for(let i=0;i<6;i++)for(let n=2;n<=capacity(mode);n++){
  const ps=Array.from({length:n},(_,j)=>fighter((i+j)%6,{form:(i+j)%8}));
  const game=reef(ps,mode);
  while(!game.over&&game.frame<90*ticks){
   advance(game,ps.map((_,j)=>cpu(game,j)));
   assert(game.field.drops.length<=3);
   for(const p of ps)assert(Number.isFinite(p.x+p.z+p.h)&&p.h>=0);
  }
  assert(game.over);
  rounds++;
 }
}
console.log('Arcade passed • cover, loot, ties, high ground, launch jets, bumper cooldown, power-up cycle, plain rings and '+rounds+' bot rounds.');
