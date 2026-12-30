// Controller timing and shared room physics. No wall clock or network writes.
import assert from 'node:assert/strict';
import {advance,cpu,fighter,reef} from './axo-pet-reef.mjs';
import {defense} from './axo-pet-combat.mjs';
import {skyWidth} from './axo-pet-sky.mjs';
import {queueInput} from './axo-pet-socket.mjs';

function room(mode='climb',dynamic=false){
 const g=reef([fighter(0),fighter(1)],mode,dynamic);
 const [a,b]=g.players;
 g.frame=dynamic?0:100;
 a.inv=b.inv=0;
 Object.assign(a,{x:0,z:0});
 Object.assign(b,{x:6,z:0});
 return {g,a,b};
}
const step=(g,input={})=>advance(g,[input]);

// A pre-landing tap with an unused air jump must retain that second jump.
for(const mode of ['classic','climb']){
 const {g,a}=room(mode,true);
 const pad=g.sky?.pads[2]||g.field.props[6];
 Object.assign(a,{x:pad.x,z:pad.z||0,h:pad.h+.09,vy:-.24,vx:.15});
 step(g,{jump:true});
 assert(a.deck>=0&&a.vy===0&&a.airUsed===0);
 assert(a.vx<.1,'Neutral landing plants horizontal momentum');
 step(g);
 assert(a.vy>0&&a.airUsed===0&&a.jumpBuffer===0);
 step(g,{jump:true});
 assert.equal(a.airUsed,1);
}
for(const mode of ['classic','climb','rugfall']){
 const {g,a}=room(mode),lives=a.lives;
 if(g.rugs)Object.assign(g.rugs[4],{fall:g.frame,returnAt:g.frame+90});
 else a.x=g.sky?skyWidth+.33:g.stretch*(g.radius+.35);
 Object.assign(a,{h:.13,vy:-.28});
 step(g,{jump:true});
 assert.equal(a.lives,lives);
 assert(a.vy>0&&a.airUsed===1,'Never delay a jump over a hole or past the edge');
}
{
 const {g,a}=room();
 Object.assign(a,{h:4,vy:.118});
 step(g,{z:1});step(g);assert(a.vy>0);
 step(g);assert(a.vy<-.49,'A down tap just before the apex fast-falls');
 for(let i=0;i<8;i++)step(g,{z:1});
 assert.equal(a.deck,2,'Holding down does not drop through the destination');
}
{
 const {g,a}=room('duel');
 Object.assign(a,{vx:.15,vz:.09});step(g,{x:-1});step(g,{x:-1});
 assert(a.vx<0&&a.vz>.05,'Ground reversal preserves lateral movement');
 a.hitAt=g.frame;a.vx=.15;step(g,{x:-1});
 assert(a.vx>.08,'Recent knockback cannot be cancelled by steering');
}
{
 const {g,a,b}=room('duel');
 Object.assign(b,{x:a.x,z:a.z+1.86});
 step(g,{x:1,pulse:true});
 assert(b.damage>0&&a.aimX===0&&a.aimZ===1,'Depth-only contact turns toward the actual target');
}
{
 const {g,a}=room('duel');
 a.stun=4;
 step(g,{dash:true,z:-1});step(g);step(g);
 assert(!a.evade&&!a.dash&&a.stun===1);
 step(g);
 assert(a.vz<-.4&&a.evade===defense.dodge&&a.dash===defense.cool);
 for(let n=0;n<defense.cool;n++)step(g);
 assert(!a.dash&&!a.evade&&!a.dodgeTap);
 a.stun=5;step(g,{dash:true});for(let i=0;i<4;i++)step(g);
 assert(!a.evade&&!a.dash,'A tap too early is never replayed');
}
{
 const seat={};
 queueInput(seat,{x:4,z:-1,dash:true,jump:true},true,22);
 queueInput(seat,{x:0,z:0},true,24);
 assert.deepEqual([seat.pending.x,seat.pending.z,seat.pending.dash],[1,-1,true]);
 assert.deepEqual([seat.input.x,seat.input.z,seat.input.dash],[0,0,false]);
 const {g,a}=room();
 Object.assign(a,{x:-skyWidth-.5,h:.2,vy:-.29});
 step(g,seat.pending);
 assert(a.vx>0&&a.vy>0&&a.airUsed===1&&!a.jumpBuffer&&a.evade===defense.dodge);
 for(let n=0;n<12;n++)step(g,seat.input);
 assert(Math.abs(a.x)<skyWidth&&a.lives===5,'Diagonal air dodge reaches the runway');
}
{
 const {g,a}=room();
 Object.assign(a,{h:2.9,vy:-.22,airUsed:1});
 step(g,{dash:true,z:-1,jump:true});
 assert(a.vy<0&&a.airUsed===1,'Cannot invent an extra air jump');
 const dive=room();Object.assign(dive.a,{h:3.1,vy:.2});
 step(dive.g,{dash:true,z:1});step(dive.g);
 assert(dive.a.deck===2&&dive.a.airUsed===0&&dive.a.evade);
}
{
 const {g,a}=room();
 Object.assign(a,{x:skyWidth+.2,h:.24,vy:-.11,vx:.1});
 step(g,cpu(g,0));
 assert(a.vy>0&&a.vx<0&&a.evade);
}
{
 const {g,b}=room('ball');
 Object.assign(g.sky.ball,{x:b.x-.84,vx:.45,h:1.04,owner:0});
 advance(g,[{},cpu(g,1)]);
 assert(b.blocking&&g.sky.ball.vx<0&&g.sky.ball.owner===1,'Either side can save a shot');
}
console.log('PASS Arena controls, landing intent, directional air dodges, buffered taps, room packet handoff and bot saves.');
