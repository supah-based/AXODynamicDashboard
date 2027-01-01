// Local original effects atlas. Decode once after a user gesture. The game
// remains playable if a browser has no audio device or denies playback.
import {ticks,modes} from './reef.js';
import {formOf} from './axo-pet-combat.mjs';
const cuts={air:[0,.307],tap:[.357,.235],hit:[.642,.549],water:[1.241,.514],
 spring:[1.805,.94],coin:[2.795,.455],zip:[3.3,.877],boom:[4.227,1.324],cut:[5.601,.42]};
// Each original is 2.4 s. Sync the actual impact in each take, not its start.
// Each form layers a different cue over one of five shared impacts.
const beds=[0,1,2,3,4,1,0,2,3,4];
const strikes=[.918,1.048,.48,.622,.527];
let arsenal,decoding,strikesBuffer,strikesLoading,places,placesLoading;
const resonances={beam:[0,1],fracture:[1,1.8]};
const beamRate=[1.11,1.39,1.24,.99,1.06,1.34,.83,1.26,.88,.95];
function loadEffect(name){
 return fetch('/pet/arena-'+name+'.wav').then(r=>{
  if(!r.ok)throw Error('Effect unavailable');
  return r.arrayBuffer();
 }).then(data=>context.decodeAudioData(data));
}
const voices=['water','zip','cut','coin','spring','zip','water','cut','hit','spring'];
let context,buffer,master,environment,loading,resuming,muted=false,session=0,activated=false;
const mix={effects:78,world:44};
for(const key of Object.keys(mix))try{
 const n=localStorage.getItem('axo-arena-'+key);
 if(n!==null&&Number.isFinite(+n))mix[key]=Math.max(0,Math.min(+n,100));
}catch{}
function balance(){
 if(!master)return;
 master.gain.setTargetAtTime(.65*mix.effects/100,context.currentTime,.018);
 environment.gain.setTargetAtTime(.42*mix.world/100,context.currentTime,.018);
}
export function audioControls(el){
 for(const [key,title] of [['effects','Pet & fight effects'],['world','Arena ambience']]){
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=title;input.type='range';input.min=0;input.max=100;input.value=mix[key];
  input.oninput=()=>{
   mix[key]=Number(input.value);balance();
   try{localStorage.setItem('axo-arena-'+key,input.value);}catch{}
  };
  if(key==='effects')input.onchange=()=>play('tap',0,.35,1,0);
  label.appendChild(input);el.appendChild(label);
 }
}
let fieldNoise,wind,wasOver=false;
const strides=[];
const sources=new Set();
try{muted=localStorage.getItem('axo-pet-muted')==='1';}catch{}
export function silence(){
 session++;stopAir();
 for(const source of sources)try{source.stop();}catch{}
 sources.clear();
}
export function arm(clips=true){
 if(!activated||muted||document.hidden||!window.AudioContext)return;
 try{
  if(!context){
   context=new AudioContext({latencyHint:'interactive'});
   master=context.createGain();environment=context.createGain();
   master.gain.value=0;environment.gain.value=0;balance();
   const limiter=context.createDynamicsCompressor();
   limiter.threshold.value=-11;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.13;
   master.connect(limiter).connect(context.destination);environment.connect(limiter);
  }
  if(context.state==='suspended')resuming=context.resume().catch(()=>{});
  if(!clips)return;
  if(!strikesLoading)strikesLoading=loadEffect('strikes').then(b=>{strikesBuffer=b;}).catch(()=>{});
  if(!decoding)decoding=fetch('/pet/ultimate-fx.wav').then(r=>{
   if(!r.ok)throw Error('Missing finishing effects');
   return r.arrayBuffer();
  }).then(data=>context.decodeAudioData(data)).then(b=>{arsenal=b;}).catch(()=>{decoding=null;});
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
function setMuted(value){
 muted=value;
 for(const b of document.querySelectorAll('[data-audio]')){
  b.title=label();b.setAttribute('aria-label',label());b.setAttribute('aria-pressed',String(!muted));
 }
 if(muted)silence();
}
window.addEventListener('axo-pet-muted',e=>{
 if(typeof e.detail==='boolean')setMuted(e.detail);
});
for(const type of ['pointerdown','keydown','click'])document.addEventListener(type,e=>{
 if(e.target.closest?.('#axo-reveal'))return;
 if(e.isTrusted)activated=true;
 const arena=document.body.classList.contains('inArena');
 if(e.target.closest?.('[data-audio]')){
  if(type!=='click')return;
  setMuted(!muted);
  try{localStorage.setItem('axo-pet-muted',muted?'1':'0');}catch{}
  if(!muted)arm(arena);
 }else if(!context||context.state==='suspended'||arena)arm(arena);
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
// Each form uses a different bend, timbre and breath. Fast taps cannot
// stack multiple voices over the same call.
//                   start, bend, end (Hz), length (s), waveform, flutter
const calls=[
 [345,735,506,.176,'sine',16],       // AXO bubbles
 [690,1060,640,.103,'sine',25],     // Runner peep
 [380,685,326,.248,'triangle',9],   // Cat mew
 [276,502,210,.143,'triangle',18],  // Shiba yip
 [141,225,129,.220,'triangle',29],  // Frog croak
 [555,832,410,.168,'sine',20],      // Penguin squeak
 [179,247,158,.254,'sine',8],       // Capy coo
 [410,890,483,.192,'triangle',33],  // Bandit chatter
 [174,321,121,.161,'triangle',12],  // Chad grunt
 [203,628,359,.283,'sine',21]       // Ape whoop
];
const touch={
 open:[285,374,182,.053],splash:[350,701,636,.071],light:[930,1090,748,.074],
 guard:[280,166,107,.088],pulse:[385,534,325,.068],burst:[213,621,169,.101],
 miss:[342,256,184,.115],correct:[492,829,782,.106],go:[153,426,191,.132],
 pickup:[373,766,913,.108]
};
let chatterAt=-Infinity,touchAt=-Infinity;
function chirp(shape,amount,shift){
 const [from,bend,end,span,wave='sine',flutter=0]=shape;
 const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
 const freq=osc.frequency,env=gain.gain;
 osc.type=wave;
 freq.setValueAtTime(from*shift,t);
 freq.exponentialRampToValueAtTime(bend*shift,t+span*.39);
 freq.exponentialRampToValueAtTime(end*shift,t+span);
 env.setValueAtTime(0,t);
 env.linearRampToValueAtTime(amount,t+.008);
 if(flutter){
  // Flutter the amplitude during the call, then fade before stopping.
  for(let i=1;i<2*span*flutter*.74;i++)
   env.linearRampToValueAtTime(amount*(i%2?.46:.93),t+i/(2*flutter));
 }
 env.exponentialRampToValueAtTime(.0001,t+span);
 osc.connect(gain).connect(master);sources.add(osc);
 osc.onended=()=>{sources.delete(osc);osc.disconnect();gain.disconnect();};
 osc.start(t);osc.stop(t+span+.005);
}
export function denSound(cue,form){
 if(muted||!activated||document.hidden||!mix.effects)return;
 arm(false);
 if(!master||!context?.createOscillator)return;
 const at=performance.now(),ticket=session;
 const call=!Object.hasOwn(touch,cue);
 const playCue=()=>{
  if(session!==ticket||muted||document.hidden||context.state!=='running'||!mix.effects||
     performance.now()-at>150||sources.size>=24)return;
  if(call){
   if(at-chatterAt<340)return;
   chatterAt=at;
  }else{
   if(at-touchAt<85)return;
   touchAt=at;
  }
  const shift=({rest:.68,care:.94,train:1.04,snack:.91,yum:1.14,trick:1.09})[cue]||1;
  try{chirp(call?calls[form]||calls[0]:touch[cue],cue==='rest'?.043:call?.092:cue==='open'?.032:.063,shift);}catch{}
 };
 if(context.state==='running')playCue();
 else if(resuming)void resuming.then(playCue);
}
function take(key){return typeof key==='number'?arsenal:resonances[key]?strikesBuffer:buffer;}
function play(key,when,volume,rate,pan,skip=0){
 if(!context||muted||document.hidden)return;
 if(take(key)&&context.state==='running')return schedule(key,when,volume,rate,pan,skip);
 // The first input after unmute can arrive before decode or audio resume.
 // Preserve the intended impact time and discard late or cancelled sounds.
 const ticket=session,at=performance.now()+when*1000;
 Promise.all([typeof key==='number'?decoding:resonances[key]?strikesLoading:loading,resuming]).then(()=>{
  const ahead=(at-performance.now())/1000;
  if(ticket===session&&ahead>-.12)schedule(key,Math.max(0,ahead),volume,rate,pan,skip);
 });
}
function schedule(key,when,volume,rate,pan,skip){
 const clip=take(key);
 if(!clip||context.state!=='running'||muted||document.hidden||!mix.effects||sources.size>=28)return;
 const [offset,length]=typeof key==='number'?[2.4*key+skip,2.4-skip]:resonances[key]||cuts[key];
 const s=context.createBufferSource(),gain=context.createGain();
 s.buffer=clip;s.playbackRate.value=rate;gain.gain.value=volume;
 if(skip>0){
  // Live cues can start mid-wave. Ramp in to avoid a click.
  gain.gain.setValueAtTime(0,context.currentTime+when);
  gain.gain.linearRampToValueAtTime(volume,context.currentTime+when+.006);
 }
 panEffect(s,gain,pan,key==='beam'?context.currentTime+when:null);
 s.start(context.currentTime+when,offset,length);
}
function panEffect(source,gain,pan,travel=null){
 const pos=context.createStereoPanner?.();
 source.connect(gain);
 if(pos){
  const target=Math.max(-.72,Math.min(.72,pan));
  pos.pan.value=target;
  if(travel!==null){
   pos.pan.setValueAtTime(Math.max(-.84,Math.min(.84,target-(target<0?-.43:.43))),travel);
   pos.pan.linearRampToValueAtTime(target,travel+.13);
  }
  gain.connect(pos).connect(master);
 }else gain.connect(master);
 sources.add(source);
 source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect();pos?.disconnect();};
}
// A short pitch drop under the recorded transient gives each link a
// different weight. The extra low end shares the SFX limiter and mute path.
function thump(delay,gain,depth,pan=0){
 if(!context||context.state!=='running'||muted||document.hidden||!mix.effects||sources.size>=28)return;
 const time=context.currentTime+delay,span=.091+depth*.133;
 const punch=context.createOscillator(),amp=context.createGain();
 const hz=punch.frequency,env=amp.gain;
 hz.setValueAtTime(255-depth*66,time);
 hz.exponentialRampToValueAtTime(106-depth*37,time+.024);
 hz.exponentialRampToValueAtTime(73-depth*26,time+span);
 env.setValueAtTime(.0001,time);
 env.linearRampToValueAtTime(gain,time+.004);
 env.exponentialRampToValueAtTime(gain*.38,time+span*.43);
 env.exponentialRampToValueAtTime(.0001,time+span);
 panEffect(punch,amp,pan*.59);
 punch.start(time);punch.stop(time+span+.01);
}
export function accent(kind,move,form,style,pan=0,volume=1,delay=0,precision=false){
 const add=(key,gain,rate=1,after=0)=>play(key,delay+after,volume*gain,rate,pan);
 if(kind==='dodge'){add('air',.62,.86);add('zip',.25,1.56);return;}
 if(kind==='tech'){add('tap',.62,.75);add('water',.52,1.56,.04);return;}
 if(kind==='parry'){add('cut',.4,1.85);add('coin',.72,1.31);add('zip',.25,1.69,.035);return;}
 if(kind==='break'){add('fracture',.52,1.41);add('cut',.49,.72);add('hit',.68,.78,.04);return;}
 if(kind==='miss'){add('air',.28,1.37);return;}
 if(kind==='block'){add('coin',.32,.81);add('tap',.53,.73);return;}
 if(kind==='out'){add('spring',.37,1.15);add('boom',.7,.74,.19);return;}
 if(move>=7&&move<=9)add('air',.47,move===9?.85:1.26);
 if(move===10)add('coin',.59,1.64);
 if(move===11)add(voices[form],.55,1.57,.026);
 if(move===12)add('spring',.56,1.27);
 if(move===13){add('boom',.71,.89);add('cut',.4,.74,.052);}
 const light=move===1||move===2||move===7||move===8;
 const second=move===2||move===8;
 if(kind==='hit')thump(delay+.004,volume*(light?second?.37:.265:.54),light?second?.48:.12:precision?1.26:1,pan);
 const charged=move===4||move===5;
 add('tap',light?.74:charged?.24:.49,[1,1.29,.94,.71,.82,.68,1.12][move]||1);
 add('hit',light?.48:charged?.59:.86,light?second?1.07:1.34:.86,.007);
 if(!light){
  add(move===5?['water','boom','cut','zip','coin','air'][style]:voices[form],.53,move===4?1.15:.96);
  if(move===3||move===5||move===9||move===10){
   if(precision){
    // A crisp metallic fracture on a confirmed timing bonus. Keep the
    // same voice budget as a normal finisher in a crowded fight.
    add('cut',.67,1.28,.013);
    add('coin',.64,1.53,.051);
   }else{
    add('boom',.36,1.32,.031);
    add('air',.46,.69,.059);
   }
  }
 }
}
// A single layered cue per attack even if one strike catches three players.
// Jump into the transient for confirmed live hits. Never predict a landing.
export function spotlight(form,hit,ult,pan=0,gain=1){
 const add=(name,after,level,speed,side)=>play(name,Math.max(0,hit+after),gain*level,speed,side);
 // Start the sweep on the painted cast. Room cues are triggered by
 // confirmed impacts and must also work if the optional sample is missing.
 const lead=ult?.19:.115;
 add('beam',-lead,ult?.71:.55,beamRate[form]*(ult?.84:1.13),pan);
 if(!ult){
  const cue=voices[form];
  add(cue,-.29,.49,[1.33,1.51,1.42,.84,1.49,1.16,.71,1.74,.72,1.34][form],-.27);
  add(['boom','air','cut','coin','water','cut','spring','coin','coin','hit'][form],.058,.42,[1.37,.68,1.4,1.64,.92,1.63,.65,1.31,.78,.85][form],.51);
  return;
 }
 const bed=beds[form],skip=Math.max(0,strikes[bed]-hit);
 play(bed,Math.max(0,hit-strikes[bed]),gain*.71,1,pan,skip);
 if(hit>.52)add('air',-.68,.41,.62,-.51);
 if(form===0){
  add('water',.017,.72,.72,pan);add('water',.267,.45,1.23,-pan);
 }else if(form===1){
  add('zip',-.012,.61,1.37,pan);add('air',.084,.58,.68,.67);
 }else if(form===2){
  if(hit>.26)add('cut',-.284,.65,1.43,-.46);
  add('cut',.041,.74,.96,.48);
 }else if(form===3){
  for(const [i,pitch] of [1.32,.93,1.58].entries())add('coin',.074+i*.104,.49-i*.06,pitch,i===1?-.55:.53);
 }else if(form===5){
  add('cut',-.103,.62,1.56,-.52);add('coin',.042,.54,1.75,.41);add('cut',.16,.39,1.22,.28);
 }else if(form===6){
  add('spring',-.23,.48,.54,pan);add('water',.062,.61,.77,-.32);add('water',.21,.31,1.42,.51);
 }else if(form===7){
  add('zip',-.22,.44,1.48,-.58);add('hit',.03,.68,.67,.39);add('coin',.151,.46,1.27,-.28);
 }else if(form===8){
  if(hit>.23)add('hit',-.203,.39,.69,-.32);
  add('coin',.013,.55,.72,pan);add('coin',.131,.38,1.21,.4);add('air',.161,.26,.7,-.43);
 }else if(form===9){
  if(hit>.16)add('spring',-.143,.41,1.31,-.34);
  add('hit',.031,.61,.85,pan);add('cut',.158,.36,1.44,.45);
 }else{
  add('spring',.01,.57,.84,-.54);add('water',.116,.62,1.49,.4);
 }
 add('boom',.029,.54,[.8,1.17,1.41,.7,1.08,1.54,.59,.9,.66,1.26][form],pan*.5);
}
export function turnSound(b,timing){
 const log=b.log[0];if(!log||muted)return;
 const duration=timing.ms/1000,hit=duration*timing.impact;
 if(log.move!=='guard'){
  const move=log.move==='pet'?4:log.move==='burst'?5:log.move==='skill'?2:log.strike||log.stage||1;
  if((move===5||move===4)&&log.dealt)spotlight(formOf(b),hit,move===5,.11,duration<1?.52:1);
  play('air',Math.max(0,hit-.164),.29,1.12,-.22);
  if(move===4&&formOf(b)===2)accent('hit',1,2,b.species,.24,.63,Math.max(0,hit-.139));
  accent(log.dealt?'hit':'block',move,formOf(b),b.species,.29,1,hit);
 }
 if(b.enemy)accent(log.move==='vault'?'dodge':log.delta<0?'hit':'block',log.enemy==='Surge'?3:1,0,b.foe,-.32,.82,duration*timing.counter);
 else accent('out',0,0,0,.4,.75,hit+.17);
}
// Filtered air, rushes of water and the engine rumble all come from one
// stereo noise bed. This bus does not compete with the limit on one-shots.
function stopAir(){
 if(!wind)return;
 if(wind.layer){wind.layer.stop();wind.layer.disconnect();wind.room.disconnect();}
 wind.source.stop();wind.source.disconnect();wind.filter.disconnect();wind.gain.disconnect();
 wind=null;
}
const acoustics={
 vault:[460,.58,.21],rugfall:[890,.33,.13],whale:[116,2.1,.19],
 launch:[173,1.15,.22],tank:[243,1.3,.16],reef:[660,.71,.12]
};
function air(g){
 if(!context||context.state!=='running'||g.over||muted||!mix.world||document.hidden){stopAir();return;}
 // Older rounds identify the venue directly (for example "reef").
 const venue=modes[g.mode]?.venue??g.mode;
 if(!wind){
  if(!fieldNoise){
   fieldNoise=context.createBuffer(2,Math.ceil(context.sampleRate*3),context.sampleRate);
   let seed=414;
   for(let c=0;c<2;c++){
    const buf=fieldNoise.getChannelData(c);
    for(let i=0;i<buf.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;buf[i]=seed/2147483648-1;}
   }
  }
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  const [hz,q,strength]=acoustics[g.mode]||acoustics[venue]||acoustics.reef;
  gain.gain.value=0;filter.Q.value=q;filter.type='lowpass';filter.frequency.value=hz;
  source.buffer=fieldNoise;source.loop=true;source.connect(filter).connect(gain).connect(environment);
  source.start();wind={source,filter,gain,hz,strength};
 }
 // Match the acoustic space to the venue. Both edited 7s loops are
 // crossfaded offline. Decode only once gameplay and world audio are on.
 if(!placesLoading)placesLoading=loadEffect('places').then(b=>{places=b;}).catch(()=>{});
 if(places&&!wind.layer){
  const wet=g.mode==='whale'||venue==='reef'||venue==='tank';
  const layer=context.createBufferSource(),room=context.createGain();
  layer.buffer=places;layer.loop=true;
  layer.loopStart=wet?0:7;layer.loopEnd=layer.loopStart+7;
  layer.playbackRate.value=({whale:.86,rugfall:1.09,vault:.81})[g.mode]||({tank:1.12,launch:1,reef:1.04})[venue]||.94;
  room.gain.value=0;
  layer.connect(room).connect(environment);
  layer.start(0,layer.loopStart);
  Object.assign(wind,{layer,room});
 }
 const time=context.currentTime;
 const rise=g.hunt?.wave||g.sky?.storm||g.field?.wave||g.mode==='rug'&&g.event;
 wind.filter.frequency.setTargetAtTime(wind.hz*(1+.26*Math.sin(time*.75)+.16*Math.sin(time*1.73)+(rise?.45:0)),time,.12);
 wind.gain.gain.setTargetAtTime(wind.strength*(rise?1.25:wind.layer?.62:.91),time,.16);
 if(wind.room)wind.room.gain.setTargetAtTime(g.cut?.2:rise?.81:.59,time,.23);
}
function movement(g,you){
 const since=previousFrame;
 if(since===g.frame)return;
 if(g.frame<0){
  if(Math.ceil(-g.frame/ticks)<Math.ceil(-since/ticks))play('tap',0,.52,1.34,0);
  return;
 }
 if(since<0&&g.frame<ticks/2){
  if(buffer){play('cut',0,.47,.86,0);play('boom',.023,.27,1.41,0);}
  else denSound('go');
 }
 g.players.forEach((p,i)=>{
  const prior=strides[i],up=p.vy>.06&&p.h>0,ground=!!(p.h===0||p.deck>=0);
  if(prior&&prior.lives&&p.lives&&g.frame-since<=6){
   const volume=i===you?.27:.083,pan=p.x/10;
   if(p.evade&&!prior.slip)play('zip',0,volume,1.8,pan);
   else if(!p.stun&&up&&(!prior.up||p.airUsed>prior.airUsed)){
    play('air',0,volume*1.2,p.airUsed?1.76:1.28,pan);
   }else if(!prior.ground&&ground&&prior.vy<-.11){
    play('tap',0,volume*1.26,g.sky?1.13:.79,pan);
    if(prior.vy<-.38)play('hit',.006,volume*.63,.7,pan);
   }
   if(i===you&&p.notice&&p.flash>=37&&p.flash>prior.flash)denSound('pickup');
   else if(i===you&&p.cool===0&&prior.cool>0)play('coin',0,.17,1.65,0);
  }
  strides[i]={lives:p.lives,up,ground,vy:p.vy,airUsed:p.airUsed,slip:p.evade,cool:p.cool,flash:p.flash||0};
 });
}
let last=0,previousFrame=-1;
// The client can receive multiple snapshots of one tick, or skip a tick.
// Play each cue once at the first snapshot that crosses it.
function fieldAudio(g,you){
 const since=previousFrame<g.frame?previousFrame:g.frame===previousFrame?g.frame:-1;
 previousFrame=g.frame;
 if(g.frame<0||since===g.frame)return;
 const crossed=at=>at>=0&&since<at&&at<=g.frame&&g.frame-at<5;
 const {wallet,beacon,ball,storm}=g.sky||{};
 if(g.vault){
  if(crossed(g.vault.pass))play('zip',0,.35,1.43,0);
  if(crossed(g.vault.loose))play('tap',0,.34,.65,0);
  if(crossed(g.vault.scored))for(let i=0;i<3;i++)play('coin',i*.09,.5,.92+i*.31,0);
 }
 if(g.rugs?.some(d=>d.fall&&crossed(d.fall-30)))play('tap',0,.56,.67,0);
 if(g.rugs?.some(d=>d.fall&&crossed(d.fall)))play('cut',0,.64,.65,0);
 if(crossed(g.hunt?.wave?.at-38))play('spring',0,.5,.54,0);
 if(crossed(g.hunt?.wave?.at))play('boom',0,.65,.71,0);
 if(crossed(g.hunt?.cancelled))play('zip',0,.51,1.48,0);
 if(wallet){
  if(crossed(wallet.passed))play('tap',0,.53,.76,0);
  for(const n of [3,2,1])if(crossed(wallet.at-n*ticks))play('coin',0,wallet.owner===you?.54:.21,1.7-n*.24,0);
 }
 if(ball){
  if(crossed(ball.hit))play('spring',0,.45,1.68,ball.x/12);
  if(crossed(ball.goal)){
   play('boom',0,.53,1.22,ball.side*.46);
   play('coin',.04,.67,1.04,0);play('coin',.16,.52,1.58,0);
  }
 }
 if(beacon&&crossed(beacon.next-8*ticks))play('coin',0,.29,1.28,0);
 if(storm){
  if(crossed(g.frame-storm.age))play('zip',0,.41,storm.bull?1.31:.68,0);
  if(crossed(g.frame-storm.age+60))play(storm.bull?'spring':'boom',0,.61,.92,0);
 }
 for(const d of g.field?.drops||[])if(crossed(d.ready))play('coin',0,.32,1.77,d.x/11);
 for(const s of g.shots||[])if(crossed(s.born))play(voices[s.form],0,s.i===you?.5:.23,1.5,s.x/13);
 const pet=g.players[you];
 if(crossed(pet?.steerAt))play('air',0,.39,1.68,pet.x/10);
 if(crossed(pet?.traitAt)){
  const form=formOf(pet.gear);
  play(['water','zip','air','hit','spring','cut','water','coin','hit','spring'][form],0,.38,[1.6,1.8,1.15,1.75,1.3,1.5,.85,1.12,.76,.93][form],0);
 }
 if(g.players[you]?.flash===42)play('coin',0,.56,1.19,0);
}

const charging=new Map();
// Use only the leading sound while a cast can still be interrupted.
// Misses, blocks and cancellations never play the impact layer.
function windup(p,local){
 if(!context||context.state!=='running'||!arsenal||muted||document.hidden||!mix.effects||sources.size>=28)return;
 const form=beds[formOf(p.gear)];
 const part=Math.min(.38,p.charge/ticks);
 if(part<.065)return;
 const start=[.194,.434,.062,0,.18][form];
 const rate=Math.min(1.65,(strikes[form]-start)/part);
 const gain=context.createGain(),source=context.createBufferSource(),time=context.currentTime;
 source.buffer=arsenal;source.playbackRate.value=rate;
 gain.gain.setValueAtTime(0,time);
 gain.gain.linearRampToValueAtTime(local?.69:.36,time+.009);
 gain.gain.setValueAtTime(local?.69:.36,time+part-.025);
 gain.gain.linearRampToValueAtTime(0,time+part);
 panEffect(source,gain,p.x/11);
 source.start(time,2.4*form+start,part*rate);
 return source;
}
export function beginAudio(game){
 wasOver=false;strides.length=0;
 previousFrame=game?.frame??-1;last=game?.serial||0;charging.clear();silence();
}
export function matchSound(game,you){
 air(game);
 if(!game.over)movement(game,you);
 if(game.over&&!wasOver){
  play('boom',0,.31,.8,0);
  if(game.winner===you||game.winners?.includes(you))play('coin',.19,.47,1.23,0);
 }
 wasOver=!!game.over;
 fieldAudio(game,you);
 if(game.frame<0||game.serial<last){last=0;charging.clear();}
 game.players.forEach((p,i)=>{
  if(game.over||!p.lives||!p.charge){
   const source=charging.get(i);
   if(source&&!p.burst&&sources.has(source))source.stop();
   charging.delete(i);
  }else if(!charging.has(i))charging.set(i,windup(p,i===you));
 });
 // Prefer local contact when a single sweep hits several rivals.
 // Emit one transient per swing, including the low end.
 const played=new Map();
 for(const e of game.impacts||[]){
  if(e.id<=last||game.frame-e.at>5)continue;
  const key=e.kind==='hit'?e.at+'-'+e.i+'-'+e.move:e.id;
  if(!played.has(key)||e.j===you)played.set(key,e);
 }
 // Budget simultaneous transients for the player before distant exchanges.
 if(!played.size){last=game.serial;return;}
 const nearby=e=>e.i===you||e.j===you;
 const cues=[...played.values()];
 if(cues.length>1)cues.sort((a,b)=>Number(nearby(b))-Number(nearby(a)));
 for(const e of cues){
  const p=game.players[e.i];
  const local=nearby(e);
  if(!local&&(e.kind==='miss'||sources.size>=16))continue;
  if(e.kind==='hit'&&(e.move===5||e.move===4)){
   spotlight(formOf(p.gear),0,e.move===5,e.x/11,local?.85:.41);
  }
  accent(e.kind,e.move,formOf(p.gear),p.species,e.x/11,local?1:.49,0,e.precision);
 }
 last=game.serial;
}

// Reuse the local effects with a slower envelope for the last contact.
export function finishSound(hit,side=1){
 if(hit){
  play('fracture',0,.82,.83,.11*side);
  thump(.006,.64,1.3);
  play('tap',0,.67,.91,-.22*side);play('hit',.007,.82,.54,.14*side);
  play('boom',.054,.39,.79,-.08*side);
  play('air',.31,.53,.52,-.35*side);
  play('zip',.55,.47,.68,.48*side);
 }else{
  thump(.01,.56,1);
  play('cut',0,.68,.85,.18);play('boom',.019,.72,1.22,0);
 }
}
