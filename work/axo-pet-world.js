// AXO arena environments. The play surface is a separate, authoritative mesh.
// Repeated architecture shares one draw per primitive, including trim and lights.
import * as T from './three.module.js';

// Environment lighting belongs to the stage, independent of fighter artwork.
export function studio(renderer,scene){
 const n=512,canvas=document.createElement('canvas');
 canvas.width=canvas.height=n;
 const c=canvas.getContext('2d');
 const grad=c.createLinearGradient(0,0,0,n);
 grad.addColorStop(0,'#7bd9fc');grad.addColorStop(.43,'#486ca0');grad.addColorStop(.55,'#151932');grad.addColorStop(1,'#ffb989');
 c.fillStyle=grad;c.fillRect(0,0,n,n);
 for(let i=0;i<5;i++){
  c.fillStyle=['#fffcec','#a7fbff','#ffffff','#ffd2ac','#d9fffa'][i];c.fillRect(32+95*i,68+21*i,i%2?25:51,i%2?180:76);
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 tex.mapping=T.EquirectangularReflectionMapping;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.945;
 scene.environment=tex;scene.environmentIntensity=.43;
}

const tau=2*Math.PI,pi=Math.PI,{sin,cos}=Math;
const iron=0x293449,gold=0xd98b38,bronze=0xad5424,amber=0xffaf47,ivory=0xffefd0;
const cyan=0x68f9ff,red=0xda354a,cloud=0x9fe5fa,teal=0x177276;
const shapes={
 box:new T.BoxGeometry(),blossom:new T.IcosahedronGeometry(1,1),stone:new T.DodecahedronGeometry(1),rock:new T.IcosahedronGeometry(1),
 globe:new T.SphereGeometry(1,16,10),tube:new T.CylinderGeometry(1,1,1,18),
 rod:new T.CylinderGeometry(1,1,1,6),cone:new T.CylinderGeometry(.036,1,1,18),
 hip:new T.CylinderGeometry(.19,1,1,4),cup:new T.CylinderGeometry(.78,1,1,14),
 ring:new T.TorusGeometry(1,.044,6,40),hoop:new T.TorusGeometry(1,.109,8,32)
};
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function group(parent){const g=new T.Group();parent.add(g);return g;}
// Give fixed light fixtures a soft, depth-tested pool of light. One batch
// per visible district, no scene blur and no duplicate fixtures on the rig.
function fixtureBloom(root,batches,material){
 const bulbs=[];
 for(const [name,items] of batches){
  if(name!=='globe'&&name!=='box')continue;
  for(const item of items){
   if(item.motion||item.glow<1||(item.cx===0&&item.cz===0))continue;
   const m=item.mat.elements;
   const w=Math.hypot(m[0],m[1],m[2]);
   const h=Math.hypot(m[4],m[5],m[6]);
   if(name==='box'&&(w>1||h>.31))continue;
   const radius=name==='box'?.66+Math.min(.6,w):.74+Math.min(1.97,w*5.5);
   bulbs.push({item,radius});
  }
 }
 if(!bulbs.length)return;
 const fog=new T.ShaderMaterial({
  uniforms:{clock:material.uniforms.clock},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float clock;
   varying vec2 offset;
   varying vec3 hue;
   void main(){
    vec3 loc=instanceMatrix[3].xyz;
    float facing=dot(normalize(loc.xz),normalize(cameraPosition.xz));
    vec4 projected=viewMatrix*modelMatrix*vec4(loc,1.);
    offset=position.xy*2.;
    projected.xy+=offset*instanceMatrix[0].x;
    projected.z+=.14;
    float intensity=.91+.09*sin(clock*3.1+loc.x*.8);
    hue=instanceColor*(1.-smoothstep(-.1,.04,facing))*intensity;
    gl_Position=projectionMatrix*projected;
   }`,
  fragmentShader:`
   varying vec2 offset;
   varying vec3 hue;
   void main(){
    float q=dot(offset,offset);
    float bright=max(0.,1.-q);
    // Warm narrow core with a smooth falloff. Transparent depth testing
    // lets the floor and the fighters mask the lights behind them.
    gl_FragColor=vec4(hue,bright*bright*(.053+.26*exp(-q*13.)));
    #include <colorspace_fragment>
   }`
 });
 const inst=new T.InstancedMesh(new T.PlaneGeometry(1,1),fog,bulbs.length);
 const temp=new T.Matrix4(),rgb=new T.Color();
 bulbs.forEach(({item,radius},i)=>{
  temp.makeScale(radius,radius,radius);temp.copyPosition(item.mat);
  inst.setMatrixAt(i,temp);inst.setColorAt(i,rgb.copy(item.color).multiplyScalar(Math.min(1,item.glow*.435)));
 });
 inst.frustumCulled=false;inst.renderOrder=-2;root.add(inst);
}
function finish(root,batches,material){
 fixtureBloom(root,batches,material);
 for(const [name,items] of batches){
  const geo=shapes[name].clone();
  const extra=[];
  const mesh=new T.InstancedMesh(geo,material,items.length);
  for(const [i,row] of items.entries()){
   mesh.setMatrixAt(i,row.mat);mesh.setColorAt(i,row.color);
   extra.push(row.cx,row.cz,row.glow,row.motion);
  }
  geo.setAttribute('detail',new T.InstancedBufferAttribute(new Float32Array(extra),4));
  mesh.frustumCulled=false;root.add(mesh);
 }
}
// Mesh normals are transformed with inverse squared scale, including for
// nonuniform coral branches, fins and roof tiles. Rim light silhouettes the
// structures. Foreground towers descend together to preserve the sight line.
// A small tile of deterministic value noise provides stone mottling, flecks
// in the blossom canopies and wear on the gantries, shared by every district.
const patina=(()=>{
 const size=256,data=new Uint8Array(size*size*4),rng=random(304);
 for(let i=0;i<data.length;i++)data[i]=rng()*255;
 const tex=new T.DataTexture(data,size,size,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
 tex.needsUpdate=true;return tex;
})();
function lighting(tone){
 return new T.ShaderMaterial({
  uniforms:{patina:{value:patina},clock:{value:0},pulse:{value:new T.Vector4()},mist:{value:new T.Color(tone)}},
  vertexShader:`
   attribute vec4 detail;
   uniform float clock;
   varying vec3 n,point,base;
   varying float bulb,fade,leaf;
   void main(){
    mat3 m=mat3(instanceMatrix);
    vec3 scale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    n=normalize(mat3(modelMatrix)*m*(normal/scale));
    vec4 local=instanceMatrix*vec4(position,1.);
    // The local pivot stays with the courier when it banks or turns.
    if(detail.w==5.){
     float side=sign(local.z),speed=sin(clock*7.42-.43*local.x);
     float angle=-side*(.29+.56*speed);
     mat2 flap=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
     vec2 pivot=vec2(.02,.493*side);
     local.yz=pivot+flap*(local.yz-pivot);
    }
    if(detail.w==6.)local.y+=.129*sin(clock*4.6+local.x*2.15);
    if(detail.w==7.)local.y+=.44*sin(clock*2.8+local.x*.62)*smoothstep(1.2,3.8,local.x);
    if(detail.w==8.){
     local.z+=.096*sin(clock*9.+instanceMatrix[3].x*2.2);
     local.y+=.25*sin(clock*2.+(instanceMatrix[3].x-.248)*4.);
    }
    if(detail.w==9.)local.y+=.14*(.5+.5*sin(clock*5.61));
    if(detail.w==10.)local.y+=.25*sin(clock*2.+(instanceMatrix[3].x+.138)*4.);
    if(detail.w==11.)local.y+=mod(clock*.68+instanceMatrix[3].y*7.,5.2)-3.4;
    if(detail.w==12.){
     float a=clock*.15*sign(detail.x);
     mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
     vec2 hub=vec2(detail.x,3.8);
     local.xy=hub+rot*(local.xy-hub);n.xy=rot*n.xy;
    }
    if(detail.w==13.)local.x+=.34*sin(clock*1.17+local.y*.62+local.z)*smoothstep(-1.,4.,local.y);
    if(detail.w==14.){
     float bell=clock*1.42+local.x*.82;
     local.x+=.185*sin(local.y*1.7-clock*1.41+local.z);
     local.y+=.31*sin(bell);
    }
    if(detail.w>=15.&&detail.w<=17.){
     bool flight=detail.w==15.;
     bool ray=detail.w==16.;
     float speed=flight?.098:ray?.044:.053;
     // Wrap only outside the camera frustum. The span clears the wide
     // framing on phones. A dip into fog feathers the distant turnaround.
     float x=26.-52.*fract(.36+clock*speed);
     float t=clock*2.37,tail=smoothstep(.15,3.98,local.x);
     float span=abs(local.z-detail.y);
     if(ray){
      float a=t-local.x*.587-span*.519;
      local.y+=sin(a)*.59*span+.38*tail*sin(.8*t-local.x*.85);
      n.z-=sign(local.z-detail.y)*.55*(sin(a)-.519*span*cos(a))*abs(n.y);
     }else if(!flight){
      local.z+=sin(t*1.18-local.x)*(.13+.911*tail);
      local.y+=.23*tail*sin(t-local.x*.65);
     }
     local.x+=x;
     local.y+=sin(x*.26)*.65-4.*smoothstep(20.,26.,abs(x));
     local.z+=1.07*cos(x*.343);
    }
    if(detail.w==18.)local.x+=72.*fract(.426+clock*.065)-36.;
    if(detail.w==18.||detail.w==34.)local.y+=1.03-.0095*local.x*local.x;
    if(detail.w==19.){
     float f=clock*.46+instanceMatrix[3].x*2.7;
     local.x+=.66*sin(f);
     local.y+=mod(clock*.72+instanceMatrix[3].x*6.859,22.)-13.;
    }
    if(detail.w>=20.&&detail.w<32.)local.y+=sign(detail.x)*(mod(clock*1.72+(detail.w-20.)*2.,24.)-12.);
    if(detail.w==32.){
     float s=sign(detail.x);
     local.x+=s*(62.*fract(.36+clock*.058+s*.073)-31.);
     local.y+=.39*sin(clock*1.1+local.x*.63);
     local.z+=.42*cos(clock*2.4+local.x+local.z);
    }
    vec4 world=modelMatrix*local;
    float facing=dot(detail.xy/max(length(detail.xy),.01),normalize(cameraPosition.xz));
    float nearSide=smoothstep(.04,.59,facing)*step(1.,length(detail.xy));
    // Clip the close-side grouping as one unit after it has lowered
    // below the water. In portrait a much taller frustum can still
    // see those underwater buildings through the ocean.
    world.y-=nearSide*mix(12.5,42.,smoothstep(2.,4.5,projectionMatrix[0][0]));
    if(nearSide>.985){gl_Position=vec4(0.,0.,-2.,1.);return;}
    if(detail.w==1.)world.y+=.16*sin(clock*1.6+world.z*.8+world.x*.6);
    if(detail.w==2.)world.x+=.12*cos(clock*2.7+world.y*4.+world.z);
    if(detail.w==3.)world.y+=.25*sin(clock*2.+instanceMatrix[3].x*4.);
    leaf=detail.w==4.?1.:0.;
    if(leaf>.5)world.x+=.053*cos(clock*1.41+world.y*1.97+world.z);
    base=instanceColor;bulb=detail.z;point=world.xyz;
    if(detail.w==33.)bulb*=.58+.42*cos(clock*1.83-abs(detail.x)*.93);
    fade=nearSide;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`
   varying vec3 n,point,base;
   varying float bulb,fade,leaf;
   uniform sampler2D patina;
   uniform vec3 mist;
   uniform vec4 pulse;
   uniform float clock;
   void main(){
    vec3 N=normalize(n),V=normalize(cameraPosition-point);
    vec2 uv=point.xz+point.y*vec2(.46,.93);
    vec3 grain=texture2D(patina,uv*.163).rgb;
    float blotch=texture2D(patina,uv*.023).b;
    float edgeLight=dot(N,V);
    if(leaf>.5&&edgeLight<.86*grain.g-.22)discard;
    N=normalize(N+(grain-.5)*(.17+.24*leaf));
    vec3 L=normalize(vec3(-.5,1.,.52));
    float warm=max(0.,dot(N,L));
    float blue=max(0.,dot(N,normalize(vec3(.33,.46,-.75))));
    float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float spec=pow(max(0.,dot(N,normalize(L+V))),28.);
    float bounce=.54+.46*smoothstep(-6.,2.,point.y);
    vec3 rgb=base*(vec3(.2,.25,.38)+warm*vec3(.87,.75,.49)+blue*vec3(.23,.52,.78));
    rgb+=vec3(.53,.71,.96)*(.115*edge+.37*spec*(1.-.91*leaf));
    float weather=.78+.22*grain.r+.17*blotch;
    float lightwell=smoothstep(.0,1.8,point.y+2.63);
    rgb*=bounce*weather*(.66+.22*lightwell);
    // Two temperature bands, reflected floodlights and a cooler outer hull.
    float goldStrip=pow(.5+.5*cos(point.y*3.47+point.z*.55+point.x*.129),11.);
    rgb+=goldStrip*vec3(.058,.024,.004)*(.5+warm);
    rgb+=vec3(.027,.073,.091)*pow(blue,4.);
    rgb*=1.-.33*clamp((length(point.xz)-9.)*.23,0.,1.);
    if(leaf>.5){
     vec3 petals=texture2D(patina,uv*.034).rgb;
     float buds=smoothstep(.34,.83,petals.r*.68+.41*petals.b);
     rgb*=.48+blotch*.66+buds*.28;
     rgb+=buds*smoothstep(.52,.88,grain.r)*vec3(.48,.23,.27);
     rgb+=pow(1.-clamp(dot(N,V),0.,1.),1.8)*vec3(.28,.11,.08);
    }
    if(bulb>.0){
     float flicker=.74*bulb+.085*sin(clock*2.+point.x*.8);
     rgb=base*flicker*(.72+.29*warm+.14*blue)+edge*vec3(.11,.18,.23);
     rgb=mix(rgb,pulse.rgb*bulb*1.37,pulse.a*.33);
    }
    float ao=1.-.34*exp(-abs(point.y+3.7)*1.5);
    rgb*=ao;
    float fog=clamp(smoothstep(14.,42.,length(point.xz))*.94+smoothstep(1.6,13.,-point.y)*.61+fade*.45,0.,.97);
    // Separate the distant props from the faster readable play plane.
    float veil=smoothstep(8.,16.,length(point.xz))*(1.-smoothstep(-1.,7.,point.y));
    vec3 haze=mix(mist,vec3(.11,.18,.27),.25);
    gl_FragColor=vec4(mix(rgb,haze,clamp(fog+veil*.32,0.,.97)),1.);
    #include <colorspace_fragment>
   }`
 });
}
function kit(root,material){
 const batches=new Map(),tmp=new T.Object3D();
 let cx=0,cz=0,rotation=0,scale=1,dy=0,travel=0;
 const piece=(name,col,x,y,z,w,h=w,d=w,yaw=0,roll=0,pitch=0,glow=0,motion=travel)=>{
  tmp.position.set(cx+scale*(cos(rotation)*x+sin(rotation)*z),dy+scale*y,cz+scale*(cos(rotation)*z-sin(rotation)*x));
  tmp.scale.set(w*scale,h*scale,d*scale);
  tmp.rotation.set(pitch,yaw+rotation,roll,'YXZ');
  tmp.updateMatrix();
  if(!batches.has(name))batches.set(name,[]);
  batches.get(name).push({cx,cz,mat:tmp.matrix.clone(),color:new T.Color(col),glow,motion});
 };
 function anchor(x,y,z,angle=0,k=1,motion=0){cx=x;cz=z;rotation=angle;scale=k;dy=y;travel=motion;}
 function bar(c,a,b,r,lit=0){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  piece('rod',c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,Math.hypot(dx,dy,dz),r,
   Math.atan2(dx,dz),0,Math.atan2(Math.hypot(dx,dz),dy),lit);
 }
 function loop(color,x,y,z,r,lit=0,fat=false){
  piece(fat?'hoop':'ring',color,x,y,z,r,r,r,0,0,pi/2,lit);
 }
 function lamp(c,x,y,z,r){piece('globe',c,x,y,z,r,r,r,0,0,0,2.1);}
 return {piece,anchor,bar,loop,lamp,build:()=>finish(root,batches,material)};
}
function mount(parent,mat){
 const root=group(parent),k=kit(root,mat),p=k.piece;
 p('tube',iron,0,-.55,0,.948,.76,.948);
 for(const [r,y,c,h,e] of [[.984,-.25,gold,.045,0],[.972,-.365,cyan,.054,1.3],[.953,-.83,bronze,.09,0],[.888,-1.04,iron,.3,0],[.877,-1.16,amber,.08,1.45]]){
  p('tube',c,0,y,0,r,h,r,0,0,0,e);
 }
 for(let i=0;i<64;i++){
  const a=i/64*tau,x=sin(a),z=cos(a);
  p('box',i%4?iron:gold,x*.947,-.64,z*.947,.052,.44,.037,a);
  if(i%2===0)p('box',cyan,x*.965,-.59,z*.965,.027,.059,.011,a,0,0,1.5);
 }
 k.build();return root;
}
function island(k,rng,stone,moss,r=1.95){
 const p=k.piece;
 for(let j=0;j<13;j++){
  const a=j*2.4,d=r*Math.sqrt(j/14),s=r*(.33+.36*rng()),h=1+rng()*3;
  const x=d*sin(a),z=d*cos(a);
  p('stone',stone,x,-h,z,s,h+.16,s,j,rng()*.18);
  p('rock',moss,x,.02,z,s*.92,.28+rng()*.25,s*.88,j);
  if(j%2)p('rock',stone,x,-h*1.88,z,s*.49,h*.88,s*.56,a);
 }
}
function pagoda(k,rng,floors){
 const {piece:p,lamp,bar}=k;
 for(let i=0;i<floors;i++){
  const r=1.21-i*.184,y=.24+i*1.29;
  p('box',0x631c22,0,y+.54,0,r*1.64,.955,r*1.64);
  for(let j=0;j<4;j++){
   const a=j*pi/2,x=sin(a),z=cos(a);
   p('box',0xffca64,x*.838*r,y+.55,z*.838*r,1.26*r,.57,.061,a,0,0,1.34);
   for(const v of [-.65,-.29,0,.29,.65])p('box',0x632222,r*(x*.88+z*v),y+.56,r*(z*.88-x*v),.072,.96,.08,a);
   for(let b=0;b<11;b++){
    const v=(b-5)*.24;
    bar(0x205261,[r*(x*1.31+z*v),y+.994,r*(z*1.31-x*v)],[r*(x*.23+z*v*.184),y+1.6,r*(z*.23-x*v*.184)],.039);
   }
   p('box',gold,x*.853*r,y+.136,z*.853*r,r*1.75,.084,.144,a);
  }
  p('hip',0x08616d,0,y+1.25,0,r*1.91,.73,r*1.91,.785);
  p('hip',gold,0,y+.91,0,r*1.985,.075,r*1.985,.785);
  for(const x of [-1,1])for(const z of [-1,1]){
   bar(iron,[x*r*.72,y+.96,z*r*.72],[x*r*1.55,y+1.17,z*r*1.55],.075);
   lamp(amber,x*1.25*r,y+.758,z*1.25*r,.117);
  }
 }
 const y=floors*1.29+.48;
 p('cone',bronze,0,y+.48,0,.182,1.57,.182);
 lamp(amber,0,y+.96,0,.088);
}
function sakura(k,rng,x,y,z,size){
 const {piece:p,bar}=k;
 bar(0x5c3040,[x,y,z],[x+.25,y+1.44*size,z],.17*size);
 for(let i=0;i<8;i++){
  const a=i*2.4,r=(.52+rng()*.88)*size;
  const end=[x+sin(a)*r,y+(1.93+rng()*.77)*size,z+cos(a)*r];
  bar(0x512330,[x+.22,y+1.12*size,z],end,.085*size);
  for(let j=0;j<11;j++){
   const k=j*2.39,m=j%4;
   const s=(.23+rng()*.39)*size;
   p('blossom',[0xa41f41,0xe64270,0xd22951,0xff8193][m],end[0]+sin(k)*.49*size,end[1]+m*.121*size,end[2]+cos(k)*.46*size,s,s*.71,s*.95,a,k,0,0,4);
  }
 }
}
function shrine(k,rng,small){
 island(k,rng,0x243656,0x256462,2.38);
 pagoda(k,rng,small?1:3);
 sakura(k,rng,-1.47,.15,.25,small?.73:1);
 sakura(k,rng,1.58,.08,-.32,.68);
 for(let i=0;i<9;i++){
  const j=(i/8-.5)*1.47;
  k.piece('box',i%3?0x24bfb8:0xa0fff0,j,-4.1,1.844,.195,8.35,.265,0,0,-.044,.94);
  for(let n=0;n<3;n++)k.piece('box',ivory,j,-.32-2.27*n-rng(),1.986,.046,.64+rng(),.052,0,0,-.056,1.4,3);
  k.piece('rock',cyan,j*1.41,-6.8,2.23+rng(),.64,.52,.62,j,0,0,.81,1);
 }
}
function terminal(k,rng){
 const {piece:p,lamp,bar,loop}=k;
 p('tube',iron,0,-4,0,2.18,7.8,2.18);
 loop(amber,0,-.2,0,2.12,1.8);
 loop(0x41819f,0,-1.2,0,2.17);
 loop(0x6dc0ff,0,-2.36,0,2.17,1.12);
 for(const x of [-1,1]){
  const cx=x*1.51;
  for(let i=0;i<3;i++){
   const y=i*1.83;
   p('box',iron,cx,y+.8,-.4,.15,2.14,.18);
   p('box',red,cx+x*.52,y+.8,-.4,.12,2.15,.15);
   for(const v of [0,1])bar(0xd38547,[cx+v*x*.52,y,-.4],[cx+(1-v)*x*.52,y+1.83,-.4],.052);
   p('box',0x504348,cx+.22*x,y+.16,-.4,1.02,.16,.68);
   lamp(0xff754f,cx,y+.27,-.11,.092);
  }
  bar(iron,[cx,3.8,-.4],[x*.65,3.8,0],.115);
 }
 p('tube',0x32435f,0,.28,0,1.005,.34,1.005);
 p('cup',0x252638,0,.86,0,.75,.91,.75);
 p('tube',0xf3ddc2,0,2.92,0,.862,3.48,.862);
 p('cup',0xf3e3db,0,4.87,0,.865,.545,.865);
 p('cone',0xf32a34,0,6.12,0,.707,2.04,.707);
 // Enamel identification bands, a beacon and lit fuel manifolds.
 p('rod',iron,0,7.23,0,.031,.41,.031);lamp(red,0,7.46,0,.071);
 for(let i=0;i<16;i++){
  const a=i/16*tau;
  p('box',i%2?0xa72a35:0xefcf9b,sin(a)*.861,2.17,cos(a)*.861,.332,.411,.052,a);
  if(i%2)continue;
  p('tube',bronze,sin(a)*.54,.675,cos(a)*.54,.132,.57,.132);
  p('tube',0xff8846,sin(a)*.54,.54,cos(a)*.54,.15,.167,.15,0,0,0,1.52);
 }
 loop(amber,0,.512,0,.754,1.37);
 loop(iron,0,1.906,0,.863);
 loop(0xffbb60,0,4.885,0,.787,.87);
 for(const [h,c] of [[1.32,red],[1.6,red],[2.49,bronze],[4.49,red],[4.69,red]])loop(c,0,h,0,.867);
 for(let j=0;j<4;j++){
  const a=j*pi/2,x=sin(a),z=cos(a);
  p('box',red,x*.917,1.4,z*.917,.136,1.94,.691,a,0,-.29);
  p('globe',0x182439,x*.84,3.56,z*.84,.51,.51,.146,a);
  p('hoop',gold,x*.928,3.56,z*.928,.431,.431,.38,a);
  p('globe',0x047796,x*.94,3.56,z*.94,.363,.363,.136,a,0,0,1.03);
  lamp(cyan,x*1.068+z*.092,3.672,z*1.068-x*.092,.075);
 }
 for(let i=0;i<18;i++){
  const a=i/18*tau;
  for(const h of [1.761,4.259])p('globe',0x594542,.86*sin(a),h,.86*cos(a),.024);
 }
 for(let i=0;i<14;i++){
  const a=i/14*tau;
  p('box',i%2?iron:gold,1.78*sin(a),.02,1.78*cos(a),.36,.055,.34,a);
  if(i%2)lamp(amber,1.95*sin(a),.155,1.95*cos(a),.074);
 }
}
function city(k,rng,u){
 const {piece:p,lamp,loop}=k;
 for(let j=0;j<4;j++){
  const x=(j-1.6)*2.21,z=rng()*2,h=3+rng()*8;
  const r=.66+rng()*.52;
  for(const s of [-1,1])p('box',0x17335c,x+s*r*.82,h*.5-6,z+r*.83,.067,h,.092);
  p('box',j%2?0x283865:0x424367,x,h*.5-6,z,r*1.67,h,r*1.64);
  p('box',iron,x,h-5.8,z,r*1.36,.51,r*1.31);
  p('box',j%2?0x70edff:0xff8664,x,h-5.714,z,r*1.484,.045,r*1.47,0,0,0,1.26);
  for(let n=0;n<3;n++)p('box',0x222334,x+.34*r*(n-1),h-5.45,z+.3*r,.17,.242,.39);
  p('rod',brassColor,x,h-5,z,.035,1.87,.035);
  lamp(red,x,h-4,z,.096);
  for(let i=0;i<h;i++){
   const y=h-i-6.46;
   p('box',i%2?0x171d3a:0x213652,x,y,z,r*1.72,.45,r*1.68);
   for(const side of [-1,1]){
    p('box',rng()>.52?amber:0x4ab7fb,x+side*r*.877,y,z,r*.066,.101,r*.99,0,0,0,.84);
    p('box',iron,x+side*r*.44,y,z+r*.93,.042,.25,.081);
   }
   for(const side of [-1,1])if(rng()>.3)p('box',rng()>.52?amber:cyan,x+side*r*.35,y,z+r*.86,r*.535,.183,.068,0,0,0,1.35);
  }
 }
 if(u%2)return;
 p('box',iron,0,.8,2,4.37,2.77,.18);
 const c=u%4?0x4effa3:0xff4358;
 for(let i=0;i<14;i++)p('box',c,(i-6.5)*.274,.75+(i-6.5)*.101*(u%4?1:-1)+.27*sin(i*1.45),2.13,.185,.22+.38*rng(),.137,0,0,0,1.54);
}
const brassColor=0xcc8232;
function fan(k,rng,x,y,z,color,scale){
 const {bar,piece:p}=k;
 for(let i=-2;i<=2;i++){
  const a=i*.485,d=scale*(.48+rng()*.32);
  const mid=[x+sin(a)*d,y+cos(a)*d,z+rng()*.36];
  bar(color,[x,y,z],mid,.104*scale);
  for(const s of [-1,1]){
   const b=[mid[0]+s*d*.41,mid[1]+d*(.45+rng()*.29),mid[2]+s*.081];
   bar(color,mid,b,.073*scale);
   bar(color,b,[b[0]+.14*d*sin(a),b[1]+.31*d,b[2]],.071*scale);
   p('rock',color,b[0],b[1],b[2],.109*scale);
  }
 }
}
function grotto(k,rng,index){
 const {piece:p,lamp,loop,bar}=k;
 island(k,rng,0x182b4f,0x1d626b,2.48);
 for(let i=0;i<4;i++){
  const a=i*pi/2-.71,x=sin(a)*1.6,z=cos(a)*1.6;
  const h=1.5+rng()*1.66;
  if(index%2){
   p('tube',0x1b8dad,x,h*.5,z,.31,h,.31);
   for(let j=0;j<4;j++)loop(j===2?cyan:gold,x,h*(.12+j*.29),z,.34,j===2?1.4:0,true);
   p('cup',gold,x,h,z,.48,.42,.48);
   lamp(ivory,x,h+.33,z,.303);
  }
  fan(k,rng,x+.51,0,z,[0xff536c,0xfa6da9,0x4768dd,0xff884e][i],.91+rng());
 }
 for(let i=0;i<30;i++){
  const a=i*2.39,r=1.45*rng();
  p('rod',i%2?gold:0xffde74,sin(a)*r,.22+rng()*.43,cos(a)*r,.33,.13,.33,a,rng()*.49);
 }
 if(!(index%2)){
  for(let i=-5;i<=5;i++){
   const a=i*.257;
   p('globe',i%2?0xe292a0:0xffcbc8,sin(a)*1.03,.82+cos(a),-.81,.334,1.19,.265,0,-a,0);
  }
  p('globe',ivory,0,1.17,.03,.69);
  lamp(cyan,.25,1.46,.57,.116);
 }
}
// A curved sky carries distant clouds and painted skyline only. All nearer
// scenery is geometry and can be seen from any angle on the arena tour.
const artPaths={vault:'/pet/venue-vault.webp',rugfall:'/pet/venue-rugfall.webp',whale:'/pet/venue-whale.webp',gate:'/pet/gate.webp',reef:'/pet/tidefall.png',tank:'/pet/venue-tank.webp',launch:'/pet/venue-launch.webp'};
const backdrops=new Map();
export const backdropPath=name=>artPaths[name]||artPaths.reef;
export function backdrop(name){
 const path=backdropPath(name);
 if(!backdrops.has(path)){
  const entry={};
  entry.loading=new Promise(resolve=>{
   entry.tex=new T.TextureLoader().load(path,()=>resolve(true),undefined,()=>resolve(false));
   entry.tex.colorSpace=T.SRGBColorSpace;
  });
  backdrops.set(path,entry);
 }
 return backdrops.get(path);
}
function sky(parent,name){
 const tex=backdrop(name).tex;
 const tint={vault:0xffd984,whale:0x67eeff,rugfall:0xff82cb,launch:0xffae72,reef:0x8af6d9,tank:0x56bfff,gate:0xffe6ad};
 const mat=new T.ShaderMaterial({
  uniforms:{art:{value:tex},mistNoise:{value:patina},shafts:{value:new T.Color(tint[name])},drift:{value:0},atmosphere:{value:name==='gate'?0:1},pitch:{value:name==='gate'?.16:.68},tone:{value:new T.Color(name==='tank'?0x0d3351:name==='launch'?0x432949:0x203554)}},
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 pos;
   void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 pos;
   uniform sampler2D art,mistNoise;
   uniform float pitch,drift,atmosphere;
   uniform vec3 tone,shafts;
   void main(){
    vec3 n=normalize(pos);
    float a=atan(n.x,-n.z);
    float el=asin(clamp(n.y,-1.,1.));
    float vx=abs(fract(.25+a/3.141593)*2.-1.);
    float vy=.5+.496*tanh((el+pitch)*2.72);
    vec2 uv=vec2(1.-vx,clamp(vy,.002,.998));
    // Slight distance defocus behind the combat plane. Broad light shafts
    // are evaluated on the dome, so camera motion reveals their parallax.
    vec3 p=texture2D(art,uv,atmosphere*.85).rgb;
    float fog=smoothstep(.35,.67,abs(vy-.5));
    float ray=uv.x+.14*vy+.009*sin(drift*.4+vy);
    float bands=.51+.25*sin(ray*45.+drift*.21)+.24*cos(146.*ray-drift*.28);
    float well=smoothstep(.08,.98,vy)*smoothstep(.05,.87,bands);
    vec3 lit=mix(p*.85,tone,.135+.72*fog);
    float center=1.-smoothstep(.16,.59,abs(vy-.48));
    vec3 haze=vec3(.014,.028,.054)+.041*shafts;
    // The light strip and drifting mist move more slowly than the
    // middle-distance hardware. Cut the contrast near the contact line.
    vec2 vp=uv*vec2(1.38,.338);
    float veil=texture2D(mistNoise,vp*.068+vec2(.0009*drift,.0)).g;
    float trough=1.-smoothstep(.0,.51,abs(vy-.32));
    float pool=.46+.52*veil;
    float beam=texture2D(mistNoise,vec2(ray*.41+drift*.0012,.53)).r;
    vec3 aerial=mix(haze*.58,vec3(.008,.015,.037),trough*.77);
    vec3 canvas=mix(lit,aerial,.27+.17*center+.27*trough);
    canvas*=.72+.26*pool;
    canvas+=shafts*(well*.051+beam*beam*.051)*smoothstep(.14,.94,vy);
    lit=mix(lit,canvas,atmosphere);
    gl_FragColor=vec4(lit,1.);
    #include <colorspace_fragment>
   }`
 });
 const globe=new T.Mesh(new T.SphereGeometry(98,48,32),mat);
 globe.renderOrder=-99;parent.add(globe);
 return globe;
}
function ocean(parent,name){
 const sea=name==='tank',pad=name==='launch';
 const mat=new T.ShaderMaterial({
  uniforms:{clock:{value:0},ink:{value:new T.Color(sea?0x002144:pad?0x180e2f:0x082a3a)},
   light:{value:new T.Color(sea?0x1fa8c9:pad?0xc64a32:0x0bb3a4)}},
  transparent:true,depthWrite:false,
  vertexShader:`varying vec3 p;
   void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec3 p;
   uniform float clock;uniform vec3 ink,light;
   float hash(vec2 p){return fract(sin(dot(mod(p,100.),vec2(11.98,39.992)))*13422.374);}
   float noise(vec2 p){
    vec2 k=floor(p),u=fract(p);u*=u*(3.-2.*u);
    return mix(mix(hash(k),hash(k+vec2(1.,0.)),u.x),mix(hash(k+vec2(0.,1.)),hash(k+vec2(1.)),u.x),u.y);
   }
   void main(){
    vec2 a=p.xz*vec2(.34,.8);
    float f=noise(a+clock*.091)*.6+noise(a*2.7-clock*.11)*.27+noise(a*6.)*.13;
    float d=length(p.xz);
    float intensity=pow(f,4.)+pow(.5+.5*cos(d*1.6-clock*1.7+f*3.),9.)*.095;
    float toward=smoothstep(4.,14.,dot(p.xz,normalize(cameraPosition.xz)));
    float fade=mix((1.-smoothstep(8.,25.,d))*.82,.97,toward);
    intensity*=1.-.83*toward;
    gl_FragColor=vec4(ink+light*intensity,fade);
    #include <colorspace_fragment>
   }`
 });
 const m=new T.Mesh(new T.PlaneGeometry(160,160),mat);m.position.y=-5.85;m.rotation.x=-pi*.5;
 m.renderOrder=-4;parent.add(m);return mat.uniforms.clock;
}
function whale(parent,mat){
 const root=group(parent),k=kit(root,mat),p=k.piece;
 // Broad nose, arched back, tapering tail stock, paired fins and flukes.
 const line=[[-3.4,.08],[-3.32,.56],[-3,.864],[-2.23,1.16],[-1.2,1.28],[0,1.19],[1,.94],[2,.54],[3,.25],[3.62,.16]];
 const geo=new T.LatheGeometry(line.map(([x,r])=>new T.Vector2(r,x)),24);
 const body=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x18588b,roughness:.43,metalness:.18}));
 body.material.onBeforeCompile=shader=>{
  shader.uniforms.swimTime=mat.uniforms.clock;
  shader.vertexShader='uniform float swimTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed.x-=.44*sin(swimTime*2.8+position.y*.62)*smoothstep(1.2,3.8,position.y);');
 };
 body.rotation.z=-pi/2;root.add(body);
 p('globe',0x84b6d2,-1.27,-.472,0,1.94,.76,1.04);
 for(const side of [-1,1]){
  const z=side*1.047;
  p('globe',0x236e99,.32,-.365,z*1.41,1.35,.157,.56,-side*.756,-.25);
  p('globe',0x225679,3.54,.06,side*.77,.68,.153,1.15,side*.62,0,0,0,7);
  for(let n=0;n<6;n++){
   const h=n/6;
   p('globe',h>.6?0x71e0ee:0x8dbfd8,-1.34+.42*n,.59-.138*n,side*(1.145-.69*h*h),.107-.047*h,.071,.047,0,0,0,.49);
  }
  p('globe',0xaccbd7,3.54,.083,side*1.41,.138,.07,.499,side*.62,0,0,.27,7);
  p('globe',0x071932,-2.14,.176,z,.53,.398,.157);
  p('ring',gold,-2.14,.176,z*1.067,.55,.42,.49);
  k.lamp(0xb1faff,-2.29,.29,z*1.14,.096);
  k.bar(gold,[-2.54,.36,z*.94],[-3.05,.44,0],.061);
 }
 p('cone',0x175581,1.6,.68,0,.346,.98,.15,0,-.55);
 for(let i=0;i<20;i++){
  const a=i/20*tau;
  p('hoop',gold,-.97,.018+sin(a)*1.33,cos(a)*1.33,.16,.29,.145,0,0,-a);
 }
 k.build();return root;
}
function swimmers(parent,mat){
 const root=group(parent),k=kit(root,mat);
 for(let i=0;i<18;i++){
  const x=sin(i*3.23)*2.53,z=cos(i*4.12),y=sin(i*27.4)*.69;
  k.piece('rock',i%3?0xff984c:cyan,x,y,z,.281,.123,.082,0,0,0,.94,3);
  k.piece('rock',amber,x+.248,y,z,.084,.173,.044,0,0,0,1.14,8);
  k.piece('rock',0x15344a,x-.138,y+.036,z+.061,.042,.044,.026,0,0,0,.48,10);
 }
 k.build();return root;
}
function flare(parent,mat){
 const root=group(parent),k=kit(root,mat);
 k.piece('tube',ivory,0,0,0,.108,1.06,.108);
 k.piece('cone',red,0,.73,0,.14,.42,.14);
 k.piece('cone',amber,0,-1.79,0,.13,2.52,.13,0,pi,0,2.75);
 k.lamp(ivory,0,-.55,0,.14);k.build();return root;
}
// Close props live in the scene. The illustrated horizon stays beyond the
// gameplay layer, including on the reverse side of a spectator orbit.
// One moving landmark beyond each battleground. These props never enter
// collision space or the foreground, even when orbiting in the stage tour.
function courier(parent,mat,name){
 if(name==='whale')return swimmers(parent,mat);
 const view=group(parent),k=kit(view,mat),p=k.piece;
 if(name==='vault'){
  // Gold-winged piggy bank with a coin in its slot.
  p('globe',0xff9868,0,0,0,1.02,.746,.65);
  p('globe',0xffae79,-.67,.17,0,.6,.54,.56);
  p('tube',0xff7c73,-1.25,.04,0,.294,.206,.28,0,pi/2);
  for(const s of [-1,1]){
   p('globe',0x351b34,-1.36,.06,s*.104,.027,.063,.05);
   p('cone',0xff835d,-.58,.65,s*.29,.194,.5,.12,0,-.353);
   p('globe',0x1d192b,-.995,.262,s*.451,.079,.098,.049);
   p('globe',ivory,-1.018,.307,s*.486,.033,.031,.023,0,0,0,1.12);
   p('globe',0xf97465,-.84,.086,s*.549,.141,.064,.035);
   p('ring',gold,-.523,.671,s*.403,.123,.123,.097);
   p('rod',bronze,-.46,-.57,s*.31,.11,.31,.11);
   p('rod',bronze,.4,-.54,s*.28,.135,.32,.135);
   for(let j=0;j<5;j++){
    const dx=.15+j*.183,y=.658-j*.119;
    p('globe',0xb2652a,dx,y,s*.81,.187,.938-j*.078,.116,0,-.51,s*.46,.21,5);
    p('globe',j%2?0xffdb8b:ivory,dx,y+.035,s*.858,.164,.891-j*.079,.13,0,-.51,s*.46,.86,5);
    p('globe',amber,dx,y-.145,s*.777,.134,.463-j*.052,.15,0,-.51,s*.46,.56,5);
   }
  }
  p('ring',0xf87b68,1.08,.1,0,.192,.192,.2);
  p('box',0x5d2913,.005,.75,0,.58,.046,.09);
  p('tube',amber,.005,.948,0,.249,.072,.249,0,0,pi/2,.83,9);
  p('ring',gold,.005,.948,.042,.191,.191,.12,0,0,0,.26,9);
  p('rock',bronze,.005,.948,.061,.092,.146,.039,0,0,0,0,9);
  p('hoop',gold,-.42,.01,0,.737,.672,.781,pi/2);
  p('rock',0x45ffb3,-.48,-.29,.612,.123,.163,.069,0,0,0,.91);
 }else{
  // The market maker escapes on a carpet with the proceeds.
  for(let i=-6;i<=6;i++){
   const h=i*i*.009+.08*Math.sin(i*.65),tilt=i*.079;
   p('box',Math.abs(i)===5?amber:0xc52e76,i*.29,h,0,.31,.092,1.79,0,tilt,0,.3,6);
   for(const s of [-1,1])p('box',i%3?amber:0xff68da,i*.29,h+.03,s*.82,.29,.12,.128,0,tilt,0,.55,6);
  }
  for(const s of [-1,1])for(let i=-4;i<=4;i++)p('rod',amber,1.926*s,.253,i*.19,.027,.44,.027,0,s*.532,0,.62,6);
  // A masked escape artist pilots the rug and guards the stolen bags.
  p('globe',0x461c59,-.98,.482,0,.438,.429,.452);
  p('globe',0x8a6c58,-1.066,.95,0,.475,.418,.474);
  for(const s of [-1,1]){
   const z=s*.326;
   p('cone',0x664a4b,-.935,1.269,z,.168,.371,.159);
   p('globe',0xfde5ac,-1.191,.917,z,.278,.215,.178);
   p('globe',0x221829,-1.214,.965,z*1.187,.224,.128,.16,0,-.19);
   p('globe',0xffcc66,-1.279,.981,z*1.646,.052,.054,.03,0,0,0,1.17);
   p('globe',0x5c4252,-1.17,.423,z,.326,.124,.121,0,-.43);
   p('globe',0x8e6877,-1.398,.294,z,.132,.115,.111);
   p('box',0xff559e,-.63,.678,z,.64,.164,.141,0,.22,0,.6,6);
  }
  p('globe',0x241527,-1.51,.893,0,.112,.087,.113);
  for(const [x,z,r] of [[-.06,0,.44],[.63,.27,.39],[1.18,-.244,.284]]){
   p('globe',0xbd632c,x,r,z,r,r*1.16,r);
   k.loop(gold,x,2*r,z,r*.35,1.1,true);
   p('cone',amber,x,2.25*r,z,r*.47,r*.55,r*.42,0,pi);
   p('rock',amber,x,r,z+r,r*.4,r*.54,r*.1,0,0,0,1.2);
  }
 }
 k.build();return view;
}
// Stage wings sit one depth layer behind the jump platforms. Keep the
// middle open for players and pickups and sink the foreground on the tour.
function wings(k,name){
 const {piece:p,bar,lamp}=k;
 for(const s of [-1,1]){
  const x=s*13.4;
  k.anchor(x,0,-8.4);
  if(name==='vault'){
   // Slowly counter-rotating escapements sit in stationary brass frames.
   for(const [r,m] of [[3.52,iron],[3.3,bronze],[3.07,gold],[2.46,bronze],[1.24,gold],[.9,iron],[.69,amber]]){
    p('hoop',m,0,3.8,0,r,r,.93,0,0,0,m===amber?.88:0);
   }
   for(let j=0;j<28;j++){
    const a=tau*j/28;
    p('box',gold,Math.sin(a)*2.71,3.8+Math.cos(a)*2.71,0,.31,.48,.28,0,-a,0,0,12);
    p('rock',amber,Math.sin(a)*3.31,3.8+Math.cos(a)*3.31,.13,.106,.106,.116,0,0,0,.64);
    if(j%4===0){
     p('box',bronze,Math.sin(a)*1.76,3.8+Math.cos(a)*1.76,0,.28,1.52,.38,0,-a,0,0,12);
     p('box',amber,Math.sin(a)*1.92,3.8+Math.cos(a)*1.92,.201,.072,.77,.09,0,-a,0,.56,12);
    }
   }
   p('tube',iron,0,3.8,-.4,3.49,.422,3.49,0,0,pi/2);
   p('box',gold,0,3.8,.22,.79,.79,.25,0,.785);
   p('box',0x85eaa0,0,3.8,.37,.524,.524,.136,0,.785,0,.87);
   for(const v of [-1,1]){
    p('box',iron,v*1.98,-.92,-.24,.74,5.69,.55);
    p('box',gold,v*1.98,-.92,.079,.12,5.69,.11);
   }
  }else if(name==='rugfall'||name==='reef'){
   // Silk awnings, lacquered poles and warm lanterns on long weighted
   // cords. The lowest lanterns are safely behind the outer platforms.
   const rug=name==='rugfall',h=rug?5.39:4.7;
   const fabric=rug?0xa03262:0x155655;
   p('rod',iron,0,.37,0,.28,13,.28);
   for(const z of [-1.53,1.53]){
    bar(gold,[0,h-2,z*.22],[2.01*s,h,z],.086);
    bar(bronze,[-s*.48,h,z],[2.05*s,h,z],.097);
   }
   p('hip',fabric,0,h+.64,0,3.43,1.44,2.25,pi/4);
   p('hip',bronze,0,h-.045,0,3.53,.125,2.34,pi/4);
   p('hip',gold,0,h+1.356,0,.59,.131,.48,pi/4);
   for(let j=-3;j<=3;j++){
    const dx=j*.81;
    bar(j%3===0?gold:bronze,[dx,h,1.58],[dx*.19,h+1.36,.33],.042);
   }
   for(let j=-2;j<3;j++){
    const x=j*1.04,y=h-.78-Math.abs(j)*.41,c=j%2?(rug?0xff72b7:0xff6177):0xffaf52;
    bar(gold,[x,h,1.55],[x,y,1.55],.024);
    p('globe',c,x,y,1.55,.305,.467,.305,0,0,0,1.17);
    for(const v of [-1,1]){
     p('tube',gold,x,y+v*.39,1.55,.21,.091,.21);
     p('ring',bronze,x,y+v*.167,1.55,.302,.302,.3,0,0,pi/2);
    }
    p('cone',fabric,x,y-.73,1.55,.14,.53,.14);
    lamp(amber,x,y-1.08,1.55,.067);
   }
   p('cone',bronze,0,h+1.79,0,.172,1.14,.172);
   lamp(amber,0,h+2.51,0,.091);
  }else if(name==='launch'){
   // Triangular trusses with a bank of cool apronside floodlights.
   for(const v of [-1,1]){
    p('rod',iron,v*.82,.32,0,.142,11.4,.15);
    p('rod',gold,v*.82,.32,.153,.045,10.81,.06);
    for(let i=0;i<6;i++)bar(0x4c5775,[v*.82,i*1.4-2.5,0],[-v*.82,i*1.4-1.1,0],.067);
   }
   p('box',iron,0,5.56,0,3.19,1.22,.39,0,s*.14);
   for(let i=-2;i<3;i++)for(const v of [-1,1]){
    p('box',0x9adde8,i*.584,5.56+v*.255+i*s*.081,.25,.426,.28,.21,0,s*.14,0,1.41);
   }
   for(let j=0;j<3;j++)p('box',amber,0,4.32-j*1.4,.22,1.74,.073,.06,0,0,0,1.24);
   lamp(red,0,6.45,0,.13);
  }else{
   // Kelp fans and drifting bell jellies.
   for(let j=-2;j<=2;j++){
    for(let i=0;i<11;i++){
     const a=i/10,tilt=Math.sin(a*7+j)*.31;
     p('rock',j%2?0x179694:0x186c9e,j*.61+tilt,-2.14+i*(.62-.062*Math.abs(j)),j*.34,
      (.19+.067*Math.sin(a*pi))*(1-a*.41),.525,.11,0,tilt,0,0,13);
    }
   }
   for(let j=0;j<3;j++){
    const x=-s*(j*1.51-.18),y=6.28+.87*Math.sin(j*3.86+1)+.67*s,z=-j*1.34;
    p('globe',0x705ff7,x,y,z,.606,.54,.601,0,0,0,.74,14);
    for(let i=0;i<8;i++){
     const a=tau*i/8;
     p('globe',0xaec3ff,x+.497*sin(a),y+.188,z+.497*cos(a),.067,.154,.067,a,0,.78,1.02,14);
    }
    p('globe',0xe8c5fc,x,y-.29,z,.638,.27,.616,0,0,0,.92,14);
    p('ring',cyan,x,y-.36,z,.637,.637,.61,0,0,pi/2,.87,14);
    for(let n=-2;n<=2;n++){
     const span=.385-.048*Math.abs(n);
     for(let q=0;q<4;q++)p('rod',n%2?0xff92f2:cyan,x+n*.182,y-.42-(q+.5)*span,z,
      .028-q*.004,span+.025,.026-q*.004,0,0,0,.82,14);
    }
   }
  }
 }
}
// Moving scenery is built into the existing instance batches. The shuttle
// travels nose-left, the koi swims along a bending spine and the deep-water
// ray banks with independently flexing wing tips. All remain beyond the play
// volume, including through the low-angle knockout camera.
function landmark(k,name,raised){
 const pad=name==='launch',sea=name==='whale'||name==='tank';
 const travel=pad?15:sea?16:17;
 k.anchor(0,raised?5.12:(sea?-2.4:-1.35),raised?-12:(sea?-14.2:-10.44),0,raised?1:.82);
 const p=(shape,c,x,y,z,w,h,d,yaw=0,roll=0,pitch=0,lit=0)=>
  k.piece(shape,c,x,y,z,w,h,d,yaw,roll,pitch,lit,travel);
 const glow=(x,y,z,c,r)=>p('globe',c,x,y,z,r,r,r,0,0,0,1.58);
 if(pad){
  // Express freight. Heatshields, two pod engines and a sloping canopy.
  p('globe',0xf3b665,-.53,0,0,1.89,.516,.74);
  p('globe',0x163462,-.74,.371,0,.95,.349,.593);
  p('globe',0x58bee1,-1.03,.448,0,.643,.27,.54,0,.19,0,.81);
  p('box',red,.686,.034,0,1.76,.81,1.2);
  p('box',gold,.69,.43,0,1.62,.09,1.19);
  p('box',iron,.182,-.455,0,2.38,.21,.952);
  for(const s of [-1,1]){
   p('box',iron,.78,.062,.76*s,1.99,.23,.872,-s*.55,0,.096);
   p('box',gold,1.25,.476,.64*s,.56,1.084,.097,0,-.52);
   p('box',red,1.21,.476,.64*s,.36,1.18,.096,0,-.52);
   p('tube',bronze,.823,.024,1.04*s,.278,1.54,.278,0,pi/2);
   p('tube',iron,1.54,.024,1.04*s,.316,.428,.316,0,pi/2);
   p('globe',0x36b8ff,2.673,.025,1.04*s,1.08,.089,.092,0,0,0,.74);
   p('globe',0xa5f4ff,2.048,.024,1.04*s,.48,.175,.176,0,0,0,1.73);
   p('box',0x16203c,-.33,0,.685*s,2.97,.146,.1);
   for(let j=0;j<5;j++)glow(j*.294-1.42,.012,.751*s,ivory,.046);
  }
  glow(-2.28,.012,.18,0xffffda,.081);
 }else if(sea){
  // A velvet manta, wings built in overlapping cross sections.
  p('globe',0x173965,-.36,0,0,1.83,.347,.875);
  p('globe',0x9edee0,-.51,-.14,0,1.64,.258,.763);
  for(let n=0;n<12;n++)p('globe',n%2?0x4ab7df:0x9ce3ff,1.11+n*.245,.01,0,.238,.081-.004*n,.081-.004*n);
  for(const s of [-1,1]){
   for(let n=0;n<11;n++){
    const u=n/11,z=s*(.38+u*3.93),l=1-u;
    p('globe',n>8?0x318acc:0x14588a,-.25+u*1.72,.05,z,l*1.52+.25,.055+l*.125,.444);
    p('globe',0x57b8d5,-.35+u*1.72,-.028,z,l*1.51+.21,.043+l*.109,.44);
    glow(-.72+u*2.39,.24-.115*u,z,n%3?cyan:0x969fff,.054+l*.032);
   }
   p('globe',0x326789,-2,.059,s*.566,.715,.131,.171,-s*.24,.15);
   p('globe',0x081b41,-1.371,.14,s*.645,.246,.143,.181);
   glow(-1.5,.207,.719*s,cyan,.075);
  }
 }else{
  p('globe',0xe8c698,-.12,0,0,1.86,.697,.589);
  p('globe',0xd64b23,-.869,.376,0,.85,.37,.515);
  p('globe',0xf6bd68,1.44,.015,0,.947,.367,.356);
  for(const s of [-1,1]){
   p('globe',0xed7332,2.71,.443*s,0,1.04,.302,.109,0,s*.533);
   p('globe',ivory,2.91,.612*s,0,.78,.135,.12,0,s*.553);
   p('globe',0xef692b,.716,.156,s*.431,.551,.391,.181);
   p('globe',0xf56c42,-.01,-.222,s*.783,.795,.133,.336,-s*.63,-.31);
   p('globe',0x451c1a,-1.398,.083,s*.417,.174,.179,.112);
   glow(-1.447,.134,.526*s,amber,.05);
   for(let j=0;j<6;j++)p('globe',gold,-1.71-.079*j,-.146-j*.061,s*(.184+.046*j),.104,.044,.043);
   p('ring',gold,-.174+.074*s,.008,0,.752,.714,.69,pi/2,0,0,.52);
  }
  p('globe',ivory,.48,.608,0,.685,.334,.084,0,-.21);
  p('globe',0xef6b2e,.43,.693,0,.636,.239,.088,0,-.178);
 }
}
// A second sight line between the curved sky and the platforms. The bridge,
// buckets and lanterns share the existing world batches. Their travel stays
// outside the stage even when the camera orbits to the back of the district.
function transit(k,name){
 const {piece:p,bar}=k;
 if(name==='reef'){
  // Skyrail. Deep piers support the roadbed and the cars move as a unit.
  k.anchor(0,5.53,-17.4,0,1,34);
  for(let i=-3;i<=3;i++){
   const x=i*6.28;
   p('box',0x153648,x,-6.14,0,.46,11.28,.97);
   p('box',0x735135,x,-6.14,.47,.13,11.28,.097);
   for(const y of [-.6,-2.14,-2.36])p('box',gold,x,y,0,.91,.144,1.15);
   for(const s of [-1,1]){
    bar(0x14435a,[x,-2.14,0],[x+s*2.15,-.47,0],.17);
    bar(0x427473,[x,-1.47,0],[x+s*2.22,-.45,0],.088);
   }
   p('box',0x12223c,x,-.286,0,6.31,.45,1.41);
   p('box',0x867467,x,-.065,0,6.29,.061,1.45);
   p('box',teal,x,-.34,.73,6.29,.115,.045);
   for(let j=-3;j<=3;j++)p('box',j===0?amber:0x93d1c5,x+j*.891,-.234,.731,.34,.061,.032,0,0,0,.64);
  }
  for(let j=-2;j<=2;j++){
   const x=j*3.176;
   const train=(shape,c,u,y,z,w,h,d,lit=0)=>p(shape,c,u+x,y,z,w,h,d,0,0,0,lit,18);
   train('box',0x591e29,0,.479,0,3.04,.928,1.04);
   train('box',0x143344,0,1.022,0,3.131,.23,1.22);
   train('box',0xdaad67,0,.884,.014,3.116,.069,1.23,.56);
   train('box',0xd7854e,0,.214,.015,3.08,.054,1.07,.42);
   for(let m=-2;m<=2;m++){
    const lit=m===0?.37:1.04;
    train('box',0x13182d,m*.539,.586,.526,.49,.5,.072);
    train('box',m===0?0xc6f5f2:0xffac55,m*.539,.588,.559,.376,.332,.048,lit);
   }
   for(const s of [-1,1])train('box',iron,s*1.15,.068,0,.5,.222,1.17);
   if(j===2){
    train('globe',0xa33b2a,1.42,.413,0,.645,.379,.556);
    train('globe',ivory,1.913,.463,.27,.112,.12,.12,2.1);
   }
  }
 }else if(name==='vault'){
  // Gold elevators on opposite sides of the emerald vault.
  for(const s of [-1,1]){
   k.anchor(s*9.38,1.83,-15.86);
   for(const v of [-1,1]){
    p('box',0x242434,v*.958,.57,0,.274,24,.441);
    p('box',gold,v*.958,.57,.219,.119,24,.12);
    for(let i=-6;i<=6;i++){
     p('box',bronze,v*1.15,i*1.711,.06,.36,.21,.33);
     p('box',0xffaf68,v*.955,i*1.711,.35,.08,.56,.11,0,0,0,.72);
    }
   }
   p('box',0x1d1525,0,.54,-.54,1.94,24,.215);
   for(let j=0;j<12;j++){
    // The local pivot is encoded by each shelf's index.
    const add=(shape,c,x,y,z,w,h,d,lit=0)=>p(shape,c,x,y,z,w,h,d,0,0,0,lit,20+j);
    add('box',iron,0,-.271,.191,1.977,.38,1.38);
    add('box',0xdba254,0,-.168,.91,1.842,.077,.08,.87);
    for(let row=0;row<3;row++){
     for(let i=0;i<3-row;i++){
      const x=(i-1+row*.5)*.49;
      add('box',0xb46721,x,.061+row*.242,.24,.455,.238,.97);
      add('box',0xffbd53,x,.141+row*.242,.734,.396,.059,.044,.53);
     }
    }
   }
  }
 }else if(name==='rugfall'){
  // A canopy anchored between the two towers. Longer swags carry strings
  // of glowing paper globes above the opening in the central silk market.
  for(const s of [-1,1]){
   k.anchor(s*12.69,5.25,-10.98);
   let last=[0,0,0];
   for(let j=1;j<=14;j++){
    const f=j/14,x=-s*f*12.69,y=f*4.68-sin(f*pi)*1.44,z=-f*6.5;
    const here=[x,y,z];bar(0x431635,last,here,.035);last=here;
    const h=.29+.21*cos(f*21);
    bar(bronze,here,[x,y-h,z],.024);
    const tint=j%3===0?0xff8a91:0xffc257;
    p('globe',tint,x,y-h-.31,z,.238,.381,.237,0,0,0,.93);
    for(const dy of [-.62,0])p('tube',bronze,x,y-h+dy,z,.156,.093,.149);
    p('cone',0xa73271,x,y-h-.959,z,.098,.474,.086);
   }
   for(let i=0;i<18;i++){
    const x=-s*(i*.755+1.4),z=-6.66-4.1*cos(i*12.91),y=3.97*sin(i*7.82+2.01*s);
    const r=.175+.053*cos(i*2.87);
    p('cup',i%3?0xff8c62:0xfe3d93,x,y,z,r,2.47*r,r,0,-.125,0,.74,19);
    p('globe',0xffdfa3,x,y-.186,z,r*.78,r*.56,r*.76,0,0,0,1.16,19);
   }
  }
 }else if(name==='tank'){
  // Two schools of silver fish in the current. Tails and bellies share
  // the fish's phase, with no simulation or per-frame object allocation.
  for(const s of [-1,1]){
   k.anchor(s*.54,4.88+s*1.26,-14.92-2.37*s);
   for(let i=0;i<32;i++){
    const x=cos(i*13.97)*5.24+sin(i*4.18)*1.42;
    const y=.96*sin(i*1.16)+.74*cos(x*.68),z=1.81*sin(i*2.76);
    const r=.22+.101*cos(i*2.35);
    const body=(shape,c,dx,dy,w,h,d,light=0)=>p(shape,c,x+s*r*dx,y+r*dy,z,w*r,h*r,d*r,0,0,0,light,32);
    body('rock',i%4?0x4193c7:0x49b8bb,0,0,1.08,.41,.29,.58);
    body('rock',0x93eafa,-1.14,0,.366,.438,.116,.52);
    body('rock',ivory,.49,.01,.231,.131,.305,1.37);
   }
  }
 }else if(name==='launch'){
  // A travelling chase light moves across the stadium truss.
  for(let i=-13;i<=13;i++){
   const a=i*.091;
   const point=(b,h)=>[sin(b)*21,cos(b)*11.48+h-3,-17.49+5*(1-cos(b))];
   const pos=point(a,0);
   k.anchor(...pos);
   const v=point(a+.091,0),d=v.map((n,j)=>n-pos[j]);
   for(const h of [-.39,.51])bar(iron,[0,h,0],[d[0],d[1]+h,d[2]],.14);
   bar(iron,[0,-.34,0],[0,.49,0],.097);
   bar(0x693849,[0,i%2?-.31:.47,0],[d[0],d[1]+(i%2?.47:-.31),d[2]],.088);
   p('box',0x192640,0,-.671,.081,1.27,.91,.485,0,-.61*a);
   for(let j=-1;j<2;j++)for(const r of [-1,1]){
    p('box',Math.abs(i)%3?0xff9a55:0x95ecff,j*.368,-.68-.24*a*j+.162*r,.35,.276,.237,.109,0,-.61*a,0,.913,33);
   }
  }
 }
}
// Dust and spray in the apron lights. A fan is built behind each wing,
// depth-tested against the stage. One draw, no postprocessing render target.
function lightWells(root,material,name,raised){
 const sea=name==='tank'||name==='whale',stadium=name==='launch',vault=name==='vault';
 const dome=stadium&&raised;
 const shaft=new T.ShaderMaterial({
  uniforms:{pulse:material.uniforms.pulse,clock:material.uniforms.clock},
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   uniform float clock;
   uniform vec4 pulse;
   varying vec2 uv0;
   varying vec3 tint;
   void main(){
    vec3 loc=instanceMatrix[3].xyz;
    float facing=dot(normalize(loc.xz),normalize(cameraPosition.xz));
    float side=sign(loc.x),h=uv.y,swing=instanceMatrix[0].y;
    float drift=.104*cos(clock*.611+abs(loc.x)*.59);
    float aspect=instanceMatrix[1].y,fall=abs(aspect);
    loc.y+=h*aspect;
    loc.x+=side*(drift+swing)*fall*h+position.x*instanceMatrix[0].x*(.085+.915*h);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(loc,1.);
    uv0=vec2(uv.x*2.-1.,h);
    tint=mix(instanceColor,pulse.rgb,pulse.a*.51)*(1.-smoothstep(-.16,.0,facing));
    tint*=1.+pulse.a*.46;
   }`,
  fragmentShader:`
   uniform float clock;
   varying vec2 uv0;
   varying vec3 tint;
   void main(){
    float x=uv0.x,h=uv0.y;
    float width=1.-smoothstep(.0,1.,abs(x));
    float power=pow(1.-min(1.,h),1.87);
    float glint=.91+.09*sin(clock*.49+14.*x+3.1*h);
    float core=exp(-19.*h);
    gl_FragColor=vec4(tint,width*power*glint*(.179+.58*core));
    #include <colorspace_fragment>
   }`
 });
 const inst=new T.InstancedMesh(new T.PlaneGeometry(1,1),shaft,6);
 inst.frustumCulled=false;inst.renderOrder=-2;root.add(inst);
 const m=new T.Matrix4(),ink=new T.Color();
 const c=sea?0x32bcff:stadium?0xff7831:vault?0xffb335:name==='rugfall'?0xff70ba:0x36ffdc;
 for(let j=0;j<6;j++){
  const lane=j%3,s=j<3?-1:1;
  if(dome){
   const a=(lane+2)*.182;
   m.makeScale(5.5,-8.6,1);
   m.elements[1]=lane*.39-.72;
   m.setPosition(s*sin(a)*21,cos(a)*11.48-4.1,-16.93+5*(1-cos(a)));
  }else if(raised||sea){
   m.makeScale(4.8,-11.2,1);
   m.elements[1]=-.374+lane*.204;
   m.setPosition(s*(6.4+lane*2.39),raised?11.8:5.7,-10.4-1.42*lane);
  }else{
   m.makeScale(2.84,8.1,1);
   m.elements[1]=lane*.31-.24;
   m.setPosition(s*(3.52+lane*2.37),-2.85,-10.68+lane*.58);
  }
  inst.setMatrixAt(j,m);
  inst.setColorAt(j,ink.setHex(lane===1?(sea?0x6292ff:0xffe994):c));
 }
}
function arcadeDistrict(parent,name){
 const root=group(parent),rng=random(2026),safe=name==='vault',sea=name==='whale';
 const mat=lighting(sea?0x07549b:safe?0x2a5535:0x511f65),k=kit(root,mat),p=k.piece;
 const dome=sky(root,name),edge=sea?0x68ffff:safe?0xa9ff61:0xff59c4;
 for(let j=0;j<20;j++){
  const a=j*tau/20,x=sin(a)*17,z=cos(a)*12;
  if(!sea&&Math.abs(x)<11.4)continue;
  k.anchor(x,-1-rng()*3,z,a);
  if(safe){
   // Brass counting machines with an inset pressure gauge and giant
   // fluted safe doors. Stacks sit on the tray, never in mid-air.
   p('box',0x342f3b,0,-3.39,.51,3.54,6.6,2.77);
   for(const [dy,w,c] of [[-.19,3.71,bronze],[-.37,3.64,gold],[-.53,3.79,iron],[-3.3,3.6,bronze]]){
    p('box',c,0,dy,.55,w,.157,2.99);
   }
   for(const s of [-1,1]){
    p('rod',bronze,s*1.52,-2,-.89,.155,3.34,.155);
    p('rod',0xffe79c,s*1.58,-1.98,-.916,.065,2.59,.061,0,0,0,.6);
    for(let i=0;i<5;i++)p('box',gold,s*1.34,-.88-i*.604,-.88,.84,.105,.27);
   }
   p('tube',0x241d2c,0,-1.963,-.909,1.14,.28,1.14,0,0,pi/2);
   p('hoop',gold,0,-1.963,-1.064,1.04,1.04,.98);
   p('ring',amber,0,-1.963,-1.11,.789,.789,.6,0,0,0,.82);
   for(let i=0;i<12;i++){
    const phi=tau*i/12;
    p('box',gold,sin(phi)*.885,-1.963+cos(phi)*.885,-1.117,.106,.23,.197,0,-phi);
   }
   p('rock',edge,0,-1.964,-1.16,.452,.639,.13,0,0,0,.52);
   for(let b=0;b<6;b++){
    const dx=b%3*1.04-1,depth=Math.floor(b/3),n=3+Math.floor(rng()*12);
    for(let i=0;i<n;i++){
     const off=dx+.05*rng();
     p('tube',i%2?0xf9ae45:gold,off,i*.23,depth,.53,.224,.53);
     if(i%2===0)p('tube',0xffda73,off,i*.23+.089,depth,.539,.035,.539,0,0,0,.43);
    }
    k.loop(amber,dx,n*.23-.12,depth,.425,.65);
    p('box',0xf2bc59,dx,n*.23-.125,depth,.252,.04,.252,pi/4,0,0,.6);
   }
   for(let i=0;i<8;i++)p('rock',edge,rng()*2-1,3.8+rng()*6,rng(),.115,.212,.115,a,0,0,.75,1);
  }else if(!sea){
   // Tattered awnings over the flying carpet bazaar.
   const h=rng()*4;
   p('box',0x401844,0,h-4,0,3.1,8,2.1);
   p('hip',0x992c65,0,h+.64,0,2.38,1.31,1.87,pi/4);
   p('box',gold,0,h+.026,0,3.56,.126,2.57);
   for(const s of [-1,1]){
    k.bar(gold,[s*1.71,h+.07,-1.28],[s*.31,h+1.314,-.19],.06,.4);
    k.bar(0xda5485,[s*1.77,h+.04,-1.27],[s*1.49,h-.33,-1.66],.095);
    p('box',bronze,s*1.518,h-2.95,-1.081,.134,5.84,.151);
    for(let m=0;m<3;m++){
     const y=h-.63-1.024*m;
     p('rod',gold,s*1.68,y,-1.62,.032,1.11,.032);
     p('globe',m===1?0xffab6c:0xff508b,s*1.68,y,-1.62,.236,.319,.236,0,0,0,1.12);
     for(const l of [-1,1])p('tube',bronze,s*1.68,y+l*.278,-1.62,.171,.101,.171);
    }
    p('cone',amber,s*1.68,h-3.29,-1.62,.12,.476,.12,0,pi);
   }
   for(let tier=0;tier<5;tier++){
    const y=h-.88-tier*1.32;
    p('box',0x9e516c,0,y,0,3.35,.17,2.34,0,0,0,.38);
    for(let i=-2;i<=2;i++){
     p('box',0x210f3d,i*.57,y-.65,-1.066,.35,.85,.051);
     if(rng()<.57)p('box',i%2?edge:amber,i*.57,y-.65,-1.104,.218,.534,.03,0,0,0,.65);
    }
   }
   p('rod',amber,0,h+1.65,0,.09,1,.09);k.lamp(amber,0,h+2.17,0,.21);
   for(let i=-2;i<=2;i++){
    p('box',i%2?edge:0xffbd66,i*.62,h-.57,-1.078,.25,.71,.041,0,0,0,.62);
    p('globe',edge,i*.64,h-.19,-1.49,.161,.212,.166,0,0,0,1.41,1);
   }
  }else{
   const h=5+rng()*4;
   p('tube',0x1e6785,0,-1.33,0,.916,h,.916);
   for(const y of [h/2-1.6,h/2-1.35])p('tube',gold,0,y,0,1.07,.15,1.07);
   k.loop(edge,0,h/2-1.17,0,.97,1.07);
   const cap=h/2-1.276;
   for(let b=0;b<10;b++)p('rod',0x33909f,cos(b*tau/10)*.88,cap-2.27,sin(b*tau/10)*.88,.111,4.03,.111);
   k.loop(amber,0,cap-1.11,0,.956,.51);
   k.loop(amber,0,cap-1.42,0,.956,.42);
   // An open, pearl-topped crown on each submerged column.
   p('tube',0x164662,0,cap+.22,0,.885,.136,.885);
   for(let f=0;f<7;f++){
    const a=f*tau/7;
    p('cone',gold,.808*sin(a),cap+.515,.808*cos(a),.219,.79,.144,a,0,.164);
    p('globe',edge,.89*sin(a),cap+.939,.89*cos(a),.067,.067,.067,0,0,0,1.5);
   }
   p('globe',0x8beeff,0,cap+.758,0,.396,.396,.396,0,0,0,.85,1);
   for(let i=0;i<11;i++){
    const radius=.035+rng()*.078;
    p('globe',i%2?cyan:ivory,rng()*3-1.5,rng()*8-1,rng()*1.41,radius,radius,radius,0,0,0,.47,11);
   }
  }
 }
 if(!sea){wings(k,name);transit(k,name);}
 else landmark(k,name,false);
 k.build();
 lightWells(root,mat,name,!sea);
 const prop=courier(root,mat,name);
 prop.scale.setScalar(sea?1.22:safe?1.23:1.14);
 return {root,update(camera,t,pulse){
  mat.uniforms.pulse.value.copy(pulse);
  const cycle=t*(sea?.29:safe?.21:.255)+.81;
  const x=sin(cycle)*(sea?11.8:15.2),z=(sea?-14:-13)+cos(cycle)*1.31;
  prop.position.set(x,(sea?.73:safe?7.88:7.54)+sin(cycle*4)*.52,z);
  prop.rotation.set(.15+sin(cycle*4)*.074,Math.atan2(-.14*sin(cycle),-cos(cycle)),.127*cos(cycle*4),'YXZ');
  prop.visible=x*camera.position.x+z*camera.position.z<0;
  mat.uniforms.clock.value=t;dome.position.copy(camera.position);dome.material.uniforms.drift.value=t;
  dome.material.uniforms.pitch.value=Math.asin(camera.position.y/camera.position.length())*(sea?.83:.79);
 }};
}
function make(parent,name,skyline){
 if(['whale','vault','rugfall'].includes(name))return arcadeDistrict(parent,name);
 const root=group(parent),rng=random(91),gate=name==='gate',sea=name==='tank',pad=name==='launch';
 const mat=lighting(sea?0x0d4466:pad?0x462e43:0x193955);
 const k=kit(root,mat),dome=sky(root,name),water=ocean(root,name);
 if(gate){
  // The duel has a low camera and reads through the gate at the far end of the steps.
  for(const s of [-1,1]){
   k.anchor(s*6.67,-1.44,-4.71,s*-.58,.95);island(k,rng,0x243656,0x246764,1.92);
   sakura(k,rng,s*.77,.21,0,1.18);
   k.anchor(s*11,-1.84,-11,s*-.58,1.47);shrine(k,rng,true);
  }
  k.anchor(0,-.8,-11);
  for(let i=0;i<18;i++){
   const y=-1.35+i*.076,z=-4.5-i*.406;
   k.piece('box',0x355366,0,y,z,3.65,.325,.46);
   if(i%4===0)for(const side of [-1,1]){
    k.piece('rod',iron,side*1.78,y+.44,z,.073,.96,.073);
    k.lamp(amber,side*1.78,y+.949,z,.124);
   }
  }
 }else{
  // Build a complete ring so the preview can orbit through every quadrant.
  for(let i=0;i<16;i++){
   if(skyline&&i>=4&&i<12)continue;
   const a=(i+.5)*tau/16,x=sin(a),z=-cos(a),r=15+rng()*2.9;
   k.anchor(x*r,-5.7-rng()*3,z*r,-a,.87+rng()*.52);
   if(pad)city(k,rng,i);
   else{
    island(k,rng,sea?0x114061:0x234269,sea?0x257475:0x157166,2.52);
    if(sea)for(let j=0;j<3;j++)fan(k,rng,j-1,0,rng(),j%2?0xa35bff:0x1ac7c7,2.4);
    else if(i%2)sakura(k,rng,0,0,0,1.6);
    else pagoda(k,rng,2);
   }
   for(let j=0;j<4;j++){
    const a2=a+j*.19,rd=22+rng()*9;
    k.anchor(rd*sin(a2),-10-rng()*6,-rd*cos(a2),-a2,1);
    // The high camera sees through the skyline to the painted district.
    // Avoid distant rocks that become large flat silhouettes in the mist.
    const height=5+rng()*9;
    if(!skyline&&!pad)k.piece('rock',sea?0x133650:0x283c63,0,-9,0,2.4,height*.68,2.6);
   }
  }
  for(let i=0;i<8;i++){
   const a=(i+.5)*tau/8,x=sin(a),z=-cos(a);
   if(skyline&&i>=2&&i<6)continue;
   const main=i===1||i===5;
   k.anchor(x*12.68,main?-3.96:-4.41,z*11.42,-a,main?1.18:.91);
   if(sea)grotto(k,rng,i);
   else if(pad&&i%2)terminal(k,rng);
   else if(pad)city(k,rng,i);
   else shrine(k,rng,!main);
   if(sea){
    k.anchor(11.42*sin(i*tau/8),-2.46,-10.51*cos(i*tau/8),-i*tau/8,.95);
    island(k,rng,0x113854,0x156578,1.32);
    for(let n=0;n<3;n++)fan(k,rng,n-.9,0,n*.26,n%2?0xff8a30:0xee5188,.74+.24*n);
   }
  }
  for(let i=0;i<64;i++){
   if(skyline&&i>=16&&i<48)continue;
   const a=i/64*tau;
   k.anchor(sin(a)*10.98,-3.39,-cos(a)*10.13,-a,1);
   k.piece('box',sea?0x287a91:iron,0,0,0,1.18,.23,.49);
   k.piece('box',sea?cyan:amber,0,.02,.253,.835,.053,.041,0,0,0,1.83);
   if(i%4===0){
    k.piece('rod',gold,0,-1.41,0,.14,3.74,.14);
    k.lamp(sea?0x58ddff:0xff9742,0,.57,0,.138);
   }
  }
 }
 if(skyline){wings(k,name);transit(k,name);}
 if(!gate)landmark(k,name,skyline);
 k.build();
 if(!gate)lightWells(root,mat,name,skyline);
 const giant=sea?whale(root,mat):null,school=sea?swimmers(root,mat):null;
 const rockets=pad?Array.from({length:3},()=>flare(root,mat)):[];
 return {root,update(camera,t,pulse){
  mat.uniforms.pulse.value.copy(pulse);
  mat.uniforms.clock.value=t;water.value=t;
  dome.position.copy(camera.position);dome.material.uniforms.drift.value=t;
  dome.material.uniforms.pitch.value=gate?.206:.745*Math.asin(camera.position.y/camera.position.length());
  if(sea){
   const a=sin(t*.19),z=-9.66+1.08*cos(t*.19);
   giant.position.set(6.1*a,.045+.29*sin(t*1.1),z);
   // Keep the entire animal behind the play area when the tour swings around.
   giant.visible=giant.position.x*camera.position.x+z*camera.position.z<0;
   giant.rotation.set(.193,Math.atan2(-.27*sin(t*.19),-cos(t*.19)),.076*sin(t*1.24),'YXZ');
   school.position.set(10.24*cos(t*.36),-1.42+.5*sin(t*.71),-6.64-2*cos(t*.48));
   school.visible=school.position.x*camera.position.x+school.position.z*camera.position.z<0;
   school.rotation.y=Math.atan2(cos(t*.36)*.68,sin(t*.36));
  }
  rockets.forEach((g,i)=>{
   const u=(t*.171+i/3)%1;
   g.position.set((i===0?-1:1)*(11.6-i*2.75)-u*2.3,-10+u*u*22,-12.5+i*1.8);
   g.visible=g.position.x*camera.position.x+g.position.z*camera.position.z<0;
   g.rotation.z=.162;
  });
 }};
}
export function surroundings(parent){
 const cache=new Map(),rest=new T.Vector4(0,0,0,0);
 const base=mount(parent,lighting(0x062234));
 let current;
 return (mode,name,r,stretch,camera,t,skyline,pulse=rest)=>{
  const live=mode==='reef';
  const next=live?name+(skyline?'-up':''):mode==='duel'?'gate':null;
  if(current!==next){
   if(current)cache.get(current).root.visible=false;
   current=next;
   if(next&&!cache.has(next))cache.set(next,make(parent,live?name:next,skyline));
  }
  base.visible=live&&!skyline||mode==='duel';
  base.scale.set(r*stretch,1,r);
  if(!next)return;
  const view=cache.get(next);view.root.visible=true;view.update(camera,t,pulse);
 };
}
