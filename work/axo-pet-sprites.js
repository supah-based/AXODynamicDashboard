// Eighteen separately illustrated exposures per fighter. Only the UV rectangle
// changes between poses. Root motion, collisions, lighting and shadows stay
// in the 3D scene, on the same clock as the skinned rig.
import * as T from './three.module.js';
import {sheetPath,formOf,pets} from './battle.js';
import {floor} from './decals.js';
import {exposure} from './animation.js';
const atlases=new Map(),loader=new T.TextureLoader();
const plane=new T.PlaneGeometry(1,1);
export function sheet(gear){
 const src=sheetPath(gear);
 if(!atlases.has(src)){
  const entry={};
  entry.loading=loader.loadAsync(src).then(tex=>{
   tex.colorSpace=T.SRGBColorSpace;
   tex.anisotropy=4;
   entry.rig=tex;
   // Play immediately. Each additional sheet can fail independently.
   const loadSet=key=>loader.loadAsync(src.replace('/arena-','/'+key+'-')).then(texture=>{
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;entry[key]=texture;
   }).catch(()=>{});
   entry.motionReady=Promise.all(['motion','action'].map(loadSet));
  }).catch(error=>{entry.error=error;});
  atlases.set(src,entry);
 }
 return atlases.get(src);
}
// Pixel baselines of the six poses. They share the same world foot position.
// Slightly different row breaks keep tall ears within their own frame.
const baselines=[
 [477,477,479,474,486,477],
 [478,470,480,451,481,479],
 [491,482,489,422,486,479],
 [484,481,478,417,486,485],
 [474,472,473,442,476,477],
 [488,489,488,472,486,490],[478,478,478,430,488,489],[491,482,491,473,500,491]
];
const motionFeet=[
 [478,470,474,453,480,478],[479,481,486,434,478,480],
 [491,473,486,401,468,480],[484,476,475,426,476,488],
 [474,464,467,413,470,470],
 [489,476,478,431,488,490],[480,473,472,421,476,489],[492,474,472,464,491,497]
];
const actionFeet=[
 [466,468,437,480,468,463],[464,462,433,474,464,479],
 [483,483,457,489,486,483],[484,484,470,488,482,477],
 [467,468,408,489,470,469],
 [471,468,442,482,470,481],[467,467,420,489,456,481],[479,472,438,498,456,460]
];
const feet=[baselines,motionFeet,actionFeet];
// Some long ears and one outstretched toe cross a 512 px cell boundary.
function region(sheet,form,pose){
 const lower=pose>=3,col=pose%3;
 let split=512,x0=col*512+1,x1=(col+1)*512-1;
 if(form===6){
  if(!lower&&sheet!==1&&col>0){
   if(col===1)x1-=16;else x0-=16;
  }
  split=sheet===1?492:sheet===0?497:492;
 }else if(form===7){
  split=sheet===2?486:501;
 }
 if(sheet===0){
  if(col===0&&(form===2||form===3))split=501;
  if(form===4&&!lower&&col===2)x0-=19;
  if(form===4&&!lower&&col===1)x1-=21;
  if(form===0&&lower&&col===1)x0-=9;
  if(form===0&&lower&&col===0)x1-=16;
 }else if(sheet===1){
  if(form===4&&col===0)split=496;
 }else{
  if(form===1&&col<2||form===4&&col===0)split=488;
  if(form===4&&!lower&&col===2)x0-=18;
  if(form===4&&!lower&&col===1)x1-=18;
 }
 return {x0,x1,y0:lower?split:1,y1:lower?1023:split-1};
}
function materialFor(map,kind){
 const light={value:new T.Color(pets[kind].color)};
 const power={value:new T.Vector3()};
 const m=new T.MeshBasicMaterial({map,alphaTest:.32,side:T.DoubleSide,toneMapped:false});
 // Relight toward the centre of the arena. The alpha gradient isolates
 // the contour, leaving facial detail and the baked material highlights intact.
 m.onBeforeCompile=shader=>{
  shader.uniforms.affinity=light;
  shader.uniforms.beatLight=power;
  shader.fragmentShader='uniform vec3 affinity; uniform vec3 beatLight; varying vec2 localUV;\n'+shader.fragmentShader.replace(
   '#include <map_fragment>',`
   #include <map_fragment>
   vec2 uv0=vMapUv;
   vec2 off=vec2(4./1536.,4./1024.);
   float rim=1.-min(texture2D(map,uv0+vec2(off.x,0.)).a,texture2D(map,uv0+vec2(0.,off.y)).a);
   vec2 p=localUV*2.-1.;
   float side=smoothstep(-.31,.92,p.x);
   float roundness=1.-smoothstep(.07,1.31,length(p));
   vec3 base=diffuseColor.rgb;
   float hot=beatLight.x;
   float glint=beatLight.y;
   float impact=beatLight.z;
   vec3 fill=vec3(.86,.91,1.05)+vec3(.149,.105,.004)*roundness;
   // A narrow two-tone edge keeps faces and gloves distinct against a
   // bright stage. Sample the neighbouring alpha in the same atlas cell.
   float shade=1.-min(texture2D(map,uv0-vec2(off.x,0.)).a,texture2D(map,uv0-vec2(0.,off.y)).a);
   base*=1.-.43*shade;
   vec3 edge=mix(affinity,vec3(.84,.96,1.),.24)*(.185+.38*hot)*rim*(.44+side);
   edge+=vec3(.37,.2,.073)*rim*smoothstep(-.4,.74,p.y);
   vec3 bounce=affinity*(.043*glint+.17*hot)*side*(1.-.4*p.y);
   diffuseColor.rgb=base*fill+edge+bounce+vec3(.215,.055,.014)*impact;
   `);
  shader.vertexShader='varying vec2 localUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nlocalUV=uv;');
 };
 return {material:m,power};
}
export function paintedFighter(parent,kind,gear,level,small){
 const form=formOf(gear),model=new T.Group(),anchor=new T.Group();
 const atlas=sheet(gear),maps=[atlas.rig.clone()];
 const {material,power}=materialFor(maps[0],kind);
 const card=new T.Mesh(plane,material);
 card.userData.decal=true;card.userData.poses=maps;
 const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({map:floor(),transparent:true,opacity:.85,depthWrite:false}));
 shadow.userData.contact=true;shadow.rotation.x=-Math.PI*.5;
 model.add(card,anchor);parent.add(model,shadow);
 let current=-1,face=1;
 const size=(small?3.53:3.47)*(form>=5?.93:1);
 function paint(frame,state,mirror){
  if(atlas.motion&&!maps[1])maps[1]=atlas.motion.clone();
  if(atlas.action&&!maps[2])maps[2]=atlas.action.clone();
  const next=exposure(state,kind,!!maps[1],!!maps[2]);
  if(next!==current){
   current=next;card.userData.exposure=next;
   const set=Math.floor(next/6),pose=next%6,map=maps[set];
   material.map=map;
   const {x0,x1,y0,y1}=region(set,form,pose);
   map.repeat.set((x1-x0)/1536,(y1-y0)/1024);
   map.offset.set(x0/1536,1-y1/1024);
   const bottom=feet[set][form][pose]+(pose>=3?512:0);
   card.position.y=(bottom-(y0+y1)/2)*size/512-(small?.91:1.021);
   card.position.x=0;card.scale.y=(y1-y0)*size/512;
   card.scale.x=(x1-x0)*size/512;
  }
  if(mirror)face=mirror;
  card.scale.x=Math.abs(card.scale.x)*face;
  power.value.set(Math.max(state.strike||0,state.wind||0,state.block||0),
   .7+.27*Math.sin(frame*.194+kind),state.hurt||0);
 }
 return {kind,form,model,shadow,card,anchor,paint,decal:true,painted:true,tint:pets[kind].color};
}

// Reuse the current hand-painted animation in the results dialog. No second
// WebGL renderer, art downloads, animation timer or independent victory loop.
export function portraitFrame(slot,f){
 const index=f.card.userData.exposure;
 if(index==null||slot.clientHeight===0)return;
 const page=Math.floor(index/6),pose=index%6;
 const image=f.card.material.map.image;
 if(!image)return;
 const lift=Math.round(32*(f.role?.y||0));
 const key=index+':'+lift;
 if(slot.dataset.frame===key)return;
 let layer=slot.querySelector('canvas');
 if(!layer){
  layer=document.createElement('canvas');
  layer.width=layer.height=288;
  slot.replaceChildren(layer);
 }
 const ctx=layer.getContext('2d');
 const rect=region(page,f.form,pose);
 const bottom=feet[page][f.form][pose]+(pose>=3?512:0);
 const w=rect.x1-rect.x0,h=rect.y1-rect.y0;
 ctx.clearRect(0,0,288,288);
 ctx.drawImage(image,rect.x0,rect.y0,w,h,144-w*.26,279-(bottom-rect.y0)*.52-lift,w*.52,h*.52);
 slot.dataset.frame=key;
}
