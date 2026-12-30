// Elemental signatures use real mesh ribbons and instanced debris. The same
// emitter runs on a local combat clock or on an authoritative Tidefall pulse.
import * as T from './three.module.js';
import {clamp,rise,peak} from './choreography.js';
import {glow} from './temple.js';

const tau=2*Math.PI;
const colorPairs=[['#16abff','#90fff5'],['#ff4412','#ffe45d'],['#38be62','#c5ff39'],
 ['#6b35fa','#fd81ff'],['#ff3575','#ffcbeb'],['#4955ff','#cdfbff']];
const bits=[new T.SphereGeometry(1,8,6),new T.OctahedronGeometry(1),new T.ConeGeometry(1,2,5),
 new T.OctahedronGeometry(1),new T.SphereGeometry(1,7,5),new T.OctahedronGeometry(1)];
const ring=new T.TorusGeometry(1,.018,6,56);
function strip(){
 const p=[],uv=[],ix=[];
 for(let i=0;i<=52;i++){
  const t=i/52,a=t*4.131-2.202;
  for(let j=0;j<2;j++){
   const r=1-(1-j)*.296*Math.sin(t*Math.PI)**.72;
   p.push(Math.cos(a)*r,Math.sin(a)*r,.21*Math.sin(a*1.52));uv.push(t,j);
  }
  if(i<52){const v=i*2;ix.push(v,v+1,v+2,v+2,v+1,v+3);}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 return g;
}
const ribbon=strip();
function edge(color,hot){
 const material=new T.ShaderMaterial({
  uniforms:{base:{value:new T.Color(color)},hot:{value:new T.Color(hot)},amp:{value:0},at:{value:0}},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 base,hot; uniform float amp,at;
   varying vec2 st;
   void main(){
    float fleck=.5+.5*sin(st.y*45.+sin(st.x*14.+at)*2.5+st.x*13.);
    float core=smoothstep(.66,.95,st.y);
    vec3 rgb=mix(base,hot,core+.25*fleck);
    float alpha=amp*(.36+.63*st.y)*smoothstep(0.,.1,st.x);
    gl_FragColor=vec4(rgb+vec3(.67)*smoothstep(.955,.99,st.y),alpha);
    #include <colorspace_fragment>
   }`
 });
 material.userData.element=true;
 return material;
}
const make=(parent,geometry,material)=>{
 const m=new T.Mesh(geometry,material);parent.add(m);return m;
};
function light(color){
 const m=new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false,side:T.DoubleSide});
 m.userData.element=true;
 return m;
}
function group(parent){const g=new T.Group();parent.add(g);return g;}

// One local, transparent sheet per duellist. The same filaments fold into
// the launch point, follow the bolt and peel back out at the hit marker.
function duelSurge(parent,base,hot){
 const energy=new T.Vector4();
 const material=new T.ShaderMaterial({
  uniforms:{base:{value:new T.Color(base)},hot:{value:new T.Color(hot)},energy:{value:energy}},
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec2 p;
   void main(){
    p=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform vec3 base,hot;
   uniform vec4 energy;
   varying vec2 p;
   void main(){
    float r=length(p);
    if(r>1.) discard;
    float phase=energy.x, release=energy.y, hit=energy.z, guard=max(0.,-energy.w);
    vec3 ink=mix(base,vec3(.04,.59,1.),guard);
    vec3 rim=mix(hot,vec3(.64,1.,1.),guard);
    float a=atan(p.y,p.x+.00001);
    // Two counter-wound ribbons with short, broken leading edges.
    float wave=sin(a*3.+phase), curl=sin(a*7.-phase);
    float radius=.59+.05*wave+.024*curl+.014*sin(a*22.+phase);
    // A block resolves to a faceted ice-blue perimeter at the shield.
    float hex=max(abs(p.y),dot(abs(p),vec2(.866,.5)));
    float d=mix(r-radius,hex-.57,guard);
    float edge=max(.008,fwidth(d));
    float stroke=1.-smoothstep(edge,edge+.026,abs(d));
    float wisp=1.-smoothstep(.0,.017+edge,abs(d+.093+.061*curl));
    float arc=stroke*(.3+.7*smoothstep(-.46,.65,curl+wave))+
              wisp*smoothstep(-.3,.57,-wave);
    float halo=.44*(1.-smoothstep(0.,.21,abs(d)))+.32*(1.-smoothstep(0.,.08,abs(d)));
    // Pointed radial cuts and a thin horizontal glint peak on contact.
    float tooth=.5+.5*cos(a*15.+.9*curl+wave);
    float spike=smoothstep(.86,1.,tooth)*smoothstep(.84,.99,.94+.15*wave);
    float ray=spike*smoothstep(.08,.47,r)*(1.-smoothstep(.56,.99,r));
    float glint=1.-smoothstep(0.,.068,abs(p.y)+.066*abs(p.x));
    float spark=release*(1.-hit)*(1.-smoothstep(.04,.33,r)+glint);
    float light=arc+spark+ray*(.49+hit);
    vec3 color=mix(ink,rim,smoothstep(.04,.81,light));
    color=mix(color,vec3(1.),smoothstep(.83,1.4,light));
    float alpha=min(1.,light+halo)*(1.-smoothstep(.9,1.,r));
    gl_FragColor=vec4(color,alpha*abs(energy.w));
    #include <colorspace_fragment>
   }`
 });
 material.userData.element=true;
 const sheet=make(parent,new T.PlaneGeometry(1,1),material);
 sheet.geometry.userData.temporary=true;
 sheet.visible=false;
 return (b,x,z)=>{
  const {active,beat,time,showpiece,a,blocked,power}=b;
  // Showpiece props slow the old ribbons. Sample the original strike clock
  // so contact, counterattacks and the reduced-motion settled frame agree.
  const q=showpiece?beat/time:b.q,after=beat-time;
  sheet.visible=active&&q>0&&after<.19;
  if(!sheet.visible)return;
  const gather=rise(q,.15,.41),travel=rise(q,.47,1),hit=rise(after,0,.108);
  const strike=rise(q,.88,1),guard=blocked&&q>=.94;
  const size=showpiece?Math.max(power,1):power;
  const end=a*(blocked?.75:1.514);
  const start=x+a*.936*gather;
  // Keep the coil behind the head until it clears the fighter's silhouette.
  const flight=Math.sin(Math.PI*travel);
  sheet.position.set(start+(end-start)*travel,1.14-.2*peak(q,.18,.36,.48)+.38*flight+.17*strike,
   z-.4+1.27*rise(q,.31,.47)+.23*strike);
  const diameter=4.96*(1-gather)+(.76+.41*size)*gather+(blocked?2.48:3.48*size)*hit;
  sheet.scale.set(diameter*(1+.37*flight),diameter,1);
  const fade=rise(q,.015,.16)*(1-rise(after,.024,.19));
  const strength=fade*(.59+.21*size)*(1-(showpiece?.74:.15)*peak(q,.41,.69,.97))*
   (showpiece?1-.44*hit:1);
  energy.set(5.2*Math.min(q,1)+hit*1.72,gather,hit,guard?-strength:strength);
 };
}

export function element(parent,kind,live=false){
 const [base,hot]=colorPairs[kind],root=group(parent),front=group(root);
 const surge=live?null:duelSurge(parent,base,hot);
 const ribbonMat=edge(base,hot),metal=light(hot),core=light(base);
 const arcs=Array.from({length:live?2:3},()=>make(front,ribbon,ribbonMat));
 const hoop=make(root,ring,metal);
 const second=make(root,ring,core);
 const aura=glow(root,base,3.8,0,0,0);
 const parts=new T.InstancedMesh(bits[kind],core,live?15:36);
 parts.frustumCulled=false;root.add(parts);
 const dummy=new T.Object3D();
 for(let i=0;i<parts.count;i++)parts.setColorAt(i,new T.Color(i%3?'white':hot));
 root.visible=false;
 function scatter(v,pow,s){
  for(let i=0;i<parts.count;i++){
   const f=i/parts.count,n=f*tau*3.87+i*.614,d=(.61+.39*Math.sin(i*42))*(.25+v*1.77);
   const length=.41+.55*Math.abs(Math.sin(i*61)),r=pow*(.29+Math.sin(v*Math.PI))*.078*length;
   dummy.rotation.set(i+v*3.5,n+v*4,n+v*3.7);
   if(live){
    const t=tau*f+v*1.56;
    dummy.position.set(Math.sin(t)*pow,.11+.47*Math.sin(v*Math.PI)*length,Math.cos(t)*pow);
    dummy.scale.set(.053,.21*length,.068);
   }else if(kind===2){
    // A row of crystalline thorns unfolds from the ground in sequence.
    const tip=i%11/10,sprout=peak(v,.07+.32*tip,.35+.27*tip,1);
    const h=(.38+.92*tip)*sprout*length;
    dummy.position.set(.56+tip*3.3,h-.059,Math.cos(i*13.23)*.62);
    dummy.scale.set(.23*sprout,h,.22*sprout);
    dummy.rotation.set(.16*Math.sin(n),n,-.35+Math.cos(i)*.27);
   }else{
    const petal=kind===4;
    const theta=n+v*(petal?6:1);
    const wave=kind===0?.97*Math.sin(Math.PI*v):0;
    const y=petal?f*2.83+.18:1.04+wave+d*Math.sin(theta)*.77+.69*v;
    dummy.position.set(s+d*Math.cos(theta),y,Math.sin(n*3.39)*(.26+d*.29)-.14);
    dummy.scale.set(r*(petal ? .79:.58),r*(kind===1?2.45:1.24),r*.62);
   }
   dummy.updateMatrix();parts.setMatrixAt(i,dummy.matrix);
  }
  parts.instanceMatrix.needsUpdate=true;
 }
 return function update(b,x,z,clock){
  surge?.(b,x,z);
  const {a,after,special,heavy,q,wind,strike,blocked}=b;
  const pow=heavy?1.27:special?1:.69;
  const v=live?q:clamp(.65*rise(q,.32,1)+.35*rise(after,0,.209));
  const fade=live?peak(v,0,.23,1):rise(q,.22,.52)*(1-rise(after,.025,.191));
  root.visible=fade>.002;
  if(!root.visible)return;
  root.position.set(x,live?b.y+.039:.04,z);
  root.scale.x=a;
  metal.opacity=.93*fade;core.opacity=.9*fade;
  ribbonMat.uniforms.amp.value=fade;
  ribbonMat.uniforms.at.value=clock*12;
  const travel=rise(q,.36,1),dest=blocked?2.93:3.74;
  const s=.45+(dest-.45)*travel;
  const radius=live ? .38+(b.range-.38)*rise(v,0,.84):pow*(.39+.74*rise(q,.42,.941));
  const portal=kind===3,ground=kind===2;
  front.position.set(live?0:s,live ? .118:ground ? .38:1.18+.31*Math.sin(v*Math.PI),live?0:.52);
  front.scale.setScalar(radius);
  if(live)front.rotation.x=-Math.PI*.5;
  for(const [j,m] of arcs.entries()){
   const t=j/(arcs.length-1);
   m.visible=special||j===0||live;
   m.position.set(0,0,j*.025);
   m.rotation.set(0,0,0);m.scale.setScalar(1-.12*j);
   if(live){
    const twist=[.52,.88,.14,1.19,.67,.91][kind];
    m.rotation.set(special?twist:.16,.18*Math.sin(v*tau),j*Math.PI+v*(special?9:6));
    if(special)m.position.z=.42*Math.sin(v*Math.PI);
   }else if(kind===0){
    m.rotation.set(.38+j*.31,.33+j*.42,-v*6.38+j*2.03);
    m.scale.y=.74+.25*t;
   }else if(kind===1){
    m.rotation.set(.1,.26+j*.24,1.64-v*3.16+.42*j);
    m.position.x=-j*.38;m.scale.set(1.33,.79+j*.22,1);
   }else if(ground){
    m.rotation.set(-1.28,.19-.3*t,j*1.61+v*3);
    m.position.y=j*.27;
   }else if(portal){
    m.rotation.set(.31,-.27,j%2?-.72:.72);
    m.scale.set(.19,1.34,.27);m.position.x=.44*j-.52;
   }else if(kind===4){
    m.rotation.set(.96,-.42,j*2.09+v*7.9);
    m.position.y=(t-.5)*.81;
   }else{
    m.rotation.set(.17,.18,Math.PI*(.73*j-1.6*v));
    m.position.y=(t-.5)*.55;
   }
  }
  const rings=live?radius:pow*(.67+.49*wind+.34*strike);
  hoop.position.set(live?0:portal?3.29:0,live ? .076:portal?1.44:.061,0);
  hoop.rotation.set(portal&&!live?0:Math.PI*.5,portal&&!live ? .8:0,clock);
  hoop.scale.setScalar(rings);
  second.position.copy(hoop.position);second.rotation.copy(hoop.rotation);
  second.scale.setScalar(rings*.84);
  aura.position.copy(front.position);
  aura.material.opacity=fade*(live ? .31:.46);
  parts.visible=special;
  if(parts.visible)scatter(v,live?radius:pow,s);
 };
}

// Ground markers for hosted and practice events use the server's coordinates.
export function eventMarkers(field){
 const root=group(field),zone=group(root),loot=group(root),crown=group(root);
 const halo=light('#5fffee'),stone=light('#fff2a1');
 const border=make(crown,ring,halo);
 border.rotation.x=Math.PI/2;
 const prism=make(crown,new T.OctahedronGeometry(.389),stone);
 prism.geometry.userData.temporary=true;
 const pool=make(crown,new T.CircleGeometry(1,48),light('#1fe6fa'));
 pool.rotation.x=-Math.PI*.5;pool.geometry.userData.temporary=true;
 pool.material.opacity=.19;
 glow(crown,'#6bfaff',2.08,0,.49,0,.77);
 const red=light('#ff436c'),amber=light('#ffd888'),sun=light('#ff9f19');
 const disk=make(zone,new T.CircleGeometry(1,48),red);disk.rotation.x=-Math.PI*.5;
 disk.geometry.userData.temporary=true;
 const rim=make(zone,ring,amber);rim.rotation.x=-Math.PI*.5;
 const coin=make(loot,new T.CylinderGeometry(.36,.36,.104,10),sun);
 coin.geometry.userData.temporary=true;coin.rotation.x=Math.PI*.5;
 const rimCoin=make(loot,ring,amber);rimCoin.scale.setScalar(.32);
 const shine=make(loot,bits[1],amber);shine.position.z=.087;shine.scale.set(.145,.211,.106);
 glow(loot,'#ffb129',2.45,0,0,.02,.59);
 return (g,t)=>{
  const e=g.event;
  crown.visible=!!e&&g.mode==='diamond';
  if(crown.visible){
   crown.position.set(e.x,.106,e.z);
   border.scale.setScalar(e.radius);pool.scale.setScalar(e.radius);
   prism.position.y=.6+.08*Math.sin(t*5);prism.rotation.y=t*3;
   halo.color.setHex(e.contested?0xff8585:e.owner===null?0x82ebff:0xffe26b);
   pool.material.color.copy(halo.color);
  }
  zone.visible=!!e&&g.mode==='rug';
  loot.visible=!!e&&g.mode==='bags';
  if(zone.visible){
   zone.position.set(e.x,.121,e.z);
   zone.scale.setScalar(e.radius);
   red.opacity=.13+.33*rise(g.frame,e.at-30,e.at);
   amber.opacity=.94;
  }
  if(loot.visible){
   loot.position.set(e.x,.67+.101*Math.sin(t*5),e.z);
   loot.rotation.y=.72*Math.sin(t*3);
  }
 };
}
