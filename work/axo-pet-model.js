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
const seamGrain=texture(256,(ctx,n)=>{
 ctx.fillStyle='#484a53';ctx.fillRect(0,0,n,n);
 for(let i=0;i<2500;i++){
  const x=random()*n,y=random()*n;
  ctx.fillStyle=i%4?'#d8b69736':'#1117234d';ctx.fillRect(x,y,random()*7,.8);
 }
});
seamGrain.wrapS=seamGrain.wrapT=T.RepeatWrapping;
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
// A controlled warm edge against the night sky keeps fine black fabric
// legible. Rose transmission approximates the light through the gill fronds.
function standard(color,roughness=.54,metalness=0,more={}){
 const mat=new T.MeshStandardMaterial({color,roughness,metalness,...more});
 if(metalness>.45){mat.bumpMap=seamGrain;mat.bumpScale=.0016;}
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float edge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   float warmth = smoothstep(-.8,.85,normal.x+normal.y*.68);
   outgoingLight += mix(vec3(.026,.22,.33),vec3(.76,.38,.085),warmth)*edge*(.5+.5*roughness);
   #include <opaque_fragment>
  `);
 };
 return mat;
}
const flat=color=>new T.MeshBasicMaterial({color});
const steel=standard('#596171',.28,.82),titanium=standard('#151925',.34,.66);
const leather=standard('#131626',.46,.22),midnight=standard('#090e1b',.72,.1);
const cream=standard('#ffdbab',.44,.0,{emissive:'#5c2514',emissiveIntensity:.14});
const tooth=standard('#fff8dc',.26),mouth=standard('#370f26'),tongue=standard('#ed7779');
const ivory=standard('#fff7e2',.24),pupil=standard('#01081a',.13,.14);
const iris=standard('#ffffff',.19,.04,{map:eyeMap,emissiveMap:eyeMap,emissive:'#ffffff',emissiveIntensity:.52});
const spec=flat('#fffefa'),stitch=standard('#e6faaa',.72),brass=standard('#ffa52f',.28,.58);
const clothing=standard('#333945',.68,.04,{map:woven,bumpMap:woven,bumpScale:.004});
const label=new T.MeshBasicMaterial({map:stamp,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
const shade=new T.MeshBasicMaterial({map:softShade,transparent:true,depthWrite:false});
export const accents=['#36d9ff','#ffae38','#b7f91c','#bf8dff','#ff5287','#5cf7ba'];
const families=accents.map((tint,k)=>{
 const gills=['#ff9679','#ff886b','#f69582','#f6a1be','#ff7688','#ff989e'][k];
 const color=new T.Color(tint),map=texture(1024,(ctx,n)=>{
  ctx.fillStyle='#ffdda9';ctx.fillRect(0,0,n,n);
  for(let i=0;i<12000;i++){
   ctx.fillStyle=i%3?'#d474572d':'#fff4d05a';ctx.beginPath();ctx.arc(random()*n,random()*n,random()*1.45,0,tau);ctx.fill();
  }
  for(let i=0;i<680;i++){
   ctx.fillStyle=i%4?'#d76f4d45':tint+'77';ctx.beginPath();
   ctx.ellipse(n*random(),n*(.24+random()*.31),.9+random()*3,1+random()*6,0,0,tau);ctx.fill();
  }
 });
 return {tint,skin:standard('#ffffff',.48,.01,{map,emissive:'#732e18',emissiveIntensity:.16,bumpMap:map,bumpScale:.0018}),
  gill:standard(gills,.39,0,{emissive:'#ff254c',emissiveIntensity:.18}),
  feather:standard('#f03976',.5,0,{emissive:'#ff1452',emissiveIntensity:.18}),
  edge:standard('#ffbb93',.3,0,{emissive:'#ff686a',emissiveIntensity:.19}),
  lining:standard(color.clone().multiplyScalar(.38),.67,.04,{map:woven,side:T.DoubleSide}),
  silk:standard(tint,.52,.06,{side:T.DoubleSide}),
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
const plume=new T.SphereGeometry(1,8,7);
for(let i=0;i<plume.attributes.position.count;i++){
 const p=plume.attributes.position,t=p.getY(i);
 p.setXYZ(i,p.getX(i)*(1-t*.37)+.46*t*t,t,p.getZ(i)+.69*t*t);
}
plume.computeVertexNormals();
function gillFan(root,side,palette,low){
 const {gill,feather,edge}=palette;
 const base=group(root,side*.894,.005,.006);base.scale.x=side;
 for(const [n,[dy,bend,len]] of [[.819,.21,.835],[.123,.164,1.016],[-.487,-.087,.833]].entries()){
  const pos=t=>[len*t,dy*t+bend*(t*t-t)*2.65,-.13*t+.129*Math.sin(t*4.3+n*.5)];
  const fan=group(base);
  sweep(fan,gill,[0,.2,.4,.6,.8,1].map(pos),t=>.117*(1-t*t)+.014,low?10:21,low?7:13);
  for(const a of [-1,1]){
   const total=low?8:21;
   for(let j=1;j<=total;j++){
    const t=.085+.88*j/total,[x,y,z]=pos(t),w=.117*(1-t*t);
    const size=Math.sin(t*2.83+.18)*(.148+.029*Math.sin(j*3.7));
    const angle=-a*(.52+t*.53)+Math.atan2(dy+bend*(2*t-1)*2.65,len);
    const fin=draw(fan,plume,j%5?feather:edge,x+.013,y+a*w,z-.014,.039,size,.041);
    fin.rotation.z=angle+(a<0?Math.PI:0);
    if(!low){
     const barb=draw(fan,plume,j%3?gill:edge,x+.036,y+a*w*.79,z+.049,.025,size*.954,.025);
     barb.rotation.z=fin.rotation.z+.11;
    }
   }
  }
  sweep(fan,edge,[.03,.22,.52,.78,.96].map(t=>{const [x,y,z]=pos(t);return [x,y,z+.118*(1-t*t)+.012];}),t=>.026*(1-t)+.003,14,5);
  ball(fan,edge,...pos(1),.023);
 }
 return base;
}
// Sculpt a continuous axolotl muzzle. The nose, cheeks, eyelids and lip
// share this surface so the expression holds up at three-quarter angles.
const cheek=(x,y)=>.142+.825*Math.sqrt(Math.max(0,1-(x/1.035)**2-((y+.015)/.783)**2));
const relief=(x,y)=>.118*Math.exp(-10*x*x-18*(y+.23)**2)
 +.117*Math.exp(-22*(Math.abs(x)-.54)**2-16*(y+.294)**2)
 -.057*Math.exp(-36*(Math.abs(x)-.458)**2-27*(y-.025)**2);
const surface=(x,y)=>cheek(x,y)+relief(x,y);
function sculptFace(segments,rows){
 const faceGeo=new T.SphereGeometry(1,segments,rows);
 const paintSkin=[];
 for(let i=0;i<faceGeo.attributes.position.count;i++){
  const p=faceGeo.attributes.position,x=p.getX(i)*1.035,y=p.getY(i)*.783-.015,z=p.getZ(i);
  p.setXYZ(i,x,y,.142+z*.825+(z>0?relief(x,y)*Math.min(z*3,1):0));
  const blush=Math.exp(-21*(Math.abs(x)-.59)**2-28*(y+.308)**2);
  const shadow=.28*Math.pow(Math.abs(y)*1.25,3)+.19*(1-z)+.16*Math.max(0,Math.min(1,(y-.382)*4));
  paintSkin.push(1-shadow*.34,1-.48*blush-shadow,1-.46*blush-shadow);
 }
 faceGeo.setAttribute('color',new T.Float32BufferAttribute(paintSkin,3));faceGeo.computeVertexNormals();
 return faceGeo;
}
const faceGeo=sculptFace(84,58),smallFaceGeo=sculptFace(28,21);
const faceMats=families.map(({skin})=>{const mat=skin.clone();mat.onBeforeCompile=skin.onBeforeCompile;mat.vertexColors=true;return mat;});
const dome=new T.SphereGeometry(1,38,28);
const eyeBlack=standard('#0b0c1a',.26,.14);
const browMat=standard('#66311e',.64);
function face(head,palette,low,battle){
 const {gill}=palette;
 draw(head,low?smallFaceGeo:faceGeo,faceMats[families.indexOf(palette)],0,0,0);
 const eyes=[];
 for(const a of [-1,1]){
  const eye=group(head,a*.456,-.033,.812);eye.rotation.y=a*.412;eyes.push(eye);
  eye.rotation.z=a*(battle ? .159:.042);
  draw(eye,dome,eyeBlack,0,.003,0,.27,.273,.101);
  draw(eye,dome,ivory,0,-.013,.028,.249,.253,.123);
  const ir=group(eye,-a*.029,-.009,.122);eye.userData.iris=ir;ir.rotation.y=-a*.176;
  draw(ir,dome,eyeBlack,0,0,-.008,.204,.233,.061);
  draw(ir,lens,iris,0,0,.054,.186,.216,1);
  draw(ir,dome,pupil,0,.043,.052,.125,.153,.045);
  ball(ir,spec,-.074,.133,.097,.048,.048,.013);
  ball(ir,spec,.095,-.047,.092,.02,.02,.008);
  sweep(ir,spec,[[-.093,-.145,.067],[-.016,-.176,.068],[.073,-.16,.065]],t=>.005*Math.sin(t*3.14),9,4);
  const edge=[[-.264,.081,.065],[-.171,.184,.11],[-.018,.243,.109],[.158,.236,.102],[.268,.096,.065]];
  const angle=battle ? .69:1;
  sweep(eye,eyeBlack,edge.map(([x,y,z])=>[x*a,y*angle,z]),t=>.003+.024*Math.sin(Math.PI*t),20,7);
  const curve=battle?[[.256,.155],[.374,.225],[.537,.309],[.67,.298]]:[[.266,.285],[.423,.355],[.553,.35],[.665,.295]];
  sweep(head,browMat,curve.map(([x,y])=>[a*x,y,surface(x,y)+.029]),t=>.006+.042*Math.pow(Math.sin(Math.PI*t),.55),18,8);
  for(let i=0;i<(low?4:18);i++){
   const x=.467+i%6*.052+.025*Math.sin(i),y=-.314-Math.floor(i/6)*.045+.026*Math.sin(i*3+.4);
   ball(head,i%5?edgeFreckle:gill,a*x,y,surface(x,y),.009+(i%3)*.008,.009+(i%3)*.004,.012);
  }
  for(const [x,y,r] of [[.28,.431,.027],[.35,.476,.016],[.23,.482,.017],[.734,-.195,.017]]){
   ball(head,palette.accent,a*x,y,surface(x,y),r,r*.86,r*.56);
  }
  ball(head,standardLid,.095*a,-.172,surface(.095,-.172),.022,.03,.016).rotation.z=a*.55;
 }
 const lip=Array.from({length:15},(_,j)=>{
  const x=(j-7)*.043,y=-.372+.085*Math.pow(x/.31,2)+.026*Math.cos(x*16)+(battle?x*.063:0);
  return [x,y,surface(x,y)+.009];
 });
 if(battle)sweep(head,mouth,lip,t=>.004+.015*Math.sin(t*Math.PI)**.39,35,7);
 if(!battle){
  const grin=new T.Shape();
  grin.moveTo(-.225,.059);grin.bezierCurveTo(-.102,.003,.078,.003,.225,.059);
  grin.bezierCurveTo(.152,-.159,-.157,-.159,-.225,.059);
  const lips=new T.ShapeGeometry(grin,16),pos=lips.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,surface(pos.getX(i),pos.getY(i)-.367)+.014);
  draw(head,lips,mouth,0,-.367,0);
  ball(head,tongue,0,-.417,surface(0,-.417)+.018,.092,.031,.011).rotation.x=.64;
 }
 if(!battle)for(const a of [-1,1])ball(head,tooth,a*.172,-.373,surface(.172,-.373)+.01,.018,.022,.014);
 return eyes;
}
const standardLid=standard('#b96448',.67),edgeFreckle=standard('#ed8855');
// Hood attachments use the silhouette language of the six AXO.pet lineages.
// Keep the crown, goggles and signal-band slots free for player equipment.
const enamel=standard('#f7dfb0',.26,.43);
const rose=standard('#fe5267',.36,.16);
const deep=standard('#112139',.25,.84);
function heraldry(head,m,kind,gear,low){
 const {glow,accent,fabric}=m;
 const base=group(head,0,0,-.2);
 for(const a of [-1,1]){
  const h=group(base,a*.876,.558,.808);h.rotation.y=.725*a;h.rotation.z=-.49*a;
  // A shaped casing with enamel inlay and a knurled edge.
  const metal=kind%2?brass:steel;
  block(h,deep,0,0,0,.343,.332,.131);
  block(h,metal,0,0,.069,.29,.26,.05);
  block(h,midnight,0,0,.102,.244,.22,.025);
  for(let i=0;i<3;i++)block(h,i===1?glow:accent,0,.061*(i-1),.124,.171,.031,.023);
  if(!low)for(const x of [-.133,.133])ball(h,enamel,x,.122,.103,.015);
  if(kind===0){
   // Paired cut sapphire fins with a bright edge and a brushed silver socket.
   for(let j=0;j<2;j++){
    const fin=group(h,a*(.001+.117*j),.125-.114*j,.082);
    fin.rotation.x=-.442;fin.rotation.z=a*(.119-.252*j);
    draw(fin,oct,steel,0,.142,0,.161,.313,.104);
    draw(fin,oct,accent,0,.194,.042,.132,.284,.091);
    draw(fin,oct,glow,0,.179,.104,.056,.212,.04);
    block(fin,enamel,0,.022,.031,.255,.041,.092);
   }
  }else if(kind===1){
   // Sun discs and curved, coral coloured solar flares along the hood.
   const shell=group(h,0,.071,.128);
   ball(shell,brass,0,0,0,.199,.199,.098);
   ball(shell,deep,0,0,.054,.167,.167,.092);
   loop(shell,rose,.124,.124,.021,[0,0,.119]);
   draw(shell,oct,glow,0,0,.152,.073,.106,.056);
   for(let j=0;j<3;j++){
    const x=(j*.127-.112)*a;
    const path=[[x,.137,.06],[x+.043*a,.289,.007],[x-.027*a,.482-j*.046,-.101],[x-.187*a,.63-j*.066,-.226]];
    sweep(h,j%2?brass:rose,path,t=>.082*(1-t*t)+.002,13,9);
    sweep(h,j%2?enamel:accent,path.map(([u,v,z],i)=>[u,v,z+.089-i*.025]),t=>.027*(1-t)+.003,12,5);
   }
  }else if(kind===2){
   const stalk=group(h,0,.112,-.04);stalk.rotation.z=a*.19;
   block(stalk,steel,0,.167,0,.079,.401,.097);
   block(stalk,glow,0,.163,.051,.035,.28,.05);
   loop(stalk,deep,.14,.14,.059,[0,.39,0]);
   loop(stalk,accent,.146,.146,.024,[0,.39,.061]);
   ball(stalk,glow,0,.39,.026,.076);
  }else if(kind===3){
   // A mechanical swept wing at each temple.
   for(let i=0;i<3;i++){
    const wing=group(h,.047*a,.135-.084*i,-.039-i*.086);
    wing.rotation.x=-.55-i*.279;
    block(wing,deep,0,.247,0,.114,.436,.118);
    block(wing,accent,0,.271,.039,.096,.406,.077);
    draw(wing,oct,glow,0,.496,0,.096,.15,.082);
   }
   draw(h,oct,brass,0,0,.121,.189,.238,.084);
   draw(h,oct,glow,0,0,.164,.125,.165,.087);
  }else if(kind===4){
   const flower=group(h,0,.016,.144);
   for(let i=0;i<6;i++){
    const k=group(flower);k.rotation.z=i*tau/6;
    draw(k,plume,i%2?rose:accent,0,.17,0,.092,.158,.046);
    draw(k,plume,enamel,0,.116,.044,.024,.094,.018);
   }
   ball(flower,brass,0,0,.052,.098);
   ball(flower,glow,0,0,.112,.061);
   sweep(h,brass,[[0,-.08,0],[.093*a,-.39,.141],[.096*a,-.621,.173]],.012);
   draw(h,oct,glow,.096*a,-.661,.173,.055,.176,.057);
  }else{
   // Twin jade crescents, inset into a dark mirrored housing.
   const path=[[0,.028,.132],[a*.219,.225,.091],[a*.19,.394,.033],[-a*.015,.553,-.022],[-a*.221,.546,-.08]];
   sweep(h,brass,path,t=>.093*Math.pow(1-t,.56)+.002,18,9);
   sweep(h,glow,path.map(([x,y,z])=>[x-.02*a,y,z+.04]),t=>.047*(1-t)+.003,15,7);
   draw(h,oct,glow,-a*.026,.293,.059,.069,.115,.049);
  }
  if(!low){
   // Wrap the technical seam along the side of the hood.
   const seam=[[a*.898,.457,.575],[a*.97,.213,.653],[a*1.04,-.051,.647],[a*.921,-.398,.664],[a*.67,-.637,.701]];
   sweep(base,metal,seam,.034);sweep(base,fabric,seam.map(([x,y,z])=>[x,y,z+.022]),.023);
  }
 }
 if(!gear.head&&kind===3){
  for(const a of [-1,0,1]){
   const k=group(head,a*.244,.854,.332);k.rotation.z=-a*.392;
   draw(k,oct,steel,0,.105,0,.17,a ? .154:.22,.146);
   draw(k,oct,accent,0,.176,.055,.123,a ? .126:.208,.122);
  }
 }
}
function hood(head,m,gear,low){
 heraldry(head,m,families.indexOf(m),gear,low);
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
 sweep(hood,fabric,seam.map(([x,y,z])=>[x*1.072,y*1.09,z+.151]),.019,56,8,true);
 if(!low)for(let i=0;i<52;i++){
  const phi=(i+.5)*tau/52;
  const x=.68*Math.sin(phi),y=.841+.042*Math.cos(phi);
  if(i>=12&&i<=39)continue;
  const z=.974-.268*x*x;
  const tack=block(hood,i%6?steel:brass,x,y-.234*x*x,z,.038,.015,.013);
  tack.rotation.y=x*.75;tack.rotation.z=-x*.59;
 }
 sweep(hood,fabric,seam.map(([x,y,z])=>[x*.993,y*.943,z+.165]),.018,54,6,true);
 const path=new T.CatmullRomCurve3(seam.map(([x,y,z])=>v(x,y,z+.181)),true);
 if(!low)for(let i=0;i<66;i++){
  const t=i/66;
  const point=path.getPointAt(t),axis=path.getTangentAt(t);
  const thread=ball(hood,i%6?accent:stitch,point.x,point.y,point.z,.023,.006,.007);
  thread.rotation.z=Math.atan2(axis.y,axis.x);
 }
 for(const a of [-1,1]){
  // The radios sit between the hood and gill roots, on an angled seam.
  const ear=group(hood,a*1.058,-.05,.404);ear.rotation.y=a*.981;
  ball(ear,leather,0,0,0,.252,.293,.154);
  loop(ear,steel,.222,.242,.043,[0,0,.081]);
  loop(ear,accent,.197,.218,.019,[0,0,.127]);
  ball(ear,titanium,0,0,.11,.182,.194,.085);
  loop(ear,brass,.097,.097,.016,[0,0,.18]);
  draw(ear,oct,glow,0,0,.196,.059,.084,.025);
  for(let j=0;j<3;j++)block(ear,glow,-a*.022+j*.035,-.229,.122,.014,.025,.02);
  const stripe=[[a*.975,.276,.488],[a*.954,.464,.291],[a*.823,.676,.064],[a*.508,.873,.12]];
  sweep(hood,fabric,stripe,.049,17);
  sweep(hood,accent,stripe.map(([x,y,z])=>[x,y+.034,z+.021]),.013);
  if(!low)for(let i=0;i<5;i++){
   const pin=block(hood,i===2?glow:brass,a*(.969-.041*i),.334+.065*i,.597+.039*i,.073,.028,.044);
   pin.rotation.z=-.49*a;pin.rotation.y=.72*a;
  }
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
   const mask=group(head,a*.465,-.033,1.064);mask.rotation.y=a*.39;
   loop(mask,titanium,.346,.348,.053,[0,.02,0]);
   loop(mask,tone,.344,.348,.018,[0,.02,.048]);
   block(mask,leather,a*.328,.036,0,.133,.168,.135);
   block(mask,glow,a*.34,.036,.065,.09,.04,.026);
  }
  block(head,titanium,0,.033,1.197,.29,.12,.07);
  block(head,tone,0,.036,1.246,.146,.066,.028);
 }
}
function jacket(body,m,gear,level,legs){
 const {fabric,accent,glow}=m;
 draw(body,coatGeo,gear.body===2?fabric:clothing,0,.852,0,.617,.705,.467);
 const collar=loop(body,midnight,.531,.43,.105,[0,1.26,0]);collar.rotation.x=Math.PI*.5;
 const collarTrim=loop(body,gear.body===1?accent:leather,.584,.459,.048,[0,1.169,0]);collarTrim.rotation.x=Math.PI*.5;
 for(const a of [-1,1]){
  const leg=group(body,.346*a,.356,-.018);legs.push(leg);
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
 const arm=group(parent,.548*a,1.123,.013);
 const sleeve=group(arm);sleeve.scale.x=a;
 draw(sleeve,coatGeo,clothing,.061,-.19,0,.245,.37,.242);
 draw(sleeve,coatGeo,m.fabric,.057,-.403,.073,.206,.263,.206);
 // Padded sleeve, cuff and articulated glove silhouette.
 const pad=group(sleeve,.265,-.144,.012);pad.rotation.z=.266;
 ball(pad,leather,0,0,0,.097,.234,.25);
 block(pad,steel,.057,0,.027,.088,.266,.31);
 for(let i=0;i<3;i++)block(pad,i===1?m.glow:midnight,.107,-.063+i*.061,.024,.016,.034,.206);
 for(const [t,h,c] of [[-.252,.054,m.accent],[-.395,.092,leather],[-.482,.057,brass],[-.553,.099,midnight]]){
  const q=loop(sleeve,c,.209,.204,h*.55,[.055,t,.062]);q.rotation.x=1.38;
 }
 ball(sleeve,leather,.061,-.663,.164,.203,.203,.206);
 const core=group(sleeve,.231,-.602,.18);core.rotation.y=1.22;
 block(core,steel,0,0,0,.29,.232,.088);
 block(core,titanium,0,0,.039,.249,.195,.073);
 draw(core,oct,m.glow,0,0,.097,.099,.063,.029);
 for(let i=0;i<3;i++){
  const x=-.048+i*.105;
  ball(sleeve,leather,x,-.762,.238,.079,.114,.095);
  ball(sleeve,cream,x,-.793,.276,.065,.09,.078);
  block(sleeve,m.accent,x,-.719,.307,.075,.043,.036);
 }
 ball(sleeve,cream,-.106,-.655,.289,.083,.129,.082).rotation.z=-.54;
 return arm;
}
// A lined collar and a pair of tapering tails catch the crosswind behind the fighter.
function scarf(body,m,battle){
 const knot=group(body,0,1.251,-.353);
 const band=loop(body,m.fabric,.548,.459,.113,[0,1.262,.022]);band.rotation.x=1.5;
 const trim=loop(body,m.accent,.593,.494,.024,[0,1.191,.023]);trim.rotation.x=1.51;
 block(body,brass,0,1.231,.549,.219,.172,.07).rotation.z=.785;
 draw(body,oct,m.glow,0,1.234,.598,.084,.082,.041);
 if(!battle)return knot;
 for(let j=0;j<2;j++){
  const sash=group(knot);sash.rotation.z=-.21+j*.43;
  const line=t=>[-.31-.91*t,-.04-.25*t+.15*Math.sin(t*6+j),-t*(1.22+j*.36)];
  const geo=new T.PlaneGeometry(1,1,18,2),p=geo.attributes.position;
  for(let k=0;k<p.count;k++){
   const t=p.getX(k)+.5,w=p.getY(k),[x,y,z]=line(t);
   p.setXYZ(k,x+.04*w,y+w*(.36-.19*t),z+.11*w);
  }
  geo.computeVertexNormals();geo.userData.temporary=true;
  const cloth=j?m.lining:m.silk;
  draw(sash,geo,cloth,0,0,0);
  sweep(sash,j?m.accent:brass,[0,.2,.4,.6,.8,1].map(t=>{const [x,y,z]=line(t);return [x,y+.14-.07*t,z+.059];}),.012);
 }
 return knot;
}
function tool(body,m,gear){
 const g=group(body,-.812,.962,-.422);g.rotation.z=.72;g.rotation.x=-.19;
 sweep(g,steel,[[0,-.678,0],[0,.664,0]],.064);
 for(let i=0;i<7;i++)block(g,i%2?leather:brass,0,-.61+i*.093,0,.139,.075,.142);
 block(g,midnight,0,.539,0,.412,.303,.27);
 draw(g,oct,gear.tool===1?m.accent:brass,0,.751,0,.214,.313,.207);
 draw(g,oct,m.glow,0,.773,.085,.134,.251,.178);
}
// Batch fixed details of each bone together so the filaments and trim don't need
// one draw per stitch. Geometry is released when the roster or outfitting changes.
// Weld the fixed parts into their nearest animated bone. While the rig is
// still in bind pose, bake each attachment transform exactly once.
const coarse=new Map([[box,new T.BoxGeometry()],[base,new T.SphereGeometry(1,17,12)],
 [coatGeo,new T.SphereGeometry(1,17,12)],[dome,new T.SphereGeometry(1,17,12)],
 [small,new T.SphereGeometry(1,8,6)],[detail,new T.SphereGeometry(1,6,4)]]);
function bake(root,bones,low){
 const flatten=node=>{
  for(const child of [...node.children]){
   if(low&&coarse.has(child.geometry))child.geometry=coarse.get(child.geometry);
   if(!child.isGroup)continue;
   flatten(child);
   if(bones.has(child))continue;
   child.updateMatrix();
   for(const part of [...child.children]){
    part.applyMatrix4(child.matrix);node.add(part);
   }
   child.removeFromParent();
  }
 };
 flatten(root);batch(root);
}
function batch(node){
 const staticMeshes=node.children.filter(m=>m.isMesh&&!m.material.transparent);
 const byMaterial=new Map();
 for(const m of staticMeshes){
  if(!byMaterial.has(m.material))byMaterial.set(m.material,[]);
  byMaterial.get(m.material).push(m);
 }
 for(const [mat,parts] of byMaterial){
  if(parts.length<2||mat.vertexColors)continue;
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
   const index=m.geometry.index,flip=m.matrix.determinant()<0;
   // Negative scales mirror both gloves. Preserve front-face winding.
   for(let j=0;j<(index?.count||position.count);j++){
    const u=flip?j+2-2*(j%3):j;
    indices[idx++]=p+(index?index.getX(u):u);
   }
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
export function puppet(parent,kind,gear={},level=1,low=false,battle=false){
 const m=families[kind],model=group(parent),body=group(model),head=group(body,0,2.073,.043);
 head.scale.setScalar(.899);
 const shadow=draw(parent,plate,shade,0,.035,0,2.67,1.84,1);shadow.rotation.x=-Math.PI/2;
 const tail=group(body,0,.534,-.36);
 sweep(tail,m.skin,[[0,0,0],[.399,-.155,-.18],[.936,-.031,-.367],[1.155,.356,-.414],[1.171,.586,-.399]],t=>.213*(1-t*t)+.014,27,13);
 sweep(tail,m.gill,[[.278,.056,-.125],[.665,.059,-.298],[.881,.133,-.361],[1.006,.333,-.396],[1.157,.566,-.399]],t=>.076*Math.sin(t*3.13)+.02);
 const fins=[-1,1].map(a=>gillFan(head,a,m,low));
 const legs=[];jacket(body,m,gear,level,legs);
 const hands=[-1,1].map(a=>arm(body,a,m));
 const eyes=face(head,m,low,battle);hood(head,m,gear,low);
 if(gear.tool)tool(body,m,gear);
 const cloth=scarf(body,m,battle),buddy=group(body);
 if(gear.companion){
  const c=group(buddy,1.525,2.801,-.054);
  ball(c,steel,0,0,0,.223);loop(c,m.accent,.214,.214,.017,[0,0,.031]);
  ball(c,midnight,0,0,.155,.157,.157,.084);ball(c,gear.companion===2?brass:m.glow,0,0,.224,.098,.098,.046);
  for(const a of [-1,1])block(c,m.accent,a*.217,0,.005,.062,.156,.186);
 }
 bake(body,new Set([head,tail,buddy,cloth,...eyes,...eyes.map(e=>e.userData.iris),...hands,...legs,...fins]),low);
 // Large masses provide a stable silhouette in the key-light shadow map.
 model.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.material.isMeshBasicMaterial)return;
  o.castShadow=[clothing,leather,midnight,m.fabric,m.skin,m.gill,faceMats[kind]].includes(o.material);
  o.receiveShadow=!low;
 });
 return {model,body,head,tail,hands,legs,eyes,fins,buddy,cloth,shadow};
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
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.945;
 scene.environment=tex;scene.environmentIntensity=.43;
}
