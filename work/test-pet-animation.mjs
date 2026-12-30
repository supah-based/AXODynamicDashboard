import assert from 'node:assert/strict';
import {animation,liveGesture,exposure} from './axo-pet-animation.mjs';
import {defense,kits} from './axo-pet-combat.mjs';
import {fighter,reef,advance,techniques} from './axo-pet-reef.mjs';

const tolerance=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const liveFrame=(m,kind=0,form=0)=>exposure(liveGesture(m,kind,form,m.clock+.52,m.reduced),kind,true,true);
const timing=[];
for(const hz of [30,60,120]){
 for(const stream of [15,30]){
  const state={},p={...fighter(0),deck:-1,vx:.14};
  let prev=0,maxStep=0;
  const seen=new Set();
  for(let n=0;n<=hz;n++){
   const tick=Math.floor(n*stream/hz)*30/stream;
   p.x=tick*.14;
   const before=JSON.stringify(p);
   const v=animation(state,p,tick,n/hz,10);
   assert.equal(JSON.stringify(p),before);
   assert(v.x>=prev-1e-8&&v.x<=p.x+1e-8);
   assert(v.face===1);
   maxStep=Math.max(v.x-prev,maxStep);prev=v.x;
   seen.add(liveFrame(v));
  }
  assert(maxStep<4.2/hz+.001);
  assert.deepEqual([...seen].sort((a,b)=>a-b),[0,7,8,12,13]);
  tolerance(state.phase,(state.x/1.76)%1);
  timing.push([hz,stream,state.x]);
  const prior=state.face;
  animation(state,{...p,vx:-.012},31,1.016,10);
  assert.equal(state.face,prior);
  // A new life and a fresh match must never fly back across the arena.
  const spawn={...p,x:-4.41,z:.84,h:0,vx:0,lives:1};
  const reset=animation(state,spawn,32,1.033,10);
  assert.equal(reset.x,spawn.x);assert.equal(reset.run,0);assert.equal(reset.land,0);
  assert.equal(animation(state,{...p,x:-2},-90,1.05,10).x,-2);
 }
}
for(const stream of [15,30])for(const x of timing.filter(x=>x[1]===stream))tolerance(x[2],timing.find(y=>y[1]===stream)[2]);

const a={},p={...fighter(0),deck:-1};
{
 // Taking a hit interrupts an attack on this tick, even during hit stop.
 const attack={...p,gear:{form:2},aimX:0,aimZ:1,swing:2,pulse:21};
 const m=animation({},attack,11,.4,10);
 animation(m,{...attack,pulse:19},13,.466,10);
 assert(m.focusZ===1&&m.focusX===0&&m.carry.step>0&&m.twist<0);
 animation(m,{...attack,pulse:18,stun:4,hitAt:14,vz:.38},14,.5,10);
 assert(m.snapZ>0&&m.twist===0&&m.carry===null);
 const held={...attack,pulse:21,swing:5,freeze:2};
 animation(m,held,15,.533,10);
 assert.equal(animation(m,held,15,.551,10).feature.q,1);
 const reply={...p,guardHP:99,blocking:true};
 animation(m,reply,16,.566,10);
 animation(m,{...reply,guardHP:74},17,.60,10);
 assert(m.brace>.3&&m.carry===null);
 animation(m,p,18,.633,10);
 assert.equal(m.brace,0);
 animation(m,{...reply,counter:16},19,.666,10);
 assert.equal(m.parry,1);
 const dive={...p,evade:6,h:1.55,vy:-.38};
 assert.equal(liveFrame(animation(m,dive,20,.70,10)),16);
 assert.equal(liveFrame(animation(m,{...dive,vy:.38},21,.733,10)),15);
 // Reduced motion and a respawn clear all presentation offsets.
 animation(m,attack,22,.766,10,true);
 assert.equal(m.carry,null);
 for(const field of ['twist','slip','parry','brace','snapZ','dodgeY'])assert.equal(Math.abs(m[field]),0);
 animation(m,{...p,inv:30,lives:1},23,.800,10);
 assert.equal(m.guard,0);
}
{
 const land=(speed,t,overrides={},still=false)=>{
  const track=animation({},{...p,h:.35,vy:speed},5,.1,10);
  animation(track,p,6,.133,10);
  return animation(track,{...p,...overrides},7,.133+t,10,still);
 };
 assert(land(-.54,.02).compression>land(-.18,.02).compression);
 assert(land(-.45,.16).residual>.5);
 assert.equal(land(-.45,.21,{pulse:21,swing:1}).residual,0);
 assert.equal(land(-.45,.03,{stun:7}).compression,0);
 assert.equal(land(-.45,.03,{},true).compression,0);
 assert.equal(land(-.45,.4).compression,0);
 const turn=animation({},{...p,x:1,vx:-.19},7,1,10);
 assert(animation(turn,{...p,vx:.19},8,1.033,10).brake<0);
 assert.equal(animation(turn,{...p,vx:.19},9,1.047,10,true).brake,0);
}
const get=(frame,delta={},end=false,won=false,still=false)=>animation(a,{...p,...delta},frame,frame/30,10,still,end,won);
get(0);
assert.equal(liveFrame(get(1,{h:.32,vy:.306})),15);
get(2,{h:.63,vy:.2});
const middle=animation(a,{...p,h:.63,vy:.2},2,2.5/30,10);
assert(middle.h>.32&&middle.h<.63);
assert.equal(liveFrame(get(3,{h:.16,vy:-.26})),16);
assert.equal(liveFrame(get(4)),10);
assert.equal(liveFrame(get(10)),0);
assert.equal(liveFrame(get(11,{pulse:21})),2);
assert.equal(liveFrame(get(17,{pulse:15})),10);
assert.equal(liveFrame(get(18,{stun:7})),4);
{
 // Contact and the next rendered frame can share the same playback time.
 const hurt={...p,stun:8,hitAt:10,vx:.48,vy:.15,last:1};
 const track=animation({},p,9,.3,10);
 const pose=animation(track,hurt,10,.3,10,false,false,false,{ms:380});
 assert.equal(liveFrame(pose),4);
 assert(pose.snap>0&&pose.torque===0);
 const reduced=animation({},hurt,10,.3,10,true);
 assert.equal(reduced.snap,0);assert.equal(reduced.roll,0);
}
for(const [form,k] of kits.entries()){
 const waiting={...p,gear:{form},chain:1,follow:14,pulse:21-k.gap+1,swing:1,buffer:-2};
 const queued=animation({},waiting,9,.3,10);
 assert(queued.wind>.76&&queued.strike<.3);
 assert.equal(liveFrame(queued,0,form),1);
 const free=animation({},{...waiting,buffer:0},9,.3,10);
 assert.equal(free.wind,0);
}
get(19);get(20);get(21);
assert.equal(liveFrame(get(22,{dash:defense.cool,evade:defense.dodge})),14);
assert.equal(liveFrame(get(22,{blocking:true})),5);
assert.equal(liveFrame(get(23,{x:2.4},false,false,true)),0);
assert.equal(a.x,2.4);
get(24,{},true,true);
for(let f=25;f<=34;f++)get(f,{},true,true);
assert.equal(liveFrame(a),11);
assert.equal(liveFrame(get(35,{},true,false,true)),17);
assert.equal(exposure({down:1},0,true,false),4);
assert.equal(exposure({upper:true},0,false,true),15);
assert.equal(exposure({win:1},0,false,false),2);
assert.equal(exposure({run:1},0,false,true),0);

// The pet determines the contact silhouette on all six lineage clocks.
for(const [kind,tech] of techniques.entries())for(const [form,kit] of kits.entries()){
 const g=reef([fighter(kind,{form}),fighter(0)],'duel',false),track={};
 g.frame=0;g.players[0].inv=g.players[1].inv=0;
 const frames=[];
 for(let n=0;n<40;n++){
  advance(g,[{special:n===2},{}]);
  const p=g.players[0];
  const pose=animation(track,p,g.frame,g.frame/30,tech.windup);
  for(const key of ['yaw','step','run','x','z','h','wind','strike','recover'])assert(Number.isFinite(pose[key]));
  if(p.pulse===21){
   assert.equal(pose.strike,1);
   assert.equal(pose.feature.ult,true);assert.equal(pose.feature.q,1);
   assert.equal(liveFrame(pose,kind,form),[15,3,3,10,2,3,15,10,15,10][form],kit.name);
  }
  frames.push(liveFrame(pose,kind,form));
 }
 assert(frames.includes(1)&&frames.includes(10));
 assert.equal(frames.at(-1),0);
 const actor=g.players[0],strike={move:5};
 for(const [ms,q] of [[190,.5],[380,1],[900,1.25]]){
  const r=animation({},actor,1,1,tech.windup,false,false,false,{ms},strike);
  assert.equal(r.feature.q,q);
 }
 for(const [reduce,over,hit] of [[true,false,strike],[false,true,strike],[false,false,null]]){
  assert.equal(animation({},actor,1,1,tech.windup,reduce,over,false,{ms:380},hit).feature,null);
 }
 const special=animation({},{...actor,cast:kit.super.windup},1,1,tech.windup);
 assert.deepEqual(special.feature,{q:0,ult:false});
 assert.equal(animation(special,{...actor,cast:0,stun:4,pulse:0},2,1.04,tech.windup).feature,null);
}
console.log('Animation checks passed • 15/30 Hz samples on 30/60/120 Hz displays, 60 ultimate pairings, cancelled casts, KO replay, four strides, impacts, jumps, reduced motion and respawns.');
