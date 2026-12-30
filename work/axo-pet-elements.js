// Elemental signatures use real mesh ribbons and instanced debris. The same
// emitter runs on a local combat clock or on an authoritative Tidefall pulse.
import * as T from './three.module.js';
import {clamp,rise,peak} from './choreography.js';
import {glow} from './temple.js';
import {holdGoal} from './reef.js';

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

// The outer rim is the simulation boundary. The inner amber ring shows
// captured time or a shrinking warning, without inflating the hit radius.
const pad=new T.PlaneGeometry(2.16,2.16);
function eventPad(root){
 const u={clock:{value:0},ink:{value:new T.Color()},dial:{value:0},type:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
   varying vec2 p;
   void main(){
    p=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 p;
   uniform float clock,dial;
   uniform vec3 ink;
   uniform int type;
   float rail(float x,float w,float aa){return 1.-smoothstep(w,w+aa,abs(x));}
   void main(){
    float r=length(p);
    float aa=clamp(fwidth(r),.005,.06);
    if(r>1.08)discard;
    float a=atan(p.x,p.y+.00001)*.15915494;
    float edge=rail(r-1.,.009,aa);
    float halo=exp2(-17.*abs(1.-r));
    float face=1.-smoothstep(.97,1.,r);
    float mark=0.,hot=0.;
    float opacity=.11;
    if(type==0){
     // Inward pressure wave and outward arrows mark a rug blast.
     float arrow=abs(fract(a*12.+.5)-.5);
     float chevrons=rail(r-.912+arrow*.36,.012,aa)*(1.-smoothstep(.24,.35,arrow));
     float wave=1.-dial;
     float hatch=smoothstep(.33,.51,fract((p.x+p.y)*7.));
     mark=chevrons+rail(r-.728,.006,aa)*.6;
     hot=rail(r-wave,.018,aa)+.25*exp2(-11.*abs(r-wave));
     opacity=.19+.26*dial+.12*hatch;
    }else if(type==1){
     float ticks=smoothstep(.32,.44,abs(fract(a*12.)-.5));
     float lit=1.-smoothstep(dial-.004,dial+.004,fract(a));
     mark=rail(r-.868,.034,aa)*(1.-ticks)*(.23+.77*lit);
     hot=rail(r-.766,.006,aa)*lit;
     float dust=pow(max(0.,cos(25.13274*a-1.6*clock)),8.);
     mark+=dust*halo;
    }else{
     float spokes=abs(fract(4.*a+clock*.18)-.5);
     mark=rail(r-.79,.023,aa)*smoothstep(.15,.24,spokes);
     hot=.54*exp2(-6.*r);
    }
    float light=clamp(mark+hot+edge,0.,1.);
    vec3 col=mix(ink,vec3(1.,.98,.82),.57*light);
    float strength=min(1.,.39*halo+light+opacity*face);
    gl_FragColor=vec4(col,strength);
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 const m=make(root,pad,mat);m.name='Objective dial';
 m.rotation.x=-Math.PI*.5;m.position.y=.107;
 return m;
}

// A brilliant cut with a table, staggered crown and pointed pavilion.
// Vary the normals of adjacent facets so highlights cross them in steps.
function cutGem(){
 const positions=[];
 const at=(i,r,h)=>[Math.cos(tau*i/8)*r,h,Math.sin(tau*i/8)*r];
 for(let i=0;i<8;i++){
  const a=at(i,.43,.075),b=at(i+1,.43,.075),c=at(i+.5,.25,.276),d=at(i+1.5,.25,.276);
  positions.push(...a,...b,...c,...c,...b,...d,...c,...d,0,.276,0,...b,...a,0,-.418,0);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.computeVertexNormals();return g;
}
const gem=cutGem(),token=new T.CylinderGeometry(.376,.376,.112,32);
function prize(root,coin){
 const u={ink:{value:new T.Color()},clock:{value:0},coin:{value:coin}};
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,toneMapped:false,
  vertexShader:`
   varying vec3 n;
   varying vec3 local;
   void main(){
    n=normalMatrix*normal;
    local=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 n;
   varying vec3 local;
   uniform vec3 ink;
   uniform float clock;
   uniform bool coin;
   void main(){
    vec3 eye=normalize(n);
    vec3 ref=reflect(vec3(0.,0.,1.),eye);
    float panel=dot(ref,vec3(.62,-.72,.26));
    float shine=pow(max(0.,cos(8.*panel+clock*2.7)),14.);
    float rim=1.-abs(eye.z);
    vec3 col;
    if(coin){
     vec2 p=local.xz/.376;
     float r=length(p),cut=abs(p.x)+.62*abs(p.y);
     float aa=clamp(fwidth(cut),.02,.16);
     float crest=(1.-smoothstep(.32,.32+aa,cut))*smoothstep(.05,.12,cut);
     float outer=smoothstep(.76,.83,r);
     float glint=1.-smoothstep(.01,.21,abs(p.x-.41*p.y+.89*sin(clock*2.46)));
     float grooves=.5+.5*cos(24.*atan(p.x,p.y+.00001));
     float value=mix(.22+.23*p.y+.78*crest,.46+.45*grooves,outer);
     col=ink*(value+.06)+vec3(1.,.91,.54)*(.6*crest+glint*.57+.45*outer);
    }else{
     float facets=.5+.43*sin(8.*panel+2.*ref.x);
     col=mix(ink*vec3(.079,.093,.37),ink,facets)+vec3(.09,.19,.41)*rim;
     col+=vec3(.74,1.,1.)*(.34*rim+shine+.21*max(0.,ref.y));
    }
    gl_FragColor=vec4(max(col,vec3(.01)),1.);
    #include <colorspace_fragment>
   }`
 });
 mat.userData.element=true;
 return make(root,coin?token:gem,mat);
}
export function eventMarkers(field){
 const root=group(field),dial=eventPad(root),gem=prize(root,false),coin=prize(root,true);
 const u=dial.material.uniforms;
 const halo=glow(root,'#ffffff',2.24,0,.7,0,.52);
 root.visible=false;
 return (g,t)=>{
  const e=g.event;
  const danger=g.mode==='rug',capture=g.mode==='diamond',reward=g.mode==='bags';
  root.visible=!!e&&(danger||capture||reward)&&!g.over;
  if(!root.visible)return;
  root.position.set(e.x,0,e.z);
  gem.visible=capture;coin.visible=reward;halo.visible=!danger;
  u.clock.value=t;
  dial.scale.setScalar(reward?.86:e.radius);
  u.type.value=danger?0:capture?1:2;
  u.dial.value=danger?clamp(1-(e.at-g.frame)/48):capture?clamp((g.players[e.owner]?.held||0)/holdGoal):0;
  u.ink.value.setHex(danger?0xff2954:reward?0xffaf29:e.contested?0xff788d:e.owner==null?0x57f7ff:0xffd457);
  if(danger)return;
  const item=capture?gem:coin,shine=item.material.uniforms;
  item.position.y=.84+.084*Math.sin(3.75*t);
  if(capture)item.rotation.set(-.53+.084*Math.sin(t*2),1.55*t,.044);
  else item.rotation.set(1.09,.86*Math.sin(2.7*t),-.14,'YXZ');
  shine.clock.value=t;shine.ink.value.copy(u.ink.value);
  halo.position.y=item.position.y;
  halo.material.color.copy(u.ink.value);
 };
}
