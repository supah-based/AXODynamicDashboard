import * as T from './three.module.js';
import {powers,ticks,pickupNoticeTicks} from './axo-pet-field.mjs';

// The core sits behind the opaque ink. A narrow ribbon and a few motes can
// curl in front at boot height. Both follow the same pivot as the drawn pose.
const sheet=new T.PlaneGeometry(6.6,6.6);
const vertex=`
 varying vec2 point;
 void main(){
  point=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const fragment=`
 varying vec2 point;
 uniform vec3 tint;
 uniform float time,weight,rush,drawIn,flight;
 uniform int style;
 float sat(float x){return clamp(x,0.,1.);}
 float ridge(float d,float w){return 1.-smoothstep(.0,w,abs(d));}
 float teeth(float x){return abs(fract(x)-.5)*2.;}
 void main(){
  // Leave the center of the sprite and the HUD labels above it clear.
  vec2 p=point;
  p.x+=flight*smoothstep(-1.3,1.3,p.y);
  float r=length(p);
  if(r<.46||r>3.18)discard;
  float a=atan(p.y,p.x);
  float turn=a*.15915494;
  float top=smoothstep(-1.3,1.4,p.y);
  float w=sin(5.*a-2.9*time+p.y*2.);
  float v=sin(9.*a+3.1*time-p.y*3.+w);
  float lick=teeth(turn*14.+.18*w+.1*v-.6*p.y+.56*time);
  float boundary=1.28+top*.12+.08*w+.065*v;
  float flame=lick*lick*(.16+.48*top);
  float etch=0.;
  if(style==1){
   // Forked ion arcs.
   boundary+=.22*teeth(11.*turn-.71*time+.27*v);
   flame+=.42*pow(teeth(7.*turn+.12*w+time*.56),5.);
   etch=ridge(r-boundary-.18-.27*teeth(turn*19.+.31*v-.7*time)-.17*w,.05);
  }else if(style==2){
   // Six hard faces, picked out by a moving band of light.
   boundary=1.4/cos((fract(6.*turn+.5)-.5)*1.047198);
   flame=.02*w;
   etch=ridge(r-1.36*boundary,.051)*smoothstep(.2,.52,teeth(turn*6.));
  }else if(style==3){
   // Two opposed tides.
   boundary=1.36+.14*sin(2.*a-time*4.+.28*v);
   flame=.09*w;
  }else if(style==4){
   // Twin jets beside the boots.
   float plume=abs(p.x)-1.4+.12*w+.11*sin(5.*p.y-time*6.);
   boundary=1.28+.13*w;
   flame*=.33+top*.3;
   etch=(ridge(plume,.09)+ridge(plume-.29,.06))*sat(1.97+.54*v-p.y)*smoothstep(-1.6,-.61,p.y);
  }else if(style==5){
   // Opposing slipstreams, swept toward the trailing edge.
   boundary=1.36+.07*w;
   flame=.22*lick+.64*pow(teeth(.88*p.y-.27*time),4.)*abs(p.x)/2.;
   etch=ridge(abs(p.y)+.4*abs(p.x)-1.62+.2*w,.05)*smoothstep(.71,1.51,abs(p.x));
  }else if(style==6){
   // Petals curling in toward the fighter.
   boundary=1.43+.23*sin(7.*a+.6*v+time*3.);
   flame=.11*lick;
   etch=ridge(r-boundary-.41,.045)*sat(.36+v);
  }else if(style==7){
   boundary=1.32+.25*sin(2.*a-time*6.+1.2*r);
   flame=.12*w;
   etch=ridge(r-boundary-.53,.081)*smoothstep(-.45,.75,w);
  }else if(style==8){
   boundary=1.38+.09*v;
   flame=.11*w;
   etch=ridge(r-boundary-.4,.059)*sat(.67+sin(4.*a+time*2.));
  }
  float sweep=teeth(17.*turn+.06*w+.1*r);
  float jets=pow(sweep,5.)*sat(.73+.4*v);
  float heart=boundary+flame*(.56+.42*rush)+.28*rush-.18*drawIn;
  float f=heart-r;
  float inside=smoothstep(-.018,.12,f)*(1.-smoothstep(.1,.62,f));
  float bevel=sat(.5+.5*cos(a*3.+time*3.14));
  float core=ridge(f-.065,.072)+.38*ridge(f-.24,.055)*sat(.46+v);
  // Scanning highlights cross the edges, separate from the release pulse.
  float spec=ridge(f,.105)*pow(bevel,9.);
  float flare=ridge(f,.57);
  float rays=rush*(.32+.68*jets)*sat(2.76-r+jets)*
              smoothstep(-.28,.05,f+.89*jets);
  float ring=ridge(r-(1.14+1.65*(1.-rush)+.05*w),.046+.08*rush);
  float glint=ring*rush*sat(.22+w+v);
  float mask=smoothstep(.46,1.12,r)*(1.-smoothstep(2.7,3.18,r));
  float alpha=min(1.,weight*(1.+.67*spec))*mask*sat(inside*.93+flare*.48+core+glint+rays+etch+spec*.6);
  if(alpha<.012)discard;
  vec3 heat=mix(tint*.4,tint,sat(inside+flare+.32+etch));
  vec3 col=mix(heat,vec3(1.),sat(.46*core+.56*etch+.87*glint+.4*rays+.63*spec));
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
 }`;

const facets={gas:1,cover:2,whale:3,moon:4,blink:5,buyback:6,refund:7,heal:8,pump:0};
// Deepen the midtones of the HUD swatches before adding the white core.
const paint=Object.fromEntries(Object.entries(powers).map(([id,item])=>{
 const color=new T.Color(item.color);
 return [id,color.multiply(color)];
}));
const dodge=new T.Color('#47faff');
const cap=n=>Math.min(1,Math.max(0,n));

// One indexed strip buffer for curved brush strokes and die-cut sparks.
// The ends taper independently of the camera distance and device pixel ratio.
function brushes(model){
 const geometry=new T.BufferGeometry();
 geometry.userData.temporary=true;
 const points=4*38+16*12; // four orbit strips, up to two six-vertex sparks per mote
 const pos=new T.BufferAttribute(new Float32Array(points*3),3).setUsage(T.DynamicDrawUsage);
 const ink=new T.BufferAttribute(new Float32Array(points*4),4).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',pos);
 geometry.setAttribute('color',ink);
 const indices=[];
 for(let i=2;i<points;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1);
 geometry.setIndex(indices);
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,vertexColors:true,
  toneMapped:false,depthWrite:false});
 mat.forceSinglePass=true;mat.userData.element=true;
 const brush=new T.Mesh(geometry,mat);
 brush.frustumCulled=false;brush.visible=false;
 model.add(brush);
 let count=0,tint,depth=.072;
 function vertexAt(x,y,hot,alpha){
  pos.setXYZ(count,x,y+.51,depth);
  ink.setXYZW(count++,tint.r+(1-tint.r)*hot,tint.g+(1-tint.g)*hot,tint.b+(1-tint.b)*hot,alpha);
 }
 function edge(x,y,dx,dy,alpha){
  vertexAt(x-dx,y-dy,.04,alpha);
  vertexAt(x+dx,y+dy,.94,alpha);
 }
 function tip(x,y){
  // Zero alpha at both sides of the degenerate connector.
  edge(x,y,0,0,0);
 }
 function spark(x,y,dx,dy,width,alpha){
  tip(x-dx,y-dy);
  edge(x,y,-dy*width,dx*width,alpha);
  tip(x+dx,y+dy);
 }
 // A single strip is projected in front of the toes and behind the face.
 // Its trailing edge stays transparent as it wraps around the 3D fighter.
 function orbit(radius,start,span,width,light,tilt,base,lift,corners,detail){
  const steps=detail?18:12;
  for(let i=0;i<=steps;i++){
   const h=i/steps,a=start+span*h,dx=Math.cos(a),dz=Math.sin(a);
   const taper=i===0||i===steps?0:Math.sin(h*Math.PI);
   const polygon=corners?Math.cos(Math.PI/corners)/Math.cos(a-Math.round(a*corners/(2*Math.PI))*2*Math.PI/corners):1;
   const r=(radius+.18*h)*polygon;
   depth=dz*r*.54;
   const x=r*dx,y=base+dx*tilt-.36*dz+lift*h;
   // Ease through the near corners, leaving facial features unobscured.
   const clear=dz>0&&y>-.5&&y<1.46?cap((Math.abs(x)-.85)*2.7):1;
   const size=width*taper*(.5+.66*h);
   edge(x,y,dx*size,-size*(.6+.53*dz),light*taper*clear);
  }
  depth=.072;
 }
 function jets(kind,side,t,radius,width,amount,detail){
  const speed=kind==='gas',rise=kind==='moon';
  const steps=detail?15:9;
  for(let j=0;j<=steps;j++){
   const h=j/steps,v=1-h;
   const a=side*1.83+h*2.7-t*(speed?11:6);
   const wave=Math.sin(a)*.12,ion=speed?.054*Math.cos(h*17+2.6*t):0;
   const x=side*(rise?.59+h*.78:radius*(1.39-.79*h)+wave);
   const y=rise?-1.31+2.3*v:-.04-h*.85+.09*Math.sin(t*7);
   const size=width*3.2*h*v;
   edge(x+ion,y+wave,rise?side*size:.41*size,rise?-.24*size:size,amount*4*h*v);
  }
 }
 return (color,t,kind,amount,shock,charge,phase,detail)=>{
  brush.visible=amount>.03;
  if(!brush.visible)return;
  count=0;tint=color;
  const radius=1.28+shock*.39+.21*charge;
  const spin=t*4.5;
  const width=.091+.066*shock;
  const tilt=.23*Math.sin(spin)+.21*shock;
  // Echo the movement granted by each pickup. Keep the rear half dimmer
  // on the actual mesh by passing behind the opaque sprite.
  if(kind==='cover'){
   for(let j=0;j<3;j++)
    orbit(radius+.25,spin*.43+j*2.094,1.97,width*1.6,amount,.19,-.25,.04,6,detail);
  }else if(kind==='heal'||kind==='buyback'||kind==='pump'){
   const speed=kind==='pump'?1.5:.84;
   for(let j=0;j<2;j++)
    orbit(radius,spin*speed+j*Math.PI,4.71,width,amount,.13,-.98,kind==='pump'?1.98:1.55,0,detail);
  }else if(kind==='moon'||kind==='gas'||kind==='blink'){
   for(const side of [-1,1])jets(kind,side,t,radius,width*1.46,amount,detail);
   orbit(radius-.27,spin,4.68,width,amount,.07,-.82,0,0,detail);
  }else if(kind==='whale'||kind==='refund'){
   orbit(radius+.2,spin*.64,5.5,width*1.44,amount,.28,-.48,.2,0,detail);
   orbit(radius+.02,-spin*.84,-5.5,width,amount,-.3,-.67,.31,0,detail);
  }else{
   // Inward trails meet the charge. Their orbit widens on discharge.
   const pull=radius+.32*(1-charge);
   for(const side of [-1,1])
    orbit(pull,spin*1.19+side*1.57,3.54,width*1.24,amount,tilt,-.7,.74,0,detail);
  }
  const number=detail?16:8;
  for(let j=0;j<number;j++){
   const side=j%2?1:-1;
   const drift=j*2.39996;
   const u=(t*(.68+.17*Math.sin(drift))+j*.381966)%1;
   const rise=charge?1-u:u;
   const a=drift+.31*Math.sin(t*2+drift);
   const power=Math.sin(Math.PI*u);
   const length=(.177+.17*shock)*power;
   let x=side*(1.15+.28*rise+.29*Math.sin(a+rise*3.));
   let y=rise*3.25-1.42;
   let dx=side*.013,dy=length;
   if(shock>0&&j%3!==0){
    const dist=1.18+phase*(1.72+.35*Math.cos(drift));
    x=Math.cos(a)*dist;y=Math.sin(a)*dist;
    dx=x*length*.68;dy=y*length*.68;
   }else if(kind==='whale'||kind==='refund'||kind==='cover'){
    x=1.64*Math.cos(a+spin*.6);y=1.47*Math.sin(a+spin*.6);
    dx=0;dy*=.85;
   }else if(kind==='blink'||kind==='gas'){
    dx=length*side;dy=length*.36;
   }
   if(Math.abs(x)<.99&&y>-.5&&y<1.27)continue;
   const glow=power*amount*1.43;
   if(kind==='heal'||kind==='buyback'){
    spark(x,y,0,length,.33,glow);
    spark(x,y,length,0,.33,glow);
   }else if(kind==='blink'||kind==='moon'){
    const s=kind==='blink'?side:0;
    for(const dir of [-1,1])spark(x+dir*length*.3*(1-Math.abs(s)),y+dir*length*.3*Math.abs(s),
     s?length*.47*s:dir*length*.3,s?dir*length*.3:-length*.47,.42,glow);
   }else{
    spark(x,y,dx,dy,kind==='whale'?.68:.23,glow);
    if(j%3===0)spark(x,y,-dy*.58,dx*.58,.18,glow);
   }
  }
  geometry.setDrawRange(0,3*(count-2));
  pos.needsUpdate=ink.needsUpdate=true;
 };
}

// State is a pure projection of the room snapshot. No local activation
// timers, inferred hits, or charge left behind after a cancelled windup.
export function fighterEnergy(f,index,local){
 const affinity=new T.Color(f.tint);
 const u={tint:{value:affinity.clone()},time:{value:0},style:{value:0},weight:{value:0},
  drawIn:{value:0},rush:{value:0},flight:{value:0}};
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u,
  transparent:true,depthWrite:false,toneMapped:false});
 mat.userData.element=true;
 const aura=new T.Mesh(sheet,mat);
 aura.position.set(0,.51,-.08);
 aura.visible=false;
 f.model.add(aura);
 const stroke=brushes(f.model);
 const rim=f.energyRim?.value;
 return (room,windup,reduced,quality)=>{
  const p=room.players[index],now=room.frame;
  const visible=f.model.visible&&p.lives>0&&!room.over&&!room.cut&&now>=0;
  const held=visible&&p.left>0&&paint[p.buff];
  // flash belongs to this fighter, even if a second fighter collected
  // a different relic on the same tick and took over field.lastPickup.
  const elapsed=pickupNoticeTicks-p.flash;
  const spent=p.spent&&now>=p.spent.at&&now-p.spent.at<10;
  const collecting=p.notice&&elapsed>=0&&elapsed<17;
  const active=visible&&!reduced;
  const wind=active&&(p.charge||p.cast);
  const drawIn=wind?cap(1-(wind-1)/windup):0;
  const fire=active&&(p.swing===4||p.swing===5)&&p.pulse>12;
  const ultimate=wind?!!p.charge:p.swing===5;
  const skill=wind||fire;
  const dash=active&&p.evade>0;
  const kind=active&&spent?p.spent.kind:active&&collecting?p.notice:held?p.buff:null;
  const tint=skill?affinity:paint[kind]||(dash?dodge:null);
  aura.visible=!!(visible&&tint);
  if(!aura.visible){
   rim?.setHex(0);
   stroke(null,0,null,0);
   return;
  }
  const phase=wind?1:fire?(21-p.pulse)/9:spent?(now-p.spent.at)/10:
   collecting?elapsed/17:dash?1-p.evade/7:1;
  const shock=active?Math.pow(1-cap(phase),1.35):0;
  const sustain=held?cap(p.left/18)*.49:0;
  const lit=wind?.41+.53*drawIn:skill||spent?shock:sustain+(1-sustain)*shock;
  const weight=reduced?.28:lit*(local?1:.78);
  const t=reduced?0:now/ticks+index*.93;
  u.time.value=t;
  u.drawIn.value=drawIn;
  u.rush.value=shock;
  u.style.value=skill?(ultimate?1:4):facets[kind]||0;
  u.flight.value=reduced?0:Math.min(.6,Math.max(-.6,p.vx*1.35));
  u.tint.value.copy(tint);
  if(held&&kind!==p.buff&&!skill)u.tint.value.lerp(held,1-shock);
  u.weight.value=weight;
  rim?.copy(u.tint.value).multiplyScalar(weight);
  stroke(u.tint.value,t,skill?null:kind,reduced?0:Math.min(1,weight*1.34),shock,drawIn,phase,quality>0);
 };
}
