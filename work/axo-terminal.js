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
 panel.innerHTML='<div class="ax-pref-title"><h2 id="axDisplayTitle">Display & shortcuts</h2><button class="btn" aria-label="Close settings" autofocus>×</button></div>'+
  '<label><span><b>Compact layout</b><small>Fit more rows in view with closer spacing.</small></span><input type="checkbox" role="switch" data-compact></label>'+
  '<label><span><b>Reduce motion</b><small data-motion-note>Stop ticker movement and use instant switches.</small></span><input type="checkbox" role="switch" data-quiet></label>'+
  '<label><span><b>Single-key shortcuts</b><small>Use J, K and / on the Trading Desk.</small></span><input type="checkbox" role="switch" data-keys></label>'+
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
 panel.addEventListener('change',()=>{
  compact=density.checked;
  if(!reduced.matches)quiet=still.checked;
  keys=shortcuts.checked;
  try{localStorage.setItem(key,JSON.stringify({compact,quiet,keys}));}catch{}
  window.axoLayoutHold?.reset();
  apply();
 });
 panel.addEventListener('click',e=>{if(e.target===panel||e.target.closest('button'))panel.close();});
 reduced.addEventListener('change',apply);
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
