(function axoDesktop(){
 const $=id=>document.getElementById(id);
 const themeKey='axo.raids.appearance';
 const flux=$('flux'),ctx=flux.getContext('2d');
 let dark=true;
 function appearance(night){
  dark=night;
  document.documentElement.dataset.theme=night?'night':'day';
  document.querySelector('meta[name=theme-color]').content=night?'#110d1b':'#fff7fb';
  const label=night?'Switch to day theme':'Switch to night theme';
  $('appearance').setAttribute('aria-label',label);
  $('appearance').title=label;
  document.querySelector('axo-raid-room').toggleAttribute('night',night);
 }
 try{dark=localStorage.getItem(themeKey)!=='day';}catch{}
 appearance(dark);
 $('appearance').addEventListener('click',()=>{
  appearance(!dark);
  try{localStorage.setItem(themeKey,dark?'night':'day');}catch{}
 });
 const full=$('fullDesk');
 full.hidden=!document.fullscreenEnabled;
 full.addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
  catch{full.hidden=true;}
 });
 document.addEventListener('fullscreenchange',()=>{full.querySelector('span').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';});
 // One low-rate canvas behind the workspace. The lanes bend at grid
 // intersections, splitting into streams of light and short code trails.
 let w=0,h=0,lanes=[],frame,last=0;
 function resize(){
  const scale=Math.min(1,1700/window.innerWidth);
  w=flux.width=Math.round(window.innerWidth*scale);h=flux.height=Math.round(window.innerHeight*scale);
  lanes=Array.from({length:Math.ceil(w/32)},(_,i)=>({
   x:i*32+15,offset:Math.random()*(h+260),speed:16+Math.random()*32,
   bend:i%2?34:-34,phase:i*5%17,cyan:i%5===1
  }));
 }
 function tick(now){
  frame=requestAnimationFrame(tick);
  if(now-last<63)return;
  last=now;
  const t=now/1000;
  ctx.clearRect(0,0,w,h);
  ctx.font='11px monospace';
  const symbols='0100<>/AFR-X+1';
  for(const a of lanes){
   const head=(a.offset+t*a.speed)%(h+300);
   const color=a.cyan?(dark?'#64eeff':'#8c56d5'):(dark?'#ff57a8':'#dd3887');
   ctx.fillStyle=ctx.strokeStyle=color;
   const intensity=dark?.5:.23;
   if(a.phase%3===0){
    const y=h*.43+a.bend;
    ctx.globalAlpha=dark?.13:.075;
    ctx.beginPath();ctx.moveTo(a.x,0);ctx.lineTo(a.x,y);ctx.lineTo(a.x+a.bend,y+34);ctx.lineTo(a.x+a.bend,h);ctx.stroke();
    ctx.fillRect(a.x-2,y-2,4,4);
   }
   for(let i=0;i<15;i++){
    const y=head-i*14;
    if(y<0||y>h)continue;
    const x=a.x+(a.phase%3===0?a.bend*Math.min(1,Math.max(0,(y-h*.43-a.bend)/34)):0);
    ctx.globalAlpha=intensity*(1-i/15)**2*(a.phase%3===0?1:.6);
    if(i===0)ctx.fillRect(x-1,y,2,6);
    else ctx.fillText(symbols[(i+a.phase+Math.floor(t*1.6))%symbols.length],x-3,y);
   }
  }
  // Perspective track across the lower edge of the desktop.
  const horizon=h*.72;
  ctx.strokeStyle=dark?'#f75bba':'#ca387f';
  for(let i=0;i<13;i++){
   const k=((i+t*.68)%13)/13;
   ctx.globalAlpha=k*(dark?.24:.12);
   const y=horizon+(h-horizon)*k*k;
   ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
  }
  ctx.globalAlpha=dark?.09:.055;
  for(let i=-22;i<23;i++){
   ctx.beginPath();ctx.moveTo(w/2+i*w/44,horizon);ctx.lineTo(w/2+i*w/15,h);ctx.stroke();
  }
 }
 function mount({root,visit,icon}){
  const host=root.host,controller=new AbortController(),on={signal:controller.signal};
  function active(){
   cancelAnimationFrame(frame);
   flux.hidden=!ctx||!host.hasAttribute('motion')||document.hidden;
   if(!flux.hidden){resize();frame=requestAnimationFrame(tick);}
  }
  const watcher=new MutationObserver(active);
  watcher.observe(host,{attributes:true,attributeFilter:['motion']});
  active();
  window.addEventListener('resize',()=>{if(!flux.hidden)resize();},on);
  document.addEventListener('visibilitychange',active,on);
  const demo=document.createElement('dialog');
  demo.id='walkthrough';
  demo.setAttribute('aria-labelledby','demoTitle');
  root.append(demo);
  const stages=[
   ['Find your community','Choose your project and sign in with the wallet holding its token. Link your Telegram account so the bot can check your membership and balance.'],
   ['Preview the X post','Paste a public X post link. Check the project and destination. The bot checks access and cooldowns before you can confirm.'],
   ['See it in Telegram','After you confirm, the bot shares one link card with your group. Members choose whether to open it and join the conversation on X.']
  ];
  let step=0;
  function show(next){
   step=next;
   const sample=[
    `<div class="mockIdentity">${icon('team')}<div><b>Example community</b><small>Project selected</small></div></div>
     <div class="mockCheck">${icon('check')} Telegram member</div><div class="mockCheck">${icon('check')} Above the project’s token threshold</div>`,
    `<div class="mockIdentity">${icon('x')}<div><b>Example project</b><small>Public post on X</small></div></div>
     <p>Our community art gallery is open. Which piece should we feature next?</p>
     <div class="mockCheck">${icon('tg')} To Example community</div>`,
    `<div class="mockIdentity">${icon('tg')}<div><b>Example community</b><small>Telegram · Group chat</small></div></div>
     <div class="mockMessage"><strong>AXO Raids</strong><p>New post from Example project</p><span>Open on X ↗</span></div>`
   ];
   demo.innerHTML=`<div class="demoBar"><b>${icon('tg')} How Raids works</b><button type="button" aria-label="Close guide" data-close>${icon('close')}</button></div>
    <div class="demoBody">
    <div class="demoTrack" aria-hidden="true">${stages.map((_,i)=>`<i class="${i<=step?'done':''}"></i>`).join('')}</div>
    <div aria-live="polite"><small>HOLDER WALKTHROUGH · ${step+1} OF 3</small>
    <h2 id="demoTitle" tabindex="-1">${stages[step][0]}</h2><p>${stages[step][1]}</p></div>
    <div class="demoSample"><span class="sampleLabel">Example only · Nothing sent</span>${sample[step]}</div>
    ${step===2?`<p class="demoOwner">Running a project? Check your token, verify Telegram permissions and set holder rules first. Once all checks pass, lock 5,000,000 AXO for 30 days with GemPad here and activate Raids.</p>`:''}
    <div class="demoActions">${step?'<button type="button" data-demo-back>Back</button>':''}
    ${step<2?`<button class="primary" type="button" data-demo-next>${step?'See Telegram preview':'See example post'} ${icon('arrow')}</button>`:
     `<button type="button" data-destination="new">Set up my project</button><button type="button" class="primary" data-destination="projects">Find my project</button>`}</div></div>`;
   if(!demo.open)demo.showModal();
   demo.querySelector('h2').focus({preventScroll:true});
   demo.scrollTop=0;
  }
  function launch(){
   const item=root.querySelector('#extraTools');
   if(item){item.togglePopover();if(item.matches(':popover-open'))item.querySelector('button')?.focus();}
  }
  $('openTools').addEventListener('click',launch,on);
  $('raidGuide').addEventListener('click',()=>show(0),on);
  root.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.hasAttribute('data-guide'))show(0);
   if(b.dataset.path)visit(b.dataset.path);
   if(!demo.contains(b))return;
   if(b.hasAttribute('data-close'))demo.close();
   if(b.hasAttribute('data-demo-next'))show(step+1);
   if(b.hasAttribute('data-demo-back'))show(step-1);
   if(b.dataset.destination){
    demo.close();
    if(b.dataset.destination==='new'&&root.querySelector('.prWizard'))return;
    visit(b.dataset.destination,'');
   }
  },on);
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.isComposing||e.composedPath()[0]?.matches?.('input,textarea,select,[contenteditable]')||root.querySelector('dialog[open]'))return;
   if(e.key==='?'){e.preventDefault();show(0);}
   if(e.key==='/'){e.preventDefault();launch();}
  },on);
  return ()=>{controller.abort();watcher.disconnect();cancelAnimationFrame(frame);demo.remove();};
 }
 window.axoDesktop={mount};
})();
