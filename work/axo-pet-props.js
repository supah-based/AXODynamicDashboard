// Small hardware is batched per prop. Geometry and materials are shared by
// repeated instances and across rematches. The physics module owns all contact.
import * as T from './three.module.js';
import {powers} from './reef.js';
import {glow,badge} from './temple.js';

const tau=2*Math.PI,box=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,40);
const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.36});
const enamel=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const palette={iron:0x1e2839,edge:0x657785,brass:0xfa932c,light:0xffe98a};
const {iron,edge,brass}=palette;
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
const lit=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
function mesh(parent,geo,mat){
 const o=new T.Mesh(geo,mat);parent.add(o);return o;
}
export function batch(draw){
 const vertices=[],colors=[],normals=[];
 function add(shape,c,x,y,z,w,h,d,turn=0,tilt=0,roll=0){
  const piece=(shape.index?shape.toNonIndexed():shape.clone());
  piece.scale(w,h,d);piece.rotateX(tilt);piece.rotateZ(roll);piece.rotateY(turn);piece.translate(x,y,z);
  const a=piece.attributes,color=new T.Color(c);
  vertices.push(...a.position.array);normals.push(...a.normal.array);
  for(let i=0;i<a.position.count;i++)colors.push(color.r,color.g,color.b);
  piece.dispose();
 }
 const ring=(r,y,h,c)=>add(disc,c,0,y,0,r,h,r);
 const band=(n,r,y,w,h,d,c,lean=0)=>{
  for(let j=0;j<n;j++){
   const k=tau*j/n;
   add(box,Array.isArray(c)?c[j%c.length]:c,r*Math.sin(k),y,r*Math.cos(k),w,h,d,k,lean);
  }
 };
 draw(add,ring,band);
 const geo=new T.BufferGeometry();
 for(const [name,arr] of [['position',vertices],['normal',normals],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
 return geo;
}
const stud=new T.IcosahedronGeometry(1,0),stone=new T.OctahedronGeometry();
// Curved, strapped cargo lids and light leaking between the planks.
// Preserve the footprint, damage indicator and cutaway on every piece.
const chest=batch((add,ring,band)=>{
 ring(1.17,.026,.046,iron);
 band(12,1.132,.059,.203,.045,.093,0x9b6946);
 for(let i=0;i<3;i++)add(box,[0x723724,0x974126,0xbd5f30][i],0,.178+i*.18,0,1.56,.177,1.454);
 for(const y of [.109,.611])add(box,iron,0,y,0,1.658,.128,1.557);
 for(let j=0;j<7;j++){
  const q=(j-3)*Math.PI/7.6,dy=.407*Math.cos(q),dz=.716*Math.sin(q);
  const a=Math.atan2(.407*Math.sin(q),.716*Math.cos(q));
  add(box,j%2?0xa65228:0xca7138,0,.671+dy,dz,1.57,.097,.337,0,a);
  for(const s of [-1,1]){
   add(box,iron,s*.554,.731+dy,dz*1.042,.223,.118,.368,0,a);
   add(box,brass,s*.554,.771+dy,dz*1.069,.144,.09,.392,0,a);
   if(j%2)add(stud,0xffdb83,s*.554,.848+dy,dz*1.117,.048,.056,.046);
  }
 }
 for(const s of [-1,1]){
  add(disc,0x75351e,s*.75,.678,0,.402,.132,.717,0,0,Math.PI*.5);
  add(box,brass,s*.777,.454,0,.1,.76,.147);
  for(const z of [-1,1]){
   add(box,iron,s*.555,.427,z*.766,.23,.704,.08);
   add(box,brass,s*.555,.439,z*.812,.144,.754,.06);
   for(const y of [.2,.534])add(stud,0xffe795,s*.555,y,z*.861,.049,.044,.035);
  }
 }
 add(box,brass,0,.599,.803,.523,.513,.121,0,0,.785);
 add(box,0x252031,0,.599,.874,.412,.412,.083,0,0,.785);
 add(box,0x3c2330,0,1.122,0,.583,.119,.598,Math.PI/4);
});
const latch=batch(add=>{
 add(stone,0x83ffdd,0,.61,.931,.172,.181,.074);
 add(stone,0xffed94,0,1.195,0,.316,.158,.326);
 for(const s of [-1,1])add(box,0xffba57,0,.691,s*.743,1.64,.045,.043);
});
const lift=batch((add,ring,band)=>{
 ring(.73,.38,.75,iron);ring(.96,.105,.15,brass);band(12,.75,.47,.23,.7,.13,edge);
 ring(.96,.78,.13,iron);ring(1,.944,.2,brass);ring(.94,1.037,.074,iron);
 band(20,.84,1.08,.16,.022,.18,[brass,edge]);
 ring(.61,1.079,.024,0x455975);
 band(20,.961,.82,.081,.271,.068,iron);
 band(12,.747,.851,.14,.12,.171,brass);
 ring(.976,.213,.082,iron);
});
const top=batch((add,ring,band)=>{
 band(12,.889,.884,.3,.06,.12,0xffd376);
 band(18,.768,1.104,.181,.019,.057,[0xbaff47,0x93f4ce,0xed819f]);
});
const thruster=batch((add,ring,band)=>{
 ring(1,.05,.1,iron);ring(.94,.126,.06,edge);ring(.84,.16,.04,0x132732);
 band(16,.912,.16,.186,.076,.166,[iron,brass]);
 band(12,.596,.179,.077,.013,.162,0x337e66,.31);
 ring(.498,.181,.016,0x205045);
 ring(.455,.192,.019,0x162c34);
});
const arrow=batch((add,ring,band)=>{
 band(16,.736,.19,.235,.034,.07,0x7dffb4);
 for(const dz of [-.21,.163])for(const side of [-1,1])add(box,0x9bff54,side*.183,.21,dz,.493,.033,.131,side*.567);
});
const buoy=batch((add,ring,band)=>{
 ring(.78,.16,.32,iron);ring(.965,.36,.15,brass);ring(.99,.53,.2,0xe93153);
 ring(.95,.754,.21,iron);ring(.71,.84,.16,0xdb2052);ring(.53,.92,.064,0x501033);
 band(16,.93,.704,.162,.26,.15,[iron,edge],.36);
 band(16,.802,.879,.146,.069,.178,[iron,0xc13e49]);
 band(12,.766,.203,.087,.243,.113,edge);
 ring(.414,.956,.019,0x351228);
});
const danger=batch((add,ring,band)=>{
 band(16,.969,.49,.3,.092,.08,0xff5d64);
 for(const s of [-1,1])add(box,0xffded8,0,.977,0,.85,.025,.146,s*.7854);
});
const props={jet:[thruster,arrow],bumper:[buoy,danger],deck:[lift,top],crate:[chest,latch]};
const torus=new T.TorusGeometry(1,.052,8,36),burstMat=lit('#ffffbd');
const shadowTex=(()=>{
 const c=document.createElement('canvas');c.width=c.height=64;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
 g.addColorStop(0,'#000816cd');g.addColorStop(.51,'#0205148c');g.addColorStop(1,'#01051300');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
})();
const shadowPlane=new T.PlaneGeometry(1,1);
const shade=new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.9,depthWrite:false});
function shadow(parent,size){
 const o=mesh(parent,shadowPlane,shade);
 o.rotation.x=-Math.PI*.5;o.scale.setScalar(size);o.position.y=.044;return o;
}
// Suspended terraces can be crossed from below. Thin luminous rims and
// open space underneath show which surfaces can be landed on.
const ledge=batch((add,ring,band)=>{
 ring(.978,-.122,.18,iron);ring(.89,-.259,.16,edge);
 ring(.725,-.31,.119,iron);ring(.938,-.016,.031,0x366273);
 ring(.79,-.009,.033,0x173b4b);ring(.731,.009,.017,0x245364);
 ring(.551,.006,.02,0x123644);
 band(12,.646,.022,.035,.029,.167,0x44717f);
 band(24,.888,-.257,.082,.166,.101,[iron,edge]);
 band(8,.743,-.316,.133,.122,.128,brass);
 band(12,.87,-.015,.207,.04,.113,0x5ca29f);
 band(4,.95,-.14,.287,.28,.138,brass);
});
const neon=batch((add,ring,band)=>{
 band(30,.976,-.069,.183,.068,.063,0xbaff47);
 band(6,.608,.025,.225,.028,.052,0x65ece6);
 for(let i=0;i<2;i++)add(box,0xc0fff6,(i-.5)*.216,.024,0,.298,.032,.069,i?.622:-.622);
});
// The emissive trim marks the landing area. The projected column below
// shows its height, even when the foreground deck has become a cutaway.
const railTop=new T.CircleGeometry(.889,48);
const liftField=new T.CylinderGeometry(.68,.77,1,32,1,true);
const railTrim={
 reef:[0x072637,0x24e6c6],launch:[0x152340,0xffb94c],tank:[0x161b42,0x77dcff]
};
const smoked=[metal,enamel].map(mat=>{
 const m=mat.clone();m.transparent=true;m.opacity=.21;m.depthWrite=false;return m;
});
function railArt(raft,foot,venue){
 const [base,trim]=railTrim[venue]||railTrim.reef;
 const uniforms={base:{value:new T.Color(base)},trim:{value:new T.Color(trim)},
  time:{value:0},load:{value:0},cut:{value:0}};
 const material=(fragment,beam=false)=>{
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   blending:beam?T.AdditiveBlending:T.NormalBlending,
   vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float time,load,cut;
    uniform vec3 trim,base;varying vec2 v;
    void main(){
     ${fragment}
     #include <colorspace_fragment>
    }`
  });
  m.userData.element=true;
  return m;
 };
 const lid=mesh(raft,railTop,material(`
   vec2 p=v*2.-1.;
   float d=length(p);
   float a=atan(p.y,p.x+.00001);
   float circuit=smoothstep(.22,.92,cos(18.*a))*smoothstep(.77,.8,d)*(1.-smoothstep(.88,.9,d));
   float rim=smoothstep(.945,.965,d);
   float key=step(.49,cos(2.*a))*(1.-smoothstep(.006,.011+fwidth(d),abs(d-.666)));
   float glow=pow(max(0.,cos(time*1.52-2.*a)),6.);
   float crystal=abs(p.x)*1.31+abs(p.y);
   float glyph=1.-smoothstep(.04,.07,abs(crystal-.38));
   glyph+=.48*(1.-smoothstep(.135,.18,crystal));
   vec3 color=base*(.53+d*.61)+trim*(.022+glow*.048+load*.19);
   color+=trim*((.22+.42*glow)*circuit+glyph*.81+key*.52+rim*.78);
   gl_FragColor=vec4(color,1.-cut*.79);
 `));
 lid.rotation.x=-Math.PI*.5;lid.position.y=.044;
 const column=mesh(foot,liftField,material(`
   float h=clamp(v.y,0.,1.);
   float pulse=fract(h-time*.53);
   float lines=pow(max(0.,cos(v.x*75.39822)),8.);
   float gain=.021+.064*lines+.21*pow(h,6.)+.14*pow(1.-h,10.);
   gain+=.08*smoothstep(.945,.998,pulse);
   gl_FragColor=vec4(trim,gain*(.69+.38*load));
 `,true));
 return (height,t,occupied,behind)=>{
  uniforms.load.value=occupied?1:0;uniforms.cut.value=behind?1:0;uniforms.time.value=t;
  column.visible=!behind;
  column.scale.y=Math.max(.08,height-(height<1.5?.24:.389));
  column.position.y=column.scale.y*.5+.033;
 };
}
function terrace(root,venue,index){
 const foot=group(root),raft=group(root);
 shadow(foot,3.3);
 const parts=[mesh(raft,ledge,metal),mesh(raft,neon,enamel)];
 const art=railArt(raft,foot,venue);
 const plume=glow(raft,'#2ff9ff',1.64,0,-.31,0,.56);
 return (o,frame,t,still,players)=>{
  foot.position.set(o.x,0,o.z);raft.position.set(o.x,o.h,o.z);
  foot.scale.set(o.r,1,o.r);raft.scale.set(o.r,o.h<1.5?.6:1,o.r);
  // Project along the play camera's downward pitch. A platform far
  // behind the fighter cannot obscure them even if their X matches.
  const behind=players.some(p=>p.lives&&p.h<o.h-.31&&Math.abs(p.x-o.x)<o.r+.62&&
   Math.abs(o.z-p.z-.99*(o.h-p.h-.99))<o.r+.82);
  art(o.h,still?0:t,players.some(p=>p.lives&&p.deck===index),behind);
  parts[0].material=behind?smoked[0]:metal;parts[1].material=behind?smoked[1]:enamel;
  plume.material.opacity=behind?.06:.35+.17*Math.sin(t*5+o.z);
 };
}
function prop(parent,kind,venue,index){
 if(kind==='rail')return terrace(parent,venue,index);
 const root=group(parent),body=group(root),[a,b]=props[kind];
 const cover=[];
 if(kind==='deck')badge(body,1.54,0,1.117,0).rotation.x=-Math.PI*.5;
 const ground=shadow(root,3.54);mesh(body,a,metal);const light=mesh(body,b,enamel);
 const tint={crate:0xff990c,jet:0x5bfc97,deck:0xffb03d,bumper:0xef1647}[kind];
 const beam=glow(body,tint,2.38,0,kind==='jet'?.23:.8,.02,.4);
 const burst=mesh(root,torus,burstMat);burst.rotation.x=-Math.PI*.5;
 if(kind!=='jet')body.traverse(m=>{
  if(!m.isMesh)return;
  const bright=m.material,fade=bright.clone();
  fade.transparent=true;fade.opacity=.26;fade.depthWrite=false;fade.userData.element=true;
  cover.push({m,bright,fade});
 });
 return (o,frame,t,still,players)=>{
  const hides=cover.length&&players.some(p=>p.lives&&p.h<1.08&&p.z<o.z&&
   o.z-p.z<o.r+1.31&&Math.abs(p.x-o.x)<o.r+.57);
  for(const item of cover)item.m.material=hides?item.fade:item.bright;
  const since=frame-o.hit,act=!still&&since>=0&&since<13;
  const u=since/13,impact=act?Math.sin(u*Math.PI):0;
  burst.visible=act;
  if(act){burst.position.y=.13+u*(kind==='jet'?2:.65);burst.scale.setScalar(1+u);}
  body.visible=o.hp!==0;ground.visible=body.visible;
  root.position.set(o.x,.019,o.z);root.scale.set(o.r,1,o.r);
  body.rotation.z=impact*(kind==='crate'?.174:.064);
  body.rotation.y=kind==='bumper'?.27*Math.sin(t*2):kind==='crate'?-.17:0;
  body.scale.y=1+.184*impact-(o.hp===1?.26:0);
  light.visible=o.hp!==1;
  beam.material.opacity=hides?0:o.hp===1?.1:.32+.09*Math.sin(t*4.2)+impact*.58;
  if(kind==='jet')light.position.y=.084+.086*Math.sin(t*4.6)+impact*.52;
 };
}
function stamp(kind){
 const points={
  gas:[[-.02,.52],[-.37,-.065],[-.072,-.065],[-.2,-.54],[.38,.13],[.081,.13],[.27,.52]],
  pump:[[-.45,.04],[0,.49],[.45,.04],[.18,.04],[.18,-.44],[-.18,-.44],[-.18,.04]],
  heal:[[-.15,.42],[.15,.42],[.15,.15],[.42,.15],[.42,-.15],[.15,-.15],[.15,-.42],[-.15,-.42],[-.15,-.15],[-.42,-.15],[-.42,.15],[-.15,.15]],
  moon:[[-.48,-.16],[-.21,.38],[0,-.01],[.21,.38],[.48,-.16],[.27,-.16],[.27,-.389],[-.27,-.389],[-.27,-.16]],
  whale:[[0,.54],[.43,.04],[0,-.52],[-.43,.04]],
  refund:[[-.32,.32],[.36,.32],[.36,-.25],[.03,-.25],[.03,-.47],[-.45,-.16],[.03,.12],[.03,-.05],[.16,-.05],[.16,.11],[-.32,.11]],
  cover:[[0,.47],[-.406,.24],[-.34,-.16],[0,-.47],[.34,-.16],[.406,.24]]
 }[kind];
 const path=new T.Shape(points.map(p=>new T.Vector2(...p)));path.closePath();
 return new T.ExtrudeGeometry(path,{depth:.07,bevelSegments:2,bevelSize:.022,bevelThickness:.022});
}
const badges=Object.fromEntries(Object.entries(powers).map(([k,p])=>[k,{icon:stamp(k),mat:lit(p.color)}]));
const core=new T.CylinderGeometry(.565,.565,.135,32);
const dark=new T.MeshStandardMaterial({color:'#16203c',metalness:.6,roughness:.36});
const cut=new T.TorusGeometry(.44,.015,8,36),inner=lit('#667093');
const spark=new T.OctahedronGeometry(.065);
const rim=new T.TorusGeometry(.566,.042,8,36);
function drop(parent){
 const root=group(parent),body=group(root);
 shadow(root,1.65);
 const ring=mesh(root,torus,burstMat);ring.rotation.x=-Math.PI*.5;ring.position.y=.12;
 const beam=mesh(root,box,burstMat);
 const face=mesh(body,core,dark);face.rotation.x=Math.PI*.5;
 const edge=mesh(body,rim,burstMat);edge.position.z=.06;
 const bevel=mesh(body,cut,inner);bevel.position.z=.073;
 const motes=[mesh(root,spark,burstMat),mesh(root,spark,burstMat)];
 const badge=mesh(body,badges.gas.icon,burstMat);badge.position.z=.092;badge.scale.setScalar(.81);
 const glowFX=glow(root,0xffd370,2.6,0,.51,0,.52);
 return (d,frame,t,still)=>{
  root.visible=!!d;if(!d)return;
  const {mat,icon}=badges[d.kind];
  glowFX.material.color.copy(mat.color);
  badge.geometry=icon;ring.material=edge.material=badge.material=mat;
  const pulse=still?0:Math.sin(t*4.1+d.x);
  const fall=still?0:Math.min(1,Math.max(0,(d.ready-frame)/30));
  root.position.set(d.x,d.h||0,d.z);
  body.position.y=.82+pulse*.12+4.24*fall*fall;
  glowFX.position.y=body.position.y;
  beam.visible=fall>0;beam.material=mat;beam.scale.set(.037,body.position.y,.037);
  beam.position.y=body.position.y*.5;
  body.scale.setScalar(frame<d.ready?.58:d.until-frame<38&&!still?.83+.15*Math.sin(t*14):1);
  body.rotation.set(d.pad!=null?-.32:-.65,.44*pulse,.15*fall);
  motes.forEach((s,i)=>{
   const a=t*3+i*Math.PI;
   s.position.set(Math.sin(a)*.69,.75+Math.cos(a)*.44,Math.cos(a)*.47);
   s.scale.y=1.84;s.material=mat;
  });
  ring.scale.setScalar(.66+.055*pulse+.39*fall);
 };
}
// Each ribbon's centre follows the authoritative crossing plane, while
// only its crest moves visually. No effect can reach outside the circular rim.
function tide(parent){
 const root=group(parent),n=85;
 const pos=new T.BufferAttribute(new Float32Array(6*n),3);
 pos.setUsage(T.DynamicDrawUsage);
 const geo=new T.BufferGeometry(),indices=[];
 for(let i=0;i<n-1;i++){
  const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);
 }
 geo.setAttribute('position',pos);geo.setIndex(indices);geo.userData.temporary=true;
 const foam=new T.MeshBasicMaterial({color:'#d664ff',transparent:true,opacity:.73,side:T.DoubleSide,depthWrite:false,toneMapped:false});
 foam.userData.element=true;
 const ribbon=mesh(root,geo,foam);ribbon.frustumCulled=false;
 const bar=mesh(root,box,burstMat);
 const spray=new T.InstancedMesh(spark,enamelSpray,32);
 root.add(spray);spray.frustumCulled=false;
 const dummy=new T.Object3D();
 return (g,t,still)=>{
  const w=g.field.wave;
  root.visible=!!w;if(!w)return;
  const warning=w.age<0;
  const z=warning?w.z*.815:w.z;
  const width=Math.sqrt(Math.max(0,g.radius*g.radius-z*z))*g.stretch;
  const energy=warning?.34:1;
  root.position.set(0,.098,z);
  bar.scale.set(width*2,.031,.053);bar.position.y=.026;
  for(let i=0;i<n;i++){
   const k=i/(n-1),x=(k*2-1)*width;
   const crest=(.415+.16*Math.cos(k*48+t*5)+.095*Math.sin(k*114-t*3))*energy;
   const taper=Math.min(1,Math.min(k,1-k)*14);
   pos.setXYZ(2*i,x,.025,-.36*w.direction*taper);
   pos.setXYZ(2*i+1,x,crest*taper,.114*w.direction*taper);
  }
  pos.needsUpdate=true;
  spray.visible=!still;
  if(still)return;
  for(let i=0;i<32;i++){
   const k=(i+.5)/32,life=(i*.417+t*1.72)%1;
   dummy.position.set((k*2-1)*width,(.29+.57*4*life*(1-life))*energy,(.24-life*.42)*w.direction);
   dummy.rotation.x=life*6;dummy.scale.set(.74,1.52,1).multiplyScalar(Math.sin(life*Math.PI));
   dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix);
  }
  spray.instanceMatrix.needsUpdate=true;
 };
}
const enamelSpray=lit('#ffd4ff');
export function installations(parent,game){
 const sweep=!game.sky&&game.field?.venue==='reef'?tide(parent):null;
 const obstacles=game.field?.props.map((o,i)=>prop(parent,o.kind,game.field.venue,i))||[];
 const drops=game.field?Array.from({length:3},()=>drop(parent)):[];
 return (g,t,still)=>{
  if(!g.field)return;
  sweep?.(g,t,still);
  obstacles.forEach((f,i)=>f(g.field.props[i],g.frame,t,still,g.players));
  drops.forEach((f,i)=>f(g.field.drops[i],g.frame,t,still));
 };
}
