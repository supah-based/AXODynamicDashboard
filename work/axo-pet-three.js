import * as T from './three.module.js';
import {pets} from './battle.js';
import {puppet,studio,disposeRig,loadRunner,motion,standby,holdTool} from './model.js';
import {temple} from './temple.js';
import {playTurn,attachFX,clearFX} from './fx.js';

const rings=new Map(),paint=new Map();
function ring(p,c,y,r,w){
 const key=w/r;
 if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,key,6,96));
 if(!paint.has(c))paint.set(c,new T.MeshBasicMaterial({color:c,toneMapped:false}));
 const a=new T.Mesh(rings.get(key),paint.get(c));p.add(a);a.position.y=y;a.scale.setScalar(r);a.rotation.x=Math.PI/2;return a;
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
 const stage=temple(scene);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(pointer:coarse)');
 let width,height,host,figures=[],mode,action=-Infinity,spin=0,drag,targets,pulses=[],marks=[];
 let roster='',zoom=1,lastFrame=-100,quality=2,slow=0,samples=0,arrival=-Infinity;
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
  const free=mode==='reef',duel=mode==='duel';
  camera.aspect=width/height;
  camera.position.set(0,free?16:duel?3.09:2.36,free?16:duel?9.73:7.09);
  camera.lookAt(0,free?0:duel?1.52:1.614,0);
  zoom=free?Math.min(1.164,camera.aspect*.984):duel?Math.min(1.213,camera.aspect*.682):Math.min(1.054,camera.aspect*.94);
  camera.zoom=zoom;camera.updateProjectionMatrix();
 }
 const obs=new ResizeObserver(size);
 canvas.onpointerdown=e=>{if(mode!=='solo')return;canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
 canvas.onpointermove=e=>{if(drag!==undefined){spin+=(e.clientX-drag)*.014;drag=e.clientX;}};
 canvas.onpointercancel=canvas.onpointerup=()=>{drag=undefined;};
 function animate(time){
  if(!host?.isConnected||!width||!height||document.hidden)return;
  const duel=mode==='duel',live=mode==='reef',since=time-action;
  const moving=live||since<1330||drag!==undefined,dt=time-lastFrame;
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
  const t=reduced.matches?0:time/1000;
  const progress=reduced.matches?2:since/690;
  const attack=progress>=0&&progress<1?Math.sin(progress*Math.PI):0;
  figures.forEach((f,i)=>{
   const k=t+i*3;
   motion(f,k,reduced.matches);
   if(mode==='solo'){
    standby(f,t,spin,reduced.matches,attack);
    f.fx(0,1.34,.9,progress);
   }else if(live){
    const x=targets.players[i],m=f.model;
    m.visible=x.lives>0;
    const alpha=1-Math.pow(.5,Math.min(dt,390)/19);
    m.position.x+=(x.x-m.position.x)*alpha;m.position.z+=(x.z-m.position.z)*alpha;
    m.position.y=x.h;
    m.rotation.y=Math.atan2(x.vx,Math.abs(x.vz)+.12);
    f.body.rotation.z=x.stun ? .31:0;
    const running=Math.min(1,Math.hypot(x.vx,x.vz)*5);
    const stride=k*13;
    f.legs.forEach((leg,j)=>{
     const phase=stride+Math.PI*j;
     const lift=Math.max(0,Math.sin(phase))*running;
     leg.rotation.set(Math.cos(phase)*.65*running-.35-.5*lift-x.h*.3,0,(j?1:-1)*.177);
     f.knees[j].rotation.x=.53+.72*lift;
     f.feet[j].rotation.x=-.28-.31*lift;
    });
    f.hips.position.y+=Math.abs(Math.sin(stride))*.068*running;
    f.head.rotation.x=-.24+x.stun*.035;
    f.hands.forEach((arm,j)=>arm.rotation.x+=(j?1:-1)*Math.sin(t*13)*.6*running-(x.pulse>15 ? .78:0));
    f.fx(m.position.x,m.position.y+1,m.position.z+.45,m.visible&&!reduced.matches?(targets.frame-x.hitAt)/11:0);
    f.wake(x,m,k,reduced.matches);
    const ring=pulses[i];ring.visible=m.visible&&x.pulse>13;
    ring.position.copy(m.position);ring.position.y+=.21;
    ring.scale.setScalar(.5+2.25*(21-x.pulse)/8);
    marks[i].visible=m.visible;marks[i].position.set(m.position.x,.09,m.position.z);
    f.shadow.visible=m.visible;f.shadow.position.set(m.position.x,.049,m.position.z);
    f.shadow.scale.set(1.87+x.h*.55,1.36+x.h*.38,1);
   }
  });
  if(duel){
   const beat=reduced.matches?2:since/1260;
   const hit=playTurn(figures,flash,targets,t,beat,reduced.matches);
   const swing=beat>0&&beat<1?Math.sin(beat*Math.PI):0;
   // A gentle push-in on entering Moon Gate. A move takes priority immediately.
   const intro=reduced.matches?0:Math.pow(Math.max(0,1-(time-arrival)/1570),2.6);
   camera.position.set(.211*Math.sin(t*.279)+.59*swing-1.42*intro,
    3.015+.092*Math.sin(t*.411)+hit*.087+1.23*intro,9.73-.17*swing+1.33*intro);
   camera.lookAt(.033*Math.sin(t*.44),1.636+.124*swing-hit*.056,0);
  }else{
   flash.intensity=0;
   if(live){
    // Open up on the countdown. Keep the shrinking rim readable late game.
    const magnification=reduced.matches?1:1+.105*Math.max(0,6-targets.radius);
    if(camera.zoom!==zoom*magnification){camera.zoom=zoom*magnification;camera.updateProjectionMatrix();}
   }
  }
  figures.forEach(f=>holdTool(f,duel?f.strike:attack));
  stage.frame(renderer,camera,mode,targets?.radius||6,t,quality===2);
  renderer.render(scene,camera);
 }
 renderer.setAnimationLoop(animate);
 function show(el,kind,models,game,player=0){
  if(el===host&&kind==='reef'&&game){targets=game;return;}
  const hash=JSON.stringify([kind,player,models.map(m=>[m.species,m.gear,m.level])]);
  if(el===host&&hash===roster){targets=game;return;}
  obs.disconnect();lastFrame=-100;host=el;mode=kind;spin=0;action=-Infinity;targets=game;drag=undefined;
  const hue=models[0].gear?.habitat===2?'#ff965a':pets[models[0].species].color;
  el.style.setProperty('--glow',hue);el.replaceChildren(canvas);
  if(hash!==roster){
   quality=mobile.matches||kind==='reef'?1:2;slow=samples=0;
   arrival=kind==='duel'&&!game?.log?.length?performance.now():-Infinity;
   roster=hash;disposeRig(field);clearFX(field);
   field.clear();figures=[];marks=[];pulses=[];
   models.forEach(({species,gear,level},i)=>{
    const f=puppet(field,species,gear,level,mode==='reef');
    f.tint=pets[species].color;
    attachFX(field,f,f.tint,mode==='duel',i,mode==='reef'?player===i:undefined);figures.push(f);
    if(mode==='reef'){
     f.model.scale.setScalar(.529);f.model.position.set(game.players[i].x,0,game.players[i].z);
     marks.push(ring(field,i===player?'#c2ff42':['#ffe59c','#ff7184','#66c8ff','#da8aff'][i],.1,.84,i===player ? .084:.034));
     pulses.push(ring(field,pets[species].color,.14,1,.054));pulses[i].visible=false;
    }
   });
  }
  size();obs.observe(el);animate(performance.now());
 }
 return {show,animateMove:()=>{action=performance.now();arrival=-Infinity;}};
}
const pending=new WeakMap();
export function display(el,kind,models,game,player){
 if(!el||el.dataset.fallback)return;
 const asset=loadRunner(kind==='reef');
 if(asset.error){el.dataset.fallback='true';return;}
 if(!asset.rig){
  // Live snapshots may advance during download. Only mount the latest frame.
  const ticket={kind,models,game,player};
  const loading=pending.has(el);
  pending.set(el,ticket);
  if(loading)return;
  el.dataset.loading='true';
  asset.loading.then(()=>{
   const latest=pending.get(el);
   pending.delete(el);
   delete el.dataset.loading;
   if(el.isConnected&&latest)display(el,latest.kind,latest.models,latest.game,latest.player);
  });
  return;
 }
 try{engine??=boot();engine.show(el,kind,models,game,player);}
 catch(e){if(!el.dataset.fallback)console.warn('3D presentation unavailable.',e.message);el.dataset.fallback='true';}
}
export const bounce=()=>engine?.animateMove();
