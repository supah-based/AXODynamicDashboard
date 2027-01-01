// Signed AXO.pet snapshots drive this screen. The visitor carousel and growth
// preview are local presentation choices and never enter a hatch request.
import {itemMarket} from './items.js';
import {createReveal} from './reveal.js';
import {playActivity} from './play.js';
import {dailyBoard,remaining} from './daily.js';
import {createHatcheryClient} from './client.js';
import {stageInfo,stageMarkup} from '/pet/stages.js';
import {levels,ageNames,forms,arenaProgress} from '/pet/battle.js';
import {traits,birthTraits} from '/pet/axo-pet-traits.mjs';
import {hatchRollFor,tradeStyles,rarity} from '/pet/axo-pet-genetics.mjs';

const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[<>"'&]/g,ch=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[ch]));
const short=a=>a?a.slice(0,7)+'…'+a.slice(-5):'—';
const number=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const date=t=>t?new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
const when=t=>t?`<time datetime="${new Date(t).toISOString()}">${e(date(t))}</time>`:'';
const owner=()=>window.axoHolderMatches?.()?window.axoWallet.address:null;
const api=createHatcheryClient({owner,provider:()=>window.axoWallet?.provider||window.ethereum});
const networks=window.AxoHatcheryNetworks;
const chains=['robinhood','base','bsc','arc','solana'];
const search=new URLSearchParams(location.search);
const pages={nest:'Nest',passport:'Passport',feed:'Feed',review:'Review',quests:'Quests',rewards:'Rewards'};
const questTab=()=>/^#quests\/(x|telegram|friends)$/.exec(location.hash)?.[1]||'';
let choice=null;
const choosing=()=>location.hash==='#passport/character'&&state?.pet?.character?.canChoose===true;
const route=()=>location.hash==='#passport/character'?'passport':questTab()?'quests':Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'nest';
const paths={
 x:'M4 3h5l11 18h-5z M20 3l-6.5 7.5M4 21l6.5-7.5',
 telegram:'M2 11 22 3l-4 18-7-6 7-8-10 7z M11 15l-1 5 4-3',
 friends:'M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21v-2a6 5 0 0 1 12 0v2M18 7v8m-4-4h8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
 nest:'M3 11 12 3l9 8v9H3z M9 17c0-6 6-6 6 0z',
 passport:'M5 4h14a2 2 0 0 1 2 2v14H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M7 4v16M11 16h6M16 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 feed:'M9 3H4v5m11-5h5v5M9 21H4v-5m11 5h5v-5M8 11l4-4 4 4-4 5z',
 review:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10l2 2 4-4',
 quests:'M5 21V4l7-1 7 2v10l-7-2-7 1',
 rewards:'M3 10h18v-4H3zm2 0v11h14V10M12 6v15M12 6C1 7 7-4 12 6c5-10 11 1 0 0',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',go:'M4 12h16m-6-6 6 6-6 6',
 check:'M4 12l5 5L20 6',sync:'M5 8a8 8 0 0 1 14-1l1 2m0-5v5h-5M19 16a8 8 0 0 1-14 1l-1-2m0 5v-5h5',
 full:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',pause:'M8 5v14m8-14v14',play:'M6 4v16l13-8z',
 wallet:'M4 8V5l13-2v5M4 8h16v13H4zM20 12h-5v4h5',bolt:'M14 2 4 14h6l-1 8 11-13h-7z',
 egg:'M19.5 14a7.5 7.5 0 0 1-15 0c0-5.8 4.4-12 7.5-12s7.5 6.2 7.5 12ZM8 14l3-3 2 3 2-2'
};
const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const art=i=>`<i class="loot" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*100/3}%" aria-hidden="true"></i>`;
const external=(href,label)=>`<a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(label)} ↗</a>`;
const btn=(action,text,off=false,cls='primary')=>`<button data-do="${action}" class="${cls}" ${off?'disabled':''}>${text}</button>`;
const link=(to,label,cls='primary')=>`<a class="${cls}" href="#${to}">${label}${icon('go')}</a>`;
const bar=(n,max)=>`<div class="bar" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,100*n/max))}%"></i></div>`;
const row=(label,val)=>`<div class="pair"><span>${label}</span><b>${val}</b></div>`;
const kicker=label=>`<div class="key">${label}</div>`;
const heading=(sub,title)=>kicker(sub)+`<h2>${title}</h2>`;
const pad=(key,label)=>`<button data-do="${key}" title="${label}" aria-label="${label}">${icon(key)}</button>`;
let state=null,arena=null,form=0,rank=null,selected='',busy='',generation=0,offer=null,social=questTab(),noteTimer,loadError=false;
const initialDraft=()=>({chain:chains.includes(search.get('chain'))?search.get('chain'):'robinhood',
 reference:(search.get('address')||'').slice(0,500),name:'',x:'',telegram:''});
let draft=initialDraft();
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let paused=motion.matches;
const reveal=createReveal();
const access=()=>state?.connected&&state.petAccess===true&&state.wallet===owner()?.toLowerCase();
const context=()=>({paused,birth:arena?.birth});
function tools(){
 document.body.classList.toggle('still',paused);
 $('.tools').innerHTML=(owner()?pad('sync','Refresh Hatchery'):'')+pad(paused?'play':'pause',paused?'Resume motion':'Pause motion')+
  (document.fullscreenEnabled?pad('full','Toggle fullscreen'):'');
}
function notify(text,warning=false){
 clearTimeout(noteTimer);
 const box=$('#feedback');box.hidden=!text;box.textContent=text;box.classList.toggle('warn',warning);
 if(text)noteTimer=setTimeout(()=>{box.hidden=true;},warning?10500:6200);
}
function identity(){
 const pet=state?.pet;
 if(!pet?.genesisId)return null;
 const roll=hatchRollFor(pet);
 const linked=arena?.birth?.genesisId===pet.genesisId;
 return {roll,linked,form:linked&&!pet.character?.locked?arena.birth.form:roll.form,rank:linked?arenaProgress(arena,pet).rank:pet.level};
}
function preview(){
 const id=identity(),shown=stageInfo({form:choosing()&&choice!==null?choice:id?.form??form,rank:rank??id?.rank??1});
 return {...shown,example:!id||id.rank!==shown.rank||id.form!==shown.form};
}
function chamber(){
 const pet=state?.pet,p=preview(),id=identity();
 const cuddle=access()&&route()==='nest'&&pet?.actions?.cuddle?.available&&!p.example;
 return `<section class="vault" aria-label="Pet growth">
  <div class="nameplate">
   <div class="tag">${p.example?'Preview':`Level ${p.rank}`} <i></i> ${e(p.label)}</div>
   <h1>${e(id?pet.name:p.name)}</h1>
   <span class="key">${id?`${e(p.name)} · ${e(pet.genesisId)}`:`Arena pets &nbsp; ${String(form+1).padStart(2,'0')} / ${forms.length}`}</span>
  </div>
  <div class="display">
   <div class="habitat" aria-hidden="true"></div>
   <div class="halo" aria-hidden="true"><i></i><i></i></div>
   <div class="dial" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
   <div class="platform" aria-hidden="true"><i></i><i></i><i></i></div>
   <button id="companion" data-do="bounce" aria-label="${cuddle?'Cuddle '+e(pet.name):'Play with the '+e(p.name)+' portrait'}">${stageMarkup(p)}</button>
   ${id?'':pad('left','Previous pet')+pad('right','Next pet')}
  </div>
  <div class="growth" aria-label="Preview life stages">
   ${ageNames.map((name,i)=>`<button data-rank="${i*3+1}" aria-pressed="${i===p.age}"><i></i>${name}<small>Lv ${i*3+1}</small></button>`).join('')}
  </div>
  ${id&&!p.example&&pet.level<10?'<div class="levelXP">'+bar(pet.xp-levels[pet.level-1],levels[pet.level]-levels[pet.level-1])+'</div>':''}
  <div class="hint">${!id?'One random pet per wallet':p.example?btn('return','Return to my pet',false,'inline'):`${number(pet.xp)} Pet XP · ${pet.level<10?number(levels[pet.level]-pet.xp)+' to next level':'Fully grown'}${cuddle?' · Tap to cuddle':''}`}</div>
 </section>`;
}
function gate(){
 if(busy)return btn('sync',e(busy),true);
 if(!owner())return btn('wallet',icon('wallet')+'Connect wallet');
 if(loadError)return btn('sync','Retry connection');
 if(!state?.connected)return btn('connect','Sign in to AXO.pet');
 if(!state.hatched)return link('passport',state.enrollment?.canHatch?'Hatch your pet':'Check social passport');
 if(!state.pet)return btn('sync','Refresh pet');
 if(!access()||!state.passportReady)return link('passport','Finish Social Passport');
 if(state.passport?.canonicalAddress&&!state.passport.questAccess)return link('review','Review AXO');
 return '';
}
function setup(){
 const s=state;
 const steps=[['Wallet',owner()&&s?.connected],['Link X &amp; Telegram',s?.enrollment?.canHatch||s?.passportReady],['Hatch your pet',s?.hatched]];
 return `<section class="panel setup">${heading('Start here','Your first hatch')}
  <p>Link your wallet, X and Telegram in Social Passport to hatch your pet, play and earn XP.</p>
  <ol>${steps.map(([title,done],i)=>`<li class="${done?'complete':''}"><span>${done?icon('check'):'0'+(i+1)}</span>${title}</li>`).join('')}</ol>
  ${s?.hatched&&s.pet?link('passport','Open passport'):gate()}
  <div class="practice">
   <small>Collection preview · No account needed</small>
   ${btn('preview',icon('egg')+' Watch '+(preview().age?'evolution':'hatching'),'','secondary')}
  </div>
 </section>`;
}

const timer=t=>`<time data-countdown="${t}" title="${e(date(t))}">${remaining(t)}</time>`;
const isCare=id=>['train','play','rest','cuddle'].includes(id);
function care(){
 const p=state.pet;
 if(!access())return `<section class="panel care">${heading('Pet care','Verify your passport')}<p>Your companion and progress are saved. Connect these accounts to care for your pet, level up and enter Arena.</p>
 ${row('Wallet',e(short(owner())))}${row('X account',state.passport?.x?'Linked':'Link required')}${row('Telegram',state.passport?.telegram?'Linked':'Link required')}
 ${link('passport','Open Social Passport')}${btn('sync','Refresh status',false,'under')}</section>`;
 const daily=state.daily;
 const careKeys=['cuddle','play','train','rest'];
 const happy=daily?.happy===true?'Happy AXO':p.streak>0?`${number(p.streak)} day${p.streak===1?'':'s'} in a row`:'Daily care';
 return `<section class="panel care">${heading('Pet care',happy)}
 ${['energy','bond','curiosity','happiness'].map((k,i)=>`<div class="vital v${i}">${row(k,number(p.vitals[k]))}${bar(p.vitals[k],100)}</div>`).join('')}
 <div class="actions">${careKeys.map((k,i)=>{
  const a=p.actions[k],reward=daily?.quests.find(q=>q.id===k);
  const status=a.uncertain?'Sync first':a.available?reward?.baseXp>0?`${number(reward.baseXp)} XP`:'Ready':a.done?'Done':a.next?timer(a.next):'Locked';
  return btn(k,art([9,8,10,11][i])+`<b>${k}</b><small>${status}</small>`,!a.available,'careBtn');
 }).join('')}</div>
 ${daily?.happy===true&&p.streak>0?`<div class="careStreak">${icon('bolt')}${number(p.streak)} day streak</div>`:''}
 ${p.character?.canChoose?link('passport/character','Choose your Arena pet'):!state.passportReady?link('passport','Finish passport','under'):state.passport?.canonicalAddress&&!state.passport.questAccess?link('review','Review AXO to unlock quests','under'):link('passport','View NFT &amp; passport','under')}</section>`;
}
function questReward(q){
 if(q.state==='done'){
  const credits=[q.petXp!=null?number(q.petXp)+' Pet XP':'',q.epochXp!=null?number(q.epochXp)+' Epoch XP':''].filter(Boolean);
  return credits.join(' · ')||(q.id==='friends'?'Friend qualified today':'Completed today');
 }
 if(q.state==='uncertain')return 'Check receipt before retrying';
 if(q.state==='cooldown')return q.nextAt?'Ready in '+timer(q.nextAt):'Cooling down';
 if(q.state==='unavailable')return 'Unavailable';
 if(q.state==='locked')return q.id==='review'&&!state?.passportReady?'Complete your passport':q.sub;
 if(q.id==='review'&&state?.passport?.canonicalAddress&&!state.passport.questAccess)return 'Start with AXO';
 return q.sub;
}
function dailyRow(q,compact=false){
 const play=isCare(q.id)&&access();
 const dest=!access()?'passport':['x','telegram','friends'].includes(q.id)?'quests/'+q.id:q.id;
 const tag=play?'button':'a';
 const attrs=play?`data-do="${q.id}" ${!['guest','ready'].includes(q.state)?'disabled':''}`:`href="#${dest}"`;
 let status='';
 if(q.state==='done')status=icon('check');
 else if(q.state==='ready'&&q.baseXp>0)status=number(q.baseXp)+' XP';
 else if(q.state==='ready')status=q.id==='friends'?'Invite':'Go';
 else if(q.state==='guest'&&play)status='Try';
 else if(q.state==='locked')status=icon('lock');
 else if(q.state==='cooldown')status=icon('clock');
 else status=icon('right');
 const img=typeof q.art==='string'?`<i class="questSymbol ${q.art}">${icon(q.art)}</i>`:art(q.art);
 return `<${tag} class="missionRow ${compact?'compact':''}" ${attrs} ${['x','telegram','friends'].includes(q.id)?'data-social="'+q.id+'"':''} data-quest="${q.id}" data-state="${q.state}" ${q.reason?`title="${e(q.reason)}"`:''}>
 ${img}<span><b>${e(q.title)}</b><small>${questReward(q)}</small></span><i class="statePip">${status}</i></${tag}>`;
}
function auraBanner(board,mini=false){
 const {aura,earned,reset}=board;
 const desc=aura.active?'Active until midnight UTC':mini?'Complete any 3 quests':'Complete any 3 quests to light up the Nest until midnight UTC.';
 const progress=Math.min(earned,aura.goal);
 return `<div class="auraCard ${aura.active?'lit':''} ${mini?'miniAura':''}">
 <div class="relic" aria-hidden="true">${art(12)}</div>
 <div><b>${aura.name} aura</b><small>${desc}</small>
 <div class="auraTicks">${Array.from({length:aura.goal},(_,i)=>`<i class="${i<progress?'on':''}"></i>`).join('')}</div></div>
 <span>${aura.active?icon('check'):`${progress}/${aura.goal}`}</span></div>
 ${!mini?`<div class="pair questReset"><b>${earned} completed today</b><span>${icon('clock')}Resets in ${timer(reset)}</span></div>`:''}`;
}
function missions(){
 const board=dailyBoard(state);
 return `<section class="panel missions">
 <a href="#quests" class="questHeading">${kicker('Daily quests')}<span>${icon('clock')}${timer(board.reset)}</span></a>
 <a href="#quests" class="auraLink">${auraBanner(board,true)}</a>
 ${board.tasks.slice(0,5).map(q=>dailyRow(q,true)).join('')}
 ${state?.milestones?.canClaim?link('rewards',`Claim ${number(state.milestones.claimableXp)} milestone XP`,'under rewardReady'):link('quests','All daily quests','under')}
 </section>`;
}
function questLog(){
 const board=dailyBoard(state),m=state?.milestones;
 return `${auraBanner(board)}
  ${board.stale?btn('sync','Refresh daily quests'):''}
  ${!state?.pet?'<p>Verify your wallet, X and Telegram to unlock quests and earn XP.</p>'+gate():!state.passportReady?gate():''}
  <h3>Scout together</h3>${board.tasks.slice(0,2).map(q=>dailyRow(q)).join('')}
  <h3>Community</h3>${board.tasks.slice(2,5).map(q=>dailyRow(q)).join('')}
  <h3>Care &amp; training</h3>${board.tasks.slice(5).map(q=>dailyRow(q)).join('')}
  <p class="finePrint">XP amounts on open quests are base rewards. AXO.pet confirms credits. X and Telegram each have a separate 24-hour cooldown.</p>
  ${m?row('Weekly Crew goal',`${number(m.progress)} / ${number(m.goal)}`)+bar(m.progress,m.goal):''}
  ${link('rewards',m?.canClaim?'Claim milestone XP':'XP history &amp; rewards','secondary')}`;
}


function chooser(){
 const pet=state.pet;
 if(!pet?.character?.canChoose)return '';
 const picked=choice!==null;
 return `<a class="close" href="#passport">${icon('left')} Passport</a>
 ${heading('One-time choice','Pick your fighter')}
 <p>${e(pet.name)} keeps ${number(pet.xp)} Pet XP, gear and NFT status. Your original random traits stay the same with every fighter.</p>
 <form id="choosePet">
 <div role="group" aria-label="Arena characters" class="fighterGrid">${forms.map((name,i)=>`<button type="button" class="fighterOption" data-do="choose" data-form="${i}" aria-pressed="${choice===i}"><img width="84" height="84" src="${stageInfo({form:i,rank:10}).src}" alt=""><b>${e(name)}</b></button>`).join('')}</div>
 ${picked?`<div class="smallPreview">${stageMarkup({form:choice,rank:identity().rank},false)}<div><b>${e(forms[choice])}</b> · Lv ${identity().rank}<br>${e(pet.name)} · ${number(pet.xp)} XP</div></div><label class="lockChoice"><input name="confirm" type="checkbox" required>Keep ${e(forms[choice])} permanently for ${e(pet.name)}. I can’t switch again.</label>
 <button class="primary">${icon('check')} Lock in ${e(forms[choice])}</button>`:`<p>Select a fighter to preview your pet.</p>`}
 </form>`;
}
function enrollmentView(){
 const v=state.enrollment;
 const status=(name,ok)=>row(name,ok?'<strong>Verified</strong>':external('https://axo.pet/social-passport','Connect'));
 return `<h3>One passport · One pet</h3>
 <p>Each wallet, X account and Telegram account can belong to one pet. Reconnecting an account won’t give you another roll.</p>
 ${v?status('X account',v.x)+status('Telegram',v.telegram):''}
 <p>${!v?'AXO.pet hasn’t confirmed eligibility yet. Hatching is paused until it can verify both accounts.':v.x&&v.telegram?'These accounts aren’t eligible for a new hatch. Check your original wallet.':'Link both accounts on AXO.pet with this wallet, then refresh here.'}</p>
 <div class="split">${external('https://axo.pet/social-passport','Social passport')}${btn('sync','Refresh links',false,'secondary')}</div>`;
}

function nftView(){
 const p=state.pet,n=p.nft||{},id=identity();
 let data=row('Genesis',e(p.genesisId||'Pending verification'))+row('Lineage',e(p.lineage||'Unknown'));
 if(n.status==='minted'){
  data+=row('Token ID',e(n.tokenId))+row('Contract',external(networks.explorer({chain:'robinhood',address:n.contractAddress}),short(n.contractAddress)))+
   row('Minted',external('https://'+networks.networks.robinhood.host+'/tx/'+n.transactionHash,date(n.mintedAt)));
 }
 data+=`<p>${external('https://axo.pet/nft','View collection preview')}</p>`;
 if(id){
  const gene=id.linked?{...id.roll,...arena.birth}:id.roll;
  data+=`<h3>Arena traits</h3>`+[
   [gene.trait,birthTraits[gene.trait].name,birthTraits[gene.trait].ability+' · '+birthTraits[gene.trait].text],
   [gene.passive,traits[gene.passive][0],traits[gene.passive][1]],
   [gene.styleRoll,tradeStyles[gene.styleRoll].name,tradeStyles[gene.styleRoll].text]
  ].map(([key,title,desc])=>`<details><summary>${e(title)} <span class="rarity" style="color:${rarity(key).color}">${rarity(key).name}</span></summary><p>${e(desc)}</p></details>`).join('');
  if(p.character?.canChoose)data+='<p>Your fighter selection keeps these traits.</p>';
  else if(p.character&&!p.character.identityVerified)data+='<p>Restore both social connections on your passport to verify your fighter.</p>';
  else if(p.character&&!p.character.locked)data+='<p>Your fighter is awaiting passport verification.</p>';
  else if(!p.character)data+='<p>AXO.pet hasn’t confirmed character selection yet. Refresh your passport to check eligibility.</p><a class="secondary" href="/arena/#passport">Arena passport ↗</a>';
  else if(access()&&!id.linked&&p.lineageId)data+=`<p>Use your permanent fighter and traits in Arena.</p>${btn('bind','Reveal in Arena')}`;
  else data+=`<a class="secondary" href="/arena/#passport">Arena passport ${icon('go')}</a>`;
 }
 return `<h3>NFT <span class="tag">${n.status==='minted'?'Soulbound · Robinhood':n.status==='unminted'?'Wallet bound · Unminted':'Status unknown'}</span></h3>${id?`<a href="#nest" class="mini">${stageMarkup(id,false)}<span><b>${e(p.name)}</b><small>${e(forms[id.form])} · ${stageInfo(id).label} · Lv ${id.rank}</small></span>${icon('right')}</a>`:''}${data}`;
}
function passport(){
 const p=state?.passport;
 if(!state?.connected)return `<h3>One pet follows you everywhere</h3>
  <p>Connect your wallet here, then sign in to AXO.pet with the same address. Both prompts are signatures. Neither spends tokens.</p>
  ${gate()}<h3>After sign-in</h3><p>Link X and Telegram, hatch your pet, then check your membership to start contributing. Already have a pet? Its progress comes with you.</p>${itemMarket(state)}`;
 if(!state.hatched&&!state.enrollment?.canHatch)return enrollmentView();
 if(!state.hatched)return `<form id="hatch"><p>X and Telegram verified. This wallet and both accounts get one random companion from the ten Arena pets. Its form and traits are permanent. Hatching creates a pet record. NFT mint status is tracked separately.</p>
  <label>Pet name<input name="name" autocomplete="off" placeholder="Give your pet a name" minlength="2" maxlength="20" required value="${e(draft.name)}"></label>
  <button class="primary">${icon('egg')} Hatch my pet</button></form>`;
 if(!state.pet)return `<p>Hatch found. Refresh to verify the pet and its current XP.</p>${gate()}`;
 const account=(label,ready)=>row(label,ready?'<strong>Linked</strong>':external('https://axo.pet/social-passport','Connect'));
 return `<p class="connected">${icon('check')} ${e(short(owner()))} · AXO.pet ${btn('disconnect','Unlink session',false,'inline')}</p>
  ${account('X account',p.x)}${account('Telegram',p.telegram)}
  ${row('AXO community',p.member?'<strong>Member</strong>':external('https://t.me/AXO_RH','Join Telegram'))}
  ${!state.passportReady?`<p>${!access()?'Connect your wallet, X and Telegram to unlock pet care, leveling and Arena. Refresh here after linking your accounts.':'Join the AXO Telegram and check your membership to unlock crew quests.'}</p>
  <div class="split">${btn('sync','Refresh links',false,'secondary')}${btn('membership','Check membership',!p.telegram)}</div>`:''}
  ${p.canonicalAddress&&!p.questAccess&&state.passportReady?link('review','Make your first AXO call'):''}
  ${state.pet.character?.canChoose?link('passport/character','Choose your Arena pet'):state.pet.character?.locked?row('Arena character',e(forms[state.pet.character.form])+' · Permanent'):''}
  <p>Pets stay with their original wallet. Changing your look preserves your progress.</p>
  ${access()&&state.pet.character?.locked?btn('replay',icon('egg')+' Replay '+(stageInfo({rank:state.pet.level}).age?'evolution':'reveal'),false,'secondary'):''}
  ${nftView()}${itemMarket(state)}`;
}
const exactLink=({chain,address})=>{
 const url=networks.explorer({chain,address});
 return url?external(url,address):e(address);
};
function feed(){
 const sol=draft.chain==='solana',g=sol?state?.solanaScout?.gate:state?.scout;
 if(offer)return `<h3>Check the match</h3>${row('Network',e(networks.networks[offer.chain].name))}
  ${row('Token',e(offer.symbol||'Symbol unavailable'))}<div class="address">${exactLink(offer)}</div>
  ${offer.pool?row('Pool',e(short(offer.pool))):''}${row('Source',offer.source==='hatchery'?'AXO.pet':e(offer.source))}${offer.slot?row('Verified slot',number(offer.slot)):''}
  ${row('Confirm before',when(offer.expires))}
  <div class="tossHint">${art(12)}<span>Toss the gem to your pet and confirm the feed in the next step.</span></div>
  <form id="submitFeed">
  <label class="tick"><input name="share" type="checkbox">Share my discovery with the Streams community</label>
  <label class="tick"><input name="radar" type="checkbox" disabled>Also nominate it for Alpha Radar</label>
  <div class="split"><button type="button" class="secondary" data-do="back">Edit</button><button class="primary">Toss ${e(offer.symbol||'contract')} gem</button></div></form>`;
 const ready=access()&&g?.available;
 return `<p>Find a project worth investigating. Paste its ${sol?'mint':'contract'} and verify the match before feeding your pet.</p>
 <form id="lookup">
  <label>Network<select name="chain">${chains.map(k=>`<option value="${k}" ${k===draft.chain?'selected':''}>${e(networks.networks[k].name)}</option>`).join('')}</select></label>
  <label>${sol?'Solana mint':'Token contract'}<input name="reference" maxlength="500" spellcheck="false" autocomplete="off" required placeholder="${sol?'Mint address or Solscan link':'0x… or explorer link'}" value="${e(draft.reference)}"></label>
  ${ready?'<button class="primary">Check contract '+icon('review')+'</button>':''}
 </form>
 ${!ready?(state?.pet?`<p>${e(g?.reason||'The host has no active feeding task on this network.')} ${when(g?.next)}</p>`:'')+(gate()||btn('sync','Check availability',false,'secondary')):''}
 ${sol&&state?.solanaScout?row('Remaining today',number(state.solanaScout.remainingToday)):''}
 <a class="under" href="/?view=compact-intel&stream=discovery">Discover in Streams ${icon('go')}</a>`;
}

// Resolve the public evidence only on request. The selected review, XP
// ledger and server eligibility remain independent of these read-only facts.
async function inspect(el){
 const project=el.dataset.do==='market',address=selected,epoch=state?.pet?.epoch;
 const panel=el.parentElement;
 if(project ? !address : !epoch)return;
 el.disabled=true;el.textContent='Checking Streams…';
 try{
  const path=project?'/api/project?'+new URLSearchParams({chain:'robinhood',address}):'/api/axo-ecosystem';
  const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error();
  const data=await r.json();
  if(!panel.isConnected)return;
  if(project){
   const p=data.market?.primary,pool=p?.pair;
   if(p?.chain!=='robinhood'||data.project?.chain!=='robinhood'||
     p.address?.toLowerCase()!==address||data.project.address?.toLowerCase()!==address||
     !/^0x[0-9a-f]{40}(?:[0-9a-f]{24})?$/i.test(pool)||data.project.pool?.toLowerCase()!==pool.toLowerCase())throw Error();
   const money=n=>Number.isFinite(n)&&n>=0?'$'+number(n):'—';
   const url='/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:'robinhood',address,pool});
   const age=Date.now()-p.seenAt;
   const facts=Number.isFinite(p.seenAt)&&age>=0&&age<=15*60*1000?
    row('Liquidity',money(p.liquidity))+row('24h volume',money(p.volume24))+row('Observed',when(p.seenAt)):
    '<small>Fresh market metrics unavailable.</small>';
   panel.innerHTML=facts+external(url,'Inspect pool '+short(pool)+' in Streams');
  }else{
   const record=data.currentEpoch;
   if(!record||record.id!==epoch||!Number.isFinite(data.asOf)||data.asOf>Date.now()||Date.now()-data.asOf>3600000)throw Error();
   const allocation=record.chainId===4663&&record.symbol==='AXO'&&record.decimals===18&&
    record.rewardAddress?.toLowerCase()===data.identity?.address?.toLowerCase()&&data.identity?.officialMatch===true&&
    typeof record.allocated==='string'&&/^\d+(\.\d+)?$/.test(record.allocated);
   panel.innerHTML=row('Participants',number(record.participants))+row('Crew XP',number(record.xp))+
    (allocation?row('Pool allocation',e(record.allocated)+' AXO')+'<small>Shared allocation before individual settlement.</small>':'')+row('Checked',when(data.asOf));
  }
 }catch{
  el.textContent=project?'No matched pool · Retry':'Epoch snapshot unavailable · Retry';
  el.disabled=false;
 }
}

function review(){
 if(!access()||!state.passportReady)return `<p>Make an independent heat call on contracts from other scouts. Start with AXO, then help the community review Robinhood projects.</p>${gate()}`;
 const queue=[...state.projects].sort((a,b)=>Number(b.canVote)-Number(a.canVote)||Number(a.completed)-Number(b.completed));
 const q=queue.find(p=>p.address===selected);
 if(q?.canVote)return `${btn('queue',icon('left')+'All projects',false,'inline')}
  <h3>${e(q.name||q.symbol||'Robinhood project')}</h3>
  <div class="address">${exactLink({...q,chain:'robinhood'})}</div>
  ${row('Community feeds',number(q.feedCount))}${q.expiresAt?row('Closes',when(q.expiresAt)):''}
  <div class="lookup">${btn('market','Inspect in Streams',false,'inline')}</div>
  <p>Check the token, activity and risks. How strong is the evidence for following this project?</p>
  <form id="vote"><fieldset><legend>Your heat call</legend>
   <div class="heat">${Array.from({length:11},(_,n)=>`<label><input type="radio" name="score" value="${n}" required><span>${n}</span></label>`).join('')}</div>
   <div class="pair"><span>Ice cold</span><span>Red hot</span></div></fieldset>
   <button class="primary">Submit my review</button></form>`;
 const calls=queue.filter(q=>q.canVote);
 return `${row('Robinhood · Open for review',number(calls.length))}
  ${calls.length?'':`<p>No open calls right now. Bring a new discovery to the crew or check back after the next assignment.</p>${link('feed','Scout a project','secondary')}`}
  <div class="queue">${queue.map(q=>`<button data-index="${state.projects.indexOf(q)}" class="task" ${!q.canVote?'disabled':''}>
  ${icon(q.completed?'check':'review')}<span><b>${e(q.symbol||q.name||short(q.address))}</b>
  <small>${e(short(q.address))} · ${q.completed&&q.heatScore!=null?`Your call ${q.heatScore}/10`:q.canVote?'Review now':e(q.reason)}</small></span>${q.canVote?icon('right'):''}</button>`).join('')}</div>`;
}

function invites(){
 const ref=state?.referrals;
 const title=heading('Friend quest','Bring a friend');
 const progress=ref?.available?`<div class="friendCounts">${[['Qualified',ref.qualified],['Activated',ref.activated],['Rewarded',ref.rewarded]].map(([label,n])=>`<div><b>${number(n)}</b><small>${label}</small></div>`).join('')}</div>`:'';
 const join=ref?.inbound?`<section class="inviteProgress"><h3>Your invitation</h3>${ref.inbound.released?'<p>Reward released. Check your XP history.</p>':
  `${ref.inbound.expiresAt?row('Invite expires',when(ref.inbound.expiresAt)):''}
  ${ref.canActivate?btn('activate','Activate my invitation'):`<p>${e(ref.reason||'Check your linked accounts and invitation on AXO.pet.')}</p>`}`}</section>`:'';
 const share=ref?.available&&/^https:\/\/axo\.pet\/join\/[a-zA-Z0-9_-]+$/.test(ref.link||'');
 return `${title}<p>Invite a new player to hatch a pet and complete their social passport. Tell them you may both earn XP.</p>
  ${progress}${join}
  ${ref?.rewards?.welcomePetXp!=null&&ref.rewards.welcomeEpochXp!=null?row('Welcome reward',number(ref.rewards.welcomePetXp)+' Pet · '+number(ref.rewards.welcomeEpochXp)+' Epoch XP'):''}
  ${ref?.rewards?.scoutPetXp!=null&&ref.rewards.scoutEpochXp!=null?row('Scout reward',number(ref.rewards.scoutPetXp)+' Pet · '+number(ref.rewards.scoutEpochXp)+' Epoch XP'):''}
  ${share?`<label class="inviteURL">Personal invite<input type="url" readonly value="${e(ref.link)}" aria-label="Personal invite link"></label>
  <div class="split">${btn('copy','Copy link')}${navigator.share?btn('share','Share',false,'secondary'):''}</div>`:
  `<p>${e(ref?.reason||'Sign in and hatch a pet to get your personal link.')}</p>${gate()||btn('sync','Refresh invites',false,'secondary')}`}
  <div class="friendNote">${art(13)}<span>Only a new qualification confirmed by AXO.pet counts toward today’s aura. XP is tracked separately.</span></div>
  ${ref?.weeklyRewardCap!=null?row('Weekly reward limit',number(ref.weeklyRewardCap)):''}
  ${share?btn('sync','Check progress',false,'under'):''}`;
}
async function shareInvite(action){
 const ref=state?.referrals,stamp=generation;
 if(!ref?.available||!/^https:\/\/axo\.pet\/join\/[a-zA-Z0-9_-]+$/.test(ref.link||''))return;
 try{
  if(action==='share'){
   await navigator.share({title:'AXO Hatchery',text:'Hatch a pet and scout with me. We may both earn XP if you qualify.',url:ref.link});
  }else{
   await navigator.clipboard.writeText(ref.link);
   if(stamp===generation)notify('Link copied. Tell your friend about the XP incentive.');
  }
 }catch(err){
  if(err.name==='AbortError'||stamp!==generation)return;
  $('.inviteURL input')?.select();notify('Select and copy your personal link.',true);
 }
}
function quests(){
 if(!social||!access())return questLog();
 const tabs=`<a href="#quests" class="inline questBack">${icon('left')}All daily quests</a>
  <div class="tabs questTabs">${[['x','X post'],['telegram','Telegram'],['friends','Invite']].map(([key,title])=>`<a href="#quests/${key}" data-social="${key}" ${social===key?'aria-current="page"':''}>${title}</a>`).join('')}</div>`;
 if(social==='friends')return tabs+invites();
 const x=social==='x',m=state?.missions?.find(q=>q.platform===social);
 const platform=x?'X':'Telegram';
 const q=dailyBoard(state).tasks.find(q=>q.id===social);
 const status=m?.state==='ready'&&q?.baseXp>0?`<b class="rewardTag">${number(q.baseXp)} base XP</b>`:'';
 return `${tabs}${kicker('Social quest')}<h2>${e(m?.title||`Create a ${platform} post`)}</h2>
  ${status}<p>${e(m?.brief||'Share a firsthand finding from your pet or tell the community how you checked a project.')}</p>
  ${m?.state==='ready'?`<p>Use your own public post from the last 24 hours. Share only where welcome and disclose the XP incentive.</p>
   ${m.actionUrl?`<div class="compose">${external(m.actionUrl,'Open '+platform)}</div>`:''}
   <form id="proof">
   <label>Public ${platform} post link<input name="${social}" type="url" required maxlength="350" value="${e(draft[social])}" placeholder="${x?'https://x.com/you/status/…':'https://t.me/channel/…'}"></label>
   <label class="tick"><input type="checkbox" name="attest" required>I wrote this post using my linked account and disclosed the reward.</label>
   <button class="primary">Verify post</button></form>`:
    `<p>${e(m?.reason||'Link your social accounts to see eligible quests.')} ${m?.nextAt?'Next check '+when(m.nextAt):''}</p>
     ${m?.petXp!=null||m?.epochXp!=null?row('Verified',xpText(m)):''}
     ${gate()||(m?.state==='locked'?link('passport','Check accounts'):btn('sync','Refresh quests',false,'secondary'))}`}
  <h3>Play with the crew</h3><div class="split"><a class="secondary" href="/raids/?raidTab=raid">Raids ↗</a><a class="secondary" href="/raids/?raidTab=hunt">Fox Hunt ↗</a></div>
  <p>Raids and Fox Hunt have separate game progress. Only verified quest receipts count here.</p>`;
}

function rewards(){
 const p=state?.pet,m=state?.milestones,rewards=state?.rewards;
 const standings=external('https://www.axo.vision/epoch','Epoch standings');
 if(!p)return `<p>Pet XP grows your companion. Epoch XP tracks weekly contributions. Complete Crew milestones to unlock bonus XP.</p>${gate()}<p>${standings}</p>`;
 const ledger=(key,title)=>`<details><summary>${title}</summary>${rewards?.[key]?.map(r=>row(`${e(r.label)}<small>${when(r.at)}${r.epoch?' · '+e(r.epoch)+(r.eligible?'':' · Ineligible'):''}</small>`,(r.delta>0?'+':'')+number(r.delta))).join('')||'<p>No recent records available.</p>'}</details>`;
 return `<div class="totals"><div>${kicker('Pet XP')}<b>${number(p.xp)}</b></div><div>${kicker('Epoch XP')}<b>${number(p.epochXp)}</b></div></div>
  ${row(e(p.epoch||'Epoch unavailable'),m?.resetsAt?'Ends '+when(m.resetsAt):'')}
  ${m?`<h3>Crew milestones</h3>${row('Progress',number(m.progress)+' / '+number(m.goal))}${bar(m.progress,m.goal)}
   ${m.tiers.map(t=>row(`${e(t.label)} · ${number(t.threshold)}`,`${t.claimed?'Claimed':t.claimable?'Ready':t.unlocked?'Unlocked':'Locked'} · ${number(t.bonusXp)} XP`)).join('')}
   ${access()&&m.canClaim?btn('claim',`Claim ${number(m.claimableXp)} bonus XP`):''}`:'<p>No active Crew milestones returned.</p>'}
  ${rewards?.holding?row('Holding bonus',rewards.holding.multiplierPct==null?'Balance check needed':number(rewards.holding.multiplierPct)+'% · '+(rewards.holding.status==='FROZEN_VERIFIED'?'Final':'Preview')):''}
  ${access()?row('Social Passport','Verified · '+e(short(owner()))):link('passport','Restore Social Passport to earn XP')}
  <h3>Activity</h3>${ledger('pet','Pet XP history')}${ledger('epoch','Epoch XP history')}
  <details><summary>Contract receipts</summary>${state.nominations.map(q=>row(e(networks.networks[q.chain].name)+' · '+external(networks.explorer(q),short(q.address)),q.xp==null?'Pending':number(q.xp)+' XP')).join('')||'<p>No contract receipts yet.</p>'}</details>
  ${p.epoch?`<div class="lookup">${btn('epoch','See this week’s crew progress',false,'inline')}</div>`:''}
  <p>${standings} · Weekly prizes depend on eligibility and final settlement.</p>`;
}

const windows={
 passport:['Player ID','Social passport',passport],
 feed:['Scout assignment','Feed a contract',feed],
 review:['Community intel','Review projects',review],
 quests:['Daily challenge','Quest board',quests],
 rewards:['Weekly progress','Rewards',rewards]
};
function paint(){
 const page=route(),nest=page==='nest';
 social=questTab();
 const {aura}=dailyBoard(state);
 document.body.style.setProperty('--tone',aura.color);
 document.body.style.setProperty('--flare',aura.glow);
 document.body.classList.toggle('empowered',aura.active);
 shownDay=new Date().toISOString().slice(0,10);
 const focus=document.activeElement?.dataset.do;
 const pending=$('#pending');pending.hidden=!busy;pending.textContent=busy;
 document.title=pages[page]+' · AXO Hatchery';
 document.body.dataset.page=page;
 $('#linkState').textContent=busy||(state?.connected?'Linked to AXO.pet':owner()?'Wallet connected':'Guest mode');
 $('#linkState').classList.toggle('live',!!state?.connected&&!busy);
 $('#dock').innerHTML=Object.entries(pages).map(([id,name])=>`<a href="#${id}" ${id===page?'aria-current="page"':''}>${icon(id)}${name}${id==='rewards'&&state?.milestones?.canClaim?'<i></i>':''}</a>`).join('');
 tools();
 const deck=$('#deck');
 deck.setAttribute('aria-busy',String(!!busy));
 if(nest)deck.innerHTML=chamber()+(state?.pet?care():setup())+missions();
 else{
  const [title,label,view]=windows[page];
  if(choosing())deck.innerHTML=chamber()+`<section class="panel detail">${chooser()}</section>`;
  else deck.innerHTML=chamber()+`<section class="panel detail"><a class="close" href="#nest">${icon('left')}Nest</a>${page==='quests'&&social?'':heading(title,label)}${view()}</section>`;
 }
 document.querySelectorAll('#deck form,#deck [data-do],.tools [data-do=sync]').forEach(el=>{
  if(busy)el.inert=true;
 });
 if(focus&&!busy)document.querySelector(`#deck [data-do="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
}
function xpText(r){
 const pet=r?.petXP??r?.petXp,ep=r?.epochXP??r?.epochXp;
 return `${number(pet)} Pet XP · ${number(ep)} Epoch XP`;
}
function celebrate(action){
 const el=$('#companion');
 if(!el||paused)return;
 el.animate([{transform:'scale(1)'},{transform:'translateY(-8%) rotate(-5deg) scale(1.05)'},{transform:'rotate(3deg)'},{transform:'none'}],{duration:540,easing:'ease-out'});
 const gifts={cuddle:14,play:8,rest:11,train:10};
 if(Object.hasOwn(gifts,action)){
  el.insertAdjacentHTML('beforeend',art(gifts[action]));
  const gift=el.querySelector('.loot');
  gift.animate([{opacity:0,transform:'translateY(40%) rotate(-12deg)'},{opacity:1,offset:.28},{opacity:1,offset:.72},{opacity:0,transform:'translateY(-65%) rotate(9deg)'}],{duration:1480,easing:'ease-in-out'}).finished.finally(()=>gift.remove());
 }
 for(let i=0;i<9;i++){
  const star=document.createElement('i');star.className='spark';el.append(star);
  const x=Math.cos(i*2.4)*160,y=Math.sin(i*2.4)*115-50;
  star.animate([{opacity:0},{opacity:1,offset:.35},{transform:`translate(${x}px,${y}px) rotate(225deg)`,opacity:0}],{duration:700,delay:i*20}).finished.finally(()=>star.remove());
 }
}

async function player(bind=false){
 const r=await fetch(bind?'/api/pet/action':'/api/pet/state',{cache:'no-store',signal:AbortSignal.timeout(14000),
  ...(bind?{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({owner:owner(),action:'bind'})}:{})});
 const data=await r.json();
 if(!r.ok||data.owner!==owner())throw Error(data.error||'Refresh Arena to check your pet.');
 return data.pet;
}
// Each request belongs to one wallet generation. A late reply cannot
// populate the next account or silently repeat a request after a timeout.
async function run(label,request,onSuccess,kind='snapshot',event='sync'){
 if(busy||!owner())return;
 const hadAura=dailyBoard(state).aura.active;
 const stamp=generation,who=owner(),current=()=>stamp===generation&&owner()===who;
 busy=label;notify('');paint();let done=false;
 try{
  const result=await request();
  if(!current())return;
  if(kind==='lookup'){if(route()==='feed')offer=result.offer;}
  else if(kind==='arena')arena=result;
  else{
   state=result;offer=null;loadError=false;
   if(!state.connected)arena=null;
   if(kind==='sync'&&state.pet?.genesisId){
    const checked=await player().catch(()=>null);
    if(!current())return;
    arena=checked;
   }
  }
  onSuccess?.(result);done=true;
 }catch(err){
  if(!current())return;
  if(err.code==='passport_required'&&kind!=='sync'){
   // Restore the owner's read-only view without retrying the denied action.
   reveal.cancel();state=arena=choice=null;
   const locked=await api.load(true).catch(()=>null);
   if(!current())return;
   state=locked;loadError=!locked;
  }else if(kind==='sync'||err.status===401){reveal.cancel();state=arena=choice=null;loadError=err.status!==401;}
  if(kind!=='lookup')offer=null;
  notify(err.code===4001?'Sign-in cancelled.':err.message||'Unable to verify this action. Refresh your passport.',true);
 }finally{
  if(current()){
   busy='';paint();
   const shown=done&&['snapshot','sync'].includes(kind)&&reveal.observe(state,{...context(),event});
   if(done&&kind==='snapshot'&&!shown){
    celebrate(state?.careReceipt?.action);
    const {aura}=dailyBoard(state);
    if(!hadAura&&aura.active)notify(($('#feedback').hidden?'':$('#feedback').textContent+' · ')+aura.name+' aura unlocked!');
   }
  }
 }
}
function refresh(force=true){
 refreshedAt=Date.now();
 return run('Syncing…',()=>api.load(force),undefined,'sync');
}
function reset(){
 reveal.cancel();cancelRound();choice=null;++generation;busy='';state=arena=offer=rank=null;selected='';form=0;draft=initialDraft();social=questTab();loadError=false;
 notify('');paint();if(owner())void refresh(false);
}
function report(label){
 return r=>notify(`${label} · ${xpText(r.receipt)}`);
}


// Nothing is submitted during the activity. Bind the original consent,
// pet and preview to this one round, then recheck before the signed write.
let round=null;
function cancelRound(){
 round?.abort();round=null;
}
async function activity(action,consent){
 if(round||busy||!access())return;
 const feed=action==='feed',ticket=offer,pet=state?.pet,stamp=generation,who=owner();
 if(feed&&(!pet||!ticket||ticket.expires<=Date.now())){
  offer=null;paint();notify('Check the contract again. The preview expired.',true);return;
 }
 if(!feed&&pet&&!pet.actions[action]?.available)return;
 const controller=new AbortController();
 round=controller;
 const id=identity()||preview();
 try{
  const done=await playActivity({action,form:id.form,rank:id.rank,name:pet?.name||id.name,
   paused,symbol:feed?ticket.symbol:null,signal:controller.signal});
  if(!done||generation!==stamp||who!==owner()||controller.signal.aborted||pet!==state?.pet)return;
  if(feed){
   if(ticket!==offer||ticket.expires<=Date.now()){
    offer=null;paint();notify('Your preview expired. Check the contract again.',true);return;
   }
   await run('Feeding…',()=>api.feed(ticket.id,consent),r=>{
    draft.reference='';report('Contract accepted')(r);
   });
  }else if(pet.actions[action].available){
   await run('Caring for your pet…',()=>api.care(action),r=>{
    rank=null;
    const quest=r.daily?.quests?.find(q=>q.id===action&&q.state==='done');
    const xp=quest?.petXp==null?'':` · ${number(quest.petXp)} Pet XP`;
    notify(`${r.pet.name} · ${action} saved on AXO.pet${xp}`);
   });
  }
 }catch(err){
  if(generation===stamp)notify('The round could not finish. Refresh your pet to check progress.',true);
 }finally{
  if(round===controller)round=null;
 }
}
let shownDay='',refreshedAt=0;
function tick(){
 if(document.hidden||round||busy||reveal.active)return;
 const now=Date.now();
 for(const t of document.querySelectorAll('time[data-countdown]'))t.textContent=remaining(Number(t.dataset.countdown),now);
 // Never discard a proof, edit, or vote when midnight passes.
 if((shownDay!==new Date(now).toISOString().slice(0,10)||state?.daily?.day&&state.daily.day<shownDay&&now-refreshedAt>60000)&&!$('main form')){
  if(state?.pet)void refresh();else paint();
  return;
 }
 if(!state?.daily||!['nest','quests'].includes(route())||$('main form')||now-refreshedAt<60000)return;
 if(state.daily.quests.some(q=>q.state==='cooldown'&&q.nextAt&&q.nextAt>state.checkedAt&&q.nextAt<=now))void refresh();
}
setInterval(tick,30000);
document.addEventListener('visibilitychange',tick);

document.addEventListener('click',ev=>{
 const el=ev.target.closest('button');
 if(!el||el.disabled)return;
 const a=el.dataset.do;
 if(a==='full'){
  void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('Fullscreen unavailable.',true));return;
 }
 if((a==='play'&&el.closest('.tools'))||a==='pause'){paused=!paused;tools();return;}
 if(busy)return;
 if(el.hasAttribute('data-rank')){const next=Number(el.dataset.rank),id=identity();rank=id&&stageInfo(id).age===stageInfo({rank:next}).age?null:next;paint();$('#deck [aria-pressed=true]')?.focus({preventScroll:true});return;}
 if(el.hasAttribute('data-index')){notify('');selected=state.projects[Number(el.dataset.index)].address;paint();return;}

 switch(a){
  case 'preview':{
   if(state?.pet)return;
   reveal.unlock();const p=preview();reveal.preview(p.form,p.rank,{paused});break;
  }
  case 'replay':if(access()){reveal.unlock();reveal.replay(state,context());}break;
  case 'left':case 'right':form=(form+(a==='left'?-1:1)+forms.length)%forms.length;paint();break;
  case 'choose':{
   if(!choosing())return;
   const i=Number(el.dataset.form),scroll=$('.detail').scrollTop;
   choice=i;rank=null;paint();$('.detail').scrollTop=scroll;
   $(`[data-form="${i}"]`)?.focus({preventScroll:true});break;
  }
  case 'return':choice=null;rank=null;paint();break;
  case 'bounce':
   if(route()==='nest'&&state?.pet?.actions?.cuddle?.available&&!preview().example)void activity('cuddle');
   else celebrate();
   break;
  case 'activate':if(access()&&state?.referrals?.canActivate)void run('Checking invitation…',api.activateReferral,report('Invitation activated'));break;
  case 'share':case 'copy':void shareInvite(a);break;
  case 'epoch':case 'market':void inspect(el);break;
  case 'wallet':void window.axoHolderSignIn();break;
  case 'connect':void run('Check your wallet…',api.connect,()=>notify('Signed in to AXO.pet.'),'sync');break;
  case 'disconnect':void run('Disconnecting…',api.disconnect,()=>{draft=initialDraft();selected='';choice=rank=null;});break;
  case 'sync':void refresh();break;
  case 'membership':void run('Checking membership…',api.membership,()=>notify('AXO membership verified.'));break;
  case 'bind':if(access())void run('Revealing…',()=>player(true),()=>notify('Your Arena fighter is linked.'),'arena');break;
  case 'queue':selected='';paint();break;
  case 'back':offer=null;paint();break;
  case 'claim':if(!access())break;reveal.unlock();void run('Claiming…',api.claim,report('Milestone claimed'));break;
  case 'play':case 'cuddle':case 'rest':case 'train':
   reveal.unlock();void activity(a);break;
 }
});
document.addEventListener('input',ev=>{
 const el=ev.target;
 if(Object.hasOwn(draft,el.name))draft[el.name]=el.value;
 if(el.name==='share'){
  const radar=el.form.elements.radar;
  radar.disabled=!el.checked;if(!el.checked)radar.checked=false;
 }
});
document.addEventListener('change',ev=>{
 if(ev.target.name==='chain'){draft.chain=ev.target.value;offer=null;paint();$('[name=chain]')?.focus({preventScroll:true});}
});

document.addEventListener('submit',ev=>{
 ev.preventDefault();
 if(busy||!owner()||!state?.connected)return;
 if(!access()&&ev.target.id!=='hatch')return;
 reveal.unlock();
 const fields=new FormData(ev.target);
 switch(ev.target.id){
  case 'choosePet':{
   if(!choosing()||choice===null||!fields.has('confirm'))return;
   const form=choice;
   void run('Saving fighter…',()=>api.chooseCharacter(state.pet.genesisId,form),r=>{
    choice=rank=null;
    if(location.hash==='#passport/character')history.replaceState(null,'','#passport');
    notify(forms[r.pet.character.form]+' is locked in. Your progress is intact.');
   },'snapshot','choice');break;
  }
  case 'hatch':
   void run('Hatching…',()=>api.hatch(fields.get('name')),r=>{
    rank=null;draft.name='';notify(r.pet?`Meet ${r.pet.name}! Your companion is ready.`:'Refresh to verify the hatch.');
   },'snapshot','hatch');break;
  case 'lookup':
   if(!state.pet||!(draft.chain==='solana'?state.solanaScout?.gate:state.scout)?.available)return;
   void run('Checking contract…',()=>api.preview(draft.chain,draft.reference.trim()),null,'lookup');break;
  case 'submitFeed':
   void activity('feed',{share:fields.has('share'),radar:fields.has('radar')});break;
  case 'vote':
   if(!selected||!fields.has('score'))return;
   void run('Saving your call…',()=>api.review(selected,Number(fields.get('score'))),r=>{
    selected='';notify(`${r.receipt.label} · ${r.receipt.heatScore}/10 recorded · ${number(r.receipt.xpAwarded)} XP`);
   });break;
  case 'proof':{
   const platform=social,postUrl=fields.get(platform)?.trim(),attested=fields.has('attest');
   void run('Verifying post…',()=>api.social({platform,postUrl,attested}),r=>{
    draft[platform]='';report('Post verified')(r);
   });break;
  }
 }
});
window.addEventListener('hashchange',()=>{
 if(reveal.active){reveal.cancel();reveal.observe(state,{silent:true});}
 cancelRound();choice=null;notify('');offer=null;selected='';rank=null;paint();
 $('#deck').focus({preventScroll:true});window.scrollTo(0,0);
});
window.addEventListener('axo:wallet-state',reset);
window.addEventListener('pagehide',()=>{cancelRound();reveal.cancel();});
window.addEventListener('pageshow',ev=>{if(ev.persisted)reset();});
$('#code').innerHTML=Array.from({length:28},(_,i)=>`<span style="left:${i*3.7}%;animation-delay:-${i*1.72}s;animation-duration:${9+i%9}s">${Array.from({length:14+i%9},(_,j)=>'AXO_01·+△'[Math.floor(i*i+j*j*1.4)%9]).join('')}</span>`).join('');
reset();
