import assert from 'node:assert/strict';
import {advance,capacity,cpu,fighter,modes,reef,ticks} from './axo-pet-reef.mjs';
import {kits,stunt} from './axo-pet-combat.mjs';
import {collect,fieldTick} from './axo-pet-field.mjs';
import {goalX,goalY,beaconGoal,skyTick,skyModes,skyWidth,land} from './axo-pet-sky.mjs';
import {framing} from './axo-pet-tracking.mjs';

function room(mode='climb',arcade=false,form=0){
 const game=reef([fighter(0,{form}),fighter(1,{form:4})],mode,arcade);
 game.frame=0;for(const p of game.players)p.inv=0;
 return game;
}
const run=(g,n,u={})=>{for(let j=0;j<n;j++)advance(g,[u]);};
function perch(g,i,j,x=0){
 const pad=g.sky.pads[j];
 Object.assign(g.players[i],{x:pad.x+x,h:pad.h,deck:j,vx:0,vy:0});
}
// Forgive late and early taps without granting more recoveries.
{
 const g=room(),p=g.players[0],pad=g.sky.pads[0];
 perch(g,0,0,pad.w+.04);p.vx=.18;advance(g,[]);
 assert.equal(p.deck,-1);assert.equal(p.ledge,3);
 advance(g,[{jump:true}]);assert(p.vy>.35);assert.equal(p.airUsed,0);
 run(g,3,{jump:true});assert(!p.airUsed);
 advance(g,[]);advance(g,[{jump:true}]);assert.equal(p.airUsed,1);
 // A tight landing after a recovery queues a single next jump.
 Object.assign(p,{x:pad.x,h:pad.h+.18,vy:-.24,vx:0,airUsed:1,jumpHeld:false});
 advance(g,[{jump:true}]);assert.equal(p.deck,0);
 advance(g,[{pulse:true}]);assert(p.vy>.35);assert.equal(p.swing,7);
 assert.equal(p.jumpBuffer,0);assert.equal(p.airUsed,0);
}
{
 const g=room(),p=g.players[0];
 p.x=-3.13; // The gap between centre and side decks, clear of the landing test.
 p.freeze=2;advance(g,[{jump:true}]);run(g,2);assert(p.h>0&&p.vy>0);
 run(g,9);advance(g,[{z:1}]);assert(p.vy<-.49);
 // One press drops through only one deck. Holding does not send the pet
 // through the next. A deliberate drop has no free ledge jump.
 perch(g,0,5);advance(g,[]);advance(g,[{z:1}]);
 assert.equal(p.deck,-1);assert.equal(p.ledge,0);
 run(g,15,{z:1});assert.equal(p.deck,2);
}
assert(skyWidth>10.4&&goalX<skyWidth);
assert(reef([fighter(0),fighter(1)]).radius>6.6);
// Landing width, clearance and camera framing use the same moving surfaces.
for(const mode of Object.keys(skyModes)){
 const g=room(mode,true),{pads}=g.sky;
 const surface=Math.min(...pads.map(p=>p.w));
 assert(surface>=2.12,'Room for two fighters on each platform');
 for(const [i,pad] of pads.entries())for(const sign of [-1,1]){
  const p={x:pad.x+sign*(pad.w-.01),h:pad.h-.08,vy:-.3};
  land(g,p,pad.h+.1);assert.equal(p.deck,i);
  p.x+=sign*.15;land(g,p,p.h);assert.equal(p.deck,-1);
 }
 for(g.frame=0;g.frame<=90*ticks;g.frame++){
  skyTick(g);
  for(const [i,a] of pads.entries()){
   assert(Math.abs(a.x)+a.w<skyWidth);
   for(const b of pads.slice(i+1)){
    if(Math.abs(a.h-b.h)<.68)assert(Math.abs(a.x-b.x)>a.w+b.w+.3,mode+' joined moving platforms');
   }
  }
 }
}
for(const mode of Object.keys(skyModes)){
 const g=room(mode),initial=structuredClone(g.sky.pads);
 assert.equal(capacity(mode),4);assert(g.sky.pads.length>=5);
 run(g,210);assert.deepEqual(g.sky.pads,initial);
 assert(!g.field&&!g.sky.storm);assert(g.players.every(p=>p.z===0));
}
{
 const g=room('climb',true),[a]=g.players;
 skyTick(g);perch(g,0,2);const x=a.x;run(g,25);
 assert.notEqual(a.x,x);assert.equal(a.h,g.sky.pads[2].h);assert.equal(a.held,25);
 perch(g,1,2,-1);advance(g,[]);assert(g.sky.beacon.contested);assert.equal(a.held,25);
 const h=a.h;advance(g,[{z:1}]);assert(a.h<h&&a.deck===-1);assert.equal(g.sky.beacon.owner,1);
 g.frame=178;advance(g,[]);assert.equal(g.sky.beacon.upcoming,null);
 advance(g,[]);assert.equal(g.sky.beacon.upcoming,3);assert.equal(g.sky.beacon.pad,2);
 g.frame=239;advance(g,[]);assert.equal(g.sky.beacon.pad,3);
 assert.equal(g.sky.beacon.upcoming,null);
 perch(g,0,3);a.held=beaconGoal-1;advance(g,[]);assert.equal(g.winner,0);
}
{
 const g=room('climb',true),[a,b]=g.players;
 perch(g,1,0);g.frame=298;advance(g,[]);assert.equal(g.sky.storm.age,59);
 assert.equal(a.damage,0);advance(g,[]);assert.equal(a.damage,13);assert.equal(b.damage,0);
 assert(a.vy>0);advance(g,[]);assert.equal(a.damage,13);
 const bull=room('wallet',true);bull.frame=719;advance(bull,[]);
 assert(bull.sky.storm.bull);assert(bull.players.every(p=>p.vy>.55&&!p.damage));
}
{
 const g=room('wallet'),[a,b]=g.players;
 run(g,10);const w=g.sky.wallet,expiry=w.at;
 assert.equal(w.owner,0);a.x=-.8;b.x=.8;advance(g,[{pulse:true}]);
 assert.equal(w.owner,1);assert.equal(w.at,expiry);
 g.frame=expiry-1;advance(g,[]);assert.equal(b.lives,2);assert.equal(a.lives,3);
 assert.equal(w.burned,1);assert.equal(w.owner,0);assert.equal(w.at,expiry+8*ticks);
 g.players[w.owner].x=-12;advance(g,[]);assert.equal(w.at,g.frame+8*ticks);
 const last=w.owner;g.players[last].lives=1;g.frame=w.at-1;advance(g,[]);
 assert.equal(g.winner,1-last);
}
{
 const g=room('ball'),[a,b]=g.players,ball=g.sky.ball;
 Object.assign(ball,{x:goalX-.12,h:goalY,vx:.36,owner:0});
 b.x=goalX-.48;advance(g,[{},{block:true}]);assert.equal(ball.owner,1);
 assert(ball.vx<0&&!a.bags&&!b.bags);
 Object.assign(ball,{x:-goalX+.13,h:goalY,vx:-.4});advance(g,[]);
 assert.equal(b.bags,1);assert.equal(ball.scorer,1);assert(ball.wait);
 run(g,55);assert.equal(b.bags,1);
 Object.assign(ball,{x:goalX-.12,h:5,vx:.36,owner:0});advance(g,[]);
 assert.equal(a.bags,0);assert(ball.vx<0);
 a.bags=2;Object.assign(ball,{x:goalX-.12,h:goalY,vx:.36,owner:0});advance(g,[]);
 assert.equal(g.winner,0);
}
{
 const g=room(),[a]=g.players;run(g,8,{jump:true});assert.equal(a.airUsed,0);
 advance(g,[]);advance(g,[{jump:true}]);assert.equal(a.airUsed,1);
 advance(g,[]);const v=a.vy;advance(g,[{jump:true}]);assert(a.vy<v);
 run(g,28);assert.equal(a.airUsed,0);
 const m=room('climb',true),p=m.players[0];m.frame=60;fieldTick(m);
 const item=m.field.drops[0];assert.equal(item.ready,90);perch(m,0,item.pad);
 collect(m);assert(!p.buff);m.frame=90;skyTick(m);fieldTick(m);
 p.h=0;collect(m);assert(!p.buff);perch(m,0,item.pad);collect(m);assert.equal(p.buff,'gas');
 const give=kind=>{m.field.drops=[{kind,x:p.x,z:0,h:p.h,ready:0}];collect(m);};
 p.cool=207;p.smashCool=p.tossCool=p.petCool=p.dash=22;give('refund');
 assert.equal(p.cool+p.smashCool+p.tossCool+p.petCool+p.dash,0);
 give('moon');for(let i=0;i<3;i++){advance(m,[{jump:true}]);advance(m,[]);}
 assert.equal(p.airUsed,2);
}
{
 const test=whale=>{
  const g=room(),[a,b]=g.players;a.x=-.8;b.x=.8;if(whale)b.buff='whale';
  advance(g,[{smash:true}]);assert.equal(a.swing,12);assert(b.vy>0);
  assert.equal(a.smashCool,stunt.smash);return b.vx;
 };
 assert.equal(test(true),test(false)/2);
 const g=room(),[a,b]=g.players;a.x=-.91;b.x=.91;a.h=1.8;
 advance(g,[{smash:true}]);assert(a.diving&&!b.damage);run(g,4);
 assert.equal(a.swing,13);assert.equal(b.damage,kits[0].dive.hit);
}
{
 const paths=[];
 for(let i=0;i<kits.length;i++){
  const g=room('climb',false,i),[a]=g.players;
  advance(g,[{toss:true}]);assert.equal(a.tossCool,stunt.toss);assert.equal(g.shots[0].form,i);
  run(g,7,{toss:true});assert.equal(g.shots.length,1);paths.push([g.shots[0].x,g.shots[0].h].join());
 }
 assert.equal(new Set(paths).size,kits.length);
 const g=room(),[a,b]=g.players;a.x=-1.52;b.x=1.52;advance(g,[{toss:true}]);
 run(g,5);advance(g,[{},{block:true}]);advance(g,[{},{block:true}]);
 assert(g.impacts.some(e=>e.kind==='parry'));assert.equal(g.shots[0].i,1);
 run(g,12);assert.equal(a.damage,kits[0].toss.hit);assert.equal(b.damage,0);
}
{
 const g=room(),[a,b]=g.players;
 a.x=-8.3;b.x=8.3;
 const state={},start=framing(state,g,2,33).distance;
 a.x=-1;b.x=1;for(let i=0;i<90;i++)framing(state,g,2,33);
 assert(state.distance<start);
 const fixed=framing({},g,2,33,true);a.x=-10;a.h=4;b.x=10;
 assert.equal(framing({},g,2,33,true).distance,fixed.distance);
 assert(framing(state,g,2,33).distance>start);
}
for(const mode of Object.keys(modes)){
 const g=reef(Array.from({length:capacity(mode)},(_,j)=>fighter(j,{form:j})),mode);
 const tracking=[{},{}];
 while(!g.over){
  advance(g,g.players.map((_,j)=>cpu(g,j)));
  assert(g.frame<=(g.hunt?4*25*ticks:2700));
  for(const [i,aspect] of [.93,2.1].entries()){
   const c=framing(tracking[i],g,aspect,33);
   if(g.over)continue;
   if(g.sky?.beacon&&g.frame>=0){
    const target=g.sky.pads[g.sky.beacon.pad];
    const radius=(c.distance-(target.h-c.y)*Math.sin(c.pitch))*Math.tan(33*Math.PI/360);
    assert(Math.abs(target.x-c.x)+target.w<radius*aspect,'Capture platform cropped');
   }
   for(const p of g.players)if(p.lives)for(const y of [p.h,p.h+1.9]){
    const h=y-c.y,z=p.z-c.z,cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
    const radius=(c.distance-h*sp-z*cp)*Math.tan(33*Math.PI/360);
    assert(Math.abs(p.x-c.x)<radius*aspect&&Math.abs(h*cp-z*sp)<radius,mode+' camera cropped a fighter at '+g.frame);
   }
  }
 }
}
console.log('Skyline passed • six objectives, drops, jump recovery, floor events, shot paths, reflection, lift, slam and camera coverage in all eleven modes.');
