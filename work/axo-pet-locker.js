import {attachment,feet,region,placement,paintFitting,wornParts,growthMark,floaties} from './axo-pet-attachments.mjs';
import {rarities,rarity,tradeStyles,lockedCharacterForm} from './axo-pet-genetics.mjs';
import {traits,passiveEdges,birthTraits,abilityText,powerRank,weapons,protections,dailyBonus} from './axo-pet-traits.mjs';
import {canWear,hatchRollFor,day,slots,coats,forms,formOf,pets,lineageKeys,ageNames,arenaSteps,arenaProgress,supplyPath,petAge} from './battle.js';
import {growthRig,portraitRig,stageMarkup} from './stages.js';
import {powers} from './reef.js';

// Windows in the painted roster and gear atlases are in source pixels.
const fighters=[
 [34,2,594,596],[634,1,597,598],
 [29,601,594,650],[629,604,604,648],
 [37,0,583,604],[658,0,584,604],
 [32,606,588,647],[635,610,597,644],
 [0,0,512,512],[0,0,512,512]
];
const ageRanks=[1,4,7,10];
const kit={
 face1:[621,64,320,174,'#7eddff'],face2:[944,88,310,148,'#ff9947'],
 body1:[0,330,316,244,'#ff5750'],body2:[334,311,273,268,'#46e7bf'],
 back1:[620,317,320,255,'#50e5ff'],back2:[941,324,313,252,'#ff8b38'],
 charm1:[625,596,316,291,'#c793ff'],charm2:[943,587,311,308,'#ffbe3e'],
 companion1:[0,965,316,220,'#70e1ff'],companion2:[325,921,294,262,'#ffbe43'],
 habitat1:[618,896,322,315,'#b895ff'],habitat2:[940,901,314,313,'#ff9450']
};
function sprite(name,box,cls='',style=''){
 if(name.startsWith('arena-'))return `<i class="kitSprite ${cls}" aria-hidden="true" style="--sprite:url(/pet/${name}.webp);--ratio:1;background-size:contain;background-position:center;${style}"></i>`;
 const [x,y,w,h]=box,W=1254,H=1254;
 return `<i class="kitSprite ${cls}" aria-hidden="true" style="--sprite:url(/pet/kit-${name}.webp);--ratio:${w}/${h};background-size:${100*W/w}% ${100*H/h}%;background-position:${100*x/(W-w)}% ${100*y/(H-h)}%;${style}"></i>`;
}
const atlas=i=>i>=8?'arena-'+coats[i]+'-idle':i<4?'squad1':'squad2';
// Only an explicit preview substitutes an earned emblem for a chosen crown.
function outfit(gear={},rank,preview){
 return preview&&rank>=10?{...gear,head:gear.head===1?0:gear.head,float:0}:gear;
}
function tradeoff(item,guard=false){
 const labels={light:'Light',power:'Skill / Ult',heavy:'Heavy',toss:'Toss'};
 const part=sign=>{
  const id=Object.keys(labels).find(k=>Math.sign(item[k])===sign);
  const title=guard?(sign>0?'Resist ':'Weak to '):(sign>0?'+':'−')+Math.abs(item[id])+' ';
  return '<small>'+title+labels[id]+'</small>';
 };
 return '<span class="tradeoff">'+part(1)+part(-1)+'</span>';
}
function floatPreview(rank,preview,gear={}){
 const guard=protections[gear.float],weapon=weapons[gear.tool];
 return `<div class="floatShelf"><div class="between"><b>Protection · Floatie</b>
 <button type="button" data-float-level="0" aria-pressed="${!preview}">My level · ${rank}</button></div>
 <div role="group" aria-label="Equip protection">${floaties.map((item,i)=>`<div class="guardChoice">
 <button type="button" data-slot="float" data-choice="${i+1}" style="--enamel:${item.box[4]}" aria-pressed="${gear.float===i+1}" title="${protections[i+1].text}">
 ${sprite('floats',item.box)}<span>${item.name}</span>${tradeoff(protections[i+1],true)}</button>
 <button type="button" data-float-level="${item.rank}" aria-pressed="${preview===item.rank}" aria-label="Preview ${item.name} at level ${item.rank}">${rank>=item.rank?'✓ ':''}Try Lv ${item.rank}</button></div>`).join('')}</div>
 <div class="battleSpecs" role="status">${[guard,weapon].map((item,i)=>`<p><b style="color:${item?.color||'#b7cde0'}">${item?.name||(i?'Unarmed':'Auto emblem')}</b><span>${item?.text||(i?'Equip a weapon for a damage bonus.':'Cosmetic from Lv 10. Pick a guard to resist hits.')}</span></p>`).join('')}</div>
 <p>${preview?'Preview only · Your battle gear stays equipped.':'Tap again to unequip. Preview levels to see grown emblems.'}</p></div>`;
}
const costume=(gear,rank)=>{
 const scale=.9+Math.min(rank,10)*.01;
 const {form,age,height:h,cx,eyes,brow,chin,px,py,wide:face,art}=portraitRig({form:formOf(gear),rank});
 const w=250,mid=100*cx/w,ey=100*eyes/h,collar=100*chin/h;
 const head=100*brow/h,wide=100*face/w;
 // Hold the grip by the portrait's front paw. Pivot offsets are shared
 // with combat so a taller hat or longer weapon only needs one definition.
 const parts=wornParts(gear,rank);
 function fitted([slot,piece]){
  if(piece.float){
   const cap=gear.head===3;
   const width=piece.sheet==='gear'?21:piece.tactical&&rank<10?26:32;
   return sprite(piece.sheet,piece.box,slot+' floatie','--enamel:'+piece.box[4]+';left:'+mid+'%;bottom:'+(piece.tactical&&gear.head===1?124:cap?118:104)+'%;width:'+width+'%;');
  }
  const [,,width,height]=piece.box,[ax,ay]=piece.pivot;
  const tool=slot==='tool',size=piece.height*(tool?.57:wide/88);
  const a=100*ax/width,b=100*ay/height;
  const left=tool?px*100/w:mid;
  const top=tool?py*100/h:head;
  return sprite(piece.sheet,piece.box,slot,'left:'+left+'%;top:'+top+'%;width:'+100*size*width/height/w+'%;transform-origin:'+a+'% '+b+'%;transform:translate(-'+a+'%,-'+b+'%) rotate('+(tool?piece.lean??22:0)+'deg);'+(tool?'mask-image:linear-gradient(black '+(b-5)+'%,transparent '+(b-4)+'% '+(b+4)+'%,black '+(b+5)+'%)':''));
 }
 function item(slot,left,top,width,extra=''){
  const key=slot+gear?.[slot];
  return kit[key]?sprite('gear',kit[key],slot,'left:'+left+'%;top:'+top+'%;width:'+width+'%;'+extra):'';
 }
 const scarf=gear?.body===1;
 return `<div class="paperDoll${parts.some(([,item])=>item.float)?' floating':''}" data-pet-age="${age}" data-pet-form="${form}" style="--doll:${scale};aspect-ratio:${w}/${h}">
  ${item('back',mid,collar+7,112,'height:52%')}
  <i class="fighterArt kitSprite" aria-hidden="true" style="--ratio:${w}/${h}"><svg width="100%" viewBox="0 0 ${w} ${h}">${art}</svg></i>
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
 const shown=preview||rank,unlockedRank=p.birth?rank:arenaProgress(p).rank;
 const form=formOf(p.gear),count=slots.filter(([slot])=>p.gear?.[slot]).length;
 return `<div class="layout petLocker fitting" data-preview="${preview}">
 <article class="card den" style="--glow:${pets[p.species].color}"><div class="kitStage">
  <div class="between"><div><span class="kicker">${pets[p.species].name}　/　${forms[form]}</span><h2>${esc(name)}</h2></div>
   <span class="tag">${preview?'Preview':'Fitting'} · ${ageNames[petAge(shown)]}</span></div>
  ${stage(p.gear?.habitat,costume(outfit(p.gear,shown,preview),shown),esc(name)+' outfit preview')}
  <div class="compareControls"><button type="button" aria-pressed="false" id="compareFit" ${count||p.gear?.float||growthMark(shown)?'':'disabled'}>Original</button><button type="button" id="showGear" aria-pressed="false">Try moves</button><button type="button" data-nav="battle">Play　▶</button></div>
 </div><section class="kitControls">
 <div class="between"><b>Fighter form</b><span>${p.birth?forms[p.birth.form]+' · '+birthTraits[p.birth.trait].name:'One pet · Shared XP'}</span></div>
 <div class="lineup" role="group" aria-label="Fighter">${forms.map((label,i)=>`<button data-form="${i}" aria-pressed="${form===i}" ${canWear(p,i,unlockedRank)?'':'disabled'} title="${canWear(p,i,unlockedRank)?label:'Other hatch'}">${sprite(atlas(i),fighters[i])}${label}</button>`).join('')}</div>
 <div class="between"><b>Battle style</b><span>${pets[p.species].affinity}</span></div>${styleButtons()}
 <div class="growth"><div class="between"><label for="level">Preview growth</label><span>Lv ${shown} · Cosmetic only</span></div>
 <input type="range" min="1" max="20" value="${shown}" id="level" aria-label="Growth preview level"></div>
 </section></article>
 <article class="card"><span class="kicker">Fitting room</span><h2>Wardrobe</h2><span class="loadoutCount">${count+(p.gear?.float?1:0)} / 9 equipped</span>
 ${floatPreview(rank,preview,p.gear)}
 <div class="closet">${slots.map(([slot,...choices],i)=>`<div role="group" aria-label="${slot}" class="${choices.length>2?'pairRow':''}"><label>${String(i+1).padStart(2,'0')} · ${slot==='tool'?'Weapon':slot==='head'?'Headgear':slot}</label>${choices.map((choice,j)=>{
  const piece=attachment({[slot]:j+1},slot),box=piece?.box||kit[slot+(j+1)];
  return `<button style="--enamel:${box[4]}" title="${slot==='tool'?weapons[j+1].text:choice}" data-slot="${slot}" data-choice="${j+1}" aria-pressed="${p.gear?.[slot]===j+1}"><span>${sprite(piece?.sheet||'gear',box)}</span>${choice}${slot==='tool'?tradeoff(weapons[j+1]):''}</button>`;
 }).join('')}</div>`).join('')}</div>
 <p class="small">Arena loadout　·　<a href="https://axo.pet/hatchery?view=wardrobe" target="_blank" rel="noopener noreferrer">Hatchery inventory ↗</a></p>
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
// A signed original may be visible before the player reveals it in Arena.
// The bound form stays frozen through a duel. An unbound passport can
// already show the signed selection without a client-side reroll.
function passportForm(p,original){
 if(p.birth)return p.birth.form;
 if(/^AXO-[0-9A-F]{10}$/.test(original?.genesisId))return hatchRollFor(original).form;
 return formOf(p.gear);
}
function rollOdds(){
 return '<div class="rollOdds"><span>Per trait</span>'+rarities.map(r=>`<b style="color:${r.color}">${r.name} ${r.odds}%</b>`).join('')+'</div>';
}
function rollLine(slot,id,label,detail){
 const tier=rarity(id);
 return `<div class="rollLine" style="--tier:${tier.color}"><small>${slot}</small><div><b>${label}</b><p>${detail}</p></div><em>${tier.name}</em></div>`;
}
function counterList(edges,value,name){
 const labels=ids=>ids.map(name).join(' · ');
 return `<div class="counters"><div><small>+${value} vs</small> ${labels(edges.strong)}</div><div><small>−${value} vs</small> ${labels(edges.weak)}</div></div>`;
}
function hatchPanel(p,owner,native,rank){
 const b=p.birth,trait=b&&birthTraits[b.trait],duel=p.battle&&!p.battle.result;
 if(!trait){
  const fresh=native?.hatched===false,ready=native?.pet?.genesisId&&['minted','unminted'].includes(native.pet.nft?.status);
  if(fresh&&!native.enrollment?.canHatch)return `<section class="hatchRoll"><strong>One pet per passport</strong>
   <p>Verify this wallet with X and Telegram before hatching your Arena pet.</p>
   <a class="passportPortal" href="/hatchery/#passport">Continue in Hatchery ›</a></section>`;
  if(native?.pet?.character?.canChoose&&!duel)return '<section class="hatchRoll"><strong>Choose your Arena pet</strong><p>Choose once from ten fighters. Keep your pet’s XP, gear and rolled traits.</p><a class="passportPortal" href="/hatchery/#passport/character">Pick a fighter ›</a></section>';
  const selected=lockedCharacterForm(native?.pet);
  if(ready&&selected!==null)return `<section class="hatchRoll">
   <strong>${forms[selected]} · AXO.pet</strong>
   <p>Your character is locked. Bring your pet into Arena to reveal its three combat traits.</p>
   ${rollOdds()}
   ${duel?'<button data-action="changePet">Resume your duel first</button>':'<button id="birthButton" data-hatch="reveal">Bring my pet into Arena　›</button>'}
  </section>`;
  return `<section class="hatchRoll"><div class="rollArt" aria-label="Possible hatches">${forms.map((name,form)=>`<figure>${stageMarkup({form,rank:1},false)}<figcaption>${name}</figcaption></figure>`).join('')}</div>
   <strong>${fresh?'Name your first hatch':ready?'Reveal your fighter':'10 pets · 10,000 builds'}</strong>
   <p>Each pet has a 10% chance to hatch. Roll a passive, a special ability and a trading style independently. Your wallet keeps one pet and its rolls. Minting is separate.</p>
   ${rollOdds()}
   ${duel?'<button data-action="changePet">Resume your duel first</button>':fresh?`<div class="hatchEntry"><input id="hatchName" placeholder="Pet name" aria-label="Pet name" maxlength="20" autocomplete="off"><button id="birthButton" data-hatch="new">Hatch on AXO.pet</button></div>`:
    ready?'<button id="birthButton" data-hatch="reveal">Reveal & lock my fighter　›</button>':
    !owner?'<button data-hatch="trial">Try a guest hatch　›</button>':native?'<p>Refresh to verify the original passport.</p>':'<button data-hatch="connect">Link AXO.pet to hatch　›</button>'}
  </section>`;
 }
 const power=powerRank(rank),next=[1,5,10,20][power],style=tradeStyles[b.styleRoll];
 const passive=traits[b.passive];
 return `<section class="hatchRoll revealed" style="--gene:${trait.color}">
  <div class="birthHeader">${stageMarkup({form:b.form,rank},false)}<div>
   <small>${b.trial?'Guest trial':'Hatched'}　/　${forms[b.form]} · Rank ${power}</small>
   <strong>${trait.ability}</strong><p>${next?'Lv '+next+' upgrade · '+abilityText(b.trait,next).split(' · ')[1]:'Fully trained · All 4 ranks'}</p></div></div>
  <div class="geneSteps">${[1,5,10,20].map(n=>`<span class="${n<=rank?'active':''}" title="${abilityText(b.trait,n)}">Lv ${n}</span>`).join('')}</div>
  <div class="rollSet" aria-label="Rolled combat traits">
   ${rollLine('Ability',b.trait,trait.name,abilityText(b.trait,rank))}
   ${passive?rollLine('Passive',b.passive,passive[0],passive[1]+' · '+passive[2]+'s cooldown'):''}
   ${style?rollLine('Style',b.styleRoll,style.name,style.text):''}
  </div>
  <details class="buildGuide"><summary>Strengths &amp; counters</summary>
   <b>Skill &amp; ultimate · ${trait.name}</b>${counterList(trait,2,i=>birthTraits[i].name)}
   ${passive?`<b>Heavy attacks · ${passive[0]}</b>${counterList(passiveEdges[b.passive],1,i=>traits[i][0])}`:''}
   <p>Other matchups are neutral. In daily duels, ${trait.name} adds ${power} ${dailyBonus(b.trait)} on your pet skill.</p>
   ${rollOdds()}
  </details>
  ${native?.pet?.character?.canChoose&&!b.trial&&!duel?'<a class="passportPortal" href="/hatchery/#passport/character">Choose your permanent Arena pet ›</a>':''}
  <div class="birthActions"><button data-nav="gear">Equip gear　›</button>${b.trial?'<button data-hatch="leaveTrial">End trial</button>':'<button data-nav="battle">Battle　▶</button>'}</div>
 </section>`;
}
export function passportScreen({p,owner,native,esc,link,stamp}){
 const pet=native?.pet,journey=arenaProgress(p,pet),form=passportForm(p,pet);
 const {rank,age,play,verified,score,next,progress,unlocked}=journey;
 const line=pet?pets.findIndex(x=>pet.lineage===x.name+' '+x.affinity):-1;
 const art=line>=0?lineageKeys[line]:pet?.lineageId;
 const id=pet?.genesisId||null;
 const identity=pet?(id||'Hatchery pet'):owner?p.birth?'Last synced':'Link original':'Guest preview';
 const nft=pet?.nft?.status==='minted';
 const title=pet?.name||forms[form];
 const label=pet?pet.lineage:p.birth&&!p.birth.trial?'Saved Arena fighter':owner?'Your wallet’s pet slot':'Practice pet';
 const style=line>=0?pets[line].color:'#a9fe7d';
 const note=pet?'Hatchery XP '+verified.toLocaleString()+'　·　Lv '+pet.level+' / 10':p.birth&&!p.birth.trial?'Last sync · '+p.birth.xp.toLocaleString()+' Hatchery XP':'Arena preview · '+play.toLocaleString()+' play XP';
 const step=next?next-score:0;
 const source=!pet&&p.birth&&!p.birth.trial?'Last synced':!pet?'Arena XP preview':rank<=10&&verified<1200?'Hatchery XP':score===verified?'Hatchery XP':'Play XP';
 const xp=(v)=>Number.isInteger(v)?v.toLocaleString():'—';
 const eta=rank===20?'All powers unlocked':(step.toLocaleString()+' more for '+(rank>=10?skinName(supplyPath[rank-10]):'level '+(rank+1)));
 return `<div class="layout petLocker petBook" style="--identity:${style}">
 <article class="card den">
  <div class="kitStage" data-rank="${rank}">
   <div class="between"><div><span class="kicker">${esc(label)}</span><h2>${esc(title)}</h2></div>
    <div class="tag">${nft?'NFT　·　':''}${esc(identity)}</div></div>
   ${stage(p.gear?.habitat||1,stageMarkup({form,rank}),ageNames[age]+' '+forms[form])}
   <div class="ageMark" role="status"><small>${ageNames[age]}　/　Lv ${rank}</small><b>${titles[age]}</b></div>
  </div>
  <section class="kitControls">
   <div class="between"><strong>${note}</strong><small>${owner?esc(short(owner)):'On this device'}</small></div>
   ${pet?`<p>Play XP　${xp(play)}　·　Epoch XP　${xp(pet.epochXp)}　·　Checked ${stamp(native.checkedAt)}</p>${mintDetails(pet,esc)}`:
    `<p>${native?.hatched?'The Hatchery could not verify this pet. Refresh to retry.':native?native.enrollment?.canHatch?'Choose a name to hatch your pet.':'Connect X and Telegram in Hatchery to unlock your pet.':'Link your AXO.pet wallet to check your original, its growth and NFT status.'}</p>`}
   <div class="bookKeys">
    ${pet?'<button data-ritual="care" class="go">Care for '+esc(title)+'　›</button>':native?'<a class="passportPortal" href="/hatchery/#passport">Hatch your AXO ›</a>':'<button class="go" data-hatch="connect">'+(owner?'Link Hatchery':'Connect wallet')+'　›</button>'}
    ${native?'<button data-hatch="refresh">Refresh</button>':'<button data-nav="den">My pet</button>'}
    <button data-nav="gear">Gear</button>
   </div>
  </section>
 </article>
 <article class="card">
  <span class="kicker">One wallet · One original</span><h2>Pet passport</h2>
  ${hatchPanel(p,owner,native,rank)}
  <div class="growLine">${ageRanks.map((n,i)=>`<button data-age="${i}" aria-pressed="${age===i}" ${age===i?'aria-current="step"':''}>${stageMarkup({form,rank:age===i?rank:n},false)}<b>${ageNames[i]}</b><span>${['Lv 1–3','Lv 4–6','Lv 7–9','Lv 10+'][i]}</span></button>`).join('')}</div>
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
   const show=stage.querySelector('#habitat'),form=passportForm(pet,original);
   show.innerHTML=stageMarkup({form,rank:i===progress.age?progress.rank:ageRanks[i]});
   show.setAttribute('aria-label',ageNames[i]+' '+forms[form]);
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
    const rig=growthRig(form,rank,placement(coat,frame,'head')[1],feet[page][form][pose]);
    const row=pose>=3?512:0;
    for(const [a,b] of [[y0-row,rig.collar],[rig.collar,y1-row]]){
     ctx.drawImage([idle,motion,action][page],x0,a+row,x1-x0,b-a,x0-pose%3*512,rig.y(a),x1-x0,rig.y(b)-rig.y(a));
    }
    if(!layout.classList.contains('original')){
     for(const [slot,item] of parts){
      const [x,y,a]=placement(coat,frame,slot,item,still?0:i*13,hat);
      paintFitting(ctx,images[clothes.indexOf(item.sheet)],item,slot,[x,rig.y(y),a]);
     }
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
