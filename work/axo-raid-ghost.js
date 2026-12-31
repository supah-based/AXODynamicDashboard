(function axoRaidOS(){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const motion=document.getElementById('motion');
 const clock=document.getElementById('utc');
 const pref='axo.raids.motion';
 let paused=false;
 try{paused=localStorage.getItem(pref)==='paused';}catch{}
 const playing=()=>!reduce.matches&&!paused;
 const instances=new Set();
 const updateClock=()=>{if(clock&&!document.hidden)clock.textContent=new Date().toISOString().slice(11,19)+' UTC';};
 updateClock();setInterval(updateClock,1000);
 // Use a fixed rendering budget independent of the display's pixel ratio.
 // Sample the alpha channel once per pose. These points are where code lands.
 const poses=new Map(),glyphs='0101{}<>/+=#$;OXA*';
 function constellation(img,scene){
  if(poses.has(scene))return poses.get(scene);
  const c=document.createElement('canvas'),points=[];
  c.width=156;c.height=104;
  const g=c.getContext('2d');
  if(!g)return points;
  g.drawImage(img,0,0,c.width,c.height);
  const rgba=g.getImageData(0,0,c.width,c.height).data;
  for(let i=0;i<rgba.length;i+=4){
   if(rgba[i+3]<115)continue;
   const x=(i/4%156)*5,y=Math.floor(i/624)*5;
   const edge=rgba[i+3]<224||rgba[i+11]<110||rgba[i-9]<110||rgba[i+1251]<110;
   if(!edge&&Math.random()>.25)continue;
   const strand=scene==='rally'?x/780:scene==='scribe'?1-x/780:1-y/520;
   const d=(1-strand)*.60+Math.random()*.12;
   points.push({x,y,edge,d,phase:Math.random()*6.28,travel:60+Math.random()*250,
    shade:rgba[i+1]>164?'#fe84c3':rgba[i]<165?'#9c1260':'#f30072',mark:glyphs[i/4%glyphs.length]});
  }
  poses.set(scene,points);return points;
 }
 // A shallow relief built from the three poses. Coordinates are in the
 // 780 x 520 projection, independent of canvas CSS size and device scale.
 const poses3D={
  dispatch:{head:[326,162],eyes:[[311,199],[408,171]],hand:[558,246,105,73],prop:[642,100,110,49]},
  rally:{head:[417,150],eyes:[[365,169]],hand:[553,285,75,64],prop:[179,227,133,98]},
  scribe:{head:[389,166],eyes:[[377,208],[474,226]],hand:[381,356,83,60],prop:[534,392,129,54]}
 };
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const fields=new Map();
 function shell(x,y,cx,cy,rx,ry){
  return Math.sqrt(Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2));
 }
 function depthAt(pose,x,y){
  const [cx,cy]=pose.head;
  const hood=shell(x,y,cx,cy,183,148);
  const face=shell(x,y,cx+8,cy+43,132,99);
  const body=shell(x,y,cx,351,222,193);
  const gills=shell(x,y,cx,108,243,156);
  const eye=pose.eyes.reduce((max,[u,v])=>Math.max(max,shell(x,y,u,v,26,26)),0);
  return Math.max(50*body,32*gills,88*hood+32*face+12*eye,
   164*shell(x,y,...pose.hand),138*shell(x,y,...pose.prop))-50;
 }
 function hologram(img,scene){
  if(fields.has(scene))return fields.get(scene);
  const pose=poses3D[scene];
  if(!pose)return;
  const light=document.createElement('canvas');
  light.width=780;light.height=520;
  const g=light.getContext('2d');
  if(!g)return;
  g.drawImage(img,0,0,780,520);
  const map=g.getImageData(0,0,780,520),pixels=map.data;
  const cells=[],field=[];
  // Sample once per pose. Sort the fragments back-to-front, then store
  // their coordinates and light in a flat buffer for the projection loop.
  for(let y=0;y<520;y+=2)for(let x=0;x<780;x+=2){
   const i=(780*y+x)*4;
   if(pixels[i+3]<45)continue;
   const z=depthAt(pose,x,y),level=(pixels[i]+2*pixels[i+1]+pixels[i+2])*.25;
   const edge=pixels[i+3]<215||pixels[i-13]<60||pixels[i+19]<60||pixels[i-12477]<60||pixels[i+12483]<60;
   const seed=Math.random(),spark=edge?75:seed>.976?40:0;
   const r=Math.min(255,pixels[i]*.95+level*.05+spark);
   const v=Math.min(255,pixels[i+1]*.91+level*.045+spark*.8);
   const b=Math.min(255,pixels[i+2]*.74+level*.35+25+spark);
   const ink=(r|0)|((v|0)<<8)|((b|0)<<16);
   field.push([x,y,z,seed,ink,pixels[i+3]]);
   if(level<40||x%6||y%8)continue;
   const lane=x/6;
   cells.push({x,y,z,lane,offset:Math.sin(lane*13.8),seed,value:level/255,edge,
    speed:45+100*seed+Math.sin(lane*13.8)*25,depth:Math.sin(seed*15),
    ink:level>204?0:level>140?1:seed<.12?2:3});
  }
  field.sort((a,b)=>a[2]-b[2]);
  const vertices=new Float32Array(field.length*6);
  field.forEach((v,i)=>vertices.set(v,i*6));
  const source={light,g,map,colors:new Uint32Array(pixels.buffer),cells,vertices};
  fields.set(scene,source);
  return source;
 }
 const bright=['#fff5fb','#ff87cc','#63faff','#ff3296'];
 const deep=['#9d095f','#e11682','#008599','#772279'];
 // The rings and the text helix share a 3D orbit. Their rear arcs pass
 // behind the light field. Front arcs pass over the disintegrating edge.
 function orbit(ctx,seconds,front,night,turn,split){
  ctx.save();
  ctx.translate(390+turn*48,463);
  ctx.rotate(turn*.12);
  const colors=night?bright:deep;
  const half=front?0:Math.PI;
  if(!front){
   const glow=ctx.createRadialGradient(0,0,0,0,0,344);
   glow.addColorStop(0,night?'#ff8bdfb5':'#ffb1d897');
   glow.addColorStop(.55,'#ff289650');
   glow.addColorStop(1,'#ff318300');
   ctx.save();ctx.scale(1,.29);ctx.fillStyle=glow;ctx.fillRect(-345,-345,690,690);ctx.restore();
  }
  for(let r=0;r<4;r++){
   ctx.setLineDash(r===0?[2,6]:r===2?[54,13,121,7]:[]);
   ctx.lineDashOffset=(r%2?1:-1)*seconds*(25+16*r);
   ctx.lineWidth=r===0?3:1.55;ctx.strokeStyle=colors[r===2&&night?2:3];
   ctx.globalAlpha=(front ? .7 : .45)-r*.08;
   ctx.beginPath();ctx.ellipse(0,12-r*8,330-r*17,41-r*3,0,half,half+Math.PI);ctx.stroke();
  }
  ctx.setLineDash([]);
  // Two travelling highlights catch the rim as the helix tilts through
  // the projector. Break the line before it crosses the face.
  for(let n=0;n<2;n++){
   const shift=seconds*(n?-.62:.49)+n*3.1;
   ctx.beginPath();
   for(let j=0;j<=104;j++){
    const a=half+Math.PI*j/104;
    const x=(346-n*25)*Math.cos(a);
    const y=-54+56*Math.sin(a)+Math.sin(a*2+shift)*(n?59:38);
    if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.lineWidth=n?1.1:1.75;
   ctx.setLineDash(n?[8,4,2,6]:[145,28,2,9]);
   ctx.lineDashOffset=shift*155;
   ctx.strokeStyle=night?(n?'#ffc9fc':'#ff57c1'):'#f71583';
   ctx.globalAlpha=front ? .76 : .39;ctx.stroke();
  }
  ctx.setLineDash([]);
  const tape='AXO / '+(front?'RAIDS':'SIGNAL')+'  0011  /  ';
  ctx.font='600 12px monospace';
  for(let i=0;i<176;i++){
   const a=seconds*.81+i*.0357,depth=Math.sin(a);
   if((depth>0)!==front)continue;
   const h=Math.sin(a*2-seconds*.86);
   const x=(329+h*14)*Math.cos(a);
   const y=-78+depth*47+h*25+Math.cos(a+seconds)*12;
   ctx.globalAlpha=(.37+.4*Math.abs(depth))*(front ? .82 : 1);
   ctx.fillStyle=colors[i%8===0&&night?2:i%3===0?0:3];
   if(i%3===0)ctx.fillText(tape[(i/3)%tape.length],x,y);
   else ctx.fillRect(x,y+5,3,2);
  }
  // Satellite packets fly on inclined paths at different depths.
  for(let i=0;i<30;i++){
   const a=i*2.39+seconds*(.18+(i%7)*.034),z=Math.sin(a);
   if((z>=0)!==front)continue;
   const x=(336+(i%4)*13)*Math.cos(a),y=-189+z*85+155*Math.sin(i*37)+x*(i%2?.13:-.13);
   if(front&&Math.abs(x)<239&&y<-110)continue;
   const size=3+(z+1)*1.5;
   ctx.globalAlpha=.6+.24*z+.08*split;
   ctx.fillStyle=colors[i%3===0?2:3];
   ctx.fillRect(x,y,size,size);
   ctx.fillRect(x-size*2,y+2,1.3*size,1.1);
  }
  ctx.restore();
 }
 function project(ctx,source,seconds,split,night,lens,sourceMode,stage){
  const {light,g,map,cells,vertices,colors:buf}=source;
  const colors=night?bright:deep;
  const yaw=.065*Math.sin(seconds*1.35)+lens.yaw;
  const tilt=.04*Math.cos(seconds*1.2)+lens.pitch;
  const lift=5*Math.sin(seconds*1.72),sweep=(seconds*99)%680-75;
  const limit=424+28*Math.sin(seconds*2.35)-split*493;
  const turnX=Math.sin(yaw),turnY=Math.sin(tilt),sx=Math.cos(yaw),sy=Math.cos(tilt);
  const ox=390*(1-sx),oy=260*(1-sy)+lift;
  if(stage)orbit(ctx,seconds,false,night,yaw,split);
  buf.fill(0);
  const opacity=1-sourceMode*.87;
  // Project each sample by its own depth. A moving aperture peels the
  // solid layer away to reveal the corresponding characters underneath.
  for(let i=0;i<vertices.length;i+=6){
   const x=vertices[i],y=vertices[i+1],z=vertices[i+2],seed=vertices[i+3];
   const u=x*sx+ox+z*turnX,v=y*sy+oy+z*turnY;
   const peel=lens.power?lens.power*ease((9600-(u-lens.x)**2-(v-lens.y)**2)/4400):0;
   const gap=y-limit+(seed-.5)*68;
   const fall=ease((gap+44)/98);
   const screen=Math.max(0,1-Math.abs(y-sweep)/24);
   const dx=(u+fall*(seed-.5)*54+screen*(seed-.5)*3+.5)|0;
   const dy=(v+fall*seed*seed*81+.5)|0;
   if(dx<0||dy<0||dx>777||dy>518)continue;
   const at=dy*780+dx;
   const alpha=(vertices[i+5]*(1-fall*.94)*(1-peel*.95)*opacity)|0;
   if(!alpha)continue;
   const rgb=vertices[i+4]|0;
   buf[at]=buf[at+1]=rgb|(alpha<<24);
   const scan=y%6===0 ? .73 : .97;
   const lower=rgb|((alpha*scan)<<24);
   buf[at+780]=buf[at+781]=lower;
   // Overlap one pixel so curved surfaces don't crack during parallax.
   if(fall<.05&&dx>0&&dy>0){
    if(!buf[at-1])buf[at-1]=lower;
    if(!buf[at+779])buf[at+779]=lower;
    if(!buf[at-780])buf[at-780]=lower;
    if(!buf[at-779])buf[at-779]=lower;
   }
  }
  g.putImageData(map,0,0);
  ctx.save();
  // Two separated scan echoes stay faint and never displace the face.
  for(let i=0;i<2;i++){
   const y=(sweep+530+i*193)%530;
   if(y>473)continue;
   ctx.globalAlpha=.13;
   ctx.drawImage(light,0,y,780,46,i?24:-36,y+(i?11:-8),780,46);
  }
  ctx.globalAlpha=.98;ctx.drawImage(light,0,0);
  ctx.font='bold 9px monospace';
  const tick=Math.floor(seconds*8);
  for(const a of cells){
   const u=a.x*sx+ox+a.z*turnX,v=a.y*sy+oy+a.z*turnY;
   const peel=lens.power?lens.power*ease((11900-(u-lens.x)**2-(v-lens.y)**2)/5400):0;
   const delta=a.y-limit+25*a.offset+10*Math.sin(seconds*2+a.lane*.2);
   const fade=ease((delta+86)/115)*(1-sourceMode);
   const scanner=Math.max(0,1-Math.abs(a.y-sweep)/26);
   if(!peel&&!sourceMode&&!fade&&!scanner&&a.seed>.075&&!a.edge)continue;
   const loose=ease((delta-6)/200)*ease((a.seed-.19)*1.6)*(1-sourceMode);
   const x=u+loose*(a.offset*52+a.depth*36+14*Math.sin(seconds*2+a.lane))+fade*a.offset*3;
   const y=v+loose*(a.speed+23*Math.sin(seconds*3+a.lane))+fade*4*a.depth;
   if(y>564)continue;
   const power=Math.min(1,fade*.96+scanner*.58+.16+peel+sourceMode+(a.edge ? .22 : 0));
   const phase=seconds*(1+a.seed)+a.lane+a.y*.01;
   ctx.globalAlpha=power*(.23+.76*a.value)*(.81+.19*Math.sin(phase*3));
   ctx.fillStyle=colors[a.ink];
   if(loose>.25&&a.seed>.79){
    ctx.fillRect(x+3,y-loose*33,1.3,loose*23);
    ctx.fillRect(x+1,y+5,4,2);
   }
   const index=(a.lane*41+a.y+Math.floor(tick*(.3+a.seed)))%glyphs.length;
   ctx.fillText(glyphs[index],Math.round(x),Math.round(y));
  }
  ctx.restore();
  if(stage)orbit(ctx,seconds,true,night,yaw,split);
 }
 class RaidGhost extends HTMLElement {
  connectedCallback(){
   this.img=this.querySelector('img');
   if(!this.img)return;
   this.scene=this.getAttribute('scene');
   this.portal=this.closest('.osPortal');
   this.stage=!!this.portal;
   this.hover=e=>{
    if(!this.canvas||e.pointerType==='touch')return;
    const rect=this.getBoundingClientRect();
    this.pointer={x:(e.clientX-rect.x)*780/rect.width,y:(e.clientY-rect.y)*520/rect.height,time:performance.now()};
   };
   this.portal?.addEventListener('pointermove',this.hover,{passive:true});
   this.visible=!('IntersectionObserver' in window);
   this.route=this.getRootNode().host;
   this.ready=()=>this.start();
   instances.add(this);
   this.img.addEventListener('load',this.ready);
   if(!this.visible){
    this.observer=new IntersectionObserver(([entry])=>{
     this.visible=entry.isIntersecting;
     if(this.visible)this.start();else this.stop();
    });
    this.observer.observe(this);
   }else this.start();
  }
  stop(){
   cancelAnimationFrame(this.frame);
   this.canvas?.remove();
   this.canvas=null;
   this.removeAttribute('projected');
   this.removeAttribute('forming');
  }
  start(replay=false){
   if(replay)this.stop();
   if(!playing()||document.hidden||!this.isConnected||!this.visible||this.canvas||!this.img.naturalWidth)return;
   const canvas=document.createElement('canvas');
   canvas.width=936;canvas.height=624;
   const ctx=canvas.getContext('2d');
   if(!ctx)return;
   let points,source;
   try{
    points=constellation(this.img,this.scene);
    source=hologram(this.img,this.scene);
   }catch{return;}
   if(!source||!points.length)return;
   const route=this.route;
   // Continue the same entrance through fast auth refreshes. Switching routes
   // gets a fresh entrance. Form validation never starts a new reveal.
   const scene=this.scene,stage=this.stage;
   const key=route.dataset.view+'-'+scene+'-'+stage;
   if(replay||route.ghostKey!==key){route.ghostKey=key;route.ghostStart=performance.now();}
   const origin=route.ghostStart,duration=stage?2420:1750;
   const lanes=Array.from({length:stage?29:12},(_,i)=>({
    x:26+(i%2?744:0)+(i*47%146),y:i*79%624,v:18+(i*29%42),index:i
   }));
   const aperture={x:390,y:260,power:0,yaw:0,pitch:0};
   const sourceButton=this.portal?.querySelector('[data-source]');
   let sourceMode=0;
   this.canvas=canvas;this.append(canvas);
   this.setAttribute('projected','');
   this.toggleAttribute('forming',performance.now()-origin<duration);
   let last=-Infinity;
   const paint=now=>{
    const age=now-origin,t=Math.min(1,age/duration),seconds=age/1000;
    if(!this.isConnected||!playing()||document.hidden){this.stop();return;}
    this.frame=requestAnimationFrame(paint);
    const beat=Math.max(0,age-duration)%8200;
    const split=t<1?1-ease((t-.1)/.9):ease((beat-2850)/1860)*(1-ease((beat-5180)/2520));
    if(now-last<(split>0?32:stage?48:78))return;
    last=now;
    ctx.clearRect(0,0,936,624);
    // Columns fall around the perimeter and dissolve behind the silhouette.
    ctx.font='600 14px monospace';
    for(const lane of lanes){
     const y=(lane.y+seconds*lane.v)%756;
     for(let j=0;j<8;j++){
      const n=(lane.index*5+j+Math.floor(seconds*2))%glyphs.length;
      ctx.globalAlpha=(1-j/8)*(.38+.14*Math.sin(seconds+lane.index))*(stage?1:.65);
      ctx.fillStyle=stage?(route.hasAttribute('night')?(lane.index%4===0?'#84f7ff':'#ff57bb'):'#f22181'):'#ffb3da';
      ctx.fillText(glyphs[n],lane.x,y-j*16);
     }
    }
    ctx.save();ctx.translate(78,52);
    const cursor=this.pointer;
    const energy=cursor?ease(1-(now-cursor.time)/1500):0;
    if(cursor){
     aperture.x=cursor.x;aperture.y=cursor.y;
    }
    aperture.power+=(energy-aperture.power)*.23;
    aperture.yaw+=((aperture.x-390)*.00046*energy-aperture.yaw)*.16;
    aperture.pitch+=((aperture.y-260)*.0005*energy-aperture.pitch)*.16;
    const asCode=sourceButton?.getAttribute('aria-pressed')==='true'?1:0;
    sourceMode+=(asCode-sourceMode)*.2;
    if(Math.abs(sourceMode-asCode)<.004)sourceMode=asCode;
    project(ctx,source,seconds,split,route.hasAttribute('night')||!!this.closest('.xsArt,.hero'),aperture,sourceMode,stage);
    if(t<1){
     ctx.font='bold 11px monospace';
     for(const a of points){
      const p=Math.max(0,Math.min(1,(t-a.d)/.28));
      if(p===1)continue;
      const d=(1-p)**3;
      const x=a.x+d*(Math.cos(a.phase+seconds*1.25)*a.travel+(390-a.x)*.46);
      const y=a.y+d*(a.travel*.8+Math.sin(seconds+a.phase)*36);
      ctx.globalAlpha=(.42+.5*Math.sin(Math.PI*p))*(1-p**5);
      ctx.fillStyle=stage?a.shade:a.edge?'#ff8fd1':'#ffd0ed';
      if(a.edge||a.phase>3.1)ctx.fillRect(x,y,3,3);
      else ctx.fillText(a.mark,x,y);
     }
    }else if(this.hasAttribute('forming')){
     this.removeAttribute('forming');
    }
    // The local pointer excites the floating edge particles.
    if(stage||scene==='rally'||scene==='scribe'){
     const pulse=(seconds%5.8)/5.8;
     ctx.font='bold 12px monospace';
     for(let i=0;i<points.length;i+=stage?1:3){
      const a=points[i];
      if(!a.edge&&a.y<355)continue;
      const glow=Math.max(0,1-Math.abs(a.x-pulse*1170+190)/112);
      const near=energy?energy*Math.max(0,1-((a.x-cursor.x)**2+(a.y-cursor.y)**2)/9700):0;
      if(!glow&&!near&&i%3)continue;
      const p=(a.phase+seconds*.4)%1;
      const wave=(Math.cos(a.x*.011-seconds*1.7)+1)/2;
      ctx.globalAlpha=Math.min(1,Math.sin(p*Math.PI)*(wave*.49+glow*.74+near))*t*(stage?1:.6)*(1-split*.86);
      ctx.fillStyle=i%2?'#ff2494':'#fff';
      const x=a.x+Math.sin(a.phase*9)*p*(20+near*35),y=a.y+(1-p)*(36+glow*20);
      if(a.phase>4.9)ctx.fillText(a.mark,x,y);
      else ctx.fillRect(x,y,2.4,2.4);
     }
    }
    ctx.restore();
   };
   paint(performance.now());
  }
  disconnectedCallback(){
   this.portal?.removeEventListener('pointermove',this.hover);
   this.observer?.disconnect();this.img?.removeEventListener('load',this.ready);
   instances.delete(this);this.stop();
  }
 }
 customElements.define('axo-raid-ghost',RaidGhost);
 function sync(){
  const active=playing();
  motion.setAttribute('aria-pressed',String(active));
  motion.disabled=reduce.matches;
  motion.title=reduce.matches?'Motion reduced by your device':active?'Pause motion':'Enable motion';
  document.querySelectorAll('axo-raid-room[standalone]').forEach(room=>room.toggleAttribute('motion',active));
  for(const instance of instances)active&&!document.hidden?instance.start():instance.stop();
 }
 reduce.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 motion.addEventListener('click',()=>{
  paused=!paused;
  try{localStorage.setItem(pref,paused?'paused':'playing');}catch{}
  sync();
 });
 sync();
 function attach(room){
  const root=room.shadowRoot,app=root.getElementById('app');
  let prior='';
  const pending=new Map();
  function clear(){
   for(const finish of pending.values())finish();
   pending.clear();
  }
  function reveal(replay=false){
   const wizard=app.querySelector('.prWizard');
   const phase=wizard?[...wizard.querySelectorAll('li')].findIndex(x=>x.hasAttribute('aria-current')):'';
   const form=app.querySelector('[data-project-form],[data-studio-form]');
   const action=form?.dataset.projectForm||form?.dataset.studioForm||'';
   const layout=wizard?'step'+phase:app.querySelector('.prEmpty')?'empty':app.querySelector('.prGrid')?'project':app.querySelector('.roomDesk')?'lobby':'';
   const state=room.dataset.view+'-'+layout+'-'+action;
   if(!playing()||(!replay&&prior===state))return;
   const parts=[...app.querySelectorAll('.arsSetup,.arsJoin,.osConsole,.osTools,.osJumps,.osDesk .arsIdentity h1,.prWizard aside,.prStage,.prGrid>.box,.prEmpty,.prHolderGuide,.xsGrid>.box,.xsHead,.pkHero,.pkTiers,.pkBox,.grid .box,.hero,.arsBand,.arsPanel,.arsItems article,.roomWindow,.roomBrief,.osDesk .arsIdentity p,.osDesk .arfBar,.xsViews,.pkHead')];
   if(!parts.length)return;
   clear();
   const change=prior.startsWith('projects-step')&&wizard&&!replay;
   prior=state;
   if(replay)void app.offsetHeight;
   parts.slice(0,12).forEach((el,i)=>{
    if(change&&!el.classList.contains('prStage'))return;
    el.style.setProperty('--order',Math.min(5,i));
    el.classList.add('osResolve');
    let glyphs;
    if(el.matches('.arsSetup,.arsJoin,.osConsole,.osTools,.prStage,aside,.roomWindow,.prGrid>.box,.prEmpty,.arsItems article,.grid .box')){
     glyphs=document.createElement('span');
     glyphs.className='osRibbon';
     glyphs.setAttribute('aria-hidden','true');
     glyphs.textContent=Array.from({length:80},()=>Math.random()>.5?'0':'1').join(' ');
     el.append(glyphs);
    }
    const finish=()=>{
     clearTimeout(timer);
     glyphs?.remove();el.classList.remove('osResolve');el.style.removeProperty('--order');pending.delete(el);
    };
    const timer=setTimeout(finish,1350);
    pending.set(el,finish);
   });
  }
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.target===room&&!playing()))clear();
   if(records.some(r=>r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&!n.matches('canvas,.osRibbon'))))reveal();
  });
  observer.observe(app,{childList:true,subtree:true});
  observer.observe(room,{attributes:true,attributeFilter:['motion']});
  const replay=e=>{
   if(!playing())return;
   const source=e.target.closest('[data-source]');
   if(source){
    source.setAttribute('aria-pressed',String(source.getAttribute('aria-pressed')!=='true'));
    return;
   }
   const portal=e.target.closest('[data-replay]')?.closest('.osPortal');
   if(!portal)return;
   portal.querySelector('[data-source]')?.setAttribute('aria-pressed','false');
   portal.querySelector('axo-raid-ghost')?.start(true);
   reveal(true);
  };
  const settle=e=>{
   const panel=e.target.closest('.osResolve');
   if(panel)pending.get(panel)?.();
  };
  root.addEventListener('click',replay);
  root.addEventListener('focusin',settle);
  reveal();
  return ()=>{observer.disconnect();clear();root.removeEventListener('click',replay);root.removeEventListener('focusin',settle);};
 }
 window.axoRaidOS={attach};
})();
