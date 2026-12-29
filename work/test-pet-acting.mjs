import assert from 'node:assert/strict';
import {acting,companion,expression,routine,strides} from './axo-pet-acting.mjs';
import {animation,exposure,liveGesture} from './axo-pet-animation.mjs';
import {fighter,reef} from './axo-pet-reef.mjs';
import {kits} from './axo-pet-combat.mjs';

const signatures=new Set(),wins=new Set(),gaits=new Set(),hellos=new Set();
for(const form of kits.keys()){
 for(const cue of ['hello','train','care','splash','light','rest','yum','snack']){
  const sequence=[];
  assert.equal(companion(form,cue,-.01),null);
  assert.equal(companion(form,cue,1),null);
  for(let n=0;n<40;n++){
   const r=companion(form,cue,n/40),state=expression({},r);
   for(const key of ['x','y','tilt','focus','sink','turn','open','ears','wag','smile'])assert(Number.isFinite(r[key]));
   assert(r.y>=0&&r.y<.34&&r.sink>=0&&r.sink<.25);
   if(cue==='snack')assert.equal(r.y,0);
   sequence.push([exposure(state,0,true,true),r.y,r.tilt]);
  }
  if(cue==='hello')hellos.add(JSON.stringify(sequence));
  if(cue==='yum')assert(sequence.some(([slot])=>slot===11));
  if(cue==='light')assert(sequence.some(([slot])=>slot===15));
  if(cue==='splash')assert(sequence.some(([slot])=>slot===6));
 }
 assert.equal(companion(form,'trick',.48),null);
 const actor=fighter(0,{form});
 const g=reef([actor,fighter(1)],'duel');
 const original=JSON.stringify(g);
 const samples=[],victory=[],track={};
 for(let frame=-90;frame<0;frame++){
  const m=animation(track,actor,frame,frame/30,8);
  const a=acting(form,m);
  const state=expression(liveGesture(m,0,form,m.clock,false),a);
  for(const key of ['x','y','tilt','ears','wag','turn','open','show'])assert(Number.isFinite(a[key]));
  assert(a.show>=0&&a.show<=1);
  samples.push([exposure(state,0,true,true),a.x,a.y]);
  const win=routine(form,(frame+90)/90,true);
  victory.push([win.pose,win.y]);
 }
 assert(samples.some(([,dx,dy])=>Math.abs(dx)+Math.abs(dy)>.035));
 assert.equal(acting(form,track).show,0);
 signatures.add(JSON.stringify(samples));wins.add(JSON.stringify(victory));
 assert.equal(JSON.stringify(g),original);
 const running={...actor,x:0,inv:0,vx:.15},run={};
 for(let i=0;i<34;i++){
  running.x=i*.15;
  animation(run,running,i,i/30,8);
 }
 assert(Math.abs(run.phase-((run.x/strides[form])%1))<1e-6);
 gaits.add(run.phase);
 for(const attrs of [{guard:1},{stagger:1},{feature:{}},{strike:.3},{wind:.4},{replay:true},{down:1},{reduced:true},{diving:true}]){
  const r=acting(form,{...run,...attrs});
  const pose=liveGesture(run,0,form,run.clock,false);
  const original=structuredClone(pose);
  assert.deepEqual(expression(pose,r),original);
  assert.equal(r.show,0);assert.equal(r.tilt,0);assert.equal(r.y,0);
 }
 const done=animation({},actor,500,18,8,false,true,true);
 assert(acting(form,{...done,clock:18.66}).show>0);
 assert.equal(acting(form,{...done,reduced:true}).show,0);
 const loss=animation({},actor,500,18,8,false,true,false);
 assert.equal(acting(form,{...loss,clock:18.66}).show,0);
}
for(const distinct of [signatures,wins,gaits,hellos])assert.equal(distinct.size,kits.length);
console.log('Eight greetings, care reactions, entrances, strides and victories. Combat priority, replay and reduced motion passed.');
