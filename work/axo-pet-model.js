// AXO • layered companion rig. Each part is built in its own local frame.
// Keep eyes, hood, crest, tail, gill fans and hands articulated in the arena.
import * as T from './three.module.js';

const v=(...args)=>new T.Vector3(...args);
const tau=2*Math.PI;
function group(parent,x=0,y=0,z=0){
 const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}
function draw(parent,shape,material,x,y,z,w=1,h=w,d=w){
 const m=new T.Mesh(shape,material);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
function texture(size,paint){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');paint(ctx,size);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const seeded=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
const random=seeded(9128);
const woven=texture(256,(ctx,n)=>{
 ctx.fillStyle='#b8b8b8';ctx.fillRect(0,0,n,n);
 for(let i=0;i<256;i+=4)for(let j=0;j<256;j+=4){
  ctx.fillStyle=((i+j)%8?'#d9d9d9':'#8c8c8c');ctx.fillRect(i,j,3,2);
  ctx.fillStyle='rgba(255,255,255,'+random()*.43+')';ctx.fillRect(i+1,j+2,1,2);
 }
});
woven.wrapS=woven.wrapT=T.RepeatWrapping;woven.repeat.set(3,2);
const softShade=texture(256,(ctx,n)=>{
 const g=ctx.createRadialGradient(n/2,n/2,1,n/2,n/2,n*.5);
 g.addColorStop(0,'#00020aff');g.addColorStop(.42,'#01050edd');g.addColorStop(.82,'#02102150');g.addColorStop(1,'#02102100');ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
});
const stamp=texture(256,(ctx,n)=>{
 ctx.strokeStyle='#c8ff23';ctx.lineWidth=13;ctx.lineCap='round';ctx.translate(n/2,n/2);
 ctx.beginPath();ctx.ellipse(0,0,66,47,0,0,tau);ctx.stroke();
 for(const a of [-1,1]){
  ctx.fillStyle='#c8ff23';ctx.beginPath();ctx.arc(a*29,-6,8,0,tau);ctx.fill();
  for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(a*(i?58:71),26*i);ctx.lineTo(a*(i?91:105),53*i);ctx.stroke();}
 }
 ctx.beginPath();ctx.arc(0,-2,21,.58,2.54);ctx.stroke();
});
const eyeMap=texture(512,(c,n)=>{
 c.translate(n/2,n/2);
 const grad=c.createRadialGradient(0,-15,75,0,0,255);
 for(const [a,t] of [[0,'#041323'],[.19,'#12875b'],[.53,'#79ee4b'],[.8,'#0eb357'],[1,'#021829']])grad.addColorStop(a,t);
 c.fillStyle=grad;c.fillRect(-256,-256,512,512);
 for(let i=0;i<580;i++){
  c.rotate(.047);c.strokeStyle=i%3?'#00281355':'#f6ffcc66';c.lineWidth=random()*4;
  c.beginPath();c.moveTo(0,119+random()*55);c.lineTo(0,178+random()*67);c.stroke();
 }
 c.setTransform(1,0,0,1,0,0);const sh=c.createLinearGradient(0,0,0,n);sh.addColorStop(0,'#011324eb');sh.addColorStop(.75,'#021e1800');
 c.fillStyle=sh;c.fillRect(0,0,n,n);
});
const base=new T.SphereGeometry(1,36,26),small=new T.SphereGeometry(1,12,8),detail=new T.SphereGeometry(1,8,6);
const box=new T.BoxGeometry(1,1,1,4,4,4),corner=v(),normal=v();
for(let i=0;i<box.attributes.position.count;i++){
 const a=box.attributes.position;corner.fromBufferAttribute(a,i);normal.copy(corner);corner.clampScalar(-.35,.35);
 normal.sub(corner).normalize();corner.addScaledVector(normal,.15);a.setXYZ(i,corner.x,corner.y,corner.z);
 box.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z);
}
const oct=new T.OctahedronGeometry(1),plate=new T.PlaneGeometry(1,1),lens=new T.CircleGeometry(1,48);
const coatGeo=base.clone();
for(let i=0;i<coatGeo.attributes.position.count;i++){
 const p=coatGeo.attributes.position,x=p.getX(i),y=p.getY(i),z=p.getZ(i);
 const fold=.018*Math.sin(y*21+x*5)*Math.sin(z*3.1)+.013*Math.sin(y*38-z*6);
 p.setXYZ(i,x*(1+fold),y,z*(1+fold));
}
coatGeo.computeVertexNormals();
const standard=(color,roughness=.54,metalness=0,more={})=>new T.MeshStandardMaterial({color,roughness,metalness,...more});
const flat=color=>new T.MeshBasicMaterial({color});
const steel=standard('#596171',.28,.82),titanium=standard('#151925',.34,.66);
const leather=standard('#131626',.46,.22),midnight=standard('#090e1b',.72,.1);
const cream=standard('#ffdbab',.44,.0,{emissive:'#5c2514',emissiveIntensity:.14});
const tooth=standard('#fff8dc',.26),mouth=standard('#370f26'),tongue=standard('#ed7779');
const ivory=standard('#fff7e2',.24),pupil=standard('#01081a',.13,.14);
const iris=standard('#ffffff',.19,.04,{map:eyeMap,emissiveMap:eyeMap,emissive:'#ffffff',emissiveIntensity:.25});
const spec=flat('#fffefa'),stitch=standard('#e6faaa',.72),brass=standard('#ffa52f',.28,.58);
const clothing=standard('#282f40',.76,.04,{map:woven,bumpMap:woven,bumpScale:.0018});
const label=new T.MeshBasicMaterial({map:stamp,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const shade=new T.MeshBasicMaterial({map:softShade,transparent:true,depthWrite:false});
export const accents=['#36d9ff','#ffae38','#b7f91c','#bf8dff','#ff5287','#5cf7ba'];
const families=accents.map((tint,k)=>{
 const gills=['#ff9679','#ff886b','#f69582','#f6a1be','#ff7688','#ff989e'][k];
 const color=new T.Color(tint),map=texture(1024,(ctx,n)=>{
  ctx.fillStyle='#ffe1b9';ctx.fillRect(0,0,n,n);
  for(let i=0;i<12000;i++){
   ctx.fillStyle=i%3?'#d474572d':'#fff4d05a';ctx.beginPath();ctx.arc(random()*n,random()*n,random()*1.45,0,tau);ctx.fill();
  }
  for(let i=0;i<680;i++){
   ctx.fillStyle=i%4?'#d76f4d45':tint+'77';ctx.beginPath();
   ctx.ellipse(n*random(),n*(.24+random()*.31),.9+random()*3,1+random()*6,0,0,tau);ctx.fill();
  }
 });
 return {tint,skin:standard('#ffffff',.48,.01,{map,emissive:'#732e18',emissiveIntensity:.16,bumpMap:map,bumpScale:.0018}),
  gill:standard(gills,.43,0,{emissive:'#e52852',emissiveIntensity:.26}),
  feather:standard('#ff758c',.41,0,{emissive:'#f82f51',emissiveIntensity:.3}),
  edge:standard('#ffbb93',.3,0,{emissive:'#ff686a',emissiveIntensity:.19}),
  accent:standard(tint,.34,.18,{emissive:color,emissiveIntensity:.1}),
  fabric:standard(color.clone().multiplyScalar(.29),.72,.08,{map:woven,bumpMap:woven,bumpScale:.0025}),glow:flat(tint)};
});
const ball=(p,m,x,y,z,w,h=w,d=w)=>draw(p,Math.max(w,h,d)>.3?base:w<.045?detail:small,m,x,y,z,w,h,d);
const block=(parent,material,...args)=>draw(parent,box,material,...args);
function sweep(parent,m,points,r,count=18,edges=7,closed=false){
 const path=new T.CatmullRomCurve3(points.map(p=>v(...p)),closed);
 const geo=new T.TubeGeometry(path,count,1,edges,closed),position=geo.attributes.position;
 for(let j=0;j<=count;j++){
  const t=j/count,center=path.getPointAt(t),size=typeof r==='number'?r:r(t);
  for(let i=0;i<=edges;i++){
   const k=j*(edges+1)+i,x=v().fromBufferAttribute(position,k).sub(center).multiplyScalar(size).add(center);
   position.setXYZ(k,x.x,x.y,x.z);
  }
 }
 if(typeof r==='function')geo.computeVertexNormals();
 return draw(parent,geo,m,0,0,0);
}
function loop(p,m,rx,ry,r,center,zOffset=0){
 const points=Array.from({length:28},(_,i)=>{
  const t=i*tau/28;
  return [Math.cos(t)*rx,Math.sin(t)*ry,Math.sin(t)*zOffset];
 });
 const mesh=sweep(p,m,points,r,56,8,true);
 mesh.position.set(...center);return mesh;
}
function outfit(parent,m,positions){
 return sweep(parent,m,positions,.019,14,6);
}
function gillFan(root,side,palette,low){
 const {gill,feather,edge}=palette;
 const base=group(root,side*.8,-.028,.01);base.scale.x=side;
 for(const [n,[dy,bend,len]] of [[.79,.215,.82],[.096,.11,.99],[-.454,-.065,.801]].entries()){
  const pos=t=>[len*t,dy*t+bend*(t*t-t)*2.7,.14*t-.025*Math.sin(t*5)];
  const fan=group(base);
  sweep(fan,gill,[0,.2,.4,.6,.8,1].map(pos),t=>.115*(1-t*t)+.014,low?10:21,low?6:11);
  for(const a of [-1,1]){
   const total=low?7:19;
   for(let j=1;j<=total;j++){
    const t=.1+.84*j/total,[x,y,z]=pos(t),size=Math.sin(t*2.7+.23)*(.14+.034*Math.sin(j*3.7));
    const fin=ball(fan,j%4?feather:edge,x+.013,y+a*.117*(1-t*t),z-.023,.027,size,.026);
    fin.rotation.z=-a*(.22+t*.64)+dy*.55;
    if(!low)ball(fan,edge,x+.042,y+a*(.117*(1-t*t)+size*.81),z,.016,.028,.017);
   }
  }
  sweep(fan,edge,[.03,.22,.52,.78,.96].map(t=>{const [x,y,z]=pos(t);return [x,y,z+.118*(1-t*t)+.012];}),t=>.022*(1-t)+.003,12,5);
  ball(fan,edge,...pos(1),.023);
 }
 return base;
}
function face(head,palette,low){
 const {skin,gill}=palette;
 ball(head,skin,0,-.013,.177,1.005,.774,.819);
 ball(head,skin,0,-.212,.177,1.026,.573,.753);
 const eyes=[];
 for(const a of [-1,1]){
  const eye=group(head,a*.46,-.023,.836);eye.rotation.y=a*.356;eyes.push(eye);
  ball(eye,standardLid,0,.03,0,.264,.293,.094);
  ball(eye,ivory,0,0,.049,.252,.276,.127);
  const ir=group(eye,-a*.047,.001,.165);ir.rotation.y=-a*.247;
  ball(ir,midnight,0,0,-.018,.192,.224,.059);
  draw(ir,lens,iris,0,0,.04,.178,.209,1);
  ball(ir,pupil,0,.029,.047,.114,.147,.04);
  ball(ir,spec,-.064,.119,.087,.052,.054,.012);
  ball(ir,spec,.082,-.038,.082,.021,.023,.009);
  sweep(eye,leather,[[-.244,.087,.082],[-.155,.24,.086],[.01,.285,.081],[.177,.21,.092],[.244,.083,.086]],t=>.008+.017*Math.sin(Math.PI*t),14,5);
  const brow=group(head,a*.445,.301,.837);brow.rotation.y=a*.45;brow.rotation.z=.2*a;
  sweep(brow,standardLid,[[-.192,0,-.065],[0,.049,-.033],[.184,.011,-.065]],t=>.038*Math.sin(t*3.14),12);
  for(let i=0;i<(low?3:12);i++){
   const x=.587+i%4*.048+(i%2)*.011,y=-.29-Math.floor(i/4)*.042+.021*Math.sin(i);
   const z=.177+.753*Math.sqrt(Math.max(0,1-(x/1.026)**2-((y+.212)/.573)**2));
   ball(head,i%3?gill:edgeFreckle,a*x,y,z,.013+(i%3)*.008,.012+(i%3)*.005,.012);
  }
 }
 for(const a of [-1,1])ball(head,standardLid,.095*a,-.173,.978,.024,.032,.016).rotation.z=a*.55;
 // A sculpted smile with the lip following the cheek surface.
 const grin=new T.Shape();
 grin.moveTo(-.225,.059);grin.bezierCurveTo(-.102,.003,.078,.003,.225,.059);
 grin.bezierCurveTo(.152,-.159,-.157,-.159,-.225,.059);
 const lips=new T.ShapeGeometry(grin,16),pos=lips.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getY(i)*.391-pos.getX(i)**2*.38);
 draw(head,lips,mouth,0,-.347,.935);
 const pink=ball(head,tongue,0,-.413,.918,.106,.031,.009);pink.rotation.x=.37;
 for(const a of [-1,1])ball(head,tooth,a*.136,-.319,.946,.016,.018,.012);
 return eyes;
}
const standardLid=standard('#b96448',.67),edgeFreckle=standard('#ed8855');
function hood(head,m,gear,low){
 const {accent,fabric,glow}=m;
 const hood=group(head,0,.065,-.2);
 draw(hood,coatGeo,clothing,0,0,0,1.135,.986,1.058);
 for(const a of [-1,1]){
  const spine=[[.21*a,.772,.633],[.18*a,.964,.15],[.157*a,.967,-.226],[.152*a,.826,-.588],[.237*a,.356,-.962],[.296*a,-.108,-1.029]];
  sweep(hood,fabric,spine,.029);
  sweep(hood,glow,spine.map(([x,y,z])=>[x,y+.027,z]),.009);
 }
 // The inner binding sits behind the jaw and rises over the brow.
 const seam=[[0,-.83,.56],[-.64,-.724,.53],[-.996,-.352,.49],[-1.035,.162,.52],[-.814,.574,.686],[-.404,.724,.789],[0,.753,.81],[.404,.724,.789],[.814,.574,.686],[1.035,.162,.52],[.996,-.352,.49],[.64,-.724,.53]];
 sweep(hood,clothing,seam,(t)=>.116+.08*(1-Math.cos(t*tau))*.5,62,14,true);
 sweep(hood,midnight,seam.map(([x,y,z])=>[x*.99,y*.94,z+.133]),.048,58,8,true);
 sweep(hood,fabric,seam.map(([x,y,z])=>[x*.993,y*.943,z+.165]),.018,54,6,true);
 const path=new T.CatmullRomCurve3(seam.map(([x,y,z])=>v(x,y,z+.181)),true);
 if(!low)for(let i=0;i<66;i++){
  const t=i/66;
  const point=path.getPointAt(t),axis=path.getTangentAt(t);
  const thread=ball(hood,i%6?accent:stitch,point.x,point.y,point.z,.023,.006,.007);
  thread.rotation.z=Math.atan2(axis.y,axis.x);
 }
 for(const a of [-1,1]){
  const panel=group(hood,a*.803,.563,.593);
  panel.rotation.y=a*.785;panel.rotation.z=a*-.53;
  block(panel,midnight,0,0,0,.329,.279,.133);
  for(let i=0;i<3;i++)block(panel,i===1?glow:steel,0,.064*(i-1),.072,.2,.031,.023);
  sweep(hood,fabric,[[a*.808,.556,.578],[a*.764,.742,-.04],[a*.572,.534,-.705],[a*.403,.186,-.896]],.017);
 }
 const brand=group(hood,-.408,.787,1.005);
 brand.rotation.y=-.32;brand.rotation.x=-.35;
 draw(brand,plate,label,0,0,0,.322,.301,1);
 const lamp=group(hood,.072,.804,.93);lamp.rotation.x=-.14;
 block(lamp,steel,0,0,0,.397,.291,.153);
 block(lamp,midnight,0,0,.061,.346,.239,.103);
 ball(lamp,brass,0,0,.101,.118,.116,.067);
 ball(lamp,glow,0,0,.156,.095,.089,.047);
 ball(lamp,spec,0,.01,.198,.062,.056,.021);
 if(gear.head===1){
  for(const a of [-1,0,1])draw(hood,oct,a?brass:glow,a*.25,1.016,.428,.14,a ? .168 : .278,.105);
 }else if(gear.head===2){
  outfit(hood,steel,[[.54,.825,.52],[.58,1.21,.55]]);
  ball(hood,glow,.58,1.236,.55,.06);
 }
 if(gear.face){
  const tone=gear.face===1?accent:brass;
  for(const a of [-1,1]){
   const mask=group(head,a*.465,-.066,1.023);mask.rotation.y=a*.39;
   loop(mask,titanium,.328,.318,.053,[0,.02,0]);
   loop(mask,tone,.326,.318,.018,[0,.02,.048]);
   block(mask,leather,a*.328,.036,0,.133,.168,.135);
   block(mask,glow,a*.34,.036,.065,.09,.04,.026);
  }
  block(head,titanium,0,.033,1.153,.29,.12,.07);
  block(head,tone,0,.036,1.202,.146,.066,.028);
 }
}
function jacket(body,m,gear,level,legs){
 const {fabric,accent,glow}=m;
 draw(body,coatGeo,gear.body===2?fabric:clothing,0,.852,0,.617,.705,.467);
 const collar=loop(body,midnight,.531,.43,.105,[0,1.26,0]);collar.rotation.x=Math.PI*.5;
 const collarTrim=loop(body,gear.body===1?accent:leather,.584,.459,.048,[0,1.169,0]);collarTrim.rotation.x=Math.PI*.5;
 for(const a of [-1,1]){
  const leg=group(body,.302*a,.356,-.018);legs.push(leg);
  ball(leg,clothing,0,.012,0,.242,.356,.226);
  ball(leg,leather,0,-.188,.115,.267,.18,.37);
  block(leg,midnight,0,-.263,.132,.52,.139,.68);
  block(leg,accent,0,-.203,.422,.439,.076,.092);
  block(leg,steel,0,-.162,.431,.323,.064,.033);
  for(let j=0;j<3;j++)block(leg,accent,0,-.047*j,.309+j*.036,.237,.024,.044);
  // Double harnesses, cinches and waist pockets.
  const path=[[.465*a,1.26,.24],[.386*a,1.093,.393],[.32*a,.91,.44],[.209*a,.665,.483],[.18*a,.54,.442]];
  sweep(body,midnight,path,.091,22);
  for(const shift of [-1,1])sweep(body,fabric,path.map(([x,y,z])=>[x+shift*.056,y,z+.056]),.014);
  const latch=group(body,.331*a,.94,.523);latch.rotation.z=-a*.35;
  block(latch,steel,0,0,0,.195,.257,.059);
  block(latch,midnight,0,0,.037,.151,.208,.04);
  for(let k=-1;k<=1;k++)block(latch,k?accent:brass,0,k*.072,.065,.147,.025,.02);
  const pouch=group(body,a*.43,.574,.314);pouch.rotation.y=.72*a;
  block(pouch,leather,0,0,0,.276,.281,.17);
  block(pouch,clothing,0,.064,.073,.288,.147,.04);
  block(pouch,steel,0,.006,.11,.103,.086,.038);
  block(pouch,glow,0,.018,.137,.064,.02,.01);
 }
 block(body,leather,0,.858,.476,.106,.581,.042);
 for(let i=0;i<15;i++)block(body,i%4?steel:accent,(i%2 ? .014 : -.014),.61+i*.035,.507,.059,.012,.014);
 block(body,steel,0,.6,.514,.307,.215,.071);
 block(body,leather,0,.6,.548,.238,.16,.061);
 draw(body,oct,glow,0,.6,.59,.071,.071,.034);
 if(gear.charm||level>=3){
  loop(body,brass,.045,.054,.012,[.446,.916,.522]);
  block(body,brass,.456,.801,.52,.106,.167,.112);
  draw(body,gear.charm===2?small:oct,glow,.456,.808,.585,.057,.091,.041);
 }
 if(gear.back||level>=6){
  for(const a of [-1,1]){
   const wing=group(body,a*.49,.867,-.406);wing.rotation.z=-a*.79;
   for(let j=0;j<3;j++){
    const blade=group(wing,a*j*.118,.05-j*.15,0);
    block(blade,steel,0,.218,0,.122,.873,.178);
    block(blade,glow,0,.264,.098,.053,.736,.035);
    draw(blade,oct,gear.back===2?brass:accent,0,.719,0,.084,.187,.119);
   }
  }
 }
}
function arm(parent,a,m){
 const arm=group(parent,.523*a,1.111,0);
 const sleeve=group(arm);sleeve.scale.x=a;
 ball(sleeve,clothing,.061,-.19,0,.224,.36,.225);
 ball(sleeve,clothing,.058,-.394,.056,.192,.27,.198);
 for(const [t,h,c] of [[-.204,.06,m.fabric],[-.371,.077,leather],[-.456,.061,m.accent],[-.546,.095,midnight]]){
  const q=loop(sleeve,c,.185,.199,h*.55,[.055,t,.049]);q.rotation.x=1.38;
 }
 ball(sleeve,leather,.061,-.633,.131,.17,.176,.167);
 for(let i=0;i<3;i++)ball(sleeve,midnight,-.029+i*.088,-.739,.179,.062,.105,.093);
 ball(sleeve,leather,-.074,-.645,.217,.078,.115,.085).rotation.z=-.49;
 block(sleeve,m.accent,.193,-.613,.143,.066,.11,.155);
 return arm;
}
function tool(body,m,gear){
 const g=group(body,-.927,.916,.527);g.rotation.z=.51;
 sweep(g,steel,[[0,-.678,0],[0,.664,0]],.064);
 for(let i=0;i<7;i++)block(g,i%2?leather:brass,0,-.61+i*.093,0,.139,.075,.142);
 block(g,midnight,0,.539,0,.412,.303,.27);
 draw(g,oct,gear.tool===1?m.accent:brass,0,.751,0,.214,.313,.207);
 draw(g,oct,m.glow,0,.773,.085,.134,.251,.178);
}
// Batch fixed details of each bone together so the filaments and trim don't need
// one draw per stitch. Geometry is released when the roster or outfitting changes.
function batch(node){
 const staticMeshes=node.children.filter(m=>m.isMesh&&!m.material.transparent);
 const byMaterial=new Map();
 for(const m of staticMeshes){
  if(!byMaterial.has(m.material))byMaterial.set(m.material,[]);
  byMaterial.get(m.material).push(m);
 }
 for(const [mat,parts] of byMaterial){
  if(parts.length<2)continue;
  const count=parts.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  const c=parts.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count),0);
  const g=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(count*3),3),
   normals=new T.BufferAttribute(new Float32Array(count*3),3),uv=new T.BufferAttribute(new Float32Array(count*2),2);
  const indices=new (count>65535?Uint32Array:Uint16Array)(c),point=v(),normalMatrix=new T.Matrix3();
  let idx=0,p=0;
  for(const m of parts){
   m.updateMatrix();normalMatrix.getNormalMatrix(m.matrix);
   const {position,normal,uv:coords}=m.geometry.attributes;
   for(let j=0;j<position.count;j++){
    point.fromBufferAttribute(position,j).applyMatrix4(m.matrix);
    positions.setXYZ(p+j,point.x,point.y,point.z);
    point.fromBufferAttribute(normal,j).applyNormalMatrix(normalMatrix);
    normals.setXYZ(p+j,point.x,point.y,point.z);
    uv.setXY(p+j,coords.getX(j),coords.getY(j));
   }
   const index=m.geometry.index;
   for(let j=0;j<(index?.count||position.count);j++)indices[idx++]=p+(index?index.getX(j):j);
   p+=position.count;node.remove(m);
  }
  g.setAttribute('position',positions);g.setAttribute('normal',normals);g.setAttribute('uv',uv);
  g.setIndex(new T.BufferAttribute(indices,1));g.userData.temporary=true;node.add(new T.Mesh(g,mat));
 }
 for(const child of node.children)if(child.isGroup)batch(child);
}
export function disposeRig(root){
 root.traverse(o=>{const g=o.geometry;if(g&&(g.userData.temporary||g.type==='TubeGeometry'||g.type==='ShapeGeometry'))g.dispose();});
}
export function puppet(parent,kind,gear={},level=1,low=false){
 const m=families[kind],model=group(parent),body=group(model),head=group(body,0,1.975,.014);
 head.scale.setScalar(.94);
 const shadow=draw(model,plate,shade,0,.052,0,2.29,1.78,1);shadow.rotation.x=-Math.PI/2;
 const tail=group(body,0,.534,-.36);
 sweep(tail,m.skin,[[0,0,0],[.399,-.155,-.18],[.936,-.031,-.367],[1.155,.356,-.414],[1.171,.586,-.399]],t=>.213*(1-t*t)+.014,27,13);
 sweep(tail,m.gill,[[.278,.056,-.125],[.665,.059,-.298],[.881,.133,-.361],[1.006,.333,-.396],[1.157,.566,-.399]],t=>.076*Math.sin(t*3.13)+.02);
 const fins=[-1,1].map(a=>gillFan(head,a,m,low));
 const legs=[];jacket(body,m,gear,level,legs);
 const hands=[-1,1].map(a=>arm(body,a,m));
 const eyes=face(head,m,low);hood(head,m,gear,low);
 if(gear.tool)tool(body,m,gear);
 const buddy=group(body);
 if(gear.companion){
  const c=group(buddy,1.417,2.921,.091);
  ball(c,steel,0,0,0,.223);loop(c,m.accent,.214,.214,.017,[0,0,.031]);
  ball(c,midnight,0,0,.155,.157,.157,.084);ball(c,gear.companion===2?brass:m.glow,0,0,.224,.098,.098,.046);
  for(const a of [-1,1])block(c,m.accent,a*.217,0,.005,.062,.156,.186);
 }
 batch(model);
 return {model,body,head,tail,hands,legs,eyes,fins,buddy};
}
// Specular studio strips and cool skylight for the enamel, brass and wet skin.
export function studio(renderer,scene){
 const tex=texture(512,(c,n)=>{
  const grad=c.createLinearGradient(0,0,0,n);
  grad.addColorStop(0,'#7bd9fc');grad.addColorStop(.43,'#486ca0');grad.addColorStop(.55,'#151932');grad.addColorStop(1,'#ffb989');
  c.fillStyle=grad;c.fillRect(0,0,n,n);
  for(let i=0;i<5;i++){
   c.fillStyle=['#fffcec','#a7fbff','#ffffff','#ffd2ac','#d9fffa'][i];c.fillRect(32+95*i,68+21*i,i%2?25:51,i%2?180:76);
  }
 });
 tex.mapping=T.EquirectangularReflectionMapping;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
 scene.environment=tex;scene.environmentIntensity=.61;
}
