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
 for(const s of [-1,1]){
  add(box,0xffba57,0,.691,s*.743,1.64,.045,.043);
  add(stone,0xffe6a3,s*.171,.218,.818,.127,.064,.045);
 }
});
// One seal left. Wedge the lid open visually after the first hit.
const fracture=batch(add=>{
 add(box,0xffae46,0,.651,0,1.65,.095,1.673);
 add(box,0xfff9bd,0,.675,0,1.67,.032,1.681);
 add(stone,0xffdb56,0,.643,.93,.114,.161,.077);
 add(stone,0xffc359,0,1.195,0,.189,.096,.179);
 add(stone,0xfff9ba,0,.218,.818,.127,.064,.045);
 for(const s of [-1,1]){
  add(box,0xffbf57,.192,.728,s*.785,.068,.261,.083,0,0,.41);
  add(box,0xfff9ba,.24,.498,s*.826,.042,.28,.036,0,0,-.55);
  add(box,0xffd948,.114,.94,s*.58,.078,.09,.49,.5,s*.51);
  add(box,0xfff49e,-.097,1.122,s*.169,.073,.074,.47,-.5,s*.11);
 }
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
const torus=new T.TorusGeometry(1,.027,6,40),burstMat=lit('#ffffbd');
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
const dents=batch((add,ring,band)=>{
 band(24,.967,.044,.12,.031,.216,[0xff5869,0x78142f]);
 // A bumper redirects in all directions. Mark the inside of its rim.
 for(let i=0;i<8;i++){
  const theta=i*Math.PI/4;
  for(const s of [-1,1]){
   const x=s*.059*Math.cos(theta)+.722*Math.sin(theta);
   const z=.722*Math.cos(theta)-s*.059*Math.sin(theta);
   add(box,0xffd5a5,x,.864,z,.167,.031,.056,theta+s*.659);
  }
 }
});
const ejecta=lit('#fff1cd');
function splinters(root){
 const swarm=new T.InstancedMesh(box,ejecta,18),dummy=new T.Object3D();
 const flakes=[0xffae3a,0xfff791,0x743c2e,0x7afff4].map(c=>new T.Color(c));
 for(let i=0;i<swarm.count;i++)swarm.setColorAt(i,flakes[i%4]);
 swarm.frustumCulled=false;root.add(swarm);
 return (o,age,still)=>{
  swarm.visible=!still&&o.hp===0&&age>=0&&age<14;
  if(!swarm.visible)return;
  const u=age/14;
  for(let i=0;i<swarm.count;i++){
   const k=i*2.39996,r=.35+(1.05+i%4*.39)*u;
   dummy.position.set(r*Math.cos(k),.095+(1-u)*(.57+(3.42+i%5*.6)*u),r*Math.sin(k));
   dummy.rotation.set(3.43*u+k,k,5.9*u);
   dummy.scale.set(.088,.13+i%4*.05,.073).multiplyScalar(1-u*u);
   dummy.updateMatrix();swarm.setMatrixAt(i,dummy.matrix);
  }
  swarm.instanceMatrix.needsUpdate=true;
 };
}
// Scrolling tracer lines project from the active jump pad. The jet expands
// with its own contact tick, independent of other players touching the pad.
function draft(root){
 const uniforms={time:{value:0},heat:{value:0}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform float time,heat;
   void main(){
    float phase=st.y-time*1.52;
    float veins=pow(max(0.,cos(st.x*75.3982)),12.);
    float rise=smoothstep(.35,1.,fract(phase+sin(st.x*18.84955)));
    float band=smoothstep(.91,.995,fract(phase));
    float glow=.095+veins*rise*.84+.32*band+.27*heat;
    gl_FragColor=vec4(mix(vec3(.03,1.,.43),vec3(.82,1.,.54),veins),glow*(1.-st.y));
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 const air=mesh(root,liftField,mat);
 return (t,impact)=>{
  air.scale.y=.74+impact*1.83;
  air.position.y=.2+air.scale.y*.5;
  uniforms.time.value=t;uniforms.heat.value=impact;
 };
}
function prop(parent,kind,venue,index){
 if(kind==='rail')return terrace(parent,venue,index);
 const root=group(parent),body=group(root),[a,b]=props[kind];
 const cover=[];
 if(kind==='deck')badge(body,1.54,0,1.117,0).rotation.x=-Math.PI*.5;
 const ground=shadow(root,3.54);mesh(body,a,metal);const light=mesh(body,b,enamel);
 const cracks=kind==='crate'?mesh(body,fracture,enamel):null;
 const shards=cracks?splinters(root):null;
 const bumper=kind==='bumper'?mesh(body,dents,enamel):null;
 const vent=kind==='jet'?draft(root):null;
 const tint={crate:0xff990c,jet:0x5bfc97,deck:0xffb03d,bumper:0xef1647}[kind];
 const beam=glow(body,tint,2.38,0,kind==='jet'?.23:.8,.02,.4);
 const burst=mesh(root,torus,lit(tint));burst.rotation.x=-Math.PI*.5;
 burst.material.transparent=true;burst.material.depthWrite=false;
 burst.material.userData.element=true;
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
  if(act){
   burst.material.opacity=.93*(1-u*u);
   burst.position.y=.13+u*(vent?2.36:.65);
   burst.scale.setScalar(1+u*(vent?.42:.87));
  }
  body.visible=o.hp!==0;ground.visible=body.visible;
  root.position.set(o.x,.019,o.z);root.scale.set(o.r,1,o.r);
  body.rotation.z=impact*(cracks?.174:.064);
  body.rotation.y=bumper?.27*Math.sin(t*2):cracks?-.17:0;
  body.scale.y=1+.184*impact-(o.hp===1?.146:0);
  light.visible=o.hp!==1;
  beam.material.opacity=hides?0:.32+.09*Math.sin(t*4.2)+impact*.58;
  if(cracks){
   cracks.visible=o.hp===1;
   shards(o,since,still);
  }
  if(vent){
   vent(still?0:t,impact);
   light.position.y=.084+.086*Math.sin(t*4.6)+impact*.52;
  }
  if(bumper){
   bumper.rotation.y=still?0:t*.39;
   body.scale.y=1-.28*impact*Math.cos(4.32*u);
  }
 };
}
// Cast each pickup as a layered, enamelled relic. Their silhouettes match
// the ability rather than a common coin. One shared mesh per power covers
// the dark protective shell, polished edge, gemstone and facet inlays.
const chevron=[[-.34,.4],[-.04,.4],[.32,0],[-.04,-.4],[-.34,-.4],[-.04,0]];
const translate=(xy,x,y,k=1)=>xy.map(([a,b])=>[a*k+x,b*k+y]);
const up=chevron.map(([x,y])=>[-y,x]);
const crest=[[0,.43],[.37,.29],[.32,-.1],[.21,-.28],[0,-.43],[-.21,-.28],[-.32,-.1],[-.37,.29]];
const profiles={
 gas:[[[-.04,.53],[-.35,-.044],[-.085,-.044],[-.19,-.52],[.36,.129],[.074,.129],[.28,.53]]],
 pump:[[[0,.49],[.41,.054],[.165,.054],[.165,-.23],[-.165,-.23],[-.165,.054],[-.41,.054]],
  [[-.166,-.38],[.166,-.38],[.166,-.48],[-.166,-.48]]],
 heal:[[[-.14,.42],[.14,.42],[.14,.14],[.42,.14],[.42,-.14],[.14,-.14],[.14,-.42],[-.14,-.42],[-.14,-.14],[-.42,-.14],[-.42,.14],[-.14,.14]]],
 moon:[translate(up,0,-.156,.88),translate(up,0,.228,.88)],
 blink:[translate(chevron,-.16,0,.88),translate(chevron,.224,0,.88)],
 whale:[[[0,.472],[.398,.041],[0,-.472],[-.398,.041]]],
 refund:[[[.401,.136],[.27,.33],[.069,.417],[-.149,.393],[-.335,.262],[-.417,.07],[-.39,-.147],[-.264,-.333],[-.065,-.411],[.081,-.387],[.013,-.225],[-.119,-.2],[-.223,-.086],[-.227,.061],[-.152,.18],[-.033,.236],[.108,.213],[.203,.107],[.079,.088],[.346,-.147],[.518,.181]]],
 cover:[crest],
 buyback:[[[0,.248],[.107,.351],[.252,.378],[.382,.309],[.453,.165],[.415,.011],[0,-.421],[-.415,.011],[-.453,.165],[-.382,.309],[-.252,.378],[-.107,.351]]]
};
const ivory=new T.Color('#fffbe5'),blueBlack=new T.Color('#10132a');
function relic(kind,color){
 const tint=new T.Color(color),points=[],colors=[];
 function layer(xy,z,bevel,depth,base,gem=false){
  const path=new T.Shape(xy.map(v=>new T.Vector2(...v)));path.closePath();
  const shape=new T.ExtrudeGeometry(path,{depth,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,steps:1});
  const {position:p,normal:n}=shape.attributes,c=new T.Color();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),facing=n.getZ(i),shine=n.getY(i)*.83-n.getX(i)*.44;
   // An overhead key, cool bounce on the lower bevel, bright top facets.
   c.copy(base);
   if(facing>.96){
    if(gem)c.lerp(ivory,Math.max(0,.15+y*.45)).multiplyScalar(.92+.5*y);
   }else if(shine>.14)c.lerp(ivory,.4+.35*shine);
   else c.multiplyScalar(.26+.34*Math.max(0,shine+.59)).lerp(blueBlack,.19);
   points.push(x,y,p.getZ(i)+z);colors.push(c.r,c.g,c.b);
  }
  shape.dispose();
 }
 for(const xy of profiles[kind]||profiles.whale){
  layer(xy,-.117,.106,.028,blueBlack);
  layer(xy,-.056,.073,.038,new T.Color('#ffd080'));
  layer(xy,.027,.049,.015,blueBlack);
  layer(xy,.092,.019,.016,tint,true);
 }
 // Facets are flush with the solid, front-facing gem, never screen-space UI.
 const facet=(k,...coords)=>{
  const c=tint.clone();
  if(k<0)c.lerp(blueBlack,-k);else c.lerp(ivory,k);
  for(const [x,y] of coords){points.push(x,y,.129);colors.push(c.r,c.g,c.b);}
 };
 if(kind==='whale'||kind==='cover'){
  const x=kind==='whale'?.398:.35,y=kind==='whale'?.472:.43;
  facet(.71,[0,y],[-x,.041],[0,.041]);
  facet(-.52,[x,.041],[0,-y],[0,.041]);
  facet(-.12,[-x,.041],[0,-y],[0,.041]);
 }
 if(kind==='gas')facet(-.22,[-.19,-.52],[.36,.129],[.055,-.044]);
 if(kind==='buyback'){
  facet(-.34,[.415,.011],[0,-.421],[0,.011]);
  facet(-.16,[-.415,.011],[0,-.421],[0,.011]);
  facet(.49,[-.415,.011],[0,.011],[-.252,.378]);
  facet(.58,[-.415,.011],[-.252,.378],[-.453,.165]);
  facet(.16,[.415,.011],[0,.011],[.252,.378]);
 }
 if(kind==='pump'){
  facet(-.22,[.41,.054],[0,.054],[0,.49]);
  facet(.39,[-.41,.054],[0,.054],[0,.49]);
 }
 if(kind==='moon'||kind==='blink')for(const v of profiles[kind]){
  facet(kind==='moon'?.41:-.26,v[1],v[2],v[5]);
  facet(kind==='moon'?.41:-.26,v[0],v[1],v[5]);
 }
 if(kind==='heal'){
  facet(.4,[-.14,.42],[.14,.42],[0,0]);
  facet(-.21,[-.14,-.42],[.14,-.42],[0,0]);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 return geo;
}
const relics=Object.fromEntries(Object.entries(powers).map(([id,p])=>[id,relic(id,p.color)]));
const spark=new T.OctahedronGeometry(.065);
function gemFinish(){
 // The specular streak is calculated in the relic's own space so it
 // travels across its facets and never spills onto the playfield.
 const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{phase:{value:-2}},
  vertexShader:`varying vec3 enamel,facet;
   void main(){
    enamel=color;facet=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 enamel,facet;uniform float phase;
   void main(){
    float d=facet.x-.41*facet.y-phase;
    float glint=1.-smoothstep(.006,.026,abs(d));
    float glow=1.-smoothstep(.018,.138,abs(d+.051));
    float polished=smoothstep(.03,.13,facet.z);
    // A broad softbox and a thin brushed edge resolve on inspection.
    // Fade the grain before it would alias at game scale.
    float softbox=smoothstep(.064,.087,facet.y+.43*facet.x*facet.x+.058*facet.x);
    float brush=sin(facet.y*224.+sin(81.*facet.x)*.58)*(1.-smoothstep(.003,.011,fwidth(facet.y)));
    float shine=.066*softbox+glint*.28+glow*.21;
    vec3 surface=enamel*(1.+brush*.069*(1.-polished)) + shine*polished;
    gl_FragColor=vec4(surface,1.);
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 return mat;
}
const starShape=new T.Shape([[0,1],[.19,.18],[.86,0],[.19,-.18],[0,-1],[-.19,-.18],[-.86,0],[-.19,.18]].map(v=>new T.Vector2(...v)));
const glint=new T.ShapeGeometry(starShape);
const locator=new T.PlaneGeometry(2,2);
function landing(root){
 const uniforms={tint:{value:new T.Color()},age:{value:0},remaining:{value:1},clock:{value:0}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 st;
   void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform vec3 tint;uniform float age,remaining,clock;
   void main(){
    float d=length(st),a=atan(st.x,st.y+.00001),aa=max(.008,.66*fwidth(d));
    float face=1.-smoothstep(.795-aa,.795+aa,d);
    float track=1.-smoothstep(.044-aa,.044+aa,abs(d-.718));
    float marks=step(.49,cos(14.*a))*max(0.,1.-abs(d-.857)*18.);
    float sweep=step(fract(a/6.2831853+1.),remaining);
    float lock=1.-smoothstep(.032-aa,.032+aa,abs(d-.54+.35*age));
    float wave=pow(max(0.,sin(3.*a-clock*3.)),5.);
    float emission=max(track*(.19+.81*sweep),marks*(.35+.53*wave));
    emission=max(emission,lock*age);
    vec3 col=mix(vec3(.013,.029,.041),tint,min(1.,emission+.066));
    gl_FragColor=vec4(col,max(face*(.27+.11*d),emission));
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 const base=mesh(root,locator,mat);base.rotation.x=-Math.PI*.5;base.position.y=.089;
 return (tint,incoming,remaining,t)=>{
  uniforms.tint.value.copy(tint);uniforms.age.value=incoming;uniforms.remaining.value=remaining;uniforms.clock.value=t;
  base.scale.setScalar(1+incoming*.25);
 };
}
function drop(parent,sky){
 const root=group(parent),body=group(root),holo=landing(root);
 const beam=mesh(root,liftField,new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 beam.material.userData.element=true;
 const shell=mesh(body,relics.gas,gemFinish());
 const gleam=mesh(body,glint,burstMat);gleam.position.set(-.31,.284,.138);
 const aura=glow(root,0xffd370,2.52,0,.83,0,.52);
 const launch=mesh(root,torus,burstMat);launch.rotation.x=-Math.PI*.5;
 return (d,frame,t,still,players,tour)=>{
  root.visible=!!d;
  if(!d)return;
  const wait=d.ready-frame,arrival=wait>0,spent=d.until-frame;
  const tint=beam.material.color.set(powers[d.kind].color);
  aura.material.color.copy(tint);
  const fall=arrival?(still?.45:Math.min(1,wait/30)):0;
  const settle=still||arrival?0:Math.max(0,1+wait/10);
  const pulse=still?0:Math.sin(t*3.48+d.x),h=d.h||0,z=d.z||0;
  root.position.set(d.x,h,z);
  holo(tint,fall,arrival||tour?.inspect?1:Math.min(1,spent/(d.until-d.ready)),still?0:t);
  // A fighter on the landing point must stay visible during the telegraph.
  const behind=!tour?.inspect&&players.some(p=>p.lives&&Math.abs(p.h-h)<.96&&Math.abs(p.x-d.x)<.94&&z-p.z>-.22&&z-p.z<1.53);
  body.position.y=.92+pulse*.092+3.74*fall*fall+Math.sin(settle*Math.PI*1.72)*.11*settle;
  const size=(tour?.inspect?1:sky?.77:.86)*(arrival?.73:spent<30?.78:1);
  body.scale.setScalar(size*(behind?.63:1)*(1+.12*settle));
  body.rotation.set(sky?-.16:tour?.inspect?-.52:-.64,.32*pulse,-.066*pulse,'YXZ');
  shell.material.uniforms.phase.value=still?-2:((t+Math.abs(d.x)*.18)%3.07)*2.65-.79;
  shell.geometry=relics[d.kind];
  aura.position.y=body.position.y;
  aura.material.opacity=behind?.13:.49+.12*pulse+.39*settle;
  beam.visible=arrival;
  if(arrival){
   beam.scale.set(.4,body.position.y,.4);beam.position.y=body.position.y*.5;
   beam.material.opacity=.16+.073*pulse;
  }
  launch.visible=settle>0;
  if(launch.visible){launch.scale.setScalar(.91-settle*.6);launch.position.y=.1+.39*(1-settle);}
  const spark=still?0:Math.max(0,Math.sin(t*3.2+d.x))**6;
  gleam.visible=spark>.01;
  if(gleam.visible){gleam.rotation.z=.21+spark*.53;gleam.scale.setScalar(.145*spark);}
 };
}
// Server events last across snapshots. Sample them by simulation time so a
// replay, delayed packet or pause never fires an extra pickup effect.
function pickup(parent){
 const root=group(parent);
 const tor=mesh(root,torus,burstMat);tor.rotation.x=-Math.PI*.5;
 const pulse=glow(root,'white',2.93,0,.35,0);
 const parts=new T.InstancedMesh(stone,ejecta,18);
 root.add(parts);parts.frustumCulled=false;
 const dummy=new T.Object3D();
 return (g,still)=>{
  const e=g.field.lastPickup,u=e?(g.frame-e.at)/17:-1,p=g.players[e?.i];
  root.visible=!still&&u>=0&&u<1&&!!p?.lives&&!g.over;
  if(!root.visible)return;
  root.position.set(e.x,e.h||0,e.z||0);
  pulse.material.color.set(powers[e.kind].color);
  pulse.material.opacity=.82*(1-u)**3;
  tor.visible=u<.41;
  if(tor.visible){tor.scale.setScalar(.61+u*1.57);tor.position.y=.105+u*.44;}
  // Shards rise from the drop, then arc in to the recipient as they leave.
  const seek=u*u*(3-2*u);
  const r=(.42+.63*Math.sin(u*Math.PI))*(1-seek);
  for(let i=0;i<parts.count;i++){
   const a=tau*i/parts.count+u*1.57;
   const length=i%2?.86:.55;
   dummy.position.set((p.x-root.position.x)*seek+Math.sin(a)*r,
    .22+seek*(p.h-root.position.y+.77)+length*1.14*Math.sin(Math.PI*u),
    (p.z-root.position.z)*seek+Math.cos(a)*r);
   dummy.rotation.set(0,a,u*2.7+.28);
   dummy.scale.set(.061,.173,.051).multiplyScalar(length*(1-u*u));
   dummy.updateMatrix();parts.setMatrixAt(i,dummy.matrix);
   parts.setColorAt(i,i%3?pulse.material.color:ivory);
  }
  parts.instanceMatrix.needsUpdate=parts.instanceColor.needsUpdate=true;
 };
}
// Show the incoming direction for the full warning. On contact the bright
// band is exactly the server's 0.39 m half-width; only the foam moves.
function tideStrip(root){
 const uniforms={time:{value:0},direction:{value:1},radius:{value:1},stretch:{value:1},
  warning:{value:0},progress:{value:0},front:{value:0}};
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`varying vec3 world;
   void main(){
    vec4 pos=modelMatrix*vec4(position,1.);world=pos.xyz;
    gl_Position=projectionMatrix*viewMatrix*pos;
   }`,
  fragmentShader:`varying vec3 world;
   uniform float time,direction,radius,stretch,warning,progress,front;
   void main(){
    float rim=length(vec2(world.x/stretch,world.z));
    if(rim>radius)discard;
    float x=world.x;
    float z=world.z*direction;
    // Inward chevrons from the incoming edge. Lanterns fill symmetrically
    // during the countdown, remaining clear of player markers.
    float lanes=abs(fract(x*.57+.5)-.5);
    float head=abs(fract((z+lanes*1.52)*.8-time*.93+.5)-.5);
    float stripes=(1.-smoothstep(.049,.084,head))*(1.-smoothstep(.29,.335,lanes));
    float ramp=smoothstep(-1.,1.,z+radius)*(1.-smoothstep(2.6,4.36,z+radius));
    float wave=progress+.32*(1.-progress);
    float diamonds=abs(fract(x*1.6+.5)-.5)+abs(z+radius*.815)*1.6;
    float line=(1.-smoothstep(.265,.316,diamonds))*step(abs(x)/(stretch*radius),.06+.49*progress);
    vec3 purple=vec3(.39,.035,1.);
    vec3 mint=vec3(1.,.73,1.);
    float ink=stripes*ramp*.94;
    vec3 col=mix(purple,mint,.19+ink*.48+line*.33);
    float alpha=max(line,ink*wave+.11*ramp);
    if(warning<.5){
     float d=abs(z-front);
     float edge=1.-smoothstep(.018,.049,abs(d-.345));
     float crest=smoothstep(.04,.31,z-front);
     float foam=smoothstep(.61,.96,cos(x*4.8-time*6.)*.77+sin(25.*z+time)*.41);
     col=mix(purple,mint,edge*.65+crest*.22+foam*.47);
     alpha=.27+.44*edge+.23*crest+.19*foam;
    }
    gl_FragColor=vec4(col,alpha*(1.-smoothstep(radius-.13,radius,rim)));
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 const sign=mesh(root,locator,mat);sign.rotation.x=-Math.PI*.5;
 return (g,t,z,warning)=>{
  const w=g.field.wave,half=warning?2.23:.39;
  uniforms.time.value=t;uniforms.radius.value=g.radius;uniforms.stretch.value=g.stretch;
  uniforms.warning.value=warning?1:0;uniforms.direction.value=w.direction;
  uniforms.progress.value=warning?Math.max(0,1+w.age/54):0;uniforms.front.value=w.z*w.direction;
  sign.position.set(0,.026,warning?w.direction*(-g.radius+half)-z:0);
  sign.scale.set(g.radius*g.stretch,half,1);
 };
}
// Each ribbon's centre follows the authoritative crossing plane, while
// only its crest moves visually. No effect can reach outside the circular rim.
function tide(parent){
 const root=group(parent),n=85,strip=tideStrip(root);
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
  strip(g,still?0:t,z,warning);
  bar.scale.set(width*2,.031,.053);bar.position.y=.026;
  for(let i=0;i<n;i++){
   const k=i/(n-1),x=(k*2-1)*width;
   const crest=(.415+.16*Math.cos(k*48+t*5)+.095*Math.sin(k*114-t*3))*energy;
   const taper=Math.min(1,Math.min(k,1-k)*14);
   pos.setXYZ(2*i,x,.025,-.36*w.direction*taper);
   pos.setXYZ(2*i+1,x,crest*taper,.114*w.direction*taper);
  }
  pos.needsUpdate=true;
  spray.visible=!still&&!warning;
  if(!spray.visible)return;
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
 const drops=game.field?Array.from({length:3},()=>drop(parent,!!game.sky)):[];
 const award=game.field?pickup(parent):null;
 return (g,t,still)=>{
  if(!g.field)return;
  sweep?.(g,t,still);
  obstacles.forEach((f,i)=>f(g.field.props[i],g.frame,t,still,g.players));
  drops.forEach((f,i)=>f(g.field.drops[i],g.frame,t,still,g.players,g.tour));
  award(g,still);
 };
}
