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
 // The projection has two layers. A scanned light field keeps the face
 // legible. Its corresponding character cells shed into falling columns.
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const fields=new Map();
 function hologram(img,scene){
  if(fields.has(scene))return fields.get(scene);
  const light=document.createElement('canvas');
  light.width=780;light.height=520;
  const g=light.getContext('2d');
  if(!g)return;
  g.drawImage(img,0,0,780,520);
  const map=g.getImageData(0,0,780,520),pixels=map.data;
  const cells=[];
  for(let y=0;y<520;y+=11){
   for(let x=0;x<780;x+=9){
    const i=4*(y*780+x);
    if(pixels[i+3]<90)continue;
    const value=(pixels[i]*.32+pixels[i+1]*.54+pixels[i+2]*.14)/255;
    // Keep dark eyes and creases in negative space in the code portrait.
    if(value<.18)continue;
    const lane=x/9,seed=Math.random(),offset=Math.sin(lane*13.8);
    cells.push({x,y,value,lane,offset,seed,speed:45+100*seed+offset*25,
     depth:Math.sin(seed*15),ink:value>.8?0:value>.55?1:seed<.12?2:3});
   }
  }
  // Shade once. Extracting edges from the original alpha channel gives
  // a fine emissive rim even along the tiny gill tips.
  for(let i=0;i<pixels.length;i+=4){
   const alpha=pixels[i+3];
   if(!alpha)continue;
   const level=(pixels[i]+2*pixels[i+1]+pixels[i+2])*.25;
   const rim=Math.max(0,alpha-Math.min(pixels[i-13]??0,pixels[i+19]??0,pixels[i-12477]??0,pixels[i+12483]??0));
   const line=Math.floor(i/3120)%5;
   pixels[i]=pixels[i]*.83+level*.17+rim*.45;
   pixels[i+1]=pixels[i+1]*.72+level*.10+rim*.61;
   pixels[i+2]=pixels[i+2]*.61+level*.47+50+rim*.6;
   pixels[i+3]=alpha*(line===0?.45:line===1?.83:1);
  }
  g.putImageData(map,0,0);
  const source={light,cells};
  fields.set(scene,source);
  return source;
 }
 const bright=['#fff5fb','#ff87cc','#63faff','#ff3296'];
 const deep=['#9d095f','#e11682','#008599','#772279'];
 function project(ctx,source,seconds,split,night){
  const {light,cells}=source;
  const colors=night?bright:deep;
  const lift=4*Math.sin(seconds*1.72),sweep=(seconds*113)%680-75;
  // A bottom-up fault eats through the projector. A little code always
  // leaks from the hem, even at full strength.
  const limit=416+32*Math.sin(seconds*2.35)-split*488;
  ctx.save();
  ctx.translate(0,lift);
  for(let y=0;y<520;y+=8){
   const cut=y-limit+15*Math.sin(y*.16+seconds*4)+7*Math.cos(y*.49-seconds*2);
   const broken=ease((cut+55)/108);
   const highlight=Math.max(0,1-Math.abs(y-sweep)/46);
   const glitch=Math.sin(y*123+seconds*6)*Math.sin(y*.22-seconds*3)**6;
   const drift=glitch*(broken*48+highlight*8+2);
   ctx.globalAlpha=Math.min(1,(.92+highlight*.1)*(1-broken));
   ctx.drawImage(light,0,y,780,8,Math.round(drift),y,780,8);
   if(highlight>.5||Math.abs(cut)<18){
    ctx.globalAlpha=.18*(1-broken);
    ctx.drawImage(light,0,y,780,8,Math.round(drift)-7,y,780,8);
   }
  }
  // Keep the fainter scan lines of the original face suspended behind
  // the falling type, even at the deepest point of the collapse.
  if(split>.38){
   ctx.globalAlpha=(night?.135:.105)*ease((split-.38)/.58);
   ctx.drawImage(light,0,0);
  }
  // Cells near the threshold keep their original luminance. Some retain
  // the outline for a beat, others cascade away into the terminal.
  ctx.font='bold 12px monospace';
  const tick=Math.floor(seconds*8);
  for(const a of cells){
   const delta=a.y-limit+25*a.offset+10*Math.sin(seconds*2+a.lane*.2);
   const fade=ease((delta+86)/115);
   const scanner=Math.max(0,1-Math.abs(a.y-sweep)/24);
   if(!fade&&!scanner&&a.seed>.068)continue;
   const fall=ease((delta-6)/200);
   const loose=fall*ease((a.seed-.19)*1.6);
   const x=a.x+loose*(a.offset*52+a.depth*36+14*Math.sin(seconds*2+a.lane))+fade*a.offset*3;
   const y=a.y+loose*(a.speed+23*Math.sin(seconds*3+a.lane)) +fade*4*a.depth;
   if(y>565)continue;
   const power=Math.min(1,fade*.96+scanner*.58+.14);
   const phase=seconds*(1+a.seed)+a.lane+a.y*.01;
   ctx.globalAlpha=power*(.35+.64*a.value)*(.72+.28*Math.sin(phase*3));
   ctx.fillStyle=colors[a.ink];
   if(loose>.25&&a.seed>.79){
    ctx.fillRect(x+3,y-loose*33,1.3,loose*23);
    ctx.fillRect(x+1,y+5,4,2);
   }
   const index=(a.lane*41+a.y+Math.floor(tick*(.3+a.seed)))%glyphs.length;
   ctx.fillText(glyphs[index],Math.round(x),Math.round(y));
  }
  ctx.restore();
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
    project(ctx,source,seconds,split,route.hasAttribute('night')||!!this.closest('.xsArt,.hero'));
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
     const cursor=this.pointer;
     const energy=cursor?Math.max(0,1-(now-cursor.time)/680):0;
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
   if(!e.target.closest('[data-replay]')||!playing())return;
   app.querySelector('axo-raid-ghost')?.start(true);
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
