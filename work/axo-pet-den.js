import {bond,friends,drill,moves,snacks,tricks,companionVoice} from './axo-pet-friends.mjs';
import {ageNames,forms,pets,styles,formOf,portraitPath,exercise,day,arenaProgress,canWear} from './battle.js';
import {stageMarkup} from './stages.js';
import {kitFor} from './axo-pet-combat.mjs';
import {bounce} from './scene.js';
import {denSound} from './sound.js';

const $=id=>document.getElementById(id);
const art=i=>`<i class="denArt" aria-hidden="true" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%"></i>`;
// The two newest pets use a separate 2 × 2 sheet. Slot 8 on the first sheet is the Feed icon.
const bonus=(form,row)=>`background-image:url(/pet/den-bonus.webp);background-size:200% 200%;background-position:${(form-8)*100}% ${row*100}%`;
const treat=i=>i<8?art(i):`<i class="denArt" aria-hidden="true" style="${bonus(i,1)}"></i>`;
const dream=i=>i<8?`background-position:${i%4*100/3}% ${i>=4?100:0}%`:bonus(i,0);
const tray=[4,2,7,8,0,6,3,1,9,5],shortNames=['Jelly','Cherries','Sushi','Biscuit','Mochi','Ice pop','Citrus','Cookies','Shake','Banana'];
const games=[['snack','Feed',8],['care','Care',9],['train','Train',10],['rest','Rest',11],['scout','Scout',12],['quests','Quests',13]];
const prompts={snack:'Tap a snack or drag it to me',care:'Rub or tap the bubbles',rest:'Catch the lanterns',sleep:'Sweet dreams',train:'Copy my combo'};
const tools=['Pulse','Guard','Burst'],marks=['✦','⬡','ϟ'];
const low=matchMedia('(prefers-reduced-motion: reduce)');
const spots={care:[[34,34],[67,40],[43,61],[65,72]],rest:[[26,56],[53,20],[76,54]]};
const choose=(arr,i)=>arr[(i%arr.length+arr.length)%arr.length];
const label=(i,found)=>snacks[i]+(found?' · Favorite':'');
const giveButton=(key,title,i,b,detail)=>`<button data-den="${key}" class="denChoice" ${b.done.includes(key)?'data-done':''}>
 ${art(i)}<strong>${title}</strong><small>${detail}</small></button>`;

export function createDen({hatchery,scout,read,esc,draw,update,pantry,quests,renderSetting,styleButtons,locked}){
 let mode='',pane='',pending='',line='',combo=[],popped=0,petKey='',taps=0,started='',reward='',lastFocus='';
 const state=()=>{
  const {p,s,name,now}=read(),form=formOf(p.gear),today=day(now);
  const original=hatchery.active(p),f=original?companionVoice(p.species,original.vitals,form):friends[form];
  return {p,s,name,now,today,form,f,b:bond(p,form,today),progress:arenaProgress(p,original)};
 };
 function reset(){
  scout.reset();
  line=mode=pane=pending=started=reward=lastFocus='';combo=[];popped=taps=0;
 }
 function welcome({f,b}){
  if(f.need)return f.hello;
  if(b.done.length===4)return f.close;
  return b.hearts>=4?f.close:f.hello;
 }
 function say(words){
  line=words;
  if($('words'))$('words').textContent=words;
 }
 function act(cue,volume=true){
  const host=$('habitat');
  if(!host||!$('nest'))return;
  host.petAction={cue,at:performance.now()};
  bounce();
  if(volume)denSound(cue,state().form);
 }
 function sparks(icon=14,x=53,y=33){
  if(low.matches||!$('nest'))return;
  for(let i=0;i<5;i++){
   const el=document.createElement('span');
   el.innerHTML=i%2?'✦':icon<snacks.length?treat(icon):art(icon);el.className='denSpark';
   el.style.cssText=`left:${x}%;top:${y}%;--dx:${(i-2)*24}px;--dy:${-38-(i%3)*26}px;animation-delay:${i*45}ms`;
   $('nest').append(el);el.onanimationend=()=>el.remove();
  }
 }
 function greet(){
  if(locked()||pane||!$('nest'))return;
  if(mode==='sleep'){$('wakePet')?.click();return;}
  if(mode)return;
  const {f,b}=state();
  say(choose([f.touch,b.favorite?f.yum:f.hint,f.hello,f.close],taps++));act('hello');sparks();
 }
 function trick(){
  const {form,f,b}=state();
  if(b.hearts<4){enter('bonds');return;}
  say(f.stunt);act('trick');
  const box=$('nest');
  for(const old of box.querySelectorAll('.trickProp'))old.remove();
  if(low.matches||!box.animate)return;
  // Ballistic tosses for the jumpers, a banking slide and a calm circular orbit.
  const paths=[
   [[-28,8,47,2],[28,-8,50,2],[-16,22,37,2]],
   [[-38,41,9,1],[37,-37,12,1]],[[24,-24,36,1]],[[14,-9,46,2]],
   [[-8,11,52,1]],[[33,-33,6,1],[0,30,11,1]],[[0,0,0,1]],[[-25,27,24,1],[27,-12,32,1]],
   [[-21,-21,38,0],[21,21,38,0]],[[-30,27,32,1],[30,-27,44,-1],[0,0,51,2]]
  ][form];
  paths.forEach(([left,right,height,turns],j)=>{
   const prop=document.createElement('span');prop.className='trickProp';prop.innerHTML=treat(form);box.append(prop);
   const frames=Array.from({length:37},(_,n)=>{
    const u=n/36,v=2*Math.PI*u,orbit=form===6;
    const x=orbit?29*Math.sin(v):left+(right-left)*u;
    const y=orbit?39-22*Math.cos(v):form===8?58-height*Math.sin(v)**2:(form===5?74:58)-4*height*u*(1-u);
    return {left:50+x+'%',top:y+'%',opacity:Math.min(1,u*7,(1-u)*7),transform:`translate(-50%,-50%) rotate(${turns*u*360}deg)`};
   });
   prop.animate(frames,{duration:form===6?1580:1040,delay:form===8?0:j*165,fill:'both'}).onfinish=()=>prop.remove();
  });
 }
 function panel(c){
  if(!pane)return '';
  const {p,form,crew}=c;
  const look=`<div class="denStyles"><div class="between"><b>Artwork</b>${renderSetting()}</div>
    <h3>${styles[p.species].name} · ${styles[p.species].ultimate}</h3>${styleButtons()}
    <p>${p.birth?'Your '+forms[p.birth.form]+' hatch keeps its lineage. Swap weapons and floaties in the wardrobe.':'Try all ten fighters in free practice. Switch lineage for a different elemental move.'}</p>
    <button class="go" data-nav="gear">Open wardrobe →</button></div>`;
  const record=`<section class="denRecord"><div><b>${esc(c.name)} · ${tricks[form]}</b><span>${c.b.hearts>=4?'Unlocked ✓':c.b.hearts+'/4 ♥'}</span></div>
    <p>${c.b.hearts>=4?'Tap the trick on the pedestal to perform it.':'Earn four hearts to unlock this trick.'} Each activity below gives one heart per pet daily.</p>
    <div class="denRecordActions">${games.slice(0,4).map(([k,title,i])=>`<button data-den="${k}">${art(i)}<strong>${title}</strong><small>${c.b.done.includes(k)?'Done ✓':'+1 ♥'}</small></button>`).join('')}</div>
    <p>Care, training and rest each give 5 shared XP once per UTC day. Try treats to discover favorites.</p></section>`;
  const journal=record+`<div class="friendLog">${crew.map(i=>{
   const a=bond(p,i,c.today),solo=crew.length===1;
   const action=solo?'data-den="snack"':`data-form="${i}" aria-pressed="${form===i}"`;
   const detail=solo?(a.favorite?'Favorite · '+snacks[i]:'Find my favorite snack ›'):friends[i].trait;
   return `<button ${action}><img alt="" src="${portraitPath(p.species,{form:i})}"><span><strong>${esc(solo?forms[i]:p.nicknames?.[i]||forms[i])}</strong> · ${detail}<small>${a.title} · ${a.hearts} ♥ · ${a.done.length}/4 today</small></span>${a.favorite?treat(i):'<em>?</em>'}</button>`;
  }).join('')}</div>`;
  const title={hatchery:'AXO.pet · Hatchery',scout:'Scout · Contract lab',quests:'Quest map',styles:'Style & lineage',bonds:'Friendship book'}[pane];
  return `<dialog aria-label="${title}" id="denPanel"><div class="denTop"><strong>${title}</strong><button data-den="back" aria-label="Close">✕</button></div>
    <div class="denScroll">${pane==='hatchery'?hatchery.panel():pane==='styles'?look:pane==='scout'?pantry():pane==='quests'?quests():journal}</div><div id="denError" role="status"></div></dialog>`;
 }
 function roster(c){
  const {p,form,crew}=c;
  const faces=crew.length===1?
   `<button class="denHatch" data-nav="gear">${stageMarkup({form,rank:c.progress.rank},false)}<span>${forms[form]}<small>Wardrobe ›</small></span></button>`:
   `<div class="denFaces${p.birth?' denLegacy':''}">${crew.map(i=>
    `<button title="${forms[i]} · ${friends[i].trait}" aria-label="Choose ${forms[i]}" data-form="${i}" aria-pressed="${i===form}"><img alt="" draggable="false" src="${portraitPath(p.species,{form:i})}"></button>`
   ).join('')}</div>`;
  return `<aside class="denRoster"><div><strong>${p.birth?'My hatch':'Practice'}</strong><button data-den="bonds" title="Friendship book">Bonds ›</button></div>${faces}
    <div class="denOptions"><button class="denLooks" data-den="styles">✧ Styles</button><button class="denLooks" data-den="hatchery">${hatchery.current()?.pet?'♥ ':''}AXO.pet</button></div>
    <a class="denHome" href="/hatchery/" target="_top">Open Hatchery　›</a></aside>`;
 }
 function identity({name,p,form,f,b,progress:journey}){
  const native=hatchery.active(p);
  const {rank,score:xp,next,progress}=journey;
  return `<div class="denId"><div class="denBreed">${native?'AXO.pet':p.nickname?forms[form]:'My pet'} &nbsp; / &nbsp; ${pets[p.species].name}</div>
    <div class="denName"><h1 style="--size:${Math.min(1,5.25/Array.from(name).length)}">${esc(name)}</h1>${native?'<button data-den="hatchery" title="Verified Hatchery pet">✓</button>':'<button data-action="name" aria-label="Rename pet">✎</button>'}</div>
    <strong>${f.trait}</strong>
    <div class="denProgress"><div><b>${ageNames[journey.age]} Lv ${rank}</b><span>${xp}${next?' / '+next:''} XP</span></div><div class="denTrack"><i style="width:${progress}%"></i></div></div>
    ${native?`<button class="denVitals" data-den="hatchery">${hatchery.vitalBars(native)}<span>${native.streak==null?'My AXO':native.streak+' day streak'} ›</span></button>`:''}
    <button class="denBond" data-den="bonds">${art(14)}<b>${b.hearts}</b><span>${b.title}</span> ›</button></div>`;
 }
 function targets(){
  return (spots[mode]||[]).map(([x,y],i)=>`<button class="denOrb ${mode==='care'?'soap':'lamp'}" data-den="pop" style="left:${x}%;top:${y}%;--n:${i}" aria-label="${mode==='care'?'Bubble':'Lantern'} ${i+1}">${mode==='rest'?art(15):'✦'}</button>`).join('');
 }
 function train(c){
  const seq=drill(c.form);
  return `<div class="coach"><div class="comboSteps" aria-label="${c.f.combo}">${seq.map((m,i)=>`<b class="${i<combo.length?'got':i===combo.length?'next':''}">${i<combo.length?'✓':tools[moves.indexOf(m)]}</b>`).join('')}</div>
   <div class="strikes">${moves.map((m,i)=>`<button data-den="move" data-strike="${m}" ${m===seq[combo.length]?'class="up"':''}><span>${marks[i]}</span> ${tools[i]}<kbd>${i+1}</kbd></button>`).join('')}</div></div>`;
 }
 function dock(c){
  const {p,form,today,b}=c;
  if(!mode){
   const feeds=p.history.filter(h=>day(h.at)===today).length;
   return `<div class="denGames">${games.map(([k,title,i])=>giveButton(k,title,i,b,
    k==='scout'?(feeds?feeds+'/3 calls':'Contracts'):k==='quests'?'Community':k==='snack'?(b.favorite?'♥ Found':snacks.length+' treats'):p.routine?.[k]?.day===today?'Practice':hatchery.active(p)?'+5 play XP':'+5 XP')).join('')}
    <button data-nav="battle" class="denPlay">▶ &nbsp;Arena</button></div>`;
  }
  let play='';
  if(mode==='snack'){
   play=`<button data-den="scout" class="denCrystal" title="Feed a token contract">${art(12)}Contract</button><div class="denTray">${tray.map(i=>{
    const found=i===form&&b.favorite;
    return `<button data-den="toss" data-snack="${i}" ${found?'data-loved':''} aria-label="${label(i,found)}" title="${label(i,found)}">${treat(i)}<small>${shortNames[i]}</small></button>`;
   }).join('')}</div>`;
  }else if(mode==='train')play=train(c);
  else if(mode==='sleep')play=`<button data-den="back" id="wakePet">☀ &nbsp; Wake up</button>`;
  else play=`<div class="denDots">${spots[mode].map(()=>'<i></i>').join('')}</div>`;
  return `<div class="denTask">${mode==='sleep'?'':'<button data-den="back" class="denBack">‹ Back</button>'}<div class="denPrompt" role="status">${instruction(c)}</div>${play}</div>`;
 }
 function instruction(c){
  if(mode==='train')return combo.length===drill(c.form).length?exercise(c.now).q:c.f.combo+' · '+prompts.train;
  return prompts[mode];
 }
 function screen(){
  const c=state(),id=[c.s.owner,c.form].join('|');
  if(id!==petKey){reset();petKey=id;}
  const {form,p,f,b}=c;
  // The Den and friendship book share one set of playable forms, including older saves.
  c.crew=forms.map((_,i)=>i).filter(i=>canWear(p,i,c.progress.rank));
  const cue=line||welcome(c),tab=mode||'home';
  return `<section class="cove" style="--friend:${kitFor(p).color}" data-game="${tab}">
   <div class="denSky"></div><div class="denWorld">
    ${identity(c)}${roster(c)}
    <div id="nest" class="nest">
     <div id="habitat" ${mode?'inert':'tabindex="0" role="button" aria-label="Greet your pet. Drag to turn."'}>${stageMarkup({form,rank:c.progress.rank})}</div>
     ${targets()}${mode==='sleep'?`<button class="denDream" data-den="back" aria-label="Wake your pet"><i style="${dream(form)}"></i><b>z Z</b></button>`:''}
     <div class="denPrize" role="status">${esc(reward)}</div>
    </div>
    ${hatchery.saveKey(p,pending)||(!mode?`<button data-den="trick" class="denTrick" title="${b.hearts<4?'Earn four hearts with this pet to learn '+tricks[form]:f.stunt}">${b.hearts<4?`<span>♥ ${b.hearts}/4</span> Unlock trick`:`<span>✦</span> ${tricks[form]}`}</button>`:'')}
    <div class="petWords" role="status"><span id="words">${esc(cue)}</span></div>
   </div>
   <div class="denDock">${dock(c)}</div>${panel(c)}
  </section>`;
 }

 function enter(key,draft=''){
  scout.reset(draft);
  mode='';
  const c=state();
  // Scout Rush may open the lab directly, before the first Den visit.
  petKey=[c.s.owner,c.form].join('|');
  pending='';combo=[];popped=0;started=c.today;reward='';line='';pane='';
  if(['scout','quests','styles','bonds','hatchery'].includes(key))pane=key;
  else{
   mode=key;
   line={care:'A little scrub? Pop all four!',train:c.f.combo+'! Follow my lead.',snack:c.b.favorite?c.f.yum:c.f.hint,rest:c.f.sleep}[key];
  }
  lastFocus=key;
  denSound('open',c.form);
  draw();
  document.querySelector('.denTray button,.denOrb,.strikes .up')?.focus({preventScroll:true});
 }
 function back(){
  const wake=mode==='sleep',prev=lastFocus;
  reset();draw();
  document.querySelector(`[data-den="${prev}"]`)?.focus({preventScroll:true});
  if(wake)greet();
 }
 function complete(message,cue,prize,icon){
  mode=cue==='rest'?'sleep':'';pane='';popped=0;combo=[];
  line=message;reward=prize;draw();
  document.querySelector(mode?'#wakePet':`[data-den="${lastFocus}"]`)?.focus({preventScroll:true});
  act(cue);sparks(icon);
  // Keep the result through this draw only.
  reward='';
 }
 async function finish(data){
  const {p,f,form,b,today}=state(),kind=mode;
  const favorite=kind==='snack'&&data.snack===form;
  const gained=!b.done.includes(kind),xp=kind!=='snack'&&p.routine?.[kind]?.day!==today;
  const found=favorite&&!b.favorite;
  if(started!==today){back();throw Error('A new day has started. Try again.');}
  if(gained||xp||found){
   try{await update({action:'bond',kind,form,day:today,...data},false);}
   catch(e){reset();draw();throw e;}
  }
  const msg={snack:favorite?f.yum:f.taste,train:f.win,rest:f.sleep,care:f.clean}[kind];
  const prize=[gained&&b.hearts===3?'Trick unlocked!':found?'Favorite found!':'',gained?'+1 ♥':'',xp?(hatchery.active(p)?'+5 play XP':'+5 XP'):''].filter(Boolean).join('  ·  ');
  pending=kind;
  complete(msg,favorite?'yum':kind,prize||'✦ '+(favorite?'Favorite!':'Good job!'),favorite?form:14);
 }
 function move(m){
  const c=state(),seq=drill(c.form),i=combo.length;
  if(i===seq.length){
   const test=exercise(c.now);
   if(m===test.answer)return finish({combo,answer:m});
   say({guard:'Think defense. Put your shield up!',pulse:'Start with the move that builds energy.',burst:'Use all that power in one big hit!'}[test.answer]);
   denSound('miss',c.form);return;
  }
  if(m!==seq[i]){say('Try '+tools[moves.indexOf(seq[i])]+' next. You’ve got this!');denSound('miss',c.form);return;}
  combo.push(m);act(m);
  const dock=document.querySelector('.denTask');
  dock.querySelector('.coach').outerHTML=train(c);
  dock.querySelector('.denPrompt').textContent=instruction(c);
  dock.querySelector(`[data-strike="${m}"]`).focus({preventScroll:true});
  say(combo.length===seq.length?'Final move! What would you do?':choose(['Nice!','Keep going!','One more!'],i));
 }
 function pop(button){
  if(!button?.isConnected||button.disabled||!spots[mode])return;
  button.disabled=true;
  const x=parseFloat(button.style.left),y=parseFloat(button.style.top);
  button.classList.add('gone');
  document.querySelectorAll('.denDots i')[popped++].classList.add('lit');
  document.querySelector('.cove').style.setProperty('--caught',popped);
  act(mode==='care'?'splash':'light');sparks(mode==='care'?14:15,x,y);
  if(popped===spots[mode].length)return finish({});
  document.querySelector('.denOrb:enabled')?.focus({preventScroll:true});
 }
 function toss(i,el){
  if(!el||low.matches||!el.animate)return finish({snack:i});
  const a=el.parentNode.getBoundingClientRect(),r=$('nest').getBoundingClientRect();
  const x=r.left+r.width*.53-a.left-a.width*.5,y=r.top+r.height*.43-a.top-a.height*.5;
  const scene=$('nest');
  const released=el.style.transform;
  const flight=el.animate([{transform:released||'translate(0,0)'},...(released?[]:[{transform:`translate(${x*.55}px,${y*.76-28}px) scale(1.35) rotate(25deg)`}]),{transform:`translate(${x}px,${y}px) scale(.46) rotate(-18deg)`}],{duration:released?165:380,easing:'ease-in-out'});
  return flight.finished.catch(()=>{}).then(()=>{if(scene.isConnected)return finish({snack:i});});
 }
 function handle(button){
  const key=button.dataset.den;
  if(key==='back')return back();
  if(key==='trick')return trick();
  if(key==='move'&&mode==='train')return move(button.dataset.strike);
  if(key==='pop')return pop(button);
  if(key==='toss'&&mode==='snack')return toss(+button.dataset.snack,button.querySelector('i'));
  if(games.some(([k])=>k===key)||['styles','bonds','hatchery'].includes(key))enter(key);
 }
 function dragFood(btn){
  let drag,cancelClick=false;
  btn.onpointerdown=e=>{
   if(locked()||e.button!==0||!e.isPrimary)return;
   btn.setPointerCapture(e.pointerId);cancelClick=false;
   drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  btn.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!cancelClick&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
   cancelClick=true;
   const r=$('nest').getBoundingClientRect();
   const over=Math.hypot((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)<.44;
   document.querySelector('.cove').classList.toggle('overPet',over);
   btn.querySelector('i').style.transform=`translate(${e.clientX-drag.x}px,${e.clientY-drag.y}px) scale(1.22)`;
   btn.classList.add('dragging');
  };
  const end=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   drag=null;
   const over=btn.closest('.cove').classList.contains('overPet');
   btn.closest('.cove').classList.remove('overPet');
   btn.classList.remove('dragging');
   if(cancelClick&&over&&e.type==='pointerup'){
    // A keyboard-style activation runs through the same save lock as a tap.
    btn.click();
   }
   btn.querySelector('i').style.transform='';
  };
  btn.onpointercancel=btn.onpointerup=btn.onlostpointercapture=end;
  btn.onclick=e=>{if(cancelClick&&e.detail!==0){e.stopPropagation();e.preventDefault();}};
 }
 function mount(){
  const box=$('denPanel'),nest=$('nest');
  if(box){
   box.showModal();
   if(pane==='hatchery')void hatchery.publicBoard();
   box.oncancel=e=>{e.preventDefault();if(!locked())back();};
   box.onclick=e=>{if(e.target===box&&!locked())back();};
  }
  for(const b of document.querySelectorAll('.denTray button'))dragFood(b);
  let pointer;
  const rub=e=>{
   if(!pointer||e.pointerId!==pointer.id||!spots[mode])return;
   const next={x:e.clientX,y:e.clientY,id:e.pointerId};
   const dx=next.x-pointer.x,dy=next.y-pointer.y;
   for(const hit of nest.querySelectorAll('.denOrb:enabled')){
    const r=hit.getBoundingClientRect(),x=r.left+r.width/2-pointer.x,y=r.top+r.height/2-pointer.y;
    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
    if(Math.hypot(x-dx*t,y-dy*t)<=r.width*.56)hit.click();
   }
   pointer=next;
  };
  // Targets can disappear on contact. Suppress the compatibility click that would
  // otherwise be delivered to whatever is now underneath a lifted finger.
  if(spots[mode])nest.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  nest.onpointerdown=e=>{
   if(locked()||!e.isPrimary||e.button!==0)return;
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
   if(spots[mode]){nest.setPointerCapture(e.pointerId);rub(e);}
  };
  nest.onpointermove=rub;
  nest.onpointerup=e=>{
   if(!pointer||pointer.id!==e.pointerId)return;
   if(!mode&&Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)<7)greet();
   else rub(e);
   pointer=null;
  };
  nest.onpointercancel=()=>{pointer=null;};
 }
 function key(e){
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!mode||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!locked())back();}
  if(mode==='train'&&['1','2','3'].includes(e.key)){e.preventDefault();document.querySelectorAll('.strikes button')[+e.key-1]?.click();}
 }
 return {screen,mount,handle,key,greet,reset,enter,scouted(symbol){complete('Got it! '+symbol+' is in our scout log.','yum','+20 XP',12);}};
}
