// Local particles, strike paths and camera response. A packet can repeat or
// skip a simulation frame. Emit each settled contact once and let it decay on
// wall time, even when the final state is held for a rematch.
import * as T from './three.module.js';
import {formOf,kits} from './axo-pet-combat.mjs';
import {pets} from './battle.js';
const tau=2*Math.PI;
const diamond=new T.OctahedronGeometry(1),globe=new T.SphereGeometry(1,10,8);
const box=new T.BoxGeometry(1,1,1),coin=new T.CylinderGeometry(1,1,.29,14);
const slash=new T.RingGeometry(.93,1,36,1,.14,2.44);
const loop=new T.TorusGeometry(1,.052,6,40);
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
function flare(parent){
 const root=new T.Group();root.visible=false;parent.add(root);
 const hot=paint('#fffac3'),edge=paint('#ff813b'),outer=mesh(root,star,edge),inner=mesh(root,star,hot);
 const trail=mesh(root,loop,edge);
 const shard=new T.InstancedMesh(diamond,hot,12),dummy=new T.Object3D();
 shard.frustumCulled=false;root.add(shard);
 const c=document.createElement('canvas');c.width=256;c.height=100;
 const ink=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const label=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false}));
 label.userData.hitLabel=true;label.renderOrder=33;root.add(label);
 let start=0,heavy,block,out,vx,vz,offset;
 function fire(e,time,color,cut){
  label.visible=!cut;
  start=time;out=e.kind==='out';block=['block','dodge','parry','break','tech'].includes(e.kind);
  heavy=out||!block&&e.move>=3&&e.move!==7&&e.move!==8;
  const accent=e.kind==='break'?'#ff5362':e.kind==='parry'||e.move===10?'#ffda51':block?'#74ecff':out?'#ff5257':heavy?'#ffae43':color;
  edge.color.set(accent);
  root.visible=true;
  root.position.set(e.x-.23*e.dx,e.y+(out?.46:.97),e.z-.23*e.dz);
  vx=e.dx;vz=e.dz;offset=e.move===6||e.move===2?.52:e.move===4||e.move===1?-.36:0;
  ink.clearRect(0,0,256,100);
  ink.font='italic 1000 63px Arial, sans-serif';ink.textAlign='center';ink.textBaseline='middle';
  ink.lineJoin='round';ink.lineWidth=13;ink.strokeStyle='#071426';
  const text=out?'OUT!':e.kind==='tech'?'SAVE!':block?e.kind.toUpperCase():e.move===10?'COUNTER':'+'+e.damage+'%';
  ink.strokeText(text,128,56,228);ink.fillStyle=accent;ink.fillText(text,128,56,228);
  ink.fillStyle=heavy?'#fff5b0':'white';ink.fillText(text,128,51,228);
  tex.needsUpdate=true;
 }
 function draw(t,camera){
  if(!root.visible)return;
  const u=(t-start)/(out?.67:heavy?.51:.38);
  if(u>=1||u<0){root.visible=false;return;}
  const a=1-(1-u)**3,r=heavy?1.13:.76;
  root.quaternion.copy(camera.quaternion);
  const flash=Math.max(0,1-u*3.1);
  outer.visible=inner.visible=!block&&flash>0;
  outer.rotation.z=inner.rotation.z=.38+u*.88;
  outer.scale.setScalar(r*flash);inner.scale.setScalar(r*flash*.68);inner.position.z=.036;
  trail.visible=!out;trail.scale.setScalar((.26+1.12*a)*r);trail.rotation.x=.21+a*.51;
  hot.opacity=(1-u)**2;edge.opacity=1-u;
  for(let i=0;i<shard.count;i++){
   const h=i*2.39,b=(.46+.33*Math.sin(i*1.36)+.81)*a*r;
   dummy.position.set(b*Math.cos(h)+a*vx*.58,b*Math.sin(h)+a*.39-.57*u*u-vz*a*.41,.07);
   dummy.rotation.set(0,0,h);dummy.scale.set((1-u)*.373,.042,.044);
   dummy.updateMatrix();shard.setMatrixAt(i,dummy.matrix);
  }
  shard.instanceMatrix.needsUpdate=true;
  const sz=(heavy?2.16:block?1.94:1.46)*(.8+.24*Math.sin(Math.min(1,u*2.84)*2.12));
  label.position.set(.35*vx+.23*u+offset,.9+a*.88,.1);
  label.scale.set(sz,sz*.39,1);label.material.opacity=Math.min(1,(1-u)*3.3);
 }
 return {fire,draw,hide(){root.visible=false;}};
}
export function impactPool(parent,player){
 const slots=Array.from({length:6},()=>flare(parent));
 let cursor=0,last=0,kick=-1,side=1,force=0;
 return function draw(game,camera,t,still){
  if(still||game.frame<0||game.serial<last){
   for(const slot of slots)slot.hide();
   last=still?game.serial:0;kick=-1;return;
  }
  for(const e of game.impacts||[]){
   if(e.id<=last||game.frame-e.at>5||e.kind==='miss')continue;
   const source=game.players[e.i],local=e.i===player||e.j===player;
   slots[cursor++%slots.length].fire(e,t,e.move===5?pets[source.species].color:kits[formOf(source.gear)].color,game.cut);
   if(local&&e.kind!=='block'&&e.kind!=='dodge'){
    const f=e.kind==='out'?1:e.move>=3&&e.move!==7&&e.move!==8?.78:.27;
    if(t-kick>.085||f>=force){force=f;kick=t;side=e.dx||1;}
   }
  }
  last=game.serial;
  const age=t-kick;
  if(age<.153){
   const damp=force*(1-age/.153)**2;
   camera.translateX(-.102*side*damp*Math.cos(age*77));
   camera.translateY(.066*damp*Math.sin(age*87));
   camera.translateZ(-.497*damp);
  }
  for(const slot of slots)slot.draw(t,camera);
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
