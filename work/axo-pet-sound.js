// Local original effects atlas. Decode once after a user gesture. The game
// remains playable if a browser has no audio device or denies playback.
import {formOf} from './axo-pet-combat.mjs';
const cuts={air:[0,.307],tap:[.357,.235],hit:[.642,.549],water:[1.241,.514],
 spring:[1.805,.94],coin:[2.795,.455],zip:[3.3,.877],boom:[4.227,1.324],cut:[5.601,.42]};
const voices=['water','zip','cut','coin','spring'];
let context,buffer,master,loading,resuming,muted=false,session=0;
const sources=new Set();
try{muted=localStorage.getItem('axo-pet-muted')==='1';}catch{}
export function silence(){
 session++;
 for(const source of sources)try{source.stop();}catch{}
 sources.clear();
}
export function arm(){
 if(muted||document.hidden||!window.AudioContext)return;
 try{
  if(!context){
   context=new AudioContext({latencyHint:'interactive'});
   master=context.createGain();master.gain.value=.51;
   const limiter=context.createDynamicsCompressor();
   limiter.threshold.value=-11;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.13;
   master.connect(limiter).connect(context.destination);
  }
  if(context.state==='suspended')resuming=context.resume().catch(()=>{});
  if(!loading)loading=fetch('/pet/arena-fx.wav').then(r=>{
   if(!r.ok)throw Error('Missing arena effects');
   return r.arrayBuffer();
  }).then(data=>context.decodeAudioData(data)).then(b=>{buffer=b;}).catch(()=>{loading=null;});
 }catch{}
}
const label=()=>muted?'Unmute effects':'Mute effects';
export function soundButton(){
 return '<button class="audioToggle" type="button" aria-label="'+label()+'" title="'+label()+'" data-audio aria-pressed="'+!muted+'">'+
 '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 4V5L7 9Z"/><path class="audible" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/><path class="silent" d="m16 9 6 6m-6 0 6-6"/></svg></button>';
}
for(const type of ['pointerdown','keydown','click'])document.addEventListener(type,e=>{
 if(e.target.closest?.('[data-audio]')){
  if(type!=='click')return;
  muted=!muted;
  try{localStorage.setItem('axo-pet-muted',muted?'1':'0');}catch{}
  for(const b of document.querySelectorAll('[data-audio]')){
   b.title=label();b.setAttribute('aria-label',label());b.setAttribute('aria-pressed',String(!muted));
  }
  if(muted)silence();else arm();
 }else if(document.body.classList.contains('inArena'))arm();
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
function play(key,when,volume,rate,pan){
 if(!context||muted||document.hidden)return;
 if(buffer&&context.state==='running')return schedule(key,when,volume,rate,pan);
 // The first input after unmute can arrive before decode or audio resume.
 // Preserve the intended impact time and discard late or cancelled sounds.
 const ticket=session,at=performance.now()+when*1000;
 Promise.all([loading,resuming]).then(()=>{
  const ahead=(at-performance.now())/1000;
  if(ticket===session&&ahead>-.12)schedule(key,Math.max(0,ahead),volume,rate,pan);
 });
}
function schedule(key,when,volume,rate,pan){
 if(!buffer||context.state!=='running'||muted||document.hidden||sources.size>=28)return;
 const [offset,length]=cuts[key];
 const s=context.createBufferSource(),gain=context.createGain();
 s.buffer=buffer;s.playbackRate.value=rate;gain.gain.value=volume;
 s.connect(gain);
 if(context.createStereoPanner){
  const pos=context.createStereoPanner();pos.pan.value=Math.max(-.72,Math.min(.72,pan));gain.connect(pos).connect(master);
 }else gain.connect(master);
 sources.add(s);s.onended=()=>sources.delete(s);
 s.start(context.currentTime+when,offset,length);
}
export function accent(kind,move,form,style,pan=0,volume=1,delay=0){
 const add=(key,gain,rate=1,after=0)=>play(key,delay+after,volume*gain,rate,pan);
 if(kind==='dodge'){add('air',.62,.86);add('zip',.25,1.56);return;}
 if(kind==='parry'){add('coin',.8,.89);add('coin',.57,1.44,.07);return;}
 if(kind==='break'){add('cut',.66,.61);add('hit',.85,.78,.04);return;}
 if(kind==='miss'){add('air',.28,1.37);return;}
 if(kind==='block'){add('coin',.56,1.26);add('tap',.33,.79);return;}
 if(kind==='out'){add('spring',.37,1.15);add('boom',.7,.74,.19);return;}
 if(move>=7&&move<=9)add('air',.47,move===9?.85:1.26);
 if(move===10)add('coin',.59,1.64);
 const light=move===1||move===2||move===7||move===8;
 add('tap',light?.74:.49,[1,1.29,.94,.71,.82,.68,1.12][move]||1);
 add('hit',light?.48:.93,move===1?1.32:move===2?1.05:.86,.007);
 if(!light){
  add(move===5?['water','boom','cut','zip','coin','air'][style]:voices[form],.53,move===4?1.15:.96);
  if(move===3||move===5||move===9||move===10)add('boom',.34,1.32);
 }
}
export function turnSound(b,timing){
 const log=b.log[0];if(!log||muted)return;
 const duration=timing.ms/1000,hit=duration*timing.impact;
 if(log.move!=='guard'){
  const move=log.move==='pet'?4:log.move==='burst'?5:log.move==='skill'?2:log.strike||log.stage||1;
  play('air',Math.max(0,hit-.164),.29,1.12,-.22);
  if(move===4&&formOf(b)===2)accent('hit',1,2,b.species,.24,.63,Math.max(0,hit-.139));
  accent(log.dealt?'hit':'block',move,formOf(b),b.species,.29,1,hit);
 }
 if(b.enemy)accent(log.move==='vault'?'dodge':log.delta<0?'hit':'block',log.enemy==='Surge'?3:1,0,b.foe,-.32,.82,duration*timing.counter);
 else accent('out',0,0,0,.4,.75,hit+.17);
}
let last=0;
export function beginAudio(game){
 last=game?.serial||0;silence();
}
export function matchSound(game,you){
 if(game.frame<0||game.serial<last)last=0;
 for(const e of game.impacts||[]){
  if(e.id<=last||game.frame-e.at>5)continue;
  const p=game.players[e.i];
  const local=e.i===you||e.j===you;
  if(e.kind==='miss'&&!local)continue;
  accent(e.kind,e.move,formOf(p.gear),p.species,e.x/11,local?1:.49);
 }
 last=game.serial;
}

// Reuse the local effects with a slower envelope for the last contact.
export function finishSound(hit){
 if(hit){
  play('air',0,.57,.53,0);play('hit',0,.74,.56,.14);
  play('boom',.023,.54,.79,-.08);
 }else{
  play('cut',0,.68,.85,.18);play('boom',.012,.74,1.22,0);
 }
}
