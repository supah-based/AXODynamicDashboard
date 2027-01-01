// Presentation only. This module has no API, signing or reward operations.
import {ageNames,forms,level,petAge} from '/pet/battle.js';
import {lockedCharacterForm,hatchRollFor,rarity,tradeStyles,validRoll} from '/pet/axo-pet-genetics.mjs';
import {birthTraits,traits} from '/pet/axo-pet-traits.mjs';
import {stageMarkup} from '/pet/stages.js';
import {createRevealSound} from './sound.js';
import {playScene} from './reveal-scene.js';
import {eggMarkup} from './egg.js';

const ranks=[1,4,7,10];
const wallet=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?v.toLowerCase():null;
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function record(s){
 const pet=s?.pet,owner=wallet(s?.wallet),c=pet?.character;
 if(!owner||s?.connected!==true)return null;
 if(s.hatched===false&&!pet)return {owner,empty:true};
 if(s.hatched!==true||!pet?.genesisId||!Number.isSafeInteger(pet.xp)||pet.xp<0||
    pet.level!==level(pet.xp)||pet.level<1)return null;
 return {owner,id:pet.genesisId,age:petAge(pet.level),rank:pet.level,form:lockedCharacterForm(pet),
  choosing:c?.canChoose===true&&c.locked===false&&c.source==='legacy'&&c.identityVerified===true,
  verified:c?.identityVerified===true&&c.canChoose===false&&['minted','unminted'].includes(pet.nft?.status),
  source:c?.source};
}
function transition(prev,next,event){
 if(!prev||!next?.verified||next.form==null||prev.owner!==next.owner)return null;
 if(prev.empty)return event==='hatch'&&next.source==='hatch'?'hatch':null;
 if(prev.id!==next.id)return null;
 if(event==='choice'&&prev.choosing&&next.source==='legacy')return 'choice';
 return prev.form===next.form&&next.age>prev.age?'evolution':null;
}
function details(roll){
 const ability=birthTraits[roll.trait],passive=traits[roll.passive],style=tradeStyles[roll.styleRoll];
 return [
  ['Birth trait',ability.name,ability.ability+' · '+ability.text,roll.trait],
  ['Passive',passive[0],passive[1]+' '+passive[2]+'s cooldown.',roll.passive],
  ['Style',style.name,style.text,roll.styleRoll]
 ].map(([label,name,description,index])=>({label,name,description,tier:rarity(index).name,color:rarity(index).color}));
}
const paths={
 sound:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
 muted:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
 close:'M6 6l12 12M18 6 6 18',skip:'M5 6l9 6-9 6zM18 6v12',
 next:'M4 12h16m-7-7 7 7-7 7',again:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
 0:'M14 2 4 14h7l-1 8 10-13h-7Z',
 1:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM9 12l2 2 4-5',
 2:'M3 15l6-6 4 4 8-8M15 5h6v6M4 20h16'
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';

function revealBody(view){
 const {kind,rank,age,form,name,from,slots,demo,replay}=view;
 const evolution=kind==='evolution';
 const before=evolution?stageMarkup({form,rank:ranks[from]},false):eggMarkup();
 const sub=demo?'Preview · Sample traits':replay?'Passport replay':kind==='choice'?'Fighter chosen':evolution?'Evolution':'New hatch';
 const step=evolution?ageNames[from]+' → '+ageNames[age]:ageNames[age];
 return `<div class="rv-world" aria-hidden="true"><canvas></canvas></div>
 <div class="rv-head"><span><b>AXO<i>_</i></b> ${sub}</span>
 <div><button data-reveal="sound"></button>
 <button data-reveal="skip">Skip ${icon('skip')}</button>
 <button data-reveal="close" aria-label="Close reveal">${icon('close')}</button></div></div>
 <div class="rv-body">
  <div class="rv-stage">
   <div class="rv-ring" aria-hidden="true"><i></i><i></i></div>
   <div class="rv-before" aria-hidden="true">${before}</div>
   <div class="rv-hero">${stageMarkup({form,rank},false)}</div>
   <div class="rv-flare" aria-hidden="true"></div>
  </div>
  <div class="rv-stamp">
   <div class="rv-caption">${demo?'':escape(forms[form])+'　·　'}${step}　·　Lv ${rank}</div>
   <h2 id="rv-title">${escape(name)}</h2>
  </div>
  <div class="rv-rolls" role="group" aria-label="Three permanent traits">
   ${slots.map(({label,name,tier,color},i)=>`<button data-slot="${i}" style="--metal:${color}" data-tier="${tier}" aria-pressed="false" aria-describedby="rv-info">
    <i>${icon(i)}</i><span>${label}</span><b>${escape(name)}</b><em>${tier}</em></button>`).join('')}
  </div>
  <div id="rv-info" aria-live="polite"></div>
  <div class="rv-actions"><button data-reveal="again" aria-label="Replay animation" title="Replay animation">${icon('again')}</button>
   <button data-reveal="done">${demo?'End preview':'Continue'} ${icon('next')}</button></div>
 </div>
 <div class="rv-anticipate" role="status">${kind==='choice'?'Fighter awakening':evolution?ageNames[from]+' → '+ageNames[age]:'Hatching'}<span></span></div>`;
}
function styles(){
 if(document.querySelector('link[href="/hatchery/reveal.css"]'))return;
 const link=document.createElement('link');
 link.rel='stylesheet';link.href='/hatchery/reveal.css';document.head.append(link);
}
export function createReveal(){
 const sound=createRevealSound();
 let previous=null,current=null;
 function cancel(){previous=null;current?.close();}
 const unlock=()=>sound.unlock();
 styles();
 function play(view,options){
  if(current||options.silent||document.hidden||document.querySelector('dialog[open]'))return false;
  const dialog=document.createElement('dialog');
  dialog.id='axo-reveal';
  dialog.setAttribute('aria-labelledby','rv-title');
  dialog.dataset.kind=view.kind;
  dialog.dataset.preview=String(!!view.demo);
  dialog.innerHTML=revealBody(view);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const query=selector=>dialog.querySelector(selector);
  const control=name=>query('[data-reveal="'+name+'"]');
  const muted=control('sound'),skip=control('skip'),done=control('done'),info=query('#rv-info');
  const colors=['#ff86b9','#c9fe69','#69f4ff','#ffd974'];
  dialog.style.setProperty('--beam',colors[view.age]);
  const events=new AbortController(),bind=(target,type,fn)=>target.addEventListener(type,fn,{signal:events.signal});
  let scene=null,closed=false;
  function close(){
   if(closed)return;
   closed=true;events.abort();scene?.stop();sound.stop();
   current=null;if(dialog.open)dialog.close();dialog.remove();
  }
  function updateSound(){
   const label=sound.muted?'Enable sound':'Mute sound';
   muted.innerHTML=icon(sound.muted?'muted':'sound');
   muted.title=label;muted.setAttribute('aria-label',label);
  }
  function select(index){
   const slot=view.slots[index];
   dialog.querySelectorAll('[data-slot]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
   info.textContent=slot?slot.description:'Select a trait to see how it works in battle.';
  }
  function start(){
   scene?.stop();sound.stop();
   const still=options.paused||reduce.matches;
   dialog.classList.toggle('rv-still',!!still);
   select(-1);
   skip.hidden=!!still;control('again').hidden=!!still;
   query('.rv-body').inert=true;
   scene=playScene(dialog,view,sound,still,()=>{
    query('.rv-body').inert=false;skip.hidden=true;
    if(document.activeElement!==muted)done.focus({preventScroll:true});
   });
   if(!still)skip.focus({preventScroll:true});
  }
  current={close};
  bind(dialog,'cancel',ev=>{ev.preventDefault();close();});
  bind(dialog,'close',close);
  bind(window,'pagehide',close);
  bind(document,'visibilitychange',()=>{if(document.hidden)scene?.skip();});
  bind(reduce,'change',()=>{if(reduce.matches){control('again').hidden=true;scene?.skip();}});
  bind(dialog,'click',ev=>{
   const button=ev.target.closest('button');
   if(!button)return;
   const action=button.dataset.reveal;
   if(action==='sound'){sound.setMuted(!sound.muted);updateSound();return;}
   if(action==='skip'){scene?.skip();return;}
   if(action==='close'||action==='done'){close();return;}
   if(action==='again'){unlock();start();return;}
   if(button.hasAttribute('data-slot'))select(Number(button.dataset.slot));
  });
  for(const type of ['keydown','keyup','pointerdown','pointerup','click'])bind(dialog,type,ev=>ev.stopPropagation());
  try{
   updateSound();document.body.append(dialog);dialog.showModal();start();
   return true;
  }catch(error){close();console.warn('Reveal unavailable',error.name);return false;}
 }
 function show(s,next,kind,options){
  const pet=s.pet,roll=hatchRollFor(pet),birth=options.birth;
  if(birth?.genesisId===pet.genesisId){
   for(const k of ['trait','passive','styleRoll'])if(validRoll(birth[k]))roll[k]=birth[k];
  }
  return play({...next,kind,from:options.from??Math.max(0,next.age-1),name:pet.name||forms[next.form],
   replay:options.replay,slots:details(roll)},options);
 }
 return {
  unlock,cancel,get active(){return !!current;},
  observe(s,options={}){
   const prev=previous,next=record(s);
   if(!next||prev&&(prev.owner!==next.owner||prev.id&&prev.id!==next.id))cancel();
   previous=next;
   const kind=transition(prev,next,options.event);
   return kind?show(s,next,kind,{...options,from:prev.age}):false;
  },
  replay(s,options={}){
   const next=record(s);
   if(!next?.verified||next.form==null)return false;
   return show(s,next,next.age?'evolution':next.source==='legacy'?'choice':'hatch',{...options,replay:true});
  },
  preview(form,rank,options={}){
   if(!validRoll(form)||!ranks.includes(rank))return false;
   const age=petAge(rank);
   return play({form,rank,age,from:age-1,kind:age?'evolution':'hatch',name:forms[form],
    slots:details({trait:(form+8)%10,passive:(form+5)%10,styleRoll:(form+2)%10}),demo:true},options);
  }
 };
}
