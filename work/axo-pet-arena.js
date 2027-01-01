import {grant} from './axo-pet-field.mjs';
import {newAttempt,record,rivals,challengeBot} from './axo-pet-practice.mjs';
import {games} from './lounge.js';
import {kitFor,formMove,canLink,precisionWindow,readyToStrike,defense,airborne,stunt} from './axo-pet-combat.mjs';
import {friends} from './axo-pet-friends.mjs';
import {tradeStyles,rarity,styleValue,validRoll,trialRoll} from './axo-pet-genetics.mjs';
import {traits,birthTraits,matchup,passiveMatchup,abilityText,weapons,protections} from './axo-pet-traits.mjs';
import {formats,settings,stepRoom,startBout,eventState} from './axo-pet-club.mjs';
import {wins,teamNames,teamColors,warning,hole,segments,floorSlot,whaleLimit,waveRadius} from './axo-pet-heists.mjs';
import {skyWidth,goalX,goalY} from './axo-pet-sky.mjs';
import {audioControls,soundButton,beginAudio,matchSound,silence,finishSound,spotlight} from './sound.js';
import {fighter,reef,cpu,ticks,ringRadius,modes,modeOf,cheers,powers,terrain,venues,holdGoal,bagGoal,recovery,techniques} from './reef.js';
import {mountDeck,icon} from './pad.js';
import {display,getLook,toggleCamera,isWide,warmStage,stageArt} from './scene.js';
import {pets,styles,formOf,portraitPath,supplyPath} from './battle.js';
import {stageInfo,stageMarkup} from './stages.js';
import {finishFrame,contactMs,outMs,cutMs} from './axo-pet-finish.mjs';
const $=id=>document.getElementById(id);
const portraitStage=p=>stageInfo({form:formOf(p.gear),rank:p.level});
const scoutDrill='<button class="minor drill" data-nav="log" data-training="match">Scout Rush ↗</button>';
const colors=['#ffc16c','#ff7184','#66c8ff','#da8aff'];
let ws,interval,snapshot,stamp='',local=false,preview,invite='';
let reel=0,watched=false,rotation=0;
const rotationOrder=[5,3,7,0,6,4,1,2,8,9];
const still=matchMedia('(prefers-reduced-motion: reduce)');
let deck,loadLimit,pace=1,partners='match',level='match',attempt,skipBout=false;
function starResult(a){
 const heading=!a.eligible?'Training · Stars paused':a.current&&!a.saved?'Stars this round · Storage unavailable':a.saved&&(a.current&~a.previous)?'New stars earned':'Stage goals';
 const achieved=a.current|(a.saved?a.previous:0);
 const next=a.goals.find((_,i)=>!(achieved&(1<<i)));
 return '<section class="starResult"><strong>'+heading+'</strong><div>'+
  a.goals.map(([title],i)=>'<span class="'+(a.current&(1<<i)?'lit':a.previous&(1<<i)?'kept':'')+'">'+
   (a.current&(1<<i)?'★ ':a.previous&(1<<i)?'✓ ':'☆ ')+title+'</span>').join('')+
  '</div><small>'+(!a.eligible?'Use Match bots at full speed to earn stars.':next?next[1]:'All three goals cleared!')+'</small></section>';
}
function drillStatus(){
 if(!attempt)return;
 const row=$('attemptGoals');
 row.innerHTML='<b>'+(!attempt.eligible?'Training · Stars paused':'Stage goals · '+rivals[level][0])+'</b>'+
   attempt.goals.map(([title,,stat,target],i)=>'<span class="'+(attempt.current&(1<<i)?'lit':'')+'">'+
   (attempt.current&(1<<i)?'★ ':attempt.previous&(1<<i)?'✓ ':'☆ ')+title+
   (target>1?'　'+Math.min(target,attempt.values[stat]||0)+' / '+target:'')+'</span>').join('');
}
function cleanupPad(){
 deck?.dispose();deck=undefined;
}
function train(g,i){
 if(partners==='still')return {};
 const u=cpu(g,i);
 if(partners==='match')return challengeBot(g,i,u,level);
 // Preserve jumps, recovery, pickups and routing. A sparring partner
 // telegraphs a short attack window and leaves space to practise a reply.
 const attack=(g.frame+31*i)%76<24;
 return {...u,pet:false,special:false,smash:false,toss:false,pulse:attack&&u.pulse,block:false};
}
// Local single-match drills use the same timed effects as supply drops.
// No room messages, tournament changes or mastery credit can originate here.
function trainPower(g,kind){
 if(!local||!attempt||!g.field||!Object.hasOwn(powers,kind)||g.over)return;
 const p=g.players[0];
 if(!p?.lives)return;
 attempt.eligible=false;
 // Keep one of each instant trial until it can change the fighter's state.
 // Neither a timed power nor the next Full send turn can overwrite it.
 if((kind==='heal'&&!p.damage)||(kind==='refund'&&!(p.cool||p.dash||p.tossCool||p.petCool||p.smashCool))){
  (attempt.pending??=new Set()).add(kind);
  return;
 }
 if(g.frame<0){attempt.supply=kind;return;}
 if(attempt.pending?.delete(kind)&&attempt.run?.id===kind)attempt.run.next=g.frame+attempt.run.period;
 grant(p,kind);
 g.field.lastPickup={at:g.frame,i:0,kind,x:p.x,z:p.z,h:p.h};
}
function trainingTag(game){
 const tag=$('trainingTag'),boost=attempt?.run;
 let text;
 if(boost){
  const remaining=Math.ceil((boost.next-Math.max(0,game.frame))/ticks);
  const title=boost.id==='cycle'?'Full send':powers[boost.id].title;
  text=title+' · '+(remaining>0?remaining+'s':'Ready');
 }else{
  text=[attempt&&!attempt.eligible?'Training':'',pace===1?'':'½ speed',partners==='match'?(level==='match'?'':rivals[level][0]):partners==='still'?'Static':'Spar'].filter(Boolean).join(' · ');
 }
 if(attempt?.pending?.size&&!game.over){
  const pending=[...attempt.pending].map(id=>powers[id].title).join(' + ')+' pending';
  text=boost&&boost.id!=='cycle'&&attempt.pending.has(boost.id)?pending:text+' · '+pending;
 }
 if(tag.textContent!==text)tag.textContent=text;
}
function loadoutGuide(){
 return `<details class="supplyList"><summary>Power-ups　·　${Object.keys(powers).length} drops</summary>
 <p>Land by a relic to take it. A charged power stays until used or expired. Instant pickups keep your current power.</p>
 ${local&&attempt?'<p>Try a power now to equip it in this practice round. Stars pause until you restart.</p>':''}
 <div>${Object.entries(powers).map(([id,a])=>`<section style="--power:${a.color}"><i>${a.icon}</i><span><b>${a.title}</b>　${a.seconds?a.seconds+'s':'Instant'}<br>${a.info}</span>${local&&attempt?'<button data-try="'+id+'" aria-label="Try '+a.title+'">Try</button>':''}</section>`).join('')}</div>
 </details>`;
}
function bindMenu(kit,game){
 const menu=$('fightGuide');
 audioControls(menu.querySelector('.audioMix'));
 const lens=$('cameraMode');
 const cameraLabel=()=>{
  const wide=isWide()||still.matches;
  lens.disabled=still.matches;lens.setAttribute('aria-pressed',String(wide));
  lens.title=still.matches?'Wide view · Reduced motion':wide?'Follow the fight':'Show the whole stage';
  lens.setAttribute('aria-label','Wide camera');
 };
 cameraLabel();lens.onclick=()=>{toggleCamera();cameraLabel();};
 const help=$('matchMenu');
 help.title=local?'Pause and moves · P':'Moves · Room keeps playing';
 help.setAttribute('aria-label',help.title);
 deck=mountDeck({kit,sky:game.sky,local,menu,active:()=>!!snapshot?.game&&!snapshot.game.over});
 menu.addEventListener('close',()=>{if(menu.isConnected)$('map').removeAttribute('data-paused');});
 if(local){
  const sync=()=>{
   for(const b of menu.querySelectorAll('[data-pace]'))b.setAttribute('aria-pressed',String(+b.dataset.pace===pace));
   for(const b of menu.querySelectorAll('[data-bot]'))b.setAttribute('aria-pressed',String(b.dataset.bot===partners));
   if(attempt&&(pace!==1||partners!=='match'))attempt.eligible=false;
   drillStatus();
   trainingTag(game);
  };
  menu.addEventListener('toggle',()=>{if(menu.open)drillStatus();});
  sync();menu.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(b?.dataset.try&&attempt&&game.players[0]?.lives){
    trainPower(game,b.dataset.try);
    menu.close();
   }
   if(b?.dataset.pace)pace=Number(b.dataset.pace);
   if(b?.dataset.bot)partners=b.dataset.bot;
   sync();
  });
 }
}
const signed=n=>n>0?'+'+n:String(n);
function matchupLine(p,q){
 return 'Heavy '+signed(passiveMatchup(p.passive,q.passive))+' · Skill / Ult '+signed(2*matchup(p.trait,q.trait));
}
function matchView(game,kit,me,challenge,place){
 const [trait,description]=traits[me.passive]||[];
 const style=tradeStyles[me.styleRoll];
 return `<div id="bracket"></div><article class="live matchHud">
 <div class="liveTop">
 <strong><small>${local?'Practice':'Live match'}<span> · ${place}</span></small>${challenge.name}<i id="trainingTag"></i></strong>
 <span id="clock"></span>
 <div><button type="button" id="cameraMode">${icon('camera')}</button>${soundButton()}
 <button id="matchMenu" aria-keyshortcuts="P" aria-haspopup="dialog">${icon(local?'menu':'help')}</button>
 <button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">${icon('wide')}</button>
 <button data-nav="battle" aria-label="Exit to arena" title="Exit to arena">${icon('exit')}</button></div></div>
 <div id="roster" class="roster"></div>
 <div class="arenaView">
  <div id="objective" hidden></div>
  <div id="map" class="stage" data-venue="${challenge.venue}"><div class="flat"></div></div>
  <div id="playBounds"></div><div id="routeFlag" hidden aria-hidden="true"><i></i><b></b></div><canvas id="radar" width="286" height="96" role="img" aria-label="Stage map · you are lime"></canvas><div id="playerFlag" hidden><b>YOU</b></div>
  <div id="countIn" hidden></div>
  <div class="chainMeter" id="chainMeter" style="--fighter:${kit.color}" hidden><b></b><span></span><i></i></div>
  <div class="finalCut" hidden><div class="reelTitle"><span>FINAL REPLAY</span><strong></strong></div><b>K.O.</b><button type="button" class="skipCut">Skip ›</button><i></i></div>
  <div id="cheers" role="status"></div><div id="perk" role="status"></div>
 </div>
 <div id="verdict"></div><div id="controls"></div><div id="reactions" aria-label="Room reactions"></div>
 <div id="traitStatus" hidden><div><b></b><small></small></div><i></i><span></span></div>
 <dialog id="fightGuide" aria-labelledby="breakTitle">
  <header>${stageMarkup(portraitStage(me),false)}<div><small>${portraitStage(me).label} ${kit.name}　/　${challenge.name}</small>
   <h2 id="breakTitle">${local?'Paused':'Moves · Match live'}</h2></div>
   <button id="resumeFight" autofocus>${local?'Resume':'Close'} ▸</button></header>
  <div class="guideBody">
  <p>${challenge.goal} ${stageHint(challenge,!!game.field)}</p>
  ${local?`<section class="training">
   <div><b>Speed</b><button data-pace="0.5">½×</button><button data-pace="1">1×</button></div>
   <div><b>Bots</b><button data-bot="still">Static</button><button data-bot="spar">Spar</button><button data-bot="match">Match</button></div></section>${attempt?'<div id="attemptGoals" class="attemptGoals"></div>':''}`:'<p>Close this guide to regain control. Other players keep fighting.</p>'}
  ${game.field?loadoutGuide():''}
  <section class="moves">
  <div><b>Move</b> WASD / Left stick · J / A to jump twice. ${game.sky?'Down drops through platforms. Tap jump just before landing to bounce.':''}</div>
  ${game.sky?'<div><b>Air dodge</b> Hold up or down with Dodge to change altitude. Up uses an air jump. Queue a dodge as stun ends.</div>':''}
  <div><b>Guard</b> Q / LB to block. Tap before a hit to parry, then attack. Shift / B to dodge.</div>
  <div><b>Space / X · Hold</b> ${kit.combo.map(a=>a.name).join(' → ')}. Tap a skill after hit one or two to branch.</div>
  <div><b>Precision</b> Release Attack after the second hit. Tap once when the meter turns gold for extra damage and launch.</div>
  <div><b>Launch recovery</b> Steer against a heavy hit to slow down. On open stages steer sideways to bend the flight path.</div>
  <div><b>C / LT · Lift</b> On hit, jump forward + attack. Lift in midair to dive. <b>R / RB · ${kit.toss.name}</b> ${kit.toss.tip}</div>
  <div><b>E / Y · ${kit.super.name}</b> ${kit.super.text}</div>
  <div><b>F / RT · ${kit.ultimate.name}</b> ${styles[me.species].ultimate} · ${techniques[me.species].text}</div>
  ${trait?`<div><b>${rarity(me.passive).name} passive · ${trait}</b> ${description}</div>`:''}
  ${style?`<div><b>${rarity(me.styleRoll).name} style · ${style.name}</b> ${style.text}</div>`:''}
  ${trait?game.players.filter(q=>q!==me&&(!game.vault||q.side!==me.side)).map(q=>`<div><b>vs ${kitFor(q).name}</b> ${matchupLine(me,q)} · ${[traits[q.passive]?.[0],birthTraits[q.trait]?.name,tradeStyles[q.styleRoll]?.name].filter(Boolean).join(' / ')||'No traits'}</div>`).join(''):''}
  ${birthTraits[me.trait]?`<div><b>${birthTraits[me.trait].name} · ${birthTraits[me.trait].ability}</b> ${abilityText(me.trait,me.level)}</div>`:''}
  ${[weapons[me.gear.tool],protections[me.gear.float]].filter(Boolean).map(g=>`<div><b>${g.name}</b> ${g.text}</div>`).join('')}
  <div><b>Breakfall · Q / LB</b> Tap block just before landing after a hit to recover and stop sliding. Costs 22 guard.</div>
  </section>
  <div class="audioMix"></div>
  <footer>${local?'<button data-action="practice">Restart practice</button>':''}<button data-nav="battle">Exit to arena</button></footer>
  </div>
 </dialog></article>`;
}
function podium(g){
 const victors=g.players.flatMap((p,i)=>wins(g,i)?[i]:[]);
 if(!victors.length)return '';
 const lead=g.players[victors[0]];
 const portraits=victors.map(i=>{
  const p=g.players[i],name=kitFor(p).name;
  return '<span data-podium="'+i+'" role="img" aria-label="'+name+'"><img alt="" src="'+portraitPath(p.species,p.gear,getLook())+'"></span>';
 }).join('');
 const words=victors.length===1?'<div class="lastWord">“'+friends[formOf(lead.gear)].win+'”</div>':'';
 return '<div class="podium">'+portraits+'</div>'+words;
}
function fighterHUD(g,you){
 const full=$('roster');
 if(!full.childElementCount){
  full.style.setProperty('--n',g.players.length);
  full.classList.toggle('teams',!!g.vault);
 }
 for(const [i,p] of g.players.entries()){
  const role=g.hunt?(p.side?'Whale':'Hunt'):g.vault?teamNames[p.side]:p.lives?'♥ '+p.lives:'Out';
  const score=g.hunt?(g.hunt.survival[i]/ticks).toFixed(1)+'s':g.mode==='ball'?p.bags+'/3':g.mode==='bags'?'● '+p.bags:g.mode==='diamond'||g.sky?.beacon?'♦ '+(p.held/ticks).toFixed(1)+'s':'';
  const color=g.vault?teamColors[p.side]:g.hunt&&p.side?'#ffc459':i===you?'#c3ff45':colors[i];
  const buff=p.buff&&p.lives?powers[p.buff]:null;
  const name=i===you?'You':kitFor(p).name;
  if(!full.children[i]){
   const card=document.createElement('span');
   const {label,rank,name:formName}=portraitStage(p);
   card.title=label+' '+formName+' · Lv '+rank;
   card.innerHTML=`<img alt="" src="${portraitPath(p.species,p.gear,getLook())}"><div><u>${name}</u><em></em></div>${score?'<strong class="balance"></strong>':''}<b></b><i></i>`;
   if(g.vault)card.style.order=p.side*4+i;
   card.classList.toggle('mine',i===you);full.appendChild(card);
  }
  const card=full.children[i];
  if(card.dataset.hue!==color){card.style.color=color;card.dataset.hue=color;}
  const label=card.querySelector('em'),value=card.querySelector('b'),effect=card.lastChild;
  const damage=p.lives?p.damage+'%':'Out';
  if(value.textContent!==damage){
   value.textContent=damage;
   value.dataset.danger=p.damage>104?'high':p.damage>=55?'mid':'';
  }
  if(role!==label.textContent)label.textContent=role;
  if(score&&card.children[2].textContent!==score)card.children[2].textContent=score;
  if(buff){
   effect.style.setProperty('--time',Math.ceil(100*p.left/(ticks*buff.seconds))+'%');
   effect.setAttribute('aria-label',buff.title+' · '+Math.ceil(p.left/ticks)+'s');
  }else if(effect.hasAttribute('aria-label'))effect.removeAttribute('aria-label');
  if(effect.textContent!==(buff?.icon||'')){
   effect.textContent=buff?.icon||'';effect.title=buff?.title||'';effect.style.color=buff?.color||'';
  }
  card.classList.toggle('burning',g.sky?.wallet?.owner===i);
  card.classList.toggle('out',!p.lives);
 }
}
// The radar uses world coordinates, including the actual moving pads. No
// DOM rebuilds, images, input predictions or client-side hit calculations.
const smallMap=matchMedia('(orientation:portrait) and (min-height:640px)');
function radar(g,you){
 const el=$('radar');
 if(!el||g.over||!smallMap.matches||Math.abs(el.lastTick-g.frame)<2)return;
 el.lastTick=g.frame;
 const ctx=el.getContext('2d');if(!ctx)return;
 const w=el.width,h=el.height;
 const sx=(w-28)/(2*(g.sky?skyWidth:g.radius*g.stretch)),sz=(h-24)/(2*g.radius);
 const x=v=>w/2+v*sx,y=o=>g.sky?h-15-o.h*8:h/2+o.z*sz;
 ctx.clearRect(0,0,w,h);
 ctx.fillStyle='#061524dd';ctx.fillRect(0,0,w,h);
 ctx.strokeStyle='#a4cfe39e';ctx.lineWidth=2;
 function dot(a,r,c){
  ctx.fillStyle=c;ctx.beginPath();
  ctx.arc(x(a.x),y(a),r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#03101f';ctx.stroke();
 }
 if(g.sky){
  for(const [i,p] of g.sky.pads.entries()){
   ctx.fillStyle=g.vault?.target===i||g.sky.beacon?.pad===i?'#ffcd59':'#88abc9';
   ctx.fillRect(x(p.x-p.w),y(p),p.w*2*sx,4);
  }
  for(let i=0;i<segments;i++){
   const r=g.rugs?.[i];if(r&&hole(r,g.frame))continue;
   ctx.fillStyle=r&&warning(r,g.frame)?'#ff4863':'#6597ac';
   ctx.fillRect(14+i*(w-28)/segments,h-14,(w-28)/segments-(r?2:0),4);
  }
  if(g.vault&&!g.vault.wait)dot(g.vault,6,'#ffe184');
  if(g.sky.ball)dot(g.sky.ball,6,'#fff');
 }else{
  ctx.beginPath();ctx.ellipse(w/2,h/2,w/2-14,h/2-12,0,0,Math.PI*2);ctx.stroke();
  if(g.event)dot(g.event,7,g.mode==='rug'?'#ff736a':'#ffe184');
 }
 for(const d of g.field?.drops||[]){
  const cx=x(d.x),cy=y({...d,h:d.h||0}),r=g.frame<d.ready?3:5;
  ctx.fillStyle=powers[d.kind].color;
  ctx.beginPath();ctx.moveTo(cx,cy-r);ctx.lineTo(cx+r,cy);ctx.lineTo(cx,cy+r);ctx.lineTo(cx-r,cy);ctx.closePath();ctx.fill();
 }
 for(const [i,p] of g.players.entries()){
  if(i===you||!p.lives)continue;
  const ally=g.vault&&g.players[you]?.side===p.side;
  dot(p,5.7,ally?'#54ede5':g.hunt&&p.side?'#ffc459':g.vault?'#ff91ae':colors[i]);
 }
 if(g.players[you]?.lives)dot(g.players[you],8,'#c5ff56');
}
function countdown(game){
 const box=$('countIn');
 const cue=game.frame<0?Math.ceil(-game.frame/ticks)+'':game.frame<17?'GO!':'';
 if(cue!==box.textContent){
  box.textContent=cue;box.hidden=!cue;
  if(cue&&!still.matches)box.animate([{opacity:0,transform:'scale(1.48)'},{opacity:1,transform:'scale(.96)',offset:.42},{transform:'scale(1)'}],{duration:280,easing:'ease-out'});
 }
}
export function stopArena(leave=true){
 endCut();watched=false;silence();clearInterval(interval);clearTimeout(loadLimit);cleanupPad();stamp='';snapshot=null;local=false;attempt=null;skipBout=false;
 if(ws){const s=ws;ws=null;if(s.readyState===1&&leave)s.send('{"action":"leave"}');s.close();}
}
export const playing=()=>!!ws||local;
window.addEventListener('pagehide',()=>stopArena(false));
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
 if(mode.tip)return mode.tip;
 if(mode.title)return 'Double jump to climb. Tap ↓ to drop or fast-fall.'+(arcade?' Escape the red floor and ride the green launch.':' Fixed platforms, no drops.');
 return arcade?terrain[mode.venue]:'Plain ring · No pickups or obstacles.';
}
function objective(g,you){
 const {beacon:b,ball,wallet:w}=g.sky||{};
 const name=i=>i===you?'You':g.players.some((p,j)=>j!==i&&formOf(p.gear)===formOf(g.players[i].gear))?'P'+(i+1):kitFor(g.players[i]).name;

 if(g.vault){
  const v=g.vault,d=v.target===3?'← Left':'Right →',score=v.score.join(' : ');
  if(v.wait&&g.frame-v.scored>=31)return 'Mint '+score+' Rose · Gem resetting';
  if(v.wait&&v.assist===you)return 'Mint '+score+' Rose · Your assist!';
  if(v.relay&&g.players[v.relay.to]?.springJump&&g.frame-v.relay.at<28){
   if(v.relay.to===you)return 'Clean catch · Jump boost '+d;
   if(v.relay.from===you)return 'Clean pass · '+name(v.relay.to)+' boosted';
  }
  return 'Mint '+score+' Rose · '+(v.wait?teamNames[v.by]+' banked!':v.carrier===you?'Bank '+d+' or pass':v.carrier==null?'Grab the gem':name(v.carrier)+' ◆ '+d);
 }
 if(g.rugs){
  const tile=g.rugs[floorSlot(g.players[you]?.x||0,skyWidth)];
  return warning(tile,g.frame)?'RUG IN '+((tile.fall-g.frame)/ticks).toFixed(1)+'s · Jump!':hole(tile,g.frame)?'No liquidity below!':'Air + slam · Pull the rug';
 }
 if(g.hunt){
  const h=g.hunt,wave=h.wave;
  const msg=g.frame-h.cancelled<25?'Sell wall cancelled!':wave?wave.at>g.frame?'Sell wall in '+((wave.at-g.frame)/ticks).toFixed(1)+'s':'JUMP!':h.turn===you?'You’re the whale':'Hunt '+name(h.turn);
  return 'Turn '+(h.turn+1)+'/'+g.players.length+' · '+msg;
 }
 if(b){
  const next=g.sky.pads[b.upcoming];
  const direction=next?(next.x<-1?'Next left':next.x>1?'Next right':next.h>4?'Next top':'Next middle'):'Moves in';
  return '◆ '+(b.contested?'Contested':b.owner===you?'Holding':b.owner!=null?name(b.owner)+' holding':'Claim gold')+' · '+direction+' '+Math.ceil((b.next-g.frame)/ticks)+'s';
 }
 if(w&&g.frame-w.burnAt<19)return name(w.burned)+' · Wallet burned!';
 if(w&&w.owner!=null)return (w.owner===you?'Pass it!':name(w.owner)+' has wallet')+' · '+((w.at-g.frame)/ticks).toFixed(1)+'s';
 if(ball?.save&&g.frame-ball.save.at<26){
  const save=ball.save;
  return (save.by===you?'You':name(save.by))+' · '+(save.perfect?'Perfect return!':'Saved!')+(ball.returns>1?' ×'+ball.returns:'');
 }
 if(ball)return ball.wait?'GOAL · '+name(ball.scorer):ball.owner==null?'Hit the ball · Either gate':'Last touch · '+name(ball.owner);
 return '';
}
function flatSky(g,you){
 const {pads,ball,wallet,beacon}=g.sky;
 const scale=44/skyWidth;
 const tile=(p,t,c,w=0)=>'<i style="left:'+(50+p.x*scale)+'%;bottom:'+(9+p.h*8.75)+'%;color:'+c+(w?';width:'+w*2*scale+'%;background:currentColor;height:4px':'')+'">'+t+'</i>';
 const v=g.vault;
 return '<div class="skyFallback">'+(g.rugs?g.rugs.map((d,i)=>hole(d,g.frame)?'':tile({x:(2*i+1-segments)*skyWidth/segments,h:0},'',warning(d,g.frame)?'#ff4e73':'#ffc670',skyWidth/segments-.04)).join(''):tile({x:0,h:0},'',g.sky.storm?(g.sky.storm.bull?'lime':'#ff5972'):'silver',skyWidth))+
  (v?tile({...pads[v.target],h:pads[v.target].h+1},'BANK','#9afc47')+(v.wait?'':tile(v,'◆','#7fffe8')):'')+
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
 beginAudio(game);cleanupPad();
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
  if(!struck&&ms>=contactMs){struck=true;if(hit)finishSound(true,Math.sign(hit.dx)||1);}
  if(!ended&&ms>=outMs){ended=true;box.classList.add('out');finishSound(false);}
  box.style.setProperty('--played',ms/cutMs);
  const scene=finishFrame(game,ms);
  display(map,'reef',scene.players,scene,you);
  reel=requestAnimationFrame(play);
 }
 play(start);
}
function eventBoard(data){
 const c=data.series;
 if(!c)return '';
 const name=i=>i==null?'TBD':i===data.seat?'You':('P'+(i+1)+' · '+kitFor(c.lineup[i]).name);
 const tag=c.style==='cup'?['Semi 1','Semi 2','Final'][Math.min(2,c.round)]:'Game '+Math.min(3,c.round+1);
 const label=c.finished?c.winner==null?'No champion':c.winner===data.seat?'You win!':name(c.winner)+' wins':c.next!=null?'Next bout in '+c.next+'s':(data.you<0?'Watching · ':'Playing · ')+tag;
 const pairs=c.style==='cup'?[[0,1],[2,3],c.history.slice(0,2).map(h=>h.winner)]:[[0,1]];
 return '<section class="eventBoard"><div><small>'+formats[c.style].name+'</small><b>'+label+'</b></div>'+
  pairs.map(([a,b],n)=>'<div class="'+(c.round===n||c.style==='challenge'?'playing':'')+'"><small>'+
  (c.style==='challenge'?'Best of 3':(['Semi 1','Semi 2','Final'][n]))+'</small>'+
  '<b>'+name(a)+' <i>'+(c.style==='challenge'?c.score.join(' – '):'vs')+'</i> '+name(b)+'</b>'+
  (c.style==='cup'&&c.history[n]?'<small>✓ '+name(c.history[n].winner)+'</small>':'')+'</div>').join('')+'</section>';
}
function waitingRoom(data,place,challenge,players,online,forms,you,root){
 warmStage(data.mode,players.map((species,i)=>({species,gear:{form:forms?.[i]}})));
 const url=location.origin+'/arena/#invite='+data.id;
 const seats=Array.from({length:data.max},(_,i)=>{
  const x=players[i],gear={form:forms?.[i]},pet=kitFor({gear});
  const role=data.mode==='vault'?teamNames[i%2]:data.style==='cup'?'Semi '+(1+Math.floor(i/2)):i?'Guest':'Host';
  if(x==null)return '<strong class="vacant"><b>+</b><span>Open seat<small>'+role+'</small></span></strong>';
  return '<strong style="color:'+pets[x].color+'"><img alt="" src="'+portraitPath(x,gear,getLook())+'"><span>P'+(i+1)+' · '+pet.name+
   (i===you?' · You':'')+'<small>'+role+' · '+(online[i]?pets[x].name:'Offline')+'</small></span></strong>';
 }).join('');
 const ready=players.length>=data.min&&online.every(Boolean);
 root.innerHTML='<div class="waiting scene-'+data.mode+'"><span class="kicker">Private '+formats[data.style].name+' · '+players.length+'/'+data.max+' players · '+place+'</span><h2>'+challenge.name+'</h2><p>'+formats[data.style].detail+' '+challenge.goal+'</p>'+
 '<div class="pot">'+(data.ante?'Preview only · '+data.ante.toLocaleString('en-US')+' AXO each · '+(data.ante*players.length).toLocaleString('en-US')+' AXO simulated pool · ':'')+'Free entry · No funds or payouts</div>'+
 '<div class="roster">'+seats+'</div><p>Anyone with this link and a signed wallet can join. Share privately.</p>'+
 '<div class="invite"><input aria-label="Private invite" readonly value="'+url+'"><button id="copy">Copy invite</button></div>'+
 (you===0?'<button class="go" id="start" '+(ready?'':'disabled')+'>'+(ready?'Start '+formats[data.style].name+' →':'Waiting for players')+'</button>':'<p>Waiting for the host…</p>')+'<button class="minor" data-nav="battle">Leave</button></div>';
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copy').textContent='Copied';}catch{root.querySelector('input').select();}};
 if($('start'))$('start').onclick=()=>ws?.send('{"action":"start"}');
}
function render(data){
 const {game,you,online,players,forms,xp}=data;snapshot=data;
 const root=$('reef');if(!root)return;
 const mode=modeOf(game?.mode||data.mode),challenge=modes[mode],place=challenge.title||venues[mode]||venues[challenge.venue];
 const diamond=mode==='diamond';
 if(!game){
  const current=JSON.stringify([players,online,forms,data.mode,you]);
  if(current===stamp)return;stamp=current;
  return waitingRoom(data,place,challenge,players,online,forms,you,root);
 }
 const series=data.series,watching=you<0;
 const round=series?series.pair.join('-')+'~'+series.round:'normal';
 if(root.dataset.round!==round){
  root.replaceChildren();root.dataset.round=round;watched=false;skipBout=false;endCut();stamp='';cleanupPad();
 }
 const kit=kitFor(game.players[watching?0:you]);
 if(!$('map')){
  beginAudio(game);
  root.innerHTML=matchView(game,kit,game.players[watching?0:you],challenge,place);
  if(root.dataset.timeout)$('map').dataset.timeout='true';
  if(!local){
   // A late join can bypass the waiting room. The room clock must continue
   // even if one client has not finished downloading the HD sheets.
   const canvasHost=$('map');
   setTimeout(()=>{if(canvasHost.isConnected&&canvasHost.dataset.loading)canvasHost.dataset.timeout='true';},7000);
  }
  if(data.ante){
   const preview=document.createElement('span');preview.className='poolPreview';
   preview.textContent='AXO preview · '+(data.ante*(series?.lineup.length||game.players.length)).toLocaleString('en-US')+' · No transfers';
   $('roster').before(preview);
  }
  bindMenu(kit,game);reactions();
 }
 if(series){
  const next=eventBoard(data);
  if($('bracket').dataset.markup!==next){$('bracket').innerHTML=next;$('bracket').dataset.markup=next;}
 }
 const all=game.players,me=all[watching?0:you];
 const shell=$('map').closest('.matchHud');
 const eliminated=!me.lives&&!game.hunt&&!game.vault;
 const canSkip=local&&(watching||eliminated);
 shell.classList.toggle('spectator',watching||eliminated);
 if(!game.over){watched=false;if(reel)endCut();}
 if(reel)return;
 if(game.over&&game.finish&&!watched&&!still.matches&&$('map').querySelector('canvas')){
  watched=true;replay(game,you);return;
 }
 shell.classList.toggle('finished',!!game.over);
 countdown(game);radar(game,you);matchSound(game,you);
 if(attempt&&(attempt.run||attempt.pending))trainingTag(game);
 const meter=$('chainMeter'),chaining=canLink(me);
 const windowOpen=precisionWindow(me)&&!me.buffer;
 const primed=me.precisionTap===1&&me.chain===2;
 const perfect=game.frame>=0&&game.frame-me.precisionAt<21;
 const precise=primed||windowOpen;
 meter.classList.toggle('precise',precise||perfect);
 const finisher=(me.swing===3||me.swing===9)&&game.impacts.some(e=>e.i===you&&e.move===me.swing&&e.at===me.struckAt&&e.kind==='hit');
 const pursuit=me.pursuit&&!me.counter;
 const focus=me.charge||me.cast||me.pulse>10&&[4,5,6].includes(me.swing);
 const branch=chaining&&me.buffer?(me.buffer>0?kit.ultimate:kit.super):null;
 meter.hidden=watching||game.over||!me.lives||!(chaining||finisher||me.counter||focus||pursuit);
 meter.classList.toggle('finish',!!finisher);
 meter.classList.toggle('branch',!!(pursuit||branch));
 if(!meter.hidden&&precise&&!me.counter){
  const instruction=primed?'Precision ready':me.attackHeld?'Release + tap':'Tap Attack now';
  meter.classList.remove('counter');
  if(meter.firstChild.textContent!=='2×')meter.firstChild.textContent='2×';
  if(meter.children[1].textContent!==instruction)meter.children[1].textContent=instruction;
  meter.lastChild.style.transform='scaleX(1)';
 }else if(!meter.hidden&&focus&&!me.counter&&!chaining){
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
  const title=me.counter?'↩':pursuit?'LIFT':(air?'AIR ':'')+n+'×';
  const label=me.counter?'Attack now · '+kit.counter.name:pursuit?
   (airborne(me)?'Attack in midair':'Jump forward + attack'):
   finisher&&perfect?'Precision  +4':branch?'› '+branch.name:sequence[n-1].name+(finisher?'!':' › '+sequence[n].name);
  meter.classList.toggle('counter',!!me.counter);
  if(meter.firstChild.textContent!==title||meter.children[1].textContent!==label){
   meter.firstChild.textContent=title;meter.children[1].textContent=label;
  }
  meter.lastChild.style.transform='scaleX('+(me.counter?me.counter/defense.window:pursuit?me.pursuit/14:finisher?1:me.follow/(air?15:24))+')';
 }
 display($('map'),'reef',all,game,you);
 if($('map').dataset.fallback||$('map').dataset.loading){
  const e=game.hunt?.wave?{...game.hunt.wave,radius:waveRadius}:game.event,rx=game.radius*game.stretch,token=game.mode==='bags';
  const marker=!e?'':'<div class="fallbackEvent '+(token?'loot':diamond?'diamond':'zone')+'" style="left:'+(50+50*e.x/rx)+'%;top:'+(50+50*e.z/game.radius)+'%;width:'+(token?12:100*e.radius/rx)+'%">'+(token?'₿':diamond?'♦':'!')+'</div>';
  $('map').innerHTML=game.sky?flatSky(game,you):'<div class="flat" style="aspect-ratio:'+game.stretch+';width:'+game.radius/ringRadius*100+'%">'+flatField(game)+marker+all.map((p,i)=>!p.lives?'':'<i style="left:'+(50+50*p.x/rx)+'%;top:'+(50+50*p.z/game.radius)+'%;background:'+(i===you?'#baff47':colors[i])+'">'+(i===you?'You':i+1)+'</i>').join('')+'</div>';
 }
 const cue=$('objective'),note=!game.over&&game.frame>=0&&(game.sky||game.hunt)?objective(game,you):'';
 if(cue.textContent!==note)cue.textContent=note;
 cue.hidden=!note;
 cue.classList.toggle('danger',game.sky?.wallet?.owner===you||!!game.hunt?.wave||!!game.rugs&&warning(game.rugs[floorSlot(me.x,skyWidth)],game.frame));
 const passive=$('traitStatus');
 passive.hidden=watching||game.over||!me.lives||!traits[me.passive];
 if(!passive.hidden){
  const [name,info,seconds]=traits[me.passive];
  if(birthTraits[me.trait]){
   const foe=all.length===2?all.find(f=>f!==me):null;
   const style=tradeStyles[me.styleRoll];
   const buff=me.breakout||me.hodl;
   const timer=buff?' · '+(me.hodl?'Shield ':'Heavy +')+buff.amount+' '+Math.ceil((buff.until-game.frame)/ticks)+'s':'';
   const label=(foe?matchupLine(me,foe):birthTraits[me.trait].name)+timer;
   const hint=style&&foe?style.name+' · '+style.kind+' '+signed(styleValue(style,foe.damage)):'';
   if(passive.title!==hint)passive.title=hint;
   if(passive.dataset.matchup!==label)passive.dataset.matchup=label;
  }
  const left=Math.max(0,(me.traitReady||0)-Math.max(30,game.frame));
  const status=left?Math.ceil(left/ticks)+'s':'Ready';
  if(passive.lastChild.textContent!==status||passive.firstChild.firstChild.textContent!==name){
   passive.firstChild.firstChild.textContent=name;passive.firstChild.lastChild.textContent=info;
   passive.lastChild.textContent=status;
   passive.style.setProperty('--ready',(100-100*Math.ceil(left/ticks)/seconds)+'%');
  }
 }
 const spent=!watching&&me.lives&&!game.over&&me.spent&&game.frame-me.spent.at<30?me.spent:null;
 const bonus=!watching&&me.lives&&!game.over&&powers[spent?.kind||me.notice||me.buff];
 const perk=$('perk');
 const trait=!watching&&!game.over&&game.frame>=0&&game.frame-me.traitAt<45&&traits[me.passive]?.[0];
 const earned=attempt?.eligible&&game.frame>=0&&game.frame-attempt.flash<34;
 const proc=!watching&&me.lives&&!game.over&&game.frame>=0&&game.frame-me.birthAt<32&&birthTraits[me.trait];
 const message=proc?'✦ '+proc.ability:earned?'★ '+attempt.title:spent?bonus.title+(spent.kind==='blink'?' · Extra dash':' · −'+spent.amount+'%'):trait?'✦ '+trait:bonus?bonus.icon+' '+bonus.title+(me.notice?' · '+bonus.info:' · '+Math.ceil(me.left/ticks)+'s'):'';
 if(perk.textContent!==message){perk.textContent=message;perk.style.color=earned?'#ffde82':trait&&!spent?'#d7ff64':bonus?.color||'';}
 fighterHUD(game,you);
 const clock=game.frame<0?'Ready · '+Math.ceil(-game.frame/ticks):game.over?'Finished':game.hunt?Math.ceil((whaleLimit-game.hunt.elapsed)/ticks)+'s':Math.ceil(90-game.frame/ticks)+'s';
 if($('clock').textContent!==clock)$('clock').textContent=clock;
 if(game.over){
  if($('fightGuide').open)$('fightGuide').close();
  $('controls').hidden=true;cleanupPad();$('verdict').classList.remove('danger','tideAlert');
  const recap=watching||me.hits==null?'':'<div class="matchStats">'+
   [[me.hits,'Hits'],[me.dealt+'%','Damage dealt'],[me.parries,'Parries'],[me.saves,'Breakfalls']].map(([n,k])=>'<div><b>'+n+'</b>'+k+'</div>').join('')+'</div>';
  if(series){
   const champion=series.winner;
   const title=series.finished?(champion==null?'No champion':champion===data.seat?'You win the '+formats[series.style].name+'!':'P'+(champion+1)+' · '+kitFor(series.lineup[champion]).name+' wins the '+formats[series.style].name):game.winner==null?'Draw · Replay incoming':kitFor(all[game.winner]).name+' takes the round';
   $('verdict').innerHTML='<h2>'+title+'</h2><p>'+(series.finished?(xp?' +10 play XP · ':'')+'Free play · No payout':'Next bout in '+series.next+'s')+'</p>'+recap+(series.finished?scoutDrill+'<button class="go" data-nav="battle">Back to arena →</button>':'');
   return;
  }
  const votes=data.votes||[];
  const stars=attempt?starResult(attempt):'';
  const next=attempt?'<button class="minor" data-action="nextStage">Next · '+modes[games[(games.indexOf(mode)+1)%games.length]].name+' ›</button>':'';
  const replay=local?'<button class="go" data-action="practice">Play again</button>':
    '<button class="go" id="rematch" '+(votes[you]?'disabled':'')+'>'+(votes[you]?'Waiting for rivals':'Vote for rematch')+' · '+votes.filter(Boolean).length+'/'+all.length+'</button>';
  $('verdict').innerHTML=podium(game)+'<h2>'+(game.winner===null?'Draw':game.vault?teamNames[game.vault.winner]+' wins!':wins(game,you)?'You won!':kitFor(all[game.winner]).name+' wins')+'</h2>'+(game.vault?'<strong class="teamResult">Mint '+game.vault.score.join(' – ')+' Rose</strong>':'')+'<p>You · '+all[you].ko+(all[you].ko===1?' knockout':' knockouts')+(game.hunt?' · '+(game.hunt.survival[you]/ticks).toFixed(1)+'s as whale · '+game.hunt.dealt[you]+' damage dealt':game.vault?' · '+me.bags+' deposits':game.mode==='bags'?' · '+me.bags+' coins':game.mode==='ball'?' · '+me.bags+' goals':diamond||game.sky?.beacon?' · '+(me.held/ticks).toFixed(1)+'s held':'')+(xp?' · +10 play XP':local?' · Practice match':'')+'</p>'+recap+stars+replay+next+scoutDrill+'<button class="minor" data-nav="battle">Back to arena →</button>';
  if($('rematch'))$('rematch').onclick=()=>{if(ws?.readyState===1)ws.send('{"action":"rematch"}');};
 }else{
  $('controls').hidden=watching||eliminated;$('reactions').hidden=watching;
  if(watching||eliminated){
   const view=$('verdict'),message=watching?'Spectating · '+kitFor(all[0]).name+' vs '+kitFor(all[1]).name:'You’re out · Spectating';
   if(!canSkip)view.textContent=message;
   else if(!view.querySelector('button')){
    view.textContent=message+' ';
    view.classList.remove('danger','tideAlert');
    const skip=document.createElement('button');skip.className='skipBout';skip.textContent='Skip to result »';
    skip.onclick=()=>{
     if(game.over||!local)return;
     skip.disabled=true;skip.textContent='Finishing…';skipBout=true;silence();
    };
    view.append(skip);
   }
   return;
  }
  const ward=$('block'),escape=$('evade'),attack=$('strike');
  ward.style.setProperty('--guard',me.guardHP+'%');
  ward.setAttribute('aria-pressed',String(!!me.blocking));
  const guardWord=me.guardHP<18&&!me.blocking?'Rest':'Block';
  if(ward.lastChild.textContent!==guardWord)ward.lastChild.textContent=guardWord;
  ward.classList.toggle('low',me.guardHP<25);
  ward.setAttribute('aria-label','Block · '+me.guardHP+'% guard');
  const extra=me.dash&&me.buff==='blink'&&!me.evade&&!me.dashHeld;
  escape.classList.toggle('extra',!!extra);
  escape.style.setProperty('--dodge',extra?'100%':Math.round((1-me.dash/defense.cool)*100)+'%');
  const dodge=me.evade?'Slip':extra?'Again!':me.dash?(me.dash/ticks).toFixed(1)+'s':game.vault?.carrier===you?'Pass':'Dodge';
  if(escape.lastChild.textContent!==dodge)escape.lastChild.textContent=dodge;
  escape.setAttribute('aria-label',(game.vault?.carrier===you?'Pass':'Dodge')+' · '+(me.dash?dodge:'Ready'));
  const name=me.counter?'Counter':primed?'Ready':windowOpen?'Tap!':airborne(me)?'Air hit':'Attack';
  attack.classList.toggle('precise',precise);
  if(attack.lastChild.textContent!==name)attack.lastChild.textContent=name;
  attack.classList.toggle('counter',!!me.counter);
  const sig=$('petStrike');
  const petLabel=me.cast?'Cast':me.petCool?Math.ceil(me.petCool/ticks)+'s':'Skill';
  if(sig.lastChild.textContent!==petLabel)sig.lastChild.textContent=petLabel;
  sig.style.setProperty('--ready',Math.round((1-me.petCool/kit.super.cool)*100)+'%');
  sig.setAttribute('aria-label',kit.super.name+' · '+(me.petCool?petLabel:'Ready'));
  const power=$('special');
  const label=me.cool&&!me.charge?Math.ceil(me.cool/ticks)+'s':'Ult';
  if(power.lastChild.textContent!==label)power.lastChild.textContent=label;
  power.style.setProperty('--ready',Math.round((1-me.cool/recovery)*100)+'%');
  power.setAttribute('aria-label',kit.ultimate.name+' · '+(me.cool?label:'Ready'));
  for(const key of ['toss','smash']){
   const b=$(key),left=me[key+'Cool'],air=airborne(me);
   const name=key==='toss'?'Toss':air?'Dive':'Lift';
   const label=left?(left/ticks).toFixed(1)+'s':name;
   if(b.lastChild.textContent!==label)b.lastChild.textContent=label;
   b.style.setProperty('--ready',Math.round((1-left/stunt[key])*100)+'%');
   b.setAttribute('aria-label',name+' · '+(left?label:'Ready'));
  }
  const storm=game.sky?.storm;
  const warning=storm&&(storm.bull?'Bull run · Floor launches':'Sell-off · Jump off the floor')+(storm.age<60?' in '+((60-storm.age)/ticks).toFixed(1)+'s':'!');
  const hold=game.event?.contested?'Contested · Time paused':game.event?.owner===you?'You hold the diamond':game.event?.owner!=null?'Rival holding · Push them out':'Hold the diamond for '+holdGoal/ticks+'s';
  const tide=game.field?.wave;
  const alert=tide?.age<0?'Purple tide from '+(tide.direction===1?'above':'below')+' in '+(-tide.age/ticks).toFixed(1)+'s':'Purple tide · Jump or take high ground';
  const challengeText=game.frame<0?challenge.goal:game.hunt?game.hunt.turn===you?'Stay in the ring':'Heavy hit interrupts the wave':game.vault?game.vault.carrier===you?'Jump to the safe or pass':teamNames[me.side]+' · First to 5':game.rugs?'Watch the red tiles':storm?warning:tide?alert:diamond?hold:game.mode==='bags'?'Collect '+bagGoal+' coins':game.mode==='rug'&&game.event?'Rug pull in '+((game.event.at-game.frame)/ticks).toFixed(1)+'s · Jump or dash':'';
  const status=me.steerLeft?'Steer against launch':game.frame-me.steerAt<13?'Launch steered':perfect?'Precision hit +4':me.chain===2&&!me.precisionTap&&!me.buffer?'Release · tap on gold':game.frame-me.techAt<17?'Breakfall · Saved':me.stun&&!me.guardHP?'Guard broken':me.counter?'Counter · Press Attack':me.blocking?'Blocking · '+me.guardHP+'%':me.guardHP<18?'Release block to recharge':me.evade?'Dodge':me.cast?kit.super.name+'…':me.charge||me.burst?kit.ultimate.name+'!':
   me.hooked&&readyToStrike(me)?'Reeled in · Attack now!':me.pulse>10?formMove(kit,me.swing)?.name:me.inv?'Shield active':chaining?'Keep attacking':game.sky?airborne(me)?me.airUsed>=(me.buff==='moon'?2:1)?'↓ Fast-fall':'Air jump  /  ↓ Fast-fall':'Double jump · ↓ Drop':'Hold attack to combo';
  const message=!all[you].lives?'You’re out · Spectating':game.frame<0?challengeText:[challengeText,status].filter(Boolean).join(' · ');
  if($('verdict').textContent!==message)$('verdict').textContent=message;
  $('verdict').classList.toggle('danger',game.mode==='rug'&&!!game.event||!!storm&&!storm.bull);
  $('verdict').classList.toggle('tideAlert',!!tide);
 }
}
export function tourArena(p,mode,arcade){
 stopArena();local=true;
 const challenge=modes[mode],place=challenge.title||venues[mode]||venues[challenge.venue];
 const game=reef([fighter(p.species,p.gear,p.level,p.trait,p.passive,p.styleRoll),fighter((p.species+1)%6,{form:formOf(p.gear)===3?2:3})],mode,arcade);
 game.tour={yaw:-.34,pitch:.462,paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
 // In the tour, pose on the first tier so the low decks don't cut across faces.
 for(const [i,f] of game.players.entries()){
  f.inv=0;
  const pad=game.sky?.pads[i];
  if(pad)Object.assign(f,{deck:i,x:pad.x,h:pad.h,z:0});
 }
 const root=$('reef');
 root.innerHTML='<article class="live tour"><div class="liveTop"><strong><small>3D arena tour</small>'+place+'</strong>'+
  '<div><button data-nav="battle">Back</button><button class="expandFight" aria-label="Toggle fullscreen" data-action="expand">⛶</button></div></div>'+
  '<div class="stage" data-venue="'+challenge.venue+'" id="map"></div>'+
  (arcade?`<aside class="relicStand" hidden><div role="status"><small></small><b></b><span></span></div>
    <div><button id="prevDrop" aria-label="Previous power-up">‹</button><button class="spar" id="tryDrop" data-action="trial">Try in practice</button><button id="nextDrop" aria-label="Next power-up">›</button></div></aside>`:'')+
  '<div class="orbit">'+(arcade?'<button id="inspectDrops" aria-pressed="false">Power-ups</button>':'')+'<button aria-label="Orbit left" id="turnLeft">↶</button><button id="rotate"></button><button aria-label="Orbit right" id="turnRight">↷</button><button id="tourZoom" aria-label="Closer view" aria-pressed="false">Zoom in</button>'+
  '<button class="spar" data-action="practice">Play '+challenge.name+'</button></div><p class="small">Drag to orbit or change elevation. '+(stageHint(challenge,arcade))+'</p></article>';
 const map=$('map'),cam=game.tour;
 const label=()=>{$('rotate').textContent=cam.paused?'Spin':'Pause';};
 label();
 $('turnLeft').onclick=()=>{cam.yaw-=Math.PI/4;};
 $('turnRight').onclick=()=>{cam.yaw+=Math.PI/4;};
 $('rotate').onclick=()=>{cam.paused=!cam.paused;label();};
 $('tourZoom').onclick=()=>{
  cam.close=!cam.close;
  $('tourZoom').setAttribute('aria-pressed',String(cam.close));
  $('tourZoom').textContent=cam.close?'Zoom out':'Zoom in';
 };
 if(arcade){
  const stand=root.querySelector('.relicStand'),toggle=$('inspectDrops'),items=Object.keys(powers);
  let index=items.indexOf('blink');
  function show(step){
   index=(index+step+items.length)%items.length;
   const kind=items[index],power=powers[kind];
   game.field.drops=[{kind,x:0,z:game.sky?3.5:2,h:game.sky?3:2,ready:-110,until:990}];
   stand.style.setProperty('--power',power.color);
   stand.querySelector('small').textContent='Drop '+(index+1)+' / '+items.length+'　·　'+(power.charge?'Single use　·　':'')+(power.seconds?power.seconds+'s':'Instant');
   stand.querySelector('b').textContent=power.title;
   stand.querySelector('span').textContent=power.info+' '+(kind==='refund'?'Spend a move first.':kind==='heal'?'Try after taking damage.':'');
   $('tryDrop').dataset.supply=kind;
  }
  toggle.onclick=()=>{
   cam.inspect=stand.hidden;stand.hidden=!cam.inspect;
   root.querySelector('.tour').classList.toggle('inspect',cam.inspect);
   toggle.setAttribute('aria-pressed',String(cam.inspect));toggle.textContent=cam.inspect?'‹ Arena':'Power-ups';
   if(cam.inspect)show(0);else game.field.drops=[];
  };
  $('prevDrop').onclick=()=>show(-1);$('nextDrop').onclick=()=>show(1);
 }
 display(map,'reef',game.players,game);
 map.scrollIntoView({block:'center',behavior:'instant'});
}
export function enter(p,code,practice=false,mode='classic',arcade=true,style='match',ante=0,difficulty='match',supply,run){
 stopArena();preview=p;invite=code;local=practice;
 const root=$('reef');root.replaceChildren();delete root.dataset.timeout;
 if(practice){
  const spec=settings(mode,style,ante);
  level=Object.hasOwn(rivals,difficulty)?difficulty:'match';
  pace=1;partners='match';
  if(style==='match')attempt=newAttempt(mode,level);
  const first=rotation++%rotationOrder.length;
  const bots=rotationOrder.slice(first).concat(rotationOrder.slice(0,first))
   .filter(f=>f!==formOf(p.gear)).slice(0,spec.max-1);
  const seats=[fighter(p.species,p.gear,p.level,p.trait,p.passive,p.styleRoll),...bots.map((form,i)=>{
   const roll=validRoll(p.trait)?trialRoll():{};
   return fighter((p.species+i+1)%6,{form},p.level,roll.trait,roll.passive,roll.styleRoll);
  })].map(fighter=>({fighter,socket:true}));
  const r={...spec,mode,arcade,seats};
  const paint=()=>render({game:r.game,seat:0,you:r.pair.indexOf(0),series:eventState(r),style,ante,max:spec.max});
  startBout(r);
  if(supply)trainPower(r.game,supply);
  if(attempt&&arcade&&supplyPath.includes(run)){
   attempt.eligible=false;
   attempt.run={id:run,index:0,next:0,period:(run==='cycle'?10:20)*ticks};
  }
  const challenge=modes[mode];
  const loader=document.createElement('section');loader.className='arenaLoader';
  loader.style.setProperty('--art','url('+stageArt(mode)+')');
  loader.innerHTML=`<button data-nav="battle" aria-label="Exit to arena">${icon('exit')}</button><div>
   <small>AXO ARENA　 /　 ${challenge.title||venues[mode]||venues[challenge.venue]}</small>
   <h1>${challenge.name}</h1><p>${challenge.goal}</p>
   <div>${r.game.players.map(f=>stageMarkup(portraitStage(f),false)).join('')}</div>
   <progress value="0" aria-label="Loading fighters and world"></progress>
   <b role="status">Loading arena</b></div>`;
  root.appendChild(loader);
  const progress=loader.querySelector('progress'),status=loader.querySelector('[role=status]');
  function launch(timeout){
   if(!loader.isConnected||!local)return;
   clearTimeout(loadLimit);
   if(timeout)root.dataset.timeout='true';
   paint();
   let fraction=0;
   interval=setInterval(()=>{
    deck?.poll();
    if(deck?.paused()||document.hidden){
     if(!$('map').dataset.paused){$('map').dataset.paused='true';silence();}
     return;
    }
    if($('map').dataset.paused)delete $('map').dataset.paused;
    fraction+=pace;if(fraction<1)return;
    fraction--;
    // Fast-forward a spectator's local bout using the same engine and bot
    // inputs. Yield between slices and stop at this result, never the next round.
    const steps=skipBout&&!r.game.over?60:1;
    for(let n=0;n<steps;n++){
     const controls=seats.map((_,i)=>!i?(skipBout?{}:deck?.read()||{}):r.pair.includes(i)&&!r.game.over?train(r.game,r.pair.indexOf(i)):{});
     stepRoom(r,controls,Date.now());
     const boost=attempt?.run;
     if(boost&&!skipBout&&r.game.frame>=boost.next&&r.game.players[0].lives&&!r.game.over){
      const kind=boost.id==='cycle'?supplyPath[boost.index%(supplyPath.length-1)]:boost.id;
      trainPower(r.game,kind);
      boost.index++;boost.next=r.game.frame+boost.period;
     }
     if(attempt?.supply&&r.game.frame===0){
      trainPower(r.game,attempt.supply);delete attempt.supply;
     }
     if(attempt?.pending?.size&&!skipBout&&r.game.frame>=0){
      for(const kind of attempt.pending)trainPower(r.game,kind);
     }
     if(attempt)record(attempt,r.game,pace===1&&partners==='match');
     if(r.game.over)break;
    }
    if(skipBout&&!r.game.over)return;
    if(skipBout){skipBout=false;watched=true;}
    paint();
    if(r.finished)clearInterval(interval);
   },1000/ticks);
  }
  loadLimit=setTimeout(()=>launch(true),7000);
  warmStage(mode,seats.map(s=>s.fighter),(count,total)=>{
   progress.max=total;progress.value=count;
   status.textContent=count===total?'Entering arena':'Loading arena　'+count+' / '+total;
  }).then(()=>launch(false));
  return;
 }
 root.innerHTML=`<section class="arenaLoader" style="--art:url(${stageArt(modeOf(mode))})">
  <button data-nav="battle" aria-label="Exit to arena">${icon('exit')}</button>
  <div><small>AXO ARENA　 /　 LIVE</small><h1>${code?'Joining':'Hosting'}</h1>
   <progress aria-label="Connecting to the arena"></progress><b role="status">Connecting to the arena</b></div></section>`;
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/pet/arena'+(code?'?invite='+encodeURIComponent(code):'?mode='+modeOf(mode)+'&format='+style+'&ante='+ante+(arcade?'':'&stage=plain')));
 let expired=false;
 loadLimit=setTimeout(()=>{
  if(ws===socket&&!snapshot){expired=true;socket.close();}
 },12000);
 socket.onmessage=e=>{
  if(ws!==socket)return;
  clearTimeout(loadLimit);
  const d=JSON.parse(e.data);
  if(d.action==='cheer'){showCheer(d);return;}
  invite=d.id;
  if(d.series?d.series.finished:d.game?.over)sessionStorage.removeItem('axo-reef-room');
  else if(!snapshot||snapshot.game?.over)sessionStorage.setItem('axo-reef-room',d.id);
  render(d);
 };
 interval=setInterval(()=>{
  deck?.poll();
  if(ws===socket&&socket.readyState===1&&snapshot?.game&&snapshot.you>=0&&!snapshot.game.over&&deck)socket.send(JSON.stringify(deck.read()));
 },1000/ticks);
 socket.onclose=e=>{
  if(socket!==ws)return;
  clearTimeout(loadLimit);clearInterval(interval);ws=null;
  if(snapshot?.series?snapshot.series.finished:snapshot?.game?.over){
   const b=$('rematch');
   if(b){b.disabled=true;b.textContent='Room closed';}
   return;
  }
  endCut();silence();cleanupPad();snapshot=null;
  root.innerHTML='<div class="card"><h3>Room disconnected</h3><p></p><button class="minor" data-nav="battle">Back to arena</button></div>';
  root.querySelector('p').textContent=expired?'The room did not respond in time. Check your connection and try again.':e.reason||'Check your connection and signed wallet. Live rooms require WebSocket support.';
  if(invite&&e.code!==4003){
   const b=document.createElement('button');b.textContent='Reconnect';b.onclick=()=>enter(preview,invite);root.querySelector('div').append(b);
  }else sessionStorage.removeItem('axo-reef-room');
 };
}
