import {attachment,feet,region,placement,paintFitting,wornParts,growthMark,floaties} from './axo-pet-attachments.mjs';
import {day,slots,coats,forms,formOf,pets,lineageKeys,ageNames,arenaSteps,arenaProgress,supplyPath,petAge} from './battle.js';
import {powers} from './reef.js';

// Windows in the painted atlases are in source pixels. The three offsets
// following a portrait give the centre of its face, eyes and collar.
const fighters=[
 [34,2,594,596,344,216,309],[634,1,597,598,920,220,322],
 [29,601,594,650,348,811,928],[629,604,604,648,924,795,929],
 [37,0,583,604,344,112,215],[658,0,584,604,940,116,260],
 [32,606,588,647,325,759,915],[635,610,597,644,941,832,951]
];
const ages=[[0,0,611,594],[625,0,621,578],[0,599,615,663],[619,581,627,681]];
const kit={
 face1:[621,64,320,174,'#7eddff'],face2:[944,88,310,148,'#ff9947'],
 body1:[0,330,316,244,'#ff5750'],body2:[334,311,273,268,'#46e7bf'],
 back1:[620,317,320,255,'#50e5ff'],back2:[941,324,313,252,'#ff8b38'],
 charm1:[625,596,316,291,'#c793ff'],charm2:[943,587,311,308,'#ffbe3e'],
 companion1:[0,965,316,220,'#70e1ff'],companion2:[325,921,294,262,'#ffbe43'],
 habitat1:[618,896,322,315,'#b895ff'],habitat2:[940,901,314,313,'#ff9450']
};
function sprite(name,box,cls='',style=''){
 const [x,y,w,h]=box,W=name==='ages'?1246:1254,H=name==='ages'?1262:1254;
 return `<i class="kitSprite ${cls}" aria-hidden="true" style="--sprite:url(/pet/kit-${name}.webp);--ratio:${w}/${h};background-size:${100*W/w}% ${100*H/h}%;background-position:${100*x/(W-w)}% ${100*y/(H-h)}%;${style}"></i>`;
}
const atlas=i=>i<4?'squad1':'squad2';
// Only an explicit preview substitutes an earned emblem for a chosen crown.
function outfit(gear={},rank,preview){
 return preview&&rank>=10&&gear.head===1?{...gear,head:0}:gear;
}
function floatPreview(rank,preview,gear={}){
 const selected=preview||rank;
 return `<div class="floatShelf"><div class="between"><b>Grown floaties</b>
 <button type="button" data-float-level="0" aria-pressed="${!preview}">My level · ${rank}</button></div>
 <div role="group" aria-label="Preview grown floaties">${floaties.map(item=>`<button type="button" data-float-level="${item.rank}" style="--enamel:${item.box[4]}" aria-pressed="${item===growthMark(selected)&&(gear.head!==1||!!preview)}" aria-label="Preview ${item.name} at level ${item.rank}">
 ${sprite('floats',item.box)}<span>${item.name}</span><small>${rank>=item.rank?'✓ ':''}Lv ${item.rank}</small></button>`).join('')}</div>
 <p>${gear.head===1?'Sky crown replaces your growth floatie. Unequip it to show your level.':'Grown pets wear their latest floatie automatically. Tap to preview.'}</p></div>`;
}
const costume=(gear,rank)=>{
 const scale=.9+Math.min(rank,10)*.01;
 const form=formOf(gear),box=fighters[form],[x,y,w,h,cx,eye,neck]=box;
 const mid=100*(cx-x)/w,ey=100*(eye-y)/h,collar=100*(neck-y)/h;
 const head=[15,15,17,17,11,9,13,16][form],wide=[48,46,51,46,60,48,44,48][form];
 // Hold the grip by the portrait's front paw. Pivot offsets are shared
 // with combat so a taller hat or longer weapon only needs one definition.
 const [px,py]=[[491,412],[1070,419],[495,1045],[1083,1044],[514,377],[1105,391],[515,1025],[1095,1021]][form];
 const parts=wornParts(gear,rank);
 function fitted([slot,piece]){
  if(piece.float){
   const cap=gear.head===3;
   const width=piece.sheet==='gear'?21:32;
   return sprite(piece.sheet,piece.box,slot+' floatie','--enamel:'+piece.box[4]+';left:'+mid+'%;bottom:'+(cap?118:104)+'%;width:'+width+'%;');
  }
  const [,,width,height]=piece.box,[ax,ay]=piece.pivot;
  const tool=slot==='tool',size=piece.height*(tool?1.49:wide/35);
  const a=100*ax/width,b=100*ay/height;
  const left=tool?(px-x)*100/w:mid;
  const top=tool?(py-y)*100/h:head-(form===4||form===6?4:0);
  return sprite(piece.sheet,piece.box,slot,'left:'+left+'%;top:'+top+'%;width:'+100*size*width/height/w+'%;transform-origin:'+a+'% '+b+'%;transform:translate(-'+a+'%,-'+b+'%) rotate('+(tool?piece.lean??22:0)+'deg);'+(tool?'mask-image:linear-gradient(black '+(b-5)+'%,transparent '+(b-4)+'% '+(b+4)+'%,black '+(b+5)+'%)':''));
 }
 function item(slot,left,top,width,extra=''){
  const key=slot+gear?.[slot];
  return kit[key]?sprite('gear',kit[key],slot,'left:'+left+'%;top:'+top+'%;width:'+width+'%;'+extra):'';
 }
 const scarf=gear?.body===1;
 return `<div class="paperDoll${parts.some(([,item])=>item.float)?' floating':''}" style="--doll:${scale};aspect-ratio:${w}/${h}">
  ${item('back',mid,collar+7,112,'height:52%')}
  ${sprite(atlas(form),box,'fighterArt')}
  ${item('body',mid-(scarf?10:0),collar+(scarf?11:14),scarf?58:45,'height:'+(scarf?34:32)+'%')}
  ${item('face',mid,ey,wide,'height:'+Math.min(21,wide*.42)+'%')}
  ${parts.map(fitted).join('')}
  ${item('charm',mid-49,head+3,15)}
  ${item('companion',mid-47,collar+16,20)}
 </div>`;
};
function stage(backdrop,art,label){
 return `<div class="stage solo" id="habitat" role="img" style="--place:${['0%','50%','100%'][backdrop]||'0%'}" aria-label="${label}">${art}</div>`;
}
export function fitting({p,esc,name,styleButtons,rank,preview=0}){
 const shown=preview||rank;
 const form=formOf(p.gear),count=slots.filter(([slot])=>p.gear?.[slot]).length;
 return `<div class="layout petLocker fitting" data-preview="${preview}">
 <article class="card den" style="--glow:${pets[p.species].color}"><div class="kitStage">
  <div class="between"><div><span class="kicker">${pets[p.species].name}　/　${forms[form]}</span><h2>${esc(name)}</h2></div>
   <span class="tag">${preview?'Preview':'Fitting'} · ${ageNames[petAge(shown)]}</span></div>
  ${stage(p.gear?.habitat,costume(outfit(p.gear,shown,preview),shown),esc(name)+' outfit preview')}
  <div class="compareControls"><button type="button" aria-pressed="false" id="compareFit" ${count||growthMark(shown)?'':'disabled'}>Original</button><button type="button" id="showGear" aria-pressed="false">Try moves</button><button type="button" data-nav="battle">Play　▶</button></div>
 </div><section class="kitControls">
 <div class="between"><b>Fighter skin</b><span>One pet · Shared XP</span></div>
 <div class="lineup" role="group" aria-label="Fighter">${forms.map((label,i)=>`<button data-form="${i}" aria-pressed="${form===i}">${sprite(atlas(i),fighters[i])}${label}</button>`).join('')}</div>
 <div class="between"><b>Battle style</b><span>${pets[p.species].affinity}</span></div>${styleButtons()}
 <div class="growth"><div class="between"><label for="level">Preview growth</label><span>Lv ${shown} · Cosmetic only</span></div>
 <input type="range" min="1" max="20" value="${shown}" id="level" aria-label="Growth preview level"></div>
 </section></article>
 <article class="card"><span class="kicker">Fitting room</span><h2>Wardrobe</h2><span class="loadoutCount">${count} / 8 equipped</span>
 ${floatPreview(rank,preview,p.gear)}
 <div class="closet">${slots.map(([slot,...choices],i)=>`<div role="group" aria-label="${slot}" class="${choices.length>2?'pairRow':''}"><label>${String(i+1).padStart(2,'0')} · ${slot==='tool'?'Weapon':slot==='head'?'Headgear':slot}</label>${choices.map((choice,j)=>{
  const piece=attachment({[slot]:j+1},slot),box=piece?.box||kit[slot+(j+1)];
  return `<button style="--enamel:${box[4]}" data-slot="${slot}" data-choice="${j+1}" aria-pressed="${p.gear?.[slot]===j+1}"><span>${sprite(piece?.sheet||'gear',box)}</span>${choice}</button>`;
 }).join('')}</div>`).join('')}</div>
 <p class="small">Arcade cosmetics　·　<a href="https://axo.pet/hatchery?view=wardrobe" target="_blank" rel="noopener noreferrer">Hatchery inventory ↗</a></p>
 </article></div>`;
}
const titles=['Fresh hatch','Gem hunter','Chart surfer','Diamond paws'];
const skinName=id=>id==='cycle'?'Full send':powers[id].title;
const powerIcon=id=>id==='cycle'?'✦':powers[id].icon;
const short=s=>s.slice(0,6)+'…'+s.slice(-4);
function mintDetails(pet,esc){
 const proof=pet.nft;
 if(proof?.status!=='minted')return '<p class="proof">'+(proof?.status==='unminted'?'Wallet-bound pet · NFT not minted':'NFT mint status unavailable')+'</p>';
 return `<details class="proof"><summary>Hatchery reports a soulbound NFT　⌄</summary>
  <p>Robinhood　·　Block ${proof.blockNumber.toLocaleString()}</p>
  <dl>${[['Token',proof.tokenId],['Contract',proof.contractAddress],['Transaction',proof.transactionHash]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')}</dl></details>`;
}
function growthArt(i,rank){
 const mark=i===3&&growthMark(Math.max(rank,10));
 return sprite('ages',ages[i],'growthArt','--size:'+([70,78,87,92][i])+'%')+
  (mark?sprite(mark.sheet,mark.box,'floatie','--enamel:'+mark.box[4]):'');
}
export function passportScreen({p,owner,native,esc,link,stamp}){
 const pet=native?.pet,journey=arenaProgress(p,pet);
 const {rank,age,play,verified,score,next,progress,unlocked}=journey;
 const line=pet?pets.findIndex(x=>pet.lineage===x.name+' '+x.affinity):-1;
 const art=line>=0?lineageKeys[line]:pet?.lineageId;
 const id=pet?.genesisId||null;
 const identity=pet?(id||'Hatchery pet'):owner?'Link original':'Guest preview';
 const nft=pet?.nft?.status==='minted';
 const title=pet?.name||'AXO';
 const label=pet?pet.lineage:owner?'Your wallet’s pet slot':'Practice pet';
 const style=line>=0?pets[line].color:'#a9fe7d';
 const note=pet?'Hatchery XP '+verified.toLocaleString()+'　·　Lv '+pet.level+' / 10':'Arena preview · '+play.toLocaleString()+' play XP';
 const step=next?next-score:0;
 const source=!pet?'Arena XP preview':rank<=10&&verified<1200?'Hatchery XP':score===verified?'Hatchery XP':'Play XP';
 const xp=(v)=>Number.isInteger(v)?v.toLocaleString():'—';
 const eta=rank===20?'All powers unlocked':(step.toLocaleString()+' more for '+(rank>=10?skinName(supplyPath[rank-10]):'level '+(rank+1)));
 return `<div class="layout petLocker petBook" style="--identity:${style}">
 <article class="card den">
  <div class="kitStage" data-rank="${rank}">
   <div class="between"><div><span class="kicker">${esc(label)}</span><h2>${esc(title)}</h2></div>
    <div class="tag">${nft?'NFT　·　':''}${esc(identity)}</div></div>
   ${stage(p.gear?.habitat||1,growthArt(age,rank),ageNames[age]+' AXO')}
   <div class="ageMark" role="status"><small>${ageNames[age]}　/　Lv ${rank}</small><b>${titles[age]}</b></div>
  </div>
  <section class="kitControls">
   <div class="between"><strong>${note}</strong><small>${owner?esc(short(owner)):'On this device'}</small></div>
   ${pet?`<p>Play XP　${xp(play)}　·　Epoch XP　${xp(pet.epochXp)}　·　Checked ${stamp(native.checkedAt)}</p>${mintDetails(pet,esc)}`:
    `<p>${native?.hatched?'The Hatchery could not verify this pet. Refresh to retry.':native?'Hatch one wallet-bound pet, then refresh here. NFT minting is separate.':'Link your AXO.pet wallet to check your original, its growth and NFT status.'}</p>`}
   <div class="bookKeys">
    ${pet?'<button data-ritual="care" class="go">Care for '+esc(title)+'　›</button>':native?link('https://axo.pet/hatchery#hatch-gate','Hatch your AXO'):'<button class="go" data-hatch="connect">'+(owner?'Link Hatchery':'Connect wallet')+'　›</button>'}
    ${native?'<button data-hatch="refresh">Refresh</button>':'<button data-nav="den">My pet</button>'}
    <button data-nav="gear">Gear</button>
   </div>
  </section>
 </article>
 <article class="card">
  <span class="kicker">One wallet · One original</span><h2>Pet passport</h2>
  <p class="bookNote">Your original stays with your wallet. Meme fighters are alternate looks and moves for the same pet.</p>
  <div class="growLine">${ages.map((box,i)=>`<button data-age="${i}" aria-pressed="${age===i}" ${age===i?'aria-current="step"':''}>${sprite('ages',box)}<b>${ageNames[i]}</b><span>${['Lv 1–3','Lv 4–6','Lv 7–9','Lv 10+'][i]}</span></button>`).join('')}</div>
  <div class="pathLevel"><b>Lv ${rank} / 20</b><span>${source}　${xp(score)}${next?' / '+xp(next):''}</span></div>
  <meter class="bookXP" value="${progress}" min="0" max="100" aria-label="Progress to next level"></meter><p class="bookEta">${eta}</p>
  <div class="steps" aria-label="Growth milestones">${arenaSteps.slice(0,10).map((x,i)=>`<div class="${rank>i?'reached':''}" title="Level ${i+1} · ${x} XP" ${rank===i+1?'aria-current="step"':''}><b>${i+1}</b><span>${x}</span></div>`).join('')}</div>
  <h3 class="rankHeading">Arena power-ups<span>${unlocked.length} / 10 unlocked</span></h3>
  <div class="rankSupply">${supplyPath.map((id,i)=>`<button data-upgrade="${id}" style="--power:${powers[id]?.color||'#efdb77'}" class="${unlocked.includes(id)?'available':''}" title="${skinName(id)} · ${arenaSteps[10+i]} XP" aria-label="Level ${11+i} · ${skinName(id)}" aria-pressed="false"><i>${powerIcon(id)}</i><small>${11+i}</small></button>`).join('')}</div>
  <div id="powerDetail" aria-live="polite"></div>
  <details class="levelRules"><summary>How to level up　⌄</summary>
   <p>Use your linked AXO for care, training and verified scouting. Check Hatchery for receipts. Arcade play and Scout Rush can earn separate play XP. Guest progress stays on this device.</p>
   <p>A linked pet grows on Hatchery XP alone through level 10. From level 10, Arena uses the higher of play XP and Hatchery XP for upgrades. The two totals never stack. Power runs are solo drills without stars, XP or token payouts.</p>
  </details>
  <div class="links">${art&&lineageKeys.includes(art)?link('/pet/art/'+art+'.webp','Lineage art'):''}${link('https://axo.pet/hatchery?view=nft','NFT details')}${link('https://axo.pet/hatchery?view=wardrobe','Gear inventory')}</div>
 </article></div>`;
}
function bookActions(layout,{pet,original,challenge}){
 const progress=arenaProgress(pet,original),stage=layout.querySelector('.kitStage'),detail=layout.querySelector('#powerDetail');
 function inspect(id){
  const at=supplyPath.indexOf(id);
  if(at<0)return;
  for(const btn of layout.querySelectorAll('[data-upgrade]'))btn.setAttribute('aria-pressed',String(btn.dataset.upgrade===id));
  const owned=progress.unlocked.includes(id);
  detail.innerHTML=`<div><b>${skinName(id)}</b>　<span>Lv ${at+11} · ${arenaSteps[10+at].toLocaleString()} XP</span>
   <p>${powers[id]?.info||'Cycle through all nine relics.'} ${owned?'Solo refill every '+(id==='cycle'?10:20)+'s.':'Unlock after growing your AXO.'}</p></div>
   ${owned?`<button class="go" data-run="${id}">Power run　▶<small>${challenge}</small></button>`:'<button data-nav="den">Train　›</button>'}`;
 }
 inspect(progress.unlocked.at(-1)||supplyPath[0]);
 layout.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b?.dataset.upgrade)inspect(b.dataset.upgrade);
  if(b?.dataset.age!==undefined){
   const i=+b.dataset.age;
   for(const btn of layout.querySelectorAll('[data-age]'))btn.setAttribute('aria-pressed',String(+btn.dataset.age===i));
   stage.querySelector('#habitat').innerHTML=growthArt(i,progress.rank);
   stage.querySelector('.ageMark small').textContent=ageNames[i]+'　/　'+(i===progress.age?'Lv '+progress.rank:'Preview');
   stage.querySelector('.ageMark b').textContent=titles[i];
  }
 });
}
// Scout Rush contributes to game progress on the signed Streams pet.
// Keep it separate from the verified Hatchery level and epoch.
function scoutRecord({owner,pet,now}){
 const panel=document.createElement('section');
 panel.className='scoutRecord';
 panel.setAttribute('aria-labelledby','scoutRecordTitle');
 panel.innerHTML='<header><h3 id="scoutRecordTitle">Scout <em>Rush</em></h3>'+
  '<button type="button" data-nav="log">Play Scout Rush <span aria-hidden="true">›</span></button></header>';
 if(!owner){
  panel.insertAdjacentHTML('beforeend','<p>Sign in to challenge friends, track your record and earn pet play XP.</p>');
  return panel;
 }
 const record=pet?.rush;
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const earned=Number.isFinite(now)&&record?.day===day(now)?Math.min(count(record.earned),24):0;
 const stats=[['Duels',record?.games],['Wins',record?.wins],['Correct reads',record?.correct]];
 panel.insertAdjacentHTML('beforeend','<div class="scoutProgress"><dl aria-label="Lifetime record">'+
  stats.map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+count(n).toLocaleString()+'</dd></div>').join('')+
  '</dl><div class="scoutDaily"><div><strong>'+earned+' / 24</strong> play XP today</div>'+
  '<meter aria-label="Scout Rush play XP today" min="0" max="24" value="'+earned+'"></meter>'+
  '<small>Resets at 00:00 UTC</small></div></div>');
 return panel;
}
// Fitting or changing a lineage rebuilds the panel. Keep keyboard
// navigation on the chosen item after a refresh, including slider steps.
let restore;
function keyboard(layout){
 const targets='[data-slot],.lineup button,.schools button,.renderSetting button,#level';
 const choices=[...layout.querySelectorAll(targets)];
 if(restore?.screen===document.body.dataset.screen&&performance.now()-restore.when<1800&&document.activeElement===document.body)
  choices[restore.index]?.focus({preventScroll:true});
 restore=null;
 const keep=e=>{
  const control=e.target.closest(targets);
  if(control?.matches(':focus-visible'))
   restore={screen:document.body.dataset.screen,when:performance.now(),index:choices.indexOf(control)};
 };
 layout.addEventListener('click',keep);
 layout.addEventListener('change',keep);
}
// The try-on uses the match sheets, foot baselines, sockets and item
// pivots. It only loads combat images after the player asks to preview.
function motionControl(layout,gear,rank){
 const button=layout.querySelector('#showGear'),stage=layout.querySelector('#habitat');
 const form=formOf(gear),coat=coats[form];
 let timer,canvas;
 const reset=()=>{
  clearTimeout(timer);
  canvas?.remove();canvas=null;
  button.textContent='Try moves';button.setAttribute('aria-pressed','false');
  layout.classList.remove('inMotion');
 };
 const read=async src=>{
  const image=new Image();image.src='/pet/'+src+'.webp';await image.decode();return image;
 };
 button.onclick=async()=>{
  if(canvas){reset();return;}
  canvas=document.createElement('canvas');
  const layer=canvas;
  layer.width=900;layer.height=660;
  button.textContent='Loading…';button.setAttribute('aria-pressed','true');
  const parts=wornParts(gear,rank),hat=attachment(gear,'head');
  const clothes=[...new Set(parts.map(([,item])=>item.sheet))];
  try{
   const [idle,motion,action,...images]=await Promise.all([
    ...['arena','motion','action'].map(page=>read(page+'-'+coat)),...clothes.map(name=>read('kit-'+name))
   ]);
   if(!layout.isConnected||canvas!==layer)return;
   stage.append(layer);
   const ctx=layer.getContext('2d');
   const sequence=[[0,480],[5,240],[1,172],[2,230],[1,135],[3,210],[10,230],[9,275],[15,270],[16,207],[10,204],[11,600],[0,350]];
   const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
   button.textContent='Stop moves';layout.classList.add('inMotion');
   function show(i){
    if(!layout.isConnected||canvas!==layer)return;
    const [frame,ms]=sequence[i],page=Math.floor(frame/6),pose=frame%6;
    const {x0,y0,x1,y1}=region(page,form,pose);
    ctx.clearRect(0,0,900,660);
    const scale=parts.some(([,item])=>item.float)?.82:.91;
    ctx.save();ctx.translate(450,601);ctx.scale(scale,scale);ctx.translate(-256,-feet[page][form][pose]-(frame===9?44:frame===15?22:0));
    ctx.drawImage([idle,motion,action][page],x0,y0,x1-x0,y1-y0,x0-pose%3*512,y0-(pose>=3?512:0),x1-x0,y1-y0);
    if(!layout.classList.contains('original')){
     for(const [slot,item] of parts)paintFitting(ctx,images[clothes.indexOf(item.sheet)],item,slot,placement(coat,frame,slot,item,still?0:i*13,hat));
    }
    ctx.restore();
    timer=setTimeout(()=>i+1<sequence.length?show(i+1):reset(),still?Math.max(ms,460):ms);
   }
   show(0);
  }catch{
   if(canvas===layer){reset();button.textContent='Retry moves';}
  }
 };
 return reset;
}
export function dressLocker(state={}){
 const layout=document.querySelector('#content .petLocker');
 if(!layout)return;
 if(layout.classList.contains('petBook')){
  layout.querySelector('.card.den').append(scoutRecord(state));
  bookActions(layout,state);
 }else{
  const preview=Number(layout.dataset.preview),rank=+layout.querySelector('#level').value;
  const compare=layout.querySelector('#compareFit'),stop=motionControl(layout,outfit(state.pet.gear,rank,preview),rank);
  compare.onclick=()=>{
   stop();const base=layout.classList.toggle('original');
   compare.setAttribute('aria-pressed',String(base));compare.textContent=base?'My outfit':'Original';
  };
 }
 keyboard(layout);
}
