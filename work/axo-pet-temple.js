// Moon Gate • an engraved 3D stage, moving reflections and wind over the reef.
import * as T from './three.module.js';
import {surroundings} from './world.js';
import {powers} from './axo-pet-field.mjs';

const tau=2*Math.PI;
const mesh=(parent,geometry,material,x,y,z,w=1,h=w,d=w)=>{
 const m=new T.Mesh(geometry,material);parent.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m;
};
const group=parent=>{const g=new T.Group();parent.add(g);return g;};
const brass=new T.MeshStandardMaterial({color:0xb97838,metalness:.78,roughness:.31});
const iron=new T.MeshStandardMaterial({color:0x18202d,metalness:.62,roughness:.4});
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
const cylinder=new T.CylinderGeometry(1,1,1,128),cube=new T.BoxGeometry();
const cord=new T.CylinderGeometry(.018,.018,1,5);
const hot=light(0xffdf8b),mint=light(0x9bffe3);
const dir=new T.Vector3(),Y=new T.Vector3(0,1,0);
function line(parent,mat,a,b){
 const bar=new T.Mesh(cord,mat);parent.add(bar);
 bar.position.lerpVectors(a,b,.5);dir.subVectors(b,a);
 bar.scale.y=dir.length();bar.quaternion.setFromUnitVectors(Y,dir.normalize());
}
function radial(stops){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
 stops.forEach(([at,col])=>g.addColorStop(at,col));c.fillStyle=g;c.fillRect(0,0,128,128);
 return new T.CanvasTexture(canvas);
}
export const halo=radial([[0,'#fff'],[.11,'#ffffffaf'],[.35,'#ffffff46'],[.66,'#ffffff10'],[1,'#ffffff00']]);
export function glow(parent,tint,size,x,y,z,opacity=1){
 const s=new T.Sprite(new T.SpriteMaterial({map:halo,color:tint,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
 s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s;
}

// Mirror a single quadrant of the inlay. R is brushed brass, G is cut
// glass, B is the recessed groove. Hardware mipmaps preserve the thin
// engraving when the camera pulls out. One cached mask per floor finish.
const dies=new Map();
function engraving(name,mode){
 if(dies.has(mode))return dies.get(mode);
 const tile=document.createElement('canvas');
 tile.width=tile.height=512;
 const c=tile.getContext('2d');
 c.fillStyle='#000';c.fillRect(0,0,512,512);
 const gold='#f00',glass='#0f0',cut='#00f';
 const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke();};
 function arc(r,a,b,w,col){
  c.beginPath();c.arc(0,0,r,a,b);stroke(col,w);
 }
 function mark(path,col,w=0){
  const p=new Path2D(path);
  if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke(p);}
  else{c.fillStyle=col;c.fill(p);}
 }
 function repeat(n,f){
  c.save();
  for(let i=0;i<n;++i){
   c.save();c.rotate(Math.PI*.5*(i+.5)/n);f(i);c.restore();
  }
  c.restore();
 }
 arc(480,0,Math.PI*.5,37,cut);
 arc(453,0,Math.PI*.5,4,gold);
 arc(504,0,Math.PI*.5,3,glass);
 repeat(25,i=>{
  const color=i%5===2?glass:gold;
  mark('M463 -2 L489 -7 L489 -2 L463 3Z',color);
 });
 if(name==='launch'){
  repeat(5,i=>{
   arc(423,-.149,.149,46,cut);
   arc(423,-.144,.144,37,gold);
   arc(424,-.139,.139,34,cut);
   for(let j=-2;j<=2;j++){
    c.save();c.rotate(j*.051);
    mark('M409 -1L437 -8L437 3L409 10Z',i%2?glass:gold);c.restore();
   }
   mark('M395 -57L375 -37L375 37L395 57',cut,9);
   mark('M386 -43L377 -33L377 33L386 43',gold,2);
   mark('M392 -22L382 -15L382 15L392 22Z',glass);
   mark('M350 -7L383 -7M350 7L383 7',cut,4);
  });
 }else if(name==='reef'){
  // Overlapping cloisonné petals.
  repeat(6,i=>{
   const petal='M445 -46Q383 -54 '+(i%2?311:348)+' 0Q383 54 445 46Q421 0 445 -46Z';
   mark(petal,cut);mark(petal,gold,2.4);
   mark('M429 -26Q398 -26 355 0Q398 26 429 26Q411 0 429 -26Z',gold,2.1);
   mark('M375 0L396 -7L412 0L396 7Z',glass);
  });
 }else{
  repeat(name==='whale'?4:7,()=>{
   const r=name==='whale'?305:357;
   const fan='M442 -40 Q408 -54 '+r+' 0 Q408 54 442 40 Q406 0 442 -40Z';
   mark(fan,cut);mark(fan,glass,3);
   mark('M428 -24 Q401 -26 '+(r+20)+' 0 Q401 26 428 24',gold,2);
   mark('M382 0L417 -6L407 0L417 6Z',glass);
  });
 }
 // Four mirrored quarter-panels. The engraved traceries start beyond
 // the central crest, with a different craft finish in every rule set.
 if(mode==='duel'){
  repeat(3,i=>{
   arc(281,-.249,.249,21,cut);
   arc(291,-.246,.246,2,gold);
   arc(272,-.232,.232,3,gold);
   for(let j=0;j<7;j++){
    const a=-.223+.064*j;
    arc(281,a,a+.053,7,j===3?glass:gold);
   }
   if(i===1){
    mark('M302 -58L281 0L302 58L267 39L246 0L267 -39Z',cut);
    mark('M298 -52L282 0L298 52L268 37L248 0L268 -37Z',gold,3);
    mark('M287 -32L277 0L287 32L266 0Z',glass);
    mark('M260 -28L245 0L260 28M255 -40L234 0L255 40',gold,3);
   }else{
    mark('M255 -51L255 -31L224 0L255 31L255 51',gold,3);
    mark('M261 -28L232 0L261 28L246 0Z',cut);
    mark('M255 -19L239 0L255 19L246 0Z',glass);
   }
  });
 }else if(mode==='rug'){
  // Torn plates, exposed copper wiring and a broken arc of indicators.
  repeat(4,i=>{
   arc(294,-.191,.191,31,cut);
   arc(308,-.186,.186,3,gold);
   for(let j=0;j<4;j++){
    c.save();c.rotate(j*.077-.115);
    mark('M285 -7L298 -13L298 -2L285 6Z',i%2?glass:gold);
    c.restore();
   }
   mark('M293 -53L251 -27L256 -7L221 2L244 1L244 32L284 47',gold,3);
   mark('M267 -28L247 6L258 4L253 27L277 -6L265 -4Z',glass);
  });
 }else if(mode==='diamond'){
  repeat(5,()=>{
   mark('M319 -47L262 -39L218 0L262 39L319 47L306 0Z',cut);
   mark('M319 -47L262 -39L218 0L262 39L319 47L306 0Z',gold,2.1);
   mark('M295 0L268 -29L232 0L268 29Z M268 -29L268 29 M268 -29L277 0L268 29 M232 0L277 0',glass,3);
   mark('M243 0L263 -14L263 14Z',gold);
  });
 }else if(mode==='bags'){
  repeat(4,i=>{
   c.translate(273,0);arc(34,0,tau,13,cut);arc(41,0,tau,3,gold);
   arc(27,0,tau,2.8,glass);
   mark('M-16 0L0 -16L16 0L0 16Z',gold,5);
   mark('M-7 0L0 -7L7 0L0 7Z',glass);
   for(let j=0;j<10;j++){c.rotate(tau/10);arc(33,-.105,.105,3.8,(j+i)%2?glass:gold);}
  });
 }else if(mode==='whale'){
  repeat(2,()=>{
   // A whale tail breaking through the sea over deep sonar scallops.
   mark('M320 -78Q316 -14 289 0Q316 14 320 78Q260 29 293 0Q260 -29 320 -78Z',cut);
   mark('M320 -78Q316 -14 289 0Q316 14 320 78Q260 29 293 0Q260 -29 320 -78Z',glass,3);
   for(let i=0;i<3;i++){
    const x=268-i*14;
    mark('M'+x+' -71q19 28 0 71q19 28 0 71',i===1?glass:gold,3);
   }
  });
 }else{
  repeat(5,()=>{
   mark('M302 0Q277 -31 245 0Q277 31 302 0Z',glass,3);
   mark('M290 0Q275 -10 252 0Q275 10 290 0Z',gold);
   mark('M285 28q-48 12 -52 -28q7 25 52 28Z',gold,2);
  });
 }
 const map=new T.CanvasTexture(tile);
 map.flipY=false;map.anisotropy=4;dies.set(mode,map);
 return map;
}

// Render only the fighters from beneath the paving. Mirrors use a smaller
// linear target, so the floor roughness blurs small details at low cost.
function wetStone(root,pulse,origin){
 const texture=new T.TextureLoader().load('/pet/floor.webp');
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 texture.repeat.set(.977,.977);texture.offset.set(.0115,.0115);
 const rt=new T.WebGLRenderTarget(1,1),vp=new T.Matrix4(),reflect=new T.PerspectiveCamera();
 const mirror={value:0},water={value:0},deck={value:0},inlay={value:null},danger={value:0};
 const strike=new T.Vector4(),spill=new T.Vector3();
 const mat=new T.MeshStandardMaterial({map:texture,metalness:.32,roughness:.48,
  bumpMap:texture,bumpScale:.0045,roughnessMap:texture});
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{moonVP:{value:vp},floorMirror:{value:rt.texture},wet:mirror,flow:water,venue:deck,inlay,danger,relay:{value:pulse},sourceXZ:{value:origin}});
  shader.vertexShader='varying vec3 stone;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n stone = (modelMatrix * vec4(transformed, 1.)).xyz;');
  shader.uniforms.strike={value:strike};
  shader.uniforms.spill={value:spill};
  shader.fragmentShader='varying vec3 stone; uniform mat4 moonVP; uniform sampler2D floorMirror,inlay; uniform float wet,flow,venue,danger; uniform vec4 relay,strike; uniform vec3 sourceXZ,spill;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','float roughnessFactor = 0.32 + min(0.37, diffuseColor.g * 0.8);')
   .replace('#include <opaque_fragment>',`
    // Compress the specular hotspot without dimming the gilded motif.
    outgoingLight=totalDiffuse+totalSpecular/(1.+totalSpecular*8.);
    float jade = smoothstep(.05,.29,diffuseColor.g - diffuseColor.r);
    outgoingLight += vec3(.04,1.1,.85) * jade * (1.0+.12*sin(flow*2.0+stone.x));
    // Dim the centre, leaving moving light around the rim. Use the same
    // surface coordinates as the shrinking collider, even in wide rooms.
    if(venue>.5){
     vec2 local=(vMapUv-.5)*2.047;
     float d=length(local);
     float phase=atan(local.y,local.x+.00001);
     float shoulder=smoothstep(.35,.91,d);
     float polish=clamp(.17+.86*diffuseColor.g,0.,1.);
     // The central crest is part of the original texture. Preserve its
     // warm metal while giving each venue a different base material.
     float crest=smoothstep(.01,.136,diffuseColor.r-diffuseColor.b);
     vec3 metal=vec3(.99,.48,.13);
     vec3 trim;
     vec3 bed;
     if(venue>2.5){
      bool hunt=venue>3.5;
      trim=hunt?vec3(.66,.36,1.):vec3(.12,.79,.92);
      bed=hunt?vec3(.39,.24,.87):vec3(.14,.46,.73);
      metal=hunt?vec3(.33,.86,.92):vec3(.45,.87,1.);
      vec2 p=stone.xz;
      float w=sin(.81*flow+p.x*1.25+p.y);
      vec2 bend=vec2(sin(p.y*1.83+w+flow*.51),cos(p.x*1.4+w-flow*.47));
      vec2 tide=sin(3.35*p+bend*1.52+flow*.47);
      float ray=1.-smoothstep(.0,.32,abs(tide.x+tide.y));
      outgoingLight*=mix(bed,vec3(.86,.95,1.),crest);
      // Cross two moving sheets of caustics over the marble. Keep
      // luminous crests broad enough to read on low-resolution screens.
      float roof=sin(p.x*.92+p.y*.46+flow*.67)*cos(p.y*1.53-.47*flow);
      float crestLight=1.-smoothstep(.0,.13,abs(roof+w*.17));
      outgoingLight+=trim*(.014+(.035+.115*shoulder)*ray+.047*crestLight);
      outgoingLight+=vec3(.019,.087,.113)*smoothstep(.39,1.,roof);
      if(hunt)outgoingLight+=vec3(.103,.018,.154)*pow(.5+.5*cos(phase*6.-flow*.51+d*13.),6.)*d;
     }else{
      bool ignition=venue>1.5;
      trim=ignition?vec3(1.,.51,.045):vec3(.035,.98,.69);
      bed=ignition?vec3(.29,.375,.63):vec3(.18,.445,.495);
      vec2 sweep=local*vec2(4.5,2.1)+vec2(.15,.43)*sin(flow*.52);
      float pool=pow(.5+.5*cos(sweep.x-sweep.y),4.);
      outgoingLight*=mix(bed,vec3(.91,.82,.67),crest);
      outgoingLight+=mix(trim,metal,smoothstep(-1.6,1.6,stone.x))*pool*shoulder*.067;
      if(ignition){
       // Radial guide lamps illuminate the outer launch rails.
       float stripe=smoothstep(.86,.99,cos(phase*28.+.47));
       float beam=pow(.5+.5*cos(flow*1.23-d*8.),5.);
       outgoingLight+=vec3(.058,.093,.22)*stripe*shoulder*beam;
       outgoingLight+=trim*(.072+.116*beam)*smoothstep(.60,.88,d);
      }else{
       float jadeVeins=.5+.5*sin(dot(stone.xz,vec2(1.37,.78))+flow*.58+cos(stone.z*.77-flow*.34));
       outgoingLight+=trim*jadeVeins*jadeVeins*(.013+.071*shoulder);
      }
     }
     vec3 die=texture2D(inlay,abs(local)).rgb;
     float glint=pow(.5+.5*cos(phase*4.-flow*.67),7.);
     float seam=smoothstep(.59,.89,d);
     float channels=pow(.5+.5*cos(phase*8.-flow*.94+d*5.),4.);
     float coils=1.-smoothstep(.59,.72,d);
     outgoingLight=mix(outgoingLight,outgoingLight*.34+bed*.015,die.b*(1.-.24*coils));
     outgoingLight=mix(outgoingLight,metal*(.065+.18*glint+.31*polish),die.r*(.36+.56*seam));
     outgoingLight=mix(outgoingLight,trim*(.22+.26*glint+.4*polish),die.g*(.25+.71*seam));
     outgoingLight+=mix(trim,metal,smoothstep(-.4,.4,sin(phase*4.)))*glint*seam*.093;
     outgoingLight+=coils*(trim*die.g*(.083+.136*channels)+metal*die.r*(.064+.052*glint));
     // A continuous boundary remains bright beneath the printed marks.
     // The danger colour is tied to the authoritative collision radius.
     trim=mix(trim,vec3(1.,.083,.022),danger);
     float weave=.64+.36*sin(phase*8.-flow*2.7);
     outgoingLight+=trim*(.055+.42*glint+.16*weave)*smoothstep(.74,1.,d);
     outgoingLight+=trim*smoothstep(.949,.99,d)*(.35+danger*.43);
     outgoingLight+=vec3(.39,.012,.008)*danger*shoulder*weave;
     if(relay.a>0.){
      // A travelling reflection blooms out from the actual collection site.
      float x=distance(stone.xz,sourceXZ.xy)-sourceXZ.z*15.;
      float pulse=1.-smoothstep(.0,1.14,abs(x));
      outgoingLight+=relay.rgb*relay.a*(pulse*(.037+.23*die.r+.54*die.g+.087*crest)+.11*die.g);
     }
    }
    if(venue<-.5){
     // Pool the warm lanterns on the high spots in the wet stone.
     vec2 edge=vec2(abs(stone.x),stone.z);
     float lamp=1.-smoothstep(.0,1.93,length((edge-vec2(4.62,-.69))*vec2(1.,.51)));
     lamp+=1.-smoothstep(.0,1.75,length((edge-vec2(3.88,-3.12))*vec2(1.,.65)));
     lamp+=.72*(1.-smoothstep(.0,1.29,length(edge-vec2(1.14,-4.58))));
     float grain=texture2D(map,vMapUv*vec2(.52,1.)+.053).r;
     float streak=abs(stone.x+.39*(grain-.2));
     float path=1.-smoothstep(.04,1.62,streak);
     float moonlight=path*path*(.44+.56*smoothstep(-1.,4.7,-stone.z));
     float fleck=.47+.61*smoothstep(.04,.31,grain);
     float shimmer=.95+.05*cos(flow*2.7+stone.z*3.);
     outgoingLight*=vec3(.69,.78,.99);
     outgoingLight+=vec3(.073,.124,.19)*moonlight*fleck;
     outgoingLight+=vec3(.41,.146,.028)*lamp*fleck*shimmer;
    }
    if(wet>0.) {
     vec4 coord=moonVP*vec4(stone,1.);
     vec2 uv=coord.xy/coord.w*.5+.5;
     float noise=texture2D(map, vMapUv * .72 + .08).r;
     vec2 f=vec2(.002,.012)*(noise-.125);
     uv+=f*3.0;
     vec4 reflected=texture2D(floorMirror,uv)*.50;
     reflected+=.25*texture2D(floorMirror,uv+vec2(.002,.006));
     reflected+=.25*texture2D(floorMirror,uv-vec2(.002,.006));
     float glint=smoothstep(.86,1.,1.-abs(stone.x+.1*sin(stone.z*24.)+noise)*.09);
     outgoingLight+=vec3(.69,.33,.09)*glint*(.018+min(.11,noise*.35));
     float fade=smoothstep(0.,.04,min(uv.x,1.-uv.x))*smoothstep(0.,.05,min(uv.y,1.-uv.y));
     outgoingLight = outgoingLight*(1.-reflected.a*.4*fade)+reflected.rgb*fade*.29;
    }
    if(strike.w>0.){
     // The ring expands from a recorded contact in metres, independent
     // of the camera zoom and the shrinking arena.
     float dist=length(stone.xz-strike.xy);
     float halo=1.-smoothstep(.0,2.24,dist);
     float ring=1.-smoothstep(.0,.48,abs(dist-.29-2.27*strike.z));
     outgoingLight+=spill*strike.w*(.41*halo*halo+.14*ring)*(.63+diffuseColor.g);
    }
    #include <opaque_fragment>
   `);
 };
 const face=mesh(root,new T.CircleGeometry(1,160),mat,0,.013,0);
 face.rotation.x=-Math.PI*.5;face.receiveShadow=true;
 const look=new T.Vector3();
 return {
  resize(w,h){rt.setSize(Math.min(720,Math.ceil(w*.62)),Math.min(460,Math.ceil(h*.62)));},
  update(renderer,scene,camera,world,t,enabled,venue,game){
   deck.value=venue==='gate'?-1:venue==='whale'?4:venue==='tank'?3:venue==='launch'?2:venue==='reef'?1:0;
   if(deck.value>0)inlay.value=engraving(venue,game?.mode||venue);
   water.value=t;mirror.value=enabled?1:0;
   danger.value=deck.value>0?1-T.MathUtils.smoothstep(root.scale.z,3.8,5.1):0;
   strike.w=0;
   if(t&&deck.value>0&&game?.impacts&&!game.over&&!game.cut&&!game.tour){
    for(let i=game.impacts.length-1;i>=0;i--){
     const hit=game.impacts[i],age=(game.frame-hit.at)/12;
     if(age>=1)break;
     const block=hit.kind==='parry'||hit.kind==='block'||hit.kind==='break';
     if(age<0||hit.y>2.2||(!block&&hit.kind!=='hit'))continue;
     const gain=hit.move===5?1.32:(hit.move===4||hit.precision) ? .94:.48;
     strike.set(hit.x,hit.z,age,gain*(1-age)**2/(1+hit.y*hit.y));
     if(block)spill.set(.16,.78,1);
     else if(hit.precision)spill.set(1,.63,.1);
     else if(hit.move===5)spill.set(.97,.36,.15);
     else spill.set(.15,.83,.85);
     break;
    }
   }
   if(!enabled)return;
   reflect.projectionMatrix.copy(camera.projectionMatrix);
   reflect.position.copy(camera.position);reflect.position.y=.026-reflect.position.y;
   camera.getWorldDirection(look);look.y=-look.y;reflect.lookAt(look.add(reflect.position));
   reflect.updateMatrixWorld();vp.multiplyMatrices(reflect.projectionMatrix,reflect.matrixWorldInverse);
   world.visible=false;renderer.shadowMap.autoUpdate=false;
   renderer.setRenderTarget(rt);
   try{renderer.render(scene,reflect);}
   finally{renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=true;world.visible=true;}
  }
 };
}
function lanterns(world){
 const lamps=group(world);
 const flame=new T.CylinderGeometry(.144,.115,.427,8),cap=new T.CylinderGeometry(.109,.313,.165,4);
 const silk=enamel('lantern-paper',256,96,(ctx,w,h)=>{
  const fire=ctx.createLinearGradient(0,0,0,h);
  for(const [s,c] of [[0,'#e56a13'],[.15,'#ffb93d'],[.51,'#fffada'],[.67,'#fffce5'],[.91,'#ffac34'],[1,'#d94f16']])fire.addColorStop(s,c);
  ctx.fillStyle=fire;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#be5a163f';
  for(let i=0;i<8;i++)ctx.fillRect(32*i,0,2,h);
  ctx.fillStyle='#8c311827';
  for(let i=0;i<9;i++)ctx.fillRect(0,i*12,w,2);
 });
 const finial=new T.OctahedronGeometry(.086);
 const parts=[];
 for(const a of [-1,1]){
  let last;
  for(const [x,z,height,scale] of [[1.14,-4.58,.65,.76],[3.88,-3.12,.91,1],[4.62,-.69,1.17,1.24]]){
   const point=new T.Vector3(x*a,height*.38,z);
   if(last){
    for(let n=0;n<12;n++){
     const pos=t=>new T.Vector3().lerpVectors(last,point,t).addScaledVector(Y,-Math.sin(Math.PI*t)*.207);
     line(lamps,iron,pos(n/12),pos((n+1)/12));
     if(n%2)mesh(lamps,cube,brass,...pos(n/12).toArray(),.049,.076,.031).rotation.y=a*-.44;
    }
   }
   last=point;
   const l=group(lamps);l.position.set(a*x,height,z);l.scale.setScalar(scale);l.rotation.y=a*.27;
   mesh(l,cube,iron,0,-1.34,0,.225,2.4,.225);
   mesh(l,cube,brass,0,-.418,0,.285,.06,.285);
   mesh(l,cube,iron,0,-.319,0,.414,.126,.414);
   mesh(l,cube,brass,0,-.229,0,.448,.05,.448);
   mesh(l,flame,silk,0,0,0);
   // Pierced metal collars, filigree on the roof and a hanging amber.
   for(const k of [-1,1]){
    mesh(l,cube,brass,0,.136*k,0,.319,.014,.319);
    mesh(l,cube,brass,0,-.726+k*.151,0,.247,.037,.247);
    mesh(l,cube,brass,0,-.73,k*.113,.037,.449,.019);
    mesh(l,cube,brass,.112*k,-.73,0,.019,.449,.037);
   }
   mesh(l,cube,hot,0,-.716,.117,.059,.059,.021).rotation.z=Math.PI/4;
   for(const u of [-1,1])for(const v of [-1,1])mesh(l,cube,iron,.15*u,0,.15*v,.034,.45,.034);
   mesh(l,cap,iron,0,.299,0).rotation.y=.7854;
   mesh(l,cap,brass,0,.228,0,1.063,.17,1.063).rotation.y=.7854;
   mesh(l,cube,brass,0,.379,0,.139,.034,.139).rotation.y=Math.PI/4;
   mesh(l,finial,hot,0,.463,0,.64,1.08,.64);
   parts.push(glow(l,0xff8424,2.01,0,0,.22,.85));
  }
 }
 // Fixed props share one instance buffer per geometry/material pair.
 const batches=new Map();lamps.updateMatrixWorld(true);
 lamps.traverse(m=>{
  if(!m.isMesh)return;
  const key=m.material.id+'/'+m.geometry.id;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(m);
 });
 for(const instances of batches.values()){
  if(instances.length<2)continue;
  const batch=new T.InstancedMesh(instances[0].geometry,instances[0].material,instances.length);
  instances.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);m.removeFromParent();});
  lamps.add(batch);
 }
 return {lamps,parts};
}
function wind(world){
 const count=82;
 const shape=new T.SphereGeometry(1,8,6),p=shape.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  p.setXYZ(i,x*(1+.29*y),y-.17*Math.exp(-32*x*x)*Math.max(y,0),z*.088+x*x*.48);
 }
 shape.computeVertexNormals();
 const petals=new T.InstancedMesh(shape,new T.MeshStandardMaterial({roughness:.63,emissive:0xfd4371,emissiveIntensity:.23,side:T.DoubleSide}),count);
 const m=new T.Object3D();petals.frustumCulled=false;world.add(petals);
 for(let i=0;i<count;i++)petals.setColorAt(i,new T.Color(i%3?0xff94af:0xffced1));
 const points=new T.BufferGeometry(),dots=[];
 for(let i=0;i<530;i++)dots.push(Math.sin(i*9.73)*12,Math.cos(i*.378)*6,Math.sin(i*.414)*7-5);
 points.setAttribute('position',new T.Float32BufferAttribute(dots,3));
 const dust=new T.Points(points,new T.PointsMaterial({color:'#ffbb57',map:halo,blending:T.AdditiveBlending,size:.13,transparent:true,depthWrite:false}));world.add(dust);
 return (t,mode)=>{
  dust.rotation.y=t*.021;dust.position.y=.47*Math.sin(t*.64);
  petals.visible=mode!=='reef';
  if(!petals.visible)return;
  for(let i=0;i<count;i++){
   const k=i*95.126,z=Math.sin(k)*6-3,size=(i%7===0?1.27:.66)*(.027+.01*Math.cos(i));
   m.position.set((k+t*(.74+.28*Math.sin(i)))%17-8.5,5.6-(k+t*.52)%6+.21*Math.sin(t*2.1+i),z+.22*Math.sin(t+i));
   m.rotation.set(k+t*1.1,i+t*.943,t*1.3+k);m.scale.set(size,size*1.58,size);
   m.updateMatrix();petals.setMatrixAt(i,m.matrix);
  }
  petals.instanceMatrix.needsUpdate=true;
 };
}
// Floating anchors below the shrinking reef. Rings and crystals share the
// stage radius so the marked rim always coincides with the play boundary.
function anchors(world){
 const groupRoot=group(world);
 const quartz=new T.OctahedronGeometry(1);
 const facets=new T.MeshStandardMaterial({color:0x1dbf91,metalness:.45,roughness:.16,flatShading:true,emissive:0x0cf08b,emissiveIntensity:.3});
 const gems=new T.InstancedMesh(quartz,facets,36),sockets=new T.InstancedMesh(quartz,brass,12);
 const lamp=new T.InstancedMesh(quartz,mint,12);
 groupRoot.add(gems,sockets,lamp);
 const d=new T.Object3D();
 for(const a of [gems,sockets,lamp])a.frustumCulled=false;
 const place=(items,i,x,y,z,w,h,angle,tilt)=>{
  d.position.set(x,y,z);d.rotation.set(0,angle,tilt,'YXZ');d.scale.set(w,h,w);
  d.updateMatrix();items.setMatrixAt(i,d.matrix);
 };
 return (t,r,reef,stretch,venue)=>{
  groupRoot.visible=reef;if(!reef)return;
  groupRoot.scale.x=stretch;
  facets.color.setHex(venue==='tank'?0x128feb:venue==='launch'?0xfe6022:0x1dbf91);
  facets.emissive.setHex(venue==='tank'?0x0ae7ff:venue==='launch'?0xff8e15:0x0cf08b);
  for(let i=0;i<12;i++){
   const k=i*Math.PI/6+.2618,a=k+t*.012,x=Math.sin(a),z=Math.cos(a),e=r+.281;
   const y=-.334+.09*Math.sin(t*1.7+i*.917);
   place(sockets,i,e*x,y,e*z,.338,.427,a+.785,.08);
   place(lamp,i,e*x,y+.246,e*z,.167,.279,a+t,.012);
   for(let j=0;j<3;j++){
    const u=(j-1)*.172;
    place(gems,i*3+j,e*x+z*u,y-.222,e*z-x*u,j===1 ? .232:.16,(j===1 ? .864:.531)+.154*Math.cos(i+j),a+t*.23,u*1.062);
   }
  }
  for(const a of [gems,sockets,lamp])a.instanceMatrix.needsUpdate=true;
 };
}
// A world-space layer behind the fighters and in front of the scenery.
// Drifting humidity catches the backlight in the hollows. The centre
// stays cool and quiet so a raised platform still has a crisp outline.
function vapour(parent,pulse){
 const side=64,pixels=new Uint8Array(side*side);
 let seed=2179;
 for(let i=0;i<pixels.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  pixels[i]=seed>>>24;
 }
 const noise=new T.DataTexture(pixels,side,side,T.RedFormat);
 noise.wrapS=noise.wrapT=T.RepeatWrapping;
 noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true;
 const u={drift:{value:0},fog:{value:new T.Color()},sun:{value:new T.Color()},
  gate:{value:0},deep:{value:0},vapourMap:{value:noise},relay:{value:pulse}};
 const curtain=new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 uv0;
   void main(){
    uv0=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D vapourMap;
   uniform float drift,gate,deep;
   uniform vec4 relay;
   uniform vec3 fog,sun;
   varying vec2 uv0;
   void main(){
    vec2 p=uv0*vec2(60.,40.)*mix(1.,2.,gate);
    // Opposed currents. The nearest mist skims the foot of the stairs.
    vec2 q=vec2(p.x*.0054-drift*.0018,p.y*.031+drift*.0013);
    float billow=texture2D(vapourMap,q).r*.58+texture2D(vapourMap,q*2.15+vec2(.004*drift,.0)).r*.29;
    billow+=texture2D(vapourMap,q*4.43).r*.13;
    float foot=p.y-.82+1.79*(billow-.5);
    float bank=1.-smoothstep(.0,2.4+deep*3.,abs(foot));
    float angle=(p.x+.12*sin(drift*.28))/(19.-min(12.,p.y));
    float bands=texture2D(vapourMap,vec2(angle*.57+.007*sin(drift*.18),.81)).r;
    float shaft=.62*bands+.38*texture2D(vapourMap,vec2(angle*1.74+.006*cos(drift*.3),.4)).r;
    float arc=1.-smoothstep(.18,.84,abs(angle));
    float sunbeam=arc*smoothstep(.22,.91,shaft)*smoothstep(-2.,6.,p.y);
    float shine=gate*exp(-.10*p.x*p.x-.21*(p.y-2.1)*(p.y-2.1))*.81;
    float outer=1.-smoothstep(.27,.5,max(abs(uv0.x),abs(uv0.y)));
    vec3 glow=mix(sun,relay.rgb,.26*relay.a);
    float density=mix(.28,.044,gate)+bank*(.115+.22*billow);
    float light=shine+sunbeam*mix(.31+.19*deep,.74,gate);
    vec3 color=mix(fog,glow,light);
    gl_FragColor=vec4(color,outer*(density+light*.37));
    #include <colorspace_fragment>
   }`
 });
 const sheet=mesh(parent,new T.PlaneGeometry(1,1),curtain,0,0,0,60,40,1);
 sheet.renderOrder=-3;
 return (t,camera,mode,venue,skyline,r,stretch)=>{
  const gate=mode==='duel';
  sheet.visible=gate||mode==='reef';
  if(!sheet.visible)return;
  const sea=venue==='tank'||venue==='whale',red=venue==='rugfall';
  const bearing=gate?0:Math.atan2(camera.position.x,camera.position.z);
  const x=Math.sin(bearing),z=Math.cos(bearing);
  const range=gate?5.4:skyline?5.7:r*Math.hypot(stretch*x,z)+.75;
  sheet.position.set(-x*range,0,-z*range);sheet.rotation.y=bearing;
  u.gate.value=gate?1:0;u.deep.value=sea?1:0;u.drift.value=t;
  u.fog.value.setHex(gate?0x6989b7:sea?0x05305b:red?0x260d3b:0x0b243b);
  u.sun.value.setHex(gate?0xffd791:sea?0x46efff:red?0xff969f:venue==='reef'?0x71ffcc:0xffcc66);
 };
}
// Silhouettes float in actual depth behind the sakura trees. The
// distant sparks, carved lantern ribs and their halos share one draw.
// A small subset of the same motes catches the light in other venues.
function wishLights(parent){
 const g=new T.InstancedBufferGeometry().copy(labelQuad),scales=[];
 for(let i=0;i<136;i++)scales.push((i*.75487766+.031)%1,(i*.56984029+.293)%1,(i*.417131+.09)%1,i);
 g.setAttribute('spark',new T.InstancedBufferAttribute(new Float32Array(scales),4));
 const u={drift:{value:0},festival:{value:0},accent:{value:new T.Color()},cool:{value:0}};
 const mat=new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec4 spark;
   uniform float drift,festival,cool;
   varying vec2 uv0;
   varying float lamp,life;
   void main(){
    float n=spark.w;
    lamp=n<18.?festival:0.;
    float z=-5.8-7.*spark.x;
    float t=drift*(.014+.009*spark.x);
    float h=fract(spark.y+t);
    float bob=.28*sin(spark.y*20.+drift*.51);
    float x=(mod(n,2.)<.5?-1.:1.)*(1.9+spark.z*9.)+bob;
    float y=h*8.-2.4;
    if(lamp<.5){
     x=27.*spark.z-13.5+.69*sin(n+t*15.);
     y=h*18.-6.+bob;
     z+=1.2;
    }
    vec4 center=modelViewMatrix*vec4(x,y,z,1.);
    float tilt=lamp*.21*sin(n*3.+drift*.88);
    mat2 roll=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
    float size=mix(.153+.11*spark.x+.077*cool,1.66+.89*spark.z,lamp);
    center.xy+=size*(roll*position.xy);
    life=smoothstep(.0,.13,h)*(1.-smoothstep(.76,1.,h));
    life*=mix(.68+.31*sin(drift*2.7+n),.91+.09*sin(drift*3.+n),lamp);
    gl_Position=projectionMatrix*center;
    uv0=uv*2.-1.;
   }`,
  fragmentShader:`
   varying vec2 uv0;
   varying float lamp,life;
   uniform vec3 accent;
   uniform float cool;
   void main(){
    float r=dot(uv0,uv0);
    float light=exp(-6.*r);
    vec3 rgb=accent;
    float a=light*.34+exp(-32.*r)*.69;
    if(lamp>.5){
     vec2 local=uv0*vec2(8.7,6.1);
     float d=max(abs(local.x)*(1.-.072*local.y)+.16*local.y*local.y,abs(local.y));
     float paper=1.-smoothstep(.91,1.07,d);
     float rib=.87+.13*cos(local.x*8.);
     float flame=exp(-2.7*dot(local+vec2(.0,.48),local+vec2(.0,.48)));
     vec3 parchment=mix(vec3(1.,.092,.022),vec3(1.,.61,.12),.51-.49*local.y)*rib;
     rgb=mix(vec3(1.,.258,.035),parchment+flame*vec3(.11,.64,.31),paper);
     a=max(paper,.32*light+.44*exp(-16.*r));
    }else{
     float ring=1.-smoothstep(.0,.14,abs(r-.27));
     a=mix(a,.22*light+.36*ring,cool);
    }
    gl_FragColor=vec4(rgb,a*life);
    #include <colorspace_fragment>
   }`
 });
 const dots=mesh(parent,g,mat,0,0,0);dots.frustumCulled=false;dots.renderOrder=-2;
 return (t,camera,mode,venue,quality)=>{
  const gate=mode==='duel',sea=venue==='tank'||venue==='whale';
  dots.visible=gate||mode==='reef';
  if(!dots.visible)return;
  g.instanceCount=quality?136:84;
  dots.rotation.y=gate?0:Math.atan2(camera.position.x,camera.position.z);
  u.festival.value=gate?1:0;u.cool.value=sea?1:0;u.drift.value=t;
  u.accent.value.setHex(sea?0x71fffb:venue==='rugfall'?0xff70bc:0xffcb70);
 };
}
// Wind-driven confetti at the rim or a trail of bubbles below the reef.
// Two instanced draws. Keep effects outside the collision area.
function atmosphere(parent){
 const groupRoot=group(parent),dummy=new T.Object3D();
 const flakes=new T.InstancedMesh(cube,new T.MeshBasicMaterial({toneMapped:false}),108);
 const pearls=new T.InstancedMesh(new T.SphereGeometry(1,10,8),
  new T.MeshPhongMaterial({color:0x77edff,specular:0xffffff,shininess:62,reflectivity:.7,
    transparent:true,opacity:.36,depthWrite:false}),108);
 for(let i=0;i<flakes.count;i++)flakes.setColorAt(i,new T.Color([0xffdb55,0xff7843,0xfb3c9c,0x86ff9e][i%4]));
 for(const part of [pearls,flakes]){part.frustumCulled=false;groupRoot.add(part);}
 return (t,venue)=>{
  const sea=venue==='tank';
  groupRoot.visible=sea||venue==='launch';
  if(!groupRoot.visible)return;
  pearls.visible=sea;flakes.visible=!sea;
  const particles=sea?pearls:flakes;
  for(let i=0;i<particles.count;i++){
   const k=i*47.4318,x=(i%2?1:-1)*(10.5+Math.cos(k)*2.1),f=(i*.417+t*(.07+.02*Math.sin(k)))%1;
   const size=(.07+.05*Math.sin(k*4))*Math.sin(f*Math.PI);
   dummy.position.set(x+Math.sin(k+f*10)*.47,sea?f*13-6:8-f*13,Math.sin(k*5)*5-1.6);
   dummy.rotation.set(t*3+k,t+k*2,k+t*4);
   dummy.scale.set(size,sea?size:size*.44,sea?size:.009);
   dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix);
  }
  particles.instanceMatrix.needsUpdate=true;
 };
}
// Printed enamel in the world. The hood, axolotl gills and eye highlights
// stay readable at small sizes. No extra image request or per-frame raster.
const labelQuad=new T.PlaneGeometry(1,1),printCache=new Map();
export function enamel(key,w,h,draw){
 if(printCache.has(key))return printCache.get(key);
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');draw(ctx,w,h);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false,alphaTest:.39,side:T.DoubleSide});
 printCache.set(key,mat);return mat;
}
export function crest(ctx,x,y,r){
 ctx.save();ctx.translate(x,y);ctx.scale(r/100,r/100);
 const line='#070f18',lime='#bcff39';
 ctx.lineCap=ctx.lineJoin='round';
 const fill=(shape,color,border=line,w=4)=>{
  ctx.fillStyle=color;ctx.fill(shape);
  if(w){ctx.strokeStyle=border;ctx.lineWidth=w;ctx.stroke(shape);}
 };
 const egg=(x,y,w,h,c,b,t,a=0)=>{
  const p=new Path2D();p.ellipse(x,y,w,h,a,0,tau);fill(p,c,b,t);
 };
 fill(new Path2D('M-80 46 Q-91 -86 -5 -94 Q56 -96 78 2 L84 48 Q13 111 -80 46Z'),line,lime,7);
 egg(0,19,73,61,'#233342');
 for(const s of [-1,1]){
  ctx.save();ctx.scale(s,1);
  for(let i=0;i<3;i++){
   ctx.save();ctx.translate(48,16);ctx.rotate(i*.55-.49);
   fill(new Path2D('M-2 -10 L15 -18 Q45 -18 66 -39 L62 -21 L73 -26 Q66 8 24 11 L-5 17Z'),'#ff719b',line,5);
   fill(new Path2D('M1 -4 Q35 -5 54 -18 Q47 -4 9 10Z'),'#ffc1ba',line,0);
   ctx.restore();
  }
  ctx.restore();
 }
 egg(0,18,67,48,'#fff0c7',line,6);
 for(const s of [-1,1]){
  egg(s*33,16,16,21,line);
  egg(s*33,22,10,11,'#07cc8c',line,0);
  egg(s*32,15,7,10,line,line,0);
  egg(s*30-3,8,5,6,'#ffffff',line,0);
  egg(s*47,36,9,4,'#ff95a8',line,0);
 }
 ctx.strokeStyle=line;ctx.lineWidth=5;ctx.stroke(new Path2D('M-12 33 Q0 46 12 33'));
 ctx.restore();
}
export const mascot=()=>enamel('hood',384,256,c=>crest(c,192,132,124));
export function badge(parent,w,x,y,z){
 return mesh(parent,labelQuad,mascot(),x,y,z,w,w/1.5,1);
}
function pitLane(stage){
 // The two inlaid lanes scale with the ring even during sudden death.
 const art=enamel('pit-lane',1536,1536,(c,w,h)=>{
  c.translate(w/2,h/2);
  const arc=(r,angle,len,color,width)=>{
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,angle-len,angle+len);c.stroke();
  };
  for(let j=0;j<2;j++){
   c.rotate(Math.PI);
   arc(703,Math.PI/2,.84,'#091725',71);
   arc(744,Math.PI/2,.85,'#aeff36',5);
   arc(666,Math.PI/2,.83,'#758888',4);
   for(const side of [-1,1]){
    for(let i=0;i<22;i++){
     c.save();c.rotate(side*(.284+i*.024));
     c.fillStyle=i%6===0?'#64dfc7':i<4?'#b8ff44':'#30515d';
     c.transform(1,0,side*.37,1,-side*260,0);
     c.fillRect(-4,684,9,38);c.restore();
    }
   }
   c.save();c.translate(0,704);if(!j)c.rotate(Math.PI);c.scale(.71,1);crest(c,-114,2,47);
   c.font='italic 1000 88px Arial';c.fillStyle='#beff48';c.fillText('AXO',-41,31);
   c.restore();
  }
 });
 const print=mesh(stage,labelQuad,art,0,.022,0,2,2,1);print.rotation.x=-Math.PI*.5;
 return print;
}
// Moon Gate's tournament banners hang in the wings so the fighters and
// the sightline up the steps stay clear.
function gateFlags(root){
 const flag=enamel('gate-flag',256,512,c=>{
  const sky=c.createLinearGradient(0,0,0,504);
  sky.addColorStop(0,'#162631');sky.addColorStop(.58,'#081622');sky.addColorStop(1,'#185c5a');
  c.fillStyle=sky;c.fill(new Path2D('M0 0H256V508L128 449L0 508Z'));
  c.strokeStyle='#76ffff53';c.lineWidth=2;
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   c.beginPath();c.arc(36+j*61,430,27-6*i,Math.PI,tau);c.stroke();
  }
  c.strokeStyle='#c2fb55';c.lineWidth=8;
  c.stroke(new Path2D('M11 0V490L128 433L245 490V0 M11 38H245'));
  crest(c,128,165,94);
  c.fillStyle='#bcff47';c.font='italic 1000 77px Arial';c.textAlign='center';c.fillText('AXO',128,317);
  for(let i=0;i<3;i++){
   c.save();c.translate(88+i*40,361);c.rotate(Math.PI/4);
   c.fillStyle=i===1?'#ff84a9':'#ffce67';c.fillRect(-10,-10,20,20);c.restore();
  }
 });
 const groupRoot=group(root),clock={value:0};
 const silk=flag.clone(),cloth=new T.PlaneGeometry(1,1,16,19);
 silk.onBeforeCompile=shader=>{
  shader.uniforms.wind=clock;
  shader.vertexShader='uniform float wind; varying float strand;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float freeEdge=1.-uv.y;
   float breeze=uv.x*9.+modelMatrix[3].x-1.6*wind+freeEdge*4.;
   float ripple=sin(breeze)+.21*cos(breeze*2.7+.61*wind);
   transformed.z+=freeEdge*(.127*ripple+.157*sin(wind*1.6+uv.y*3.1));
   transformed.x+=.048*freeEdge*cos(wind*1.36+freeEdge*2.6);
   transformed.y+=.016*freeEdge*ripple;
   strand=.75+.21*cos(breeze)+.06*sin(breeze*2.7);
  `);
  shader.fragmentShader='varying float strand;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight*=strand;
   #include <opaque_fragment>
  `);
 };
 for(const s of [-1,1]){
  const rail=group(groupRoot);rail.position.set(s*5.38,2.97,-4.32);rail.rotation.y=-s*.32;
  mesh(rail,cube,brass,0,.04,0,1.58,.089,.092);
  mesh(rail,cube,hot,0,.055,.048,1.48,.013,.012);
  mesh(rail,cloth,silk,0,-1.16,0,1.16,2.32,1);
 }
 return (t,duel)=>{groupRoot.visible=duel;clock.value=t;};
}
// Lights react to authoritative timestamps. No local timers survive a
// rematch, and the flash never appears during a replay or reduced motion.
const ink=new T.Color();
function relayLight(g,t,pulse,origin){
 pulse.set(0,0,0,0);
 if(!t||!g||g.frame<0||g.over||g.cut||g.tour)return;
 const f=g.frame,v=g.vault,s=g.sky,w=g.hunt?.wave,d=g.field?.lastPickup;
 let age=-1,x=0,z=0,c=0xffd469;
 if(v&&f-v.scored<33){
  age=f-v.scored;c=v.by?0xff72ac:0x5effab;
 }else if(s?.ball&&f-s.ball.goal<33){
  age=f-s.ball.goal;c=0xffc33a;
 }else if(w&&f>=w.at){
  age=f-w.at;x=w.x;z=w.z;c=0x65ceff;
 }else if(d&&powers[d.kind]&&f-d.at<33){
  age=f-d.at;x=d.x;z=d.z;c=powers[d.kind].color;
 }
 if(!(age>=0&&age<33))return;
 ink.set(c);
 pulse.set(ink.r,ink.g,ink.b,Math.min(1,age*.17)*(1-T.MathUtils.smoothstep(age,7,33)));
 origin.set(x,z,age/33);
}
export function temple(scene){
 const pulse=new T.Vector4(0,0,0,0),origin=new T.Vector3();
 const world=group(scene),stage=group(world),stone=wetStone(stage,pulse,origin);
 mesh(stage,cylinder,iron,0,-.098,0,1,.215,1);
 mesh(stage,cylinder,brass,0,-.028,0,1.002,.012,1.002);
 mesh(stage,cylinder,brass,0,-.115,0,1.004,.012,1.004);
 mesh(stage,cylinder,mint,0,-.068,0,1.003,.009,1.003);
 const rim=mesh(stage,new T.TorusGeometry(1,.0065,6,144),light(0x99ffe0),0,.017,0);rim.rotation.x=Math.PI/2;
 const lane=pitLane(stage),flags=gateFlags(world),mist=vapour(world,pulse),wishes=wishLights(world);
 const {lamps,parts}=lanterns(world),gust=wind(world),drift=anchors(world),ambient=atmosphere(world),horizon=surroundings(world);
 return {world,resize:stone.resize,frame(renderer,camera,mode,radius,t,reflections,stretch=1,venue,skyline=false,game=null){
  const duel=mode==='duel',reef=mode==='reef';
  const r=reef?radius:duel?4.7:1.75;
  relayLight(game,t,pulse,origin);
  horizon(mode,venue,r,stretch,camera,t,skyline,pulse);
  const finish=venue;
  if(venue==='whale')venue='tank';
  stage.visible=!skyline;lane.visible=reef;flags(t,duel);
  mist(t,camera,mode,finish,skyline,r,stretch);
  wishes(t,camera,mode,finish,reflections);
  stage.scale.set(r*stretch,1,r);
  rim.visible=reef;rim.material.color.setHex(radius<4.2?0xff6253:venue==='launch'?0xffc763:venue==='tank'?0x75edff:0x73ffe0);
  lamps.visible=duel;parts.forEach((s,i)=>s.material.opacity=.86+.094*Math.sin(t*3+i*8));
  gust(t,mode);drift(t,r,reef&&!skyline,stretch,venue);ambient(t,reef?venue:null);
  stone.update(renderer,scene,camera,world,t,duel&&reflections,skyline?null:duel?'gate':finish,game);
 }};
}
