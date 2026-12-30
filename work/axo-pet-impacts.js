// Local particles, strike paths and camera response. A packet can repeat or
// skip a simulation frame. Emit each settled contact once and let it decay on
// wall time, even when the final state is held for a rematch.
import * as T from './three.module.js';
import {contactMs,outMs} from './axo-pet-finish.mjs';
import {formOf,formMove,kits} from './axo-pet-combat.mjs';
import {pets} from './battle.js';
import {energyBeam} from './beams.js';
const tau=2*Math.PI;
const diamond=new T.OctahedronGeometry(1),globe=new T.SphereGeometry(1,10,8);
const box=new T.BoxGeometry(1,1,1),coin=new T.CylinderGeometry(1,1,.29,14);
const slash=new T.RingGeometry(.93,1,36,1,.14,2.44);
const loop=new T.TorusGeometry(1,.023,5,50);
const star=(()=>{
 const s=new T.Shape();
 for(let i=0;i<24;i++){
  const a=i/24*tau,r=i%2?.28:i%6?.72:1.28;
  if(!i)s.moveTo(r,0);else s.lineTo(r*Math.cos(a),r*Math.sin(a));
 }
 return new T.ShapeGeometry(s);
})();
// A cut diamond is reserved for a timed finisher. The opposing chevrons
// signal a parry even when the attacker and defender have the same tint.
function insignia(side){
 const facets=[];
 const points=side?[[.92,1.08],[.26,0],[.92,-1.08],[.57,-1.08],[.05,0],[.57,1.08]]:
  [[.06,1.08],[.78,0],[.06,-1.08],[.06,-.8],[.49,0],[.06,.8]];
 for(const sign of [-1,1]){
  const shape=new T.Shape();
  points.forEach(([x,y],j)=>j?shape.lineTo(sign*x,y):shape.moveTo(sign*x,y));
  facets.push(shape);
 }
 return new T.ShapeGeometry(facets);
}
const gem=insignia(false),deflect=insignia(true);
function paint(color){
 const m=new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false,side:T.DoubleSide});
 m.userData.element=true;
 return m;
}
function mesh(g,geometry,mat){
 const o=new T.Mesh(geometry,mat);g.add(o);return o;
}
// A tapered brush stroke for the swing and a separate slipstream for
// the launch. All strips share one geometry per contact slot. Compute the
// curve in view space from two world anchors so a side view, platform
// jump and overhead strike don't need different hand-tuned orientations.
const clamp=x=>Math.min(1,Math.max(0,x));
// One thin, upright edge keeps the range visible from a platform camera.
// The inner ticks count down to release. The edge never grows beyond the
// actual move radius and cover can still stop the blow.
const reachBand=(()=>{
 const g=new T.BufferGeometry(),verts=[],uv=[],faces=[];
 for(let i=0;i<=96;i++){
  const a=i/96*tau,x=Math.sin(a),z=-Math.cos(a);
  const u=1-Math.abs(1-i/48);
  verts.push(x*.79,0,z*.79,x,0,z,x,.039,z);
  uv.push(u,0,u,1,u,1.26);
  if(i)for(let k=i*3-3;k<=i*3-2;k++)faces.push(k,k+1,k+3,k+3,k+1,k+4);
 }
 g.setIndex(faces);g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return g;
})();
export function reachIndicator(parent){
 const ink=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
  uniforms:{tint:{value:new T.Color()},charge:{value:0},special:{value:0}},
  vertexShader:`
   varying vec2 mark;
   void main(){
    mark=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 mark;
   uniform vec3 tint;
   uniform float charge,special;
   void main(){
    float fill=1.-smoothstep(charge,charge+.016,mark.x);
    float point=1.-smoothstep(.0,.071,abs(mark.x-charge));
    float trim=smoothstep(.70,.75,mark.y);
    float bezel=smoothstep(.20,.25,mark.y)*(1.-smoothstep(.52,.64,mark.y));
    float edge=abs(fract(mark.x*mix(10.,16.,special))-.5);
    float bar=bezel*(1.-smoothstep(.33,.40,edge));
    float opacity=max(trim*(.43+.4*fill),bar*(.25+.68*fill));
    vec3 col=mix(tint,tint+.73*vec3(1.),max(point,fill*.34*bar));
    gl_FragColor=vec4(col,opacity);
    #include <colorspace_fragment>
   }`
 });
 ink.userData.element=true;ink.forceSinglePass=true;
 const band=mesh(parent,reachBand,ink);
 band.visible=false;
 return (pose,range,foe,ultimate,still)=>{
  band.visible=!!pose;
  if(!pose)return;
  band.position.set(pose.x,pose.h+.11,pose.z);
  band.scale.setScalar(range);
  ink.uniforms.tint.value.setHex(foe?0xff653b:0x64ffbb);
  ink.uniforms.special.value=ultimate?1:0;
  ink.uniforms.charge.value=still?1.12:clamp(pose.feature?.q||0);
 };
}
function brush(parent){
 const n=21,passes=4,count=passes*(n+1)*2;
 const geo=new T.BufferGeometry(),indices=[];
 const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
 const rgb=new T.BufferAttribute(new Float32Array(count*3),3);
 for(let i=0;i<count;i+=2){
  if(i/2%(n+1)!==n)indices.push(i,i+1,i+2,i+1,i+3,i+2);
 }
 geo.setIndex(indices);geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
 geo.userData.temporary=true;
 const mat=paint('#ffffff');mat.vertexColors=true;
 const ink=mesh(parent,geo,mat),color=new T.Color(),origin=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion();
 ink.frustumCulled=false;ink.renderOrder=5;
 // Recent points on the launched pet's actual path. Reproject them from
 // world space as the finishing camera orbits. Never span a respawn.
 const knots=Array.from({length:12},()=>new T.Vector3());
 const middle=new T.Vector3(),point=new T.Vector3(),mid=new T.Vector3();
 let swipe=0,weight=0,distance=0,seat=0,at=0,used=0,stock=null,broken=false;
 function load(e,tint,pose,heavy){
  seat=e.j;at=e.at;used=1;stock=null;broken=false;
  knots[0].copy(parent.position);
  origin.set(e.ax-parent.position.x,e.ay+(pose==='slam'?.56:.84)-parent.position.y,e.az-parent.position.z);
  distance=origin.length();
  swipe=pose==='rise'?-1:pose==='slam'?1:pose==='kick'?-.77:e.move===6||e.move===2?.55:pose==='dash'?-.18:-.31;
  weight=heavy?.17:.095;
  color.set(tint);
  for(let i=0;i<count;i++){
   const j=Math.floor(i/((n+1)*2)),w=j===1?.99:(i%2?.28:.025);
   rgb.setXYZ(i,color.r+(1-color.r)*w,color.g+(1-color.g)*w,color.b+(1-color.b)*w);
  }
  rgb.needsUpdate=true;
 }
 function follow(player){
  if(broken)return;
  if(stock===null)stock=player?.lives;
  if(!player?.lives||stock!==player.lives||player.hitAt>at){broken=true;return;}
  point.set(player.x,player.h+.84,player.z);
  if(point.distanceToSquared(knots[used-1])<.018)return;
  if(used===knots.length){
   for(let i=1;i<used;i++)knots[i-1].copy(knots[i]);
   used--;
  }
  knots[used++].copy(point);
 }
 function draw(camera,u,players,wake,miss=false){
  ink.visible=false;
  if(!miss)follow(players[seat]);
  if(u>=1||distance<.58)return;
  q.copy(camera.quaternion).invert();
  v.copy(origin).applyQuaternion(q);
  if(wake){
   if(broken||used<2)return;
   const end=knots[used-1];
   point.copy(knots[0]).sub(parent.position).applyQuaternion(q);
   v.copy(end).sub(knots[0]).applyQuaternion(q);
   if(v.lengthSq()<1.47)return;
   // Fit the middle of the visible path to a quadratic. Clamp the bend
   // so an abrupt reversal cannot turn a short trail into a giant loop.
   middle.copy(knots[(used-1)>>1]).lerp(knots[used>>1],.5);
   mid.copy(middle).sub(knots[0]).applyQuaternion(q).addScaledVector(v,-.5);
   mid.clampLength(0,Math.min(.87,.29*v.length()));
  }
  // Fade from the point of origin, with a bright leading edge and
  // two narrow satellite slashes outside the main stroke.
  const length=Math.hypot(v.x,v.y);
  if(length<.44)return;
  const dir=Math.sign(v.x)||1;
  const y=swipe*Math.min(3.9,length*1.41),x=-dir*Math.abs(swipe)*.79;
  const head=wake?Math.max(.15,1-.48/length):1.012+.186*(1-(1-u)**3);
  const tail=wake?Math.max(.02,head-4.1/length):.31+.832*u*u;
  ink.visible=true;
  mat.opacity=wake?.58*(1-u):miss?.34*(1-u):.46*(1-u*u);
  let index=0;
  for(let layer=0;layer<passes;layer++){
   const bend=layer===2?1.32:layer===3?.67:1;
   const width=layer===0?weight:layer===1?weight*.37:weight*.116;
   for(let i=0;i<=n;i++){
    const t=i/n,f=tail+(head-tail)*t;
    const curve=f*(1-f)*bend;
    const px=wake?point.x+v.x*f+4*mid.x*curve:v.x*(1-f)+x*curve;
    const py=wake?point.y+v.y*f+4*mid.y*curve:v.y*(1-f)+y*curve;
    const tx=wake?v.x+4*mid.x*(1-2*f)*bend:-v.x+x*(1-2*f)*bend;
    const ty=wake?v.y+4*mid.y*(1-2*f)*bend:-v.y+y*(1-2*f)*bend;
    const inv=1/(Math.sqrt(tx*tx+ty*ty)||1);
    const spread=wake?(layer===2?.42:layer===3?-.38:0)*Math.sin(t*2.35):0;
    const size=width*Math.sin(t*Math.PI)*(.38+1.07*t)*(1-u*.66);
    const z=wake?point.z+v.z*f+4*mid.z*curve-.12:v.z*(1-f)+.34+.3*Math.sin(t*2)+layer*.012;
    pos.setXYZ(index++,px-ty*inv*(spread+size),py+tx*inv*(spread+size),z);
    pos.setXYZ(index++,px-ty*inv*(spread-size),py+tx*inv*(spread-size),z);
   }
  }
  pos.needsUpdate=true;
 }
 return {load,draw,ink};
}
// A view-facing shock front lives in the same slot and time domain as the
// damage marker. One bounded draw mixes the luminous core, a broken shell
// and its dark keyline. No post-process or fullscreen flash on contact.
const frontPlane=new T.PlaneGeometry(3.88,3.88);
function shockFront(parent){
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{tint:{value:new T.Color()},age:{value:0},force:{value:0},mode:{value:0}},
  vertexShader:`
   varying vec2 coord;
   void main(){
    coord=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 coord;
   uniform vec3 tint;
   uniform float age,force,mode;
   void main(){
    // The local X axis is the actual impact direction projected on screen.
    float travel=1.-pow(1.-age,3.5);
    float fade=1.-smoothstep(.14,.83,age);
    float guard=step(1.5,mode)*(1.-step(2.5,mode));
    float crack=step(2.5,mode);
    float skill=step(.5,mode)*(1.-step(1.5,mode));
    vec2 p=coord*vec2(mix(1.,1.45,guard),1.08)-vec2(.17*travel,0.);
    float d=length(p);
    float aa=clamp(fwidth(d),.008,.075);
    if(d>1.72)discard;
    float phase=atan(p.y,p.x+.0001);
    float forward=cos(phase);
    float teeth=cos(phase*7.+travel*2.);
    float breakage=cos(phase*11.-travel);
    float facet=abs(sin(phase*3.));
    float radial=d*(1.+guard*.11*facet);
    float edge=.19+travel*(.86+.25*force);
    float gap=radial-edge;
    // Reflected hits stay sharp and faceted. Broken guard splinters the rim.
    gap+=crack*.27*fract((phase+3.1416)*1.75);
    float band=mix(.017,.033,force)*(1.-.79*age);
    float arc=clamp(.08+.27*forward+.56*teeth+.45*breakage+.20*skill+.48*guard,0.,1.);
    arc*=1.-crack*smoothstep(-.86,-.24,breakage);
    float wave=1.-smoothstep(band,band+aa,abs(gap));
    float key=1.-smoothstep(band+.023,band+.023+aa,abs(gap));
    float rim=arc*wave;
    float sparks=smoothstep(.4,.99,teeth)*smoothstep(-.7,.32,forward);
    float breaker=abs(gap+.12+.11*sparks);
    float echo=(1.-smoothstep(.012,.012+aa,breaker))*sparks;
    // Branching filaments break away from the heavy strike as it expands.
    float fork=fract(phase*3.1831+travel);
    float bolt=gap+.055+(.13*abs(fork*2.-1.)-.07*teeth)*travel;
    float ion=(1.-smoothstep(.009,.009+aa,abs(bolt)))*arc*force*(1.-guard);
    // Form a hot diamond, then open a hollow centre as the shell leaves.
    float spark=1.-smoothstep(.02,.52,age);
    float glare=max(0.,1.-abs(coord.y)*10.-abs(coord.x)*.71);
    float pulse=exp(-9.*d*d)*spark;
    float glow=exp(-abs(gap)*14.)*(.009+.21*arc);
    float flare=glare*glare*spark;
    vec3 hue=mix(tint*tint,tint,.38);
    vec3 light=hue*(glow+1.1*pulse+.61*echo+flare+ion)+vec3(1.,.98,.9)*(.7*flare+.55*pulse*pulse);
    // Premultiplied edge coverage leaves the surrounding bloom additive.
    float stroke=(rim+key*arc*.80)*(1.-.5*age);
    vec3 col=light+rim*mix(hue,vec3(1.),.64*arc);
    gl_FragColor=vec4(col,clamp(stroke,0.,1.));
    #include <colorspace_fragment>
    gl_FragColor*=fade*(1.-smoothstep(1.47,1.72,d));
   }`
 });
 mat.userData.element=true;
 const front=mesh(parent,frontPlane,mat);
 front.visible=false;front.position.z=.18;front.renderOrder=3;
 return front;
}
function flare(parent){
 const root=new T.Group();root.visible=false;parent.add(root);
 // The stroke rotates with the camera. The two beam anchors stay in
 // world space, including through the finishing orbit and hit pause.
 const beam=energyBeam(parent),from=new T.Vector3(),to=new T.Vector3();
 let form,move,guarded,beamSpan,evaded;
 const hot=paint('#fffac3'),edge=paint('#ff813b'),outer=mesh(root,star,edge),inner=mesh(root,star,hot);
 const trail=mesh(root,loop,edge),stroke=brush(root),front=shockFront(root);
 const field=front.material.uniforms;
 outer.renderOrder=7;inner.renderOrder=8;inner.position.z=.29;outer.position.z=.26;
 const seal=mesh(root,gem,edge);
 seal.renderOrder=6;seal.position.z=.42;
 const direction=new T.Vector3(),eye=new T.Vector3(),inv=new T.Quaternion();
 const shard=new T.InstancedMesh(diamond,hot,12),dummy=new T.Object3D();
 shard.frustumCulled=false;root.add(shard);
 const c=document.createElement('canvas');c.width=256;c.height=100;
 const ink=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const label=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));
 label.userData.hitLabel=true;label.renderOrder=33;root.add(label);
 let start=0,heavy,block,out,painted,replay,offset,miss,parry,gold,shatter,seat,skill,link;
 function fire(e,time,color,cut,kit,source){
  miss=e.kind==='miss';seat=e.j;
  beam(2);beamSpan=0;
  form=formOf(source?.gear);move=e.move;
  guarded=e.kind==='block'||e.kind==='break'||e.kind==='parry';
  evaded=e.kind==='dodge';
  gold=e.kind==='hit'&&!!e.precision;
  parry=e.kind==='parry';shatter=e.kind==='break';
  seal.visible=false;
  label.visible=!miss&&!cut;
  shard.visible=!miss;
  start=time;out=e.kind==='out';block=['block','dodge','parry','break','tech'].includes(e.kind);
  heavy=out||!block&&e.move>=3&&e.move!==7&&e.move!==8;
  skill=e.kind==='hit'&&(e.move===4||e.move===5||e.move===6||e.move===10);
  link=e.kind==='hit'&&(e.move===2||e.move===8);
  front.visible=false;
  const accent=gold?'#ffd145':shatter?'#ff5362':parry?'#7ffffd':e.move===10?'#ffda51':block?'#74ecff':out?'#ff5257':color;
  edge.color.set(accent);
  hot.color.set(shatter?'#ffbf72':parry?'#ddffff':block?'#bceaff':gold?'#fffbd9':'#fffac3');
  root.visible=true;
  replay=!!cut;
  painted=e.kind==='hit'&&Number.isFinite(e.ax);
  if(miss){
   // Only the pet's air cut, without a hit marker, flash, or camera kick.
   // A short swing is legible even when no opponent enters its range.
   const move=formMove(kit,e.move),reach=Math.min(2.23,.72*(move.range||3));
   const x=source.aimX||0,z=source.aimZ||0;
   root.position.set(e.x+x*reach,e.y+(move.pose==='rise'?1.42:move.pose==='slam'?.25:.92),e.z+z*reach);
   from.set(e.x+.44*x,e.y+.88,e.z+.44*z);to.copy(root.position);
   beamSpan=.175;
   stroke.load({...e,ax:e.x,ay:e.y,az:e.z},color,move.pose,false);
   outer.visible=inner.visible=trail.visible=false;return;
  }
  const ahead=painted?Math.min(.62,Math.hypot(e.ax-e.x,e.az-e.z)*.31):guarded?.62:.18;
  root.position.set(e.x-ahead*e.dx,e.y+(out?.46:.84),e.z-ahead*e.dz);
  if(painted||guarded||evaded||move===11&&e.kind==='hit'){
   const boost=move===4||move===6,light=move===1||move===2||move===7||move===8;
   beamSpan=(evaded?.146:move===5?.46:boost?.36:light?.17:.257)*(replay?1.86:1);
   if(move===11){
    // A thrown item may have bounced or changed hands. Never tether a
    // projectile to the caster's current position or to a prior owner.
    if(Number.isFinite(e.sx)&&Number.isFinite(e.shotDX)){
     to.set(e.sx,e.sy,e.sz);
     from.set(e.sx-1.11*e.shotDX,e.sy,e.sz-1.11*e.shotDZ);
     if(guarded)to.set(e.x,e.y+.84,e.z);
    }else beamSpan=0;
   }else{
    const x=e.ax??source.x,z=e.az??source.z;
    const d=Math.hypot(e.x-x,e.z-z),step=Math.min(.44,d*.21);
    const height=light&&formMove(kit,move)?.pose==='kick'?.58:.88;
    from.set(x+step*e.dx,(e.ay??source.h)+height,z+step*e.dz);
    to.set(e.x,e.y+.84,e.z);
    // A dodge leaves a short wisp. It never flashes on the evader.
    if(evaded)to.lerp(from,.48);
   }
   if(beamSpan&&!Number.isFinite(to.distanceToSquared(from)))beamSpan=0;
   if(beamSpan){
    if(guarded)root.position.copy(to).lerp(from,Math.min(.46,.62/(to.distanceTo(from)||1)));
    else if(move===11&&!evaded)root.position.copy(to);
   }
  }
  const pose=painted?formMove(kit,e.move)?.pose:null;
  field.tint.value.copy(edge.color);
  field.mode.value=shatter?3:parry?2:skill||gold?1:0;
  field.force.value=heavy||parry||shatter?1:link?.55:.2;
  if(painted)stroke.load(e,accent,pose,heavy);
  stroke.ink.visible=false;
  const rise=e.move===9?-.83:pose==='rise'||e.move===12?.79:pose==='slam'?-.34:.18;
  direction.set(e.shotDX??e.dx,rise,e.shotDZ??e.dz);
  if(pose==='pull'||parry)direction.negate();
  if(gold||parry)seal.geometry=parry?deflect:gem;
  offset=e.move===6||e.move===2?.52:e.move===4||e.move===1?-.36:0;
  ink.clearRect(0,0,256,100);
  ink.font='italic 1000 63px Arial, sans-serif';ink.textAlign='center';ink.textBaseline='middle';
  ink.lineJoin='round';ink.lineWidth=13;ink.strokeStyle='#071426';
  const text=out?'OUT!':e.kind==='tech'?'SAVE!':block?e.kind.toUpperCase():e.move===10?'COUNTER':(gold?'◆ ':'')+'+'+e.damage+'%';
  ink.strokeText(text,128,56,228);ink.fillStyle=accent;ink.fillText(text,128,56,228);
  ink.fillStyle=gold?'#ffe253':heavy?'#fff5b0':'white';ink.fillText(text,128,51,228);
  tex.needsUpdate=true;
 }
 function draw(t,camera,players){
  if(!root.visible)return;
  const age=t-start;
  if(beamSpan)beam(age/beamSpan,form,move,from,to,guarded,miss||evaded);
  if(miss){
   if(age<0||age>=.192){root.visible=false;beam(2);return;}
   root.quaternion.copy(camera.quaternion);
   stroke.draw(camera,age/.192,players,false,true);return;
  }
  const duration=replay?(out?.52:.83):out?.67:gold?.56:heavy||parry||shatter?.48:.355;
  const release=duration*(replay?.64:.38);
  const wake=painted&&(heavy||replay)&&age>release;
  const span=replay?1.49:gold?.63:.53;
  if(age<0||age>=(wake?span:duration)){root.visible=false;beam(2);return;}
  const u=clamp(age/duration);
  const a=1-(1-u)**3,r=out?1.46:gold?1.17:skill?1.13:heavy||parry||shatter?1.04:link?.78:.64;
  root.quaternion.copy(camera.quaternion);
  eye.copy(direction).applyQuaternion(inv.copy(camera.quaternion).invert());
  const vx=eye.x,angle=Math.atan2(eye.y,vx);
  if(painted)stroke.draw(camera,wake?clamp((age-release)/(span-release)):age/(heavy?release:duration*.64),players,wake);
  const flash=Math.max(0,1-u*3.25);
  front.visible=(!block||parry||shatter)&&u<.83;
  if(front.visible){
   front.rotation.z=angle;
   front.scale.setScalar(r);
   field.age.value=u;
  }
  outer.visible=inner.visible=(!block||parry||shatter)&&flash>0;
  outer.rotation.z=inner.rotation.z=angle+u*.48;
  const core=r*(out?.95:.76)*flash;
  outer.scale.set(core*1.34,core*.88,core);inner.scale.copy(outer.scale).multiplyScalar(.72);
  seal.visible=(parry||gold)&&u<.76;
  if(seal.visible){
   const size=(.32+a*.89)*r;
   seal.scale.set(size*(parry?.78:1),size,1);seal.rotation.z=parry?angle:0;
  }
  trail.visible=block&&!shatter&&!parry&&u<.67;
  trail.scale.setScalar((.27+1.37*a)*r);
  trail.rotation.y=block?.88:.26+a*.79;trail.rotation.z=.51*vx;
  hot.opacity=(1-u)**1.48;edge.opacity=(1-u)**2;
  // Light hits shed short flecks. A stronger strike drives a bright fan
  // down the projected launch axis even when it travels into the screen.
  shard.count=heavy||shatter||parry?12:6;
  for(let i=0;i<shard.count;i++){
   const fan=!out&&(heavy||parry)&&i<8;
   const h=fan?angle+(i-3.5)*.255:i*2.39;
   const b=(fan?1.96+.69*Math.cos(i*3):1.41+.52*Math.sin(i*1.36))*a*r;
   const x=b*Math.cos(h),y=b*Math.sin(h)+a*(fan?.08:.36);
   const fall=shatter?2.54:fan?.46:1.11;
   dummy.position.set(x,y-fall*u*u,.24+Math.sin(i*9.4)*a*.79);
   dummy.rotation.set(0,0,Math.atan2(y-2*fall*u*u,x)+(shatter?i*u:0));
   const width=shatter?.122:i%3===0?.066:.029;
   dummy.scale.set((1-u)*r*(.16+(fan?.54:.27)*Math.sin(3.14*a)),width*(1-u),.031);
   dummy.updateMatrix();shard.setMatrixAt(i,dummy.matrix);
  }
  shard.instanceMatrix.needsUpdate=true;
  const sz=(heavy?1.96:block?1.94:1.42)*(.8+.24*Math.sin(Math.min(1,u*2.84)*2.12));
  label.position.set(.5*vx+.23*u+offset,1.34+a*.79,.1);
  label.scale.set(sz,sz*.39,1);label.material.opacity=Math.min(1,(1-u)*3.3);
 }
 return {fire,draw,hide(){root.visible=false;beam(2);},clearLabel(i){if(seat===i)label.visible=false;}};
}
export function impactPool(parent,player){
 const slots=Array.from({length:6},()=>flare(parent));
 let cursor=0,last=0,kick=-1,side=1,up=0,force=0,replay=false,exit=false;
 const axis=new T.Vector3(),view=new T.Quaternion();
 return function draw(game,camera,t,still,wide=false){
  const cut=game.cut,transition=replay!==!!cut;
  if(transition||still||game.frame<0||game.serial<last){
   for(const slot of slots)slot.hide();
   replay=!!cut;exit=false;kick=-1;
   last=still||game.over?game.serial:0;
   if(still||game.frame<0)return;
  }
  if(cut)t=cut.ms/1000;
  if(cut&&!exit&&cut.ms>=outMs){
   exit=true;
   const p=game.players[cut.v],kit=kits[formOf(game.players[cut.a].gear)];
   slots[cursor++%slots.length].fire({kind:'out',x:p.x,y:p.h,z:p.z,dx:0,dz:0},outMs/1000,kit.color,cut,kit);
  }
  for(const e of game.impacts||[]){
   if(e.id<=last||game.frame-e.at>5)continue;
   const source=game.players[e.i],local=e.i===player||e.j===player;
   const kit=kits[formOf(source.gear)];
   if(e.kind==='miss'&&(cut||!source.lives||!formMove(kit,e.move)||e.move===11))continue;
   if(e.kind!=='miss')for(const slot of slots)slot.clearLabel(e.j);
   slots[cursor++%slots.length].fire(e,cut?contactMs/1000:t,e.move===5?pets[source.species].color:kit.color,cut,kit,source);
   if(e.kind==='miss')continue;
   if(local&&e.kind!=='block'&&e.kind!=='dodge'){
    const f=e.kind==='out'||e.precision?1:e.kind==='parry'?.6:e.kind==='break'||e.move>=3&&e.move!==7&&e.move!==8?.78:.24;
    if(t-kick>.085||f>=force){
     force=f;kick=t;
     axis.set(e.shotDX??e.dx,e.move===12?.7:e.move===9?-.74:0,e.shotDZ??e.dz).applyQuaternion(view.copy(camera.quaternion).invert());
     const sign=e.kind==='parry'?-1:1;
     side=sign*axis.x;up=sign*axis.y;
    }
   }
  }
  last=game.serial;
  const age=t-kick;
  if(!wide&&kick>=0&&age>=0&&age<.204){
   const damp=force*(1-age/.204)**2;
   const recoil=-.121*damp*Math.cos(age*39);
   camera.translateX(side*recoil);
   camera.translateY(up*recoil);
   camera.translateZ((cut?.16:.37)*damp*Math.cos(age*21));
  }
  for(const slot of slots)slot.draw(t,camera,game.players);
 };
}

// The same five signatures work from an overhead or side-on camera. All
// paths start at the actual fighter and point towards the resolved target.
export function signature(parent,form){
 const root=new T.Group();root.visible=false;parent.add(root);
 // Light water droplets and coins with the same moving highlights as the
 // arena. The flat slashes and speed lines keep crisp edges at small sizes.
 const surface=(color,emissive)=>{
  const mat=new T.MeshPhongMaterial({color,emissive,specular:'#ffffff',shininess:47,
   transparent:true,depthWrite:false,side:T.DoubleSide});
  mat.userData.element=true;return mat;
 };
 const body=form===0?surface('#1eb4d7','#00648e'):form===3?surface('#f09515','#814700'):paint(kits[form].color);
 const tip=form===0?surface('#a1eaff','#328ebb'):form===3?surface('#ffe176','#b7630c'):paint('#ffffce');
 const parts=Array.from({length:form===2?3:form===4?2:10},(_,i)=>
  mesh(root,[globe,box,slash,coin,globe,box,globe,coin,box,diamond][form],i%4===0?tip:body));
 if(form===4){body.color.set('#fe698b');tip.color.set('#ff9a94');}
 if(form===8)body.color.set('#c6ff32');
 if(form===9)tip.color.set('#9af458');
 return function draw(x,y,z,dx,dz,reach,t){
  root.visible=t>=0&&t<1;
  if(!root.visible)return;
  root.position.set(x,y,z);root.rotation.y=Math.atan2(-dz,dx);
  const u=1-(1-t)**3,fade=Math.min(1,(1-t)*2.47);
  body.opacity=.84*fade;tip.opacity=.96*fade;
  parts.forEach((m,i)=>{
   const a=i*2.39,side=(i%2?1:-1);
   if(form===0){
    const r=(.097+.048*Math.cos(a))*fade;
    m.position.set(reach+Math.sin(a+u*4)*.65,.18+(2.1+.68*Math.cos(a))*u,Math.cos(a+u*4)*.75);
    m.scale.set(r,r*(1.94-u),r);m.rotation.z=.51*Math.sin(a+u*3.1);
   }else if(form===1){
    m.position.set(reach*(u-.48)+.17*side,.35+.112*i,Math.cos(a)*.37);
    m.scale.set((.52+.08*i)*fade,.064,.061);m.rotation.z=.1*side;
   }else if(form===2){
    m.position.set(reach*.71+u*.55,.76+.24*i,.28);
    m.rotation.set(.41,-.16,-1.15+u*2.91+i*.096);
    m.scale.set(1.13,1.3,1);
   }else if(form===3){
    m.position.set(reach*.65+Math.cos(a)*u*1.59,.48+1.73*Math.sin(3*t)*(.52+.59*Math.abs(Math.cos(i))),Math.sin(a)*u*1.19);
    m.rotation.set(t*9+i,t*11,a);
    m.scale.setScalar(.14*fade);
   }else if(form===8){
    // A row of green candles snaps up out of the landing point.
    const h=(.38+.77*Math.abs(Math.cos(i)))*fade;
    m.position.set(reach+.73*Math.sin(a),.18+h/2+u*(1.64+.53*Math.cos(i)),.62*Math.cos(a));
    m.scale.set(.088*fade,h,.09*fade);m.rotation.z=side*.09;
   }else if(form===9){
    const r=u*(1+.69*Math.cos(i));
    m.position.set(reach+r*Math.cos(a),.31+(1.03+.74*Math.cos(i))*Math.sin(t*Math.PI),r*Math.sin(a));
    m.rotation.set(i,t*6,a+t*5);m.scale.set(.106,.29,.043).multiplyScalar(fade);
   }else if(form>=5){
    const ang=a+u*(form===7?-5:3),r=.95*Math.sin(3*t),chip=form===5;
    m.position.set(reach*(.7+.3*u)+Math.cos(ang)*r,.23+u*(chip?1.54:2.33)+.45*Math.sin(i),Math.sin(ang)*r);
    m.rotation.set(i,t*8,ang);
    m.scale.set(.108,chip?.46:.133,chip?.05:.132).multiplyScalar(fade);
   }else{
    const distance=reach*(1-t*t);
    m.position.set(i?distance:distance*.5,.92,.07);
    m.scale.set(i?.233:distance*.5,i?.16:.077,i?.16:.077);
   }
  });
 };
}
