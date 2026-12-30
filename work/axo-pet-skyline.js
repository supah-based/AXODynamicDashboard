// The skyline stages are built in world space. Platforms, pickup landings,
// the danger strip and the ball use the exact positions from the room.
import * as T from './three.module.js';
import {batch} from './props.js';
import {powers} from './axo-pet-field.mjs';
import {glow,enamel,badge,crest} from './temple.js';
import {skyWidth,goalX,goalY,goalRadius} from './axo-pet-sky.mjs';
import {segments,warning,hole,waveRadius,teamColors} from './axo-pet-heists.mjs';
import {kits} from './axo-pet-combat.mjs';
const pi=Math.PI,tau=2*pi;
const box=new T.BoxGeometry(),disc=new T.CylinderGeometry(1,1,1,24);
const hoop=new T.TorusGeometry(1,.055,8,48),glass=new T.SphereGeometry(1,20,14);
const gem=new T.OctahedronGeometry(1),spark=new T.IcosahedronGeometry(1,0);
const core=new T.MeshStandardMaterial({vertexColors:true,metalness:.45,roughness:.48});
const paint=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const palette=new Map();
function bright(c){
 if(!palette.has(c))palette.set(c,new T.MeshBasicMaterial({color:c,toneMapped:false}));
 return palette.get(c);
}
const group=p=>{const g=new T.Group();p.add(g);return g;};
function part(p,geo,m,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){
 const a=new T.Mesh(geo,m);p.add(a);a.position.set(x,y,z);a.scale.set(sx,sy,sz);return a;
}
const skins={
 vault:[0x174138,0xba793d,0x68ffbe,0xffcb56],
 rugfall:[0x391531,0x782d59,0xff72ce,0xffca64],
 climb:[0x153950,0x35687c,0x50ffdf,0xbaff32],
 wallet:[0x21274e,0x505491,0x8be4ff,0xff88ad],
 ball:[0x322137,0x8b4937,0xffbc41,0x79f6fc]
};
const cache=new Map();
const vent=new T.CylinderGeometry(.76,1,1,10);
const rivet=new T.IcosahedronGeometry(1,0);
function platform(mode,width,floor){
 const key=mode+':'+width+':'+floor;
 if(cache.has(key))return cache.get(key);
 const [base,ridge,hue,aux]=skins[mode],w=width,d=floor?2.36:1.04;
 const plates=batch((a)=>{
  const plate=(c,x,y,z,dx,dy,dz,angle=0)=>a(box,c,x,y,z,dx,dy,dz,0,0,angle);
  plate(base,0,-.181,0,2*w-.1,.327,2*d);
  plate(ridge,0,-.043,0,2*w,.08,2*d);
  plate(0x111828,0,-.198,d,2*w-.34,.17,.078);
  plate(0x192331,0,-.39,0,2*w-.6,.145,d*1.78);
  const stripes=floor?24:6;
  for(let i=0;i<stripes;i++){
   const x=(i+.5-stripes/2)*((w-.16)*2/stripes);
   plate(i%2?ridge:base,x,-.021,0,(w-.16)*2/stripes-.024,.04,1.66*d);
   plate(0x151d2b,x,-.315,d-.03,.078,.147,.175);
   if(floor)plate(i%2?base:ridge,x,-.69,0,.68,.65,d*1.701);
  }
  for(const side of [-1,1]){
   plate(ridge,side*(w-.144),-.176,0,.24,.31,2*d+.082);
   plate(0x061924,side*(w-.52),-.31,d+.034,.948,.301,.076,side*.11);
   plate(0x1d152c,side*(w-.31),-.39,0,.35,.29,d*1.65,-side*.67);
   if(!floor){
    // Recessed suspension links, ceramic heat shields and paired vector
    // nozzles. All the working parts live under the actual walkable top.
    const x=side*(w-.54);
    for(const z of [-.57,.57]){
     plate(0x151f33,x,-.36,z,.662,.204,.637);
     a(vent,ridge,x,-.468,z,.217,.234,.217);
     a(vent,0x243145,x,-.546,z,.243,.107,.243);
     a(vent,ridge,x,-.62,z,.218,.065,.218);
     for(const pivot of [-1,1])a(box,ridge,x+pivot*.27,-.434,z,.105,.287,.151,0,0,pivot*.47);
    }
    for(const z of [-1,1]){
     plate(0x233d47,x,-.308,z*.874,.847,.159,.178);
     for(const dx of [-.25,.25])a(rivet,aux,x+dx,-.31,z*.976,.065,.062,.032);
    }
    // Each venue has its own silhouette under the shared landing plane.
    const edge=side*(w-.235);
    if(mode==='rugfall'){
     plate(0xd78642,edge,-.382,1.012,.383,.098,.128);
     for(let j=0;j<4;j++){
      const dx=side*(w-.12-j*.121);
      a(vent,j%2?0xa03472:0xea8747,dx,-.519,1.036,.069,.29-.044*j,.068);
     }
    }else if(mode==='vault'){
     plate(0xbd7332,edge,-.255,1.123,.43,.423,.127,.786);
     plate(0x392239,edge,-.255,1.193,.295,.286,.07,.786);
     plate(0xb68243,side*(w-.89),-.366,.833,.881,.136,.174,side*.174);
    }else if(mode==='wallet'){
     for(let j=0;j<3;j++){
      const dx=side*(w-.135-j*.183);
      a(gem,0x775ca8,dx,-.31,1.026,.144,.51-.104*j,.12,0,side*(.29-j*.094));
     }
    }else if(mode==='climb'){
     for(let j=0;j<3;j++){
      plate(j===1?0x35736d:0xc99664,edge+side*(.154-j*.105),-.181-.145*j,
       .061,.344,.076,2.214-j*.281,side*(.46-.11*j));
     }
    }else{
     plate(0xdb6339,edge,-.302,1.077,.476,.152,.128,side*.69);
     plate(0xd39049,edge-.214*side,-.437,1.077,.385,.134,.128,side*.669);
    }
    for(let n=0;n<3;n++)plate(0x364052,side*(.157+.27*n),-.393,.625,.116,.226,.312,side*.556);
   }
   if(mode==='wallet'){
    a(disc,base,side*(w-.413),-.376,0,.277,.323,.277);
    a(disc,hue,side*(w-.413),-.564,0,.192,.087,.192);
   }else if(mode==='climb'){
    plate(0x337173,side*(w-.162),-.177,.012,.122,.42,d*2.15);
    plate(0x34716c,side*(w-.129),-.34,0,.181,.172,2*d+.08,.45*side);
   }else{
    for(let i=0;i<4;i++)plate(0xfe9d34,side*(w-.194-i*.157),-.198,d+.054,.073,.207,.046,.53);
   }
   if(floor){
    for(let j=0;j<4;j++){
     for(const k of [-1,1])plate(0x40525d,side*(3.74+1.6*j),-.562,1.964,.085,.78,.163,k*.81);
     const x=side*(2.93+1.6*j);
     plate(ridge,x,-1.13,0,1.16,.62,d*1.37);
     a(disc,base,x,-1.52,0,.54,.67,.54);
     a(disc,hue,x,-1.872,0,.46,.075,.46);
     plate(0x101324,x,-.711,d-.27,1.452,.34,.197);
    }
   }
  }
 });
 const lights=batch(a=>{
  a(box,hue,0,-.063,d+.035,2*w-.09,.054,.047);
  a(box,hue,0,-.059,-d,2*w-.16,.053,.041);
  const count=floor?19:5;
  for(let i=0;i<count;i++){
   const x=(i+.5-count/2)*(w-.46)*2/count;
   a(box,i%2?hue:aux,x,-.203,d+.047,floor?.514:.19,.048,.045);
  }
  for(const sign of [-1,1]){
   if(!floor){
    for(const z of [-.57,.57])a(vent,hue,sign*(w-.54),-.654,z,.172,.051,.172);
    a(box,hue,sign*(w-.54),-.494,.779,.229,.054,.068);
   }
   if(!floor&&mode==='vault'){
    a(box,hue,sign*(w-.235),-.255,1.239,.175,.175,.039,0,0,.785);
   }else if(!floor&&mode==='wallet'){
    for(let j=0;j<3;j++)a(gem,j===1?aux:hue,sign*(w-.135-j*.183),-.385,1.067,.091,.389-j*.071,.108,0,0,sign*(.29-j*.094));
   }else{
    for(let j=0;j<3;j++)a(box,j===1?aux:hue,sign*(w-.34-.194*j),-.257,d+.113,.076,.187,.041,0,0,sign*-.53);
   }
   a(box,aux,sign*(w-.068),-.014,0,.063,.06,2*d+.07);
   const count=floor?9:2;
   for(let j=0;j<count;j++){
    const x=sign*(w-.293-j*(floor?.872:.157));
    a(box,aux,x,.009,.52*d,.074,.019,.316,.38*sign);
    if(floor)a(box,j%2?hue:aux,x,-.712,d-.156,.48,.081,.017);
   }
  }
 });
 const result={plates,lights};cache.set(key,result);return result;
}
const labelPlane=new T.PlaneGeometry(1,1),lettering=new Map();
function sign(p,label,c,w,x,y,z){
 const key=label+c;
 if(!lettering.has(key)){
  const sheet=document.createElement('canvas');sheet.width=768;sheet.height=128;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#061322';ctx.fillRect(0,0,768,128);
  ctx.strokeStyle=c;ctx.lineWidth=7;ctx.strokeRect(4,4,760,120);
  ctx.fillStyle=c;ctx.font='italic 1000 81px Arial';ctx.textAlign='center';ctx.fillText(label,380,94,695);
  const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;
  lettering.set(key,new T.MeshBasicMaterial({map:tex,toneMapped:false}));
 }
 return part(p,labelPlane,lettering.get(key),x,y,z,w,w/6,1);
}
// Glazed enamel. Reuse the printed deck and its UVs for the varnish,
// localized supply glow and contact reflection, with no second camera.
const deckContact=e=>e.kind==='hit'||e.kind==='parry'||e.kind==='break'||e.kind==='block';
function glaze(texture,mode,base){
 const [,rim,hue,aux]=skins[mode];
 const uniforms={ink:{value:texture},hue:{value:new T.Color(hue)},aux:{value:new T.Color(aux)},
  glint:{value:new T.Color(rim).lerp(new T.Color(aux),.4)},clock:{value:0},
  signal:{value:new T.Color()},charge:{value:0},target:{value:0},
  shock:{value:new T.Vector3(0,0,9)},tone:{value:new T.Color()}};
 const material=new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,
  vertexShader:`
   varying vec2 uv0;varying vec3 point;
   void main(){
    uv0=uv;
    vec4 p=modelMatrix*vec4(position,1.);
    point=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D ink;
   uniform vec3 hue,aux,signal,shock,tone,glint;
   uniform float clock,charge,target;
   varying vec2 uv0;
   varying vec3 point;
   void main(){
    vec2 p=uv0*2.-1.;
    vec3 viewDir=normalize(cameraPosition-point);
    vec3 print=texture2D(ink,uv0).rgb;
    float rim=max(abs(p.x),abs(p.y));
    // Broad reflection of the opposing floodlights with a low, brushed
    // metallic lobe. The highlight travels with the viewing angle.
    float brush=sin(point.x*3.1+point.z*8.2)*.012;
    vec3 r=reflect(-viewDir,normalize(vec3(brush,1.,.04)));
    float light=r.x*3.88+r.z*.71+.31*point.x+.37*point.z+clock*.26;
    float bands=.5+.5*cos(light);
    float sheen=pow(bands,7.)+.31*pow(.5+.5*cos(light*2.7+.61),17.);
    float edge=pow(1.-abs(viewDir.y),2.);
    vec3 metal=print*(.74+.13*bands)+(.021+.39*edge)*sheen*(.19+glint);
    metal+=hue*(.009+.066*pow(rim,9.));
    float trim=smoothstep(.835,1.,rim);
    metal+=aux*trim*(.024+.38*pow(.5+.5*cos(clock*2.27-7.*p.x+2.8*p.y),10.));
    #ifdef GLASS
     float ripple=sin(point.x*2.5+clock*.74)+cos(point.z*3.2-point.x*1.03+clock*.83);
     metal+=hue*.12*pow(1.-min(1.,abs(ripple)*.76),4.);
    #endif
    // Objective beacons keep the artwork legible through the gold wash.
    vec3 objectiveTint=mix(vec3(1.,.51,.018),vec3(1.,.082,.006),max(0.,target-1.));
    metal=mix(metal,objectiveTint*(.41+rim*.32+trim*.46+print.g*.57)+print*.48,min(1.,target));
    metal+=signal*charge*(.48-.34*rim+trim*.46);
    vec2 delta=point.xy-shock.xy;
    float distance2=dot(delta,delta)+p.y*p.y*1.7;
    float front=distance2-shock.z*shock.z*10.;
    float wave=1./(1.+front*front*6.);
    metal+=tone*max(0.,1.-shock.z)*(.53*wave+1.24/(1.+distance2*1.58));
    gl_FragColor=vec4(metal,1.);
    #include <colorspace_fragment>
   }`,
  defines:mode==='wallet'?{GLASS:1}:{}
 });
 material.userData.element=true;
 return {material,step(game,index,t,still){
  uniforms.clock.value=still?0:t;
  const beacon=game.sky.beacon;
  uniforms.target.value=!base&&beacon?.pad===index?(beacon.contested?2:1):0;
  const drop=!base&&game.field?.drops.find(d=>d.pad===index);
  const c=drop&&powers[drop.kind]?.color;
  uniforms.charge.value=c?(still?.31:.33+.12*Math.sin(t*3)):0;
  if(c)uniforms.signal.value.set(c);
  const e=game.impacts?.findLast(deckContact),elapsed=e?(game.frame-e.at)/12:-1;
  if(still||elapsed<0||elapsed>1){
   uniforms.shock.value.z=9;
  }else{
   uniforms.shock.value.set(e.x,e.y,elapsed);
   const form=game.players[e.i]?.gear?.form??0;
   uniforms.tone.value.set(e.kind==='hit'?kits[form]?.color||hue:0x8cffff);
  }
 }};
}
// Recessed runway panels and luminous landing marks. One enamel map per
// venue and deck type, shared by every moving platform in the room.
function runway(parent,mode,w,floor){
 const colors=skins[mode],hex=n=>'#'+n.toString(16).padStart(6,'0');
 const hue=hex(colors[2]),aux=hex(colors[3]),d=floor?2.36:1.04;
 const deck=enamel('steel:'+mode+floor,floor?2048:768,512,(c,W,H)=>{
  const wash=c.createLinearGradient(0,0,0,H);
  wash.addColorStop(0,'#1b3847');wash.addColorStop(.31,hex(colors[0]));
  wash.addColorStop(.8,'#0e2031');wash.addColorStop(1,'#293647');
  c.fillStyle=wash;c.fillRect(0,0,W,H);
  // Print into the cached map once. Each venue has its own substrate:
  // lattice silk, banknote guilloché, pressure glass, scallops or vents.
  c.save();
  c.lineWidth=3;c.strokeStyle=aux;c.globalAlpha=.27;
  if(mode==='vault'){
   for(let j=0;j<20;j++){
    c.strokeStyle=j%3?aux:hue;c.beginPath();
    for(let i=0;i<=W;i+=4)c.lineTo(i,H/2+164*Math.sin(i*.012+j*.317)*Math.sin(i*.026-j*.109));
    c.stroke();
   }
  }else if(mode==='climb'){
   for(let y=0;y<H+120;y+=48)for(let x=(y%96?-48:0);x<W+50;x+=96){
    c.fillStyle='#153950';
    for(let i=4;i>0;i--){
     c.beginPath();c.arc(x,y,11.8*i,pi,tau);
     if(i===4)c.fill();c.stroke();
    }
   }
  }else if(mode==='wallet'){
   for(let y=0;y<H+48;y+=81)for(let x=y%162?-47:0;x<W+44;x+=94){
    c.beginPath();
    for(let j=0;j<7;j++)c.lineTo(x+Math.sin(j*pi/3)*51,y+Math.cos(j*pi/3)*51);
    c.stroke();
   }
  }else if(mode==='rugfall'){
   c.lineWidth=6;
   for(let x=-H;x<W+H;x+=69)for(const d of [-1,1]){
    c.beginPath();c.moveTo(x,0);c.lineTo(x+d*H,H);c.stroke();
   }
  }else{
   c.fillStyle='#010710';c.globalAlpha=.59;
   for(let i=0;i<W;i+=32)for(let j=0;j<H;j+=27)c.fillRect(i+(j%54?16:0),j,21,9);
  }
  c.restore();
  const n=floor?16:6,step=W/n;
  for(let j=0;j<n;j++){
   const x=j*step;
   c.fillStyle='#061320';c.fillRect(x,0,4,H);
   c.fillStyle='#91b6b942';c.fillRect(x+4,0,4,H);
   for(const y of [65,443]){
    c.fillStyle='#10212a';c.fillRect(x+12,y,step-24,9);
    c.fillStyle='#95bbbe77';c.fillRect(x+12,y,step-24,3);
   }
   for(const dx of [18,step-19])for(const y of [103,407]){
    c.fillStyle='#91b7b4';c.fillRect(x+dx,y,6,6);
   }
  }
  for(const y of [13,482]){
   c.fillStyle=hue;c.fillRect(7,y,W-14,10);
   c.fillStyle='#08121c';c.fillRect(0,y+11,W,5);
  }
  for(const s of [-1,1]){
   c.save();c.translate(s===1?0:W,H*.5);c.scale(s,1);
   c.fillStyle='#09131d';c.fillRect(0,-201,step*1.13,402);
   for(let j=0;j<3;j++){
    c.fillStyle=j===1?aux:hue;c.globalAlpha=j===0?.34:j===1?.58:.93;
    c.fill(new Path2D('M0 -124L38 -124L92 0L38 124L0 124L55 0Z'));c.translate(55,0);
   }
   if(floor){
    c.fillStyle=aux;c.fillRect(86,-126,6,252);
    c.fillStyle='#719aa999';c.fillRect(102,-126,381,6);c.fillRect(102,120,381,6);
   }
   c.restore();
  }
  // The playing lines and central crest identify the district even on
  // a narrow screen. Use the same baked surface as the exposed deck.
  const insignia={
   vault:'M0 -100L94 -18L0 108L-94 -18ZM-94 -18H94 M-39 -18L0 108L39 -18L0 -100L-39 -18',
   wallet:'M-40 -95H78L10 -12H68L-59 110L-16 21H-81Z',
   climb:'M-86 -78L0 25L86 -78M-86 10L0 113L86 10',
   ball:'M0 -95L89 -30L53 72H-53L-89 -30ZM0 -95V-153 M89 -30L149 -52M53 72L89 121M-53 72L-89 121M-89 -30L-149 -52',
   rugfall:'M0 -104L103 0L0 104L-103 0ZM0 -46L46 0L0 46L-46 0Z'
  };
  c.save();
  c.lineCap=c.lineJoin='round';
  c.globalAlpha=floor?.64:.52;
  c.lineWidth=7;
  if(floor)for(const side of [-1,1]){
   c.save();c.translate(side===1?0:W,H*.5);c.scale(side,1);
   c.strokeStyle=aux;
   if(mode==='ball'){
    c.stroke(new Path2D('M282 -225V-141C588 -141 588 141 282 141V225M1024 -215V215'));
   }else if(mode==='climb'){
    // Two sprays of inlaid cherry blossoms.
    c.stroke(new Path2D('M255 94Q412 61 506 -45T767 -148M435 15Q513 12 591 65M639 -101L706 -54M378 48L357 -36'));
    for(const [x,y,r] of [[356,-46,36],[524,-48,66],[705,-52,36],[594,65,41]]){
     c.save();c.translate(x,y);
     c.fillStyle='#ffafbd';
     for(let i=0;i<5;i++){
      c.rotate(tau/5);c.beginPath();c.ellipse(0,-r*.62,r*.29,r*.46,0,0,tau);c.fill();
     }
     c.restore();
    }
   }else if(mode==='wallet'){
    c.stroke(new Path2D('M277 -90H517L632 26H728M265 74H397L438 116H659'));
    for(const [x,y] of [[728,26],[659,116],[276,-90]]){c.beginPath();c.arc(x,y,16,0,tau);c.stroke();}
   }else{
    c.strokeStyle=aux;c.lineWidth=10;
    for(let j=0;j<3;j++){
     c.save();c.translate(375+j*163,0);
     c.stroke(new Path2D('M-87 0L0 -91L87 0L0 91Z'));
     c.rotate(pi/4);
     c.fillStyle=hue;c.fillRect(-21,-21,42,42);
     c.restore();
    }
   }
   c.restore();
  }
  c.translate(W/2,H/2);
  if(!floor)c.scale(1.015,1.4);
  const polish=c.createRadialGradient(0,0,27,0,0,208);
  polish.addColorStop(0,'#1d3347');polish.addColorStop(.8,'#0c182b');polish.addColorStop(1,'#0c182b00');
  c.fillStyle=polish;c.fillRect(-216,-216,432,432);
  c.strokeStyle=hue;c.lineWidth=8;c.beginPath();c.arc(0,0,161,0,tau);c.stroke();
  c.strokeStyle=aux;c.lineWidth=12;
  for(let i=0;i<12;i++){
   c.beginPath();c.arc(0,0,183,i*tau/12,i*tau/12+.214);c.stroke();
  }
  c.strokeStyle=hue;c.lineWidth=mode==='climb'?31:15;
  c.stroke(new Path2D(insignia[mode]));
  c.restore();
 });
 const finish=glaze(deck.map,mode,floor);
 const top=part(parent,labelPlane,finish.material,0,.005,0,2*w-.1,d*1.97,1);top.rotation.x=-pi*.5;
 if(floor){
  badge(parent,1.34,0,-.565,2.482).rotation.x=-.14;
  for(const s of [-1,1]){
   const marks={vault:['DIAMOND','HANDS'],wallet:['COLD','STORAGE'],climb:['CANDLE','CLIMB'],ball:['GAS','WORKS']};
   const panel=sign(parent,marks[mode][s<0?0:1],hue,2.51,2.02*s,-.525,2.458);
   panel.scale.y=.559;
  }
 }else{
  const face=enamel('vent:'+mode,768,96,(c,W,H)=>{
   c.fillStyle='#061421';c.fillRect(0,0,W,H);
   for(let k=0;k<2;k++){
    c.save();if(k){c.translate(W,0);c.scale(-1,1);}
    const shine=c.createLinearGradient(0,0,295,0);
    shine.addColorStop(0,hue);shine.addColorStop(1,'#153641');
    c.fillStyle=shine;c.fillRect(0,28,299,14);
    for(let i=0;i<9;i++)c.fillRect(8+i*33,57,20,7);
    c.restore();
   }
   crest(c,384,50,48);
  });
  part(parent,labelPlane,face,0,-.225,d+.075,w*1.22,.344,1);
 }
 return finish.step;
}
// Two exhausts and a bounce light under each tile, all in one pass.
// A touchdown pulses the engines as the feet meet the authoritative pad.
const plumePlane=new T.PlaneGeometry(1,1),lipZ=-1.37;
function turbines(parent,g,hue){
 const uniforms={clock:{value:0}},enginePairs=g.sky.pads.length;
 const base=new T.Color(hue),tint=new T.Color(),light=new T.Color();
 const nozzles=2*enginePairs+(g.rugs?0:8);
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec2 offset;
   varying float thrust;
   varying vec3 tone;
   void main(){
    tone=instanceColor;offset=position.xy*2.;
    thrust=instanceMatrix[1].y;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float clock;
   varying vec3 tone;
   varying vec2 offset;
   varying float thrust;
   void main(){
    float h=max(0.,offset.y*.5+.5);
    float r=abs(offset.x);
    float jet=pow(h,1.54)*(1.-smoothstep(.0,.63,r/(.22+.78*h)));
    float halo=h*(1.-smoothstep(.0,1.,r));
    float flow=.88+.12*sin(18.*h+clock*12.);
    float ring=pow(h,2.4)*(.5+.5*cos(h*16.-clock*7.));
    jet+=.28*ring*(1.-smoothstep(.0,.13,abs(r-.22*h)));
    vec3 rgb=mix(tone,vec3(.85,.96,1.),jet*jet);
    gl_FragColor=vec4(rgb,(jet*.73*flow+halo*.35)*(.44+.41*min(1.7,thrust)));
    #include <colorspace_fragment>
   }`});
 mat.userData.element=true;
 const exhaust=new T.InstancedMesh(plumePlane,mat,nozzles);
 exhaust.setColorAt(0,base);
 exhaust.instanceColor.setUsage(T.DynamicDrawUsage);
 exhaust.instanceMatrix.setUsage(T.DynamicDrawUsage);
 exhaust.frustumCulled=false;parent.add(exhaust);
 const matrix=new T.Matrix4(),occupied=[],landed=[];
 return (pads,t,still,game)=>{
  uniforms.clock.value=still?0:t;
  // The undercarriage glows gold on a goal, or in the team hue on a bank.
  // Lights, exhausts and the scoring beacon all use the same event tick.
  const v=game.vault,b=game.sky.ball;
  const scored=v?.scored??b?.goal;
  const age=scored==null?99:game.frame-scored;
  const charge=still||age<0||age>=33?0:Math.sin(pi*age/33);
  light.set(v?teamColors[v.by||0]:0xffcb68);
  for(let j=2*enginePairs;j<nozzles;j++){
   const k=(j-2*enginePairs)%4,s=j<2*enginePairs+4?-1:1;
   const h=still?1.13:1.55+.21*Math.sin(t*5.36+.84*k)+charge*.94;
   matrix.makeScale(2.28,h,1);
   matrix.setPosition((2.93+1.6*k)*s,-1.908-h/2,0);
   exhaust.setMatrixAt(j,matrix);
   exhaust.setColorAt(j,tint.copy(base).lerp(light,charge));
  }
  pads.forEach((pad,i)=>{
   const active=game.players.some(f=>f.lives&&f.deck===i);
   if(active&&!occupied[i])landed[i]=t;
   occupied[i]=active;
   const boost=active&&!still?Math.max(0,1-(t-landed[i])/.38):0;
   const h=still?.51:.59+.087*Math.sin(5.3*t+i)+boost*.41+(active?.12:0);
   const item=game.field?.drops.find(d=>d.pad===i);
   if(item&&powers[item.kind])tint.set(powers[item.kind].color);
   else if(game.sky.beacon?.pad===i)tint.set(0xffde41);
   else if(v?.target===i)tint.set(0x6fffba);
   else tint.copy(base).lerp(light,charge);
   tint.multiplyScalar(1+boost*.5);
   matrix.makeScale(.891,h,1);
   for(let j=0;j<2;j++){
    matrix.setPosition(pad.x+(j?1:-1)*(pad.w-.54),pad.h-.636-h/2,lipZ+.573);
    exhaust.setMatrixAt(2*i+j,matrix);exhaust.setColorAt(2*i+j,tint);
   }
  });
  exhaust.instanceMatrix.needsUpdate=true;exhaust.instanceColor.needsUpdate=true;
 };
}
function pads(parent,g){
 const floor=group(parent),hue=skins[g.mode][2];
 const construct=(root,w,base)=>{
  const {plates,lights}=platform(g.mode,w,base);
  part(root,plates,core);part(root,lights,paint);return runway(root,g.mode,w,base);
 };
 const floorLight=!g.rugs?construct(floor,skyWidth,true):null;

 const jets=turbines(parent,g,hue);
 const tiles=g.sky.pads.map(p=>{
  const root=group(parent),shine=construct(root,p.w,false);
  const arrow=[-1,1].map(side=>part(root,gem,bright(0xffdf36),side*(p.w-.179),.316,.952,.12,.33,.13));
  return (a,i,t,still,game)=>{
   // Even the brass trim must sit behind the Z=0 action plane
   // or a low shelf can cut through a fighter's face.
   root.position.set(a.x,a.h,lipZ);
   shine(game,i,t,still);
   arrow.forEach(v=>{v.visible=game.sky.beacon?.pad===i;v.position.y=still?.38:.38+.1*Math.sin(t*5.2);});
  };
 });
 const wall=group(parent);
 const amber=bright(0xff395c),up=bright(0x75ff77);
 const strip=part(wall,box,amber,0,.049,0,skyWidth*2,.068,2.92);
 const beams=Array.from({length:16},(_,i)=>part(wall,gem,amber,(i-7.5)*skyWidth/8.25,0,.64,.187,.47,.12));
 const warn=sign(wall,'SELL-OFF','#ff9477',6.68,0,-.55,2.68);
 const rally=sign(wall,'BULL RUN','#b9ff66',6.68,0,-.55,2.68);
 return (s,t,still,game)=>{
  jets(s.pads,t,still,game);
  floorLight?.(game,-1,t,still);
  tiles.forEach((f,i)=>f(s.pads[i],i,t,still,game));
  wall.visible=!!s.storm;
  if(!s.storm)return;
  const {bull,age}=s.storm,u=Math.max(0,age-59)/18;
  warn.visible=!bull;rally.visible=bull;
  strip.material=bull?up:amber;
  for(const [i,v] of beams.entries()){
   v.material=strip.material;v.position.y=u?(bull?2.7:1.35)*u:.134;
   v.scale.y=u?.83*Math.sin(u*pi):still?.12:.144+.083*Math.sin(t*9+i);
  }
 };
}
function climb(parent){
 const root=group(parent),jewel=part(root,gem,bright(0xffd048),0,1.06,0,.276,.492,.276);
 glow(root,0xffad39,2.4,0,.963,0,.81);
 const guide=group(parent),marker=bright(0xa6fff6);
 const next=sign(guide,'NEXT','#a6fff6',1.71,0,.49,0);next.scale.y=.39;
 const stripe=part(guide,box,marker,0,.026,0,1,.047,.09);
 for(const side of [-1,1])part(guide,box,marker,side*.084,.159,0,.22,.047,.045,0).rotation.z=side*.51;
 const banner=sign(root,'▲ HOLD','#fff18e',1.73,0,.428,0);
 const border=part(root,hoop,bright(0xffcd46),0,1.074,0,.552);
 return (s,t)=>{
  const b=s.beacon,p=s.pads[b.pad];
  guide.visible=b.upcoming!=null;
  if(guide.visible){
   const pad=s.pads[b.upcoming];
   guide.position.set(pad.x,pad.h,-.161);stripe.scale.x=2*pad.w;
  }
  root.position.set(p.x,p.h,-.73);
  jewel.rotation.y=t*3.67;jewel.position.y=1.09+.071*Math.sin(t*4.79);
  border.rotation.y=.56*Math.sin(t*2.61);
  border.material=bright(b.contested?0xff634e:b.owner!=null?0xbdff3a:0xffe26b);
  banner.visible=b.owner===null&&!b.contested;
 };
}
function wallet(parent){
 const bag=group(parent);
 part(bag,box,bright(0x2d0b32),0,0,0,.97,.72,.24);
 part(bag,box,bright(0xf7495e),0,0,.148,.87,.57,.091);
 part(bag,box,bright(0x641d2f),.267,.034,.22,.46,.276,.091);
 part(bag,glass,bright(0xffdd76),.173,.021,.291,.071);
 part(bag,box,bright(0xf8c34c),.061,.407,0,.69,.21,.08).rotation.z=.24;
 const ring=part(bag,hoop,bright(0xff6952),0,0,0,.689);
 const flare=glow(bag,0xff3232,3.8,0,0,-.08,.88);
 const pop=group(parent),wave=part(pop,hoop,bright(0xff6935));
 const receipts=Array.from({length:14},(_,j)=>part(pop,box,bright([0xffcf3c,0xff3d51,0xfff9cd][j%3])));
 const target=part(parent,hoop,bright(0xff5773));target.rotation.x=-pi*.5;
 return (s,t,still,g)=>{
  const w=s.wallet,p=g.players[w.owner];
  const age=(g.frame-w.burnAt)/19;
  pop.visible=!still&&age>=0&&age<1&&!g.over;
  if(pop.visible){
   pop.position.set(w.burnX,w.burnH,.2);wave.visible=age<.48;
   wave.scale.setScalar(.76+age*3.4);
   receipts.forEach((v,j)=>{
    const a=j*2.39,r=(1.34+.236*(j%7))*(1-(1-age)**3);
    v.position.set(r*Math.cos(a),r*Math.sin(a)+age*(2.45-3.68*age),.182);
    v.scale.set(.343,.153,.029).multiplyScalar(1-age);v.rotation.set(a+age*9,j,age*5+j);
   });
  }
  bag.visible=target.visible=!!p&&!g.over;
  if(!bag.visible)return;
  const urgent=w.at-g.frame<75;
  bag.position.set(p.x,p.h+2.35,.45);bag.rotation.z=.137*Math.sin(t*5.2);
  target.position.set(p.x,p.h+.1,0);target.scale.setScalar(.91+.03*Math.sin(t*8));
  ring.scale.setScalar(.683+.047*Math.sin(t*8));
  flare.material.opacity=urgent?.91:.64;
  bag.scale.setScalar(urgent?1.18:.91);
 };
}
// Draw a short, tapered path behind a pass or return. Reverse the same
// discrete gravity step as the simulation instead of extrapolating ahead
// of the object. This survives skipped socket frames and camera changes.
function arcTail(root,gravity){
 const trail=new T.InstancedMesh(gem,bright(0xffffff),7);
 const m=new T.Matrix4(),scale=new T.Vector3();
 trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
 trail.frustumCulled=false;root.add(trail);
 return (obj,age,tint)=>{
  trail.visible=age>0;
  if(!trail.visible)return;
  trail.material=bright(tint);
  trail.count=Math.min(7,Math.floor(age/.78));
  for(let i=0;i<trail.count;i++){
   const back=(i+1)*.78,weight=1-i/8;
   const x=obj.x-obj.vx*back,y=obj.h-obj.vy*back-gravity*back*(back+1)/2;
   m.makeRotationZ(Math.atan2(obj.vy+gravity*back,obj.vx));
   m.scale(scale.set(.29*weight,.117*weight,.09*weight));m.setPosition(x,y,.4);
   trail.setMatrixAt(i,m);
  }
  trail.instanceMatrix.needsUpdate=true;
 };
}
// A flared energy net begins at the exact goal radius and tapers away
// from the play area. A successful shot ripples down its diamond mesh.
function goalNet(socket,side){
 const shape=new T.CylinderGeometry(goalRadius*.62,goalRadius,1.52,40,1,true);
 // Shear the opening to the same three-quarter angle as its metal rim.
 const points=shape.attributes.position;
 for(let i=0;i<points.count;i++){
  const depth=points.getY(i)+.76;
  const z=points.getZ(i),blend=1-depth/1.52;
  points.setY(i,points.getY(i)-z*Math.cos(1.11)*blend);
  points.setZ(i,z*(1-(1-Math.sin(1.11))*blend));
 }
 shape.userData.temporary=true;
 const uniforms={clock:{value:0},score:{value:2}};
 const net=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms,
  vertexShader:`
   varying vec2 uv0;uniform float score;
   void main(){
    uv0=uv;
    vec3 p=position;
    p.y+=uv.y*.64*max(0.,1.-score);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform float clock,score;
   varying vec2 uv0;
   void main(){
    float h=uv0.y;
    vec2 weave=uv0.x*13.+vec2(1.,-1.)*h*3.1;
    vec2 d=abs(fract(weave+.5)-.5);
    float line=1.-smoothstep(.035,.035+clamp(fwidth(weave.x),.012,.24),min(d.x,d.y));
    float flow=.5+.5*cos(clock*3.-10.*h);
    float wave=1.-smoothstep(.001,.29,abs(h-1.6*score));
    vec3 tint=mix(vec3(.015,.39,.69),vec3(.11,.97,.76),flow);
    vec3 glow=mix(tint,vec3(1.,.51,.02),wave);
    gl_FragColor=vec4(glow,(.045+.42*line+.41*wave)*(.67+.33*h));
    #include <colorspace_fragment>
   }`});
 net.userData.element=true;net.forceSinglePass=true;
 const surface=part(socket,shape,net,side*.76,0,0);
 surface.rotation.z=-side*pi/2;
 const rim=part(socket,hoop,bright(0x6cb3d3),side*1.52,0,0,goalRadius*.62);
 rim.rotation.y=pi/2;
 return (t,age,still)=>{
  uniforms.clock.value=still?0:t;uniforms.score.value=still?2:age;
  rim.position.x=side*(1.52+.64*Math.max(0,1-uniforms.score.value));
 };
}
function goals(parent){
 const ball=group(parent);
 const skin=new T.MeshPhongMaterial({color:0xffcb25,emissive:0x9d5106,shininess:48});
 skin.userData.element=true;
 part(ball,glass,skin,0,0,0,.49);
 part(ball,hoop,bright(0xfff8a6),0,0,0,.495);
 for(const side of [-1,1])part(ball,hoop,bright(0x592c11),0,0,0,.49).rotation.y=side*.82;
 const tail=glow(ball,0xffba24,2.59,0,0,0,.61);
 const trail=arcTail(parent,.018),flash=part(parent,hoop,bright(0xa6fffd));
 const burst=group(parent),shards=Array.from({length:28},(_,i)=>part(burst,i%3?spark:box,bright([0xf8ff81,0x68ffda,0xffac2a][i%3])));
 const nets=[-1,1].map(side=>{
  const socket=group(parent);socket.position.set(side*goalX,goalY,0);
  const h=part(socket,hoop,bright(0x6fffc8),0,0,0,goalRadius);
  h.rotation.y=side*1.11;
  const pulse=goalNet(socket,side);
  const lip=part(socket,hoop,bright(0xffde70),side*.085,0,0,goalRadius*1.05);
  lip.rotation.y=h.rotation.y;
  sign(socket,'GOAL','#a3ffb3',1.79,side*.341,1.656,0);
  return {pulse,lamp:glow(socket,0x52ffe0,4.4,0,0,.19,.28)};
 });
 return (s,t,still,g)=>{
  const b=s.ball;
  const age=(g.frame-b.goal)/31;
  burst.visible=!still&&age>=0&&age<1;
  if(burst.visible){
   burst.position.set(b.side*goalX,goalY,.44);
   shards.forEach((v,j)=>{
    const a=1.38*Math.sin(j*2.9),r=(1+j%7*.84)*(1-(1-age)**2);
    v.position.set(-b.side*r*Math.cos(a),r*Math.sin(a)-3.4*age*age+1.6*age,.68*Math.sin(j*4)*age);
    v.rotation.set(a+age*7,j,age*8+j);v.scale.set(.075,.19,.05).multiplyScalar(1-age);
   });
  }
  ball.position.set(b.x,b.h,.68);ball.rotation.z=still?0:t*4.5;
  ball.scale.setScalar(b.wait?Math.max(.06,1-b.wait/24):1);
  const saved=g.frame-b.save?.at,perfect=b.save?.perfect;
  const tint=perfect?0x87faff:0xffcb25;
  skin.color.setHex(tint);skin.emissive.setHex(perfect?0x1374ae:0x9d5106);
  tail.material.color.setHex(tint);
  trail(b,!still&&perfect&&saved<=20?saved:0,tint);
  flash.visible=!still&&saved>=0&&saved<9;
  if(flash.visible){
   flash.position.set(b.save.x,b.save.h,-1.34);
   flash.material=bright(tint);flash.rotation.y=1.13;
   flash.scale.setScalar(.48+saved*(perfect?.159:.101));
  }
  tail.material.opacity=g.frame-b.hit<7?1:.54;
  nets.forEach(({lamp,pulse},i)=>{
   const scored=age>=0&&age<1&&b.side===(i?1:-1);
   lamp.material.opacity=scored&&!still?.24+.67*(1-age):.24;
   pulse(t,scored?age:2,still);
  });
 };
}

// Shot slots are reused for the whole room. A reflected shot keeps its
// original colour and gains a white halo, even after its owner changes.
function payload(root,sky){
 const body=group(root),head=part(body,gem,bright(0xffffff));
 const streak=part(body,gem,bright(0xffffff),-.52,0,0,.68,.054,.074);
 const trace=glow(body,0xffffff,1.71,0,0,0,.73);
 const circle=part(body,hoop,bright(0xfffbc3),0,0,0,.392);
 // The symbols face the camera even on the return flight.
 const badge=group(root);
 badge.rotation.x=sky?-.17:-.67;
 const decals=['FUD','GAS','×9','$','SELL','ICE','ZEN','REKT','LIFT','APE'].map((word,i)=>{
  const o=sign(badge,word,kits[i].color,.766,0,0,0);
  o.scale.y=.39;return o;
 });
 return (s,t)=>{
  body.visible=badge.visible=!!s;
  if(!s)return;
  const color=kits[s.form].color;
  badge.position.set(s.x,s.h+(sky?.063:.263),s.z+.43);
  decals.forEach((v,i)=>{v.visible=i===s.form;});
  body.position.set(s.x,s.h,s.z);body.rotation.y=Math.atan2(-s.dz,s.dx);
  head.geometry=[glass,gem,spark,disc,box,gem,glass,disc,box,hoop][s.form];head.material=streak.material=bright(color);
  head.scale.set(.309,s.form===3?.089:.236,s.form===4?.054:.228);
  head.rotation.set(s.form===3?1.23:t*7,t*5,t*12);
  trace.material.color.set(color);circle.visible=!!s.bounces||!!s.returning;
 };
}
function slam(root){
 const disk=group(root);
 const comet=group(root);
 glow(comet,0xff6a69,2.1,0,1.3,0,.74);
 for(const side of [-1,1]){
  const edge=part(comet,gem,bright(0xffc248),side*.624,1.32,0,.078,.98,.079);
  edge.rotation.z=-side*.19;
 }
 const hoop1=part(disk,hoop,bright(0xff8a36));hoop1.rotation.x=-pi*.5;
 const hoop2=part(disk,hoop,bright(0xffed96));hoop2.rotation.x=-pi*.5;
 const splinters=Array.from({length:10},(_,i)=>part(disk,gem,bright(i%2?0xffbe38:0xfff9cd)));
 return p=>{
  comet.visible=p.diving&&!!p.lives;comet.position.set(p.x,p.h,p.z);
  disk.visible=!!p.lives&&p.pulse>9&&[12,13].includes(p.swing);
  if(!disk.visible)return;
  const up=p.swing===12,u=(21-p.pulse)/12,h=Math.sin(pi*u);
  disk.position.set(p.x,p.h+.164,p.z);
  const reach=up?.9:2.73*(1-(1-u)**3);
  hoop1.scale.setScalar(reach);hoop1.position.y=up?u*2.7:0;
  hoop2.scale.setScalar(reach*.74);hoop2.position.y=up?u*2:.18;
  splinters.forEach((v,i)=>{
   const a=i/10*tau;
   v.position.set(reach*Math.cos(a),up?2.74*u:.35*h,reach*Math.sin(a));
   v.scale.set(.112,(up?.86:.56)*h,.153);
   v.rotation.z=up?.31:-Math.cos(a);
  });
  disk.scale.y=1-Math.max(0,(u-.72)/.28);
 };
}
// The safe tracks the physical deposit surface. The carrier, loose gem and
// pass all use the same world coordinates as the room server.
function safeHouse(root){
 const safe=group(root),loot=group(root),ring=group(safe);
 const mint=bright(0x5dffc0),gold=bright(0xffc356),ink=bright(0x0b201f);
 part(safe,disc,ink,0,0,0,1.08,.27,1.08).rotation.x=pi/2;
 for(const [r,m] of [[1.1,gold],[.93,mint],[.58,gold]])part(ring,hoop,m,0,0,.2,r);
 for(let i=0;i<12;i++){
  const a=i*tau/12;
  part(ring,box,i%3?gold:mint,.806*Math.cos(a),.806*Math.sin(a),.18,.16,.069,.15).rotation.z=a;
 }
 for(const s of [-1,1]){
  part(safe,box,gold,s*1.6,-.93,.16,1.02,.08,.28);
  part(safe,gem,mint,s*1.88,-.65,.16,.126,.284,.121);
 }
 sign(safe,'DEPOSIT','#85ffe0',2.45,0,1.26,.1).scale.y=.5;
 part(safe,gem,mint,0,0,.32,.38,.5,.38);
 glow(safe,0x6fffba,4.17,0,.13,.06,.52);
 const stone=part(loot,gem,new T.MeshStandardMaterial({color:0x9dffda,emissive:0x1af697,emissiveIntensity:.42,roughness:.19,flatShading:true}),0,0,0,.43,.58,.43);
 const band=part(loot,hoop,bright(0xf5ffe2),0,0,.03,.62);
 const trail=arcTail(root,.028);
 const pulse=part(root,hoop,mint);
 glow(loot,0x23ffa1,2.38,0,0,-.1,.79);
 stone.material.userData.element=true;
 const payout=Array.from({length:14},()=>part(root,disc,gold));
 return (s,t,still,g)=>{
  const v=g.vault,d=s.pads[v.target],age=(g.frame-v.scored)/31;
  safe.position.set(d.x,d.h+1.01,-1.28);
  ring.rotation.z=still?0:t*.42;
  loot.visible=!v.wait;loot.position.set(v.x,v.h+(still?0:.06*Math.sin(t*5)),.41);
  stone.rotation.y=still?.5:t*3.1;
  loot.scale.setScalar(v.carrier==null?1:.75);
  const receiver=v.relay&&g.players[v.relay.to],charged=receiver?.springJump;
  const side=g.players[v.flight?v.last:v.carrier]?.side;
  band.material=charged?gold:bright(teamColors[side]||0xf5ffe2);
  trail(v,v.flight&&!still?g.frame-v.pass+1:0,teamColors[side]||0xffffff);
  const elapsed=g.frame-v.relay?.at;
  pulse.visible=!!(receiver&&elapsed<12&&!still);
  if(pulse.visible){
   pulse.material=gold;pulse.rotation.x=pi*.424;
   pulse.position.set(receiver.x,receiver.h+.14+elapsed*.073,.16);
   pulse.scale.setScalar(.58+elapsed*.084);
  }
  const old=s.pads[v.target===3?4:3];
  payout.forEach((m,i)=>{
   m.visible=!still&&age>=0&&age<1;
   if(!m.visible)return;
   m.position.set(old.x+age*(i%7-3)*1.24,old.h+1+age*(i%5+5)-9*age*age,-.73+age*(i%3));
   m.scale.set(.18,.034,.18).multiplyScalar(1-age*age);m.rotation.set(1.7+age*7,i,age*11);
  });
 };
}
function rugMarket(root){
 const w=2*skyWidth/segments;
 const wool=enamel('cashmere',512,288,(c,W,H)=>{
  c.fillStyle='#6b1752';c.fillRect(0,0,W,H);
  for(let i=0;i<5;i++){c.strokeStyle=i%2?'#f8b25b':'#d83691';c.lineWidth=7;c.strokeRect(7+i*10,8+i*8,W-14-i*20,H-16-i*16);}
  for(let i=0;i<32;i++){
   c.fillStyle=i%2?'#fbad68':'#ffb4eb';
   c.fillRect(18+i*15,18,8,7);c.fillRect(18+i*15,H-25,8,7);
  }
  for(const s of [-1,1])for(const v of [-1,1]){
   c.save();c.translate(W/2+166*s,H/2+64*v);
   c.rotate(Math.PI/4);c.fillStyle='#ffae4f';c.fillRect(-21,-21,42,42);
   c.fillStyle='#b62268';c.fillRect(-14,-14,28,28);c.restore();
  }
  c.save();c.translate(W/2,H/2);c.scale(1.8,1);c.rotate(pi/4);
  for(let i=66;i>9;i-=14){c.fillStyle=i%4?'#ffbf6a':'#d22483';c.fillRect(-i,-i,i*2,i*2);}
  c.restore();
 });
 if(!cache.has('loom'))cache.set('loom',batch(add=>{
  for(let i=-5;i<=5;i++){
   const x=i*.189,dip=Math.cos(i*.719)*.064;
   add(box,0xb34184,x,-.189,1.906,.137,.187,.055,0,0,.77);
   add(rivet,0xffbb60,x,-.27,1.973,.087,.089,.059);
   add(vent,Math.abs(i)%2?0xa2397d:0xd08b4a,x,-.437+dip,1.932,.062,.266,.062);
  }
 }));
 const pads=Array.from({length:segments},(_,i)=>{
  const tile=group(root),width=w-.044;
  part(tile,box,bright(0x451644),0,-.24,0,width,.46,3.8);
  part(tile,labelPlane,wool,0,.012,0,width,3.81,1).rotation.x=-pi/2;
  for(const s of [-1,1]){
   part(tile,box,bright(0xfaa644),s*width*.47,-.142,1.961,.11,.44,.16);
   part(tile,box,bright(0xfca754),s*width*.47,-.406,1.961,.087,.166,.11);
  }
  const fringe=part(tile,cache.get('loom'),core);
  const lamp=part(tile,box,bright(0xfc7fce),0,-.033,1.92,width,.101,.1);
  const danger=enamel('loom-alert',384,512,(c,W,H)=>{
   c.fillStyle='#9f1024';c.fillRect(0,0,W,H);
   c.strokeStyle='#ff5832';c.lineWidth=28;
   for(let j=-H;j<W;j+=64){c.beginPath();c.moveTo(j,0);c.lineTo(j+H,H);c.stroke();}
   c.fillStyle='#370a1e';c.fillRect(14,32,W-28,H-64);
   c.fillStyle='#ff3025';c.fillRect(21,39,W-42,H-78);
   c.fillStyle='#571126';c.fill(new Path2D('M192 60L334 401H50Z'));
   c.fillStyle='#ffe996';c.fillRect(173,184,38,116);c.fillRect(173,327,38,38);
  });
  const warningFace=danger.clone();warningFace.userData.element=true;
  const burn=part(tile,labelPlane,warningFace,0,.039,0,width,3.81,1);
  burn.rotation.x=-pi/2;
  const alert=sign(tile,'!  RUG  !','#ffbf6f',width*.98,0,-.311,2.074);
  alert.scale.y=.48;
  const ghost=part(root,box,bright(0x8e6ab9),(i-4)*w,-.79,1.31,width,.042,.053);
  return (g,t,still)=>{
   // During the countdown and tours a negative frame precedes every
   // unarmed tile's zero sentinel. Never advertise those tiles as hazards.
   const a=g.rugs[i],broken=hole(a,g.frame),warn=a.fall>0&&warning(a,g.frame),q=Math.min(1,(g.frame-a.fall)/13);
   tile.position.set((i-4)*w,broken?-q*q*8:0,0);
   tile.rotation.z=broken?q*(i%2?.83:-.83):0;
   tile.visible=!broken||(!still&&q<1);
   ghost.visible=broken;ghost.scale.x=width*(1-(a.returnAt-g.frame)/150);
   fringe.visible=!warn;
   alert.visible=warn;burn.visible=warn;
   if(warn)warningFace.color.setScalar(still?1:.76+.24*Math.cos((a.fall-g.frame)*tau/15));
   lamp.material=bright(warn?0xff3934:0xff7dce);
  };
 });
 return (s,t,still,g)=>pads.forEach(f=>f(g,t,still));
}
function whaleWatch(root){
 const marker=group(root),wave=group(root);
 const gold=bright(0xffdd66),blue=bright(0x6defff);
 part(marker,hoop,gold,0,0,0,.54).rotation.x=-pi/2;
 for(let j=0;j<7;j++){
  const a=j*tau/7;
  part(marker,gem,gold,Math.cos(a)*.5,.092,Math.sin(a)*.5,.13,.281,.123);
 }
 const rim=part(wave,hoop,blue);rim.rotation.x=-pi/2;
 const warningRing=part(wave,hoop,gold,0,0,0,waveRadius);warningRing.rotation.x=-pi/2;
 const ticker=sign(wave,'SELL WALL','#ffbd5b',3.24,0,.43,waveRadius);
 const foam=Array.from({length:24},()=>part(wave,gem,blue));
 return (s,t,still,g)=>{
  const h=g.hunt,p=g.players[h.turn],w=h.wave;
  marker.visible=p.lives>0;marker.position.set(p.x,p.h+3.31,p.z);
  marker.rotation.y=still?0:t*.68;
  wave.visible=!!w;
  if(!w)return;
  wave.position.set(w.x,.12,w.z);
  const q=(g.frame-w.at)/13,age=Math.max(0,1+q*13/38);
  ticker.visible=q<0;warningRing.visible=q<0;
  rim.scale.setScalar(waveRadius*(q<0?age:1+.16*q));
  foam.forEach((v,i)=>{
   const a=tau*i/foam.length;
   v.position.set(waveRadius*Math.cos(a),.08,waveRadius*Math.sin(a));
   v.scale.set(.101,q<0?.12+.11*age:still?.17:.135+1.07*Math.sin(pi*q),.104);
  });
 };
}
export function skyline(parent,game){
 const root=group(parent),stage=game.sky?pads(root,game):null;
 const objective=({climb,wallet,ball:goals,vault:safeHouse,rugfall:rugMarket,whale:whaleWatch})[game.mode]?.(root);
 const effects=group(root);
 const shots=[],rings=game.players.map(()=>slam(effects));
 return (g,t,still)=>{
  stage?.(g.sky,t,still,g);objective?.(g.sky,t,still,g);
  while(shots.length<(g.shots?.length||0))shots.push(payload(root,!!game.sky));
  shots.forEach((draw,i)=>draw(g.cut?null:g.shots[i],t));
  effects.visible=!still;
  if(effects.visible)rings.forEach((draw,i)=>draw(g.players[i]));
 };
}
