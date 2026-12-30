// A disposable two-fighter room. Only confirmed contacts from advance()
// count towards a drill. Demos play ordinary input packets at the same tick rate.
import {advance,fighter,reef,ticks} from './reef.js';
import {formOf,formMove,kitFor,precisionWindow} from './axo-pet-combat.mjs';
import {display,warmStage,stageArt} from './scene.js';
import {mountDeck,icon} from './pad.js';
import {beginAudio,matchSound,silence,soundButton} from './sound.js';
import {portraitPath} from './battle.js';

function lessons(kit){
 const hold=n=>({pulse:n>=0&&n<=2*kit.gap});
 return [
  {name:'Ground combo',moves:[1,2,3],buttons:['pulse','pulse','pulse'],hint:'Hold Attack through all three hits.',demo:hold},
  {name:'Skill link',moves:[1,4],buttons:['pulse','pet'],hint:'Tap Skill just after the first hit.',demo:n=>({pulse:n===0,pet:n===3})},
  {name:'Air pursuit',moves:[12,7,8,9],buttons:['smash','jump','pulse','pulse'],hint:'Lift, then jump right and hold Attack.',demo:n=>({smash:n===0,jump:n===2,x:n>0&&n<=9?1:0,pulse:n>=2&&n<=25})},
  {name:'Ultimate',moves:[1,2,5],buttons:['pulse','pulse','special'],hint:'Hold Attack. Tap Ult as the second hit lands.',demo:n=>({...hold(n),special:n===kit.gap+2})},
  {name:'Precision',moves:[1,2,3],buttons:['pulse','pulse','pulse'],hint:'Hold Attack for two hits. Release, then tap on gold.',precision:true,
   demo:n=>({pulse:n>=0&&n<=kit.gap||n===2*kit.gap-1})}
 ];
}

export function moveLab(p){
 const host=document.getElementById('reef');
 const species=p.species,gear={...p.gear},form=formOf(gear),kit=kitFor({gear});
 const drills=lessons(kit),cleared=new Set();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const abort=new AbortController(),on=(el,key,fn)=>el.addEventListener(key,fn,{signal:abort.signal});
 let running=true,ready=false,slow=false,autoplay=false,game,index=0,bars=0;
 let frame,timeout,then=0,lag=0,deadline=0,feedback='',finishAt=0;
 const opponent={form:(form+3)%10};
 function setup(){
  const a=fighter(species,{...gear},p.level,p.trait,p.passive,p.styleRoll),b=fighter((species+1)%6,{...opponent});
  game=reef([a,b],'duel',false);game.frame=0;game.lab=true;
  a.x=-.96;b.x=.96;a.z=b.z=0;a.inv=b.inv=0;
 }
 setup();
 host.innerHTML=`<article class="live matchHud moveLab" style="--fighter:${kit.color}">
  <div class="arenaView">
   <div id="map" class="stage" data-venue="launch"><div class="flat"></div></div>
   <div id="playBounds"></div><div id="playerFlag" hidden><b>YOU</b></div>
  </div>
  <div class="liveTop">
   <strong><small>MOVE LAB <span> / ${kit.name}</span></small><span id="labScore">0 / 4 cleared</span></strong>
   <div>${soundButton()}
    <button id="matchMenu" aria-label="Pause training" title="Pause · P" aria-haspopup="dialog">${icon('menu')}</button>
    <button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">${icon('wide')}</button>
    <button data-nav="battle" aria-label="Exit to arena" title="Exit to arena">${icon('exit')}</button>
   </div>
  </div>
  <div class="labModes" role="group" aria-label="Choose a drill">${drills.map((d,i)=>`<button data-lesson="${i}" aria-keyshortcuts="${i+1}"><b>0${i+1}</b>${d.name}</button>`).join('')}</div>
  <div class="labReading"><strong id="labCount" aria-live="polite"></strong><small id="labHit"></small><div id="labTrack"></div></div>
  <div class="labCoach">
   <strong id="labHint" role="status">Preparing the arena…</strong>
   <div class="labTransport">
    <button data-lab="watch" id="labWatch" aria-keyshortcuts="V">▶ Watch</button>
    <button data-lab="pace" aria-pressed="false" aria-label="Half speed">½ speed</button>
    <button data-lab="reset" aria-keyshortcuts="T">↺ Retry</button>
    <button data-lab="next">Next ›</button>
   </div>
  </div>
  <div id="controls"></div>
  <dialog id="fightGuide" aria-labelledby="breakTitle"><header><img src="${portraitPath(species,gear)}" alt="">
   <div><small>${kit.name}　/　Move Lab</small><h2 id="breakTitle">Paused</h2></div>
   <button id="resumeFight" autofocus>Resume ▸</button></header>
   <p>Free practice · No XP. Progress lasts until you leave the lab.</p>
   <section class="moves">
    <div><b>1 – 5</b> Pick a drill. <b>V</b> Watch it. <b>T</b> Reset position.</div>
    <div><b>Move</b> WASD or left stick. Jump with J / A. Lift with C / LT.</div>
    <div><b>Space / X</b> Hold to chain. After a hit, press E / Y for ${kit.super.name} or F / RT for ${kit.ultimate.name}.</div>
    <div><b>Touch</b> Drag the stick to move. Tap or hold the highlighted controls.</div>
   </section>
   <button data-nav="battle">Leave lab</button>
  </dialog>
 </article>`;
 const $=id=>host.querySelector('#'+id),map=$('map'),menu=$('fightGuide'),shell=host.firstElementChild;
 const tabs=Array.from(host.querySelectorAll('[data-lesson]'));
 const deck=mountDeck({kit,sky:false,local:true,menu,active:()=>running&&host.isConnected});
 const pads=Array.from(host.querySelectorAll('.skillDeck button'));
 const controls=Array.from(host.querySelectorAll('[data-lab],[data-lesson]'));
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 function paint(){
  display(map,'reef',game.players,game,0);
  if(map.dataset.fallback){
   if(!map.querySelector('.labToken')){
    map.style.backgroundImage='url("'+stageArt('duel')+'")';
    map.innerHTML=game.players.map(x=>`<img class="labToken" alt="${kitFor(x).name}" src="${portraitPath(x.species,x.gear)}">`).join('');
   }
   game.players.forEach((x,i)=>{
    const actor=map.children[i];
    actor.style.left=(50+x.x*5)+'%';
    actor.style.top=(52+x.z*3-x.h*6)+'%';
    actor.style.opacity=x.stun?'.66':'1';
   });
  }
 }
 function update(){
  const lesson=drills[index],n=lesson.moves.length,done=bars===n;
  set($('labScore'),cleared.size+' / '+drills.length+' cleared');
  set($('labCount'),autoplay?'Demo':done?'Cleared':bars+' / '+n);
  set($('labHit'),bars?formMove(kit,lesson.moves[bars-1]).name+'  ·  '+game.players[1].damage+'% total':lesson.name);
  const prompt=index===1&&bars===1?'Tap Skill now':index===2&&bars===1?'Jump right + hold Attack':index===3&&bars===2?'Tap Ult now':lesson.hint;
  set($('labHint'),autoplay?'Watch the highlighted controls':feedback||prompt);
  set($('labWatch'),autoplay?'Take over':'▶ Watch');
  shell.classList.remove('goldCue');
  shell.classList.toggle('labDone',done&&!autoplay);
  for(const [i,t] of tabs.entries()){
   t.setAttribute('aria-pressed',String(i===index));
   set(t.firstChild,cleared.has(i)?'✓':'0'+(i+1));
  }
  for(const [i,el] of Array.from($('labTrack').children).entries())el.classList.toggle('landed',i<bars);
  for(const b of pads)b.classList.toggle('prompted',!done&&(b.dataset.pad===lesson.buttons[bars]||index===2&&bars===1&&b.dataset.pad==='pulse'));
 }
 function reset(demo=false){
  setup();beginAudio(game);
  bars=0;feedback='';finishAt=deadline=lag=0;autoplay=demo;
  $('labTrack').innerHTML=drills[index].moves.map(()=>'<i></i>').join('');
  for(const b of pads)b.classList.remove('held');
  update();paint();
 }
 function step(){
  const lesson=drills[index],input=deck.read();
  const manual=input.x||input.z||pads.some(b=>input[b.dataset.pad]);
  if(autoplay&&manual)reset();
  if(!autoplay&&!deadline&&!manual&&!bars&&game.frame>ticks*30){reset();return;}
  const packet=autoplay?lesson.demo(game.frame-12):input;
  if(autoplay)for(const b of pads)b.classList.toggle('held',!!packet[b.dataset.pad]);
  advance(game,[packet,{}]);matchSound(game,0);
  const a=game.players[0],end=lesson.moves.length;
  if(!finishAt){
   if(!autoplay&&!deadline&&(packet.pulse||packet.pet||packet.special||packet.smash||packet.toss))deadline=game.frame+55;
   for(const e of game.impacts){
    if(e.at!==game.frame||e.i!==0||e.kind!=='hit'&&e.kind!=='miss')continue;
    if(lesson.precision&&e.move===3&&e.kind==='hit'&&!e.precision){
     feedback='Ordinary finish · Release and tap on gold';
     finishAt=game.frame+35;
    }else if(e.kind==='hit'&&e.move===lesson.moves[bars]){
     bars++;deadline=game.frame+32;
     if(bars===end){
      if(!autoplay){cleared.add(index);feedback=cleared.size===drills.length?'All five cleared!':lesson.precision?'Precision hit +4 · Cleared!':'Drill cleared · Try the next move';}
      finishAt=game.frame+(autoplay?34:55);
     }
    }else{
     feedback=e.kind==='miss'?'Get closer before striking':'Check the order and try again';
     finishAt=game.frame+30;
    }
    update();break;
   }
   if((deadline&&game.frame>=deadline)||autoplay&&game.frame>=94){
    feedback='Try the next input sooner';finishAt=game.frame+24;update();
   }
   if(a.lives<2||game.players[1].lives<2){feedback='Ring out · Resetting';finishAt=game.frame+20;update();}
  }
  if(lesson.precision&&bars===2&&!finishAt){
   const ready=precisionWindow(a),queued=a.precisionTap===1;
   shell.classList.toggle('goldCue',ready||queued);
   set($('labHint'),queued?'Timed!':a.precisionTap===-1?'Early tap · Wait for gold':a.attackHeld?'Release Attack':ready?'Tap Attack now!':'Wait for gold…');
  }
  if(game.over||finishAt&&game.frame>=finishAt)reset();
 }
 function tick(now){
  if(!running||!host.isConnected)return;
  frame=requestAnimationFrame(tick);
  deck.poll();
  const elapsed=Math.max(0,Math.min(116,now-then));then=now;
  if(menu.open||document.hidden){
   if(!map.dataset.paused){map.dataset.paused='true';silence();}
   return;
  }
  delete map.dataset.paused;
  lag+=elapsed*(slow?.5:1);
  while(lag>=1000/ticks){lag-=1000/ticks;step();}
  paint();
 }
 function select(i){
  if(!ready||menu.open)return;
  index=i;reset();
 }
 on(shell,'click',e=>{
  const b=e.target.closest('button');
  if(!b||!ready||menu.open)return;
  if(b.dataset.lesson!==undefined)select(+b.dataset.lesson);
  if(b.dataset.lab==='watch')reset(!autoplay);
  if(b.dataset.lab==='pace'){
   slow=!slow;b.setAttribute('aria-pressed',String(slow));
  }
  if(b.dataset.lab==='reset')reset();
  if(b.dataset.lab==='next')select((index+1)%drills.length);
  if(b.dataset.lab||b.dataset.lesson!==undefined)b.blur();
 });
 on(window,'keydown',e=>{
  if(!ready||menu.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!host.isConnected)return;
  if(e.code==='KeyV')reset(!autoplay);
  if(e.code==='KeyT')reset();
  if(/^[1-5]$/.test(e.key))select(Number(e.key)-1);
 });
 function start(){
  if(!running||!host.isConnected||ready)return;
  clearTimeout(timeout);ready=true;
  controls.forEach(b=>b.disabled=false);
  reset(!reduced.matches);then=performance.now();
  frame=requestAnimationFrame(tick);
 }
 controls.forEach(b=>b.disabled=true);
 timeout=setTimeout(()=>{map.dataset.timeout='true';start();},5000);
 warmStage('duel',game.players).then(start,start);
 return ()=>{
  running=false;clearTimeout(timeout);cancelAnimationFrame(frame);
  abort.abort();deck.dispose();silence();
 };
}
