import {fighter,reef,cpu,advance,ticks} from './reef.js';
import {display} from './scene.js';
import {pets,lineageKeys} from './battle.js';
const $=id=>document.getElementById(id);
const colors=['#ffc16c','#ff7184','#66c8ff','#da8aff'];
let ws,interval,snapshot,stamp='',keys=new Set(),local=false,preview,invite='';
const inputs=()=>({
 action:'input',x:Number(keys.has('right'))-Number(keys.has('left')),z:Number(keys.has('down'))-Number(keys.has('up')),
 jump:keys.has('jump'),dash:keys.has('dash'),pulse:keys.has('pulse')
});
export function stopArena(leave=true){
 clearInterval(interval);keys.clear();stamp='';snapshot=null;local=false;
 if(ws){const s=ws;ws=null;if(s.readyState===1&&leave)s.send('{"action":"leave"}');s.close();}
}
export const playing=()=>!!ws||local;
const keyMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',Space:'pulse',ShiftLeft:'dash',KeyJ:'jump'};
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(!snapshot?.game||snapshot.game.over||!keyMap[e.code]||e.target.matches('input,textarea'))return;
 e.preventDefault();if(type==='keydown')keys.add(keyMap[e.code]);else keys.delete(keyMap[e.code]);
});
window.addEventListener('blur',()=>keys.clear());
window.addEventListener('pagehide',()=>stopArena(false));
function controls(){
 $('map').scrollIntoView({block:'center',behavior:'instant'});
 const pad=$('controls');
 pad.innerHTML='<div class="dpad">'+[['left','←'],['up','↑'],['down','↓'],['right','→']].map(([k,t])=>'<button aria-label="'+k+'" data-pad="'+k+'">'+t+'</button>').join('')+'</div><div class="buttons"><button data-pad="jump">Jump</button><button data-pad="dash">Dash</button><button data-pad="pulse">Pulse</button></div>';
 for(const b of pad.querySelectorAll('button')){
  b.onpointerdown=e=>{e.preventDefault();keys.add(b.dataset.pad);if(ws?.readyState===1)ws.send(JSON.stringify(inputs()));b.setPointerCapture(e.pointerId);};
  b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>{setTimeout(()=>keys.delete(b.dataset.pad),48);};
 }
}
function render(data){
 const {game,you,online,players,xp}=data;snapshot=data;
 const root=$('reef');if(!root)return;
 if(!game){
  const current=JSON.stringify([players,online]);
  if(current===stamp)return;stamp=current;
  const url=location.origin+'/pet/#invite='+data.id;
  root.innerHTML='<div class="card waiting"><span class="kicker">Invite only · 2–4 players</span><h2>Tidefall</h2><p>Share this link privately. The host starts the match when everyone is here.</p><div class="roster">'+players.map((x,i)=>'<strong style="color:'+pets[x].color+'">'+pets[x].name+(i===you?' · You':'')+(!online[i]?' · Offline':'')+'</strong>').join('')+'</div><div class="invite"><input aria-label="Private invite" readonly value="'+url+'"><button id="copy">Copy invite</button></div>'+(you===0?'<button class="go" id="start" '+(players.length<2||!online.every(Boolean)?'disabled':'')+'>Start match →</button>':'<p>Waiting for the host…</p>')+'<button class="minor" data-nav="battle">Leave</button></div>';
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copy').textContent='Copied';}catch{root.querySelector('input').select();}};
  if($('start'))$('start').onclick=()=>ws?.send('{"action":"start"}');
  return;
 }
 if(!$('map')){
  root.innerHTML='<article class="card live"><div class="liveTop"><strong><small>'+(local?'Practice':'Live match')+'</small>Tidefall</strong><span id="clock"></span><div><button data-nav="battle">Exit</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div><div id="roster" class="roster"></div><div id="map" class="stage"><div class="flat"></div></div><div aria-live="polite" id="verdict"></div><div id="controls"></div><p class="small">Move with WASD or arrows · Space pulses · J jumps · Shift dashes. Two lives. More damage means bigger knockback. Stay inside the ring.</p></article>';
  controls();
 }
 const all=game.players;
 display($('map'),'reef',all,game,you);
 if($('map').dataset.fallback||$('map').dataset.loading){
  $('map').innerHTML='<div class="flat" style="width:'+game.radius/6*100+'%">'+all.map((p,i)=>!p.lives?'':'<i style="left:'+(50+50*p.x/game.radius)+'%;top:'+(50+50*p.z/game.radius)+'%;background:'+(i===you?'#baff47':colors[i])+'">'+(i===you?'You':i+1)+'</i>').join('')+'</div>';
 }
 const hud=all.map((p,i)=>'<span style="color:'+(i===you?'#baff47':colors[i])+'">'+'<img alt="" src="/pet/art/'+lineageKeys[p.species]+'.webp">'+(i===you?'You':pets[p.species].name)+' <em>'+'♥'.repeat(p.lives)+'</em><b>'+(p.lives?p.damage+'%':'Out')+'</b></span>').join('');
 if(stamp!==hud){$('roster').style.setProperty('--n',all.length);$('roster').innerHTML=hud;stamp=hud;}
 $('clock').textContent=game.frame<0?'Ready · '+Math.ceil(-game.frame/ticks):game.over?'Finished':Math.ceil(90-game.frame/ticks)+'s';
 if(game.over){
  $('controls').hidden=true;
  $('verdict').innerHTML='<h2>'+(game.winner===null?'Draw':game.winner===you?'You won!':pets[all[game.winner].species].name+' wins')+'</h2><p>'+all[you].ko+' knockouts'+(xp?' · +10 play XP':local?' · Practice match':'')+'</p><button class="go" data-nav="battle">Back to arena →</button>';
 }else $('verdict').textContent=!all[you].lives?'You’re out · Spectating':all[you].inv?'Shield active':all[you].pulse?'Pulse recharging':'Pulse ready';
}
export function enter(p,code,practice=false){
 stopArena();preview=p;invite=code;local=practice;
 const root=$('reef');
 if(practice){
  const game=reef([fighter(p.species,p.gear),...[1,2,3].map(i=>fighter((p.species+i)%6))]);
  const data={game,you:0};render(data);
  interval=setInterval(()=>{
   advance(game,[inputs(),cpu(game,1),cpu(game,2),cpu(game,3)]);render(data);
   if(game.over)clearInterval(interval);
  },1000/ticks);return;
 }
 root.textContent='Connecting to the arena…';
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/pet/arena'+(code?'?invite='+encodeURIComponent(code):''));
 socket.onmessage=e=>{
  if(ws!==socket)return;
  const d=JSON.parse(e.data);invite=d.id;
  sessionStorage.setItem('axo-reef-room',d.id);render(d);
  if(d.game?.over)sessionStorage.removeItem('axo-reef-room');
 };
 interval=setInterval(()=>{if(ws===socket&&socket.readyState===1&&snapshot?.game&&!snapshot.game.over)socket.send(JSON.stringify(inputs()));},50);
 socket.onclose=e=>{
  if(socket!==ws)return;
  clearInterval(interval);ws=null;
  if(snapshot?.game?.over)return;
  root.innerHTML='<div class="card"><h3>Room disconnected</h3><p></p><button class="minor" data-nav="battle">Back to arena</button></div>';
  root.querySelector('p').textContent=e.reason||'Check your connection and signed wallet. Live rooms require WebSocket support.';
  if(invite&&e.code!==4003){
   const b=document.createElement('button');b.textContent='Reconnect';b.onclick=()=>enter(preview,invite);root.querySelector('div').append(b);
  }else sessionStorage.removeItem('axo-reef-room');
 };
}
