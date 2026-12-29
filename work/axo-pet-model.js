// AXO • Blender-skinned runner. Share immutable buffers between fighters, never their poses.
import * as T from './three.module.js';
import {GLTFLoader} from './addons/loaders/GLTFLoader.js';
import {formOf} from './battle.js';
import {clone} from './addons/utils/SkeletonUtils.js';
function texture(size,paint){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');paint(ctx,size);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const softShade=texture(256,(ctx,n)=>{
 const g=ctx.createRadialGradient(n/2,n/2,1,n/2,n/2,n*.5);
 g.addColorStop(0,'#00020aff');g.addColorStop(.42,'#01050edd');g.addColorStop(.82,'#02102150');g.addColorStop(1,'#02102100');ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
});

const plate=new T.PlaneGeometry(1,1);
const shade=new T.MeshBasicMaterial({map:softShade,transparent:true,depthWrite:false});
const loader=new GLTFLoader(), sources=new Map();
export function loadRunner(low,form=1){
 const light=low||matchMedia('(pointer:coarse)').matches||navigator.connection?.saveData;
 const key=(form===1?'runner':'pals')+(light?'-lite':'');
 if(!sources.has(key)){
  const entry={};
  entry.loading=loader.loadAsync('/pet/'+key+'.glb?v=1').then(g=>{
   entry.rig=g.scene;
  }).catch(async e=>{
   // A reduced model still supports all cosmetics and all combat animations.
   if(!light){
    const spare=loadRunner(true,form);
    await spare.loading;
    if(spare.rig){entry.rig=spare.rig;return;}
   }
   entry.error=e;
   console.warn('AXO model unavailable',e.message);
  });
  sources.set(key,entry);
 }
 return sources.get(key);
}

const accents=['#44ebff','#ffad25','#cfff15','#bd80ff','#ff5798','#78ffbf'];
const irises=['#00e7ac','#ffaf22','#61eb28','#be62ff','#ff417d','#15f5cb'];
const coats=['#acd6ff','#ffb297','#deda93','#d6a4ff','#ffb1d5','#98baff'];
const pigment=`
varying vec3 rest;
uniform vec2 glance;
uniform vec3 gem;
float speckle(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
`;
const iris=`
 vec2 p=vec2(abs(rest.x-glance.x)-65.,rest.y-731.-glance.y)/vec2(25.,28.);
 float r=length(p);
 float angle=atan(p.y,p.x);
 vec3 crystal=gem*(.16+smoothstep(.0,.84,-p.y)*.86+.16*sin(angle*29.+r*8.)+.1*cos(angle*44.));
 crystal+=vec3(.36,.44,.03)*smoothstep(.32,.89,-p.y);
 crystal=mix(crystal,vec3(.003,.011,.014),smoothstep(.81,.985,r));
 crystal=mix(vec3(.002,.003,.006),crystal,smoothstep(.55,.608,r));
 crystal+=vec3(.08,.14,.15)*smoothstep(.12,1.,p.y);
 diffuseColor.rgb=mix(crystal,diffuseColor.rgb,smoothstep(.98,1.04,r));
 vec2 q=vec2(p.x*sign(rest.x),p.y);
 float sparkle=1.-smoothstep(.125,.194,length(q-vec2(-.37,.43)));
 sparkle+=.74*(1.-smoothstep(.045,.109,length(q-vec2(.31,-.34))));
 totalEmissiveRadiance+=vec3(3.9)*sparkle+.24*crystal*(1.-smoothstep(.78,.97,r));
`;
const skin=`
 if(rest.y>656. && rest.z>125.){
  float dotField=speckle(floor(rest*.49));
  float falloff=smoothstep(682.,700.,rest.y)*(1.-smoothstep(700.,721.,rest.y));
  float mask=max(falloff*smoothstep(52.,82.,abs(rest.x)),smoothstep(761.,792.,rest.y));
  diffuseColor.rgb*=1.-vec3(.06,.31,.34)*mask*smoothstep(.91,.99,dotField);
 }
`;
const fabric=`
 float grain=speckle(floor(rest*1.1));
 diffuseColor.rgb*=.61+.62*grain+.16*sin(rest.y*1.22+rest.x*.3);
 float fleck=speckle(floor(rest*.425));
 diffuseColor.rgb+=vec3(.36,.26,.13)*smoothstep(.983,1.,fleck)*grain;
`;

// Coordinates are in the upright rest pose. Apply the same jaw displacement
// to the skin, lips, tongue and teeth ahead of skinning so the grin stays sealed.
const expression=`
 float cheeks=1.-smoothstep(41.,78.,abs(rest.x));
 float faceMask=cheeks*smoothstep(129.,164.,rest.z);
 float jaw=smoothstep(624.,655.,rest.y)*(1.-smoothstep(655.,687.,rest.y));
 float corner=smoothstep(24.,41.,abs(rest.x))*(1.-smoothstep(3.,22.,abs(rest.y-687.)));
 transformed.y+=faceMask*(jaw*acting.x+corner*acting.y)/300.;
`;
const colors={
 head1:0xffc74b,head2:0xbecde9,body1:0xff5842,body2:0xa8d8ff,
 back1:0x84e7ff,back2:0xf89749,tool1:0x9feaff,tool2:0xffcf61,
 companion1:0x54d3ff,companion2:0xe3ff58,charm1:0xdd95ff,charm2:0xfbc657
};
// Coordinates are taken before skinning. The mask and freckles stay attached
// as the animal blinks, tumbles or looks up. No portrait textures are used.
const coat=`
 uniform float animal;
 float spot(vec2 p,vec2 c,vec2 w){
  vec2 d=(p-c)/w;
  return exp(-dot(d,d));
 }
`;
const petColor=`
 vec2 face=vec2(abs(rest.x),rest.y);
 float front=smoothstep(42.,135.,rest.z);
 float cheek=spot(face,vec2(134.,627.),vec2(61.,33.));
 float belly=spot(face,vec2(0.,331.),vec2(113.,153.))*front;
 float nose=spot(face,vec2(0.,642.),vec2(127.,68.))*front;
 vec3 honey=vec3(1.,.817,.558);
 vec3 c=honey;
 if(animal==2.){
  c=mix(vec3(.026,.019,.053),vec3(.118,.118,.185),smoothstep(448.,943.,rest.y));
  float stripe=spot(face,vec2(0.,664.),vec2(27.,101.));
  c=mix(c,vec3(1.,.905,.82),smoothstep(.275,.35,max(belly,nose+stripe*.68*front)));
 }else if(animal==3.){
  c=vec3(.93,.324,.049);
  c=mix(c,honey,smoothstep(.22,.37,max(belly,nose+front*spot(face,vec2(160.,612.),vec2(123.,52.)))));
 }else if(animal==4.){
  c=mix(vec3(.166,.505,.042),vec3(.49,.85,.132),smoothstep(605.,812.,rest.y));
  c=mix(c,vec3(.982,.920,.505),smoothstep(.17,.48,max(belly,front*spot(face,vec2(0.,574.),vec2(273.,102.)))));
 }else if(animal==5.){
  float bib=spot(face,vec2(88.,691.),vec2(86.,107.));
  c=mix(vec3(.018,.021,.063),vec3(.95,.922,.875),smoothstep(.21,.26,max(belly,max(nose,bib*front))));
  c=mix(c,vec3(1.,.337,.012),1.-smoothstep(74.,118.,rest.y));
 }else if(animal==6.){
  c=mix(vec3(.47,.19,.055),vec3(.78,.416,.139),smoothstep(262.,824.,rest.y));
  c=mix(c,honey,.57*belly+.28*nose);
  c=mix(c,vec3(.11,.046,.026),1.-smoothstep(77.,152.,rest.y));
 }else if(animal==7.){
  float brow=spot(face,vec2(99.,774.),vec2(88.,34.));
  float band=spot(face,vec2(106.,697.-(face.x-106.)*.25),vec2(113.,61.));
  c=mix(vec3(.135,.119,.167),vec3(.378,.36,.423),smoothstep(330.,906.,rest.y));
  c=mix(c,vec3(.96,.887,.751),smoothstep(.26,.39,max(max(belly,nose),brow*front)));
  c=mix(c,vec3(.023,.017,.041),smoothstep(.19,.28,band*front));
  c=mix(c,vec3(.018,.016,.026),1.-smoothstep(74.,168.,rest.y));
 }else{
  c=mix(c,vec3(1.,.91,.73),belly+.82*nose);
  float mask=spot(face,vec2(0.,875.),vec2(186.,84.));
  float motes=speckle(floor(rest*.189));
  c=mix(c,gem,.29*mask*smoothstep(.83,.997,motes)*front);
 }
 c=mix(c,vec3(1.,.216,.185),front*cheek*(animal==2. ? .76:.69));
 c*=.976+.046*speckle(floor(rest*.85));
 diffuseColor.rgb*=c;
`;
const palIris=iris
 .replace('65.,rest.y-731.','101.,rest.y-(animal==4.?798.:705.)')
 .replace('25.,28.','51.,56.')
 .replace('.55,.608','.671,.702')
 .replace('.16*sin(angle*29.', '.053*sin(angle*29.')
 .replace('.1*cos(angle*44.', '.045*cos(angle*44.')
 .replace('.16+smoothstep', '.072+smoothstep')
 .replace('-.37,.43','-.31,.42')
 .replace('.125,.194','.147,.178')
 .replace('.045,.109','.056,.084')
 .replace('totalEmissiveRadiance+=','sparkle+=.61*(1.-smoothstep(.018,.04,length(q-vec2(-.52,.13)))); totalEmissiveRadiance+=');
const palJaw=expression
 .replace('41.,78.','51.,88.')
 .replace('624.,655.','554.,605.')
 .replace('655.,687.','605.,644.')
 .replace('24.,41.','27.,53.')
 .replace('687.','644.');
const anatomy={Axo:[0],Cat:[2],Pup:[3],Frog:[4],KitEyes:[0,2,3,5,6,7],PondEyes:[4],Membrane:[0],Fronds:[0]};
function surface(name,kind,glance,acting,form){
 const pal=form!==1;
 const animalEyes=name==='KitEyes'||name==='PondEyes';
 const accent=new T.Color(accents[kind]);
 const suit=name==='Fabric', eyes=name==='Eyes'||animalEyes, wet=name==='Skin'||name==='Toes'||name==='Frog'||name==='Axo'||name==='Cat'||name==='Pup', pink=name==='Fronds';
 const hard=name==='Metal'||name==='Jewel'||name.startsWith('sig');
 const mat=new T.MeshStandardMaterial({vertexColors:true,
  roughness:eyes ? .19:wet ? .54:pink ? .41:hard ? .27:suit ? .83:.55,
  metalness:hard ? .61:name==='Leather' ? .09:0,
  side:pink||name==='Smile'||name==='Eyes'||name==='Fabric'?T.DoubleSide:T.FrontSide});
 mat.name=name;
 if(colors[name]){mat.color.set(colors[name]);mat.metalness=.22;}
 if(name.startsWith('kit')){mat.metalness=kind===0 ? .37:.12;mat.side=T.DoubleSide;}
 if(suit)mat.color.set(coats[kind]).multiplyScalar(1.34);
 if(pal&&['Pads','Toes'].includes(name)&&form===4)mat.color.set('#ccfd74');
 if(name==='Toes'&&form>=5)mat.color.set([0xff9715,0x864d38,0x423e56][form-5]);
 if(wet)mat.emissive.set(0x371904).multiplyScalar(.52);
 if(name==='Membrane'){
  mat.transparent=true;mat.opacity=.81;mat.depthWrite=false;mat.side=T.DoubleSide;
  mat.emissive.set(0xd73155).multiplyScalar(.23);
 }
 if(/^lens/.test(name)){
  mat.color.set(name==='lens1'?0x58ecff:0x100b23);
  mat.side=T.DoubleSide;mat.transparent=true;mat.opacity=name==='lens1' ? .26:.71;mat.depthWrite=false;
 }
 if(/^tier/.test(name))mat.color.copy(accent);
 if(name==='Accent'||name==='Jewel'||hard&&name!=='Metal'){
  mat.color.copy(accent);mat.emissive.copy(accent);mat.emissiveIntensity=name==='Accent' ? .19:.18;
 }
 if(name==='Jewel'){mat.color.set(0x12d592);mat.emissive.set(0x00a069);mat.emissiveIntensity=.33;mat.roughness=.15;}
 if(pink){
  mat.color.set(['#ffdcfc','#ffcd9e','#ffffea','#ecb7ff','#ffb1da','#ffcfff'][kind]);
  mat.emissive.set(0x9d183b);mat.emissiveIntensity=.2;
 }
 if(name==='Glow'){mat.emissive.copy(accent).multiplyScalar(3.6);mat.color.set(0xfffddc);}
 const face=name==='Skin'||name==='Smile';
 if(eyes||suit||face||pink||name==='Leather'){
  mat.onBeforeCompile=shader=>{
   shader.uniforms.animal={value:form};
   shader.uniforms.glance={value:glance};
   shader.uniforms.acting={value:acting};
   shader.uniforms.gem={value:new T.Color(irises[kind])};
   shader.vertexShader='varying vec3 rest; uniform vec2 acting;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nrest=position*300.;'+(face?(pal?palJaw:expression):''));
   const detail=eyes?(pal?palIris:iris):suit?fabric:wet?(!pal?skin:name==='Skin'?petColor:''):'';
   shader.fragmentShader=pigment+coat+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+detail)
    .replace('#include <opaque_fragment>',`
     float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     outgoingLight+=rim*${pink?'vec3(1.,.26,.31)':wet?'vec3(.46,.20,.10)':eyes?'vec3(.028)':'vec3(.054,.048,.077)'};
     #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>name+(pal?'-pet':'-runner');
 }
 return mat;
}

export function disposeRig(root){
 const skeletons=new Set();
 root.traverse(o=>{
  if(o.isSkinnedMesh){skeletons.add(o.skeleton);o.material.dispose();}
  if(o.geometry?.userData.temporary)o.geometry.dispose();
 });
 skeletons.forEach(skeleton=>skeleton.dispose());
}

// Attach the new animal details to the existing skinned skeleton. Bone
// coordinates here use the same 300 units per metre as the source model.
// Shapes and materials are shared between the den, guests and room seats.
const bean=new T.SphereGeometry(1,20,14),earring=new T.TorusGeometry(1,.217,7,24),fibres=new Map();
function animalDetails(form,bones,gear){
 const {Skull:head,Mouth:mouth,Spine:chest}=bones;
 const patch=(bone,c,x,y,z,w,h,d,turn=0,tilt=0,geo=bean)=>{
  if(!fibres.has(c))fibres.set(c,new T.MeshStandardMaterial({color:c,roughness:.48,metalness:c===0xffca36?.52:0}));
  const o=new T.Mesh(geo,fibres.get(c));bone.add(o);o.castShadow=true;
  o.position.set(x/300,y/300,z/300);o.scale.set(w/300,h/300,d/300);o.rotation.set(tilt,0,turn);
  return o;
 };
 const dark=0x291e34;
 if(form===5){
  patch(mouth,0xff8821,0,17,29,59,20,43);
  patch(mouth,0xe85216,0,-6,26,47,11,34);
  for(const s of [-1,1]){
   patch(head,0x211c39,s*99,237,135,63,12,16,.39*s);
   patch(head,0x29304d,s*22,378,-34,19,57,23,.54*s,-.6);
   if(!gear.body)patch(chest,0xb1e126,s*104,65,57,49,89,47,.23*s);
  }
  return;
 }
 if(form===6){
  for(const s of [-1,1]){
   patch(head,0xaa572b,s*146,320,-38,48,54,30,-s*.47);
   patch(head,0x612c21,s*147,322,-19,30,37,18,-s*.47);
   patch(head,0xac5324,s*105,207,172,54,19,16,.08*s);
   patch(mouth,0xd18a45,s*39,19,39,62,54,59);
   patch(mouth,0x51231f,s*31,43,91,13,9,12,.32*s);
   patch(mouth,0xffe6c6,s*11,-29,76,10,14,9);
  }
  if(!gear.head){
   patch(head,0xff8a0d,0,405,0,48,42,49);
   patch(head,0x5d391c,0,449,0,4,13,4,.28);
   patch(head,0x629427,25,448,1,29,6,14,-.38);
  }
 }else{
  for(const s of [-1,1]){
   patch(head,0x685e69,s*145,329,-28,63,99,43,-s*.53);
   patch(head,dark,s*144,343,2,42,58,21,-s*.53);
   patch(head,0xffedd8,s*108,242,134,53,13,14,.32*s);
   patch(mouth,0xe9d7c6,s*29,23,23,46,24,28);
  }
  patch(mouth,dark,0,41,46,28,18,16);
  patch(head,0xffca36,205,344,12,25,25,26,0,0,earring);
  // A segmented brush follows both halves of the moving tail.
  for(let i=0;i<8;i++){
   const t=i/7,r=36+43*Math.sin(Math.PI*t*.9);
   const p=i<4?bones.Tail:bones.TailEnd;
   patch(p,i%2?dark:0x9c94a3,0,Math.sin(t*5+2.86)*67+(i<4?-18:77),(i<4?-25:157)-361*t,r,r,r*1.14);
  }
 }
 if(!gear.body)patch(chest,form===6?0x20b2a1:0x7f37c4,0,157,5,153,41,137);
}
export function puppet(parent,kind,gear={},level=1,low=false){
 const form=formOf(gear),pal=form!==1;
 const model=new T.Group(),rig=clone(loadRunner(low,form).rig);
 parent.add(model);model.add(rig);
 const glance=new T.Vector2(),acting=new T.Vector2(),bones={};
 // Blender exports one shared skin for all material groups. SkeletonUtils
 // clones that binding per mesh. Keep one GPU bone texture per character.
 let skeleton;
 rig.traverse(o=>{
  if(o.isBone){bones[o.name]=o;return;}
  if(!o.isSkinnedMesh)return;
  skeleton??=o.skeleton;
  o.skeleton=skeleton;
  const name=o.material.name;
  o.visible=anatomy[name]?anatomy[name].includes(form):
   name.startsWith('sig')?name==='sig'+kind:
   name.startsWith('kit')?!gear.body&&name==='kit'+kind:
   name.startsWith('lens')?gear.face===Number(name.at(-1)):
   name.startsWith('tier')?level>=Number(name.slice(4)):
   /[12]$/.test(name)?gear[name.slice(0,-1)]===Number(name.at(-1)):true;
  o.material=surface(name,kind,glance,acting,form);
  if(form===4&&(/^face|^lens/).test(name)){
   // The frog's eyes sit higher than the axolotl's.
   o.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\ntransformed.y+=.302;transformed.z+=.038;');
   };
   o.material.customProgramCacheKey=()=>name+'-frog';
  }
  o.frustumCulled=false;
  o.castShadow=['Fabric','Skin','Leather','Toes','Cat','Pup','Frog'].includes(name);
  o.receiveShadow=!['Eyes','KitEyes','PondEyes','Smile','Glow'].includes(name);
 });
 const shadow=new T.Mesh(plate,shade);
 parent.add(shadow);shadow.rotation.x=-Math.PI/2;shadow.position.y=.035;shadow.scale.set(2.1,1.46,1);
 const headWidth=[1.,.945,1.04,.966,1.03,1.012][kind];
 if(form===4){
  for(const name of ['EyesL','EyesR'])bones[name].position.y+=98/300;
  // Move the pivot of the raised eyes without translating the mesh.
  rig.updateMatrixWorld(true);
  skeleton.boneInverses=skeleton.boneInverses.map(m=>m.clone());
  skeleton.calculateInverses();
 }
 if(form>=5)animalDetails(form,bones,gear);
 bones.Skull.scale.set(headWidth,1,1).multiplyScalar(pal?(low?1.155:1.102):(low?1.175:1.074));
 if(pal)bones.Skull.position.y-=.107;
 bones.Spine.scale.x=[1,.98,1.045,.95,.93,1.048][kind];
 const pair=name=>[bones[name+'L'],bones[name+'R']];
 return {model,kind,form,pal,shadow,glance,acting,streamer:bones.Streamer,grip:bones.Grip,tool:gear.tool,hips:bones.Pelvis,body:bones.Spine,head:bones.Skull,
  eyes:pair('Eyes'),fins:pair('Frill'),hands:pair('Arm'),elbows:pair('Elbow'),paws:pair('Paw'),
  legs:pair('Hip'),knees:pair('Knee'),feet:pair('Ankle'),pendant:bones.Pendant,
  tail:bones.Tail,tip:bones.TailEnd,buddy:bones.Buddy};
}

// Solve a planted ankle from the two rest lengths, then cancel its pitch.
// The split stance can lower and lunge without sliding or stretching a boot.
export function foot(f,j,out,forward,yaw){
 const hip=f.legs[j],knee=f.knees[j],ankle=f.feet[j];
 const a=-knee.position.y,b=-ankle.position.y;
 const h=f.hips.position.y+hip.position.y-(f.pal ? .283:.373);
 const dist=Math.min(a+b,Math.hypot(out,forward,h));
 const clamp=x=>Math.max(-1,Math.min(1,x));
 const pitch=-Math.atan2(forward,Math.hypot(out,h))-Math.acos(clamp((a*a+dist*dist-b*b)/(2*a*dist)));
 hip.rotation.set(pitch,0,Math.atan2(out,h),'ZXY');
 knee.rotation.x=Math.acos(clamp((dist*dist-a*a-b*b)/(2*a*b)));
 ankle.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
 ankle.rotateY(yaw);
}

export function motion(f,k,still){
 const beat=Math.sin(k*2.7);
 f.acting.set([2,0,3,12,1,9][f.kind]+1.65*beat,[0,1,0,3,4,0][f.kind]);
 f.streamer.rotation.set(.136*Math.sin(k*3.1),.072*Math.sin(k*2),0);
 f.tail.rotation.y=.93+.227*Math.sin(k*2);
 f.tip.rotation.set(.16*Math.sin(k*2+.8),.28*Math.sin(k*1.76),0);
 f.pendant.rotation.z=.12*Math.sin(k*2.56);
 if(f.buddy)f.buddy.position.y=1.04+.05*Math.sin(k*2.64);
 f.body.rotation.x=.022*beat;
 f.body.rotation.z=0;
 f.head.rotation.set(.038*beat,.11*Math.sin(k*.8),.055*Math.sin(k*1.56));
 f.glance.set(Math.sin(k*1.17)*3,1+Math.cos(k*.9));
 const blink=Math.abs((k+2+f.kind*.22)%5-.115);
 f.eyes.forEach(eye=>eye.scale.y=still?1:Math.max(.064,Math.min(1,blink*13-.31)));
 f.fins.forEach((fin,j)=>{
  fin.rotation.z=(j?1:-1)*(f.form>=2 ? .29:1)*(Math.sin(k*3.16)*.064+[.06,.17,0,-.19,.13,-.11][f.kind]);
 });
 f.hands.forEach((arm,j)=>{
  const side=j?1:-1;
  arm.rotation.set(.15,0,side*(.316+.052*Math.sin(k*2.15+j)));
  f.elbows[j].rotation.set(-.37-.056*beat,0,-side*.046);
  f.paws[j].rotation.y=-side*.47;
  f.paws[j].rotation.z=0;
 });
 f.hips.position.y=(f.pal ? .907:1.161)+.014*beat;
}
// A characteristic stance for each lineage. The player's wardrobe takes
// priority over these gestures, especially when the left hand holds a staff.
const poses=[
 // turn, tilt, leading boot, left and right elbow flex, shoulder width
 [.24,-.042,.125,-.79,-.41,.335],
 [-.38,.096,-.16,-1.45,-1.14,.47],
 [.162,.026,.097,-.41,-.49,.332],
 [-.286,-.108,-.175,-.87,-1.68,.288],
 [.422,.143,.18,-.46,-1.65,.399],
 [-.247,-.073,-.107,-1.16,-.487,.341]
];
export function standby(f,t,spin,still,attack,gesture=null){
 const [turn,tilt,step,left,right,width]=poses[f.kind];
 const yaw=spin+turn+Math.sin(t*.64)*.195;
 // Shift weight inside the stance before solving the ankles. The planted
 // foot stays over the same point during a lean, even on a turned podium.
 const slide=gesture?gesture.x*(1-Math.min(1,gesture.y*7)):0;
 if(gesture)f.hips.position.y-=gesture.sink;
 foot(f,0,-.116-slide*Math.cos(yaw),step-slide*Math.sin(yaw),-.28);
 foot(f,1,.116-slide*Math.cos(yaw),-step-slide*Math.sin(yaw),.28);
 f.model.rotation.y=yaw;
 f.head.rotation.x=Math.sin(t*1.1)*.067;
 f.head.rotation.z+=tilt;
 f.head.rotation.y-=turn*.34;
 f.body.rotation.y=turn*.25;
 const wave=still||gesture?0:Math.pow(Math.max(0,Math.cos(t*.76)),10);
 f.hands.forEach((arm,j)=>{
  const side=j?1:-1,free=j||!f.tool;
  arm.rotation.z+=side*(width-.315);
  if(free)f.elbows[j].rotation.x+=(j?right:left)+.37;
  if(free&&f.kind===4&&j)arm.rotation.y=-.67;
  if(free&&f.kind===3&&j)arm.rotation.x=-.393;
  if(free&&f.kind===1)arm.rotation.y=-side*.44;
 });
 if(f.pal){
  f.hands.forEach((arm,j)=>arm.rotation.z-=.155*(j?1:-1));
  f.head.rotation.y+=.045*Math.sin(t*1.78);
  f.tail.rotation.y=1.07+.19*Math.sin(t*2.6);
 }
 f.hands[1].rotation.z+=wave*1.38;
 f.elbows[1].rotation.z+=wave*(.71+.28*Math.sin(t*15));
 f.hips.position.y+=attack*.32;
 f.acting.x-=attack*7;
}

export function holdTool(f,attack=0){
 if(!f.tool)return;
 // Cancel the hand's pitch before aligning the grip. The attachment point
 // follows the palm through arm swings, strafing and the release of a pulse.
 f.grip.quaternion.copy(f.hands[0].quaternion).multiply(f.elbows[0].quaternion)
  .multiply(f.paws[0].quaternion).invert();
 f.grip.rotateZ(.21);
 f.grip.rotateX(-1.32+attack*1.06);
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
