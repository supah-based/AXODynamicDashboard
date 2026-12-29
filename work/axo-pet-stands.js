// The whole grandstand uses a handful of instanced draws. Characters are
// articulated in local space, with a different phase and gaze per seat.
import * as T from './three.module.js';
import {batch} from './props.js';
import {reception} from './axo-pet-acting.mjs';

const tau=2*Math.PI;
const box=new T.BoxGeometry(),round=new T.SphereGeometry(1,8,5);
const pear=new T.IcosahedronGeometry(1,0),point=new T.ConeGeometry(1,1,6);
const barrel=new T.CylinderGeometry(1,1,1,12),jewel=new T.OctahedronGeometry();
const ring=new T.TorusGeometry(1,.125,6,16);
const skin={
 reef:   [0x19314c,0x327478,0xc98340,0x42ead7,0xff899c],
 launch: [0x201e37,0x4a415f,0xea6434,0xffb556,0x52eff7],
 tank:   [0x0b2548,0x156178,0xb57740,0x51dbf2,0x99ecff],
 vault:  [0x1d1928,0x725031,0xc18739,0xffc45b,0x4bffb5],
 rugfall:[0x280e37,0x703159,0xdb7c41,0xff67ba,0xffbc53],
 whale:  [0x102943,0x245580,0xc79050,0x71eaff,0xf6c48c]
};
const steel=new T.MeshStandardMaterial({metalness:.39,roughness:.43,vertexColors:true});
const deckCache=new Map();
function terrace(venue){
 if(deckCache.has(venue))return deckCache.get(venue);
 const [dark,mid,brass,neon,glow]=skin[venue];
 const shell=batch(a=>{
  // A cutaway balcony, posts and guard rails, recessed chase lights,
  // triangular stays and service ledges below the bleachers.
  a(box,dark,0,-.17,-.55,5.51,.45,2.1);
  a(box,mid,0,.146,-1,5.36,.41,.88);
  a(box,dark,0,.47,-1.521,5.45,.42,.19);
  a(box,brass,0,.684,-1.52,5.46,.052,.23);
  a(box,mid,0,-.51,-.39,4.87,.29,1.3);
  a(box,dark,0,.075,.466,5.61,.393,.197);
  for(const s of [-1,1]){
   a(box,mid,0,.173+.115*s,.564,5.56,.061,.095);
   a(box,brass,s*2.694,.47,-.53,.1,1.06,2.14);
   a(box,dark,s*2.678,.428,.52,.253,.983,.23);
   a(box,brass,s*2.678,.352,.568,.22,.077,.201);
   a(box,brass,s*2.678,.924,.52,.247,.12,.246);
   a(box,dark,s*1.14,-.751,-.37,1.34,.234,.94);
   a(box,brass,s*2.305,-.49,.044,.213,.97,.25,0,0,-s*.673);
   for(let j=0;j<4;j++)a(box,mid,s*(.42+.54*j),-.133,.52,.058,.792,.14,0,0,-s*.201);
   for(let j=0;j<9;j++)a(box,brass,s*(.29+j*.241),-.414,.274,.087,.15,.036,0,0,-s*.54);
  }
  a(barrel,brass,0,-.065,.589,.346,.113,.346,0,Math.PI*.5);
  a(barrel,dark,0,-.065,.659,.268,.062,.268,0,Math.PI*.5);
  if(venue==='vault'){
   for(let j=0;j<12;j++){
    const v=j*tau/12;
    a(box,brass,.352*Math.sin(v),-.065+.352*Math.cos(v),.601,.087,.109,.066,0,0,-v);
   }
  }
  if(venue==='rugfall')for(let j=0;j<15;j++){
   a(point,j%2?mid:brass,(j-7)*.34,-.616,.393,.159,.49,.136,0,Math.PI);
  }
  if(venue==='reef'||venue==='whale')for(const s of [-1,1]){
   for(let j=0;j<3;j++)a(round,j===1?mid:brass,s*(2.5+.18*j),1.024,.52,.074,.32-.064*j,.068,0,0,-s*(j-1)*.52);
  }
  if(venue==='tank'||venue==='launch')for(const s of [-1,1]){
   a(ring,brass,s*1.27,-.55,.29,.294,.294,.26);
   if(venue==='launch')a(box,mid,s*2.68,1.09,.49,.22,.35,.216);
  }
 });
 const bulbs=batch(a=>{
  for(const s of [-1,1]){
   for(let i=0;i<14;i++)a(box,i%5?neon:glow,s*(.398+i*.157),.167,.579,.105,.083,.05);
   a(box,glow,s*1.51,-.266,.493,2.216,.063,.045);
   a(barrel,neon,s*2.68,.641,.536,.083,.275,.25);
   if(venue==='tank'||venue==='launch')a(barrel,neon,s*1.27,-.55,.292,.215,.091,.215,0,Math.PI*.5);
  }
  a(jewel,glow,0,-.055,.726,.15,.214,.127);
 });
 deckCache.set(venue,{shell,bulbs});return {shell,bulbs};
}

// Label the vertices of each small mesh once. Per-vertex deformation keeps
// head, ears, paws and light sticks in sync without individual scene nodes.
const fans=[];
function mascot(form){
 if(fans[form])return fans[form];
 const [coat,face,accent]=[
  [0x172639,0xffe6bb,0xff659c],[0x24386c,0xeab785,0xffb24f],
  [0x673c79,0xc3eb70,0x65b55b],[0x123765,0xeaffff,0x63b9ff]
 ][form];
 const parts=[];
 const model=batch(add=>{
  function put(n,geo,...rest){
   add(geo,...rest);
   const count=geo.index?.count||geo.attributes.position.count;
   for(let k=0;k<count;k++)parts.push(n);
  }
  const lamp=form===0||form===2,head=form===2?accent:coat;
  put(0,round,coat,0,.306,0,.316,.329,.257);
  put(0,pear,accent,0,.325,.206,.113,.14,.113);
  put(1,round,head,0,.688,0,.428,.404,.343);
  put(1,round,face,0,.676,.143,.361,.315,.296);
  for(const s of [-1,1]){
   const y=form===2?.881:.696;
   if(!form)for(let j=0;j<3;j++)put(1,pear,accent,s*.431,.717+(j-1)*.124,-.012,.219,.069,.077,0,0,s*(j-1)*.594);
   if(form===1)put(1,point,face,s*.27,.966,.016,.172,.434,.156,0,0,-s*.24);
   if(form===2)put(1,round,face,s*.18,.882,.188,.166,.164,.157);
   if(form===3)put(1,round,accent,s*.376,.681,.095,.104,.161,.132);
   put(2,round,0x0c172d,s*.158,y,form===2?.334:.407,.065,.089,.057);
   put(2,pear,0xfdf6da,s*.158-.014,y+.032,form===2?.39:.456,.023,.021,.023);
   put(1,pear,0xf2857d,s*.234,.588,.33,.072,.036,.042);
   put(s===-1?3:4,pear,s===1&&!lamp?accent:face,s*.312,.326,.228,.124,.14,.132);
  }
  put(1,pear,form===3?0xff9631:0x68283a,0,.553,.427,form===3?.116:.064,.046,.048);
  if(lamp){
   put(4,barrel,0x273150,.369,.482,.266,.044,.353,.044,0,0,-.277);
   put(5,barrel,form===0?0x83ffdc:0xff9edb,.465,.802,.266,.049,.491,.049,0,0,-.277);
  }
 });
 model.setAttribute('limb',new T.Float32BufferAttribute(parts,1));
 fans[form]=model;return model;
}

const fragment=`varying vec3 rgb;
 void main(){
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
 }`;
const motion=`
 uniform float seconds,energy,wave,look,frozen;
 varying vec3 rgb;
 mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 float initial(){return fract(sin(instanceMatrix[3].x*13.21+instanceMatrix[3].z*31.7)*4134.24);}
 float response(){
  float age=wave-abs(instanceMatrix[3].x-look)*.031;
  return energy*smoothstep(-.07,.174,age);
 }`;
function shaders(clock,bulbs){
 const vertexShader=motion+(bulbs?`
 void main(){
  float light=sin(seconds*2.47+instanceMatrix[3].x*.49+position.x*2.1);
  rgb=color*(.40+.21*light+response()*.83);
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`:`
 attribute float limb;
 void main(){
  float id=initial(),s=seconds*(.86+.28*id)+id*51.932;
  float cheer=response(),front=instanceMatrix[3].x;
  float jump=pow(max(0.,sin(s*10.4)),2.);
  float happy=(.06+.32*cheer)*jump;
  float lookAt=clamp((look-front)*.047,-.36,.36);
  float sway=(.046+.15*cheer)*sin(s*6.2);
  vec3 p=position;
  if(limb==2.){
   float eyes=1.-.94*smoothstep(.992,.998,cos(s*1.938));
   float mid=position.y>.798?.881:.696;
   p.y=mid+(p.y-mid)*mix(eyes,1.,frozen);
  }
  if(limb==1.||limb==2.){
   p.xz=rotate2(.10*sin(s*1.6)-lookAt)*p.xz;
   p.xy=rotate2(sway)*(p.xy-vec2(0.,.46))+vec2(0.,.46);
  }else if(limb>2.){
   float side=limb==3.?-1.:1.;
   float waveArm=.28+.38*sin(s*5.42+side)+cheer*(.94+.34*sin(s*9.));
   vec2 pivot=vec2(.219*side,.311);
   p.xy=rotate2(side*waveArm)*(p.xy-pivot)+pivot;
   p.y+=.074+cheer*.325;
  }
  p.y+=happy+.029*sin(s*4.);
  vec3 n=mat3(instanceMatrix)*normal;
  float key=max(.0,dot(normalize(n),normalize(vec3(-.57,.79,.57))));
  float edge=smoothstep(.62,1.,1.-abs(normal.z));
  vec3 tint=mix(vec3(.72,.93,1.),vec3(1.,.79,.81),id);
  rgb=limb>4.?color*(.86+cheer):color*tint*(.19+.44*key+.18*cheer)+vec3(.024,.024,.051)*edge;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
 }`);
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader:fragment,uniforms:clock,vertexColors:true});
 mat.userData.element=true;return mat;
}

export function stands(parent,game,venue){
 const root=new T.Group();root.name='AXO grandstand';parent.add(root);
 const time={seconds:{value:0},energy:{value:0},wave:{value:0},look:{value:0},frozen:{value:0}};
 const {shell,bulbs}=terrace(venue);
 const seats=[[],[],[],[]],sections=[],local=new T.Object3D();
 const sky=!!game.sky;
 for(const side of [-1,1]){
  for(let j=0;j<3;j++){
   const a=(j+.5)*.49;
   const rx=(game.mode==='whale'?7.84:6.7)*game.stretch+1.35;
   const rz=(game.mode==='whale'?7.84:6.7)+1.4;
   if(sky){
    local.position.set(side*(2.88+5.73*j),(game.rugs?-5.04:-5.84)+.258*j,-4.58+.29*j*j);
    local.rotation.y=-side*(.048+.113*j);
    local.scale.set(1,1,1);
   }else{
    local.position.set(side*rx*Math.sin(a),-1.026,-rz*Math.cos(a));
    local.rotation.y=-side*Math.atan2(rz*Math.sin(a),rx*Math.cos(a));
    local.scale.set(.49*Math.hypot(rx*Math.cos(a),rz*Math.sin(a))/5.81,.94,.94);
   }
   local.updateMatrix();
   const section=local.matrix.clone();sections.push(section);
   for(let row=0;row<2;row++)for(let n=0;n<6;n++){
    const idx=n+6*row+12*j+(side>0?36:0);
    const form=(n+(j%2?3:1)*row+j*3+Math.floor(n/3)+(side>0?2:1))%4;
    const fan=new T.Object3D();
    fan.position.set((n-2.5)*.843+.136*row,row*.365,-.089-.855*row);
    fan.rotation.y=.225*Math.sin(idx*7.33);
    fan.rotation.x=sky?-.094:-.327;
    const size=.754+.077*Math.sin(idx*79.722);
    fan.scale.set(size/Math.max(.79,local.scale.x),size,size);
    fan.updateMatrix();
    seats[form].push(fan.matrix.premultiply(section));
   }
  }
 }
 const install=(geo,mat,items)=>{
  const mesh=new T.InstancedMesh(geo,mat,items.length);
  for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i]);
  mesh.frustumCulled=false;
  root.add(mesh);
 };
 install(shell,steel,sections);install(bulbs,shaders(time,true),sections);
 const fansMaterial=shaders(time,false);
 for(let i=0;i<seats.length;i++)install(mascot(i),fansMaterial,seats[i]);
 return (g,t,camera,still)=>{
  // The spectator camera can orbit behind the gallery. Never place the
  // roof or seats between the lens and a fighter.
  root.visible=camera.position.z>2.8;
  if(!root.visible)return;
  const {energy,source,age}=reception(g);
  time.seconds.value=still?0:t;
  time.frozen.value=still?1:0;
  time.energy.value=still?0:energy;
  time.wave.value=age;
  time.look.value=still?0:source;
 };
}
