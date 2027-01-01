import {leagueScreen,mountLeague,mountCommunity} from './league.js';
import {createHatchery} from './hatchery.js';
import {createReveal} from '/hatchery/reveal.js';
import {createContractScout} from './scout.js';
import {openRanks} from './ranks.js';
import {openRewards,scoutControls} from './rewards.js';
import {scoutRush} from './rush.js';
import {createRushDuel,rushInvite} from './duel.js';
import {dressLocker,passportScreen,fitting} from './locker.js';
import {createDen} from './den.js';
import {createAccess,verifiedPassport,entryScreen,canHatch,showFighter} from './access.js';
import {tradeStyles,rarity,lockedCharacterForm} from './axo-pet-genetics.mjs';
import {traits,birthTraits,dailyAttackKind,passiveMatchup,matchup} from './axo-pet-traits.mjs';
import {districts,games,showStage,eventControls,practice,updateFormat,readAnte,venue} from './lounge.js';
import {settings} from './axo-pet-club.mjs';
import {goals,progress,starCount,rivals,loadRival,setRival} from './axo-pet-practice.mjs';
import {kitFor,dailyKit,dailyPulse,dailySpecial,formMove} from './axo-pet-combat.mjs';
import {duelClock} from './axo-pet-finish.mjs';
import {soundButton,turnSound,silence,denSound} from './sound.js';
import {modes,techniques,venues,capacity,powers,terrain} from './reef.js';
import {canWear,forms,formOf,portraitPath,styles,timing,step,pets,arenaProgress,day,createPet,intent,moves,begin} from './battle.js';
import {display,bounce,getLook,selectLook} from './scene.js';
import {enter,stopArena,playing,tourArena} from './arena.js';
import {portrait,crystal} from './art.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const chains={robinhood:'Robinhood',base:'Base',arc:'Arc',bsc:'BNB Chain',solana:'Solana'};
const metrics={liquidity:'Liquidity',volume1:'1h volume',price:'Price'};
const money=n=>n>0?'$'+(n<.001?Number(n.toPrecision(4)):new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:n>=1?2:5}).format(n)):'—';
const short=s=>s.slice(0,6)+'…'+s.slice(-4);
const stamp=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const ref=h=>[h.chain,h.address,h.pool].join(':');
const deep=p=>'/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:p.chain,address:p.address,...(p.pool?{pool:p.pool}:{})});
const link=(url,txt)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+txt+' ↗</a>';
const pick=(k,label,v,current)=>'<button data-'+k+'="'+esc(v)+'" aria-pressed="'+(v===current)+'">'+label+'</button>';
const embedded=window.parent!==window;
document.body.classList.toggle('embedded',embedded);$('expand').hidden=!embedded;
// The embedded pet already has the Streams toolbar outside its frame.
if(!embedded){
 const apps=document.createElement('axo-products');
 apps.setAttribute('active','arena');
 apps.setAttribute('fold','arena');
 $('account').before(apps);
}
let s,p,chain='',key='',metric='liquidity',call='',share=false,busy=false,timer;
const gamePage=location.pathname==='/arena/';
const loginBridge=embedded&&new URLSearchParams(location.search).has('gameLogin');
let tab=['den','battle','log','gear','passport','league'].includes(location.hash.slice(1))?location.hash.slice(1):gamePage?'battle':'den';
try{
 const back=new URL(gamePage&&sessionStorage.getItem('axo-arena-return')||'/?view=compact-intel',location.origin);
 if(back.origin===location.origin&&back.pathname==='/')for(const el of document.querySelectorAll('.streamsExit'))el.href=back.href;
}catch{}
const access=createAccess(()=>s,refresh,notice,()=>playable());
const reveal=createReveal();
const hatchery=createHatchery({read:()=>s,esc,link,access,draw,notice,onSnapshot:observeHatch});
let deferredReveal=null;
function cancelReveal(){
 deferredReveal=null;
 reveal.cancel();
}
const otherDialog=()=>document.querySelector('dialog[open]:not(#axo-reveal)');
const skipReveal=()=>!!(document.hidden||loginBridge||tab==='live'||playing()||stopLab||
 (p?.battle&&!p.battle.result)||(tab==='battle'&&fightRoom)||(tab==='log'&&rushDuel.active));
function observeHatch(snapshot,event='sync'){
 if(!snapshot?.connected||snapshot.wallet!==s?.owner){cancelReveal();return false;}
 const silent=skipReveal();
 // Keep a receipt visible until its own dialog closes. Only the newest
 // signed snapshot may follow it, never a practice XP or preview change.
 if(!silent&&otherDialog()){
  deferredReveal={snapshot,event};return false;
 }
 deferredReveal=null;
 return reveal.observe(snapshot,{event,silent,birth:s.pet?.birth});
}
function flushReveal(){
 if(!deferredReveal||otherDialog())return;
 const {snapshot,event}=deferredReveal;deferredReveal=null;
 if(snapshot===hatchery.current())observeHatch(snapshot,event);
}
function showBoundPet(){
 const snapshot=hatchery.current(),pet=snapshot?.pet,form=lockedCharacterForm(pet);
 if(form===null||p.birth?.genesisId!==pet.genesisId||p.birth.form!==form||reveal.active||skipReveal()||otherDialog())return;
 reveal.replay(snapshot,{birth:s.pet?.birth});
}
document.addEventListener('close',flushReveal,true);
document.addEventListener('click',e=>{
 if(e.isTrusted&&s?.owner&&e.target.closest?.('[data-hatch],[data-save-ritual],[data-scout="send"],[data-claim],[data-nav="passport"],[data-nav="den"]'))reveal.unlock();
},true);
window.addEventListener('pagehide',cancelReveal);
window.addEventListener('hashchange',cancelReveal);
if(!embedded)window.ethereum?.on?.('accountsChanged',accounts=>{
 if(s?.owner&&accounts?.[0]?.toLowerCase()!==s.owner){
  apply({owner:null,pet:null,now:Date.now(),calls:[],candidates:[]});
 }
});
if(location.search.includes('state='))tab='battle';
let fightRoom=location.hash==='#fighter';
if(fightRoom)tab='battle';
const playable=()=>!!s?.pet&&verifiedPassport(s,hatchery.current());
function notice(t){
 const message=$('entryNote')||$('denError');
 if(message){message.textContent=t;return;}
 $('notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',4700);
}
async function api(action){
 const r=await fetch(action?'/api/pet/action':'/api/pet/state',{cache:'no-store',signal:AbortSignal.timeout(14000),
  headers:{'Content-Type':'application/json','x-axo-request':'1'},method:action?'POST':'GET',body:action&&JSON.stringify({...action,owner:s.owner})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Try refreshing.');return data;
}
let clockOffset=0;
function apply(next,paint=true){
 clockOffset=next.now-Date.now();
 if(s?.owner!==next.owner){$('scoutRewards')?.close();$('scoutRanks')?.close();rush.reset(rushMode);rushDuel.ownerChanged(next.owner);}
 if(s?.owner!==next.owner){den.reset();share=false;call='';hatchery.reset();leaveLab();stopArena(false);if(tab==='live')tab='battle';}
 // A refreshed market observation must be reviewed before a new feed.
 if(key&&s?.candidates.find(c=>c.key===key)?.seenAt!==next.candidates.find(c=>c.key===key)?.seenAt){call='';share=false;}
 s=next;p=s.pet||createPet();
 if(p.battle)p.battle.form??=formOf(p.gear);
 if(!chain)chain=s.candidates[0]?.chain||'robinhood';
 if(paint)draw();
}
// A signed character may arrive after the initial Arena read. Reconcile
// already-bound saves once, using the server's copy of the passport.
async function syncCharacter(){
 const linked=hatchery.current()?.pet,selected=lockedCharacterForm(linked),owner=s?.owner;
 if(!playable()||!owner||selected===null||p.birth?.genesisId!==linked.genesisId||activeDuel()||playing()||
    !s.hatchSyncPending&&p.birth.formLocked&&p.birth.form===selected&&formOf(p.gear)===selected)return;
 try{
  const next=await api({action:'bind'});
  if(s?.owner!==owner||next.owner!==owner||hatchery.current()?.pet!==linked)return;
  apply(next,false);
  if(!p.birth?.formLocked||p.birth.form!==selected)notice('Refresh your passport to sync the selected character.');
 }catch{
  if(s?.owner===owner)notice('Character sync is pending. Refresh your passport to retry.');
 }
}
// An initial state read can precede the AXO.pet session. Only a second
// authorized state response can unlock the controls or load the player's save.
async function readSave(){
 if(verifiedPassport(s,hatchery.current())&&!s.pet)apply(await api(),false);
 await syncCharacter();
}
async function refresh(){
 try{
  const next=await api(),resume=next.owner&&(!playable()||s?.owner!==next.owner||!next.pet||tab==='den'||tab==='passport');
  const switched=s&&s.owner!==next.owner;
  apply(next,!resume);
  if(resume){
   if(switched)$('content').textContent='Checking your pet…';
   await hatchery.resume();await readSave();draw();
  }
 }catch{
  apply({offline:true,now:Date.now(),owner:null,pet:null,candidates:[],calls:[]});
  notice('Refresh failed. Check your connection.');
 }
}
function today(){return p.history.filter(h=>day(s.now)===day(h.at));}
let duelCode=/^#invite=([\w-]{24})$/.exec(location.hash)?.[1]||sessionStorage.getItem('axo-reef-room')||'';
if(rushInvite){duelCode='';tab='log';fightRoom=false;}
else if(duelCode&&!embedded){tab='battle';fightRoom=false;}
let tryLevel=0,challenge='vault',format='match',ante=0;
let stageType='arcade';
try{
 if(sessionStorage.getItem('axo-pet-stage')==='plain')stageType='plain';
 const requested=new URLSearchParams(location.search).get('mode');
 const last=games.includes(requested)?requested:sessionStorage.getItem('axo-pet-game');
 if(Object.hasOwn(modes,last))challenge=last;
 if(games.includes(requested))sessionStorage.setItem('axo-pet-game',challenge);
 const style=sessionStorage.getItem('axo-pet-format');
 if(settings(challenge,style))format=style;
}catch{}
// A daily opponent keeps the same body for the full match, including reloads.
function rivalGear(){
 const b=shownBattle();
 if(forms[b.foeForm])return {form:b.foeForm};
 const dayIndex=Math.floor(Date.parse(b.day)/86400000);
 const form=dayIndex%forms.length;
 return {form:form===formOf(p.gear)?(form+1)%forms.length:form};
}
const petName=()=>hatchery.active(p)?.name||p.nickname||kitFor(p).name;
const activeDuel=()=>p.battle&&!p.battle.result;
const shownBattle=()=>(activeDuel()||p.battle?.species===p.species&&p.battle.form===formOf(p.gear))?p.battle:begin(p,s.now);
const scout=createContractScout({read:()=>({owner:s?.owner,chain,selected:active(),entries:p?.scouts}),esc,chains,link,deep,draw,access,hatchery,refresh,notice,
 onConfirmed:r=>denSound(r.source==='hatchery'?'yum':'correct',formOf(p.gear))});
const den=createDen({hatchery,scout,read:()=>({p,s,name:petName(),now:Date.now()+clockOffset}),esc,draw,update,pantry,quests,renderSetting,styleButtons,locked:()=>busy});
let rushMode='',stopLab=null;
function leaveLab(){stopLab?.();stopLab=null;}
window.addEventListener('pagehide',leaveLab);
const rush=scoutRush({scoutControls,
 read:()=>s,now:()=>Date.now()+clockOffset,esc,chains,deep,
 initialChain:tab==='log'?new URLSearchParams(location.search).get('chain'):'',
 pet:()=>({name:petName(),image:portraitPath(p.species,p.gear)}),
 action:cue=>cue==='refresh'?refresh():denSound(cue==='hit'?'correct':'miss',formOf(p.gear)),
 open:(pool,k)=>{
  key=pool.key;chain=pool.chain;metric=k==='liquidity'?'liquidity':'volume1';
  call='';share=false;tab='den';
  if(!duelCode)history.replaceState(null,'',location.pathname+'#den');
  den.enter('scout');
 }
});
const rushURL=()=>location.pathname+(rush.filter?'?chain='+encodeURIComponent(rush.filter):'')+'#log';
const rushDuel=createRushDuel({
 read:()=>s,esc,chains,deep,openLogin:()=>access.open(),draw,refresh,chain:()=>rush.filter,
 soloURL:rushURL,sound:cue=>denSound(cue,formOf(p.gear))
});
// Only real progress leaves the wardrobe. A slider preview never enters a match.
const look=()=>({species:p.species,gear:p.gear,trait:p.birth?.trait,passive:p.birth?.passive,styleRoll:p.birth?.styleRoll,level:tab==='den'?arenaProgress(p,hatchery.active(p)).rank:journey().rank});
const btn=(action,txt,cls='minor')=>'<button class="'+cls+'" data-action="'+action+'">'+txt+'</button>';
function renderSetting(){
 return '<div class="renderSetting" role="group" aria-label="Fighter artwork">'+
  pick('render','Painted','hd',getLook())+pick('render','Ink','ink',getLook())+'</div>';
}
function lineup(){
 const form=formOf(p.gear),rank=formRank();
 return '<div class="lineup" role="group" aria-label="Fighter">'+forms.map((x,i)=>
  !canWear(p,i,rank)?'<button data-form="'+i+'" disabled title="Different hatch"><img alt="" src="'+portraitPath(p.species,{form:i})+'">'+x+'</button>':
  pick('form','<img alt="" src="'+portraitPath(p.species,{form:i},getLook())+'">'+x,i,form)).join('')+'</div>';
}
function styleButtons(){
 return '<div class="schools" role="group" aria-label="Fighting style">'+styles.map((st,i)=>
  p.birth&&i!==p.species?'<button disabled title="Your hatch lineage is permanent">'+pets[i].name+'</button>':
  pick('species','<b style="color:'+pets[i].color+'">'+st.mark+'</b>'+pets[i].name,i,p.species)).join('')+'</div>';
}
function cast(){
 const st=styles[p.species],kit=kitFor(p);
 return '<section class="casting"><div class="selection"><div class="between"><strong>Choose your pet</strong>'+renderSetting()+'</div>'+lineup()+
  '</div><div class="selection"><div class="between"><strong>'+st.name+'</strong><span>'+st.motion+'</span></div>'+styleButtons()+
  '</div><button style="--fighter:'+kit.color+'" title="'+st.ultimate+' · '+techniques[p.species].text+'" data-action="demo" class="demo"><small>▶ Preview ultimate</small>'+kit.ultimate.name+'</button></section>'+
 '<div class="fightKit" style="--fighter:'+kit.color+'">'+
 '<button data-action="demoChain" title="Preview the three-hit combo"><b>▶ Hold Space</b><span>'+kit.combo.map(a=>a.name).join(' <i>›</i> ')+'</span></button>'+
 '<button data-action="demoPet" title="Preview the pet special"><b>▶ E · '+kit.super.name+'</b><span>'+kit.super.text+'</span></button></div>';
}
function quests(){
 const rows=[['hunt','Fox Hunt','Bring an X thread and a question, or help with an answer.'],['raid','Raid Room','Submit a team draft or help a teammate in your Telegram group.']];
 const reset=s.questsEnabled?s.owner?'Claim once per quest each UTC day. Your Telegram membership is checked on claim.':'Sign in and link Telegram in the Raid Room to claim play XP.':'Community quests are offline. Feeding and training are available.';
 return '<section class="questboard"><button class="rushEntry" data-nav="league"><b>Scout League</b> · Play Fox Hunt →</button><div class="between"><b>Community quests</b><span class="kicker">Daily</span></div>'+
  rows.map(([kind,name,help])=>{
   const done=p.quests?.[kind]===day(s.now);
   return '<div class="task"><div>'+link('/raids/?quest='+kind,name)+'<p>'+help+'</p></div>'+
    '<button data-quest="'+kind+'" '+(done||!s.owner||!s.questsEnabled?'disabled':'')+'>'+(done?'Claimed ✓':'Claim +5')+'</button></div>';
  }).join('')+'<p class="small">'+reset+'</p></section>';
}
const journey=()=>arenaProgress(p,hatchery.current()?.pet);
const formRank=()=>p.birth?journey().rank:arenaProgress(p).rank;
function locker(){
 return tab==='gear'?fitting({p,esc,name:petName(),styleButtons,rank:journey().rank,preview:tryLevel}):
  passportScreen({p,owner:s.owner,native:hatchery.current(),esc,link,stamp});
}
const practiceLabel=()=>practice(challenge,format);
const venueLabel=()=>venue(challenge);
const fieldTip=()=>modes[challenge].tip?modes[challenge].tip:modes[challenge].title?'Jump twice to climb. Tap ↓ to drop or fast-fall.'+(stageType==='arcade'?' Red floor blasts, green launches. Follow the drop beams.':' Fixed platforms, no floor events or drops.'):stageType==='arcade'?terrain[modes[challenge].venue]:'No props or boosts. The selected game’s rules still apply.';
function stagePicker(){
 return '<div class="fieldOptions"><div class="stageToggle" role="group" aria-label="Arena rules">'+
  pick('stage','Power-ups &amp; terrain','arcade',stageType)+pick('stage','Plain stage','plain',stageType)+'</div><p id="fieldTip">'+fieldTip()+'</p></div>'+
  '<div class="fieldGuide" '+(stageType==='plain'?'hidden':'')+'>'+Object.values(powers).map(power=>
   '<div style="--power:'+power.color+'"><i>'+power.icon+'</i><div><b>'+power.title+'</b><span>'+power.info+(power.seconds?' · '+power.seconds+'s':'')+'</span></div></div>').join('')+'</div>';
}
let difficulty=loadRival();
const starIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2l3.1 6.5 7.3 1-5.3 5.2 1.2 7.1L12 18.4 5.7 22l1.2-7.3-5.3-5.2 7.3-1Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
function stars(mask){
 return [1,2,4].map(bit=>'<em class="medal '+(mask&bit?'lit':'')+'">'+starIcon+'</em>').join('');
}
function showGoalsKey(){
 const k=$('stageGoals');
 const mask=progress().marks[challenge];
 k.innerHTML='<span>Goals</span>'+stars(mask);
 k.title=modes[challenge].name+' · '+starCount(mask)+' of 3 stars · '+rivals[difficulty][0]+' bots';
 k.setAttribute('aria-label','Stage goals and bot difficulty · '+k.title);
}
function showGoals(){
 const box=$('goalsPanel'),{marks,total}=progress(),mask=marks[challenge];
 box.innerHTML=`<header><div><small>PRACTICE　/　STAGE ${String(games.indexOf(challenge)+1).padStart(2,'0')}</small>
   <h2 id="goalTitle">${modes[challenge].name}</h2></div><button data-action="closeGoals" aria-label="Close goals">✕</button></header>
   <div class="goalsInner">
   <div class="medalSummary"><strong>Stage mastery</strong><small>All games　${total} / ${games.length*3} ★</small></div>
   <ol>${goals(challenge).map(([name,hint],i)=>`<li><em class="medal ${mask&(1<<i)?'lit':''}">${starIcon}</em><div><b>${name}</b><small>${hint}</small></div>${mask&(1<<i)?'<span>Earned</span>':''}</li>`).join('')}</ol>
   <div class="rivalPicker" role="group" aria-label="Practice opponents">${Object.entries(rivals).map(([k,[name]],i)=>`<button data-rival="${k}" aria-pressed="${difficulty===k}"><i aria-hidden="true">${'<u></u>'.repeat(i+1)}</i>${name}</button>`).join('')}</div>
   <p id="rivalInfo" role="status">${rivals[difficulty][1]}</p>
   <button class="startGoals" data-action="playGoals">Practice ${modes[challenge].name}　▶</button>
   <small>Finish a single match at full speed to save stars on this device. No XP or entry fee.</small>
   </div>`;
 box.showModal();
}
function arcade(){
 const {marks}=progress();
 const tag={vault:'Bank five gems as a team',rugfall:'Stay on solid ground',whale:'Take turns as the whale',climb:'Hold the moving gold',wallet:'Pass it before it burns',ball:'Score in either gate',duel:'Settle the FUD',classic:'Last pet standing',rug:'Dodge the dump',bags:'Stack 7 coins',diamond:'Own the floor'};
 const art={climb:'axo',wallet:'penguin',ball:'pup',duel:'axo',classic:'frog',rug:'capy',bags:'bandit',diamond:'runner'};
 return '<section class="arcade" aria-label="Community arcade"><div class="between"><h2>All games</h2><span class="kicker">Instant switch</span></div>'+
  '<div class="games">'+games.map(k=>{
   const m=modes[k];
   const special=!art[k],seats=k==='vault'?'2 vs 2':k==='whale'?'1 vs 3':capacity(k)===2?'1 vs 1':'2–4 pets';
   const image=special?'/pet/venue-'+k+'.webp':m.venue==='reef'?'/pet/tidefall.png':'/pet/venue-'+m.venue+'.webp';
   return '<button data-browse-stage="'+k+'" data-venue="'+m.venue+'" style="--stage-cover:url('+image+')" aria-pressed="'+(k===challenge)+'">'+
    (special?'':'<img loading="lazy" src="/pet/arena-'+art[k]+'-idle.webp" alt="">')+
    '<small>'+seats+'</small>'+(marks[k]?'<em class="clearedStars" aria-label="'+starCount(marks[k])+' goals earned">'+'★'.repeat(starCount(marks[k]))+'</em>':'')+'<b>'+m.name+'</b><span>'+tag[k]+'</span></button>';
  }).join('')+'</div><details class="quickFight"><summary>Arcade moves <span>Jump · Throw · Slam · Counter</span></summary>'+
  '<div><p><b>Precision hit</b> Hold Attack for two hits. Release, then tap on the gold cue for extra launch. After a heavy blow, steer against the launch to slow down.</p><p><b>J twice · Double jump</b> Save the second tap for recovery. In platform games, tap ↓ to drop one level or fall faster after the apex.</p>'+
  '<p><b>R · '+kitFor(p).toss.name+'</b> '+kitFor(p).toss.tip+' A timed parry sends it back.</p>'+
  '<p><b>C · Pump it</b> Launch a rival. Use C in midair for Panic sell, a diving shockwave.</p>'+
  '<p><b>J + Attack</b> Jump close to a rival and hold Attack for '+kitFor(p).air.map(m=>m.name).join(' → ')+'.</p>'+
  '<p><b>Q · Block</b> Hold on the ground. Release to recharge. Block just before contact to parry.</p>'+
  '<p><b>Shift · Dodge</b> Slip in place or move to dash. In platform games, hold up or down for an angled air dodge. Going up costs an air jump.</p>'+
  '<p><b>Space · Counter</b> Press Attack when the gold prompt appears to answer a parry or timed dodge with '+kitFor(p).counter.name+'.</p></div></details>'+stagePicker()+'<div class="playbar"><p id="mission" role="status">'+venueLabel()+' · '+modes[challenge].goal+'</p>'+
   '<button class="spar" data-launch="practice">'+practiceLabel()+'</button><button data-launch="'+(s.owner?'host':'wallet')+'">'+(s.owner?'Host a match':'Sign in to host')+'</button></div></section>';
}
function chooseMode(key){
 if(!Object.hasOwn(modes,key))return;
 if(!settings(key,format)){format='match';notice('This game needs four players. Switched to Match.');}
 challenge=key;$('challenge').value=key;
 if(gamePage&&!duelCode)history.replaceState(null,'','/arena/?mode='+challenge+'#battle');
 updateFormat(key,format,s.owner);
 try{sessionStorage.setItem('axo-pet-game',key);sessionStorage.setItem('axo-pet-format',format);}catch{}
 $('venue').textContent=venueLabel();
 $('goal').textContent=modes[key].goal;
 $('fieldTip').textContent=fieldTip();
 $('mission').textContent=venueLabel()+' · '+modes[key].goal;
 for(const b of document.querySelectorAll('[data-mode],[data-browse-stage]'))b.setAttribute('aria-pressed',String((b.dataset.mode||b.dataset.browseStage)===key));
 showStage(key);showGoalsKey();
}
function lobby(){
 const kit=kitFor(p),f=kit.name,passive=traits[p.birth?.passive],rank=journey().rank;
 const solo=p.birth&&!forms.some((_,i)=>i!==formOf(p.gear)&&canWear(p,i,rank));
 const prev=solo?'':'<button class="fighterArrows" aria-label="Previous fighter" data-cycle="-1">‹</button>',next=solo?'':'<button class="fighterArrows" aria-label="Next fighter" data-cycle="1">›</button>';
 const intro='<div class="selectIntro"><div class="region"><i></i><b id="venue">'+venueLabel()+'</b> <span id="sizeTag"></span></div>'+
  '<h1 id="playName">'+modes[challenge].name+'</h1><h3 id="tagline"></h3><p id="goal" role="status">'+modes[challenge].goal+'</p>'+
  '<div class="infoKeys"><button data-action="lab"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l4 1 11 11-3 3L4 7zM14 19l5-5m-2 3 4 4M3 21l6-6m-4-1 5 5m4-11 4-4 3-1-1 4-3 3"/></svg>Move lab</button><button data-action="tour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16H6zM2 9a13 6 0 1 0 20 0M18 7l4 2-1 5"/></svg>Tour</button><button data-action="allGames"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>Rules &amp; stages</button></div></div>';
 const hero='<div class="fighterStand"><div id="champ" title="Drag to turn · Tap to replay entrance" aria-label="Replay fighter entrance" role="button" tabindex="0">'+portrait(p.species,p.gear,getLook())+'</div>'+
  '<div class="fighterBadge">'+prev+'<button data-action="changePet" title="Open fighter selection"><small>LV '+rank+' &nbsp; / &nbsp; '+pets[p.species].name+'</small><b>'+esc(petName())+'</b></button>'+next+'</div></div>';
 const gene=birthTraits[p.birth?.trait],style=tradeStyles[p.birth?.styleRoll];
 const moves='<div class="armory"><button class="traitChip" data-nav="passport" title="'+(gene?gene.ability+' · '+gene.text:'Hatch a pet to roll three combat traits')+'"><small>✦ '+(gene?rarity(p.birth.trait).name+' · '+gene.ability:s.owner?'Reveal your pet ›':'Try a hatch ›')+'</small><b>'+(passive?.[0]||'Hatch traits')+'</b><span>'+(style?style.name+' · View build ›':'10 pets · 3 random traits')+'</span></button>'+
  '<button class="fighterKey" data-action="changePet"><img alt="" src="'+portraitPath(p.species,p.gear,getLook())+'"><span><small>'+f+' · Fighter</small><b>Loadout ›</b></span></button>'+
  '<button class="rushKey" data-nav="log" data-training="stage"><small>Streams · Drills</small><b>Scout Rush ›</b></button>'+
  '<button class="duelKey" data-action="changePet"><small>Moon Gate</small><b>'+(activeDuel()?'Resume duel':'Daily duel')+' ›</b></button></div>';
 const footer='<div class="hudBase"><div class="mapRail"><div class="gameRow"><button id="stageGoals" data-action="goals" aria-haspopup="dialog"></button><label>All 11 games &nbsp; ⌄ <select id="challenge" aria-label="Community game">'+
  Object.entries(modes).map(([k,m])=>'<option value="'+k+'" '+(k===challenge?'selected':'')+'>'+m.name+'</option>').join('')+'</select></label><div class="stepStage"><button data-step-stage="-1" aria-label="Previous stage">‹</button><output id="stageIndex"></output><button data-step-stage="1" aria-label="Next stage">›</button></div></div>'+districts(challenge)+'</div>'+
  '<div class="playArea">'+eventControls({format,ante,signed:!!s.owner,invite:duelCode})+
  '<div class="goRow">'+btn('practice',practiceLabel(),'playPractice')+btn(s.owner?'host':'wallet',s.owner?'Host match':'Sign in to host','hostBtn')+'</div></div></div>';
 return '<div class="arenaHome">'+intro+hero+moves+footer+'</div>'+
  '<dialog id="goalsPanel" aria-labelledby="goalTitle"></dialog><dialog class="browse" id="browse"><div class="between"><b>Choose a game</b><button data-action="closeBrowse">Back to play ✕</button></div>'+arcade()+'</dialog>';
}
function gameURL(view){
 const mode=gamePage&&['fighter','battle'].includes(view)?'?mode='+challenge:'';
 return location.pathname+mode+'#'+view;
}
function changePanel(locker){
 fightRoom=locker;
 if(!duelCode)history.replaceState(null,'',gameURL(locker?'fighter':'battle'));
 draw();$('content').scrollTop=0;
}
// A match invitation and a cached browser save never authorize a game.
// The server withholds state.pet if the wallet or native passport expires.
async function recheckPlay(){
 if(!playable())return false;
 const before=s;
 try{
  const age=Date.now()-hatchery.current().checkedAt;
  if(age>60000||age<0||!Number.isFinite(age))await hatchery.resume();
  if(s!==before)return playable();
  const next=await api();
  if(s!==before)return playable();
  if(next.pet&&verifiedPassport(next,hatchery.current()))return true;
  apply(next);
 }catch{
  if(s===before)apply({offline:true,now:Date.now(),owner:null,pet:null,candidates:[],calls:[]});
 }
 return false;
}
setInterval(()=>{if(!document.hidden&&!busy&&playable())void recheckPlay();},60000);
async function onReturn(){
 if(!s||busy)return;
 if(!playable())return refresh();
 if(await recheckPlay())void mountCommunity(s.owner,esc);
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)void onReturn();
});
function mount(){
 void mountCommunity(s.owner,esc);
 if(tab==='den'||tab==='gear'||tab==='passport'){
  if(tab==='den'){display($('habitat'),'solo',[look()]);den.mount();}
  else dressLocker({pet:p,owner:s.owner,now:s.now,original:hatchery.current()?.pet,challenge:modes[challenge].name});
 }
 else if(tab==='league')mountLeague(clockOffset);
 else if(tab==='log'){if(rushDuel.active)rushDuel.mount();else rush.watch();}
 else if(tab==='battle'){
  if(!fightRoom){
   updateFormat(challenge,format,s.owner);showStage(challenge);showGoalsKey();display($('champ'),'solo',[look()]);return;
  }
  const b=shownBattle();
  display($('duel'),'duel',[{...look(),species:b.species},{species:b.foe,gear:rivalGear(),level:6}],b);
  if(!$('duel').firstChild)$('duel').innerHTML=portrait(b.species,p.gear,getLook())+portrait(b.foe,rivalGear(),getLook());
 }
}
const active=()=>s.candidates.find(c=>c.key===key);
function searchContract(form){
 const addr=form.querySelector('input').value.trim(),output=$('feedMatches');
 const exact=s.candidates.filter(c=>c.chain==='solana'?c.address===addr:c.address.toLowerCase()===addr.toLowerCase());
 output.replaceChildren();
 if(!exact.length){
  output.textContent='No fresh pool found. Select the chain and review the pasted address directly.';return;
 }
 if(exact.length===1){pickPool(exact[0]);return;}
 output.textContent='Which pool?';
 for(const c of exact){
  const button=document.createElement('button');
  button.type='button';button.dataset.pool=c.key;
  button.textContent=chains[c.chain]+' · '+c.symbol+' · '+short(c.pool)+' · '+money(c.liquidity)+' liquidity';
  output.append(button);
 }
}
function pickPool(c){
 scout.reset();
 chain=c.chain;key=c.key;call='';share=false;draw();
 $('pool')?.focus();notice(chains[c.chain]+' · '+c.symbol+' · '+short(c.address));
}
function pantry(){
 const review=scout.panel();if(review)return review;
 const filtered=s.candidates.filter(c=>c.chain===chain);
 const history=today(),fed=c=>history.some(h=>c.chain===h.chain&&c.address===h.address);
 if(!filtered.find(c=>c.key===key)){key=(filtered.find(c=>!fed(c))||filtered[0])?.key||'';call='';share=false;}
 const c=active(),done=c&&fed(c);
 const header='<div class="between"><h2>Scout a project</h2><button class="minor" data-action="refresh">Refresh ↻</button></div>'+
  '<div class="chains">'+Object.entries(chains).map(([v,n])=>pick('chain',n,v,chain)).join('')+'</div>'+
  '<form class="feedSearch" id="feedSearch"><input required type="search" maxlength="500" spellcheck="false" autocomplete="off" aria-label="Token contract or mint" placeholder="Paste contract or mint" value="'+esc(scout.draft)+'"><button type="submit">Find</button></form><div id="feedMatches" role="status"></div>';
 const start='<article class="card pantry" data-typed="'+!!scout.draft.trim()+'">'+header+
  '<button class="rushEntry" data-nav="log"><b>Scout Rush</b><span>3 quick market drills →</span></button>';
 const empty='<div class="quiet">'+crystal(0)+'<h3>'+(s.offline?'Offline training':'Waiting for a fresh pool')+'</h3><p>No eligible '+chains[chain]+' pools in the last ten minutes. Try another chain or practice in the arena.</p><button data-nav="battle">Try a battle →</button></div>';
 if(!c)return start+scout.controls()+'<div class="scoutMarket">'+empty+'</div></article>';
 if(!c[metric])metric='price';
 return start+'<div class="scoutMarket"><label for="pool">Or choose a pool · '+filtered.length+' available</label><select id="pool">'+filtered.map(v=>'<option value="'+esc(v.key)+'" '+(v===c?'selected':'')+'>'+esc(v.symbol)+' · '+short(v.address)+' · '+short(v.pool)+(fed(v)?' · Fed':'')+'</option>').join('')+
 '</select><div class="links">'+link(deep(c),'Open project')+link(c.explorer,'Contract')+(c.hatchery?link(c.hatchery,'AXO.pet form'):'')+'</div></div>'+scout.controls()+
 '<section class="scoutMarket scoutPractice"><h3>1h forecast · 20 play XP</h3>'+
 '<div class="readings">'+Object.entries(metrics).map(([m,title],i)=>'<button aria-pressed="'+(metric===m)+'" data-metric="'+m+'" '+(c[m]?'':'disabled')+'>'+crystal(i)+'<span>'+title+'</span><b>'+money(c[m])+'</b></button>').join('')+'</div>'+
 '<div class="source">'+esc(c.provider)+' · '+stamp(c.seenAt)+' local · Pool '+short(c.pool)+'</div>'+
 '<div class="call"><h3>'+metrics[metric]+' in one hour?</h3><div class="row">'+pick('call','↗ Higher','higher',call)+pick('call','↘ Lower','lower',call)+'</div></div>'+
 '<label class="opt"><input type="checkbox" id="share" '+(share?'checked':'')+'> Include my call in the public Streams tally without my wallet address.</label>'+
 '<button class="go" data-action="feed" '+(!call||done||history.length>=3?'data-locked="yes" disabled':scout.draft.trim()?'disabled':'')+'>'+(history.length>=3?'Daily feeds complete':done?'Already fed this token':'Save prediction')+' <span>'+history.length+'/3 today</span></button><p class="small">One feed per token daily · Resets 00:00 UTC</p></section></article>';
}
function fighter(kind,name,hp,tag){
 const you=tag==='hero',c=you?'#bafa53':'#ff9670';
 return '<div class="fighter '+tag+'" style="--glow:'+c+'"><div class="insignia"><img alt="" src="'+portraitPath(kind,you?p.gear:rivalGear(),getLook())+'"></div>'+
 '<div class="rail"><div><h3>'+esc(name)+'</h3><span>'+(you?'You':'Rival')+'</span><b>'+hp+' HP</b></div>'+
 '<div class="life" role="meter" aria-label="'+esc(name)+' health" aria-valuenow="'+hp+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+hp+'%"></i></div></div></div>';
}
const report=m=>'Turn '+m.turn+' · '+esc(m.strike?formMove(dailyKit(p.battle),m.strike)?.name||m.move:m.stage?dailyKit(p.battle).combo[m.stage-1]?.name||m.move:m.move==='pet'?dailyKit(p.battle).super.name:m.move==='burst'?dailyKit(p.battle).ultimate.name:m.move)+' dealt '+m.dealt+' · '+esc(m.enemy)+' · '+(m.delta>0?'+':'')+m.delta+' HP';
const airEmblem='<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="#f9edff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path fill="#996cff" d="M7 38Q21 23 19 13L38 7 32 26Q25 23 7 38Z"/><path d="M13 32 29 16M5 31 12 23M18 38 25 31M26 40 31 34"/><path d="M7 9 10 5 11 9 15 11 11 12 9 16 8 12 4 11Z" fill="#fff" stroke="none"/></svg>';
function arena(){
 const b=shownBattle(),op=intent(b),ready=!activeDuel();
 const heavy=passiveMatchup(b.passive,b.foePassive),power=matchup(b.trait,b.foeTrait)*2;
 const signed=n=>n>0?'+'+n:String(n);
 const edges=b.trait==null?'':' · Heavy '+signed(heavy)+' · Skill '+signed(power);
 const intro=ready?b.result?b.result==='won'?'Victory in '+(b.turn-1)+' turns':b.hp?'Time up · 12 turns':'Knocked out':'Daily duel':'Turn '+b.turn+' / 12';
 const info=ready?b.result?b.name+' · '+p.wins+' wins in '+p.played+' duels':'Defeat '+(forms[b.foeForm]||b.name)+' in 12 turns. You strike first.':
  '<strong>'+op.name+'</strong> incoming · '+op.damage+' damage'+(op.shield?' · Blocks '+op.shield:'');
 const deck=moves(b).map(([move,name,txt,on],i)=>{
  const delta=txt.match(/ · [+-]\d+ (?:hit|block)/g)?.join('')||'';
  const desc=move==='pet'?txt:(move==='skill'?pets[b.species].skill:txt.split(' · ')[0])+delta;
  const cost=(move==='guard'||move==='vault')&&b.guarded||move==='pet'&&b.spent?'On cooldown':['+1 energy','+2 energy','−2 energy','−4 energy',dailySpecial(b).cost?'−1 energy':'Free','−1 energy'][i];
  return '<button data-move="'+move+'" '+(on?'':'disabled')+' aria-keyshortcuts="'+(i+1)+'"><i class="ability">'+(move==='pet'?'<img src="'+portraitPath(b.species,{form:b.form},'hd')+'" alt="">':move==='vault'?airEmblem:'')+'</i>'+
   '<span><strong>'+name+'</strong><span>'+desc+'</span><small>'+cost+'</small></span><kbd>'+(i+1)+'</kbd></button>';
 }).join('');
 const hp=ready?'':'<div class="charge"><span>Energy <b>'+b.power+'/4</b></span><div>'+[1,2,3,4].map(i=>'<i class="'+(b.power>=i?'lit':'')+'"></i>').join('')+'</div></div>';
 return '<article class="card arena"><div class="duelCaption"><strong>Moon Gate</strong> <span>Daily duel'+edges+(b.gear?.float?' · '+dailyAttackKind(b,op):'')+'</span></div><div class="pit">'+
  '<div class="stage duel" id="duel" aria-hidden="true"></div>'+
  '<div class="fighters">'+fighter(b.species,petName(),b.hp,'hero')+fighter(b.foe,forms[b.foeForm]||b.name,b.enemy,'rival')+'</div>'+
  '<div class="recap" aria-hidden="true"></div>'+
  '<div class="fieldHUD '+(ready?'ready':'')+'"><div class="battleInfo" aria-live="polite"><h2>'+intro+'</h2><p>'+info+'</p></div>'+
  (ready?'<button class="start" data-action="begin">'+(b.result?'Battle again':'Start battle')+' <span>→</span></button>':hp)+'</div></div>'+
  (ready?cast():'<div class="moves">'+deck+'</div>')+
  '<details><summary>Duel rules'+(b.log.length?' &amp; turn history':'')+' <span>'+p.wins+' wins · '+p.played+' played</span></summary>'+
  (b.trait!=null?'<p>Rival rolls · '+(traits[b.foePassive]?.[0]||'—')+' and '+birthTraits[b.foeTrait].name+'. Your heavy attacks '+signed(heavy)+', skills and ultimates '+signed(power)+'.</p>':'')+
  (tradeStyles[b.styleRoll]?'<p>'+tradeStyles[b.styleRoll].name+' · '+tradeStyles[b.styleRoll].text+' The rival reaches 50% damage at 50 HP. Lineage moves count as tosses.</p>':'')+
  '<p>Both pets start at 100 HP. Press 1 three times for 17, 19 and 23 base damage. Fully block with 2, then press 1 to counter for 24. Use 6 to dodge and launch, then 1 twice for an aerial combo. Guard and dodge share a one-turn cooldown. Your pet special needs a turn to recharge. The rival changes daily at 00:00 UTC.</p>'+
  b.log.map(m=>'<p>'+report(m)+'</p>').join('')+'</details></article>';
}
function preview(which){
 if(activeDuel())return;
 const b=begin(p,s.now);b.power=4;
 const move=which==='demoPet'?'pet':which==='demoChain'?'pulse':'burst';
 function demo(){
  const label=move==='pet'?dailyKit(b).super.name:move==='pulse'?dailyPulse(b).name:dailyKit(b).ultimate.name;
  step(b,move);
  display($('duel'),'duel',[{...look(),species:b.species},{species:b.foe,gear:rivalGear(),level:6}],b);
  bounce();
  feedback(move,{label},b,move==='pulse'&&b.turn<=3?demo:null);
 }
 demo();
}
function feedback(move,previous,demo,again){
 const battle=demo||p.battle;
 const {ms,impact,counter}=duelClock(timing(move),battle.log[0],battle);
 const log=battle.log[0],root=$('content'),arena=root.querySelector('.arena');
 if(!arena||!log)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=reduce?360:ms;
 turnSound(battle,{ms:duration,impact,counter});
 const card=arena.querySelector('.recap');
 card.style.setProperty('--first',Math.round(duration*impact)+'ms');
 card.style.setProperty('--reply',Math.round(duration*counter)+'ms');
 card.innerHTML='<span class="hit hero">'+(log.delta===0?(move==='vault'?'Dodge':move==='guard'?'Blocked':'Even'):(log.delta>0?'+':'')+log.delta)+'</span>'+
  '<span class="hit rival">'+(log.dealt?'−'+log.dealt:'Blocked')+'</span>';
 if(move==='guard')card.querySelector('.rival').remove();
 if(!reduce&&(!battle.enemy||!battle.hp)){
  card.insertAdjacentHTML('beforeend','<b class="finalWord'+(!battle.hp?' reply':'')+'">K.O.</b>');
 }

 if(!battle.enemy&&!log.delta)card.querySelector('.hero').remove();
 const buttons=[...arena.querySelectorAll('button:enabled')];
 buttons.forEach(el=>{el.disabled=true;el.classList.add('resolving');});
 arena.classList.add('inMotion');
 if(!reduce){
  const cue=arena.querySelector('.battleInfo'),next=cue.innerHTML;
  if(move==='burst'){
   const kit=dailyKit(battle);
   cue.innerHTML='<div class="ultSlate" style="--fighter:'+kit.color+'"><i>'+kit.name+' / '+kit.ultimate.tag+'</i><strong>'+kit.ultimate.name+'</strong></div>';
  }else cue.innerHTML='<h2>'+esc(previous.label)+'</h2><p>'+(demo?'Preview · '+styles[battle.species].name:battle.enemy?'Counter · '+esc(log.enemy):'Final hit')+'</p>';
  const pause=(tag,from,to,ms)=>{
   const bar=arena.querySelector('.'+tag+' .life i'),label=arena.querySelector('.'+tag+' b');
   if(from===to)return;
   bar.style.width=from+'%';label.textContent=from+' HP';
   setTimeout(()=>{bar.style.width=to+'%';label.textContent=to+' HP';},ms);
  };
  if(!demo){
   pause('hero',previous.hp,battle.hp,ms*counter);
   pause('rival',previous.enemy,battle.enemy,ms*impact);
  }
  setTimeout(()=>{cue.innerHTML=next;},ms-55);
 }
 setTimeout(()=>{
  arena.classList.remove('inMotion');card.replaceChildren();
  buttons.forEach(el=>{el.disabled=false;el.classList.remove('resolving');});
  if(demo&&arena.isConnected){
   if(again)again();else mount();
  }
 },duration);
}
function calls(){
 return '<article class="card"><div class="between"><h3>Community calls</h3><span class="tag">24h</span></div><p>Opt-in wallet calls, grouped by pool, metric and UTC hour. These don’t change trading scores.</p>'+
 (s.calls.slice(0,8).map(c=>'<div class="entry"><div>'+link(deep(c),esc(c.symbol))+' · '+chains[c.chain]+'<p>'+metrics[c.metric]+' · '+new Date(c.hour).toISOString().slice(11,16)+' UTC</p></div><div><b>↑ '+c.higher+' &nbsp; ↓ '+c.lower+'</b><p>'+c.matched+' matched · '+c.missed+' missed · '+c.flat+' flat · '+c.missing+' missing</p></div></div>').join('')||'<p class="empty">No public calls in the last day.</p>')+'</article>';
}
function journal(){
 const count=result=>p.history.filter(h=>h.result===result).length;
 return '<article class="card">'+scout.journal(p.scouts)+'<div class="between"><h2>My readings</h2><button class="minor" data-action="refresh">Refresh ↻</button></div><p>'+(s.owner?'Same pool, first reading 60–70 minutes later. Missing data stays ungraded.':'Private practice log. Sign in for automatic one-hour reviews.')+'</p>'+
 '<div class="tally"><b>'+count('matched')+' matched</b><b>'+count('missed')+' missed</b><b>'+count('flat')+' flat</b><b>'+count('missing')+' missing</b></div>'+
 (p.history.map((h,i)=>'<div class="entry"><div>'+link(deep(h),esc(h.symbol))+' · '+chains[h.chain]+' · '+esc(h.call)+'<p>'+metrics[h.metric]+' '+money(h.value)+' · '+new Date(h.at).toLocaleString()+'</p></div><div><b>'+(h.result?esc(h.result)+(h.mark?' · '+money(h.mark):''):s.owner?'Review from '+stamp(h.at+3600000):'Practice')+'</b>'+(h.share?'<button class="minor" data-hide="'+i+'">Unshare</button>':'')+'</div></div>').join('')||'<div class="quiet"><h3>Feed your pet to start a log.</h3><button data-action="pickScout">Choose a pool →</button></div>')+'</article>';
}
function draw(){
 if(tab!=='gear')tryLevel=0;
 $('content').setAttribute('aria-busy','false');
 const gate=!playable();
 document.querySelector('.gameMark').disabled=gate;
 document.querySelector('.consoleBar nav').inert=gate;
 if(gate){
  if(playing())stopArena(false);
  if(stopLab)leaveLab();
  if(tab==='live')tab='battle';
  if(document.body.dataset.screen!=='entry'){
   if(!canHatch(hatchery.current()))cancelReveal();
   den.reset();rushDuel.ownerChanged(null);silence();
   for(const id of ['scoutRewards','scoutRanks','rename','goalsPanel','browse'])$(id)?.close();
  }
  document.body.classList.remove('inArena');
  document.body.dataset.screen='entry';
  $('audioDock').innerHTML='';access.account();
  $('content').innerHTML=entryScreen(s,hatchery.current(),esc,duelCode||rushInvite);
  return;
 }
 document.body.classList.toggle('inArena',tab==='live'||tab==='battle');
 $('expand').href=tab==='log'?rushDuel.duelURL():tab==='live'||tab==='battle'?'/arena/?mode='+challenge:'/pet/#'+tab;
 access.account();
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.nav===(tab==='live'?'battle':tab))));
 const stage=tab==='battle'&&fightRoom&&$('duel');
 document.body.dataset.screen=tab==='battle'&&fightRoom?'locker':tab;
 $('audioDock').innerHTML=tab==='live'?'':soundButton();
 const previous=tab==='den'&&$('nest')?$('habitat'):null;
 const scroll=$('denPanel')?.querySelector('.denScroll')?.scrollTop;
 $('content').innerHTML=tab==='league'?leagueScreen({s,p,esc,chains,deep,name:petName()}):tab==='den'?den.screen():tab==='live'?'<div id="reef"></div>':tab==='battle'?fightRoom?'<div class="lockerTop"><button data-action="toPlay">‹ &nbsp;Back to play</button><button data-action="expand" class="expandFight" aria-label="Exit fullscreen">⛶</button><b>Fighter select &nbsp; / &nbsp; Daily duel</b></div>'+arena():lobby():tab==='log'?(rushDuel.active?rushDuel.screen():rush.screen()+'<div class="layout" id="rushLog">'+journal()+calls()+'</div>'):locker();
 if(previous&&previous.querySelector('canvas')&&previous.inert===$('habitat').inert)$('habitat').replaceWith(previous);
 if(scroll&&$('denPanel'))$('denPanel').querySelector('.denScroll').scrollTop=scroll;
 if(stage&&$('duel')&&!stage.dataset.fallback&&!stage.dataset.loading)$('duel').replaceWith(stage);
 mount();syncScreen();flushReveal();
}
async function update(d,paint=true){
 if(!playable()&&!(d.action==='bind'&&verifiedPassport(s,hatchery.current())))throw Error('Verify your Social Passport before playing.');
 const next=await api(d);
 if(next.owner!==s.owner)throw Error('Your wallet changed. Check your connection first.');
 apply(next,paint||!next.pet);
}
const content=$('content');
content.addEventListener('keydown',event=>{
 if(!playable()){
  if(event.key==='Enter'&&event.target.id==='hatchName')$('birthButton')?.click();
  return;
 }
 if(tab==='den')den.key(event);
 if(tab==='battle'&&event.target.matches('.districts button')&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
  event.preventDefault();
  const offset=event.key==='ArrowRight'?1:-1;
  const i=event.key==='Home'?0:event.key==='End'?games.length-1:(games.indexOf(event.target.dataset.mode)+offset+games.length)%games.length;
  const stage=document.querySelector('[data-mode="'+games[i]+'"]');
  stage?.focus({preventScroll:true});stage?.click();return;
 }
 if(['habitat','champ'].includes(event.target.id)&&['Enter',' '].includes(event.key)){
  event.preventDefault();
  if(!event.repeat)tab==='den'?den.greet():bounce();
 }
});
let deferredInstall;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;});
async function installGame(){
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){$('installHint').textContent='Already installed.';return;}
 if(deferredInstall){await deferredInstall.prompt();deferredInstall=null;return;}
 if(embedded){$('installHint').textContent='Open the full game first, then choose Install.';return;}
 $('installHint').textContent=/iPhone|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'In Safari, tap Share, then Add to Home Screen and Open as Web App.':'Choose Install app or Add to Home screen from the browser menu, if available.';
}
function syncScreen(){
 const on=!!document.fullscreenElement||document.body.classList.contains('cinema');
 document.body.classList.toggle('maximized',on);
 document.querySelectorAll('[data-action=expand]').forEach(b=>{b.setAttribute('aria-pressed',String(on));b.title=on?'Leave fullscreen':'Fullscreen';});
}
document.addEventListener('fullscreenchange',syncScreen);
async function toggleScreen(){
 if(document.fullscreenElement){await document.exitFullscreen();return;}
 if(!document.body.classList.contains('cinema')&&document.fullscreenEnabled){
  try{await document.documentElement.requestFullscreen({navigationUI:'hide'});return;}catch{}
 }
 document.body.classList.toggle('cinema');syncScreen();
 if(document.body.classList.contains('cinema'))notice('Focus mode · Use the fullscreen button again to exit.');
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||!playable())return;
 if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
  if(document.body.classList.contains('cinema')){toggleScreen();return;}
  if(tab==='battle'&&fightRoom){changePanel(false);return;}
 }
 if(tab==='battle'&&!fightRoom&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea,select,[contenteditable=true]')){
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();
   const step=e.key==='ArrowRight'?1:-1;
   chooseMode(games[(games.indexOf(challenge)+step+games.length)%games.length]);
   return;
  }
  if(e.key==='Enter'&&e.target===document.body&&!e.repeat){e.preventDefault();document.querySelector('.playPractice')?.click();return;}
 }
 if(tab!=='battle'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!['1','2','3','4','5','6'].includes(e.key)||e.target.matches('input,textarea,select'))return;
 const button=content.querySelectorAll('[data-move]')[Number(e.key)-1];
 if(button&&!button.disabled){e.preventDefault();button.click();}
});
async function click(d){
 if(!playable()){
  if(d.previewFighter!==undefined)return showFighter(Number(d.previewFighter));
  if(d.entry==='wallet')return access.login();
  if(d.entry==='connect'||d.entry==='refresh'){
   notice('Checking your passport…');
   if(d.entry==='connect')await hatchery.connect();
   else if(!s.owner)return refresh();
   else await hatchery.resume(true);
   if(verifiedPassport(s,hatchery.current()))apply(await api(),false);
   await syncCharacter();draw();return;
  }
  if(!(d.hatch==='new'&&canHatch(hatchery.current()))&&d.link!=='accounts'&&
     !['expand','system','dismiss','install','wallet'].includes(d.action))return;
 }
 if((d.run||['practice','lab','tour','host','invite','begin','trial'].includes(d.action))&&!await recheckPlay())return;
 if(tab==='league'&&d.fox!==undefined){
  if(!s.owner)return access.open();
  const start=d.fox==='start';
  await update(start?{action:'huntStart'}:{action:'huntPick',id:d.id,step:Number(d.step),pick:Number(d.fox)});
  const last=s.league?.mine?.hunt?.moves?.at(-1);
  denSound(start?'open':last&&last.pick===last.best?s.league.mine.hunt.done?'train':'correct':'miss',formOf(p.gear));
  $('foxGame')?.querySelector('h2')?.focus({preventScroll:true});
  $('foxGame')?.scrollIntoView({block:'nearest'});
  return;
 }
 if(tab==='log'&&d.duel==='ranks')return openRanks({esc});
 if(tab==='log'&&d.duel==='rewards')return openRewards({read:()=>s,now:()=>Date.now()+clockOffset,esc,hatchery,refresh,login:()=>access.open(),game:d.game});
 if(tab==='log'&&d.duel)return rushDuel.handle(d.duel);
 if(tab==='log'&&d.duelPick!==undefined)return rushDuel.pick(Number(d.duelPick));
 if(d.rush&&tab==='log')return rush.handle(d.rush);
 if(d.action==='pickScout'){
  tab='den';if(!duelCode)history.replaceState(null,'',location.pathname+'#den');
  den.enter('scout');return;
 }
 if(d.scout)return scout.handle(d.scout);
 if(d.hideScout)return update({action:'hideScout',id:d.hideScout});
 if(d.stage){
  stageType=d.stage==='plain'?'plain':'arcade';
  try{sessionStorage.setItem('axo-pet-stage',stageType);}catch{}
  for(const b of document.querySelectorAll('[data-stage]'))b.setAttribute('aria-pressed',String(b.dataset.stage===stageType));
  document.querySelector('.fieldGuide').hidden=stageType==='plain';
  $('fieldTip').textContent=fieldTip();return;
 }
 if(d.action==='changePet'){
  if(embedded&&typeof parent.axoOpenArena==='function')return parent.axoOpenArena('#fighter');
  tab='battle';return changePanel(true);
 }
 if(d.action==='toPlay')return changePanel(false);
 if(d.cycle){
  if(activeDuel()){notice('Finish your daily duel to switch pets.');return;}
  const available=forms.map((_,i)=>i).filter(i=>canWear(p,i,formRank()));
  if(available.length<=1)return click({nav:'passport'});
  return click({form:available[(available.indexOf(formOf(p.gear))+Number(d.cycle)+available.length)%available.length]});
 }
 if(d.action==='goals'){showGoals();return;}
 if(d.action==='closeGoals'){$('goalsPanel').close();return;}
 if(d.rival&&Object.hasOwn(rivals,d.rival)){
  difficulty=d.rival;setRival(difficulty);showGoalsKey();
  for(const b of $('goalsPanel').querySelectorAll('[data-rival]'))b.setAttribute('aria-pressed',String(b.dataset.rival===difficulty));
  $('rivalInfo').textContent=rivals[difficulty][1];return;
 }
 if(d.action==='playGoals'){
  $('goalsPanel').close();format='match';ante=0;
  return click({action:'practice'});
 }
 if(d.action==='nextStage'&&tab==='live'){
  challenge=games[(games.indexOf(challenge)+1)%games.length];format='match';ante=0;
  try{sessionStorage.setItem('axo-pet-game',challenge);}catch{}
  if(!duelCode)history.replaceState(null,'',gameURL('battle'));
  return click({action:'practice'});
 }
 if(d.action==='allGames'){
  $('browse').showModal();
  const active=$('browse').querySelector('[data-browse-stage][aria-pressed=true]');
  active?.focus({preventScroll:true});active?.scrollIntoView({block:'nearest'});
  return;
 }
 if(d.action==='closeBrowse'){$('browse').close();return;}
 if(d.action==='system'){$('systemMenu').showModal();return;}
 if(d.action==='dismiss'){$('systemMenu').close();return;}
 if(d.action==='install')return installGame();
 if(d.format){
  if(!settings(challenge,d.format)){
   chooseMode('rugfall');notice('Switched to Rugfall for head-to-head play. You can choose any two-player game.');
  }
  format=d.format;chooseMode(challenge);return;
 }
 if(d.stepStage||d.mode||d.browseStage){
  const next=games[(games.indexOf(challenge)+Number(d.stepStage||0)+games.length)%games.length];
  chooseMode(d.mode||d.browseStage||next);$('browse')?.close();denSound('open',formOf(p.gear));return;
 }
 if(d.launch)return click({action:d.launch});
 if(d.render){selectLook(d.render);draw();return;}
 if(d.action==='demo'||d.action==='demoPet'||d.action==='demoChain'){preview(d.action);return;}
 if(d.form!==undefined){
  if(tab==='den')den.reset();
  await update({action:'gear',slot:'form',choice:+d.form});
  if(tab==='den')bounce();
  denSound('hello',formOf(p.gear));return;
 }
 if(d.action==='expand')return toggleScreen();
 if(d.nav){
  if(tab==='log'&&!rushDuel.guard(d.nav))return;
  if(d.nav!==tab)cancelReveal();
  if(d.nav==='battle'&&embedded){
   if(typeof parent.axoOpenArena==='function')parent.axoOpenArena();
   else window.top.location.href='/arena/';
   return;
  }
  if(d.nav==='league'||d.nav==='passport')$('denPanel')?.close?.();
  if(d.nav==='log'){
   rushMode=d.training?challenge:'';
   rush.reset(rushMode);
   $('denPanel')?.close();
  }
  den.reset();silence();
  if(tab==='live'){
   leaveLab();stopArena();duelCode='';sessionStorage.removeItem('axo-reef-room');
   if(location.hash.startsWith('#invite='))history.replaceState(null,'',location.pathname);
  }
  fightRoom=false;
  tab=d.nav;
  if(!duelCode)history.replaceState(null,'',tab==='log'?rushURL():gameURL(tab));
  if(tab==='passport'){await hatchery.resume();await readSave();}
  // Only expose the new controls when the state they act on is ready.
  if(tab==='league'||tab==='log'||tab==='den'||(tab==='battle'&&s.owner))await refresh();
  else draw();
  if(['league','log','gear','passport'].includes(tab))window.scrollTo(0,0);
  return;
 }
 if(d.action==='name'){
  if(hatchery.active(p)){notice('The original name is managed by AXO.pet.');return;}
  const dlg=$('rename'),field=$('nickname');field.value=petName();
  dlg.showModal();field.select();return;
 }
 if(d.action==='sync'){tab='den';history.replaceState(null,'',location.pathname+'#den');den.enter('hatchery');return;}
 if(d.hatch==='new'||d.hatch==='reveal'){
  if(!s.owner||p.birth||activeDuel())throw Error('Connect your wallet and finish any daily duel first.');
  let observed=false;
  if(d.hatch==='new'){
   const name=$('hatchName').value.trim();
   if(!/^[\p{L}\d][\p{L}\p{M}\d '’-]{1,19}$/u.test(name)){$('hatchName').focus();notice('Use 2–20 letters, digits, spaces, apostrophes or hyphens.');return;}
   const button=$('birthButton');button.textContent='Hatching…';button.disabled=true;
   await hatchery.hatch(name);
  }else observed=await hatchery.resume(true);
  await update({action:'bind'});
  if(d.hatch==='reveal'&&!observed)showBoundPet();
  if(!reveal.active)denSound('hello',formOf(p.gear));
  return;
 }
 if(d.hatch==='connect'){
  if(!s.owner)return access.open();
  try{await hatchery.connect();await syncCharacter();}finally{draw();}
  return;
 }
 if(d.hatch==='refresh'){
  try{await hatchery.resume(true);await syncCharacter();}finally{draw();}
  return;
 }
 if(d.hatch==='arcade'){
  await update({action:'select',species:p.species},false);den.reset();draw();return;
 }
 if(d.ritual||d.hatch==='join'){
  const pet=hatchery.current()?.pet,species=hatchery.lineage(pet);
  if(species<0)throw Error('Refresh your AXO.pet passport to use this lineage.');
  const binding=!p.birth&&lockedCharacterForm(pet)!==null;
  if(binding)await update({action:'bind'},false);
  else if(!hatchery.active(p))await update({action:'select',companion:true,species},false);
  if(tab==='passport'){tab='den';history.replaceState(null,'',gameURL(tab));}
  den.reset();draw();
  if(binding&&d.hatch==='join')showBoundPet();
  if(d.ritual)den.enter(d.ritual);
  return;
 }
 if(d.saveRitual&&hatchery.active(p)){
  notice('Checking the AXO.pet record…');
  await hatchery.save(d.saveRitual);return;
 }
 if(d.action==='lab'){
  const {moveLab}=await import('./lab.js');
  clearTimeout(timer);$('notice').textContent='';
  if(!playable())return;
  tab='live';stopArena();draw();stopLab=moveLab(look());return;
 }
 if(d.action==='tour'){
  clearTimeout(timer);$('notice').textContent='';tab='live';draw();tourArena(look(),challenge,stageType!=='plain');return;
 }
 if(d.run&&tab==='passport'&&journey().unlocked.includes(d.run)){
  clearTimeout(timer);$('notice').textContent='';tab='live';draw();
  enter(look(),'',true,challenge,true,'match',0,difficulty,null,d.run);
  return;
 }
 if(d.action==='trial'&&tab==='live'&&$('inspectDrops')&&Object.hasOwn(powers,d.supply)){
  clearTimeout(timer);$('notice').textContent='';
  enter(look(),'',true,challenge,true,'match',0,difficulty,d.supply);return;
 }
 if(['practice','host','invite'].includes(d.action)){
  if(d.action==='host'&&$('ante')&&readAnte()==null){$('customAnte').focus();notice('Enter a whole AXO amount for the preview.');return;}
  clearTimeout(timer);$('notice').textContent='';tab='live';draw();
  enter(look(),d.action==='invite'?duelCode:'',d.action==='practice',challenge,stageType!=='plain',format,d.action==='invite'?0:ante,difficulty);
  $('reef').scrollIntoView({block:'start'});return;
 }
 if(d.floatLevel!==undefined&&tab==='gear'){
  tryLevel=Math.max(0,Math.min(20,Number(d.floatLevel)||0));draw();
  $('content').querySelector('[data-float-level="'+tryLevel+'"]')?.focus({preventScroll:true});
  return;
 }
 if(d.slot){
  if(d.slot==='head'||d.slot==='float')tryLevel=0;
  const choice=p.gear?.[d.slot]===+d.choice?0:+d.choice;
  await update({action:'gear',slot:d.slot,choice});denSound(choice?'correct':'open',formOf(p.gear));return;
 }
 if(d.pool){const c=s.candidates.find(x=>x.key===d.pool);if(c)pickPool(c);return;}
 if(d.chain){chain=d.chain;key='';call='';share=false;draw();return;}
 if(d.metric){metric=d.metric;call='';share=false;draw();return;}
 if(d.call){call=d.call;draw();return;}
 if(d.species!==undefined){await update({action:'select',species:+d.species});if(tab==='den')bounce();return;}
 if(d.action==='wallet'||d.link==='accounts'){$('browse')?.close();return access.open();}
 if(d.action==='refresh')return refresh();
 if(d.quest){
  if(!s.owner)return;
  await update({action:'quest',kind:d.quest});bounce();notice('Quest complete · +5 play XP');return;
 }
 if(d.action==='feed'){
  if(scout.draft.trim())return;
  const c=active();
  await update({action:'feed',key:c.key,seenAt:c.seenAt,metric,call,share},false);
  key='';share=false;call='';den.scouted(c.symbol);return;
 }
 if(d.action==='begin')return update({action:'begin'});
 if(d.move){
  const previous={hp:p.battle.hp,enemy:p.battle.enemy,label:moves(p.battle).find(([key])=>key===d.move)[1]};
  await update({action:'move',move:d.move,number:p.battle.number,turn:p.battle.turn});
  bounce();feedback(d.move,previous);return;
 }
 if(d.hide!==undefined){const h=p.history[+d.hide];await update({action:'unshare',at:h.at,key:ref(h)});}
}
document.addEventListener('input',e=>{
 if(!playable()||e.target.form?.id!=='feedSearch')return;
 scout.input(e.target.value);
 $('feedMatches').replaceChildren();
 const feed=$('content').querySelector('[data-action=feed]');
 if(feed)feed.disabled=!!e.target.value.trim()||feed.dataset.locked==='yes';
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='feedSearch')return;
 e.preventDefault();if(!busy&&playable())searchContract(e.target);
});
$('naming').onsubmit=async e=>{
 e.preventDefault();if(busy||!playable())return;
 busy=true;
 try{await update({action:'name',name:$('nickname').value});$('rename').close();}
 catch(e){$('name-error').textContent=e.message;}finally{busy=false;}
};
$('cancel').onclick=()=>$('rename').close();
document.addEventListener('input',e=>{
 if(!playable())return;
 if(e.target.id==='ante'||e.target.id==='customAnte'){
  ante=readAnte()??0;updateFormat(challenge,format,s.owner);
 }
});
document.addEventListener('change',e=>{
 if(!playable())return;
 if(e.target.id==='rushChain'){
  rush.change(e.target.value);
  $('expand').href=rushURL();
  if(!duelCode)history.replaceState(null,'',rushURL());
 }
 if(e.target.id==='challenge')chooseMode(e.target.value);
 if(e.target.id==='level'){tryLevel=Number(e.target.value);draw();}
 if(e.target.id==='pool'){scout.reset();key=e.target.value;call='';share=false;draw();}
 if(e.target.id==='share')share=e.target.checked;
});
document.addEventListener('click',async e=>{
 if(e.target.closest?.('#axo-reveal'))return;
 const b=e.target.closest('button');if(!b||busy||!s)return;busy=true;
 try{
  if(playable()&&b.dataset.den&&tab==='den'){
   const pending=den.handle(b);
   if(pending)await pending;
  }else await click(b.dataset);
 }
 catch(err){if(s.owner)await refresh();notice(err.message);}
 finally{busy=false;}
});
if(embedded){
 // Viewport-sized screens must not report the iframe height plus a margin.
 // Doing so would enlarge the parent, and in turn the game, on every frame.
 const sizeFrame=()=>{
  if(document.fullscreenElement)return;
  const fixed=['den','battle','live','log','league'].includes(document.body.dataset.screen);
  const height=fixed?Math.min(parent.innerHeight,Math.max(420,Math.min(990,Math.round(parent.innerHeight*.92)))):Math.ceil($('gameShell').getBoundingClientRect().height)+8;
  parent.postMessage({kind:'axo-pet-height',height},location.origin);
 };
 new ResizeObserver(sizeFrame).observe($('gameShell'));
 new MutationObserver(sizeFrame).observe(document.body,{attributes:true,attributeFilter:['data-screen']});
 document.addEventListener('fullscreenchange',sizeFrame);
 parent.addEventListener('resize',sizeFrame);
 window.addEventListener('pagehide',()=>parent.removeEventListener('resize',sizeFrame));
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data==='axo-pet-wallet'&&!busy){if(playing()||stopLab)void recheckPlay();else void refresh();}});
}
window.addEventListener('pageshow',e=>{if(e.persisted&&!busy){if(playing())void recheckPlay();else{if(tab==='live')tab='battle';refresh();}}});
await refresh();await access.init();
if(loginBridge)void access.open();
// A Radar handoff is only a selection. The player still reviews and submits.
if(location.hash==='#scout'&&tab==='den'&&!duelCode&&playable()){
 const query=new URLSearchParams(location.search);
 const selected=s.candidates.find(p=>p.chain===query.get('chain')&&p.address===query.get('address')&&p.pool===query.get('pool'));
 history.replaceState(null,'',location.pathname+'#den');
 if(selected){chain=selected.chain;key=selected.key;den.enter('scout');}
 else notice('That exact pool is no longer available. Refresh Alpha Radar.');
}
