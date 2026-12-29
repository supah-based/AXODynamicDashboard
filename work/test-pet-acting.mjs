import assert from 'node:assert/strict';
import {acting,expression,reception,routine,strides} from './axo-pet-acting.mjs';
import {animation,exposure,liveGesture} from './axo-pet-animation.mjs';
import {fighter,reef,modes} from './axo-pet-reef.mjs';
import {kits} from './axo-pet-combat.mjs';

const signatures=new Set(),wins=new Set(),gaits=new Set();
for(const form of kits.keys()){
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
for(const distinct of [signatures,wins,gaits])assert.equal(distinct.size,kits.length);
for(const mode of Object.keys(modes)){
 const g=reef(Array.from({length:mode==='duel'?2:4},(_,i)=>fighter(i,{form:i})),mode);
 g.frame=0;assert.equal(reception(g).energy,0);
 g.frame=42;
 g.impacts.push({at:43,x:4,kind:'out'},{at:42,x:-3,kind:'hit',move:4});
 const before=JSON.stringify(g);
 const r=reception(g);
 assert(r.energy>.7&&r.source===-3);assert.deepEqual(reception(g),r);
 assert.equal(JSON.stringify(g),before);
 g.frame++;assert.equal(reception(g).energy,1);assert.equal(reception(g).source,4);
 g.frame=104;assert.equal(reception(g).energy,0);
 g.over=true;
 assert.deepEqual(reception(g),{energy:1,source:0,age:1});
 g.over=false;
 if(g.vault){
  g.vault.scored=g.frame;g.vault.target=4;
  assert.equal(reception(g).source,g.sky.pads[3].x);assert.equal(reception(g).energy,1);
 }
 if(g.sky?.ball){
  g.sky.ball.goal=g.frame;g.sky.ball.side=-1;
  assert.equal(reception(g).energy,1);assert(reception(g).source<0);
 }
}
console.log('Eight unique entrances, strides and victories. Combat priority, replay, reduced motion and eleven audience timelines passed.');
