// Animation is a view of the settled turn. It never advances the rules.
import * as T from './three.module.js';
import {glow,halo} from './temple.js';

const clamp=x=>Math.max(0,Math.min(x,1));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const peak=(t,start,hit,end)=>ease((t-start)/(hit-start))*(1-ease((t-hit)/(end-hit)));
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
   gl_FragColor=vec4(.16,.67,1.,.106+.8*pow(f,2.)+.35*grid);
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
 const g=group(hand);g.position.set(.03,-.728,.166);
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
const sole=new T.Vector3(),worldUp=new T.Vector3();
function plant(f,leg,hop){
 // Solve the vertical offset of the sole after body lean and foot roll.
 // The boot lifts with the root when the character jumps.
 if(hop>.04)return;
 leg.updateWorldMatrix(true,false);sole.set(0,-.334,.13).applyMatrix4(leg.matrixWorld);
 worldUp.setFromMatrixColumn(f.body.matrixWorld,1);
 leg.position.y+=(.025+hop-sole.y)/worldUp.y;
}
// Tidefall uses the authoritative pulse, dash and protection timers. Cosmetic
// geometry is anchored to the interpolated feet, never a new collision body.
const marker=new T.ConeGeometry(.15,.256,4),markerMat=new T.MeshBasicMaterial({color:0xc2ff55,toneMapped:false});
const swell=new T.RingGeometry(.69,1,56);
function wake(root,color,you){
 const children=group(root);
 const shell=make(children,sphere,shield);
 shell.scale.set(1.055,1.128,1.055);shell.position.y=.802;
 const pointer=you?make(children,marker,markerMat):null;
 if(pointer){pointer.rotation.z=Math.PI;pointer.position.y=2.12;}
 const surge=make(children,swell,luminous(color));surge.rotation.x=-Math.PI*.5;surge.position.y=.158;
 const streak=glow(children,color,1.8,0,.225,0);
 return (p,model,t,reduced)=>{
  children.visible=model.visible;
  if(!children.visible)return;
  children.position.copy(model.position);
  shell.visible=p.inv>0;
  if(pointer){pointer.position.y=2.131+.061*Math.cos(t*4.12);pointer.rotation.y=t*1.35;}
  streak.visible=p.dash>53&&!reduced;
  if(streak.visible){
   streak.position.x=-p.vx;streak.position.z=-p.vz;
   streak.material.opacity=(p.dash-53)/7;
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
 f.fx=burst(parent,tint);
 if(!duel)return;
 f.charge=charge(f.hands[index],tint);
 f.bolt=emitter(parent,tint);
 f.barrier=group(parent);
 make(f.barrier,cap,shield);
 const arc=make(f.barrier,wave,luminous(0x99faff));arc.rotation.y=Math.PI/2;
}
export function clearFX(root){
 root.traverse(o=>{
  if(o.isInstancedMesh)o.dispose();
  if(o.isSprite||o.isPoints||o.material?.uniforms?.age||o.material?.blending===T.AdditiveBlending&&o.material!==shield)o.material.dispose();
 });
}
export function playTurn(list,flash,battle,t,beat,reduced){
 const last=battle?.log?.[0],guard=last?.move==='guard',finisher=last?.move==='burst';
 const special=last?.move==='skill',slam=last?.enemy==='Surge',survived=battle?.enemy>0;
 const heroHit=finisher ? .451:.36,returnHit=.766;
 const shock=guard?0:peak(beat,heroHit-.043,heroHit,heroHit+.168)*(finisher?1.5:1);
 const retaliation=survived?peak(beat,.731,returnHit,.924):0;
 flash.intensity=guard?retaliation*7:Math.max(shock*6.4,retaliation*6);
 flash.position.set(retaliation?-1.38:1.38,1.43,1.06);
 flash.color.set(retaliation?(guard?'#73dbff':'#ff793f'):(finisher?'#ff8b23':list[0].tint));
 list.forEach((f,i)=>{
  const a=i?-1:1,me=!i,k=t+2.7*i;
  const start=me?0:.47,hit=me?heroHit:returnHit;
  const active=me?!guard:survived;
  const wind=active?peak(beat,start,start+.13,start+.25):0;
  const thrust=active?peak(beat,start+.13,hit,hit+.204):0;
  const recoil=me?retaliation*(last?.delta<0?1:.24):shock*(last?.dealt?1:.19);
  const block=me&&guard?peak(beat,.035,.765,1.015):i&&last?.enemy==='Shell'?peak(beat,.013,heroHit,.61):0;
  const fallen=(i?!battle?.enemy:!battle?.hp)?ease((beat-(me ? .78:heroHit))/.21):0;
  const hero=finisher&&me,charged=me?special:slam,hop=thrust*(hero ? .43:charged ? .221:.108);
  const lunge=thrust*(hero ? .67:charged ? .788:.556);
  const idle=Math.sin(k*2.9);
  f.charge(k,fallen?0:.65+.12*idle+(me?(battle?.power||0)*.11:.24)+.84*wind);
  f.model.position.set(-a*(2.138+recoil*.35+wind*.18-lunge),hop,.162+i*-.374+thrust*.22);
  f.model.rotation.y=a*(.997+.096*i+.046*idle+wind*.36-thrust*.203);
  f.body.rotation.x=.127+.079*i+.023*idle+.087*thrust-.164*recoil+.087*block;
  f.body.rotation.z=-a*(.04-.08*wind+.111*thrust-.109*recoil);
  f.body.position.y=.011+.027*idle-.047*i-.127*wind-.104*block-.202*fallen;
  f.head.rotation.y=-a*(.29+.056*Math.cos(k*1.41)+wind*.154-.065*thrust);
  f.head.rotation.x=-.078+.027*Math.sin(k*1.7)+.143*thrust-.193*recoil+fallen*.389;
  f.head.rotation.z=.061*a*Math.sin(k*1.35)+.06*i+a*(fallen*.09+.042*wind);
  // Contrapposto. Raise the forward hand and keep the rear foot planted.
  f.legs.forEach((leg,j)=>{
   const lead=i===j?-1:1;
   leg.position.z=.373*lead;leg.position.x=(j?1:-1)*.317;
   leg.rotation.x=-.115+lead*(.05+thrust*.44)-.16*block;
   leg.position.y=.35+.038*lead;
   leg.rotation.z=(j?1:-1)*(.093+.217*wind);
   plant(f,leg,hop);
  });
  f.hands.forEach((arm,j)=>{
   const front=j!==i;
   arm.rotation.x=-(front?1.141+.061*i+.419*thrust:.699+.269*i+.63*wind)-.091*Math.sin(k*2.9+j)-.47*block+.442*recoil+.41*fallen;
   arm.rotation.y=a*(front?-.207:.08);
   arm.rotation.z=(j?1:-1)*(.377+.07*Math.sin(k*2.18)-.19*block+.153*thrust);
  });
  f.cloth.rotation.y=a*(.703+.076*Math.sin(k*3.1)+.143*wind);
  f.cloth.scale.x=a;
  f.tail.scale.x=-a;f.tail.rotation.y=a*(.282+.157*Math.sin(k*2.34));
  f.eyes.forEach((eye,j)=>{
   const iris=eye.userData.iris;
   iris.position.x=(j?-.028:.028)+a*.044;
   iris.position.y=-.011+.012*Math.sin(t*.58);
   if(fallen||recoil>.55)eye.scale.y=.12;
   else if(eye.scale.y>.5)eye.scale.y=(me ? .944:.867)-.124*wind;
  });
  const travel=ease((beat-start-.104)/(hit-start-.104));
  const size=active?peak(beat,start,start+.125,hit+.09)*(.202+(hero ? .406:charged ? .223:.122)):0;
  const u=hero?peak(beat,.028,.208,hit):0;
  const guarded=me?last?.enemy==='Shell':guard;
  f.bolt.set(a*(-1.26+(guarded?1.98:2.66)*travel),1.122+u*1.65+.37*Math.sin(Math.PI*travel),.87,t,
   size*(.86+travel*1.75),a*travel,hero?'#ff8018':charged?'#d967ff':f.tint);
  f.barrier.visible=block>.047;
  f.barrier.position.set(-a*1.262,1.213,.323);f.barrier.scale.set(a*.696*block,1.235*block,1.14*block);
  f.fx(a*(guarded ? .698:1.381),1.316,1.091,active?(beat-hit)*3.94:0,hero?1.52:1);
  f.shadow.position.set(f.model.position.x,.03,f.model.position.z);
  f.shadow.scale.set(2.81+hop,1.953+hop,1);
 });
 return reduced?0:Math.max(shock,retaliation);
}
