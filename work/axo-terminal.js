/* Display preferences are local. Quotes, permissions and trading actions stay in their owners. */
(()=>{
 const html=document.documentElement;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const key='axo-display-v1';
 const load=()=>{try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}};
 const saved=load();
 let compact=saved.compact===true,quiet=saved.quiet===true,keys=saved.keys!==false;
 const motion=()=>!quiet&&!reduced.matches&&!document.hidden;
 const panel=document.createElement('dialog');
 panel.className='ax-preferences';panel.setAttribute('aria-labelledby','axDisplayTitle');
 panel.innerHTML='<div class="ax-pref-title"><h2 id="axDisplayTitle">Display, sound & shortcuts</h2><button class="btn" aria-label="Close settings" autofocus>×</button></div>'+
  '<label><span><b>Compact layout</b><small>Fit more rows in view with closer spacing.</small></span><input type="checkbox" role="switch" data-compact></label>'+
  '<label><span><b>Reduce motion</b><small data-motion-note>Stop ticker movement and use instant switches.</small></span><input type="checkbox" role="switch" data-quiet></label>'+
  '<label><span><b>Single-key shortcuts</b><small>Use J, K and / on the Trading Desk.</small></span><input type="checkbox" role="switch" data-keys></label>'+
  '<label><span><b>Interface sounds</b><small>Soft taps for navigation and selections. Silent during live voice.</small></span><input type="checkbox" role="switch" data-ax-sound></label>'+
  '<label class="ax-volume"><span>Volume <output data-ax-volume-label></output></span><input type="range" min="0" max="100" step="1" data-ax-volume></label>'+
  '<h3>Trading Desk</h3><dl><div><dt>Next or previous setup</dt><dd><kbd>J</kbd> <kbd>K</kbd></dd></div>'+
  '<div><dt>Search pools</dt><dd><kbd>/</kbd></dd></div><div><dt>Find streams & projects</dt><dd><kbd>'+(navigator.platform.includes('Mac')?'⌘':'Ctrl')+' K</kbd></dd></div>'+
  '<div><dt>Close a panel</dt><dd><kbd>Esc</kbd></dd></div></dl><small>Preferences stay on this device.</small>';
 document.body.append(panel);
 const density=panel.querySelector('[data-compact]'),still=panel.querySelector('[data-quiet]'),shortcuts=panel.querySelector('[data-keys]');
 function apply(){
  html.toggleAttribute('data-ax-compact',compact);
  html.toggleAttribute('data-ax-still',quiet||reduced.matches);
  html.toggleAttribute('data-ax-no-keys',!keys);
  shortcuts.checked=keys;
  density.checked=compact;
  still.disabled=reduced.matches;
  still.checked=quiet||reduced.matches;
  panel.querySelector('[data-motion-note]').textContent=reduced.matches?'Your system has reduced motion enabled.':'Stop ticker movement and use instant switches.';
  const source=document.querySelector('header .axo-brand-logo source');
  if(source)source.media=quiet?'all':'(prefers-reduced-motion: reduce)';
  requestAnimationFrame(()=>{layout();axoRibbonMeasure();});
 }
 panel.addEventListener('change',e=>{
  if(e.target.matches('[data-ax-sound],[data-ax-volume]'))return;
  compact=density.checked;
  if(!reduced.matches)quiet=still.checked;
  keys=shortcuts.checked;
  try{localStorage.setItem(key,JSON.stringify({compact,quiet,keys}));}catch{}
  window.axoLayoutHold?.reset();
  apply();
 });
 panel.addEventListener('click',e=>{if(e.target===panel||e.target.closest('button'))panel.close();});
 reduced.addEventListener('change',apply);

 // Tiny nonmusical contact sounds. Never use a market refresh, server response,
 // notification, order or synthetic click as an audio trigger.
 const soundKey='axo-interface-audio-v1',sound=panel.querySelector('[data-ax-sound]');
 const volume=panel.querySelector('[data-ax-volume]'),level=panel.querySelector('[data-ax-volume-label]');
 let audio,master,lastTick=-Infinity,sleepTimer;
 function soundControls(){
  volume.disabled=!sound.checked;
  level.value=volume.value+'%';
  if(master)master.gain.setTargetAtTime(sound.checked?Number(volume.value)/100:0,audio.currentTime,.007);
 }
 function preferences(){
  let v={};
  try{v=JSON.parse(localStorage.getItem(soundKey))||{enabled:localStorage.getItem('axo-pet-muted')!=='1'};}catch{}
  volume.value=Number.isFinite(v.volume)?Math.max(0,Math.min(v.volume,100)):32;
  sound.checked=v.enabled!==false;
  soundControls();
 }
 preferences();
 window.addEventListener('storage',e=>{if(e.key===soundKey)preferences();});
 const taps={page:[622,400,.084],select:[870,520,.06],save:[680,1030,.11],back:[502,295,.082]};
 function tap(name){
  if(!sound.checked||volume.value==='0'||document.hidden||!window.AudioContext||
   (typeof axoLive!=='undefined'&&axoLive)||document.querySelector('.axo-voice-active'))return;
  const stamp=performance.now();
  if(stamp-lastTick<95)return;
  lastTick=stamp;
  try{
   if(!audio||audio.state==='closed'){
    audio=new AudioContext({latencyHint:'interactive'});
    master=audio.createGain();master.gain.value=Number(volume.value)/100;master.connect(audio.destination);
   }
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   const t=audio.currentTime,[from,to,duration]=taps[name];
   // A soft low body plus a much quieter, short inharmonic rim.
   for(const [ratio,strength,len] of [[1,.085,duration],[2.46,.014,duration*.38]]){
    const body=audio.createOscillator(),gain=audio.createGain();
    body.frequency.setValueAtTime(from*ratio,t);
    body.frequency.exponentialRampToValueAtTime(to*ratio,t+len);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(strength,t+.004);
    gain.gain.exponentialRampToValueAtTime(.00005,t+len);
    body.connect(gain);gain.connect(master);
    body.onended=()=>{body.disconnect();gain.disconnect();};
    body.start(t);body.stop(t+len+.005);
   }
   clearTimeout(sleepTimer);
   sleepTimer=setTimeout(()=>{if(audio?.state==='running')audio.suspend().catch(()=>{});},15000);
  }catch{/* Navigation is independent of audio support. */}
 }
 for(const input of [sound,volume])input.addEventListener('change',e=>{
  soundControls();
  try{localStorage.setItem(soundKey,JSON.stringify({enabled:sound.checked,volume:Number(volume.value)}));}catch{}
  if(e.isTrusted)tap('select');
 });
 volume.addEventListener('input',soundControls);
 document.addEventListener('click',e=>{
  if(!e.isTrusted||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
  const el=e.composedPath().find(node=>node.matches?.('button,a,summary'));
  if(!el||el.disabled||el.matches('[aria-disabled=true]'))return;
  if(el.matches('[data-stream-back],[data-remove-metric],[data-act=cancel]'))tap('back');
  else if(el.matches('[data-save-metric],[data-watch],[data-act=pin],[data-mq-fav]'))tap('save');
  else if(el.matches('[data-common-stream],[data-stream-home],[data-stream-shortcut],[data-path],[data-desk-page],[data-trader-tab],[data-stream-section],[data-explore-stream],[data-ax-display]'))tap('page');
  else if(el.matches('[data-desk-chain],[data-trader-chain],[data-mq-mode],[data-mq-project],[data-open-metric],[data-card-jump],[data-rotation-chain],[data-find-stream]'))tap('select');
  else if(e.composedPath().some(node=>node.matches?.('axo-scout-hub,axo-alpha-radar,axo-raid-room'))&&
   el.matches('[data-go],[data-filter],[data-network],[data-profile],[data-market],[data-page],summary,[data-act=edit],[data-act=compose]'))tap('select');
 },true);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&audio?.state==='running')audio.suspend().catch(()=>{});
 });
 // A static contour texture, never used as a market chart.
 const waves=Array.from({length:26},(_,i)=>
  '<path d="M0 '+(72-i)+ ' C125 '+(84-i*5)+' 145 '+(4+i*4)+' 250 '+(27+i*1.6)+
  ' S400 '+(-59+i*5)+' 480 '+(9+i*2)+' S600 '+(104-i*5)+' 770 '+(29+i*2)+'"/>').join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="770" height="90" viewBox="0 0 770 90" preserveAspectRatio="none"><g fill="none" stroke="white" stroke-width=".75">'+waves+'</g></svg>';
 html.style.setProperty('--ax-contours','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
 const logo=document.querySelector('.axo-logo-cluster');
 if(logo){
  const title=document.createElement('span');title.className='ax-word';title.innerHTML='<b>AXO</b><i></i>Streams';
  logo.querySelector('picture')?.after(title);
 }
 const microphone=document.getElementById('mic');
 if(microphone)microphone.innerHTML=axoHeaderSvg('<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/>');
 const cardBoard=document.getElementById('board');
 const reveal=el=>{
  if(!el||!motion()||!el.animate)return;
  el.animate([{opacity:.7,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.15,.75,.3,1)'});
 };
 const transitions=new WeakMap();
 function select(view,update){
  const area=view?.querySelector('[data-signal-board]');
  if(!area||!motion())return update();
  // Transition only the selected evidence, never the wallet, dock or whole document.
  if(typeof area.startViewTransition!=='function'){
   update();reveal(area.querySelector('.sb-profile'));return;
  }
  transitions.get(area)?.skipTransition();
  let transition;
  try{transition=area.startViewTransition(update);}catch{return update();}
  transitions.set(area,transition);
  transition.ready.catch(()=>{});
  const done=()=>{if(transitions.get(area)===transition)transitions.delete(area);};
  transition.finished.then(done,done);
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-ax-display]')){panel.showModal();return;}
  if(!e.target.closest('[data-common-stream],[data-stream-shortcut],[data-path],[data-desk-page],[data-trader-tab],[data-desk-chain]'))return;
  if(!motion())return;
  requestAnimationFrame(()=>{
   const el=cardBoard.querySelector('[data-trading-desk]')||cardBoard.querySelector('.tr-board');
   reveal(el||cardBoard.querySelector('.card-header'));
   const header=el?.closest('.card')?.querySelector('.card-header')||cardBoard.querySelector('.card-header');
   const stripe=header?.querySelector('.category-icon');
   if(stripe?.animate)stripe.animate([{transform:'scale(.88)'},{transform:'scale(1)'}],{duration:240,easing:'ease-out'});
   if(header?.animate&&typeof KeyframeEffect!=='undefined'&&'pseudoElement' in KeyframeEffect.prototype){
    header.animate([{opacity:.16},{opacity:.49,offset:.55},{opacity:getComputedStyle(header,'::after').opacity}],
     {duration:420,easing:'ease-out',pseudoElement:'::after'});
   }
  });
 },true);
 document.addEventListener('keydown',e=>{
  if(!keys||e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!['j','k'].includes(e.key))return;
  if(axoStream.type!=='home'||modalOpen||document.querySelector('dialog[open]')||
    ('popover' in HTMLElement.prototype&&document.querySelector(':popover-open'))||
    e.target.closest?.('input,textarea,select,[contenteditable],[role="textbox"]'))return;
  const control=cardBoard.querySelector('[data-cycle-signal="'+(e.key==='j'?1:-1)+'"]');
  const lead=cardBoard.querySelector('[data-signal-lead]');
  if(!control||!lead||lead.getBoundingClientRect().bottom<60||lead.getBoundingClientRect().top>=innerHeight)return;
  e.preventDefault();control.click();
 });
 window.AxoTerminal={select};
 apply();
 document.fonts.ready.then(()=>{layout();axoRibbonMeasure();});
})();
