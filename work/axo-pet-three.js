import * as T from './three.module.js';
import {pets} from './battle.js';
import {puppet,studio,disposeRig} from './model.js';
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
const mats=new Map();
function material(tint,glow=false){
 if(tint.isMaterial)return tint;
 const key=tint+String(glow);
 if(!mats.has(key))mats.set(key,glow?new T.MeshBasicMaterial({color:tint}):new T.MeshStandardMaterial({color:tint,roughness:.48,metalness:.06}));
 return mats.get(key);
}
const sphere=new T.SphereGeometry(1,24,16),gem=new T.OctahedronGeometry(1),circle=new T.CircleGeometry(1,64);
const cylinder=new T.CylinderGeometry(1,1,1,80),cube=new T.BoxGeometry();
const rings=new Map();
function mesh(parent,geo,tint,x,y,z,w=1,h=w,d=w){
 const a=new T.Mesh(geo,material(tint));a.position.set(x,y,z);a.scale.set(w,h,d);parent.add(a);return a;
}
const ball=(p,c,...v)=>mesh(p,sphere,c,...v);
function ring(p,c,y,r,w=.012){
 const key=w/r;
 if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,key,6,96));
 const a=mesh(p,rings.get(key),material(c,true),0,y,0,r);a.rotation.x=Math.PI/2;return a;
}
let deck;
function deckMaterial(){
 if(deck)return deck;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.translate(512,512);
 const grad=ctx.createRadialGradient(0,0,20,0,0,512);
 grad.addColorStop(0,'#506782');grad.addColorStop(.59,'#273d53');grad.addColorStop(.66,'#192739');grad.addColorStop(1,'#111a24');
 ctx.fillStyle=grad;ctx.fillRect(-512,-512,1024,1024);
 for(let i=0;i<144;i++){
  ctx.rotate(Math.PI/72);
  for(const [a,b,col] of [[125,440,'#96cccc38'],[334,335,'#3b586e'],[370,439,'#364654'],[445,451,'#bec9d0']]){
   ctx.beginPath();ctx.arc(0,0,a,.002,.041);ctx.arc(0,0,b,.041,.002,true);
   ctx.fillStyle=col;ctx.fill();
   if(i%6===0){ctx.strokeStyle='#090e1b';ctx.lineWidth=2;ctx.stroke();}
  }
  ctx.fillStyle=i%4?'#b0d7dc88':'#d5fff1';ctx.fillRect(355,0,i%4?7:19,3);
  if(i%9===0){ctx.fillStyle='#192635';ctx.fillRect(10,-1,431,2);}
 }
 for(let i=0;i<30000;i++){ctx.fillStyle=i%2?'#beeaff39':'#0a1a3160';ctx.fillRect(494*Math.sin(i*9.77),510*Math.sin(i*3.1),1,1);}
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 deck=new T.MeshStandardMaterial({map,metalness:.63,roughness:.38,bumpMap:map,bumpScale:.006});
 return deck;
}
function plinth(parent,r,hue){
 const q=group(parent);
 mesh(q,cylinder,'#0b2137',0,-.27,0,r,.5,r);
 mesh(q,cylinder,'#24445c',0,-.057,0,r*.98,.09,r*.98);
 mesh(q,cylinder,'#102137',0,-.01,0,r*.955,.03,r*.955);
 const face=mesh(q,circle,deckMaterial(),0,.012,0,r*.954);
 face.rotation.x=-Math.PI*.5;
 for(const k of [.63,.86,.968])ring(q,hue,.018,r*k,k===.968?.026:.006);
 ring(q,hue,-.29,r+.003,.038);
 for(let i=0;i<36;i++){
  const a=i/36*2*Math.PI;
  const tile=mesh(q,cube,material(i%3?'#3a657a':hue,true),Math.sin(a)*r*.91,.022,Math.cos(a)*r*.91,.025,.01,r*(i%3?.025:.063));tile.rotation.y=a;
 }
 return q;
}
const aura=document.createElement('canvas');aura.width=aura.height=128;
const pen=aura.getContext('2d'),rad=pen.createRadialGradient(64,64,0,64,64,64);
rad.addColorStop(0,'#ffffff');rad.addColorStop(.14,'#ffffffbc');rad.addColorStop(.42,'#ffffff3c');rad.addColorStop(1,'#ffffff00');
pen.fillStyle=rad;pen.fillRect(0,0,128,128);
const sparkMap=new T.CanvasTexture(aura);
function splash(parent,c){
 const m=new T.PointsMaterial({color:c,map:sparkMap,size:.22,blending:T.AdditiveBlending,transparent:true,opacity:.9,depthWrite:false});
 const g=new T.BufferGeometry(),dots=[];
 for(let i=0;i<42;i++){
  const phi=i*1.632,d=.65+.44*Math.sin(i*4.85);
  dots.push(Math.sin(phi)*d,Math.cos(phi)*d,.31*Math.cos(i));
 }
 g.setAttribute('position',new T.Float32BufferAttribute(dots,3));g.userData.temporary=true;
 const points=new T.Points(g,m);parent.add(points);
 return (x,y,z,progress)=>{
  points.visible=progress>0&&progress<1;
  if(!points.visible)return;
  points.position.set(x,y+.43*progress,z);
  points.rotation.z=progress*.4;
  points.scale.setScalar(.2+progress*1.15);m.opacity=(1-progress)**.55;
 };
}
let engine;
function boot(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio||1));
 const canvas=renderer.domElement,scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,140);
 studio(renderer,scene);
 const hemi=new T.HemisphereLight('#fff5ea','#9495b5',1.51);scene.add(hemi);
 const light=new T.DirectionalLight('#ffe3bf',2.55);light.position.set(-3,6,6);scene.add(light);
 const rim=new T.DirectionalLight('#5cffe7',6.9);rim.position.set(3,3,-4);scene.add(rim);
 const pink=new T.DirectionalLight('#ff88be',3.5);pink.position.set(-5,3,-4);scene.add(pink);
 const dust=new T.BufferGeometry(),dots=[];
 for(let i=0;i<420;i++)dots.push(Math.sin(i*7.7)*12,Math.cos(i*3.71)*8,Math.sin(i*.414)*8-6);
 dust.setAttribute('position',new T.Float32BufferAttribute(dots,3));
 const stars=new T.Points(dust,new T.PointsMaterial({color:'#fcf5ab',map:sparkMap,blending:T.AdditiveBlending,size:.096,transparent:true,opacity:.8,depthWrite:false}));scene.add(stars);
 const field=group(scene);
 let roster,impact='pulse';
 const flash=new T.PointLight('#8cffff',0,7);flash.position.set(0,1.3,1.1);scene.add(flash);
 let width,height,host,figures=[],mode,action=0,spin=0,drag,platform,targets,pulses=[],marks=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const size=()=>{
  if(!host?.isConnected)return;
  width=host.clientWidth;height=host.clientHeight;
  if(!width||!height)return;
  renderer.setSize(width,height,false);
  const free=mode==='reef',duel=mode==='duel';
  camera.aspect=width/height;
  camera.position.set(0,free?16:duel?3.68:2.5,free?16:duel?10:6.95);
  camera.lookAt(0,free?0:duel?1.5:1.54,0);
  camera.zoom=free?Math.min(1.16,camera.aspect*.99):duel?Math.min(1.16,camera.aspect*.69):Math.min(1.054,camera.aspect*.94);
  camera.updateProjectionMatrix();
 };
 const obs=new ResizeObserver(size);
 canvas.onpointerdown=e=>{if(mode!=='solo')return;canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
 canvas.onpointermove=e=>{if(drag!==undefined){spin+=(e.clientX-drag)*.014;drag=e.clientX;}};
 canvas.onpointercancel=canvas.onpointerup=()=>{drag=undefined;};
 let lastFrame=-100;
 const animate=time=>{
  if(!host?.isConnected||document.hidden)return;
  if(time-lastFrame<(mode==='reef'||time-action<900?12:30))return;
  lastFrame=time;
  const rect=host.getBoundingClientRect();
  if(rect.bottom<0||rect.top>innerHeight)return;
  const t=reduced.matches?0:time/1000;
  stars.rotation.y=t*.031;
  const progress=(time-action)/690,attack=!reduced.matches&&action&&progress<1?Math.sin(progress*Math.PI):0;
  flash.intensity=mode==='duel'?(impact==='burst'?21:9)*attack:0;
  figures.forEach((f,i)=>{
   const a=i===0?1:-1,k=t+i*3;
   f.tail.rotation.y=Math.sin(k*2)*.23;
   f.body.position.y=.02+Math.sin(k*2.6)*.024;
   f.head.rotation.z=Math.sin(k*1.56)*.055;
   f.head.rotation.y=Math.sin(k*.8)*.115;
   f.hands.forEach((arm,j)=>{
    arm.rotation.x=-(.28+.087*Math.sin(k*2+j)+attack*.99+(j===0 ? .12 : 0));
    arm.rotation.z=(j?1:-1)*(.217+Math.sin(k*2.15+j)*.11+attack*.39);
   });
   f.eyes.forEach(eye=>eye.scale.y=(k+2)%5<.13 ? .12 : 1);
   f.fins.forEach((fin,j)=>fin.rotation.z=(j?1:-1)*Math.sin(k*3.16)*.088);
   f.buddy.rotation.y=Math.sin(k*2)*.54;
   if(mode==='solo'){
    f.model.rotation.y=spin+Math.sin(t*.64)*.27;
    f.head.rotation.x=Math.sin(k*1.1)*.067;
    const wave=Math.pow(Math.max(0,Math.cos(k*.76)),10);
    f.hands[1].rotation.z+=wave*(1.67+.26*Math.sin(k*16));
    f.body.position.y+=attack*.32;f.fx(0,1.34,.9,progress);
   }else if(mode==='duel'){
    f.model.rotation.y=a*.59;
    const guarding=impact==='guard'&&!i;
    const strike=attack?Math.sin(Math.PI*Math.min(1,Math.max(0,progress*1.55-i*.55))):0;
    f.model.position.x=-a*1.98+a*strike*(guarding?-.12:.59);
    f.body.rotation.z=-a*strike*(guarding?-.21:.215);
    f.legs.forEach((leg,j)=>leg.rotation.x=(j?1:-1)*strike*.516);
    f.head.rotation.x=strike*.176;
    f.body.position.y+=strike*(guarding?-.08:.22);
    const shot=pulses[i];shot.visible=!!strike;
    shot.scale.setScalar(guarding ? .86:impact==='burst'&&!i ? .54:.226);
    shot.rotation.z=t*6;shot.rotation.x=t*3.1;
    shot.position.set(guarding?-1.27:-a*(1-(progress*1.55-i*.55)*2)*1.75,1.21+strike*.31,1.08);
    f.fx(a*1.14,1.65,1.2,attack?(progress-.27-i*.19)*1.96:0);
   }else{
    const x=targets.players[i],m=f.model;
    m.visible=x.lives>0;
    m.position.x+=(x.x-m.position.x)*.55;m.position.z+=(x.z-m.position.z)*.55;
    m.position.y=x.h;
    m.rotation.y=Math.atan2(x.vx,Math.abs(x.vz)+.12);
    f.body.rotation.z=x.stun ? .31 : 0;
    const running=Math.min(1,Math.hypot(x.vx,x.vz)*5);
    const stride=k*13;
    f.legs.forEach((leg,j)=>{
     const phase=stride+Math.PI*j;
     leg.rotation.x=Math.cos(phase)*.72*running+x.h*.27;
     leg.position.y=.356+Math.max(0,Math.sin(phase))*.157*running;
    });
    f.body.position.y+=Math.abs(Math.sin(stride))*.068*running;
    f.head.rotation.x=-.24+x.stun*.035;
    f.hands.forEach((arm,j)=>arm.rotation.x+=(j?1:-1)*Math.sin(t*13)*.6*running-(x.pulse>15 ? .78:0));
    f.fx(m.position.x,m.position.y+1,m.position.z+.45,m.visible&&!reduced.matches?(targets.frame-x.hitAt)/11:0);
    const ring=pulses[i];ring.visible=m.visible&&x.pulse>13;
    ring.position.copy(m.position);ring.position.y+=.21;
    ring.scale.setScalar(.5+2.25*(21-x.pulse)/8);
    marks[i].visible=m.visible;marks[i].position.set(m.position.x,.09,m.position.z);
   }
  });
  if(mode==='reef')platform.scale.setScalar(targets.radius/6);
  renderer.render(scene,camera);
 };
 renderer.setAnimationLoop(animate);
 function show(el,kind,models,game,player=0){
  if(el===host&&game){targets=game;return;}
  obs.disconnect();lastFrame=-100;host=el;mode=kind;spin=0;action=0;targets=game;
  const hash=JSON.stringify([kind,models.map(m=>[m.species,m.gear,m.level])]);
  if(hash===roster){el.style.setProperty('--glow',pets[models[0].species].color);el.replaceChildren(canvas);size();obs.observe(el);animate(performance.now());return;}
  roster=hash;disposeRig(field);
  field.traverse(obj=>{if(obj.isPoints)obj.material.dispose()});
  field.clear();figures=[];marks=[];pulses=[];
  const hue=models[0].gear?.habitat===2?'#ff965a':pets[models[0].species].color;
  el.style.setProperty('--glow',hue);el.replaceChildren(canvas);
  platform=plinth(field,mode==='reef'?6:mode==='solo'?1.68:4.03,hue);
  models.forEach(({species,gear,level},i)=>{
   const f=puppet(field,species,gear,level,mode==='reef');f.fx=splash(field,pets[species].color);figures.push(f);
   if(mode==='reef'){
    f.model.scale.setScalar(.529);f.model.position.set(game.players[i].x,0,game.players[i].z);
    marks.push(ring(field,i===player?'#c2ff42':['#ffe59c','#ff7184','#66c8ff','#da8aff'][i],.1,.84,i===player ? .084 : .034));
    pulses.push(ring(field,pets[species].color,.14,1,.054));
   }else pulses.push(mesh(field,gem,material(pets[species].color,true),0,1,0,.3));
   pulses[i].visible=false;
  });
  size();obs.observe(el);animate(performance.now());
 }
 return {show,animateMove:move=>{impact=move;action=performance.now();}};
}
export function display(el,kind,models,game,player){
 if(!el)return;
 try{engine??=boot();engine.show(el,kind,models,game,player);}
 catch(e){if(!el.dataset.fallback)console.warn('3D presentation unavailable.',e.message);el.dataset.fallback='true';}
}
export const bounce=move=>engine?.animateMove(move);
