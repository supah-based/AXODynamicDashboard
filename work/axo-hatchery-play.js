// A round only requests a single action. XP, care and feed eligibility
// always come from the refreshed AXO.pet record.
import {stageInfo,stageMarkup} from '/pet/stages.js';
import {drill,friends,moves,snacks} from '/pet/axo-pet-friends.mjs';

const glyphs={
 pulse:'M2 12h5l3-7 4 14 3-7h5',
 guard:'M12 2 4 6v5q1 7 8 11 7-4 8-11V6Z',
 burst:'M13 2 4 14h6l-1 8 11-13h-7z',
 check:'M4 12l5 5L20 6',
 close:'M6 6l12 12M6 18 18 6',
 up:'M6 9l6-6 6 6M6 18l6-6 6 6'
};
const glyph=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
const tile=(base,n,cols,rows,extra='')=>`<i class="hp-art ${extra}" aria-hidden="true" style="background-image:url('/pet/den-${base}.webp');background-size:${cols*100}% ${rows*100}%;background-position:${n%cols*100/(cols-1)}% ${Math.floor(n/cols)*100/(rows-1)}%"></i>`;
const gift=n=>tile('treasures',n,4,4);
const snack=form=>form<8?gift(form):tile('bonus',form-6,2,2);
const sleep=form=>form<8?tile('dreams',form,4,2,'hp-nap'):tile('bonus',form-8,2,2,'hp-nap');
const games={
 cuddle:{title:'Cuddle time',steps:3,hint:'Rub your pet or tap three times to fill the hearts.',icon:14},
 play:{title:'Snack catch',steps:4,icon:8},
 train:{hint:'Copy the combo in order. Tap a move or press 1, 2 or 3.',icon:10},
 rest:{title:'Lights out',steps:3,hint:'Tap the three lanterns to settle in for a nap.',icon:11},
 feed:{title:'Gem toss',steps:1,hint:'Flick the gem up to your pet or tap to toss it.',icon:12}
};

export function playActivity({action,form,rank,name,symbol,signal,practice=false,paused=false}={}){
 if(!Object.hasOwn(games,action)||signal?.aborted||document.getElementById('hatch-play')||practice&&action==='feed')return Promise.resolve(false);
 const pet=stageInfo({form,rank}),voice=friends[pet.form],game=games[action];
 const combo=drill(pet.form),total=action==='train'?combo.length:game.steps;
 const title=action==='train'?voice.combo:game.title;
 const token=String(symbol||'contract').trim().slice(0,24)||'contract';
 const hint=action==='play'?`Help your pet catch ${snacks[pet.form].toLowerCase()}. Tap each floating treat.`:game.hint;
 const dialog=document.createElement('dialog');
 dialog.id='hatch-play';dialog.dataset.round=action;
 dialog.setAttribute('aria-labelledby','hp-title');dialog.setAttribute('aria-describedby','hp-info');
 const low=matchMedia('(prefers-reduced-motion: reduce)');
 const still=()=>paused||low.matches||document.body.classList.contains('still');
 dialog.classList.toggle('hp-still',paused);
 dialog.innerHTML=`
  <div class="hp-top">
   ${gift(game.icon)}
   <div><small>${practice?'Practice · No XP':action==='feed'?'Contract feeding':'Pet care'}</small><h2 id="hp-title"></h2></div>
   <button type="button" aria-label="Cancel" data-hp-close>${glyph('close')}</button>
  </div>
  <div class="hp-scene">
   <div class="hp-dusk"></div>
   <div class="hp-plinth"></div>
   <div class="hp-pet">${stageMarkup(pet,!paused)}</div>
   <div class="hp-touch"></div>
   <div class="hp-score" aria-hidden="true"></div>
   <div class="hp-name"><b></b> <span>Lv ${pet.rank}</span></div>
  </div>
  <div class="hp-body">
   <p id="hp-info"></p>
   <div class="hp-input"></div>
   <div class="hp-status" role="status" aria-live="polite"></div>
   <button type="button" data-hp-simple>Simple controls</button>
   <button type="button" data-hp-done hidden></button>
  </div>`;
 const $=s=>dialog.querySelector(s);
 const scene=$('.hp-scene'),field=$('.hp-touch'),avatar=$('.hp-pet');
 const info=$('#hp-info'),keys=$('.hp-input'),status=$('.hp-status');
 const simple=$('[data-hp-simple]'),done=$('[data-hp-done]');
 $('#hp-title').textContent=title;
 $('.hp-name b').textContent=String(name||pet.name);
 info.textContent=hint;
 done.textContent=practice?'Finish practice':action==='feed'?'Feed '+token:'Save to AXO.pet';
 const slots=$('.hp-score');
 slots.innerHTML=Array.from({length:total},(_,i)=>`<span>${action==='train'?glyph(combo[i]):action==='cuddle'?gift(14):''}</span>`).join('');
 let step=0,ready=false,closed=false,gesture=null;
 const controller=new AbortController();
 const listen=(target,type,fn)=>target?.addEventListener(type,fn,{signal:controller.signal});
 return new Promise(resolve=>{
  function exit(commit=false){
   if(closed)return;
   closed=true;
   controller.abort();
   if(dialog.open)dialog.close();
   dialog.remove();
   resolve(commit&&ready&&!signal?.aborted);
  }
  listen(signal,'abort',()=>exit());
  listen(dialog,'cancel',ev=>{ev.preventDefault();exit();});
  // Holding a key to play must never carry through to the save button.
  listen(dialog,'keydown',ev=>{
   if(ev.repeat&&(ev.key==='Enter'||ev.key===' '))ev.preventDefault();
  });
  listen(dialog,'close',()=>exit());
  listen($('[data-hp-close]'),'click',()=>exit());
  listen(done,'click',()=>exit(true));
  listen(simple,'click',()=>confirm(true));

  function confirm(direct){
   if(closed||ready)return;
   ready=true;
   dialog.classList.add('hp-ready');
   field.replaceChildren();keys.replaceChildren();simple.hidden=true;
   done.hidden=false;
   slots.hidden=direct;
   if(action==='rest'&&!direct)avatar.innerHTML=sleep(pet.form)+'<em aria-hidden="true">z Z</em>';
   if(direct){
    info.textContent=action==='feed'?'Feed the contract you just reviewed?':`Confirm ${action} for ${name||pet.name}?`;
   }else{
    info.textContent={train:voice.win,rest:voice.sleep,play:voice.yum,cuddle:voice.close,feed:'Gem caught! Ready to feed this contract?'}[action];
   }
   status.textContent=practice?'Practice only · No XP':action==='feed'?'Uses the contract and sharing choices you reviewed.':'Save this activity to your pet’s daily record.';
   done.focus();
  }

  function animate(el,frames,ms){
   if(still())return;
   el.animate(frames,{duration:ms,easing:'ease-out'});
  }
  function react(type){
   const pose={
    cuddle:'scale(1.05) rotate(-5deg)',play:'translateY(-13%) rotate(9deg)',feed:'translateY(-9%) scale(1.06)',
    pulse:'translateX(10%) rotate(12deg)',guard:'scale(.88) translateY(3%)',burst:'translateY(-16%) rotate(-12deg)'
   }[type];
   if(pose)animate(avatar,[{transform:'none'},{transform:pose,offset:.38},{transform:'none'}],420);
  }
  function sparks(el,pulse=false){
   if(still())return;
   const box=el.getBoundingClientRect(),area=scene.getBoundingClientRect();
   const x=box.x+box.width/2-area.x,y=box.y+box.height*(el===avatar ? .36 : .5)-area.y;
   for(let i=0;i<8;i++){
    const dot=document.createElement('i');
    dot.className='hp-spark';
    dot.style.left=x+'px';dot.style.top=y+'px';
    const dx=Math.cos(i*.785)*Math.min(86,area.width*.18),dy=Math.sin(i*.785)*62-30;
    if(pulse&&i%2===0)dot.innerHTML=gift(14);
    scene.append(dot);
    const anim=dot.animate([{opacity:1,transform:'scale(.6)'},{opacity:1,offset:.52},{opacity:0,transform:`translate(${dx}px,${dy}px) rotate(25deg) scale(1.35)`}],{duration:540+i*20,easing:'ease-out'});
    anim.onfinish=()=>dot.remove();
   }
  }
  function advance(effect,emitter=avatar){
   if(ready||closed)return;
   const slot=slots.children[step++];
   slot.classList.add('hp-hit');
   if(action!=='cuddle')slot.innerHTML=glyph('check');
   react(effect);sparks(emitter,action==='cuddle');
   if(step===total)confirm(false);
   else update();
  }
  function update(){
   let label=action==='feed'?token:`${step} of ${total}`;
   if(action==='train'){
    slots.children[step].classList.add('hp-next');
    label+=` · Next move ${combo[step]}`;
   }
   if(action==='play'){
    const spots=[[16,51],[81,37],[27,38],[81,57],[21,64],[77,45]];
    const [x,y]=spots[(pet.form+step)%spots.length],el=field.firstElementChild;
    el.style.left=x+'%';el.style.top=y+'%';
   }
   if(action==='rest')scene.style.setProperty('--hp-dark',.18+step*.18);
   status.textContent=label;
  }
  function train(){
   keys.innerHTML=moves.map((move,i)=>`<button type="button" data-hp-move="${move}">${glyph(move)}<span>${move}</span><kbd>${i+1}</kbd></button>`).join('');
   for(const button of keys.children)listen(button,'click',()=>{
    if(ready)return;
    const move=button.dataset.hpMove;
    if(move!==combo[step]){
     status.textContent=`Try ${combo[step]} next. Your combo is safe.`;
     animate(button,[{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],190);
     return;
    }
    slots.children[step].classList.remove('hp-next');
    advance(move);
   });
   listen(dialog,'keydown',ev=>{
    if(ready||ev.repeat||ev.ctrlKey||ev.altKey||ev.metaKey||!['1','2','3'].includes(ev.key))return;
    ev.preventDefault();keys.children[Number(ev.key)-1].click();
   });
  }
  function rest(){
   field.innerHTML=Array.from({length:3},(_,i)=>`<button type="button" data-hp-light aria-label="Dim lantern ${i+1}">${gift(15)}</button>`).join('');
   for(const button of field.children)listen(button,'click',()=>{
    button.disabled=true;advance('rest',button);
    field.querySelector(':enabled')?.focus({preventScroll:true});
   });
  }
  function play(){
   field.innerHTML=`<button type="button" data-hp-snack aria-label="Catch ${snacks[pet.form]}">${snack(pet.form)}</button>`;
   const button=field.firstElementChild;
   listen(button,'click',()=>advance('play',button));
  }
  function cuddle(){
   field.innerHTML='<button type="button" data-hp-stroke></button>';
   const pad=field.firstElementChild;
   pad.setAttribute('aria-label',`Cuddle ${name||pet.name}`);
   let dragged=false;
   listen(pad,'pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    dragged=false;
    gesture={id:ev.pointerId,x:ev.clientX,y:ev.clientY};
    pad.setPointerCapture(ev.pointerId);
   });
   listen(pad,'pointermove',ev=>{
    if(gesture?.id!==ev.pointerId||ready)return;
    const dx=ev.clientX-gesture.x,dy=ev.clientY-gesture.y;
    if(Math.hypot(dx,dy)<pad.clientWidth*.29)return;
    gesture.x=ev.clientX;gesture.y=ev.clientY;dragged=true;
    advance('cuddle');
   });
   listen(pad,'lostpointercapture',()=>{gesture=null;});
   listen(pad,'click',ev=>{if(!dragged||ev.detail===0)advance('cuddle');});
  }
  function feed(){
   field.innerHTML=`<button type="button" data-hp-gem aria-label="Toss contract gem">${glyph('up')}${gift(12)}</button>`;
   const gem=field.firstElementChild;
   const reset=()=>{gesture=null;gem.style.transform='';};
   listen(gem,'pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    gesture={id:ev.pointerId,x:ev.clientX,y:ev.clientY};
    gem.setPointerCapture(ev.pointerId);
   });
   listen(gem,'pointermove',ev=>{
    if(ev.pointerId!==gesture?.id)return;
    const dx=ev.clientX-gesture.x,dy=ev.clientY-gesture.y;
    gem.style.transform=`translate(${dx}px,${dy}px)`;
   });
   function toss(){
    if(ready||gem.disabled)return;
    const from=gem.getBoundingClientRect(),to=avatar.getBoundingClientRect();
    const x=to.x+to.width*.5-from.x-from.width*.5,y=to.y+to.height*.48-from.y-from.height*.5;
    gem.disabled=true;
    if(still()){advance('feed');return;}
    const start=gem.style.transform||'translate(0px,0px)';
    const anim=gem.animate([
     {transform:start},{transform:`${start} translate(${x*.56}px,${y*.55-44}px) rotate(150deg) scale(1.16)`,offset:.56},
     {transform:`${start} translate(${x}px,${y}px) rotate(270deg) scale(.12)`}
    ],{duration:470,easing:'ease-out',fill:'forwards'});
    anim.onfinish=()=>advance('feed');
   }
   listen(gem,'pointerup',ev=>{
    if(ev.pointerId!==gesture?.id)return;
    const dx=ev.clientX-gesture.x,dy=ev.clientY-gesture.y;
    gesture=null;
    if(dy<-18||Math.hypot(dx,dy)<12)toss();
    else reset();
   });
   listen(gem,'pointercancel',reset);
   listen(gem,'click',ev=>{if(ev.detail===0)toss();});
  }

  ({cuddle,play,rest,train,feed})[action]();
  update();
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('.hp-touch button,.hp-input button')?.focus({preventScroll:true});
 });
}
