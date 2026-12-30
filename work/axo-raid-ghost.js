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
   this.img?.style.removeProperty('mask-image');
   this.removeAttribute('forming');
  }
  start(replay=false){
   if(replay)this.stop();
   if(!playing()||document.hidden||!this.isConnected||!this.visible||this.canvas||!this.img.naturalWidth)return;
   const canvas=document.createElement('canvas');
   canvas.width=936;canvas.height=624;
   const ctx=canvas.getContext('2d');
   if(!ctx)return;
   let points;
   try{points=constellation(this.img,this.scene);}catch{return;}
   if(!points.length)return;
   const route=this.route;
   // Continue the same entrance through fast auth refreshes. Switching routes
   // gets a fresh entrance. Form validation never starts a new reveal.
   const scene=this.scene,stage=this.stage;
   const key=route.dataset.view+'-'+scene+'-'+stage;
   if(replay||route.ghostKey!==key){route.ghostKey=key;route.ghostStart=performance.now();}
   const origin=route.ghostStart,duration=stage?2420:1750;
   const direction=scene==='rally'?'to left':scene==='scribe'?'to right':'to top';
   const lanes=Array.from({length:stage?29:12},(_,i)=>({
    x:26+(i%2?744:0)+(i*47%146),y:i*79%624,v:18+(i*29%42),index:i
   }));
   this.canvas=canvas;this.append(canvas);
   this.toggleAttribute('forming',performance.now()-origin<duration);
   let last=-Infinity;
   const paint=now=>{
    const age=now-origin,t=Math.min(1,age/duration),seconds=age/1000;
    if(!this.isConnected||!playing()||document.hidden){this.stop();return;}
    this.frame=requestAnimationFrame(paint);
    if(now-last<(t<1?33:stage?70:100))return;
    last=now;
    ctx.clearRect(0,0,936,624);
    // Columns fall around the perimeter and dissolve behind the silhouette.
    ctx.font='600 13px monospace';
    for(const lane of lanes){
     const y=(lane.y+seconds*lane.v)%756;
     for(let j=0;j<8;j++){
      const n=(lane.index*5+j+Math.floor(seconds*2))%glyphs.length;
      ctx.globalAlpha=(1-j/8)*(.38+.14*Math.sin(seconds+lane.index))*(stage?1:.65);
      ctx.fillStyle=stage?'#f22181':'#ffb3da';
      ctx.fillText(glyphs[n],lane.x,y-j*16);
     }
    }
    ctx.save();ctx.translate(78,52);
    if(t<1){
     const at=100*(t-.18)/.60;
     this.img.style.maskImage=`linear-gradient(${direction},black ${at-12}%,#0001 ${at+10}%)`;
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
     this.img.style.removeProperty('mask-image');this.removeAttribute('forming');
    }
    // A little energy travels along the lower contour after assembly.
    // Keep the eyes and face entirely clear during idle animation.
    if(stage||scene==='rally'||scene==='scribe'){
     // A travelling current periodically rebuilds the code at the base.
     // Pointer movement energizes nearby points without moving the artwork.
     const pulse=(seconds%6.8)/6.8;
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
      ctx.globalAlpha=Math.min(1,Math.sin(p*Math.PI)*(wave*.49+glow*.74+near))*t*(stage?1:.6);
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
   const state=room.dataset.view+'-'+(wizard?'step'+phase:app.querySelector('.prGrid,.prEmpty')?'browse':'');
   if(!playing()||(!replay&&prior===state))return;
   const parts=[...app.querySelectorAll('.arsSetup,.arsJoin,.osConsole,.osTools,.osJumps,.osDesk .arsIdentity h1,.prWizard aside,.prStage,.prGrid>.box,.prEmpty,.xsGrid>.box,.xsHead,.pkHero,.pkBox,.grid .box,.hero,.arsBand,.arsPanel,.arsItems article')];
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
    if(el.matches('.arsSetup,.arsJoin,.osConsole,.osTools,.prStage,aside')){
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
   if(records.some(r=>r.type==='childList'&&r.addedNodes.length))reveal();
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
