import {timeline,poseDuel,ease,peak,rise} from './choreography.js';
import {kits} from './axo-pet-combat.mjs';
import {ultimate} from './ultimate.js';
import {signature} from './impacts.js';
import {element} from './elements.js';
// Animation is a view of the settled turn. It never advances the rules.
import * as T from './three.module.js';
import {glow,halo} from './temple.js';

const sphere=new T.SphereGeometry(1,24,16);
const wave=new T.TorusGeometry(1,.017,6,56);
const glint=new T.OctahedronGeometry(1);
const cap=new T.SphereGeometry(1,34,26,Math.PI*.5,Math.PI);
const shard=new T.OctahedronGeometry(.025);
const white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
const luminous=color=>new T.MeshBasicMaterial({color,toneMapped:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide});
const make=(parent,geo,m)=>{const a=new T.Mesh(geo,m);parent.add(a);return a;};
const shield=new T.ShaderMaterial({
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
 vertexShader:`
  varying vec3 N,P,H;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   P=p.xyz;N=normalMatrix*normal;H=position;
   gl_Position=projectionMatrix*p;
  }
 `,
 fragmentShader:`
  varying vec3 N,P,H;
  void main(){
   float f=1.-abs(dot(normalize(N),normalize(P)));
   vec2 s=vec2(1.,1.732),p=H.yz*4.2;
   vec2 a=mod(p,s)-.5*s,b=mod(p-.5*s,s)-.5*s;
   vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
   float grid=smoothstep(.436,.49,max(dot(h,s*.5),h.x));
   gl_FragColor=vec4(.16,.67,1.,.035+.59*pow(f,2.4)+.13*grid);
  }
 `
});
// A rotating shell of charged plasma. Local coordinates keep the filaments
// continuous across the sphere seam and across the mirrored floor pass.
function plasma(){
 return new T.ShaderMaterial({
  uniforms:{tint:{value:new T.Color()},age:{value:0}},
  vertexShader:`
   varying vec3 v,N;
   void main(){
    v=position;N=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform vec3 tint;
   uniform float age;
   varying vec3 v,N;
   void main(){
    float ridge=sin(7.*v.y+3.*sin(v.x*5.+age)+2.*v.z+age*2.);
    float spark=pow(abs(ridge),8.);
    float glow=pow(max(0.,normalize(N).z),7.);
    vec3 shell=mix(tint*.55,tint*1.6,spark);
    gl_FragColor=vec4(shell+glow*.92+spark*.19,1.);
    #include <colorspace_fragment>
   }`
 });
}
function emitter(root,color){
 const g=group(root),hot=luminous(color);
 const energy=plasma(),ball=make(g,sphere,energy);ball.scale.setScalar(.64);
 const aura=glow(g,color,5,0,0,.17,.58);
 const flare=glow(g,color,2,0,0,.42);
 flare.scale.set(5,.25,1);flare.material.opacity=.67;
 for(let i=0;i<3;i++){
  const arc=make(g,wave,hot);arc.rotation.set(i*.89,i*.61,i);
 }
 const trail=group(root);
 for(let i=0;i<7;i++){
  const r=make(trail,glint,i?hot:white),k=i/7*6.28;
  r.position.set(-1.297-.117*i,i ? .51*Math.sin(k):0,i ? .46*Math.cos(k):0);
  r.scale.set(1.42+.069*i,i ? .032:.09,.057);
 }
 return {g,trail,set(x,y,z,t,scale,dx,tint){
  g.visible=trail.visible=scale>.002;
  if(!g.visible)return;
  g.position.set(x,y,z);trail.position.copy(g.position);
  hot.color.set(tint);aura.material.color.set(tint);
  energy.uniforms.age.value=t;energy.uniforms.tint.value.set(tint);
  g.scale.setScalar(scale);trail.scale.set(scale*dx,scale,scale);
  g.rotation.set(t*9.1,t*13,t*5);trail.rotation.x=t*10;
 }};
}
function burst(parent,color){
 const root=group(parent),m=luminous(color);
 const sparks=new T.InstancedMesh(shard,m,40);
 sparks.frustumCulled=false;root.add(sparks);
 const flash=glow(root,color,3.8,0,0,0);
 const streak=glow(root,'#fff8df',1,0,0,.9);streak.scale.set(4,.34,1);
 const ripple=make(root,wave,m),dummy=new T.Object3D();
 const dust=new T.BufferGeometry(),dots=[];
 for(let i=0;i<36;i++)dots.push(Math.sin(i*9.7)*.99,Math.cos(i*33.3),Math.sin(i*.414)*.6);
 dust.setAttribute('position',new T.Float32BufferAttribute(dots,3));dust.userData.temporary=true;
 const points=new T.Points(dust,new T.PointsMaterial({color,map:halo,size:.15,depthWrite:false,blending:T.AdditiveBlending,transparent:true}));root.add(points);
 return (x,y,z,t,power=1)=>{
  root.visible=t>0&&t<1;if(!root.visible)return;
  root.position.set(x,y,z);root.scale.setScalar(power);
  const r=1-(1-t)**3;
  flash.material.opacity=(1-t)**4;streak.material.opacity=(1-t)**3;
  ripple.scale.setScalar(r*.96);ripple.rotation.set(-.42,t*1.1,t*.87);
  points.scale.setScalar(r*1.54);points.material.opacity=m.opacity=1-t;
  for(let i=0;i<sparks.count;i++){
   const h=i*8.371,v=r*(.48+.38*(1+Math.cos(i*613)));
   dummy.position.set(v*Math.cos(h),v*Math.sin(h)+t*(.65-t),Math.sin(i*17)*.43);
   dummy.rotation.set(0,i,h-.38*t);dummy.scale.set((1-t)*6+.19,.41,.72);
   dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix);
  }
  sparks.instanceMatrix.needsUpdate=true;
 };
}
// Draw charged filaments around the wrist in its local frame. Both the
// attack and the idle light remain attached through windup and recoil.
function charge(hand,tint){
 const g=group(hand);g.position.set(0,-.157,.022);
 const dust=new T.BufferGeometry(),dots=[];
 for(let i=0;i<34;i++){
  const t=i*.519;
  dots.push(Math.sin(t)*.294,-.093+.203*Math.sin(i*9.41),Math.cos(t)*.294);
 }
 dust.setAttribute('position',new T.Float32BufferAttribute(dots,3));dust.userData.temporary=true;
 const points=new T.Points(dust,new T.PointsMaterial({color:tint,map:halo,size:.065,depthWrite:false,blending:T.AdditiveBlending,transparent:true}));g.add(points);
 const aura=glow(g,tint,1.48,0,-.116,.061,.55),arc=luminous(tint);
 const curls=[0,1].map(n=>{
  const curve=new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{
   const u=i*.414+n*2.85,r=.275+Math.sin(4.53*i)*.044;
   return new T.Vector3(r*Math.cos(u),-.11+.016*i+.03*Math.sin(i*1.77),r*Math.sin(u));
  }));
  const geo=new T.TubeGeometry(curve,24,.009,4);geo.userData.temporary=true;
  return make(g,geo,arc);
 });
 return (time,intensity)=>{
  g.visible=intensity>0;
  if(!g.visible)return;
  g.rotation.y=time*2.1;g.rotation.z=Math.sin(time*1.7)*.32;
  g.scale.setScalar(.91+.12*intensity);
  points.rotation.x=time*1.8;
  curls[1].rotation.x=Math.sin(time)*.76;
  arc.opacity=.45*intensity;aura.material.opacity=.52*intensity;
 };
}
// Tidefall uses the authoritative pulse, dash and protection timers. Cosmetic
// geometry is anchored to the interpolated feet, never a new collision body.
const marker=new T.ConeGeometry(.15,.256,4),markerMat=new T.MeshBasicMaterial({color:0xc2ff55,toneMapped:false});
const swell=new T.RingGeometry(.69,1,56);
function wake(root,color,you){
 const children=group(root);
 const shell=make(children,sphere,shield);
 shell.scale.set(1.055,1.128,1.055);shell.position.y=.802;
 const ward=make(children,wave,luminous(0x56e5ff));
 const trace=make(children,wave,luminous(0xbaefff));
 const pointer=you?make(children,marker,markerMat):null;
 if(pointer){pointer.rotation.z=Math.PI;pointer.position.y=2.12;}
 const surge=make(children,swell,luminous(color));surge.rotation.x=-Math.PI*.5;surge.position.y=.158;
 const streak=glow(children,color,1.8,0,.225,0);
 // A small fan of sparks stays at the landing point, even when the
 // fighter immediately dashes away. Reuse its buffers between jumps.
 const grit=luminous(color),dust=new T.InstancedMesh(shard,grit,10);
 const dummy=new T.Object3D();
 dust.frustumCulled=false;root.add(dust);
 let landed;
 return (p,model,t,reduced,pose,cut)=>{
  dust.visible=model.visible&&!reduced&&pose.landAge<.235;
  if(dust.visible){
   if(landed!==pose.landed){
    landed=pose.landed;dust.position.set(model.position.x,p.h+.025,model.position.z);
   }
   const q=pose.landAge/.235;
   for(let j=0;j<dust.count;j++){
    const a=2.4*j,r=.51+.64*(2*q-q*q);
    dummy.position.set(r*Math.cos(a),q*(1-q)*(.55+.55*(j%3)),r*Math.sin(a));
    dummy.rotation.set(0,-a,.1+.8*q);
    dummy.scale.set(4.5-3*q,1.37,.96);
    dummy.updateMatrix();dust.setMatrixAt(j,dummy.matrix);
   }
   dust.instanceMatrix.needsUpdate=true;grit.opacity=.86*(1-q);
  }
  children.visible=model.visible&&!cut&&pose.ended==null;
  if(!children.visible)return;
  children.position.set(model.position.x,pose.h,model.position.z);
  shell.visible=p.inv>0&&!p.stun&&!p.evade||p.buff==='cover'||!!p.guard||!!p.blocking;
  ward.visible=!!(p.blocking||p.counter);
  if(ward.visible){
   ward.position.y=.84;ward.rotation.x=-.69;
   ward.scale.setScalar(p.counter?1.18:1.04);
   ward.material.color.setHex(p.counter?0xffbe26:p.guardHP<30?0xff5331:0x55edff);
   ward.material.opacity=p.perfect||p.counter?.96:.61;
  }
  trace.visible=!reduced&&(p.evade>0||p.swing>=7&&p.pulse>13);
  if(trace.visible){
   const age=p.evade?1-p.evade/7:(21-p.pulse)/8;
   trace.position.set(-p.vx,.88-p.vy,-p.vz);
   trace.rotation.set(p.evade?1.14:.51,.22+age*1.83,-.25+age);
   trace.scale.set(1+age*.84,.78+age*.43,1);
   trace.material.color.setHex(p.evade?0x84f9ff:p.swing===10?0xffc054:0xefecff);
   trace.material.opacity=1-age*.79;
  }
  if(pointer){pointer.position.y=2.131+.061*Math.cos(t*4.12);pointer.rotation.y=t*1.35;}
  streak.visible=(p.evade>0||p.buff==='gas')&&!reduced;
  if(streak.visible){
   streak.position.x=-p.vx;streak.position.z=-p.vz;
   streak.material.opacity=p.evade>0?p.evade/7:.56;
  }
  surge.visible=p.pulse>13&&!reduced;
  if(surge.visible){
   const u=(21-p.pulse)/8;
   surge.scale.setScalar(.54+2.146*u);surge.material.opacity=.4*(1-u);
  }
 };
}
export function attachFX(parent,f,tint,duel,index,local){
 if(local!==undefined)f.wake=wake(parent,tint,local);
 if(duel||local!==undefined){
  f.element=element(parent,f.kind,!duel);
  f.signature=signature(parent,f.form);
  f.perform=ultimate(parent,f.form,!duel);
 }
 f.fx=burst(parent,tint);
 if(!duel)return;
 f.charge=charge(f.decal?f.anchor:f.paws[index],tint);
 f.bolt=emitter(parent,tint);
 f.barrier=group(parent);
 make(f.barrier,cap,shield);
 const arc=make(f.barrier,wave,luminous(0x99faff));arc.rotation.y=Math.PI/2;
}
export function clearFX(root){
 root.traverse(o=>{
  if(o.userData.hitLabel)o.material.map.dispose();
  if(o.isInstancedMesh)o.dispose();
  if(o.geometry?.userData.temporary)o.geometry.dispose();
  if(o.material?.userData.element||o.isSprite||o.isPoints||o.material?.uniforms?.age||o.material?.blending===T.AdditiveBlending&&o.material!==shield)o.material.dispose();
 });
}
export function playTurn(list,flash,battle,t,beat,reduced){
 const last=battle?.log?.[0];
 const marks=list.map((_,i)=>timeline(last,battle,beat,i));
 let hit=0;
 flash.intensity=0;
 list.forEach((f,i)=>{
  const m=marks[i],{a,active,after,blocked,q,heavy,special,strike,wind,fallen,block}=m;
  const hop=poseDuel(f,m,t,reduced);
  f.charge(t+i*2,fallen?0:.43+.13*Math.cos(t*2.7)+(i ? .12:(battle?.power||0)*.087)+1.08*wind);
  const show=m.showpiece&&!reduced;
  // Let the elemental style frame the pet instead of masking the prop.
  f.element(show?{...m,special:false,heavy:false,q:q*.68,after:after+.042}:m,-a*2.096,0,t);
  f.perform(show?q:2,heavy,-a*2.088,.04,0,a,0,blocked?2.91:3.58,false,!!last?.dealt);
  const finisher=!i&&(last?.stage===3||last?.move==='pet');
  f.signature(-a*1.52,.092,.68,a,0,3.04,!reduced&&finisher&&!(f.form===4&&show)?(after+.068)/.291:2);
  const flashFrame=active?peak(after,-.017,0,.115):0;
  if(flashFrame>hit){
   hit=flashFrame;
   flash.intensity=flashFrame*(heavy?7:4);
   flash.position.set(a*(blocked ? .861:1.55),1.39,1.1);
   flash.color.set(blocked?'#7bddff':show?kits[f.form].color:f.tint);
  }
  const travel=ease((q-.47)/.53);
  const size=active&&!special&&!show?rise(q,.31,.63)*(1-rise(after,.005,.066))*.249:0;
  f.bolt.set(a*(-1.16+(blocked?2.07:2.79)*travel),1.14+.38*Math.sin(Math.PI*travel),.87,t,
   size*(.78+travel),a*travel,f.tint);
  f.barrier.visible=block>.047;
  f.barrier.position.set(-a*1.243,1.27,.34);
  f.barrier.scale.set(a*.696*block,1.284*block,1.14*block);
  f.fx(a*(blocked ? .75:1.514),1.31,1.091,active?after*4.9:0,heavy?1.39:finisher?1.27:special?1.12:.9);
  f.shadow.position.set(f.model.position.x,.034,f.model.position.z);
  f.shadow.scale.set(2.46+hop,1.59+hop,1);
 });
 return {hit,marks};
}
