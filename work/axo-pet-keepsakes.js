// Little physical props, shared between fighter select, the walk-on and
// the winner loop. Nothing is spawned by these in the game simulation.
import * as T from './three.module.js';
import {batch} from './props.js';
import {skyCrown} from './sprites.js';

const tau=2*Math.PI;
const gem=new T.OctahedronGeometry(),ball=new T.SphereGeometry(1,14,9);
const block=new T.BoxGeometry();
const rim=new T.TorusGeometry(1,.095,6,26),coin=new T.CylinderGeometry(1,1,1,24);
const glint=new T.TorusGeometry(1,.078,6,12,1.08);
const lacquer=new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.29});
const clear=new T.MeshPhysicalMaterial({color:0x5bffe9,transparent:true,opacity:.27,roughness:.11,metalness:.35,depthWrite:false});
const frosted=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const models=new Map();
const light=0xffec75,ivory=0xffefd7;
function sculpture(form){
 if(models.has(form))return models.get(form);
 const body=batch(a=>{
  switch(form){
   case 0:
    a(rim,0x6effdf,0,0,0,.68,.68,.39);
    a(glint,0x64caff,0,0,.12,.62,.62,.34,0,0,4.78);
    a(glint,0xff86d8,0,0,.12,.62,.62,.48,0,0,3.664);
    a(ball,0xfffeff,-.212,.35,.531,.063,.071,.071);
    a(glint,ivory,0,0,.28,.513,.513,.64,0,0,1.64);
    a(ball,0xff85da,.36,-.35,.46,.085,.085,.085);
    break;
   case 1:
    for(const s of [-1,1]){
     a(ball,0xed113a,s*.425,-.15,0,.436,.43,.427);
     a(ball,0xffbd9a,s*.425-.092,.05,.36,.076,.09,.045);
     a(block,0x5db741,s*.22,.46,0,.088,1.15,.095,0,0,s*.394);
    }
    a(ball,0x99ec40,.36,.89,0,.53,.182,.13,0,0,-.27);
    break;
   case 3:
    a(coin,0xffc775,0,0,0,.218,1.6,.226,0,0,Math.PI/2);
    for(const x of [-.769,.769])for(const y of [-.207,.207])a(ball,ivory,x,y,0,.294,.286,.247);
    break;
   case 4:
    a(ball,0x56c28e,0,-.22,0,1.12,.117,1.12);
    for(let i=0;i<9;i++){
     const w=tau*i/9;
     a(ball,i%2?0xff84bb:0xffced7,.526*Math.sin(w),.07,.526*Math.cos(w),.27,.14,.536,w,-.53);
    }
    a(ball,light,0,.21,0,.29,.26,.29);
    break;
   case 5:
    for(let i=0;i<6;i++){
     const w=tau*i/6;
     a(block,0xc3ffff,Math.sin(w)*.52,Math.cos(w)*.52,0,.13,1.02,.16,0,0,-w);
     for(const side of [-1,1])a(block,0x75eaff,Math.sin(w+side*.21)*.784,Math.cos(w+side*.21)*.784,0,.104,.474,.16,0,0,-w-side*.85);
    }
    a(gem,0x44a9ff,0,0,0,.412,.45,.233);
    break;
   case 6:
    a(ball,0xff7c0b,0,0,0,.728,.647,.72);
    a(coin,0x754109,0,.68,0,.063,.34,.063,0,0,.16);
    a(ball,0x85e647,.32,.78,0,.477,.12,.188,0,0,.35);
    a(ball,0xffdc83,-.27,.332,.551,.134,.078,.064,0,0,.46);
    break;
   case 7:
    a(coin,0xff8a0c,0,0,0,.843,.241,.843,0,Math.PI/2);
    for(const s of [-1,1]){
     a(rim,light,0,0,s*.147,.795,.795,.61);
     a(gem,light,0,0,s*.15,.38,.553,.168);
    }
    break;
   case 8: // A chrome dumbbell with matching lime weight plates.
    a(coin,ivory,0,0,0,.1,2.1,.1,0,0,Math.PI/2);
    for(const s of [-1,1]){
     a(coin,0x26314f,s*.61,0,0,.58,.28,.58,0,0,Math.PI/2);
     a(coin,0xbfff22,s*.81,0,0,.48,.12,.48,0,0,Math.PI/2);
     a(coin,0x26314f,s*.93,0,0,.34,.12,.34,0,0,Math.PI/2);
    }
    break;
   case 9: // A banana with a dark tip and green stem.
    for(let i=-3;i<=3;i++){
     a(ball,0xffcf21,.25*i,.055*i*i-.33,0,.32,.29-.008*i*i,.25,0,0,i*.34);
    }
    a(ball,0x70381d,-.86,.34,0,.105,.101,.098);
    a(coin,0xb8e72e,.89,.54,0,.089,.42,.092,0,0,-.31);
    break;
  }
 });
 models.set(form,body);return body;
}

const clamp=x=>Math.max(0,Math.min(1,x));
const scale=[.211,.141,.00315,.174,.259,.166,.178,.174,.212,.176];
const spark=new T.OctahedronGeometry();
const shine=new T.MeshBasicMaterial({color:0xfffbc3,toneMapped:false});
export function keepsake(parent,form,floating=false){
 const root=new T.Group();
 const obj=form===2?skyCrown():new T.Mesh(sculpture(form),form===0||form===5?frosted:lacquer);
 // Keep the sparkle cue when the pet already has a crown or earned mark.
 obj.visible=!(form===2&&floating);
 if(!form){
  const film=new T.Mesh(ball,clear);film.scale.setScalar(.68);obj.add(film);
 }
 const stars=Array.from({length:5},()=>new T.Mesh(spark,shine));
 root.add(obj,...stars);parent.add(root);
 root.visible=false;
 return (r,actor,camera,face=1,solo=false)=>{
  root.visible=!!(r?.show&&actor.visible);
  if(!root.visible)return;
  // Unit space is fighter height, projected in the camera's right/up plane.
  root.quaternion.copy(camera.quaternion);
  root.position.copy(actor.position);
  root.scale.setScalar(actor.scale.x*(solo?2.57:2.99));
  const u=r.u;
  let x=0,y=0,z=.18,roll=0,turn=0,pitch=0,size=r.show;
  const toss=clamp((u-.22)/.42),arc=4*toss*(1-toss);
  let impact=.69;
  switch(form){
   case 0:
    x=.496+.158*Math.sin(u*6);y=.16+.845*Math.min(u,.566);roll=u*4;
    impact=.566;size*=1-clamp((u-impact)/.045);break;
   case 1:
    x=.564-.21*toss;y=.211+.576*arc;roll=.52*Math.sin(u*tau*2);
    impact=.56;size*=1-clamp((u-.52)/.088);break;
   case 2:
    x=.033+.032*Math.sin(u*tau);y=(solo?1.005:.879)+.083*(1-size)+.034*Math.cos(u*tau);
    roll=.094-.15*arc;impact=.32;break;
   case 3:
    x=.554-.242*toss;y=.241+.323*arc;roll=toss*tau-.2;
    impact=.439;size*=1-clamp((u-impact)/.062);break;
   case 4:
    x=0;y=-.178-.26*arc;pitch=.29;turn=u*4;z=.16;impact=.735;break;
   case 5:
    x=.608*Math.cos(u*tau*1.35);y=.283+.437*Math.sin(u*tau*1.35);
    z=.275*Math.cos(u*tau*1.35);roll=u*tau;impact=.74;break;
   case 6:
    x=(floating?.51:0)+.089*Math.cos(u*tau);y=.849-.105*arc;turn=u*2;roll=-.12*Math.sin(u*tau);
    impact=.48;break;
   case 7:
    x=.402+.157*Math.sin(toss*tau);y=.112+.724*arc;
    turn=toss*3*tau;roll=toss*2;impact=.654;
    size*=1-clamp((u-impact)/.092);break;
   case 8:{
    const lift=clamp((u-.24)/.185)*(1-clamp((u-.69)/.127));
    x=.527-.118*lift;y=-.201+.766*lift;roll=.17-.36*lift;
    turn=.48*Math.sin(u*tau);impact=.427;break;
   }
   case 9:
    x=.6-.31*toss;y=.38+.46*arc;roll=toss*tau;turn=.34;
    impact=.469;size*=1-clamp((u-impact)/.076);break;
  }
  obj.position.set(face*x,y,z);obj.rotation.set(pitch,turn,roll*face);
  obj.scale.setScalar(Math.max(.0001,scale[form]*size));
  const age=clamp((u-impact)/.196);
  for(let i=0;i<stars.length;i++){
   const star=stars[i],w=tau*i/5+u*.44;
   star.visible=age>0&&age<1;
   if(!star.visible)continue;
   const d=.105+.205*age,k=Math.sin(Math.PI*age);
   star.position.set(x*face+d*Math.sin(w),y+d*Math.cos(w),z+.033);
   star.scale.set(.021*k,.058*k,.022*k);star.rotation.z=-w;
  }
 };
}
