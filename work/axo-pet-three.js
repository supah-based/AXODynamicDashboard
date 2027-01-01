import * as T from './three.module.js';
import {techniques,modes} from './reef.js';
import {pets,formOf,timing} from './battle.js';
import {temple} from './temple.js';
import {backdrop,backdropPath,studio} from './world.js';
import {playTurn,attachFX,clearFX} from './fx.js';

import {denSound} from './sound.js';
import {sheet,paintedFighter,portraitFrame,inkFloat} from './sprites.js';
import {createDecal,disposeDecals} from './decals.js';
import {lens,replayAngle,liveLens,cameraAccent} from './ultimate.js';
import {introduction,poseLive,greet,directCamera,featureCamera} from './choreography.js';
import {impactPool,reachIndicator} from './impacts.js';
import {formMove,kitFor} from './axo-pet-combat.mjs';
import {animation} from './animation.js';
import {duelClock,contactMs} from './axo-pet-finish.mjs';
import {eventMarkers} from './elements.js';
import {fighterEnergy} from './energy.js';
import {framing,routeTarget} from './axo-pet-tracking.mjs';
import {wins,hostile,teamColors} from './axo-pet-heists.mjs';
import {skyline} from './skyline.js';
import {installations} from './props.js';
import {routine} from './axo-pet-acting.mjs';
import {keepsake} from './keepsakes.js';

export const district=mode=>['vault','rugfall','whale'].includes(mode)?mode:modes[mode].venue;
export const stageArt=mode=>backdropPath(district(mode));
function fighterSheets(models,style=look){
 return style==='ink'?[]:models.map(m=>sheet(m.gear));
}
// Request the backdrop and the entire line-up in parallel. In case of a slow
// CDN the built-in ink fighters can start without relying on another download.
export function warmStage(mode,players,progress){
 const items=[...new Set([backdrop(district(mode)),...fighterSheets(players)])];
 let count=0;
 return Promise.all(items.map(a=>a.loading.then(()=>progress?.(++count,items.length))));
}
let wideView=false;
try{wideView=localStorage.getItem('axo-pet-camera')==='wide';}catch{}
export const isWide=()=>wideView;
export function toggleCamera(){
 wideView=!wideView;
 try{localStorage.setItem('axo-pet-camera',wideView?'wide':'follow');}catch{}
}
let look='hd';
const looks=['hd','ink'];
try{
 const prior=localStorage.getItem('axo-pet-render');
 if(looks.includes(prior))look=prior;
 else if(prior!==null)localStorage.setItem('axo-pet-render',look);
}catch{}
export const getLook=()=>look;
export function selectLook(value){
 if(!looks.includes(value))return;
 look=value;
 try{localStorage.setItem('axo-pet-render',value);}catch{}
}
const rings=new Map(),paint=new Map();
function ring(p,c,y,r,w){
 const key=w/r,id=c;
 if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,key,6,96));
 if(!paint.has(id))paint.set(id,new T.MeshBasicMaterial({color:c,toneMapped:false}));
 const a=new T.Mesh(rings.get(key),paint.get(id));p.add(a);a.position.y=y;a.scale.setScalar(r);a.rotation.x=Math.PI/2;return a;
}
// Passive flourishes are separate from hit flashes and never move the hurtbox.
// Reuse geometry and unlit paint across all bouts, including spectator changes.
const shard=new T.OctahedronGeometry(1);
const notes=[0x88ffb3,0xff9637,0xffdbff,0xffd966,0x9dfa33,0x8febff,0xffb7ac,0xffea69,0xff975f,0xffdb65];
function traitEffect(parent,form){
 const color=notes[form],root=new T.Group();
 parent.add(root);root.visible=false;
 const halo=ring(root,color,0,.7,.038);
 const bits=Array.from({length:form===2?9:6},()=>{
  const mesh=new T.Mesh(shard,paint.get(color));root.add(mesh);return mesh;
 });
 return (x,m,frame,active)=>{
  const u=(frame-x.traitAt)/23;
  root.visible=!!(active&&u>=0&&u<1);
  if(!root.visible)return;
  root.position.copy(m.position);
  const a=Math.sin(Math.PI*u),s=1-(1-u)**3,r=.45+.58*s;
  const dir=Math.sign(x.aimX)||1;
  halo.scale.setScalar(.82+.21*a);
  halo.position.y=.2+(form===4?1.57*s:form===6?.63:form===2?1.72:.19)*a;
  halo.visible=u<.7;
  bits.forEach((b,j)=>{
   const w=Math.PI*2*j/bits.length,side=j%2?1:-1;
   let dx=r*Math.sin(w),y=.61+s,dz=r*Math.cos(w);
   let h=.22,l=.08,tilt=w;
   if(form===0){ // healing droplets
    y=.28+1.81*s+.14*Math.sin(w);tilt=0;
   }else if(form===1){ // speed streaks
    dx=-dir*(s*1.52+j*.136);y=.43+(j%3)*.365;dz=side*.28;h=.5;tilt=1.54;
   }else if(form===2){ // nine stars in a double wing
    dx=side*(.42+.19*j)*s;y=1.15+Math.sin(j*.4)*a;dz=.21;h=.16;tilt=w+u*5;
   }else if(form===3){ // guard plates
    dx=.84*Math.sin(w+u*2);dz=.84*Math.cos(w+u*2);y=.76;tilt=0;h=.47;l=.16;
   }else if(form===4){ // spring coil
    dx=.68*Math.sin(w+u*7);dz=.68*Math.cos(w+u*7);y=.3+j*.24*s;tilt=-.67;
   }else if(form===5){ // ice fan
    dx=dir*(j*.225+.45)*s;dz=.23*side;y=.12+a*(j%3)*.09;h=.42;tilt=-dir*j*.145;
   }else if(form===6){ // breathing petals
    dx=1.09*Math.sin(w+u);dz=.71*Math.cos(w+u);y=.72+a*(1+.34*Math.cos(w));l=.14;tilt=w+u;
   }else if(form===8){ // lift two stacks of plates from the floor
    dx=side*.82;dz=.33*Math.sin(w);y=.16+1.81*s+.15*(j>>1);h=.084;l=.202;tilt=0;
   }else if(form===9){ // two sprays of banana leaves
    dx=dir*s*(.68+j*.21);dz=.56*side*s;y=.31+a*(.52+.22*j);tilt=-dir*.77+u;h=.32;l=.111;
   }else{ // loot is reeled back to the thief
    dx=dir*(1-s)*1.84+.54*Math.cos(w);dz=.42*Math.sin(w);y=.88+a*(.52+j*.13);h=.14;l=.12;tilt=u*7;
   }
   b.position.set(dx,y,dz);b.scale.set(l*a,h*a,l*a);b.rotation.set(.1,u*2,tilt);
  });
 };
}
let engine;
function boot(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,140);
 studio(renderer,scene);
 const hemi=new T.HemisphereLight('#ffebda','#ffc38d',.87);scene.add(hemi);
 const sun=new T.DirectionalLight('#ffe0c0',2.33);sun.position.set(-2.2,5.9,3.8);scene.add(sun);
 sun.castShadow=true;
 Object.assign(sun.shadow.camera,{top:5,bottom:-5,left:-5,right:5,near:.1,far:16});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);
 sun.shadow.normalBias=.012;sun.shadow.bias=-.00034;sun.shadow.radius=2;
 renderer.shadowMap.type=T.PCFShadowMap;
 const moon=new T.DirectionalLight('#ffb761',5.38);moon.position.set(0,2.4,-5.7);scene.add(moon);
 const rim=new T.DirectionalLight('#6ed9ff',4.04);rim.position.set(-4.1,1.34,-3.3);scene.add(rim);
 const fill=new T.DirectionalLight('#cbdfff',1.04);fill.position.set(4,1.45,3.1);scene.add(fill);
 const flash=new T.PointLight('#8cffff',0,7);flash.position.set(0,1.3,1.1);scene.add(flash);
 const field=new T.Group();scene.add(field);
 const stage=temple(scene),film=lens(scene);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(pointer:coarse)');
 const point=new T.Vector3();
 let bounds,flag,routeFlag,playTop,playBottom;
 let width,height,host,figures=[],mode,action=-Infinity,spin=0,drag,targets,pulses=[],marks=[];
 let seat=0,localPush=0,tracking={},landscape,selectedAt=0;
 let impacts,markers,objects,roster='',zoom=1,lastFrame=-100,quality=2,slow=0,samples=0,arrival=-Infinity;
 function setResolution(){
  const density=quality===2?Math.min(1.7,Math.max(1.16,devicePixelRatio)):quality===1?Math.min(1.36,devicePixelRatio):.94;
  renderer.setPixelRatio(Math.min(density,Math.sqrt(2350000/(width*height))));
  renderer.setSize(width,height,false);
  renderer.shadowMap.enabled=quality>0&&mode!=='reef';
  if(mode==='duel'&&quality===2)stage.resize(width,height);
 }
 function size(){
  if(!host?.isConnected)return;
  width=host.clientWidth;height=host.clientHeight;
  if(!width||!height)return;
  setResolution();
  if(host.dataset.paused)host.dataset.redraw='true';
  const free=mode==='reef',duel=mode==='duel';
  camera.clearViewOffset();
  camera.aspect=width/height;
  playTop=0;playBottom=height;
  if(free&&bounds&&bounds.clientHeight>=(targets?.lab?82:120)){
   const h=bounds.clientHeight;
   playTop=bounds.offsetTop;playBottom=playTop+h;
   camera.setViewOffset(width,h,0,-playTop,width,height);
  }
  camera.position.set(0,free?14.81:duel?3.09:2.36,free?17.1:duel?9.73:7.09);
  camera.up.set(0,1,0);
  camera.lookAt(0,free?0:duel?1.52:1.614,0);
  zoom=free?1:duel?Math.min(1.213,camera.aspect*.682):Math.min(1.054,camera.aspect*.94);
  // Reserve space for the tosses and leaps without moving the lens on
  // every beat. Leave headroom for hats without lifting the feet off the pedestal.
  if(host.id==='champ'){
   camera.position.y+=.286;
   zoom*=(figures[0]?.floating||figures[0]?.form===2) ? .751 : .855;
  }else if(host.id==='habitat'&&(figures[0]?.floating||figures[0]?.parts?.some(part=>part.slot==='head'))){
   camera.position.y+=figures[0].floating?.3:.16;zoom*=figures[0].floating?.797:.895;
  }
  camera.zoom=zoom;camera.updateProjectionMatrix();
 }
 const obs=new ResizeObserver(size);
 canvas.onpointerdown=e=>{
  if(!targets?.tour&&mode!=='solo')return;
  canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,distance:0};
 };
 canvas.onpointermove=e=>{
  if(!drag)return;
  if(targets?.tour){
   if(targets.tour.inspect)return;
   targets.tour.yaw-=(e.clientX-drag.x)*.008;
   targets.tour.pitch=Math.min(.91,Math.max(.216,targets.tour.pitch+(e.clientY-drag.y)*.005));
  }else spin+=(e.clientX-drag.x)*.014;
  drag.distance+=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
  drag.x=e.clientX;drag.y=e.clientY;
 };
 canvas.onpointercancel=()=>{drag=undefined;};
 canvas.onpointerup=()=>{
  if(mode==='solo'&&drag&&drag.distance<7)bounce();
  drag=undefined;
 };
 function animate(time){
  if(!host?.isConnected||!width||!height||document.hidden||host.dataset.paused&&!host.dataset.redraw)return;
  delete host.dataset.redraw;
  const duel=mode==='duel',live=mode==='reef',since=time-action;
  const moving=live||since<3560||drag!==undefined,dt=time-lastFrame;
  if(dt<(moving?12:reduced.matches?180:29))return;
  const rect=host.getBoundingClientRect();
  if(rect.bottom<0||rect.top>innerHeight)return;
  lastFrame=time;
  // Drop the mirror before compromising input responsiveness. No oscillation
  // between detail levels and no gameplay clocks tied to render throughput.
  if(quality>0&&!reduced.matches&&dt<500&&dt>0){
   if(dt>67)slow++;
   if(++samples===25){
    if(slow>14){quality--;setResolution();}
    samples=slow=0;
   }
  }
  const cut=live&&!reduced.matches&&targets.cut;
  const t=reduced.matches?0:cut?cut.time:time/1000;
  // Give the ring a short reveal. In play, screen axes stay aligned with
  // controls. Free orbit and elevation changes belong to the separate tour.
  let pitch=.714,yaw=0,shot=2,body=0;
  if(live){
   const tour=targets.tour;
   const reveal=reduced.matches?0:Math.pow(Math.max(0,-targets.frame/90),2);
   if(tour){
    if(!tour.inspect&&!tour.paused&&!drag)tour.yaw+=Math.min(dt,92)*.000178;
    yaw=tour.yaw;pitch=tour.pitch;
   }else{yaw=-.296*reveal;pitch-=.252*reveal;}
   let distance=22.62*(tour?1.29+.32*Math.abs(Math.sin(yaw)):1+.15*reveal);
   let cx=0,cy=tour?.58:0,cz=0;
   if(tour){
    if(targets.sky)cy=2.92;
    const zoom=tour.close?Math.max(.43,Math.min(.74,camera.aspect*.59)):1;
    tour.lens=reduced.matches?zoom:(tour.lens??1)+(zoom-(tour.lens??1))*(1-Math.exp(-dt/164));
    distance=Math.max(distance,42/camera.aspect)*tour.lens;
    if(tour.inspect){
     const relic=targets.field.drops[0];
     yaw=0;pitch=targets.sky?.18:.52;
     distance=Math.max(4.5,2.55/camera.aspect);
     cy=relic.h+.92-distance*(camera.aspect>1.3?.041:.055);cz=relic.z;
    }
   }else if(!cut){
    const focus=framing(tracking,targets,camera.aspect,dt,reduced.matches||wideView,seat);
    cx=focus.x;cy=focus.y;cz=focus.z;
    distance=focus.distance*(1+.12*reveal);
    pitch=focus.pitch+(targets.sky?.17:-.252)*reveal;
   }
   if(!tour&&!cut&&!wideView&&!targets.over&&!reduced.matches&&targets.players[seat]){
    const actor=targets.players[seat];
    const goal=liveLens(actor,techniques[actor.species].windup);
    localPush+=(goal-localPush)*(1-Math.exp(-Math.min(dt,70)/58));
    if(localPush>.002){
     const n=cameraAccent(formOf(actor.gear),localPush,actor);
     const scale=targets.sky?.48:1;
     pitch+=n.pitch*scale;distance-=n.push*scale;cx+=n.x;cz+=n.z;
    }
   }else localPush=0;
   if(cut){
    // Use the axis of the blow to keep the fighters side by side. Only
    // steer after the result, never rotate movement controls during play.
    const a=targets.players[cut.a],b=targets.players[cut.v],s=cut.close;
    const hit=targets.finish.hit;
    const axis=hit?-Math.atan2(hit.dz*Math.sign(hit.dx||1),Math.abs(hit.dx)):0;
    const f=cut.focus;
    const punch=hit?Math.exp(-Math.abs(cut.ms-contactMs)/146):0;
    cx=(a.x+(b.x-a.x)*f)*s;cz=(a.z+(b.z-a.z)*f)*s;
    cy=(.85+a.h*(1-f)+b.h*f)*s;
    pitch+=(.176+.157*cut.t-pitch)*s;
    yaw=(axis-.21+.45*cut.t)*s;
    if(hit?.move===5||hit?.move===4||hit?.move===6){
     const [orbit,lift]=replayAngle(formOf(a.gear),cut.t);
     yaw+=orbit*s;pitch+=lift*s;
    }
    const gap=Math.hypot(b.x-a.x,b.z-a.z);
    // Start with both fighters in frame, then hand the camera to the
    // launched fighter. Make room for portrait screens and vertical spikes.
    const span=2*Math.min(f,1-f);
    const wide=(3.15+span*gap)/(.55*camera.aspect);
    const tall=(2.88+span*Math.abs(a.h-b.h))/.48;
    const dolly=7.65-.96*punch+1.23*Math.sin(cut.fly*Math.PI);
    distance+=(Math.max(dolly,wide,tall)-distance)*s;
   }
   camera.position.set(cx+distance*Math.cos(pitch)*Math.sin(yaw),cy+distance*Math.sin(pitch),cz+distance*Math.cos(pitch)*Math.cos(yaw));
   camera.lookAt(cx,cy,cz);
   if(cut)camera.rotateZ((.072-.123*cut.t)*cut.close);
   impacts(targets,camera,t,reduced.matches,wideView);
  }
  const progress=reduced.matches?2:since/690;
  figures.forEach((f,i)=>{
   const k=t+i*3;
   if(mode==='solo'){
    const a=host.petAction;
    const span=a?.cue==='trick'?1440:690;
    const age=a?(time-a.at)/span:2;
    const u=((time-selectedAt)%8800)/2450;
    const show=host.id==='champ'&&!reduced.matches&&!drag&&age>=1&&progress>=1&&u>=0&&u<1;
    const act=show?routine(f.form,u):null;
    if(host.id==='champ')camera.position.y=(f.floating||f.form===2?2.89:2.646)+.35*Math.max(0,act?.y||0);
    if(show)introduction(f,t,spin,act);
    else greet(f,t,spin,reduced.matches,age>=0&&age<1?age:progress,age<1?a?.cue:'');
    f.keepsake(act,f.model,camera,1,true);
    f.fx(0,1.34,.9,progress);
   }else if(live){
    const x=targets.players[i],m=f.model,tech=techniques[f.kind];
    const actorSize=targets.hunt&&i===targets.hunt.turn?.878:targets.mode==='duel'?.638:.551;
    m.scale.setScalar(actorSize*(camera.aspect<1.12&&!cut?1.09:1));
    const finalBlow=cut&&cut.a===i?targets.finish.hit:null;
    const pose=animation(f.track,x,targets.frame,cut?t:time*.001,tech.windup,reduced.matches,
     targets.over,targets.over&&wins(targets,i),cut,finalBlow);
    if(cut){pose.x=x.x;pose.h=x.h;pose.z=x.z;}
    m.visible=x.lives>0;
    m.position.set(pose.x,pose.h,pose.z);
    const active=m.visible&&!reduced.matches&&!targets.over;
    const feature=pose.feature;
    poseLive(f,x,k,pose,reduced.matches);
    m.rotation.set(-pitch,yaw,m.rotation.z,'YXZ');
    f.keepsake(f.role,m,camera,pose.face);
    if(targets.over&&f.painted&&wins(targets,i)&&!reduced.matches){
     const podium=host.closest('.matchHud')?.querySelector('[data-podium="'+i+'"]');
     if(podium)portraitFrame(podium,f);
    }
    const power=x.burst>0,kit=kitFor(x),charged=x.charge||x.cast;
    const range=x.cast?kit.super.range:power||x.charge?tech.range:formMove(kit,x.swing)?.range||2.7;
    const q=power?(16-x.burst)/16:(21-x.pulse)/9;
    if(x.pulse&&[3,4,5,6,9,10].includes(x.swing)&&pose.swingAt!==x.struckAt){
     const result=finalBlow||targets.impacts?.find(e=>e.i===i&&e.at===x.struckAt&&e.kind==='hit');
     const ox=result?.ax??pose.x,oz=result?.az??pose.z;
     pose.origin={contact:!!result,x:ox,y:result?.ay??pose.h,z:oz,dx:result?.dx??x.aimX,dz:result?.dz??x.aimZ,
      reach:result?Math.hypot(result.x-ox,result.z-oz):range*.78};
     pose.swingAt=x.struckAt;
    }
    const o=pose.origin;
    if(feature){
     const stricken=feature.q>=1&&pose.swingAt===x.struckAt&&o;
     const dest=cut?targets.players[cut.v]:null;
     const angle=dest?Math.atan2(dest.z-pose.z,dest.x-pose.x):Math.atan2(x.aimZ,x.aimX);
     const fallback={x:pose.x,y:pose.h,z:pose.z,dx:Math.cos(angle),dz:Math.sin(angle),
      reach:dest?Math.hypot(dest.x-pose.x,dest.z-pose.z):range*.78};
     const anchor=stricken||fallback;
     f.perform(feature.q,feature.ult,anchor.x,anchor.y,anchor.z,anchor.dx,anchor.dz,
      Math.max(1.47,anchor.reach),!!cut,!!(finalBlow||anchor.contact));
     if(cut&&feature.ult){body=f.form;shot=feature.q;}
    }else f.perform(2);
    f.signature(o?.x,o?.y,o?.z,o?.dx,o?.dz,o?.reach,
     o?.contact&&x.swing!==5&&!(f.form===4&&x.swing===4)&&active&&pose.swingAt===x.struckAt?
      (cut?(cut.ms-contactMs)/695:(21-x.pulse)/12):2);
    f.element({a:1,range,after:0,special:power,heavy:power,q:active&&power?q:2,
     y:pose.h,wind:0,strike:0,blocked:false},m.position.x,m.position.z,t);
    const hitAge=cut?(cut.ms-contactMs)/457:(targets.frame-x.hitAt)/7;
    if(cut&&i===cut.v&&targets.finish.hit){
     const e=targets.finish.hit;
     f.fx(e.x-e.dx*.52,e.y+.84,e.z-e.dz*.52,hitAge,.67);
    }else f.fx(m.position.x,m.position.y+.81,m.position.z+.37,active&&!cut?hitAge:0,.74);
    f.traitEffect(x,m,targets.frame,active&&!cut);
    f.wake(x,m,k,reduced.matches,pose,cut);
    f.energy(targets,x.cast?kit.super.windup:tech.windup,reduced.matches,quality);
    if(f.spill){
     const glow=f.spill.value.setRGB(0,0,0);
     if(active||cut){
      if(feature)glow.set(kit.color).multiplyScalar(.35*Math.max(0,1-Math.abs(1-feature.q)*1.6));
      const hits=targets.impacts;
      for(let n=(hits?.length||0)-1;n>=0;n--){
       const e=hits[n];
       if(i!==e.j&&i!==e.i)continue;
       if(e.kind!=='hit'&&e.kind!=='parry'&&e.kind!=='block')continue;
       const age=cut?(cut.ms-contactMs)/480:(targets.frame-e.at)/8;
       if(age<0||age>=1||!targets.players[e.i])continue;
       const power=e.move===4||e.move===5?1.12:e.move===3||e.precision?.78:.4;
       glow.set(e.kind==='hit'?kitFor(targets.players[e.i]).color:'#65eaff')
        .multiplyScalar((1-age)**2*power*(i===e.j?1:.76));
       break;
      }
     }
    }
    const viewer=targets.players[seat],activeCast=m.visible&&!cut&&!targets.over&&charged;
    pulses[i](activeCast?pose:null,range,viewer&&hostile(viewer,x),x.charge,reduced.matches);
    let ground=x.deck>=0?pose.h+.04:0;
    if(targets.sky&&x.deck<0)for(const pad of targets.sky.pads){
     if(pose.h>=pad.h&&Math.abs(pad.x-pose.x)<pad.w)ground=Math.max(ground,pad.h);
    }
    marks[i].visible=m.visible&&!cut;marks[i].position.set(m.position.x,ground+.09,m.position.z);
    f.shadow.visible=m.visible;f.shadow.position.set(m.position.x,ground+.049,m.position.z);
    const reach=1-.18*Math.min(1,Math.max(0,pose.h-ground));
    f.shadow.scale.set(1.87*reach,1.36*reach,1);
   }
  });
  if(duel){
   const log=targets?.log?.[0],clock=duelClock(timing(log?.move),log,targets);
   const beat=reduced.matches?2:Math.min(2,clock.beat?clock.beat(since):since/clock.ms);
   const {hit,marks:phases}=playTurn(figures,flash,targets,t,beat,reduced.matches);
   const intro=reduced.matches?0:Math.pow(Math.max(0,1-(time-arrival)/1570),2.6);
   directCamera(camera,t,beat,phases,hit,intro);
   if(phases[0].showpiece&&!reduced.matches){
    body=figures[0].form;
    featureCamera(camera,body,phases[0],hit);
    if(phases[0].heavy)shot=phases[0].q;
   }
   if(clock.beat&&!reduced.matches&&beat<1){
    const moment=targets.enemy?phases[1].time:phases[0].time;
    const close=Math.exp(-Math.abs(beat-moment-.025)*10);
    camera.translateZ(-1.32*close);camera.rotateZ(.047*close*(targets.enemy?-1:1));
   }
  }else{
   flash.intensity=0;
   if(live){markers?.(targets,t);objects?.(targets,t,reduced.matches);landscape?.(targets,t,reduced.matches);
   }
   if(cut&&targets.finish.hit){
    const blow=targets.finish.hit;
    flash.intensity=8*Math.max(0,1-Math.abs(cut.ms-contactMs)/206);
    flash.color.set('#ffdd91');flash.position.set(blow.x,blow.y+1.23,blow.z+.28);
   }
  }
  stage.frame(renderer,camera,mode,targets?.radius||6,t,quality===2,live?targets.stretch:1,live?(targets.vault||targets.rugs||targets.hunt?targets.mode:modes[targets.mode]?.venue):null,!!(live&&targets.sky),live?targets:null);
  if(cut&&targets.finish.hit)film(figures[cut.a].form,shot,cut,targets.finish.hit.dx);
  else film(body,shot);
  if(flag){
   const actor=targets.players[seat];
   flag.hidden=!!(cut||targets.over||!actor?.lives);
   let showRoute=false;
   if(!flag.hidden){
    const me=figures[seat],pos=me.model.position;
    // The painted sheet has a transparent margin above the ears.
    const carrying=targets.vault?.carrier===seat||targets.sky?.wallet?.owner===seat;
    const h=carrying?3.06:me.model.scale.x*(me.floating?3.74:me.painted?(actor.gear?.head?3.13:2.54):3.48);
    camera.updateMatrixWorld();
    point.copy(pos);
    point.y+=h*Math.cos(pitch);point.z-=h*Math.sin(pitch);
    point.project(camera);
    flag.style.transform='translate3d('+Math.round((1+point.x)*width/2)+'px,'+Math.round((1-point.y)*height/2)+'px,0)';
    const target=routeFlag&&routeTarget(targets,seat);
    if(target){
     point.set(target.x,target.h,target.z).project(camera);
     const x=(1+point.x)*width/2,y=(1-point.y)*height/2;
     if(point.z<1&&(x<0||x>width||y<playTop||y>playBottom)){
      const cx=width/2,cy=(playTop+playBottom)/2,dx=x-cx,dy=y-cy;
      const t=Math.min((cx-48)/Math.abs(dx),(cy-playTop-28)/Math.abs(dy));
      routeFlag.dataset.side=dx>0?'right':'left';
      routeFlag.style.transform='translate3d('+Math.round(cx+dx*t)+'px,'+Math.round(cy+dy*t)+'px,0)';
      routeFlag.style.setProperty('--dir',Math.atan2(dy,dx)+Math.PI/4+'rad');
      if(routeFlag.lastElementChild.textContent!==target.label)routeFlag.lastElementChild.textContent=target.label;
      showRoute=true;
     }
    }
   }
   if(routeFlag)routeFlag.hidden=!showRoute;
  }
  renderer.render(scene,camera);
  film(0,2);
 }
 renderer.setAnimationLoop(animate);
 function show(el,kind,models,game,player=0){
  if(el===host&&kind==='reef'&&game&&models.length===figures.length){targets=game;return;}
  const style=el.dataset.ink?'ink':look;
  const hash=JSON.stringify([style,kind,kind==='reef'?game.mode:null,!!game?.field,player,models.map(m=>[m.species,m.gear,m.level])]);
  if(el===host&&hash===roster){targets=game;return;}
  seat=player;localPush=0;tracking={};selectedAt=performance.now();
  obs.disconnect();lastFrame=-100;host=el;mode=kind;spin=0;action=-Infinity;targets=game;drag=undefined;
  const hue=models[0].gear?.habitat===2?'#ff965a':pets[models[0].species].color;
  el.style.setProperty('--glow',hue);el.replaceChildren(canvas);
  if(hash!==roster){
   quality=mobile.matches||kind==='reef'?1:2;slow=samples=0;
   arrival=kind==='duel'&&!game?.log?.length?performance.now():-Infinity;
   roster=hash;disposeDecals(field);clearFX(field);
   field.clear();figures=[];marks=[];pulses=[];
   markers=kind==='reef'?eventMarkers(field):null;
   impacts=kind==='reef'?impactPool(field,player):null;
   objects=kind==='reef'?installations(field,game):null;
   landscape=kind==='reef'?skyline(field,game):null;
   models.forEach(({species,gear,level},i)=>{
    const ink=style==='ink';
    const f=ink?createDecal(field,species,gear||{},mode==='reef',level):paintedFighter(field,species,gear,level,mode==='reef',mode==='solo');
    if(ink)inkFloat(f,gear||{},level);
    f.tint=pets[species].color;
    if(kind!=='duel')f.keepsake=keepsake(field,f.form,f.floating);
    attachFX(field,f,f.tint,mode==='duel',i,mode==='reef'?player===i:undefined);figures.push(f);
    if(mode==='reef'){
     f.model.scale.setScalar(game.mode==='duel'?.638:.551);f.model.position.set(game.players[i].x,0,game.players[i].z);
     f.traitEffect=traitEffect(field,formOf(gear));
     f.energy=fighterEnergy(f,i,i===player);
     marks.push(ring(field,game.vault?teamColors[game.players[i].side]:i===player?'#c2ff42':['#ffe59c','#ff7184','#66c8ff','#da8aff'][i],.1,.84,i===player ? .084:.034));
     pulses.push(reachIndicator(field));
    }
   });
  }
  // A rematch can reuse its meshes, never its stride or old position.
  if(kind==='reef')for(const f of figures)f.track={};
  bounds=kind==='reef'?el.parentNode.querySelector('#playBounds'):null;
  flag=bounds&&el.parentNode.querySelector('#playerFlag');
  routeFlag=bounds&&el.parentNode.querySelector('#routeFlag');
  size();obs.observe(el);if(bounds)obs.observe(bounds);animate(performance.now());
 }
 return {show,animateMove:()=>{
  if(mode==='solo'&&host?.id==='champ'){
   // Clicking the fighter or pressing Enter replays its own introduction.
   selectedAt=performance.now();action=-Infinity;
   denSound('entrance',figures[0].form);
   return;
  }
  action=performance.now();arrival=-Infinity;
 }};
}
const pending=new WeakMap();
let activeHost;
export function display(el,kind,models,game,player){
 if(!el||el.dataset.fallback)return;
 activeHost=el;
 const style=el.dataset.ink?'ink':look;
 const assets=fighterSheets(models,style);
 if(!assets.length&&pending.has(el)){
  pending.delete(el);delete el.dataset.loading;
 }
 if(kind==='reef'&&style!=='ink'&&assets.some(a=>a.error||(!a.rig&&el.dataset.timeout))){
  el.dataset.ink='true';return display(el,kind,models,game,player);
 }
 const asset=assets.find(a=>a.error||!a.rig);
 if(asset?.error){el.dataset.fallback='true';return;}
 if(asset){
  // Live snapshots may advance during download. Only mount the latest frame.
  const ticket={kind,models,game,player,play:pending.get(el)?.play};
  const loading=pending.has(el);
  pending.set(el,ticket);
  if(loading)return;
  el.dataset.loading='true';
  asset.loading.then(()=>{
   const latest=pending.get(el);
   pending.delete(el);
   delete el.dataset.loading;
   if(el.isConnected&&latest&&el===activeHost){
    display(el,latest.kind,latest.models,latest.game,latest.player);
    if(latest.play)bounce();
   }
  });
  return;
 }
 try{engine??=boot();engine.show(el,kind,models,game,player);}
 catch(e){if(!el.dataset.fallback)console.warn('3D presentation unavailable.',e.message);el.dataset.fallback='true';}
}
export function bounce(){
 const ticket=pending.get(activeHost);
 if(ticket)ticket.play=true;
 else engine?.animateMove();
}
