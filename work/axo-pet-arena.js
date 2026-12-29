import {kitFor,formMove,canLink,readyToStrike,defense,airborne,stunt} from './axo-pet-combat.mjs';
import {skyWidth,goalX,goalY} from './axo-pet-sky.mjs';
import {soundButton,beginAudio,matchSound,silence,finishSound,spotlight} from './sound.js';
import {fighter,reef,cpu,advance,ticks,ringRadius,modes,modeOf,cheers,capacity,powers,terrain,venues,holdGoal,bagGoal,recovery,techniques} from './reef.js';
import {display,getLook,toggleCamera,isWide} from './scene.js';
import {pets,styles,formOf,portraitPath} from './battle.js';
import {finishFrame,contactMs,outMs,cutMs} from './axo-pet-finish.mjs';
const $=id=>document.getElementById(id);
const colors=['#ffc16c','#ff7184','#66c8ff','#da8aff'];
let ws,interval,snapshot,stamp='',keys=new Set(),local=false,preview,invite='';
let reel=0,watched=false,rotation=0;
const rotationOrder=[5,3,7,0,6,4,1,2];
const still=matchMedia('(prefers-reduced-motion: reduce)');
const tapped=new Set();
function press(key){keys.add(key);tapped.add(key);}
function inputs(){
 const held=key=>keys.has(key)||tapped.has(key);
 const packet={
 action:'input',x:Number(held('right'))-Number(held('left')),z:Number(held('down'))-Number(held('up')),
 jump:held('jump')||!!snapshot?.game?.sky&&held('up'),toss:held('toss'),smash:held('smash'),dash:held('dash'),block:held('block'),pulse:held('pulse'),special:held('special'),pet:held('pet')
 };
 tapped.clear();return packet;
}
export function stopArena(leave=true){
 endCut();watched=false;silence();clearInterval(interval);keys.clear();tapped.clear();stamp='';snapshot=null;local=false;
 if(ws){const s=ws;ws=null;if(s.readyState===1&&leave)s.send('{"action":"leave"}');s.close();}
}
export const playing=()=>!!ws||local;
const keyMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'pulse',ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'block',KeyK:'block',KeyJ:'jump',KeyF:'special',KeyE:'pet',KeyR:'toss',KeyC:'smash'};
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(!snapshot?.game||snapshot.game.over||!keyMap[e.code]||e.target.matches('input,textarea'))return;
 e.preventDefault();
 if(type==='keydown'){if(!e.repeat)press(keyMap[e.code]);}
 else keys.delete(keyMap[e.code]);
});
window.addEventListener('blur',()=>{keys.clear();tapped.clear();});
window.addEventListener('pagehide',()=>stopArena(false));
function controls(me){
 const tech=techniques[me.species],kit=kitFor(me),title=kit.ultimate.name;
 $('map').scrollIntoView({block:'center',behavior:'instant'});
 const pad=$('controls');
 pad.innerHTML='<div class="dpad">'+[['left','←'],['up','↑'],['down','↓'],['right','→']].map(([k,t])=>'<button aria-label="'+k+'" data-pad="'+k+'">'+t+'</button>').join('')+'</div><div class="buttons"><button data-pad="jump" aria-keyshortcuts="J" title="J · Tap twice to double jump. Attack in midair to juggle.">Jump</button><button id="evade" data-pad="dash" aria-keyshortcuts="Shift" title="Shift · Dodge in place or move to dash">Dodge</button><button data-pad="pulse" id="strike" aria-keyshortcuts="Space" title="Space · Chain three strikes or counter after a timed defense">Attack</button><button id="block" data-pad="block" aria-keyshortcuts="Q K" title="Hold Q to block. Tap just before impact to parry.">Block</button><button data-pad="pet" id="petStrike" aria-keyshortcuts="E" title="'+kit.super.name+' · '+kit.super.text+'">E · Pet</button><button data-pad="special" id="special" aria-keyshortcuts="F" title="'+title+' · F · '+tech.text+'">F · Ult</button><button id="toss" data-pad="toss" aria-keyshortcuts="R" title="R · '+kit.toss.name+' · Parry a projectile to reflect it">R · Toss</button><button id="smash" data-pad="smash" aria-keyshortcuts="C" title="C · Pump it on the ground or Panic sell in the air">C · Lift</button></div>';
 if(snapshot.game.sky){
  pad.querySelector('[data-pad="down"]').ariaLabel='Drop through platform';
  pad.querySelector('[data-pad="up"]').ariaLabel='Jump';
 }
 const lens=$('cameraMode');
 const cameraLabel=()=>{
  const wide=isWide()||still.matches;
  lens.disabled=still.matches;lens.setAttribute('aria-pressed',String(wide));
  lens.title=still.matches?'Wide view · Reduced motion':wide?'Follow the fight':'Show the whole stage';
  lens.setAttribute('aria-label','Wide camera');lens.textContent=wide?'⊞':'◎';
 };
 cameraLabel();lens.onclick=()=>{toggleCamera();cameraLabel();};
 for(const b of pad.querySelectorAll('button')){
  b.onpointerdown=e=>{e.preventDefault();press(b.dataset.pad);b.setPointerCapture(e.pointerId);};
  b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>keys.delete(b.dataset.pad);
  b.onclick=e=>{if(e.detail===0)tapped.add(b.dataset.pad);};
 }
}
function showCheer({seat,index}){
 const row=$('cheers'),player=snapshot?.game?.players[seat];
 if(!row||!player||!cheers[index])return;
 const label=document.createElement('span');
 label.textContent=(seat===snapshot.you?'You':'P'+(seat+1)+' · '+kitFor(player).name)+'  '+cheers[index];
 label.style.color=seat===snapshot.you?'#baff47':colors[seat];
 row.append(label);setTimeout(()=>label.remove(),2200);
}
function reactions(){
 const row=$('reactions');
 if(local)return;
 row.innerHTML=cheers.map((txt,index)=>'<button data-cheer="'+index+'">'+txt+'</button>').join('');
 row.onclick=e=>{
  const b=e.target.closest('[data-cheer]');
  if(!b||ws?.readyState!==1)return;
  ws.send(JSON.stringify({action:'cheer',index:Number(b.dataset.cheer)}));
  for(const button of row.children)button.disabled=true;
  setTimeout(()=>{for(const button of row.children)button.disabled=false;},2550);
 };
}
function stageHint(mode,arcade){
 if(mode.title)return 'Double jump to climb. Tap ↓ to drop or fast-fall.'+(arcade?' Escape the red floor and ride the green launch.':' Fixed platforms, no drops.');
 return arcade?terrain[mode.venue]:'Plain ring · No pickups or obstacles.';
}
function objective(g,you){
 const {beacon:b,ball,wallet:w}=g.sky;
 const name=i=>i===you?'You':g.players.some((p,j)=>j!==i&&formOf(p.gear)===formOf(g.players[i].gear))?'P'+(i+1):kitFor(g.players[i]).name;
 if(b){
  const next=g.sky.pads[b.upcoming];
  const direction=next?(next.x<-1?'Next left':next.x>1?'Next right':next.h>4?'Next top':'Next middle'):'Moves in';
  return '◆ '+(b.contested?'Contested':b.owner===you?'Holding':b.owner!=null?name(b.owner)+' holding':'Claim gold')+' · '+direction+' '+Math.ceil((b.next-g.frame)/ticks)+'s';
 }
 if(w&&g.frame-w.burnAt<19)return name(w.burned)+' · Wallet burned!';
 if(w&&w.owner!=null)return (w.owner===you?'Pass it!':name(w.owner)+' has wallet')+' · '+((w.at-g.frame)/ticks).toFixed(1)+'s';
 if(ball)return ball.wait?'GOAL · '+name(ball.scorer):ball.owner==null?'Hit the ball · Either gate':'Last touch · '+name(ball.owner);
 return '';
}
function flatSky(g,you){
 const {pads,ball,wallet,beacon}=g.sky;
 const scale=44/skyWidth;
 const tile=(p,t,c,w=0)=>'<i style="left:'+(50+p.x*scale)+'%;bottom:'+(9+p.h*8.75)+'%;color:'+c+(w?';width:'+w*2*scale+'%;background:currentColor;height:4px':'')+'">'+t+'</i>';
 return '<div class="skyFallback">'+tile({x:0,h:0},'',g.sky.storm?(g.sky.storm.bull?'lime':'#ff5972'):'silver',skyWidth)+
  pads.map((a,i)=>tile(a,'',beacon?.pad===i?'gold':'#8fcff3',a.w)).join('')+
  (beacon?.upcoming!=null?tile(pads[beacon.upcoming],'NEXT','#a6fff6'):'')+
  (ball?tile({x:-goalX,h:goalY},'◯','lime')+tile({x:goalX,h:goalY},'◯','lime')+tile(ball,'⚽','gold'):'')+
  (g.field?.drops||[]).map(d=>tile(d,powers[d.kind].icon,powers[d.kind].color)).join('')+
  g.shots.map(o=>tile(o,'✦','#fff')).join('')+
  g.players.map((a,i)=>!a.lives?'':tile(a,(wallet?.owner===i?'⚠ ':'')+(i===you?'You':i+1),i===you?'#baff47':colors[i])).join('')+'</div>';
}
function flatField(game){
 if(!game.field)return '';
 const {radius:r,stretch,field}=game;
 const pos=o=>'left:'+(50+o.x*50/(r*stretch))+'%;top:'+(50+o.z*50/r)+'%;width:'+100*(o.r||.54)/(r*stretch)+'%;';
 const wave=field.wave?'<div class="fallbackWave" style="top:'+(50+field.wave.z*50/r)+'%"></div>':'';
 return wave+field.props.filter(o=>o.hp!==0).map(o=>'<strong class="obstacle '+o.kind+'" style="'+pos(o)+'">'+
  ({crate:'▣',jet:'⇈',deck:'◆',rail:'▰',bumper:'×'})[o.kind]+'</strong>').join('')+
  field.drops.map(d=>'<strong class="obstacle" style="'+pos(d)+'color:'+powers[d.kind].color+'">'+powers[d.kind].icon+'</strong>').join('');
}
function endCut(){
 cancelAnimationFrame(reel);reel=0;
 const box=document.querySelector('#reef .finalCut');
 if(box){box.hidden=true;box.querySelector('button').onclick=null;}
}
// This never advances the match. Incoming results (XP and rematch votes)
// replace the stored snapshot, but do not restart a replay.
function replay(game,you){
 const box=document.querySelector('#reef .finalCut'),map=$('map');
 const {hit,a}=game.finish;
 const winner=kitFor(game.players[a]);
 const name=hit?(formMove(winner,hit.move)?.name||winner.ultimate.name):game.sky?.wallet?.burnAt===game.frame?'Wallet burned':'Ring out';
 const start=performance.now();
 let struck=false,ended=false;
 beginAudio(game);keys.clear();tapped.clear();
 if(hit&&(hit.move===4||hit.move===5))spotlight(formOf(game.players[a].gear),contactMs/1000,hit.move===5,.22);
 box.hidden=false;box.classList.remove('out');
 box.querySelector('strong').textContent=(hit?winner.name+'  /  '+name+'  +'+hit.damage+'%':name);
 box.style.setProperty('--tone',winner.color);
 $('clock').textContent='K.O.';$('controls').hidden=true;$('chainMeter').hidden=true;
 $('objective').hidden=true;$('perk').textContent='';$('cheers').replaceChildren();$('verdict').textContent='Final replay';
 function done(){
  endCut();silence();
  if(snapshot?.game.over)render(snapshot);
 }
 box.querySelector('button').onclick=done;
 function play(time){
  const ms=Math.max(0,time-start);
  if(!map.isConnected||!snapshot?.game.over){endCut();return;}
  if(ms>=cutMs||still.matches){done();return;}
  if(!struck&&ms>=contactMs){struck=true;if(hit)finishSound(true);}
  if(!ended&&ms>=outMs){ended=true;box.classList.add('out');finishSound(false);}
  box.style.setProperty('--played',ms/cutMs);
  const scene=finishFrame(game,ms);
  display(map,'reef',scene.players,scene,you);
  reel=requestAnimationFrame(play);
 }
 play(start);
}
function render(data){
 const {game,you,online,players,forms,xp}=data;snapshot=data;
 const root=$('reef');if(!root)return;
 const mode=modeOf(game?.mode||data.mode),challenge=modes[mode],place=challenge.title||venues[challenge.venue];
 const diamond=mode==='diamond';
 if(!game){
  const current=JSON.stringify([players,online,forms,data.mode,you]);
  if(current===stamp)return;stamp=current;
  const url=location.origin+'/pet/#invite='+data.id;
  const seats=players.map((x,i)=>{
   const gear={form:forms?.[i]},pet=kitFor({gear});
   return '<strong style="color:'+pets[x].color+'"><img alt="" src="'+portraitPath(x,gear,getLook())+'"><span>P'+(i+1)+' · '+pet.name+
    (i===you?' · You':'')+'<small>'+pets[x].name+(online[i]?'':' · Offline')+'</small></span></strong>';
  }).join('');
  root.innerHTML='<div class="card waiting"><span class="kicker">Invite only · '+(capacity(mode)===2?'2':'2–4')+' players · '+place+'</span><h2>'+challenge.name+'</h2><p>'+challenge.goal+'</p><p>'+(stageHint(challenge,data.arcade))+'</p><p>Share this link privately. The host starts the match when everyone is here.</p><div class="roster">'+seats+'</div><div class="invite"><input aria-label="Private invite" readonly value="'+url+'"><button id="copy">Copy invite</button></div>'+(you===0?'<button class="go" id="start" '+(players.length<2||!online.every(Boolean)?'disabled':'')+'>Start match →</button>':'<p>Waiting for the host…</p>')+'<button class="minor" data-nav="battle">Leave</button></div>';
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copy').textContent='Copied';}catch{root.querySelector('input').select();}};
  if($('start'))$('start').onclick=()=>ws?.send('{"action":"start"}');
  return;
 }
 const kit=kitFor(game.players[you]);
 if(!$('map')){
  beginAudio(game);
  root.innerHTML='<article class="card live"><div class="liveTop"><strong><small>'+(local?'Practice':'Live match')+'<span> · '+place+'</span></small>'+challenge.name+'</strong><span id="clock"></span><div><button type="button" id="cameraMode"></button>'+soundButton()+'<button data-nav="battle">Exit</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div><div id="roster" class="roster"></div><div class="arenaView"><div id="objective" hidden></div><div id="map" class="stage" data-venue="'+challenge.venue+'"><div class="flat"></div></div><div class="chainMeter" id="chainMeter" style="--fighter:'+kit.color+'" hidden><b></b><span></span><i></i></div><div class="finalCut" hidden><div class="reelTitle"><span>FINAL REPLAY</span><strong></strong></div><b>K.O.</b><button type="button" class="skipCut">Skip ›</button><i></i></div><div id="cheers" role="status"></div><div id="perk" role="status"></div></div><div id="verdict"></div><div id="controls"></div><div id="reactions" aria-label="Room reactions"></div><p class="small">WASD or arrows · J twice to double jump · Q blocks · Shift dodges · Space counters after a parry<br><strong>R · '+kit.toss.name+'</strong> · '+kit.toss.tip+' Parry to reflect. <strong>C · Pump it</strong> · Launch a rival or slam down from the air.<br><strong>Hold Space</strong> · '+kit.combo.map(a=>a.name).join(' → ')+'<br><strong>E · '+kit.super.name+'</strong> · '+kit.super.text+' <strong>F · '+kit.ultimate.name+' · '+styles[game.players[you].species].ultimate+'</strong> · '+techniques[game.players[you].species].text+'<br>'+challenge.goal+' More damage means bigger knockback.'+'<br>'+stageHint(challenge,!!game.field)+'</p></article>';
  controls(game.players[you]);reactions();
 }
 const all=game.players,me=all[you];
 if(!game.over){watched=false;if(reel)endCut();}
 if(reel)return;
 if(game.over&&game.finish&&!watched&&!still.matches&&$('map').querySelector('canvas')){
  watched=true;replay(game,you);return;
 }
 matchSound(game,you);
 const meter=$('chainMeter'),chaining=canLink(me);
 const finisher=(me.swing===3||me.swing===9)&&game.impacts.some(e=>e.i===you&&e.move===me.swing&&e.at===me.struckAt&&e.kind==='hit');
 const focus=me.charge||me.cast||me.pulse>10&&[4,5,6].includes(me.swing);
 meter.hidden=game.over||!me.lives||!(chaining||finisher||me.counter||focus);
 if(!meter.hidden&&focus&&!me.counter&&!chaining){
  const ult=me.charge||!me.cast&&me.swing===5;
  const title=ult?'F':'E',label=ult?kit.ultimate.name:kit.super.name;
  meter.classList.remove('counter');
  if(meter.firstChild.textContent!==title||meter.children[1].textContent!==label){
   meter.firstChild.textContent=title;meter.children[1].textContent=label;
  }
  const load=me.charge?1-me.charge/techniques[me.species].windup:me.cast?1-me.cast/kit.super.windup:(me.pulse-10)/11;
  meter.lastChild.style.transform='scaleX('+load+')';
 }else if(!meter.hidden){
  const n=finisher?3:me.chain,air=me.airChain||me.swing===9,sequence=air?kit.air:kit.combo;
  const title=me.counter?'↩':(air?'AIR ':'')+n+'×';
  const label=me.counter?'Attack now · '+kit.counter.name:sequence[n-1].name+(finisher?'!':' › '+sequence[n].name);
  meter.classList.toggle('counter',!!me.counter);
  if(meter.firstChild.textContent!==title||meter.children[1].textContent!==label){
   meter.firstChild.textContent=title;meter.children[1].textContent=label;
  }
  meter.lastChild.style.transform='scaleX('+(me.counter?me.counter/defense.window:finisher?1:me.follow/(air?15:24))+')';
 }
 display($('map'),'reef',all,game,you);
 if($('map').dataset.fallback||$('map').dataset.loading){
  const e=game.event,rx=game.radius*game.stretch,token=game.mode==='bags';
  const marker=!e?'':'<div class="fallbackEvent '+(token?'loot':diamond?'diamond':'zone')+'" style="left:'+(50+50*e.x/rx)+'%;top:'+(50+50*e.z/game.radius)+'%;width:'+(token?12:100*e.radius/rx)+'%">'+(token?'₿':diamond?'♦':'!')+'</div>';
  $('map').innerHTML=game.sky?flatSky(game,you):'<div class="flat" style="aspect-ratio:'+game.stretch+';width:'+game.radius/ringRadius*100+'%">'+flatField(game)+marker+all.map((p,i)=>!p.lives?'':'<i style="left:'+(50+50*p.x/rx)+'%;top:'+(50+50*p.z/game.radius)+'%;background:'+(i===you?'#baff47':colors[i])+'">'+(i===you?'You':i+1)+'</i>').join('')+'</div>';
 }
 const cue=$('objective'),note=!game.over&&game.frame>=0&&game.sky?objective(game,you):'';
 if(cue.textContent!==note)cue.textContent=note;
 cue.hidden=!note;
 cue.classList.toggle('danger',game.sky?.wallet?.owner===you);
 const bonus=me.lives&&!game.over&&powers[me.notice||me.buff];
 const perk=$('perk');
 const message=bonus?bonus.icon+' '+bonus.title+(me.notice?' · '+bonus.info:' · '+Math.ceil(me.left/ticks)+'s'):'';
 if(perk.textContent!==message){perk.textContent=message;if(bonus)perk.style.color=bonus.color;}
 const hud=all.map((p,i)=>'<span class="'+(game.sky?.wallet?.owner===i?'burning':'')+'" style="color:'+(i===you?'#baff47':colors[i])+'">'+'<img alt="" src="'+portraitPath(p.species,p.gear,getLook())+'">'+(p.lives&&p.buff?'<i style="color:'+powers[p.buff].color+'" title="'+powers[p.buff].title+'">'+powers[p.buff].icon+'</i>':'')+(i===you?'You':kitFor(p).name)+' <em>'+(p.lives?'♥ ×'+p.lives:'')+'</em>'+(game.mode==='ball'?'<strong class="balance">⚽ '+p.bags+'/3</strong>':game.mode==='bags'?'<strong class="balance">● '+p.bags+'</strong>':diamond||game.sky?.beacon?'<strong class="balance">♦ '+(p.held/ticks).toFixed(1)+'s</strong>':'')+'<b>'+(p.lives?p.damage+'%':'Out')+'</b></span>').join('');
 if(stamp!==hud){$('roster').style.setProperty('--n',all.length);$('roster').innerHTML=hud;stamp=hud;}
 const clock=game.frame<0?'Ready · '+Math.ceil(-game.frame/ticks):game.over?'Finished':Math.ceil(90-game.frame/ticks)+'s';
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 if(game.over){
  $('controls').hidden=true;keys.clear();tapped.clear();$('verdict').classList.remove('danger','tideAlert');
  const votes=data.votes||[];
  const replay=local?'<button class="go" data-action="practice">Play again</button>':
    '<button class="go" id="rematch" '+(votes[you]?'disabled':'')+'>'+(votes[you]?'Waiting for rivals':'Vote for rematch')+' · '+votes.filter(Boolean).length+'/'+all.length+'</button>';
  $('verdict').innerHTML='<h2>'+(game.winner===null?'Draw':game.winner===you?'You won!':kitFor(all[game.winner]).name+' wins')+'</h2><p>'+all[you].ko+' knockouts'+(game.mode==='bags'?' · '+me.bags+' coins':game.mode==='ball'?' · '+me.bags+' goals':diamond||game.sky?.beacon?' · '+(me.held/ticks).toFixed(1)+'s held':'')+(xp?' · +10 play XP':local?' · Practice match':'')+'</p>'+replay+'<button class="minor" data-nav="battle">Back to arena →</button>';
  if($('rematch'))$('rematch').onclick=()=>{if(ws?.readyState===1)ws.send('{"action":"rematch"}');};
 }else{
  $('controls').hidden=false;
  const ward=$('block'),escape=$('evade'),attack=$('strike');
  ward.style.setProperty('--guard',me.guardHP+'%');
  ward.setAttribute('aria-pressed',String(!!me.blocking));
  const guardWord=me.guardHP<18&&!me.blocking?'Rest':'Block';
  if(ward.textContent!==guardWord)ward.textContent=guardWord;
  ward.classList.toggle('low',me.guardHP<25);
  ward.setAttribute('aria-label','Block · '+me.guardHP+'% guard');
  escape.style.setProperty('--dodge',Math.round((1-me.dash/defense.cool)*100)+'%');
  const dodge=me.evade?'Slip':me.dash?(me.dash/ticks).toFixed(1)+'s':'Dodge';
  if(escape.textContent!==dodge)escape.textContent=dodge;
  escape.setAttribute('aria-label','Dodge · '+(me.dash?dodge:'Ready'));
  const name=me.counter?'Counter':airborne(me)?'Air hit':'Attack';
  if(attack.textContent!==name)attack.textContent=name;
  attack.classList.toggle('counter',!!me.counter);
  const sig=$('petStrike');
  const petLabel=me.cast?'Cast':me.petCool?Math.ceil(me.petCool/ticks)+'s':'E · Pet';
  if(sig.textContent!==petLabel)sig.textContent=petLabel;
  sig.style.setProperty('--ready',Math.round((1-me.petCool/kit.super.cool)*100)+'%');
  sig.setAttribute('aria-label',kit.super.name+' · '+(me.petCool?petLabel:'Ready'));
  const power=$('special');
  const label=me.cool&&!me.charge?Math.ceil(me.cool/ticks)+'s':'F · Ult';
  if(power.textContent!==label)power.textContent=label;
  power.style.setProperty('--ready',Math.round((1-me.cool/recovery)*100)+'%');
  power.setAttribute('aria-label',kit.ultimate.name+' · '+(me.cool?label:'Ready'));
  for(const key of ['toss','smash']){
   const b=$(key),left=me[key+'Cool'],air=airborne(me);
   const name=key==='toss'?'R · Toss':air?'C · Dive':'C · Lift';
   const label=left?(left/ticks).toFixed(1)+'s':name;
   if(b.textContent!==label)b.textContent=label;
   b.style.setProperty('--ready',Math.round((1-left/stunt[key])*100)+'%');
   b.setAttribute('aria-label',name+' · '+(left?label:'Ready'));
  }
  const storm=game.sky?.storm;
  const warning=storm&&(storm.bull?'Bull run · Floor launches':'Sell-off · Jump off the floor')+(storm.age<60?' in '+((60-storm.age)/ticks).toFixed(1)+'s':'!');
  const hold=game.event?.contested?'Contested · Time paused':game.event?.owner===you?'You hold the diamond':game.event?.owner!=null?'Rival holding · Push them out':'Hold the diamond for '+holdGoal/ticks+'s';
  const tide=game.field?.wave;
  const alert=tide?.age<0?'Purple tide from '+(tide.direction===1?'above':'below')+' in '+(-tide.age/ticks).toFixed(1)+'s':'Purple tide · Jump or take high ground';
  const challengeText=game.frame<0?challenge.goal:storm?warning:tide?alert:diamond?hold:game.mode==='bags'?'Collect '+bagGoal+' coins':game.mode==='rug'&&game.event?'Rug pull in '+((game.event.at-game.frame)/ticks).toFixed(1)+'s · Jump or dash':'';
  const status=me.stun&&!me.guardHP?'Guard broken':me.counter?'Counter · Press Attack':me.blocking?'Blocking · '+me.guardHP+'%':me.guardHP<18?'Release block to recharge':me.evade?'Dodge':me.cast?kit.super.name+'…':me.charge||me.burst?kit.ultimate.name+'!':
   me.hooked&&readyToStrike(me)?'Reeled in · Attack now!':me.pulse>10?formMove(kit,me.swing)?.name:me.inv?'Shield active':chaining?'Keep attacking':game.sky?airborne(me)?me.airUsed>=(me.buff==='moon'?2:1)?'↓ Fast-fall':'J · Air jump  /  ↓ Fast-fall':'Double jump · ↓ Drop':'Hold Space to combo';
  const message=!all[you].lives?'You’re out · Spectating':game.frame<0?challengeText:[challengeText,status].filter(Boolean).join(' · ');
  if($('verdict').textContent!==message)$('verdict').textContent=message;
  $('verdict').classList.toggle('danger',game.mode==='rug'&&!!game.event||!!storm&&!storm.bull);
  $('verdict').classList.toggle('tideAlert',!!tide);
 }
}
export function tourArena(p,mode,arcade){
 stopArena();local=true;
 const challenge=modes[mode],place=challenge.title||venues[challenge.venue];
 const game=reef([fighter(p.species,p.gear),fighter((p.species+1)%6,{form:formOf(p.gear)===3?2:3})],mode,arcade);
 game.tour={yaw:-.34,pitch:.462,paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
 for(const f of game.players)f.inv=0;
 const root=$('reef');
 root.innerHTML='<article class="card live tour"><div class="liveTop"><strong><small>3D arena tour</small>'+place+'</strong>'+
  '<div><button data-nav="battle">Back</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div>'+
  '<div class="stage" data-venue="'+challenge.venue+'" id="map"></div>'+
  '<div class="orbit"><button aria-label="Orbit left" id="turnLeft">↶</button><button id="rotate"></button><button aria-label="Orbit right" id="turnRight">↷</button>'+
  '<button class="spar" data-action="practice">Play '+challenge.name+'</button></div><p class="small">Drag to orbit or change elevation. '+(stageHint(challenge,arcade))+'</p></article>';
 const map=$('map'),cam=game.tour;
 const label=()=>{$('rotate').textContent=cam.paused?'Spin':'Pause';};
 label();
 $('turnLeft').onclick=()=>{cam.yaw-=Math.PI/4;};
 $('turnRight').onclick=()=>{cam.yaw+=Math.PI/4;};
 $('rotate').onclick=()=>{cam.paused=!cam.paused;label();};
 display(map,'reef',game.players,game);
 map.scrollIntoView({block:'center',behavior:'instant'});
}
export function enter(p,code,practice=false,mode='classic',arcade=true){
 stopArena();preview=p;invite=code;local=practice;
 const root=$('reef');root.replaceChildren();
 if(practice){
  const first=rotation++%rotationOrder.length;
  const bots=rotationOrder.slice(first).concat(rotationOrder.slice(0,first))
   .filter(f=>f!==formOf(p.gear)).slice(0,capacity(mode)-1);
  const game=reef([fighter(p.species,p.gear),...bots.map((form,i)=>fighter((p.species+i+1)%6,{form}))],mode,arcade);
  const data={game,you:0};render(data);
  interval=setInterval(()=>{
   advance(game,[inputs(),...bots.map((_,i)=>cpu(game,i+1))]);render(data);
   if(game.over)clearInterval(interval);
  },1000/ticks);return;
 }
 root.textContent='Connecting to the arena…';
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/pet/arena'+(code?'?invite='+encodeURIComponent(code):'?mode='+modeOf(mode)+(arcade?'':'&stage=plain')));
 socket.onmessage=e=>{
  if(ws!==socket)return;
  const d=JSON.parse(e.data);
  if(d.action==='cheer'){showCheer(d);return;}
  invite=d.id;
  if(d.game?.over)sessionStorage.removeItem('axo-reef-room');
  else if(!snapshot||snapshot.game?.over)sessionStorage.setItem('axo-reef-room',d.id);
  render(d);
 };
 interval=setInterval(()=>{if(ws===socket&&socket.readyState===1&&snapshot?.game&&!snapshot.game.over)socket.send(JSON.stringify(inputs()));},1000/ticks);
 socket.onclose=e=>{
  if(socket!==ws)return;
  clearInterval(interval);ws=null;
  if(snapshot?.game?.over){
   const b=$('rematch');
   if(b){b.disabled=true;b.textContent='Room closed';}
   return;
  }
  root.innerHTML='<div class="card"><h3>Room disconnected</h3><p></p><button class="minor" data-nav="battle">Back to arena</button></div>';
  root.querySelector('p').textContent=e.reason||'Check your connection and signed wallet. Live rooms require WebSocket support.';
  if(invite&&e.code!==4003){
   const b=document.createElement('button');b.textContent='Reconnect';b.onclick=()=>enter(preview,invite);root.querySelector('div').append(b);
  }else sessionStorage.removeItem('axo-reef-room');
 };
}
