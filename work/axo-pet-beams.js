// One strip, two flares, sixteen sparks and three wave fronts. Project
// both anchors every draw so the finishing camera can orbit a frozen hit.
import * as T from './three.module.js';
import {kits} from './axo-pet-combat.mjs';

const geometry=(()=>{
 const g=new T.BufferGeometry(),verts=[],indices=[],seeds=[];
 function quad(type,phase=0){
  const n=verts.length/3;
  for(const [x,y] of [[0,-1],[1,-1],[1,1],[0,1]]){
   verts.push(x,y,type);
   seeds.push(Math.cos(phase*2.39996),Math.sin(phase*2.39996),.67+.33*Math.sin(phase*79.34));
  }
  indices.push(n,n+1,n+2,n,n+2,n+3);
 }
 quad(0);quad(1);quad(2);
 for(let i=0;i<3;i++)quad(5+i,i+1);
 for(let i=0;i<16;i++)quad(i<6?3:4,i+1);
 g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
 return g;
})();

// Counter-colour, twist count, transverse travel, phase velocity.
// The kit is the primary colour even when two pets share a lineage.
const profiles=[
 ['#ff93df',1.45,.42,1.26], // AXO • two curling tides
 ['#ff7b13',4.2,.19,2.4],   // Runner • fast, close filaments
 ['#8c69ff',2.4,.57,1.56],
 ['#ff5e29',1.7,.31,1.2],
 ['#ff6ab7',2.8,.46,-1.7],  // Frog • reel back toward the caster
 ['#4676ff',3.3,.24,1.53],
 ['#fff88e',1.1,.48,.92],
 ['#ffc038',2.35,.49,-1.41],
 ['#bfff28',3.1,.28,1.12],
 ['#18ffad',1.72,.59,1.86]
];

const vertexShader=`
 attribute vec3 seed;
 uniform vec3 startAt,endAt;
 uniform float age,power,guard,miss;
 varying vec2 coord;
 varying float layer,fade;
 void main(){
  vec3 a=(modelViewMatrix*vec4(startAt,1.)).xyz;
  vec3 b=(modelViewMatrix*vec4(endAt,1.)).xyz;
  vec4 ca=projectionMatrix*vec4(a,1.);
  vec4 cb=projectionMatrix*vec4(b,1.);
  vec2 line=(cb.xy*ca.w-ca.xy*cb.w)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 dir=length(line)>.0001?normalize(line):vec2(1.,0.);
  vec2 normal=vec2(-dir.y,dir.x);
  float span=length(b-a);
  float width=(.145+.285*power)*(.61+.39*smoothstep(.04,1.24,span));
  float travel=age*(2.-age);
  layer=position.z;
  coord=position.xy;
  fade=1.;
  vec3 p;
  if(layer<.5){
   p=mix(a,b,coord.x);
   p.xy+=normal*coord.y*width;
  }else if(layer>4.5){
   // Compress the traveling rings along the view-projected axis. When
   // the attack points into camera the same rings become circular.
   float phase=(layer-5.)/3.;
   float u=fract(age*1.67+phase);
   float roundness=abs(b.z-a.z)/max(.001,span);
   float spread=width*(.63+u*1.25);
   float aspect=mix(.26,.9,roundness);
   coord.x=coord.x*2.-1.;
   p=mix(a,b,.12+.76*u);
   float reach=smoothstep(.72,1.56,span)*smoothstep(.42,.82,power);
   fade=reach*smoothstep(.0,.21,u)*(1.-smoothstep(.7,1.,u))*(1.-age)*(1.-miss)*(1.-guard);
   p.xy+=spread*(coord.y*normal+coord.x*aspect*dir)*min(1.,fade*8.);
  }else{
   coord.x=2.*coord.x-1.;
   float target=mod(layer+1.,2.);
   p=mix(a,b,target);
   fade=1.-miss*target;
   if(layer<2.5){
    float size=width*(1.41+.36*target);
    // Flatten the reflected flash against the defensive surface.
    p.xy+=size*(dir*coord.x*(1.-.73*guard*target)+normal*coord.y);
   }else{
    float s=seed.z;
    vec2 d=vec2(seed.x,seed.y);
    d.x+=mix(.53,.43,target);
    if(guard>.5&&target>.5)d.x=-abs(d.x)-.24;
    vec2 axis=normalize(dir*d.x+normal*d.y);
    float flight=travel*width*(1.86+1.54*target)*(.44+.68*s);
    float stretch=width*(.32+.41*s)*(1.-age)*(.65+.35*target);
    p.xy+=axis*(flight+stretch*coord.x)+vec2(-axis.y,axis.x)*coord.y*width*.09;
    fade*=smoothstep(.0,.13,age)*(1.-smoothstep(.38,.99,age))*smoothstep(.24,.56,s+.2*power);
   }
  }
  // The anchors sit within the fighter silhouettes. Lift just clear of
  // the painted plane and retain the depth test against actual cover.
  p.z+=.105;
  gl_Position=projectionMatrix*vec4(p,1.);
 }`;

const fragmentShader=`
 uniform vec3 tint,accent,pattern;
 uniform float age,power,guard,miss;
 varying vec2 coord;
 varying float layer,fade;
 void main(){
  if(fade<.005)discard;
  float x=coord.x,y=coord.y;
  vec3 rgb;
  float alpha;
  vec3 rim=mix(accent,vec3(.18,.84,1.),guard);
  if(layer<.5){
   float t=x*(1.-x)*4.;
   float phase=(pattern.x*x-pattern.z*age)*6.2831853;
   float amp=pattern.y*t*(.62+.38*power);
   float path=y-.16*amp*sin(phase);
   float wave=sin(phase*2.7+age*7.)*.046*t*power;
   path+=wave;
   float taper=(.52+.48*t)*(1.-.48*age);
   float flicker=.88+.12*cos(phase*2.);
   float d=abs(path);
   float pixel=clamp(fwidth(path)*.51,.018,.27);
   float w=(.114+.078*power)*taper*flicker;
   float core=1.-smoothstep(w,w+pixel,d);
   float mantle=exp(-d*4.85/taper);
   float shell=exp(-3.65*d*d)*(1.-smoothstep(.52,.98,d));
   float twist=amp*sin(phase);
   float ray=min(abs(path-twist-wave),abs(path+twist+wave));
   float filament=abs(path-.74*amp*cos(.42+phase*1.74));
   float thread2=(1.-smoothstep(.009,.027+pixel,filament))*t*power;
   float thread=(1.-smoothstep(.021,.043+pixel,ray))*t;
   float sweep=fract(x*1.78-age*1.93);
   float pulse=1.-smoothstep(.03,.24,abs(sweep-.5));
   float endFade=1.-miss*smoothstep(.42,1.,x);
   float tail=smoothstep(-.21,.06,x-.68*age*age);
   float energy=tail*endFade*(1.-smoothstep(.27,1.,age));
   rgb=(rim*(.16*shell+.69*thread)+tint*(1.32*mantle+.09*shell)+vec3(1.,.98,.93)*core)*(.79+.32*pulse);
   rgb+=mix(tint,rim,.35)*thread2*.64;
   // A narrow keyline preserves the silhouette over bright arena tiles.
   alpha=(.89*core+.48*thread+.27*thread2+.32*shell+.31*(1.-smoothstep(w+.08,w+.08+pixel,d)));
   rgb*=energy;
   alpha*=energy;
  }else if(layer<2.5){
   float d=dot(coord,coord);
   float star=max(0.,1.-abs(x)*1.14-abs(y)*8.)+max(0.,1.-abs(x)*10.-abs(y)*1.23);
   float flash=exp(-11.*d);
   float energy=1.-smoothstep(.05,.81,age);
   rgb=(mix(tint,rim,layer-1.)*(flash+.19*exp(-4.*d))+vec3(.96,1.,.94)*star*star)*energy;
   alpha=.89*flash*energy;
  }else if(layer>4.5){
   float r=length(coord);
   float angle=atan(y,x+.0001);
   float signal=.5+.5*cos(angle*3.+age*13.*sign(pattern.z)+layer*2.);
   float d=abs(r-.76);
   float stroke=1.-smoothstep(.012,.036+min(.19,fwidth(r)),d);
   float arc=stroke*(.13+.87*smoothstep(.29,.92,signal));
   rgb=mix(rim,tint,.27)*(.66*arc+.065*exp(-10.*d));
   alpha=.67*arc;
  }else{
   float spark=max(0.,1.-abs(x)*.94-abs(y)*.99);
   rgb=mix(rim,vec3(1.),spark)*spark*2.;
   alpha=spark;
  }
  gl_FragColor=vec4(clamp(rgb,0.,1.),clamp(alpha,0.,1.));
  #include <colorspace_fragment>
  gl_FragColor*=fade*(1.-.52*miss)*(1.-smoothstep(.82,1.,age));
 }`;

// age is a normalized, externally sampled clock. Pass age >= 1 to hide.
// No time source or state from a previous swing survives a slot reuse.
export function energyBeam(parent){
 const u={
  startAt:{value:new T.Vector3()},endAt:{value:new T.Vector3()},
  tint:{value:new T.Color()},accent:{value:new T.Color()},pattern:{value:new T.Vector3()},
  age:{value:0},power:{value:0},guard:{value:0},miss:{value:0}
 };
 const mat=new T.ShaderMaterial({
  uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false,toneMapped:false,
  side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
 });
 mat.forceSinglePass=true;mat.userData.element=true;
 const beam=new T.Mesh(geometry,mat);
 beam.name='Strike beam';beam.frustumCulled=false;beam.renderOrder=4;beam.visible=false;parent.add(beam);
 let last=-1;
 return function draw(age,form,move,from,to,blocked=false,miss=false){
  beam.visible=false;
  if(!(age>=0&&age<1)||!from||!to||!profiles[form])return;
  const start=u.startAt.value.copy(from),end=u.endAt.value.copy(to);
  const length=start.distanceTo(end);
  if(!(length>.025&&Number.isFinite(length)))return;
  if(blocked)end.lerp(start,Math.min(.62/length,.46));
  if(form!==last){
   const [tint,n,amp,speed]=profiles[form];
   u.tint.value.set(kits[form].color);u.accent.value.set(tint);
   u.pattern.value.set(n,amp,speed);last=form;
  }
  const power=move===5?1:move===4||move===6?.79:move===3||move===9||move>=10?.56:move===2||move===8?.28:.12;
  u.power.value=miss?power*.48:power;
  u.age.value=age;u.guard.value=blocked?1:0;u.miss.value=miss?1:0;
  beam.visible=true;
 };
}
