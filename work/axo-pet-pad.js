// Input sources own their keys independently. A lifted thumb must never
// release another finger, a held keyboard key or a connected controller.
const byId=id=>document.getElementById(id);
const bindings={
 ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',
 Space:'pulse',ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'block',KeyK:'block',KeyJ:'jump',KeyF:'special',KeyE:'pet',KeyR:'toss',KeyC:'smash'
};
const standard=['jump','dash','pulse','pet','block','toss','smash','special',null,null,null,null,'up','down','left','right'];
const glyph={
 jump:'M5 19l7-7 7 7M5 11l7-7 7 7',
 dash:'M3 5l7 7-7 7M12 5l7 7-7 7',
 pulse:'M4 20l5-5m-4-4 8 8m-3-7L19 3l2 1-1 5-9 7M5 17l2 2',
 block:'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM12 6v11',
 pet:'M8 13c4-5 5-5 9 0 6 8 0 8-5 6-5 2-11 2-4-6ZM4 8v2M9 4v2m6-2v2m5 2v2',
 special:'M14 2 4 14h7l-1 8 10-13h-7z',
 toss:'M3 8h4m-5 4h3m-2 4h4m14-4a6 6 0 1 1-12 0 6 6 0 1 1 12 0z',
 smash:'M3 20h18M6 17l6-6 6 6m-12-8 6-6 6 6',
 menu:'M5 5h4v14H5zM15 5h4v14h-4z',
 help:'M4 4h16v16H4zM8 9h8m-8 6h5',
 exit:'M9 4H4v16h5m5-13 5 5-5 5M8 12h11',
 wide:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z'
};
export const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyph[k]}"/></svg>`;
const keys=[
 ['jump','leap','J','A','Jump','Tap twice to double jump'],
 ['dash','evade','Shift','B','Dodge','Move to dash. Pass while carrying a gem'],
 ['pulse','strike','Space','X','Attack','Hold to combo or counter after a parry'],
 ['block','block','Q','LB','Block','Hold to guard. Tap before impact to parry'],
 ['pet','petStrike','E','Y','Skill'],
 ['special','special','F','RT','Ult'],
 ['toss','toss','R','RB','Toss'],
 ['smash','smash','C','LT','Lift','Launch a rival or dive while airborne']
];
function stick(x,z){
 const m=Math.hypot(x,z);
 if(m<=.19)return [0,0];
 const speed=Math.min(1,(m-.19)/.67)/m;
 return [x*speed,z*speed];
}
export function mountDeck({kit,sky,local,menu,active}){
 const pad=byId('controls'),tips={pet:kit.super.name,special:kit.ultimate.name,toss:kit.toss.name};
 const abort=new AbortController(),listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:abort.signal});
 const held=new Map(),taps=new Set(),gameKeys=new Set(),coarse=matchMedia('(pointer:coarse)');
 let pointer=null,palm=[0,0],analog=[0,0],pivot,gamepad=false,start=false,awaitRelease=false;
 let flick=null,unread=false,tiltUp=false;
 pad.innerHTML=`<div class="moveZone">
  <div class="moveKey"><kbd>WASD</kbd><b>Move</b></div>
  <div id="stick" role="group" aria-label="Move with joystick" title="Drag to move"><i></i>
  ${['left','up','down','right'].map((k,i)=>`<button aria-label="${sky?({up:'Jump',down:'Drop through platform'}[k]||k):k}" data-pad="${k}">${'‹⌃⌄›'[i]}</button>`).join('')}<b></b></div></div>
  <div class="skillDeck">${keys.map(([key,id,k,padKey,title,tip])=>`<button type="button" data-pad="${key}" id="${id}" aria-keyshortcuts="${k}" title="${k} · ${tip||tips[key]}" aria-label="${title}" data-key="${k}" data-padkey="${padKey}">${icon(key)}<span>${title}</span></button>`).join('')}</div>`;
 const joystick=byId('stick'),mode=pad.closest('.matchHud'),buttons=Array.from(pad.querySelectorAll('[data-pad]'));
 function inputType(style){if(mode.dataset.input!==style)mode.dataset.input=style;}
 inputType(coarse.matches?'touch':'keyboard');
 const playing=()=>active()&&!menu.open&&!pad.hidden&&!document.hidden;
 const down=(id,key)=>{held.set(id,key);taps.add(key);};
 function rest(){
  palm=[0,0];pointer=null;joystick.style.setProperty('--dx','0px');joystick.style.setProperty('--dz','0px');
  joystick.classList.remove('engaged');
 }
 function reset(){
  held.clear();taps.clear();gameKeys.clear();analog=[0,0];rest();awaitRelease=gamepad;
  flick=null;unread=tiltUp=false;
  for(const b of buttons)b.classList.remove('held');
 }
 function toggle(){
  if(!active())return;
  reset();
  if(menu.open)menu.close();
  else menu.showModal();
 }
 byId('matchMenu').onclick=toggle;
 byId('resumeFight').onclick=toggle;
 // A dialog's close event runs in a later task. Do not clear the first
 // input after Start has already resumed the round.
 listen(menu,'cancel',reset);
 listen(menu,'close',()=>byId('matchMenu')?.blur());
 listen(window,'blur',reset);
 listen(document,'visibilitychange',()=>{
  if(!document.hidden)return;
  reset();if(local&&!menu.open&&active())toggle();
 });
 listen(window,'keydown',e=>{
  if(!active()||e.metaKey||e.altKey||e.ctrlKey||e.target.matches('input,textarea,select'))return;
  if(e.code==='KeyP'||(e.code==='Escape'&&!menu.open&&!document.fullscreenElement&&!document.body.classList.contains('cinema'))){
   e.preventDefault();if(!e.repeat)toggle();return;
  }
  if(!playing()||!bindings[e.code])return;
  if(e.code==='Space'&&e.target.matches('button:focus-visible'))return;
  e.preventDefault();
  if(!e.repeat){inputType('keyboard');down(e.code,bindings[e.code]);}
 });
 listen(window,'keyup',e=>held.delete(e.code));
 const pos=e=>{
  const x=(e.clientX-pivot.x)/pivot.r,z=(e.clientY-pivot.y)/pivot.r;
  palm=stick(x,z);unread=true;
  joystick.style.setProperty('--dx',palm[0]*pivot.r+'px');
  joystick.style.setProperty('--dz',palm[1]*pivot.r+'px');
 };
 listen(joystick,'pointerdown',e=>{
  if(!playing()||pointer!==null)return;
  e.preventDefault();pointer=e.pointerId;joystick.setPointerCapture(pointer);flick=null;
  if(e.pointerType==='touch')inputType('touch');
  const r=joystick.getBoundingClientRect();
  pivot={x:r.left+r.width*.5,y:r.top+r.height*.5,r:r.width*.37};
  joystick.classList.add('engaged');pos(e);
 });
 listen(joystick,'pointermove',e=>{if(e.pointerId===pointer)pos(e);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(joystick,type,e=>{
  if(e.pointerId!==pointer)return;
  // A fast flick + action can begin and end between two room ticks.
  // Deliver that direction exactly once, never after a cancel or a pause.
  if(type==='pointerup'&&unread&&playing())flick=palm;
  rest();unread=false;
 });
 for(const b of buttons){
  if(!joystick.contains(b)){
   listen(b,'pointerdown',e=>{
    if(!playing()||e.button!==0)return;
    e.preventDefault();if(e.pointerType==='touch')inputType('touch');
    b.setPointerCapture(e.pointerId);down(e.pointerId,b.dataset.pad);
   });
   for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(b,type,e=>held.delete(e.pointerId));
  }
  listen(b,'click',e=>{if(e.detail===0&&playing())taps.add(b.dataset.pad);});
 }
 function poll(){
  gameKeys.clear();analog=[0,0];
  if(!navigator.getGamepads||!active()||document.hidden)return;
  let pad;
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard');}catch{return;}
  if(!pad){
   if(gamepad){inputType(coarse.matches?'touch':'keyboard');gamepad=start=awaitRelease=false;if(local&&!menu.open)toggle();}
   return;
  }
  gamepad=true;
  const hit=i=>pad.buttons[i]?.pressed;
  if(hit(9)&&!start)toggle();
  start=!!hit(9);
  if(!playing())return;
  if(awaitRelease&&standard.some((k,i)=>k&&hit(i)))return;
  awaitRelease=false;
  analog=stick(pad.axes[0]||0,pad.axes[1]||0);
  standard.forEach((k,i)=>{if(k&&hit(i))gameKeys.add(k);});
  if(gameKeys.size||analog.some(Boolean))inputType('gamepad');
 }
 function read(){
  if(!playing())return {action:'input',x:0,z:0};
  const pressed=new Set([...held.values(),...taps,...gameKeys]);
  taps.clear();
  const [dx,dz]=pointer===null?flick||analog:palm;
  flick=null;unread=false;
  const x=Number(pressed.has('right'))-Number(pressed.has('left'))||dx;
  const z=Number(pressed.has('down'))-Number(pressed.has('up'))||dz;
  const packet={action:'input',x,z};
  for(const [k] of keys)packet[k]=pressed.has(k);
  // Stick jitter at the up threshold must not burn the double jump.
  tiltUp=sky&&z<(tiltUp?-.42:-.63);
  if(sky&&(pressed.has('up')||tiltUp))packet.jump=true;
  for(const b of buttons){
   const on=!!packet[b.dataset.pad]||pressed.has(b.dataset.pad);
   if(b.classList.contains('held')!==on)b.classList.toggle('held',on);
  }
  return packet;
 }
 return {poll,read,paused:()=>local&&menu.open,dispose(){abort.abort();if(menu.open)menu.close();reset();}};
}
