// Eighteen separately illustrated exposures per fighter. Only the UV rectangle
// changes between poses. Root motion, collisions, lighting and shadows stay
// in the 3D scene, on the same clock as the skinned rig.
import * as T from './three.module.js';
import {feet,region,wornParts,attachment,placement,slices,paintFitting} from './axo-pet-attachments.mjs';
import {sheetPath,formOf,pets,coats} from './battle.js';
import {growthRig,stageInfo} from './stages.js';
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
function materialFor(map,kind,stage){
 const light={value:new T.Color(pets[kind].color).lerp(new T.Color(stage.color),.34)};
 const power={value:new T.Vector3()},energyRim={value:new T.Color(0)};
 const spill={value:new T.Color(0)};
 const m=new T.MeshBasicMaterial({map,alphaTest:.32,side:T.DoubleSide,toneMapped:false});
 // Relight toward the centre of the arena. The alpha gradient isolates
 // the contour, leaving facial detail and the baked material highlights intact.
 m.onBeforeCompile=shader=>{
  shader.uniforms.affinity=light;
  shader.uniforms.beatLight=power;
  shader.uniforms.energyRim=energyRim;
  shader.uniforms.spillLight=spill;
  shader.fragmentShader='uniform vec3 spillLight; uniform vec3 energyRim; uniform vec3 affinity; uniform vec3 beatLight; varying vec2 localUV;\n'+shader.fragmentShader.replace(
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
   edge+=energyRim*(.89*max(rim,shade)+.11*smoothstep(.22,.96,abs(p.x)));
   vec3 bounce=affinity*(.043*glint+.17*hot)*side*(1.-.4*p.y);
   // Light the attacking paw and its facing outline. A diffuse response
   // based on the paint keeps dark eyes dark through the impact.
   float wrap=.22+.78*smoothstep(-.86,.94,p.x-.12*p.y);
   vec3 spill=spillLight*wrap*(.57*base+.31*max(rim,shade)+.028);
   diffuseColor.rgb=base*fill+edge+bounce+spill+vec3(.215,.055,.014)*impact;
   `);
  shader.vertexShader='varying vec2 localUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nlocalUV=uv;');
 };
 return {material:m,power,energyRim,spill};
}
// Build only one small cutout per design. The atlas and geometry stay
// immutable across fighters, mirrored opponents, rematches and replays.
const kitSheets=new Map(),cutouts=new Map();
function cutout(item,slot){
 if(cutouts.has(item))return cutouts.get(item);
 if(!kitSheets.has(item.sheet)){
  const tex=loader.load('/pet/kit-'+item.sheet+'.webp');
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  kitSheets.set(item.sheet,tex);
 }
 const map=kitSheets.get(item.sheet);
 const positions=[],uvs=[],indices=[];
 for(const [x,y,w,h,dx,dy,dw,dh] of slices(item,slot)){
  const n=positions.length/3;
  for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){
   positions.push(dx+dw*u,-dy-dh*v,0);
   uvs.push((x+w*u)/1254,1-(y+h*v)/1254);
  }
  indices.push(n,n+1,n+2,n,n+2,n+3);
 }
 const geometry=new T.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 const material=new T.MeshBasicMaterial({map,alphaTest:.38,side:T.DoubleSide,toneMapped:false});
 const template={geometry,material};
 cutouts.set(item,template);
 return template;
}
// The cat also borrows the same illustrated crown for its royal bow.
export function skyCrown(){
 const {geometry,material}=cutout(attachment({head:1},'head'),'head');
 return new T.Mesh(geometry,material);
}
function mountGear(card,gear,coat,level){
 const parts=[],hat=attachment(gear,'head');
 for(const [slot,item] of wornParts(gear,level)){
  const {geometry,material}=cutout(item,slot);
  // Cancel the crop scale before rotating. The parent's signed scale then
  // mirrors both the prop and the hand together, even on a mid-attack turn.
  const pivot=new T.Group(),prop=new T.Mesh(geometry,material);
  pivot.name=slot;
  pivot.add(prop);
  card.add(pivot);
  parts.push({pivot,prop,slot,item});
 }
 const floating=parts.some(part=>part.item.float);
 let x0,y0,w,h,growth;
 return {parts,floating,pose(index,crop,frame,rig){
  if(crop){
   growth=rig;
   x0=crop.x0;y0=crop.y0;w=crop.x1-x0;h=crop.y1-y0;
  }
  for(const {pivot,prop,slot,item} of parts){
   if(!crop&&!item.float)continue;
   const [x,y,angle]=placement(coat,index,slot,item,frame,hat);
   pivot.scale.set(1/w,1/h,1);
   pivot.position.set((x+index%3*512-x0)/w-.5,.5-((growth?growth.y(y):y)+(index%6>=3?512:0)-y0)/h,slot==='head'?.016:.024);
   prop.rotation.z=-angle*Math.PI/180;
  }
 }};
}
// Ink's hand-drawn canvas has no atlas sockets. Carry the very same
// overhead cutout in model space so the canvas edge cannot clip the art.
export function inkFloat(f,gear,level){
 const parts=wornParts(gear,level).filter(([,item])=>item.float);
 if(!parts.length)return;
 const props=parts.map(([slot,item])=>{
  const {geometry,material}=cutout(item,slot);
  const prop=new T.Mesh(geometry,material);
  prop.scale.setScalar(4.04/640);
  f.model.add(prop);
  return prop;
 });
 f.floating=true;
 const paint=f.paint;
 f.paint=(frame,state,face)=>{
  paint(frame,state,face);
  const a=frame*Math.PI/22;
  const lean=(state.strike||0)*.24-(state.wind||0)*.38;
  props.forEach((prop,i)=>{
   prop.position.set(Math.sign(f.card.scale.x)*lean,2.52+.68*i+.05*Math.sin(a)-.17*(state.wind||0),.02);
   prop.rotation.z=.035*Math.sin(a*2);
  });
 };
}
// Den, wardrobe and entrance poses use a two-part cutout anchored at
// the feet. Keep combat silhouettes and reach identical for every age.
function fitGrowth(geometry,rig,top,height){
 const {position,uv}=geometry.attributes;
 for(let row=0;row<3;row++){
  const y=row===0?top:row===1?rig.collar:top+height;
  for(let i=2*row;i<2*row+2;i++){
   position.setY(i,.5-(rig.y(y)-top)/height);
   uv.setY(i,1-(y-top)/height);
  }
 }
 position.needsUpdate=uv.needsUpdate=true;
 geometry.computeBoundingSphere();
}
export function paintedFighter(parent,kind,gear,level,small,solo=false){
 const form=formOf(gear),model=new T.Group(),anchor=new T.Group();
 const atlas=sheet(gear),maps=[atlas.rig.clone()];
 const stage=stageInfo({form,rank:level});
 const {material,power,energyRim,spill}=materialFor(maps[0],kind,stage);
 const junior=solo&&stage.age<3;
 const card=new T.Mesh(junior?new T.PlaneGeometry(1,1,1,2):plane,material);
 card.userData.growth=junior;
 const regalia=mountGear(card,gear,coats[form],level);
 // Reuse the illustrated grip even with no equipped weapon. It stays in
 // card space so the painted hand follows mirroring and the entire rig.
 const gripPoint=new T.Vector3();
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
   const crop=region(set,form,pose),{x0,x1,y0,y1}=crop;
   const growth=junior?growthRig(form,stage.rank,placement(coats[form],next,'head')[1],feet[set][form][pose]):null;
   if(growth)fitGrowth(card.geometry,growth,y0-(pose>=3?512:0),y1-y0);
   regalia.pose(next,crop,frame,growth);
   const [px,py]=placement(coats[form],next,'tool');
   gripPoint.set((px+pose%3*512-x0)/(x1-x0)-.5,.5-((growth?growth.y(py):py)+(pose>=3?512:0)-y0)/(y1-y0),.024);
   map.repeat.set((x1-x0)/1536,(y1-y0)/1024);
   map.offset.set(x0/1536,1-y1/1024);
   const bottom=feet[set][form][pose]+(pose>=3?512:0);
   card.position.y=(bottom-(y0+y1)/2)*size/512-(small?.91:1.021);
   card.position.x=0;card.scale.y=(y1-y0)*size/512;
   card.scale.x=(x1-x0)*size/512;
  }else if(regalia.floating)regalia.pose(next,null,frame);
  if(mirror)face=mirror;
  card.scale.x=Math.abs(card.scale.x)*face;
  power.value.set(Math.max(state.strike||0,state.wind||0,state.block||0),
   .7+.27*Math.sin(frame*.194+kind),state.hurt||0);
 }
 return {kind,form,model,shadow,card,anchor,energyRim,spill,paint,gripPoint,parts:regalia.parts,floating:regalia.floating,decal:true,painted:true,tint:pets[kind].color};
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
 const key=f.card.id+':'+index+':'+lift+':'+f.parts.map(p=>+!!p.prop.material.map.image).join('');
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
 ctx.save();
 const stacked=f.parts.filter(part=>part.item.float).length>1;
 const scale=stacked?.345:f.floating?.39:f.parts.length?.412:.52;
 ctx.translate(144,279-lift);
 ctx.scale(scale,scale);
 ctx.translate(-w/2-rect.x0, -bottom);
 ctx.drawImage(image,rect.x0,rect.y0,w,h,rect.x0,rect.y0,w,h);
 ctx.translate(pose%3*512,pose>=3?512:0);
 const hat=f.parts.find(part=>part.slot==='head')?.item;
 for(const {prop,slot,item} of f.parts){
  const sheet=prop.material.map.image;
  if(sheet)paintFitting(ctx,sheet,item,slot,placement(coats[f.form],index,slot,item,0,hat));
 }
 ctx.restore();
 slot.dataset.frame=key;
}
