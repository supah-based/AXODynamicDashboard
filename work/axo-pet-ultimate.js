// Stage magic, entirely in fighter space. +X points from the source toward
// the target. No random frame-time decisions, no timers and no hit testing.
import * as T from './three.module.js';
import {glow} from './temple.js';
import {peak,rise,clamp} from './choreography.js';
import {contactMs,outMs} from './axo-pet-finish.mjs';
import {kits} from './axo-pet-combat.mjs';

const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos;
const unit=new T.SphereGeometry(1,32,20),block=new T.BoxGeometry();
const coin=new T.CylinderGeometry(1,1,.21,40),spike=new T.OctahedronGeometry(1);
const loop=new T.TorusGeometry(1,.025,8,66),disc=new T.CircleGeometry(1,64);
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
function part(root,geo,mat,x=0,y=0,z=0,w=1,h=w,d=w){
 const a=new T.Mesh(geo,mat);root.add(a);
 a.position.set(x,y,z);a.scale.set(w,h,d);return a;
}
const temps=g=>{g.userData.temporary=true;return g;};
const owned=m=>{m.userData.element=true;return m;};
const lit=c=>owned(new T.MeshBasicMaterial({color:c,toneMapped:false,side:T.DoubleSide}));
const shell=(color,emissive)=>owned(new T.MeshPhongMaterial({color,emissive,shininess:54,specular:'#ffd5aa'}));
const additive=c=>owned(new T.MeshBasicMaterial({color:c,toneMapped:false,side:T.DoubleSide,
 blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
const points=ps=>ps.map(v=>new T.Vector3(...v));
function cord(root,mat,ps,r){
 const arc=new T.CatmullRomCurve3(points(ps));
 return part(root,temps(new T.TubeGeometry(arc,32,r,6,false)),mat);
}
function instances(root,geo,mat,count,update){
 const mesh=new T.InstancedMesh(geo,mat,count);
 const dummy=new T.Object3D();
 mesh.frustumCulled=false;root.add(mesh);
 return (u,v=1)=>{
  for(let i=0;i<count;i++){
   update(dummy,i,u,v);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
 };
}
// A travelling curl of foam, a whale with a cream underbelly and a hinged
// tail. The blue spiral pulls it clear of the arena and over the opponent.
function whale(g){
 const water=shell('#0787cf','#003550'),ice=lit('#90fffc'),pale=shell('#dbffff','#306884');
 const deep=shell('#034595','#012056'),eye=lit('#021230');
 const pod=group(g);
 part(pod,unit,water,0,0,0,1.1,.63,.625);
 part(pod,unit,pale,.067,-.212,0,1.024,.464,.576);
 for(const side of [-1,1]){
  const near=side*.593;
  part(pod,unit,deep,-.45,-.18,near,.29,.117,.423).rotation.z=.62;
  part(pod,unit,eye,.433,.049,near*.927,.123,.143,.076);
  part(pod,unit,ice,.46,.115,near*1.015,.043);
  cord(pod,deep,[[.393,-.135,near*.938],[.591,-.192,near*.79],[.941,-.15,near*.44],[1.08,-.103,0]],.021);
  for(let i=0;i<3;i++)part(pod,unit,ice,-.15-.161*i,.21+.084*sin(i),near*(.936-i*.057),.051);
 }
 const tail=group(pod);tail.position.x=-.76;
 part(tail,unit,water,-.29,.127,0,.64,.27,.25).rotation.z=-.42;
 for(let j of [-1,1]){
  const fin=part(tail,unit,deep,-.989,.424,j*.287,.46,.109,.252);
  fin.rotation.set(-.42,j*.64,-.42);
 }
 part(pod,unit,deep,-.442,.485,0,.201,.329,.09).rotation.z=.75;
 const surf=group(g),foam=additive('#53ffff'),blue=additive('#039cfa');
 for(let i=0;i<5;i++){
  const arc=Array.from({length:15},(_,j)=>{
   const a=j*.205-1.6;
   return [cos(a)*(1.13+i*.117),sin(a)*(1.09+i*.106),.31*sin(3*a+i)-.29*i];
  });
  cord(surf,i%2?foam:blue,arc,i%2?.039:.094);
 }
 const spray=instances(g,unit,ice,24,(m,i,u)=>{
  const a=i*2.39,d=.8+.42*cos(i*27),r=sin(pi*u);
  const x=1.69+u*2.21;
  m.position.set(x+cos(a)*d*r,.06+2.95*r*d,sin(a)*1.01*r);
  m.rotation.z=.51*cos(a);m.scale.set(.059,.16,.057).multiplyScalar(r*d);
 });
 return q=>{
  const pass=rise(q,.3,1.22),u=clamp((q-.47)/.91);
  const size=rise(q,.21,.56)*(1-rise(q,.98,1.27));
  pod.position.set(.56+pass*3.23,.14+2.25*sin(pi*pass*.93),-.34);
  pod.rotation.set(-.26+.24*sin(pass*6),-.29+.27*pass,.91-1.93*pass);
  pod.scale.setScalar(size*1.18);tail.rotation.z=.37*sin(q*12);tail.rotation.x=-.54+.34*sin(q*6);
  surf.position.set(pod.position.x-.72,pod.position.y-.59,-.26);
  surf.rotation.set(-.37,.1,1.85+1.93*pass);
  surf.scale.setScalar(1.1*size);
  spray(u);
 };
}

// The exhaust compresses into a Mach cone. OHLC-shaped boosters light
// in sequence, with different wick lengths and a final long green candle.
function rocket(g){
 const lime=lit('#c7ff43'),jade=shell('#14ca68','#08552d'),flame=additive('#caff38');
 const ice=lit('#fffce1'),chrome=shell('#c1dcfa','#444864'),black=shell('#1d2332','#03132d');
 const nose=group(g),trail=group(nose);
 const tube=temps(new T.CylinderGeometry(.312,.312,1.034,24));
 part(nose,tube,chrome).rotation.z=-pi/2;
 part(nose,unit,jade,.48,0,0,.557,.323,.323);
 part(nose,unit,black,-.01,0,.265,.203,.203,.083);
 part(nose,unit,lime,-.01,0,.325,.135,.135,.039);
 for(let i of [-1,1]){
  part(nose,block,jade,-.411,i*.31,0,.49,.21,.119).rotation.z=-.47*i;
  part(trail,spike,flame,-1.7,i*.177,0,1.2,.195,.19);
 }
 part(nose,tube,black,-.493,0,0,1.11,.175,1.11).rotation.z=-pi/2;
 part(trail,spike,ice,-1.5,0,0,1.06,.171,.171);
 glow(trail,'#bfff10',2.4,-.79,0,0,.84);
 const bars=Array.from({length:7},(_,i)=>{
  const a=group(g);a.position.set(.47+.57*i,.139,-1.04);
  const h=[.47,.72,1.26,.83,1.39,1.88,2.77][i];
  part(a,block,jade,0,h*.5+.2,0,.277,h,.25);
  part(a,block,lime,-.104,h*.5+.2,.128,.03,h,.014);
  part(a,block,lime,0,(h+.49)/2,0,.041,h+.49,.04);
  return a;
 });
 const speed=instances(g,spike,flame,16,(m,i,u)=>{
  const a=i*2.4,h=.72+.54*sin(13*i);
  m.position.set(6*u-1.93-.74*sin(i*22),1.2+h*sin(a),h*cos(a));
  m.rotation.z=.085;m.scale.set(1.63,.023,.032).multiplyScalar(sin(u*pi));
 });
 return q=>{
  const u=clamp((q-.5)/.83),launch=rise(q,.53,1.148);
  bars.forEach((a,i)=>{
   a.scale.y=rise(q,.21+i*.078,.43+i*.078)*(1-rise(q,1.01+i*.024,1.22+i*.024));
  });
  nose.position.set(-.74+5.21*launch,.45+.49*launch+.12*sin(16*q),.66);
  nose.rotation.z=.32-.23*launch;
  nose.scale.setScalar(1.16*rise(q,.24,.49)*(1-rise(q,.988,1.22)));
  trail.scale.x=.8+.18*sin(67*q)+.38*launch;
  speed(u);
 };
}

// Sweep tapered, bowed ribbons across the shorts in two intersecting fans.
function squeeze(g){
 const rose=additive('#ff276b'),lights=lit('#fff6de'),red=shell('#ff104c','#790726');
 const bears=group(g);
 for(let j=0;j<3;j++){
  const h=1.52-j*.33,x=j*.47-.47;
  part(bears,block,red,x,0,0,.349,h,.258);
  part(bears,block,red,x,0,0,.057,h+.71,.071);
 }
 const claws=[];
 for(let j of [-1,1]){
  const fan=group(g);claws.push(fan);
  for(let i=-1;i<=1;i++){
   const ps=Array.from({length:15},(_,k)=>{
    const u=k/14;
    return [-1.57+u*3.14,i*.27+.43*sin(u*pi),.13*sin(u*pi)+i*.1];
   });
   cord(fan,rose,ps,.077);
   cord(fan,lights,ps.map(([x,y,z])=>[x,y,z+.064]),.023);
   for(const side of [-1,1]){
    part(fan,spike,lights,side*1.479,i*.27+.069,.069,.397,.036,.05).rotation.z=-side*.378;
   }
  }
 }
 const shatter=instances(g,spike,red,28,(m,i,u)=>{
  const a=i*8.98,r=.85+.5*sin(i*23.4),l=1-(1-u)**3;
  m.position.set(3.21+cos(a)*l*r*2.31,1.42+sin(a)*l*r*1.83-u*u,sin(i*12)*l*1.55);
  m.rotation.set(i,u*6,a+u*6);
  m.scale.set(.053,.21,.096).multiplyScalar(1-u);
 });
 return q=>{
  const s=rise(q,.277,.622)*(1-rise(q,.889,1.014));
  bears.position.set(2.42+.69*s,1.763,-.24);
  bears.scale.set(s*(1.22-.57*rise(q,.58,.91)),s,s);
  claws.forEach((a,i)=>{
   const u=clamp((q-(i?.804:.47))/.55),side=i?1:-1;
   const w=rise(u,0,.42)*(1-rise(u,.48,1));
   a.visible=w>.001;
   a.position.set(1.36+1.84*rise(u,0,.459),1.67+side*.61*(u-.5),.66+i*.174);
   a.rotation.set(-.28,.074,side*(.985-.29*u));
   a.scale.set(1.2*w,.86*w,.81*w);
  });
  const u=clamp((q-.932)/.52);shatter(u||1);
  rose.opacity=.82;
 };
}

// A struck paw medallion. Real bevels, radial milled edges and relief catch
// the moving stage lights. Two-sided so it survives the reverse of a spin.
function moon(g){
 const gold=shell('#ffbb35','#8f4304'),edge=shell('#fff08c','#b36a05');
 const litEdge=lit('#fff3af'),face=shell('#d76708','#743000');
 const pale=additive('#ffa622'),stamp=group(g);
 part(stamp,coin,gold).rotation.x=pi*.5;
 for(const side of [-1,1]){
  const obverse=group(stamp);
  obverse.rotation.y=side>0?0:pi;
  part(obverse,disc,face,0,0,.108,.882);
  part(obverse,loop,litEdge,0,0,.112,.909);
  part(obverse,loop,edge,0,0,.112,.799);
  part(obverse,unit,edge,0,-.196,.128,.39,.273,.085);
  for(let i=0;i<4;i++){
   const a=(i-1.5)*.732;
   part(obverse,unit,edge,.49*sin(a),.58*cos(a)-.069,.148,.118,.181,.06).rotation.z=-a*.46;
  }
 }
 const rim=instances(stamp,block,edge,40,(m,i)=>{
  const a=i/40*tau;
  m.position.set(cos(a),sin(a),0);m.rotation.z=a;m.scale.set(.035,.065,.175);
 });rim(0);
 const sun=glow(stamp,'#ffb829',4.93,0,0,-.33,.68);
 const rays=instances(g,spike,pale,14,(m,i,u)=>{
  const a=i/14*tau,rad=1.3+u*.44;
  m.position.set(stamp.position.x+cos(a)*rad,stamp.position.y+sin(a)*rad,-.68);
  m.rotation.z=a;m.scale.set(.71,.059,.06).multiplyScalar(u*(.68+.37*sin(i*38)));
 });
 const payout=instances(g,coin,gold,23,(m,i,u)=>{
  const a=i*2.39,b=.54+.45*sin(i*63.1),v=1-(1-u)**2;
  m.position.set(3.41+v*2.19*cos(a),.21+sin(u*pi)*b*3.7,sin(a)*v*1.98);
  m.rotation.set(i+u*6,u*10.4,i*1.38);m.scale.setScalar(.147*sin(pi*u)**.45);
 });
 return q=>{
  const up=rise(q,.16,.617),crash=rise(q,.663,1.017);
  const a=rise(q,.164,.437)*(1-rise(q,1.036,1.26));
  const size=1.09;
  stamp.scale.setScalar(size*a);
  stamp.position.set(.56+1.28*up+1.46*crash,.57+2.75*up-2.32*crash,-.137+.44*crash);
  stamp.rotation.set(-.31+.51*crash,.107+tau*rise(q,.216,.521)+pi*crash,.52-.84*up+.9*crash);
  sun.material.opacity=.67+.226*sin(q*29);
  rays(a);payout(clamp((q-.937)/.58));
 };
}

// The rug is woven once, then displaced along its length. Its rolling lip
// travels towards the frog. Even the fringe follows the cloth deformation.
let weave;
function fabric(){
 if(weave)return weave;
 const canvas=document.createElement('canvas');
 canvas.width=768;canvas.height=384;
 const c=canvas.getContext('2d');
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
 const gold='#ffdc7f',mint='#bffa62',dark='#281242',pink='#ee2973';
 rect(0,0,768,384,dark);
 for(let j=0;j<4;j++){
  const h=7+j*6;
  rect(h,h,768-2*h,384-2*h,[gold,dark,pink,dark][j]);
 }
 rect(36,36,696,312,'#a81677');
 function tile(x,y,w,color){
  c.save();c.translate(x,y);c.rotate(pi/4);rect(-w/2,-w/2,w,w,color);c.restore();
 }
 for(let n=0;n<3;n++){
  let x=161+n*223;
  tile(x,192,168,gold);tile(x,192,158,dark);tile(x,192,140,pink);tile(x,192,132,dark);
  // Tiny pixel frogs in the centre of each diamond.
  ['01100110','12111121','11111111','13133131','01111110'].forEach((row,i)=>{
   for(let j=0;j<8;j++)if(row[j]!=='0')rect(x-64+j*16,152+i*16,16,16,[dark,mint,dark,'#64b518'][Number(row[j])]);
  });
 }
 for(let j=0;j<17;j++)for(const y of [48,336])tile(64+j*40,y,12,gold);
 for(let j=0;j<384;j+=4)rect(0,j,768,1,'#130d3040');
 weave=new T.CanvasTexture(canvas);weave.colorSpace=T.SRGBColorSpace;return weave;
}
function rug(g){
 const mat=lit('#ffffff');mat.map=fabric();
 const cloth=part(g,temps(new T.PlaneGeometry(1,1,44,8)),mat);
 cloth.frustumCulled=false;
 const thread=lit('#ffe195'),fabricEdge=lit('#e43c89');
 const pos=cloth.geometry.attributes.position,uv=cloth.geometry.attributes.uv;
 const tassels=instances(g,block,thread,20,(m,i,end,h)=>{
  m.position.set(end+.106,h,(i-9.5)*.099);
  m.rotation.z=.27*sin(i*3.1);m.scale.set(.227,.045,.045);
 });
 const rolls=group(g);
 part(rolls,unit,fabricEdge,0,0,0,.165,.167,1.15);
 for(const side of [-1,1])part(rolls,unit,thread,0,0,side*1.047,.18,.18,.07);
 const notes=instances(g,block,lit('#a3ff48'),22,(m,i,u)=>{
  const a=2.4*i;
  m.position.set(3.31-2.87*u+cos(a)*u*2.42,.09+(1+.67*sin(i*12))*sin(u*pi)*1.62,sin(a)*1.43*u);
  m.rotation.set(a+u*6,a+u*3,u*11.7);m.scale.set(.29,.133,.019).multiplyScalar(sin(u*pi));
 });
 return q=>{
  const u=clamp((q-.873)/.579);
  notes(u);
  const lay=rise(q,.14,.65),pull=rise(q,.761,1.269);
  const start=.72-.85*pull,end=start+4.4*lay*(1-pull);
  const fold=x=>.16+.58*sin(pi*x)*sin(q*14+4.9*x)*(.31+pull)+1.08*peak(q,.721,1.011,1.274)*sin(pi*x*.83);
  g.scale.y=g.scale.z=rise(q,.12,.346)*(1-rise(q,1.128,1.429));
  for(let i=0;i<pos.count;i++){
   const x=uv.getX(i),v=uv.getY(i)-.5;
   pos.setXYZ(i,start+(end-start)*x,Math.max(.086,fold(x)+.089*cos(v*5.49+q*7)),v*2.28);
  }
  pos.needsUpdate=true;
  rolls.position.set(start,fold(0)+.07,0);
  tassels(end,fold(1));
 };
}
// Fast E signatures. Keep the larger silhouettes and the lens effect
// exclusive to F so the defender can tell which cooldown was spent.
function geyser(g){
 const ice=additive('#57faff'),bright=lit('#e4ffff');
 const jets=Array.from({length:6},(_,i)=>{
  const jet=group(g);
  const arc=Array.from({length:13},(_,k)=>{
   const u=k/12,r=.37+.29*u;
   return [sin(4.5*u)*r,2.43*u,cos(4.5*u)*r];
  });
  cord(jet,ice,arc,.074);cord(jet,bright,arc,.017);
  return jet;
 });
 return q=>jets.forEach((jet,i)=>{
  const d=(i%3)*.07;
  jet.position.set(3.13,.08,.08);
  jet.rotation.y=i*tau/6-5*q;
  const s=peak(q,.41+d,.968+d,1.37+d);
  jet.scale.set(.93*s,(.66+.21*(i%3))*s,.73*s);
 });
}
function booster(g){
 const glowLine=additive('#8dff1f'),hot=lit('#eeffbf');
 const tail=group(g);
 const arcs=Array.from({length:4},(_,j)=>{
  const arc=group(tail);
  const path=Array.from({length:13},(_,i)=>[-i*.32,i%2?.13:-.13*cos(i*j*1.25),0]);
  cord(arc,glowLine,path,.062);cord(arc,hot,path,.025);
  return arc;
 });
 return q=>{
  const pass=rise(q,.355,1.14);
  tail.position.set(.03+4.41*pass,.86+.18*pass,0);
  tail.scale.setScalar(peak(q,.22,.961,1.31));
  arcs.forEach((arc,i)=>{
   const a=i*pi*.5+q*7;
   arc.position.set(.37*sin(a),.58*sin(a),cos(a)*.56);
   arc.rotation.x=a;arc.scale.y=.7+.5*sin(q*37+i*22);
  });
 };
}
function bearTrap(g){
 const jaw=lit('#ff6eab'),metal=shell('#881366','#3a1345');
 const jaws=[-1,1].map(side=>{
  const bar=group(g);
  part(bar,block,metal,0,0,0,1.96,.14,.155);
  part(bar,block,jaw,0,0,.087,1.96,.038,.015);
  for(let i=0;i<6;i++)part(bar,spike,jaw,-.83+i*.324,-side*.126,0,.171,.229,.107);
  return bar;
 });
 return q=>{
  const open=1-.86*peak(q,.54,.677,.83)-.93*peak(q,.83,.985,1.21);
  const w=rise(q,.32,.54)*(1-rise(q,.995,1.29));
  for(let i=0;i<2;i++){
   const side=i?1:-1,m=jaws[i];
   m.scale.setScalar(w);m.position.set(3.216+.04*side,1.27+side*(.136+.98*open),.457);
   m.rotation.set(-.37,.11,side*.36*open-.174);
  }
 };
}
function diamond(g){
 // A table cut with eight crown and pavilion facets and a bright girdle.
 const verts=[],colors=[],tip=[0,-.96,0];
 const corner=(n,r,h)=>[r*cos(n*pi/4),h,r*sin(n*pi/4)];
 const triangle=(a,b,c,color)=>{
  verts.push(...a,...b,...c);
  const tint=new T.Color(color).toArray();colors.push(...tint,...tint,...tint);
 };
 for(let i=0;i<8;i++){
  const a=corner(i,1,.16),b=corner(i+1,1,.16),u=corner(i+.5,.61,.57),v=corner(i+1.5,.61,.57);
  triangle(a,b,tip,['#497bd3','#33caff','#b5ffff','#818cff'][i%4]);
  triangle(a,b,u,i%2?'#ceffff':'#7fcaff');triangle(u,b,v,i%2?'#5ed2fa':'#f1ffff');
  triangle(u,v,[0,.57,0],'#eefbff');
 }
 const shape=temps(new T.BufferGeometry());
 shape.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mat=lit('#ffffff');mat.vertexColors=true;
 const gem=part(g,shape,mat);
 const cut=temps(new T.EdgesGeometry(shape,2));
 const wire=new T.LineSegments(cut,owned(new T.LineBasicMaterial({color:'#eaffff'})));gem.add(wire);
 glow(gem,'#53daff',4.25,0,0,0,.62);
 return q=>{
  const drop=rise(q,.592,1.031);
  gem.position.set(1.47+1.73*drop,1.42+1.39*rise(q,.17,.62)-2.17*drop,.24);
  gem.rotation.set(.15+drop*.26,5*q,-.14+.39*drop);
  gem.scale.setScalar(.73*rise(q,.16,.51)*(1-rise(q,1,1.17)));
 };
}
function grab(g,live){
 const pink=lit('#fe698b'),tongue=part(g,unit,pink);
 const lip=part(g,unit,lit('#ffa8a9'));
 const token=group(g),gold=shell('#ffa822','#8a4904'),shine=lit('#ffe585');
 part(token,coin,gold).rotation.x=.5*pi;
 part(token,loop,shine,0,0,.116,.823);
 part(token,spike,shine,0,0,.11,.375,.592,.142);
 glow(token,'#ffc500',3.65,0,0,-.068,.43);
 return q=>{
  const yank=rise(q,.85,1.39);
  token.position.set(3.47-2.85*yank,1.15+.412*sin(yank*pi),.632);
  token.rotation.set(-.18,3.8*yank+.25,-.2+1.91*yank);
  const grab=rise(q,.615,.838)*(1-rise(q,1.17,1.38));
  token.scale.setScalar(.391*rise(q,.27,.68)*(1-rise(q,1.19,1.44)));
  const x=live?.44:.68+.8*peak(q,.28,.69,1.1),y=1.98+.15*sin(7*q);
  const a=token.position,dx=(a.x-x)*grab,dy=(a.y-y)*grab;
  tongue.position.set(x+.5*dx,y+.5*dy,.616);
  tongue.rotation.z=Math.atan2(dy,dx);
  tongue.scale.set(Math.hypot(dx,dy)*.56,.078*grab,.078*grab);
  lip.position.set(x+dx,y+dy,.637);lip.scale.set(.173,.15,.116).multiplyScalar(grab);
 };
}
// The same language of shape and colour at two scales. E is a short
// readable tell. F gets the set piece, matched to the impact on q = 1.
function glacier(g,big){
 const ice=shell('#6ae9ff','#12628b'),frost=lit('#e4ffff'),spray=additive('#7aedff');
 const wedge=instances(g,spike,ice,big?15:7,(m,i,q)=>{
  const k=i/(big?14:6),h=peak(q,.23+.56*k,.61+.39*k,1.14+.32*k);
  m.position.set(.13+k*3.65,h*(big?.67:.22),-.26+.42*cos(7*i));
  m.rotation.set(.16*cos(i),i,-.41+.34*sin(q*3+i));
  m.scale.set(.32,(big?1.41:.54)*(.76+.22*cos(i)+.33*k),.32).multiplyScalar(h);
 });
 const crown=instances(g,spike,frost,big?22:9,(m,i,q)=>{
  const t=rise(q,.85,1.5),a=i*2.39,h=sin(pi*t);
  m.position.set(3.21+1.66*cos(a)*t,.51+h*(1.46+.76*sin(i)),sin(a)*t);
  m.rotation.set(a,q*7,a+q*3);m.scale.set(.09,.39,.09).multiplyScalar(h);
 });
 const skid=part(g,block,spray,1.55,.059,0,3.8,.046,1.05);
 return q=>{wedge(q);crown(q);skid.scale.x=3.82*rise(q,.14,1);spray.opacity=peak(q,.06,.98,1.37);};
}
function citrus(g,big){
 const zest=shell('#ff8c07','#bb4706'),leaf=shell('#a5f34f','#106948'),foam=additive('#89ffda');
 const fruit=group(g);
 part(fruit,unit,zest,0,0,0,.91,.819,.91);
 part(fruit,unit,leaf,.25,.83,0,.397,.088,.211).rotation.z=.28;
 part(fruit,unit,leaf,-.026,.766,0,.058,.182,.056).rotation.z=.26;
 const ripples=instances(g,loop,foam,4,(m,i,q)=>{
  const u=rise(q,.08+i*.144,1.13+i*.11);
  m.position.set(1.47,.16+u*.36+i*.04,0);m.rotation.set(pi/2,0,0);
  m.scale.setScalar(2.7*u);
 });
 const bubbles=instances(g,unit,foam,big?22:11,(m,i,q)=>{
  const a=i*2.39+q*2,t=rise(q,.36+.17*sin(i),1.38);
  m.position.set(1.77+cos(a)*(1.1+t),t*(2.5+sin(i)),sin(a)*.95);
  m.scale.setScalar((.092+.07*cos(i))*sin(pi*t));
 });
 return q=>{
  const u=rise(q,.18,1),pop=peak(q,.1,.79,1.34);
  fruit.position.set(.27+u*3.04,1.28+sin(pi*u)*(big?2.36:.74)+rise(q,1,1.33)*1.31,-.23);
  fruit.rotation.z=.31-.59*u+rise(q,1,1.41)*3;
  fruit.scale.setScalar(pop*(big?1.18:.45));foam.opacity=.74*pop;
  ripples(q);bubbles(q);
 };
}
function heist(g,big){
 const indigo=shell('#5b397b','#271345'),trim=lit('#ce96ff'),glint=lit('#ffd65d');
 const lid=group(g);
 part(lid,coin,indigo,0,0,0,.86,.63,.86);
 part(lid,loop,trim,0,.081,0,.804).rotation.x=pi/2;
 part(lid,block,trim,0,.124,0,.42,.09,.13);
 const bin=group(g);bin.visible=big;
 if(big){
  const can=temps(new T.CylinderGeometry(.743,.572,1.52,12));
  part(bin,can,indigo);
  for(const z of [-1,1])part(bin,block,trim,0,.54,z*.72,.41,.13,.097);
  for(const y of [-.61,.66])part(bin,loop,trim,0,y,0,.68+y*.112).rotation.x=pi/2;
  for(let i=0;i<3;i++)part(bin,block,glint,(i-1)*.178,.12,.721,.079,.52,.064).rotation.z=-.29;
 }
 const loot=instances(g,coin,glint,big?15:6,(m,i,q)=>{
  const u=rise(q,.86,1.49),a=i*2.39,h=sin(pi*u);
  m.position.set(3.34-3.23*u+cos(a)*h,.87+h*(1.4+.84*cos(i)),sin(a)*1.04*h);
  m.rotation.set(q*12+i,i,q*6);m.scale.setScalar(h*(.108+.065*sin(i)));
 });
 return q=>{
  const u=rise(q,.26,1),v=rise(q,1,1.49);
  lid.position.set(.36+3*u-2.84*v,1.41+sin(u*pi)*1.25+1.61*v,.31);
  lid.rotation.set(.84,q*14,2*u+v);lid.scale.setScalar(peak(q,.12,.738,1.496)*(big?1:.73));
  bin.position.set(.34+3.06*u,1.03+2.35*sin(u*pi)+.43*sin(v*pi),-.14);
  bin.rotation.z=3.81*(1-u)-.76*v;bin.scale.setScalar(rise(q,.09,.51)*(1-rise(q,1.075,1.49)));
  loot(q);
 };
}
// Chad launches the bar through a stack of price levels. Plates and
// candle bodies share the press clock and the high point follows contact.
function press(g,big){
 const steel=shell('#c6d9fc','#36415e'),iron=shell('#343b52','#211227');
 const lime=lit('#bcff35'),hot=additive('#ff8642'),bar=group(g);
 part(bar,block,steel,0,0,0,2.38,.114,.114);
 for(const s of [-1,1]){
  for(let i=0;i<(big?3:1);i++){
   const plate=part(bar,coin,i===1?lime:iron,s*(.659+i*.177),0,0,.56-i*.073,.787,.56-i*.073);
   plate.rotation.z=pi/2;
  }
  part(bar,loop,lime,s*(big?1.09:.75),0,0,big?.356:.463).rotation.y=pi/2;
 }
 if(big){
  part(bar,block,lime,0,-.415,0,.32,1.42,.3);
  part(bar,block,lime,0,-.42,0,.055,2.16,.06);
 }
 const levels=instances(g,block,lime,big?7:3,(m,i,q)=>{
  const u=rise(q,.214+.074*i,.58+.057*i)*(1-rise(q,1.088,1.436));
  const h=(.42+.18*i)*u;
  m.position.set(1.37+.34*i,.13+.5*h,-.67);m.scale.set(.226*u,h,.174*u);
 });
 const jets=instances(g,spike,hot,big?16:7,(m,i,q)=>{
  const t=rise(q,.624+.147*sin(i),1.374),k=sin(pi*t);
  m.position.set(3.35+.91*sin(i*2.39),.11+3.68*t,.79*cos(i*2.39));
  m.scale.set(.041*k,(.39+.32*sin(i*64))*k,.045*k);
 });
 return q=>{
  const send=rise(q,.246,.973),lift=rise(q,.766,1.35);
  const size=rise(q,.092,.431)*(1-rise(q,1.11,1.43));
  bar.position.set(.56+2.85*send,.44+(big?2.95:2.33)*lift,.27);
  bar.rotation.set(.21,1.24-.75*send,.16*sin(q*7)+.39*lift);
  bar.scale.setScalar(size*(big?1.08:.65));
  levels(q);jets(q);
 };
}
// Ape swings a vine across the lane, releases it at the apex, then
// drives a golden banana into the target. The last tip follows the arc.
function canopy(g,big){
 const gold=shell('#ffbb18','#a65801'),mint=lit('#bcff5a'),bark=shell('#644325','#321637');
 const green=shell('#4ec453','#205718'),vine=group(g),fruit=group(g);
 const curve=[[-.05,0,0],[.12,.81,.21],[-.06,1.84,0],[.17,2.83,-.09]];
 cord(vine,green,curve,.055);
 for(let i=0;i<5;i++){
  const s=i%2?1:-1;
  part(vine,spike,i%2?mint:green,.18*s,.38+i*.45,.09,.127,.361,.066).rotation.z=-s*.93;
 }
 const banana=[[-.8,.29,0],[-.48,-.17,0],[0,-.34,0],[.55,-.17,0],[.76,.29,0]];
 cord(fruit,gold,banana,.218);
 cord(fruit,lit('#fff1a7'),banana.map(([x,y])=>[x,y+.089,.19]),.029);
 part(fruit,unit,bark,-.829,.35,0,.113);
 part(fruit,block,mint,.798,.49,0,.131,.35,.143).rotation.z=-.31;
 const leaves=instances(g,spike,green,big?18:8,(m,i,q)=>{
  const t=rise(q,.92,1.504),a=i*2.39,u=sin(pi*t);
  m.position.set(3.41+cos(a)*2.12*t,.29+u*(1.44+.91*sin(i)),sin(a)*1.62*t);
  m.rotation.set(q*12,i,q*6+a);m.scale.set(.13*u,.34*u,.043*u);
 });
 return q=>{
  const swing=rise(q,.134,.995),arc=sin(pi*swing);
  const grow=rise(q,.055,.361)*(1-rise(q,1.038,1.314));
  fruit.position.set(.49+2.94*swing,1.16+arc*(big?2.02:1.04),.27);
  fruit.rotation.set(.28,-.45+.53*swing,.41-swing*(big?tau+1.3:1.61));
  fruit.scale.setScalar(grow*(big?1.16:.66));
  vine.position.copy(fruit.position);
  vine.rotation.z=-.71+1.41*swing;
  vine.scale.setScalar(grow*(1-rise(q,.637,.888)));
  leaves(q);
 };
}
const specials=[geyser,booster,bearTrap,diamond,grab,g=>glacier(g,false),g=>citrus(g,false),g=>heist(g,false),g=>press(g,false),g=>canopy(g,false)];
const builders=[whale,rocket,squeeze,moon,rug,g=>glacier(g,true),g=>citrus(g,true),g=>heist(g,true),g=>press(g,true),g=>canopy(g,true)];
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
// One camera-facing patch per rig. Project the fighter's +X aim into the
// view plane so even an end-on shot retains a round, readable source.
// The blades, plasma and short muzzle share one alpha budget. The long
// beam belongs to the confirmed contact and never appears on a miss.
function emitter(root,form,live,hue){
 const uniforms={
  hue:{value:new T.Color(hue)},blades:{value:[5,3,6,8,4,6,4,3,5,7][form]},
  spin:{value:form%2?-1:1},charge:{value:0},focus:{value:0},shot:{value:0},
  reach:{value:0},power:{value:0},quiet:{value:0}
 };
 const mat=owned(new T.ShaderMaterial({
  // Keep the aim cue legible when a large prop crosses the launch point.
  uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`
   varying vec2 p;
   varying float aspect;
   void main(){
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    vec3 axis=normalize(modelViewMatrix[0].xyz);
    aspect=length(axis.xy);
    vec2 aim=aspect>.0001?axis.xy/aspect:vec2(1.,0.);
    p=mix(vec2(-1.,-1.),vec2(2.,1.),uv);
    center.xy+=length(modelViewMatrix[1].xyz)*(aim*p.x+vec2(-aim.y,aim.x)*p.y);
    gl_Position=projectionMatrix*center;
   }
  `,
  fragmentShader:`
   varying vec2 p;
   varying float aspect;
   uniform vec3 hue;
   uniform float blades,spin,charge,focus,shot,reach,power,quiet;
   void main(){
    vec2 v=p/power;
    float r=length(v);
    float radius=.07+.194*charge-.038*focus+.065*shot;
    float core=1.-smoothstep(.15,1.,r/radius);
    float aura=1.-smoothstep(radius*.55,radius*2.5,r);
    float rim=1.-smoothstep(.005,.04,abs(r-radius));
    float iris=0.;
    if(quiet<.5 && r<.98){
     float angle=atan(v.y,v.x+.00001)*blades+spin*(5.*focus-3.8*r);
     float band=mix(.73,.23,focus);
     float arc=1.-smoothstep(.009,.051,abs(r-band));
     float tooth=pow(max(0.,.5+.5*cos(angle)),16.);
     float ray=tooth*(1.-smoothstep(.05,.29,abs(r-band+.02)));
     iris=(arc*(.23+.48*smoothstep(-.4,.7,cos(angle)))+ray)*min(1.,charge*2.6)*(1.-smoothstep(.73,1.,focus));
    }
    float t=clamp(p.x/max(.001,reach*aspect),0.,1.);
    float width=power*mix(.126,.025,t);
    float trail=abs(p.y)/width;
    float jet=shot*smoothstep(-.035,.035,p.x)*(1.-smoothstep(.55,1.,t));
    float plasma=jet*(1.-smoothstep(.58,2.1,trail));
    float line=jet*(1.-smoothstep(.08,.70,trail));
    float hot=max(core*charge,line);
    float opacity=max(max(iris,plasma),charge*(.31*aura+.51*rim+.82*core));
    vec3 light=mix(hue,vec3(1.,.992,.862),hot*.94);
    gl_FragColor=vec4(light,min(.91,opacity)*(1.-.39*quiet));
    #include <colorspace_fragment>
   }
  `
 }));
 const patch=part(root,temps(new T.PlaneGeometry(1,1)),mat);
 patch.frustumCulled=false;
 return (q,big,distance,connected,quiet,handX,handY)=>{
  const width=root.scale.x,height=root.scale.y;
  patch.visible=width>.001&&q<1.28;
  if(!patch.visible)return;
  const lead=handX??Math.min(distance*.21,live?.44:.72);
  patch.position.set(lead/width,((handY??(live?.88:1.14))-.017)/height,0);
  uniforms.power.value=big?1:.75;
  uniforms.quiet.value=quiet?1:0;
  uniforms.charge.value=quiet?.76:rise(q,.035,.61)*(1-rise(q,1,1.26));
  uniforms.focus.value=quiet?1:rise(q,.11,.986);
  uniforms.reach.value=Math.min(big?1.86:1.23,Math.max(0,distance-lead)/height*.56);
  // Daily duels already have a moving beam at this point. Only the
  // room needs a brief flash between wind-up and the contact packet.
  uniforms.shot.value=quiet||!live||q<1?0:(connected?.66:.95)*(1-rise(q,1,connected?1.145:1.26));
 };
}
// Each cast reuses a single prop rig and a bounded particle buffer. The
// last phase only punctuates successful contacts, including in replays.
export function ultimate(parent,form,live){
 const root=group(parent),hero=group(root),hue=kits[form].color;
 const wide=group(hero),quick=group(hero);
 const perform=builders[form](wide),special=specials[form](quick,live);
 const emit=emitter(root,form,live,hue);
 const flare=glow(root,hue,3.8,0,0,0,.65);
 const gleam=glow(root,'#fff5cf',1,0,0,0,.97);
 const air=additive(hue),shock=part(root,loop,air);
 const focus=instances(root,spike,air,live?14:38,(m,i,u,strength)=>{
  const a=i*2.39,d=.8+.42*sin(i*432.5),r=d*(.81+1.52*u);
  m.position.set(3.42+r*cos(a),1.25+r*sin(a),.38+.69*sin(25*i)*u);
  m.rotation.set(.1,i*5,a);m.scale.set(strength*.79*d,.033*strength,.052*strength);
 });
 root.visible=false;
 return function draw(q,big,x=0,y=0,z=0,dx=1,dz=0,distance=3.54,close=false,connected=true,handX,handY){
  root.visible=q>.02&&q<1.53;
  if(!root.visible)return;
  root.position.set(x,y+.017,z);root.rotation.y=Math.atan2(-dz,dx);
  const scale=live?(close?.75:.61):1;
  root.scale.set(clamp(distance/5.32)*1.5,scale,scale);
  const quiet=!!reduced?.matches;
  emit(q,big,distance,connected,quiet,handX,handY);
  const u=connected?clamp((q-1)/.515):0,w=sin(pi*u)**.69*(big?1:.59);
  wide.visible=big;quick.visible=!big;
  const pose=quiet?.83:q;
  if(big)perform(pose);else special(pose);
  if(!quiet&&!connected&&q>1)hero.scale.x=1-rise(q,1,1.25);
  else hero.scale.x=1;
  hero.scale.y=hero.scale.z=big?.88:.81;
  const hit=connected&&!quiet?peak(q,.986,1.019,1.261):0;
  flare.position.set(3.41,1.14,.67);flare.material.opacity=hit*(big?.25:.14);
  gleam.position.copy(flare.position);gleam.scale.set(3.9*hit,.22*hit,1);
  gleam.material.opacity=.35*hit;
  air.opacity=quiet?0:.41*(1-u);
  shock.position.set(3.41,1.17,.23);shock.rotation.set(-.34,.51-u,-.35+u);
  shock.scale.setScalar((big?2.1:1.42)*(1-(1-u)**3));
  focus(u,w);
 };
}

// A single screen-space pass confines the velocity lines to the edges.
// No changes to scene exposure, input axes, or the mirrored floor pass.
export function lens(scene){
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,
  uniforms:{tint:{value:new T.Color()},level:{value:0},at:{value:0},hit:{value:0}},
  vertexShader:`
   varying vec2 uv0;
   void main(){uv0=position.xy;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
   varying vec2 uv0;
   uniform vec3 tint;
   uniform float at,level,hit;
   void main(){
    vec2 p=uv0-vec2(.21*hit,.04);
    float r=length(p);
    float theta=atan(p.y,p.x+.00001)*23.;
    float id=floor(theta);
    float speed=fract(sin(id*91.21)*832.1);
    float ray=1.-smoothstep(0.,.019+.093*speed,abs(fract(theta)-.5));
    float fringe=smoothstep(.43,1.23,r);
    ray*=smoothstep(.59,1.1,r+.23*sin(id+r*1.6-at*12.*speed));
    float light=ray*level*(.21+.59*speed);
    vec3 rgb=mix(vec3(.006,.009,.038),tint+.14,clamp(light*1.9,0.,1.));
    float opacity=level*fringe*.45+light;
    gl_FragColor=vec4(rgb,min(.86,opacity));
    #include <colorspace_fragment>
   }
  `
 });
 const plane=part(scene,new T.PlaneGeometry(2,2),mat);
 plane.frustumCulled=false;plane.renderOrder=999;plane.visible=false;
 return (form,q,cut,direction)=>{
  plane.visible=!reduced?.matches&&(!!cut||q>0&&q<1.53);
  if(!plane.visible)return;
  mat.uniforms.tint.value.set(kits[form].color);
  if(cut){
   const dt=cut.ms-contactMs;
   const hit=peak(dt,-285,0,500);
   const rush=peak(cut.ms,794,outMs,outMs+431);
   mat.uniforms.at.value=cut.t*1.72;
   mat.uniforms.level.value=.78*hit+.59*rush+.17*cut.close;
   mat.uniforms.hit.value=(direction<0?-1:1)*(.78*hit-.56*rush);
   return;
  }
  mat.uniforms.at.value=q;
  mat.uniforms.level.value=rise(q,.05,.41)*(1-rise(q,1.04,1.53));
  mat.uniforms.hit.value=peak(q,.49,1,1.46);
 };
}

export function replayAngle(form,t){
 if(reduced?.matches)return [0,0];
 const lift=peak(t,0,.159,.64);
 switch(form){
  case 0:return [.33*sin(pi*t),.186*lift];
  case 1:return [-.386*lift,-.119*lift];
  case 2:return [.203*sin(12*t),.057*cos(10*t)];
  case 3:return [.21*(1-t),-.158+.58*lift];
  case 5:return [-.26*sin(pi*t),-.132*lift];
  case 6:return [.36*lift,.36*sin(pi*t)];
  case 7:return [-.41*lift,.46*lift];
  case 8:return [.22*lift,-.119*lift+.26*sin(pi*t)];
  case 9:return [-.32*sin(pi*t),.41*lift];
  default:return [-.31*(1-t),.57*lift];
 }
}

// Local F gets a short dolly on the room clock. Pitch is limited to five
// degrees. Keep the whole rim in view and never turn the movement axes.
export function liveLens(p,windup){
 if(reduced?.matches||!p?.lives||!(p.charge||p.burst)||p.stun)return 0;
 const t=p.charge?1-p.charge/windup:1+(16-p.burst)/16;
 return rise(t,0,.91)*(1-rise(t,1,1.96));
}
export function cameraAccent(form,level,player){
 const [lift,forward,track]=[
  [-.059,1.02,.022],[-.037,1.49,.044],[.032,1.29,.038],[-.085,1.09,.016],[.087,.66,.021],
  [-.078,1.2,.04],[.046,.82,.018],[.071,1.24,.033],[-.066,1.17,.029],[.067,1.38,.042]
 ][form];
 const nudge=track*level;
 return {pitch:lift*level,push:forward*level,x:(player.x+player.aimX)*nudge,z:(player.z+player.aimZ)*nudge};
}
