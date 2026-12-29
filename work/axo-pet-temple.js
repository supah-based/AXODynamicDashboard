// Moon Gate • an engraved 3D stage, moving reflections and wind over the reef.
import * as T from './three.module.js';
import {surroundings} from './world.js';

const tau=2*Math.PI;
const mesh=(parent,geometry,material,x,y,z,w=1,h=w,d=w)=>{
 const m=new T.Mesh(geometry,material);parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m;
};
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
const brass=new T.MeshStandardMaterial({color:0xb97838,metalness:.78,roughness:.31});
const iron=new T.MeshStandardMaterial({color:0x18202d,metalness:.62,roughness:.4});
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const cylinder=new T.CylinderGeometry(1,1,1,128),cube=new T.BoxGeometry();
const cord=new T.CylinderGeometry(.018,.018,1,5);
const hot=light(0xffdf8b),mint=light(0x9bffe3);
const dir=new T.Vector3(),Y=new T.Vector3(0,1,0);
function line(parent,mat,a,b){
 const bar=new T.Mesh(cord,mat);parent.add(bar);
 bar.position.lerpVectors(a,b,.5);dir.subVectors(b,a);
 bar.scale.y=dir.length();bar.quaternion.setFromUnitVectors(Y,dir.normalize());
}
function radial(stops){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
 stops.forEach(([at,col])=>g.addColorStop(at,col));c.fillStyle=g;c.fillRect(0,0,128,128);
 return new T.CanvasTexture(canvas);
}
export const halo=radial([[0,'#fff'],[.11,'#ffffffaf'],[.35,'#ffffff46'],[.66,'#ffffff10'],[1,'#ffffff00']]);
export function glow(parent,tint,size,x,y,z,opacity=1){
 const s=new T.Sprite(new T.SpriteMaterial({map:halo,color:tint,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
 s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s;
}

// Render only the fighters from beneath the paving. Mirrors use a smaller
// linear target, so the floor roughness blurs small details at low cost.
function wetStone(root){
 const texture=new T.TextureLoader().load('/pet/floor.webp');
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 texture.repeat.set(.977,.977);texture.offset.set(.0115,.0115);
 const rt=new T.WebGLRenderTarget(1,1),vp=new T.Matrix4(),reflect=new T.PerspectiveCamera();
 const mirror={value:0},water={value:0},deck={value:0};
 const mat=new T.MeshStandardMaterial({map:texture,metalness:.32,roughness:.48,
  bumpMap:texture,bumpScale:.0045,roughnessMap:texture});
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{moonVP:{value:vp},floorMirror:{value:rt.texture},wet:mirror,flow:water,venue:deck});
  shader.vertexShader='varying vec3 stone;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n stone = (modelMatrix * vec4(transformed, 1.)).xyz;');
  shader.fragmentShader='varying vec3 stone; uniform mat4 moonVP; uniform sampler2D floorMirror; uniform float wet,flow,venue;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','float roughnessFactor = 0.32 + min(0.37, diffuseColor.g * 0.8);')
   .replace('#include <opaque_fragment>',`
    // Compress the specular hotspot without dimming the gilded motif.
    outgoingLight=totalDiffuse+totalSpecular/(1.+totalSpecular*8.);
    float jade = smoothstep(.05,.29,diffuseColor.g - diffuseColor.r);
    outgoingLight += vec3(.04,1.1,.85) * jade * (1.0+.12*sin(flow*2.0+stone.x));
    // Dim the centre, leaving moving light around the rim. Use the same
    // surface coordinates as the shrinking collider, even in wide rooms.
    if(venue>.5){
     vec2 local=(vMapUv-.5)*2.047;
     float d=length(local);
     float phase=atan(local.y,local.x+.00001);
     if(venue>1.5){
      vec2 p=stone.xz;
      float w=sin(.81*flow+p.x*1.25+p.y);
      vec2 bend=vec2(sin(p.y*1.83+w+flow*.51),cos(p.x*1.4+w-flow*.47));
      vec2 tide=sin(3.35*p+bend*1.52+flow*.47);
      float ray=1.-smoothstep(.0,.32,abs(tide.x+tide.y));
      outgoingLight*=vec3(.27,.75,1.08);
      outgoingLight+=vec3(.018,.28,.39)*(.09+(.09+.26*smoothstep(.15,.83,d))*ray);
      float fleck=pow(.5+.5*cos(phase*6.-flow*.94),7.);
      outgoingLight+=vec3(.12,.58,.98)*fleck*smoothstep(.76,.97,d);
     }else{
      outgoingLight*=vec3(.73,.65,.69);
      float sweep=.5+.5*sin(phase*3.+flow*1.45);
      float band=smoothstep(.812,.819,d)*(1.-smoothstep(.875,.879,d));
      float caution=smoothstep(-.1,.12,sin(phase*64.+d*35.));
      vec3 stripes=mix(vec3(.006,.011,.021),vec3(.65,.24,.028),caution);
      outgoingLight=mix(outgoingLight,stripes,band*.84);
      outgoingLight+=vec3(.68,.16,.012)*pow(sweep,6.)*smoothstep(.88,.975,d);
     }
    }
    if(wet>0.) {
     vec4 coord=moonVP*vec4(stone,1.);
     vec2 uv=coord.xy/coord.w*.5+.5;
     float noise=texture2D(map, vMapUv * .72 + .08).r;
     vec2 f=vec2(.002,.012)*(noise-.125);
     uv+=f*3.0;
     vec4 reflected=texture2D(floorMirror,uv)*.50;
     reflected+=.25*texture2D(floorMirror,uv+vec2(.002,.006));
     reflected+=.25*texture2D(floorMirror,uv-vec2(.002,.006));
     float glint=smoothstep(.86,1.,1.-abs(stone.x+.1*sin(stone.z*24.)+noise)*.09);
     outgoingLight+=vec3(.69,.33,.09)*glint*(.018+min(.11,noise*.35));
     float fade=smoothstep(0.,.04,min(uv.x,1.-uv.x))*smoothstep(0.,.05,min(uv.y,1.-uv.y));
     outgoingLight = outgoingLight*(1.-reflected.a*.4*fade)+reflected.rgb*fade*.29;
    }
    #include <opaque_fragment>
   `);
 };
 const face=mesh(root,new T.CircleGeometry(1,160),mat,0,.013,0);
 face.rotation.x=-Math.PI*.5;face.receiveShadow=true;
 const look=new T.Vector3();
 return {
  resize(w,h){rt.setSize(Math.min(720,Math.ceil(w*.62)),Math.min(460,Math.ceil(h*.62)));},
  update(renderer,scene,camera,world,t,enabled,venue){
   deck.value=venue==='tank'?2:venue==='launch'?1:0;
   water.value=t;mirror.value=enabled?1:0;
   if(!enabled)return;
   reflect.projectionMatrix.copy(camera.projectionMatrix);
   reflect.position.copy(camera.position);reflect.position.y=.026-reflect.position.y;
   camera.getWorldDirection(look);look.y=-look.y;reflect.lookAt(look.add(reflect.position));
   reflect.updateMatrixWorld();vp.multiplyMatrices(reflect.projectionMatrix,reflect.matrixWorldInverse);
   world.visible=false;renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(rt);
   try{renderer.render(scene,reflect);}
   finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=true;world.visible=true;}
  }
 };
}
function lanterns(world){
 const lamps=group(world);
 const flame=new T.CylinderGeometry(.144,.115,.427,8),cap=new T.CylinderGeometry(.109,.313,.165,4);
 const parts=[];
 for(const a of [-1,1]){
  let last;
  for(const [x,z,height,scale] of [[1.14,-4.58,.65,.76],[3.88,-3.12,.91,1],[4.62,-.69,1.17,1.24]]){
   const point=new T.Vector3(x*a,height*.38,z);
   if(last){
    for(let n=0;n<12;n++){
     const pos=t=>new T.Vector3().lerpVectors(last,point,t).addScaledVector(Y,-Math.sin(Math.PI*t)*.207);
     line(lamps,iron,pos(n/12),pos((n+1)/12));
     if(n%2)mesh(lamps,cube,brass,...pos(n/12).toArray(),.049,.076,.031).rotation.y=a*-.44;
    }
   }
   last=point;
   const l=group(lamps);l.position.set(a*x,height,z);l.scale.setScalar(scale);l.rotation.y=a*.27;
   mesh(l,cube,iron,0,-1.34,0,.225,2.4,.225);
   mesh(l,cube,brass,0,-.418,0,.285,.06,.285);
   mesh(l,cube,iron,0,-.319,0,.414,.126,.414);
   mesh(l,cube,brass,0,-.229,0,.448,.05,.448);
   mesh(l,flame,hot,0,0,0);
   for(const u of [-1,1])for(const v of [-1,1])mesh(l,cube,iron,.15*u,0,.15*v,.034,.45,.034);
   mesh(l,cap,iron,0,.299,0).rotation.y=.7854;
   mesh(l,cap,brass,0,.228,0,1.063,.17,1.063).rotation.y=.7854;
   mesh(l,new T.OctahedronGeometry(.086),hot,0,.423,0);
   parts.push(glow(l,0xff8424,2.01,0,0,.22,.85));
  }
 }
 // Fixed props share one instance buffer per geometry/material pair.
 const batches=new Map();lamps.updateMatrixWorld(true);
 lamps.traverse(m=>{
  if(!m.isMesh)return;
  const key=m.material.id+'/'+m.geometry.id;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(m);
 });
 for(const instances of batches.values()){
  if(instances.length<2)continue;
  const batch=new T.InstancedMesh(instances[0].geometry,instances[0].material,instances.length);
  instances.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);m.removeFromParent();});
  lamps.add(batch);
 }
 return {lamps,parts};
}
function wind(world){
 const count=82;
 const shape=new T.SphereGeometry(1,8,6),p=shape.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  p.setXYZ(i,x*(1+.29*y),y-.17*Math.exp(-32*x*x)*Math.max(y,0),z*.088+x*x*.48);
 }
 shape.computeVertexNormals();
 const petals=new T.InstancedMesh(shape,new T.MeshStandardMaterial({roughness:.63,emissive:0xfd4371,emissiveIntensity:.23,side:T.DoubleSide}),count);
 const m=new T.Object3D();petals.frustumCulled=false;world.add(petals);
 for(let i=0;i<count;i++)petals.setColorAt(i,new T.Color(i%3?0xff94af:0xffced1));
 const points=new T.BufferGeometry(),dots=[];
 for(let i=0;i<530;i++)dots.push(Math.sin(i*9.73)*12,Math.cos(i*.378)*6,Math.sin(i*.414)*7-5);
 points.setAttribute('position',new T.Float32BufferAttribute(dots,3));
 const dust=new T.Points(points,new T.PointsMaterial({color:'#ffbb57',map:halo,blending:T.AdditiveBlending,size:.13,transparent:true,depthWrite:false}));world.add(dust);
 return (t,mode)=>{
  dust.rotation.y=t*.021;dust.position.y=.47*Math.sin(t*.64);
  for(let i=0;i<count;i++){
   const k=i*95.126,z=Math.sin(k)*6-3,size=(i%7===0?1.27:.66)*(.027+.01*Math.cos(i));
   m.position.set((k+t*(.74+.28*Math.sin(i)))%17-8.5,5.6-(k+t*.52)%6+.21*Math.sin(t*2.1+i),z+.22*Math.sin(t+i));
   m.rotation.set(k+t*1.1,i+t*.943,t*1.3+k);m.scale.set(size,size*1.58,size);
   m.updateMatrix();petals.setMatrixAt(i,m.matrix);
  }
  petals.instanceMatrix.needsUpdate=true;petals.visible=mode!=='reef';
 };
}
// Floating anchors below the shrinking reef. Rings and crystals share the
// stage radius so the marked rim always coincides with the play boundary.
function anchors(world){
 const groupRoot=group(world);
 const quartz=new T.OctahedronGeometry(1);
 const facets=new T.MeshStandardMaterial({color:0x1dbf91,metalness:.45,roughness:.16,flatShading:true,emissive:0x0cf08b,emissiveIntensity:.3});
 const gems=new T.InstancedMesh(quartz,facets,36),sockets=new T.InstancedMesh(quartz,brass,12);
 const lamp=new T.InstancedMesh(quartz,mint,12);
 groupRoot.add(gems,sockets,lamp);
 const d=new T.Object3D();
 for(const a of [gems,sockets,lamp])a.frustumCulled=false;
 const place=(items,i,x,y,z,w,h,angle,tilt)=>{
  d.position.set(x,y,z);d.rotation.set(0,angle,tilt,'YXZ');d.scale.set(w,h,w);
  d.updateMatrix();items.setMatrixAt(i,d.matrix);
 };
 return (t,r,reef,stretch,venue)=>{
  groupRoot.visible=reef;if(!reef)return;
  groupRoot.scale.x=stretch;
  facets.color.setHex(venue==='tank'?0x128feb:venue==='launch'?0xfe6022:0x1dbf91);
  facets.emissive.setHex(venue==='tank'?0x0ae7ff:venue==='launch'?0xff8e15:0x0cf08b);
  for(let i=0;i<12;i++){
   const k=i*Math.PI/6+.2618,a=k+t*.012,x=Math.sin(a),z=Math.cos(a),e=r+.281;
   const y=-.334+.09*Math.sin(t*1.7+i*.917);
   place(sockets,i,e*x,y,e*z,.338,.427,a+.785,.08);
   place(lamp,i,e*x,y+.246,e*z,.167,.279,a+t,.012);
   for(let j=0;j<3;j++){
    const u=(j-1)*.172;
    place(gems,i*3+j,e*x+z*u,y-.222,e*z-x*u,j===1 ? .232:.16,(j===1 ? .864:.531)+.154*Math.cos(i+j),a+t*.23,u*1.062);
   }
  }
  for(const a of [gems,sockets,lamp])a.instanceMatrix.needsUpdate=true;
 };
}
// Wind-driven confetti in the stands or a trail of bubbles below the reef.
// Two instanced draws. Keep effects outside the collision area.
function atmosphere(parent){
 const groupRoot=group(parent),dummy=new T.Object3D();
 const flakes=new T.InstancedMesh(cube,new T.MeshBasicMaterial({toneMapped:false}),108);
 const pearls=new T.InstancedMesh(new T.SphereGeometry(1,10,8),
  new T.MeshPhongMaterial({color:0x77edff,specular:0xffffff,shininess:62,reflectivity:.7,
    transparent:true,opacity:.36,depthWrite:false}),108);
 for(let i=0;i<flakes.count;i++)flakes.setColorAt(i,new T.Color([0xffdb55,0xff7843,0xfb3c9c,0x86ff9e][i%4]));
 for(const part of [pearls,flakes]){part.frustumCulled=false;groupRoot.add(part);}
 return (t,venue)=>{
  const sea=venue==='tank';
  groupRoot.visible=sea||venue==='launch';
  if(!groupRoot.visible)return;
  pearls.visible=sea;flakes.visible=!sea;
  const particles=sea?pearls:flakes;
  for(let i=0;i<particles.count;i++){
   const k=i*47.4318,x=(i%2?1:-1)*(10.5+Math.cos(k)*2.1),f=(i*.417+t*(.07+.02*Math.sin(k)))%1;
   const size=(.07+.05*Math.sin(k*4))*Math.sin(f*Math.PI);
   dummy.position.set(x+Math.sin(k+f*10)*.47,sea?f*13-6:8-f*13,Math.sin(k*5)*5-1.6);
   dummy.rotation.set(t*3+k,t+k*2,k+t*4);
   dummy.scale.set(size,sea?size:size*.44,sea?size:.009);
   dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix);
  }
  particles.instanceMatrix.needsUpdate=true;
 };
}
// Printed enamel in the world. The hood, axolotl gills and eye highlights
// stay readable at small sizes. No extra image request or per-frame raster.
const labelQuad=new T.PlaneGeometry(1,1),printCache=new Map();
export function enamel(key,w,h,draw){
 if(printCache.has(key))return printCache.get(key);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');draw(ctx,w,h);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false,alphaTest:.39,side:T.DoubleSide});
 printCache.set(key,mat);return mat;
}
export function crest(ctx,x,y,r){
 ctx.save();ctx.translate(x,y);ctx.scale(r/100,r/100);
 const line='#070f18',lime='#bcff39';
 ctx.lineCap=ctx.lineJoin='round';
 const fill=(shape,color,border=line,w=4)=>{
  ctx.fillStyle=color;ctx.fill(shape);
  if(w){ctx.strokeStyle=border;ctx.lineWidth=w;ctx.stroke(shape);}
 };
 const egg=(x,y,w,h,c,b,t,a=0)=>{
  const p=new Path2D();p.ellipse(x,y,w,h,a,0,tau);fill(p,c,b,t);
 };
 fill(new Path2D('M-80 46 Q-91 -86 -5 -94 Q56 -96 78 2 L84 48 Q13 111 -80 46Z'),line,lime,7);
 egg(0,19,73,61,'#233342');
 for(const s of [-1,1]){
  ctx.save();ctx.scale(s,1);
  for(let i=0;i<3;i++){
   ctx.save();ctx.translate(48,16);ctx.rotate(i*.55-.49);
   fill(new Path2D('M-2 -10 L15 -18 Q45 -18 66 -39 L62 -21 L73 -26 Q66 8 24 11 L-5 17Z'),'#ff719b',line,5);
   fill(new Path2D('M1 -4 Q35 -5 54 -18 Q47 -4 9 10Z'),'#ffc1ba',line,0);
   ctx.restore();
  }
  ctx.restore();
 }
 egg(0,18,67,48,'#fff0c7',line,6);
 for(const s of [-1,1]){
  egg(s*33,16,16,21,line);
  egg(s*33,22,10,11,'#07cc8c',line,0);
  egg(s*32,15,7,10,line,line,0);
  egg(s*30-3,8,5,6,'#ffffff',line,0);
  egg(s*47,36,9,4,'#ff95a8',line,0);
 }
 ctx.strokeStyle=line;ctx.lineWidth=5;ctx.stroke(new Path2D('M-12 33 Q0 46 12 33'));
 ctx.restore();
}
export const mascot=()=>enamel('hood',384,256,c=>crest(c,192,132,124));
export function badge(parent,w,x,y,z){
 return mesh(parent,labelQuad,mascot(),x,y,z,w,w/1.5,1);
}
function pitLane(stage){
 // The two inlaid lanes scale with the ring even during sudden death.
 const art=enamel('pit-lane',1536,1536,(c,w,h)=>{
  c.translate(w/2,h/2);
  const arc=(r,angle,len,color,width)=>{
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,angle-len,angle+len);c.stroke();
  };
  for(let j=0;j<2;j++){
   c.rotate(Math.PI);
   arc(703,Math.PI/2,.84,'#091725',71);
   arc(744,Math.PI/2,.85,'#aeff36',5);
   arc(666,Math.PI/2,.83,'#758888',4);
   for(const side of [-1,1]){
    for(let i=0;i<22;i++){
     c.save();c.rotate(side*(.284+i*.024));
     c.fillStyle=i%6===0?'#64dfc7':i<4?'#b8ff44':'#30515d';
     c.transform(1,0,side*.37,1,-side*260,0);
     c.fillRect(-4,684,9,38);c.restore();
    }
   }
   c.save();c.translate(0,704);if(!j)c.rotate(Math.PI);c.scale(.71,1);crest(c,-114,2,47);
   c.font='italic 1000 88px Arial';c.fillStyle='#beff48';c.fillText('AXO',-41,31);
   c.restore();
  }
 });
 const print=mesh(stage,labelQuad,art,0,.022,0,2,2,1);print.rotation.x=-Math.PI*.5;
 return print;
}
// Moon Gate's tournament banners hang in the wings so the fighters and
// the sightline up the steps stay clear.
function gateFlags(root){
 const flag=enamel('gate-flag',256,512,c=>{
  c.fillStyle='#0a1a29';c.fill(new Path2D('M0 0H256V508L128 449L0 508Z'));
  c.strokeStyle='#c2fb55';c.lineWidth=8;
  c.stroke(new Path2D('M11 0V490L128 433L245 490V0 M11 38H245'));
  crest(c,128,165,94);
  c.fillStyle='#bcff47';c.font='italic 1000 77px Arial';c.textAlign='center';c.fillText('AXO',128,317);
  c.fillStyle='#ff84a9';
  for(let i=0;i<3;i++)c.fillRect(81+i*38,354,18,38);
 });
 const groupRoot=group(root);
 for(const s of [-1,1]){
  const rail=group(groupRoot);rail.position.set(s*5.38,2.97,-4.32);rail.rotation.y=-s*.32;
  mesh(rail,cube,brass,0,.04,0,1.58,.089,.092);
  mesh(rail,labelQuad,flag,0,-1.16,0,1.16,2.32,1);
 }
 return groupRoot;
}
export function temple(scene){
 const world=group(scene),stage=group(world),stone=wetStone(stage);
 mesh(stage,cylinder,iron,0,-.098,0,1,.215,1);
 mesh(stage,cylinder,brass,0,-.028,0,1.002,.012,1.002);
 mesh(stage,cylinder,brass,0,-.115,0,1.004,.012,1.004);
 mesh(stage,cylinder,mint,0,-.068,0,1.003,.009,1.003);
 const rim=mesh(stage,new T.TorusGeometry(1,.0065,6,144),light(0x99ffe0),0,.017,0);rim.rotation.x=Math.PI/2;
 const lane=pitLane(stage),flags=gateFlags(world);
 const {lamps,parts}=lanterns(world),gust=wind(world),drift=anchors(world),ambient=atmosphere(world),horizon=surroundings(world);
 return {world,resize:stone.resize,frame(renderer,camera,mode,radius,t,reflections,stretch=1,venue,skyline=false){
  const duel=mode==='duel',reef=mode==='reef';
  const r=reef?radius:duel?4.7:1.75;
  horizon(mode,venue,r,stretch,camera,t,skyline);
  if(venue==='whale')venue='tank';
  stage.visible=!skyline;lane.visible=reef;flags.visible=duel;
  flags.rotation.y=.013*Math.sin(t*1.86);
  stage.scale.set(r*stretch,1,r);
  rim.visible=reef;rim.material.color.setHex(radius<4.2?0xff6253:venue==='launch'?0xffc763:venue==='tank'?0x75edff:0x73ffe0);
  lamps.visible=duel;parts.forEach((s,i)=>s.material.opacity=.86+.094*Math.sin(t*3+i*8));
  gust(t,mode);drift(t,r,reef&&!skyline,stretch,venue);ambient(t,reef?venue:null);
  stone.update(renderer,scene,camera,world,t,duel&&reflections,venue);
 }};
}
