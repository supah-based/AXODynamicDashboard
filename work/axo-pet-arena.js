import {fighter,reef,cpu,advance,ticks,modes,modeOf,cheers,capacity,powers,terrain,venues,holdGoal,bagGoal,recovery,techniques} from './reef.js';
import {display,getLook} from './scene.js';
import {pets,styles,formOf,portraitPath} from './battle.js';
const $=id=>document.getElementById(id);
const colors=['#ffc16c','#ff7184','#66c8ff','#da8aff'];
let ws,interval,snapshot,stamp='',keys=new Set(),local=false,preview,invite='';
const inputs=()=>({
 action:'input',x:Number(keys.has('right'))-Number(keys.has('left')),z:Number(keys.has('down'))-Number(keys.has('up')),
 jump:keys.has('jump'),dash:keys.has('dash'),pulse:keys.has('pulse'),special:keys.has('special')
});
export function stopArena(leave=true){
 clearInterval(interval);keys.clear();stamp='';snapshot=null;local=false;
 if(ws){const s=ws;ws=null;if(s.readyState===1&&leave)s.send('{"action":"leave"}');s.close();}
}
export const playing=()=>!!ws||local;
const keyMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'pulse',ShiftLeft:'dash',KeyJ:'jump',KeyF:'special'};
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(!snapshot?.game||snapshot.game.over||!keyMap[e.code]||e.target.matches('input,textarea'))return;
 e.preventDefault();if(type==='keydown')keys.add(keyMap[e.code]);else keys.delete(keyMap[e.code]);
});
window.addEventListener('blur',()=>keys.clear());
window.addEventListener('pagehide',()=>stopArena(false));
function controls(me){
 const tech=techniques[me.species],title=styles[me.species].ultimate;
 $('map').scrollIntoView({block:'center',behavior:'instant'});
 const pad=$('controls');
 pad.innerHTML='<div class="dpad">'+[['left','←'],['up','↑'],['down','↓'],['right','→']].map(([k,t])=>'<button aria-label="'+k+'" data-pad="'+k+'">'+t+'</button>').join('')+'</div><div class="buttons"><button data-pad="jump">Jump</button><button data-pad="dash">Dash</button><button data-pad="pulse">Pulse</button><button data-pad="special" id="special" aria-keyshortcuts="F" title="'+title+' · F · '+tech.text+'">F · Ult</button></div>';
 for(const b of pad.querySelectorAll('button')){
  b.onpointerdown=e=>{e.preventDefault();keys.add(b.dataset.pad);if(ws?.readyState===1)ws.send(JSON.stringify(inputs()));b.setPointerCapture(e.pointerId);};
  b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>{setTimeout(()=>keys.delete(b.dataset.pad),48);};
 }
}
function showCheer({seat,index}){
 const row=$('cheers'),player=snapshot?.game?.players[seat];
 if(!row||!player||!cheers[index])return;
 const label=document.createElement('span');
 label.textContent=(seat===snapshot.you?'You':'P'+(seat+1)+' · '+pets[player.species].name)+'  '+cheers[index];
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
function flatField(game){
 if(!game.field)return '';
 const {radius:r,stretch,field}=game;
 const pos=o=>'left:'+(50+o.x*50/(r*stretch))+'%;top:'+(50+o.z*50/r)+'%;width:'+100*(o.r||.54)/(r*stretch)+'%;';
 const wave=field.wave?'<div class="fallbackWave" style="top:'+(50+field.wave.z*50/r)+'%"></div>':'';
 return wave+field.props.filter(o=>o.hp!==0).map(o=>'<strong class="obstacle '+o.kind+'" style="'+pos(o)+'">'+
  ({crate:'▣',jet:'⇈',deck:'◆',bumper:'×'})[o.kind]+'</strong>').join('')+
  field.drops.map(d=>'<strong class="obstacle" style="'+pos(d)+'color:'+powers[d.kind].color+'">'+powers[d.kind].icon+'</strong>').join('');
}
function render(data){
 const {game,you,online,players,xp}=data;snapshot=data;
 const root=$('reef');if(!root)return;
 const mode=modeOf(game?.mode||data.mode),challenge=modes[mode],place=venues[challenge.venue];
 const diamond=mode==='diamond';
 if(!game){
  const current=JSON.stringify([players,online,data.mode,you]);
  if(current===stamp)return;stamp=current;
  const url=location.origin+'/pet/#invite='+data.id;
  root.innerHTML='<div class="card waiting"><span class="kicker">Invite only · '+(capacity(mode)===2?'2':'2–4')+' players · '+place+'</span><h2>'+challenge.name+'</h2><p>'+challenge.goal+'</p><p>'+(data.arcade?terrain[challenge.venue]:'Plain ring · No pickups or obstacles.')+'</p><p>Share this link privately. The host starts the match when everyone is here.</p><div class="roster">'+players.map((x,i)=>'<strong style="color:'+pets[x].color+'">P'+(i+1)+' · '+pets[x].name+(i===you?' · You':'')+(!online[i]?' · Offline':'')+'</strong>').join('')+'</div><div class="invite"><input aria-label="Private invite" readonly value="'+url+'"><button id="copy">Copy invite</button></div>'+(you===0?'<button class="go" id="start" '+(players.length<2||!online.every(Boolean)?'disabled':'')+'>Start match →</button>':'<p>Waiting for the host…</p>')+'<button class="minor" data-nav="battle">Leave</button></div>';
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copy').textContent='Copied';}catch{root.querySelector('input').select();}};
  if($('start'))$('start').onclick=()=>ws?.send('{"action":"start"}');
  return;
 }
 if(!$('map')){
  root.innerHTML='<article class="card live"><div class="liveTop"><strong><small>'+(local?'Practice':'Live match')+'<span> · '+place+'</span></small>'+challenge.name+'</strong><span id="clock"></span><div><button data-nav="battle">Exit</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div><div id="roster" class="roster"></div><div class="arenaView"><div id="map" class="stage" data-venue="'+challenge.venue+'"><div class="flat"></div></div><div id="cheers" role="status"></div><div id="perk" role="status"></div></div><div id="verdict"></div><div id="controls"></div><div id="reactions" aria-label="Room reactions"></div><p class="small">Move with WASD or arrows · Space pulses · J jumps · Shift dashes. <strong>F · '+styles[game.players[you].species].ultimate+'</strong> · '+techniques[game.players[you].species].text+'<br>'+challenge.goal+' More damage means bigger knockback.'+(game.field?'<br>'+terrain[challenge.venue]:'')+'</p></article>';
  controls(game.players[you]);reactions();
 }
 const all=game.players,me=all[you];
 display($('map'),'reef',all,game,you);
 if($('map').dataset.fallback||$('map').dataset.loading){
  const e=game.event,rx=game.radius*game.stretch,token=game.mode==='bags';
  const marker=!e?'':'<div class="fallbackEvent '+(token?'loot':diamond?'diamond':'zone')+'" style="left:'+(50+50*e.x/rx)+'%;top:'+(50+50*e.z/game.radius)+'%;width:'+(token?12:100*e.radius/rx)+'%">'+(token?'₿':diamond?'♦':'!')+'</div>';
  $('map').innerHTML='<div class="flat" style="aspect-ratio:'+game.stretch+';width:'+game.radius/6*100+'%">'+flatField(game)+marker+all.map((p,i)=>!p.lives?'':'<i style="left:'+(50+50*p.x/rx)+'%;top:'+(50+50*p.z/game.radius)+'%;background:'+(i===you?'#baff47':colors[i])+'">'+(i===you?'You':i+1)+'</i>').join('')+'</div>';
 }
 const bonus=me.lives&&!game.over&&powers[me.notice||me.buff];
 const perk=$('perk');
 const message=bonus?bonus.icon+' '+bonus.title+(me.notice?' · '+bonus.info:' · '+Math.ceil(me.left/ticks)+'s'):'';
 if(perk.textContent!==message){perk.textContent=message;if(bonus)perk.style.color=bonus.color;}
 const hud=all.map((p,i)=>'<span style="color:'+(i===you?'#baff47':colors[i])+'">'+'<img alt="" src="'+portraitPath(p.species,p.gear,getLook())+'">'+(p.lives&&p.buff?'<i style="color:'+powers[p.buff].color+'" title="'+powers[p.buff].title+'">'+powers[p.buff].icon+'</i>':'')+(i===you?'You':pets[p.species].name)+' <em>'+(p.lives?'♥ ×'+p.lives:'')+'</em>'+(game.mode==='bags'?'<strong class="balance">● '+p.bags+'</strong>':diamond?'<strong class="balance">♦ '+(p.held/ticks).toFixed(1)+'s</strong>':'')+'<b>'+(p.lives?p.damage+'%':'Out')+'</b></span>').join('');
 if(stamp!==hud){$('roster').style.setProperty('--n',all.length);$('roster').innerHTML=hud;stamp=hud;}
 const clock=game.frame<0?'Ready · '+Math.ceil(-game.frame/ticks):game.over?'Finished':Math.ceil(90-game.frame/ticks)+'s';
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 if(game.over){
  $('controls').hidden=true;keys.clear();$('verdict').classList.remove('danger','tideAlert');
  const votes=data.votes||[];
  const replay=local?'<button class="go" data-action="practice">Play again</button>':
    '<button class="go" id="rematch" '+(votes[you]?'disabled':'')+'>'+(votes[you]?'Waiting for rivals':'Vote for rematch')+' · '+votes.filter(Boolean).length+'/'+all.length+'</button>';
  $('verdict').innerHTML='<h2>'+(game.winner===null?'Draw':game.winner===you?'You won!':pets[all[game.winner].species].name+' wins')+'</h2><p>'+all[you].ko+' knockouts'+(game.mode==='bags'?' · '+me.bags+' coins':diamond?' · '+(me.held/ticks).toFixed(1)+'s held':'')+(xp?' · +10 play XP':local?' · Practice match':'')+'</p>'+replay+'<button class="minor" data-nav="battle">Back to arena →</button>';
  if($('rematch'))$('rematch').onclick=()=>{if(ws?.readyState===1)ws.send('{"action":"rematch"}');};
 }else{
  $('controls').hidden=false;
  const power=$('special');
  const label=me.cool&&!me.charge?Math.ceil(me.cool/ticks)+'s':'F · Ult';
  if(power.textContent!==label)power.textContent=label;
  power.style.setProperty('--ready',Math.round((1-me.cool/recovery)*100)+'%');
  power.setAttribute('aria-label',styles[me.species].ultimate+' · '+(me.cool?label:'Ready'));
  const hold=game.event?.contested?'Contested · Time paused':game.event?.owner===you?'You hold the diamond':game.event?.owner!=null?'Rival holding · Push them out':'Hold the diamond for '+holdGoal/ticks+'s';
  const tide=game.field?.wave;
  const alert=tide?.age<0?'Purple tide from '+(tide.direction===1?'above':'below')+' in '+(-tide.age/ticks).toFixed(1)+'s':'Purple tide · Jump or take high ground';
  const challengeText=game.frame<0?challenge.goal:tide?alert:diamond?hold:game.mode==='bags'?'Collect '+bagGoal+' coins':game.mode==='rug'&&game.event?'Rug pull in '+((game.event.at-game.frame)/ticks).toFixed(1)+'s · Jump or dash':'';
  const status=me.charge||me.burst?styles[me.species].ultimate+'!':me.inv?'Shield active':me.pulse?'Pulse recharging':'Pulse ready';
  const message=!all[you].lives?'You’re out · Spectating':game.frame<0?challengeText:[challengeText,status].filter(Boolean).join(' · ');
  if($('verdict').textContent!==message)$('verdict').textContent=message;
  $('verdict').classList.toggle('danger',game.mode==='rug'&&!!game.event);
  $('verdict').classList.toggle('tideAlert',!!tide);
 }
}
export function tourArena(p,mode,arcade){
 stopArena();local=true;
 const challenge=modes[mode],place=venues[challenge.venue];
 const game=reef([fighter(p.species,p.gear),fighter((p.species+1)%6,{form:formOf(p.gear)===3?2:3})],mode,arcade);
 game.tour={yaw:-.34,pitch:.462,paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
 for(const f of game.players)f.inv=0;
 const root=$('reef');
 root.innerHTML='<article class="card live tour"><div class="liveTop"><strong><small>3D arena tour</small>'+place+'</strong>'+
  '<div><button data-nav="battle">Back</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div>'+
  '<div class="stage" data-venue="'+challenge.venue+'" id="map"></div>'+
  '<div class="orbit"><button aria-label="Orbit left" id="turnLeft">↶</button><button id="rotate"></button><button aria-label="Orbit right" id="turnRight">↷</button>'+
  '<button class="spar" data-action="practice">Play '+challenge.name+'</button></div><p class="small">Drag to orbit or change elevation. '+(arcade?terrain[challenge.venue]:'Plain ring')+'</p></article>';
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
  const bots=[3,2,4,0].filter(f=>f!==formOf(p.gear)).slice(0,capacity(mode)-1);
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
 interval=setInterval(()=>{if(ws===socket&&socket.readyState===1&&snapshot?.game&&!snapshot.game.over)socket.send(JSON.stringify(inputs()));},50);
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
