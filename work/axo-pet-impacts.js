// Local particles, strike paths and camera response. A packet can repeat or
// skip a simulation frame. Emit each settled contact once and let it decay on
// wall time, even when the final state is held for a rematch.
import * as T from './three.module.js';
import {contactMs,outMs} from './axo-pet-finish.mjs';
import {formOf,formMove,kits} from './axo-pet-combat.mjs';
import {pets} from './battle.js';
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
  mat.opacity=wake?.58*(1-u):miss?.49*(1-u):.94*(1-u*u);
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
function flare(parent){
 const root=new T.Group();root.visible=false;parent.add(root);
 const hot=paint('#fffac3'),edge=paint('#ff813b'),outer=mesh(root,star,edge),inner=mesh(root,star,hot);
 const trail=mesh(root,loop,edge),stroke=brush(root);
 const direction=new T.Vector3(),eye=new T.Vector3();
 const shard=new T.InstancedMesh(diamond,hot,12),dummy=new T.Object3D();
 shard.frustumCulled=false;root.add(shard);
 const c=document.createElement('canvas');c.width=256;c.height=100;
 const ink=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const label=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));
 label.userData.hitLabel=true;label.renderOrder=33;root.add(label);
 let start=0,heavy,block,out,painted,replay,offset,miss;
 function fire(e,time,color,cut,kit,source){
  miss=e.kind==='miss';
  label.visible=!miss&&!cut;
  shard.visible=!miss;
  start=time;out=e.kind==='out';block=['block','dodge','parry','break','tech'].includes(e.kind);
  heavy=out||!block&&e.move>=3&&e.move!==7&&e.move!==8;
  const accent=e.kind==='break'?'#ff5362':e.kind==='parry'||e.move===10?'#ffda51':block?'#74ecff':out?'#ff5257':color;
  edge.color.set(accent);
  root.visible=true;
  replay=!!cut;
  painted=e.kind==='hit'&&Number.isFinite(e.ax);
  if(miss){
   // Only the pet's air cut, without a hit marker, flash, or camera kick.
   // A short swing is legible even when no opponent enters its range.
   const move=formMove(kit,e.move),reach=Math.min(2.23,.72*move.range);
   const x=source.aimX||0,z=source.aimZ||0;
   root.position.set(e.x+x*reach,e.y+(move.pose==='rise'?1.42:move.pose==='slam'?.25:.92),e.z+z*reach);
   stroke.load({...e,ax:e.x,ay:e.y,az:e.z},color,move.pose,false);
   outer.visible=inner.visible=trail.visible=false;return;
  }
  const ahead=painted?Math.min(.62,Math.hypot(e.ax-e.x,e.az-e.z)*.31):.18;
  root.position.set(e.x-ahead*e.dx,e.y+(out?.46:.84),e.z-ahead*e.dz);
  if(painted)stroke.load(e,color,formMove(kit,e.move)?.pose,heavy);
  stroke.ink.visible=false;
  direction.set(e.dx,0,e.dz);
  offset=e.move===6||e.move===2?.52:e.move===4||e.move===1?-.36:0;
  ink.clearRect(0,0,256,100);
  ink.font='italic 1000 63px Arial, sans-serif';ink.textAlign='center';ink.textBaseline='middle';
  ink.lineJoin='round';ink.lineWidth=13;ink.strokeStyle='#071426';
  const text=out?'OUT!':e.kind==='tech'?'SAVE!':block?e.kind.toUpperCase():e.move===10?'COUNTER':'+'+e.damage+'%';
  ink.strokeText(text,128,56,228);ink.fillStyle=accent;ink.fillText(text,128,56,228);
  ink.fillStyle=heavy?'#fff5b0':'white';ink.fillText(text,128,51,228);
  tex.needsUpdate=true;
 }
 function draw(t,camera,players){
  if(!root.visible)return;
  const age=t-start;
  if(miss){
   if(age<0||age>=.192){root.visible=false;return;}
   root.quaternion.copy(camera.quaternion);
   stroke.draw(camera,age/.192,players,false,true);return;
  }
  const duration=replay?(out?.52:.83):out?.67:heavy?.5:.355;
  const release=duration*(replay?.64:.38);
  const wake=painted&&(heavy||replay)&&age>release;
  const span=replay?1.49:.53;
  if(age<0||age>=(wake?span:duration)){root.visible=false;return;}
  const u=clamp(age/duration);
  const a=1-(1-u)**3,r=out?1.7:heavy?1.04:.67;
  root.quaternion.copy(camera.quaternion);
  eye.set(1,0,0).applyQuaternion(camera.quaternion);
  const vx=direction.dot(eye);
  if(painted)stroke.draw(camera,wake?clamp((age-release)/(span-release)):age/(heavy?release:duration*.64),players,wake);
  const flash=Math.max(0,1-u*3.78);
  outer.visible=inner.visible=!block&&flash>0;
  outer.rotation.z=inner.rotation.z=.38+u*.88;
  const core=r*(out?1:.64)*flash;
  outer.scale.setScalar(core);inner.scale.setScalar(core*.78);inner.position.z=.036;
  trail.visible=(block||heavy)&&u<.67;
  trail.scale.setScalar((.27+1.37*a)*r);
  trail.rotation.y=block?.88:.26+a*.79;trail.rotation.z=.51*vx;
  hot.opacity=(1-u)**1.48;edge.opacity=(1-u)**2;
  for(let i=0;i<shard.count;i++){
   const h=i*2.39,b=(1.68+.62*Math.sin(i*1.36))*a*r;
   const x=b*Math.cos(h)+a*vx*.76,y=b*Math.sin(h)+a*.47;
   dummy.position.set(x,y-1.11*u*u,.24+Math.sin(i*9.4)*a*.79);
   dummy.rotation.set(0,0,Math.atan2(y-2.22*u*u,x));
   dummy.scale.set((1-u)*r*(.18+.41*Math.sin(3.14*a)),.029*(1-u),.031);
   dummy.updateMatrix();shard.setMatrixAt(i,dummy.matrix);
  }
  shard.instanceMatrix.needsUpdate=true;
  const sz=(heavy?1.96:block?1.94:1.42)*(.8+.24*Math.sin(Math.min(1,u*2.84)*2.12));
  label.position.set(.5*vx+.23*u+offset,1.34+a*.79,.1);
  label.scale.set(sz,sz*.39,1);label.material.opacity=Math.min(1,(1-u)*3.3);
 }
 return {fire,draw,hide(){root.visible=false;}};
}
export function impactPool(parent,player){
 const slots=Array.from({length:6},()=>flare(parent));
 let cursor=0,last=0,kick=-1,side=1,force=0,replay=false,exit=false;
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
   if(e.kind==='miss'&&(cut||!source.lives||!formMove(kit,e.move)?.range||e.move===11||e.move===4))continue;
   slots[cursor++%slots.length].fire(e,cut?contactMs/1000:t,e.move===5?pets[source.species].color:kit.color,cut,kit,source);
   if(e.kind==='miss')continue;
   if(local&&e.kind!=='block'&&e.kind!=='dodge'){
    const f=e.kind==='out'?1:e.move>=3&&e.move!==7&&e.move!==8?.78:.27;
    if(t-kick>.085||f>=force){force=f;kick=t;side=e.dx||1;}
   }
  }
  last=game.serial;
  const age=t-kick;
  if(!wide&&kick>=0&&age>=0&&age<.204){
   const damp=force*(1-age/.204)**2;
   camera.translateX(-.118*side*damp*Math.cos(age*67));
   camera.translateY(.057*damp*Math.sin(age*79));
   camera.translateZ((cut?.19:.51)*damp*Math.cos(age*23));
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
  mesh(root,[globe,box,slash,coin,globe,box,globe,coin][form],i%4===0?tip:body));
 if(form===4){body.color.set('#fe698b');tip.color.set('#ff9a94');}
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
