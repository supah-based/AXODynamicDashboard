import {pets,lineageKeys,levels,level,slots,routines,exercise,previewXP,day,createPet,play,feed,intent,moves,begin} from './battle.js';
import {display,bounce} from './scene.js';
import {enter,stopArena,playing} from './arena.js';
import {portrait,crystal} from './art.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const chains={robinhood:'Robinhood',base:'Base',arc:'Arc',bsc:'BNB Chain',solana:'Solana'};
const metrics={liquidity:'Liquidity',volume1:'1h volume',price:'Price'};
const money=n=>n>0?'$'+(n<.001?Number(n.toPrecision(4)):new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:n>=1?2:5}).format(n)):'—';
const short=s=>s.slice(0,6)+'…'+s.slice(-4);
const stamp=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const ref=h=>[h.chain,h.address,h.pool].join(':');
const deep=p=>'/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:p.chain,address:p.address,pool:p.pool});
const link=(url,txt)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+txt+' ↗</a>';
const pick=(k,label,v,current)=>'<button data-'+k+'="'+esc(v)+'" aria-pressed="'+(v===current)+'">'+label+'</button>';
const embedded=window.parent!==window;
document.body.classList.toggle('embedded',embedded);$('expand').hidden=!embedded;
let s,p,chain='',key='',metric='liquidity',call='',share=false,busy=false,timer;
let tab=['battle','log','gear','passport'].includes(location.hash.slice(1))?location.hash.slice(1):'den';
let guest=createPet();
try{const local=JSON.parse(localStorage.getItem('axo-pet-preview-1'));if(local&&pets[local.species]&&Array.isArray(local.history))guest=local;}catch{}
function notice(t){$('notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',4700);}
async function api(action){
 const r=await fetch(action?'/api/pet/action':'/api/pet/state',{cache:'no-store',signal:AbortSignal.timeout(14000),
  headers:{'Content-Type':'application/json','x-axo-request':'1'},method:action?'POST':'GET',body:action&&JSON.stringify({...action,owner:s.owner})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Try refreshing.');return data;
}
function apply(next){
 if(s?.owner!==next.owner){share=false;passport=null;stopArena(false);if(tab==='live')tab='battle';}
 s=next;p=s.pet||guest;
 if(!chain)chain=s.candidates[0]?.chain||'robinhood';
 draw();
}
async function refresh(){
 try{apply(await api());}
 catch{if(s)notice('Refresh failed. Check your connection.');else apply({offline:true,now:Date.now(),candidates:[],calls:[]});}
}
function today(){return p.history.filter(h=>day(s.now)===day(h.at));}
let duelCode=/^#invite=([\w-]{24})$/.exec(location.hash)?.[1]||sessionStorage.getItem('axo-reef-room')||'';
if(duelCode)tab='battle';
let passport=null,training=false,tryLevel=10;
const lvl=()=>level(previewXP(p));
function careState(){
 const current=k=>p.routine?.[k]?.day===day(s.now);
 const fed=today().length;
 const mood=current('care')&&fed&&current('rest')?'Thriving':current('care')?'Happy':fed?'Curious':'Ready to scout';
 return '<div class="needs"><b>'+mood+'</b><span>'+fed+'/3 fed</span><span>'+(current('rest')?'Rested':'Needs rest')+'</span><span>'+(current('train')?'Trained':'Training due')+'</span></div>';
}
const look=()=>({species:p.species,gear:p.gear,level:tab==='gear'?tryLevel:lvl()});
const tier=i=>i===10?'Awakened':i>=9?'Adept':i>=6?'Pathfinder':i>=3?'Scout':'Baby';
const btn=(action,txt,cls='minor')=>'<button class="'+cls+'" data-action="'+action+'">'+txt+'</button>';
function xpBar(x){
 const l=level(x),min=levels[l-1],next=levels[l],pct=next?Math.round((x-min)/(next-min)*100):100;
 return '<div class="between"><strong>'+tier(l)+' · Lv '+l+'</strong><span>'+x+(next?' / '+next:'')+' XP</span></div><div class="meter"><i style="width:'+pct+'%"></i></div>';
}
function habitat(gear=false){
 const pet=pets[p.species],rank=gear?tryLevel:lvl();
 const xp=previewXP(p);
 return '<article class="card den" style="--glow:'+pet.color+'"><div class="between"><div><span class="kicker">'+pet.affinity+'</span><h2>'+esc(p.nickname||pet.name)+(gear?'':btn('name','Edit'))+'</h2></div><span class="tag">'+(gear?'Try on · Lv '+rank:'Play · Lv '+rank)+'</span></div>'+
 '<div class="stage solo" id="habitat">'+portrait(p.species,rank>=10?3:rank>=6?2:rank>=3?1:0)+'</div>'+
 '<div class="team">'+pets.map((x,i)=>pick('species','<img src="/pet/art/'+lineageKeys[i]+'.webp" width="72" alt="">'+x.name,i,p.species)).join('')+'</div>'+
 (gear?'<div class="growth"><div class="between"><b>Preview level</b><span>'+tier(rank)+' · Lv '+rank+'</span></div><input type="range" min="1" max="10" value="'+rank+'" id="level" aria-label="Growth preview level"><p class="small">Try any look here. Level 10 is required for NFT gear.</p></div>':
 careState()+'<div class="growth">'+xpBar(xp)+'<p class="small">'+(levels[rank]?levels[rank]-xp+' play XP to your next level':'Fully grown')+' · '+p.feeds+' feeds · '+p.wins+' duel wins</p></div><div class="care">'+
 Object.entries(routines).map(([k,label])=>'<button data-action="'+k+'" '+(p.routine?.[k]?.day===day(s.now)?'disabled':'')+'>'+label+(p.routine?.[k]?.day===day(s.now)?' ✓':' +5')+'</button>').join('')+'</div>'+
 (training?'<div class="exercise"><p>'+exercise(s.now).q+'</p>'+['pulse','guard','burst'].map(k=>pick('answer',k,k,'')).join('')+'</div>':'')+
 '<button data-nav="battle" class="go">Enter arena <span>→</span></button>')+'</article>';
}
function wardrobe(){
 return '<article class="card"><span class="kicker">Fitting room</span><h2>Wardrobe</h2><p>Preview eight slots on your 3D pet. Select a piece again to remove it. Saved looks are cosmetic in this game.</p>'+
 '<div class="closet">'+slots.map(([k,a,b],i)=>'<div><label>'+String(i+1).padStart(2,'0')+' · '+k+'</label>'+[a,b].map((x,j)=>'<button data-slot="'+k+'" data-choice="'+(j+1)+'" aria-pressed="'+(p.gear?.[k]===j+1)+'">'+x+'</button>').join('')+'</div>').join('')+'</div>'+
 '<p class="small">Fittings don’t mint or equip NFTs. '+link('https://axo.pet/hatchery?view=wardrobe','Original inventory')+'</p></article>';
}
function collection(){
 const pet=passport?.connected&&passport?.wallet===s.owner?passport.pet:null;
 const index=pet?pets.findIndex(x=>pet.lineage===x.name+' '+x.affinity):-1;
 return '<article class="card"><span class="kicker">Soulbound · Robinhood</span><h2>Pet passport</h2>'+
 (pet?'<h3>'+esc(pet.name)+' · '+esc(pet.lineage)+'</h3>'+xpBar(pet.xp)+'<p>Hatchery · '+stamp(passport.checkedAt)+' local</p>'+(index>=0?'<button class="minor" data-species="'+index+'">Use my lineage in practice →</button>':''):'<p>Connect your Hatchery wallet to check your pet’s name, lineage and verified XP.</p>')+
 '<div class="pad">'+btn(!s.owner?'wallet':'sync',pet?'Refresh Hatchery':'Connect Hatchery','go')+'</div>'+
 '<div class="plate"><a href="/pet/art/'+lineageKeys[p.species]+'.webp" target="_blank" rel="noopener"><img src="/pet/art/'+lineageKeys[p.species]+'.webp" alt="Original collection artwork"></a><div><span class="kicker">Original art · Lv 10</span><strong>'+pets[p.species].name+' '+pets[p.species].affinity+'</strong><p>Collection preview. Select a lineage to compare its art with the playable model.</p></div></div>'+
 '<div class="steps">'+levels.map((x,i)=>'<div class="'+(pet?.xp>=x?'reached':'')+'"><b>'+String(i+1).padStart(2,'0')+'</b><span>'+tier(i+1)+'</span><span>'+x+' XP</span></div>').join('')+'</div>'+
 '<p>One pet per wallet. NFT minting and gear transfers are unavailable in this preview.</p><div class="links">'+link('https://axo.pet/hatchery?view=nft','NFT details')+link('https://axo.pet/hatchery?view=wardrobe','Gear inventory')+'</div></article>';
}
function lobby(){
 const expand='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/></svg>';
 return '<div class="battles"><div class="location"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 3 6 2 15 16-3 3L5 9zM3 29l8-8m18 8-8-8m-5-1-4-4M7 17l8 8m2 0 8-8m-7-8 5-5 6-1-1 6-5 5M9 19l3-3"/></svg><strong>Moon Gate</strong><span>Daily duel</span></div>'+
  '<div class="tide"><span>Tidefall</span>'+btn('practice','Practice vs 3 bots','spar')+
  (s.owner?btn('host','Host a match'):btn('wallet','Sign in to host'))+
  (duelCode?btn(s.owner?'invite':'wallet',s.owner?'Join invite':'Sign in to join','primary'):'')+
  '</div><button class="expandFight" aria-label="Toggle fullscreen" title="Toggle fullscreen" data-action="expand">'+expand+'</button></div>';
}
async function loadPassport(){
 if(!s.owner){passport=null;return;}
 try{const r=await fetch('/api/hatchery-heat',{cache:'no-store'});passport=r.ok?await r.json():null;}catch{passport=null;}
}
function mount(){
 if(tab==='den'||tab==='gear')display($('habitat'),'solo',[look()]);
 else if(tab==='battle'){
  const b=p.battle||begin(p,s.now);
  display($('duel'),'duel',[{species:b.species,gear:p.gear,level:b.stage},{species:b.foe,level:6}],b);
  if($('duel').dataset.fallback)$('duel').innerHTML=portrait(b.species,0,'hero')+portrait(b.foe,2,'rival');
 }
}
const active=()=>s.candidates.find(c=>c.key===key);
function pantry(){
 const filtered=s.candidates.filter(c=>c.chain===chain);
 const history=today(),fed=c=>history.some(h=>c.chain===h.chain&&c.address===h.address);
 if(!filtered.find(c=>c.key===key))key=(filtered.find(c=>!fed(c))||filtered[0])?.key||'';
 const c=active(),done=c&&fed(c);
 const header='<div class="between"><h2>Feed intel</h2><button class="minor" data-action="refresh">Refresh ↻</button></div>'+
  '<p>Choose a pool. Predict how one reading will change over the next hour.</p><div class="chains">'+Object.entries(chains).map(([v,n])=>pick('chain',n,v,chain)).join('')+'</div>';
 const empty='<div class="quiet">'+crystal(0)+'<h3>'+(s.offline?'Offline training':'Waiting for a fresh pool')+'</h3><p>No eligible '+chains[chain]+' pools in the last ten minutes. Try another chain or practice in the arena.</p><button data-nav="battle">Try a battle →</button></div>';
 if(!c)return '<article class="card pantry">'+header+empty+'</article>';
 if(!c[metric])metric='price';
 return '<article class="card pantry">'+header+'<label for="pool">Pool · '+filtered.length+' available</label><select id="pool">'+filtered.map(v=>'<option value="'+esc(v.key)+'" '+(v===c?'selected':'')+'>'+esc(v.symbol)+' · '+short(v.address)+' · '+short(v.pool)+(fed(v)?' · Fed':'')+'</option>').join('')+
 '</select><div class="links">'+link(deep(c),'Open project')+link(c.explorer,'Contract')+(c.hatchery?link(c.hatchery,'Hatchery'):'')+'</div>'+
 '<div class="readings">'+Object.entries(metrics).map(([m,title],i)=>'<button aria-pressed="'+(metric===m)+'" data-metric="'+m+'" '+(c[m]?'':'disabled')+'>'+crystal(i)+'<span>'+title+'</span><b>'+money(c[m])+'</b></button>').join('')+'</div>'+
 '<div class="source">'+esc(c.provider)+' · '+stamp(c.seenAt)+' local · Pool '+short(c.pool)+'</div>'+
 '<div class="call"><h3>'+metrics[metric]+' in one hour?</h3><div class="row">'+pick('call','↗ Higher','higher',call)+pick('call','↘ Lower','lower',call)+'</div></div>'+
 (s.owner?'<label class="opt"><input type="checkbox" id="share" '+(share?'checked':'')+'> Include my call in the public Streams tally without my wallet address.</label>':'<p class="opt">Guest feeds stay on this device. Verify a wallet to share new calls in Streams.</p>')+
 '<button class="go" data-action="feed" '+(!call||done||history.length>=3?'disabled':'')+'>'+(history.length>=3?'Daily feeds complete':done?'Already fed this token':'Feed '+pets[p.species].name)+' <span>'+history.length+'/3 today</span></button><p class="small">One feed per token daily · Resets 00:00 UTC</p></article>';
}
function fighter(kind,name,hp,tag){
 const you=tag==='hero',c=you?'#bafa53':'#ff9670';
 return '<div class="fighter '+tag+'" style="--glow:'+c+'"><div class="insignia"><img alt="" src="/pet/art/'+lineageKeys[kind]+'.webp"></div>'+
 '<div class="rail"><div><h3>'+esc(name)+'</h3><span>'+(you?'You':'Rival')+'</span><b>'+hp+' HP</b></div>'+
 '<div class="life" role="meter" aria-label="'+esc(name)+' health" aria-valuenow="'+hp+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+hp+'%"></i></div></div></div>';
}
const report=m=>'Turn '+m.turn+' · '+esc(m.move)+' dealt '+m.dealt+' · '+esc(m.enemy)+' · '+(m.delta>0?'+':'')+m.delta+' HP';
function arena(){
 const b=p.battle||begin(p,s.now),op=intent(b),ready=!p.battle||b.result;
 const intro=ready?b.result?b.result==='won'?'Victory in '+(b.turn-1)+' turns':b.hp?'Time up · 12 turns':'Knocked out':'Daily duel':'Turn '+b.turn+' / 12';
 const info=ready?b.result?b.name+' · '+p.wins+' wins in '+p.played+' duels':'Defeat '+b.name+' in 12 turns. You strike first.':
  '<strong>'+op.name+'</strong> incoming · '+op.damage+' damage'+(op.shield?' · Blocks '+op.shield:'');
 const deck=moves(b).map(([move,name,txt,on],i)=>{
  const desc=move==='skill'?pets[b.species].skill:txt.split(' · ')[0];
  return '<button data-move="'+move+'" '+(on?'':'disabled')+' aria-keyshortcuts="'+(i+1)+'"><i class="ability"></i>'+
   '<span><strong>'+name+'</strong><span>'+desc+'</span><small>'+(move==='guard'&&!on?'On cooldown':['+1 energy','+2 energy','−2 energy','−4 energy'][i])+'</small></span><kbd>'+(i+1)+'</kbd></button>';
 }).join('');
 const hp=ready?'':'<div class="charge"><span>Energy <b>'+b.power+'/4</b></span><div>'+[1,2,3,4].map(i=>'<i class="'+(b.power>=i?'lit':'')+'"></i>').join('')+'</div></div>';
 return '<article class="card arena"><div class="pit">'+
  '<div class="stage duel" id="duel" aria-hidden="true"></div>'+
  '<div class="fighters">'+fighter(b.species,p.nickname||pets[b.species].name,b.hp,'hero')+fighter(b.foe,b.name,b.enemy,'rival')+'</div>'+
  '<div class="recap" aria-hidden="true"></div>'+
  '<div class="fieldHUD '+(ready?'ready':'')+'"><div class="battleInfo" aria-live="polite"><h2>'+intro+'</h2><p>'+info+'</p></div>'+
  (ready?'<button class="start" data-action="begin">'+(b.result?'Battle again':'Start battle')+' <span>→</span></button>':hp)+'</div></div>'+
  (ready?'':'<div class="moves">'+deck+'</div>')+
  '<details><summary>Duel rules'+(b.log.length?' &amp; turn history':'')+' <span>'+p.wins+' wins · '+p.played+' played</span></summary>'+
  '<p>Both pets start at 100 HP. Guard needs a turn to recharge. Watch the incoming attack before spending energy. Outfits and growth are cosmetic. The rival changes daily at 00:00 UTC.</p>'+
  b.log.map(m=>'<p>'+report(m)+'</p>').join('')+'</details></article>';
}
function feedback(move,previous){
 const log=p.battle.log[0],root=$('content'),arena=root.querySelector('.arena');
 if(!arena||!log)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const card=arena.querySelector('.recap');
 card.innerHTML='<span class="hit hero">'+(log.delta===0?(move==='guard'?'Blocked':'Even'):(log.delta>0?'+':'')+log.delta)+'</span>'+
  '<span class="hit rival">'+(log.dealt?'−'+log.dealt:'Blocked')+'</span>';
 if(move==='guard')card.querySelector('.rival').remove();
 if(!p.battle.enemy&&!log.delta)card.querySelector('.hero').remove();
 const buttons=[...arena.querySelectorAll('button:enabled')];
 buttons.forEach(el=>{el.disabled=true;el.classList.add('resolving');});
 arena.classList.add('inMotion');
 if(!reduce){
  const cue=arena.querySelector('.battleInfo'),next=cue.innerHTML;
  cue.innerHTML='<h2>'+esc(previous.label)+'</h2><p>'+(p.battle.enemy?'Counter · '+esc(log.enemy):'Final hit')+'</p>';
  const pause=(tag,from,to,ms)=>{
   const bar=arena.querySelector('.'+tag+' .life i'),label=arena.querySelector('.'+tag+' b');
   if(from===to)return;
   bar.style.width=from+'%';label.textContent=from+' HP';
   setTimeout(()=>{bar.style.width=to+'%';label.textContent=to+' HP';},ms);
  };
  pause('hero',previous.hp,p.battle.hp,956);
  pause('rival',previous.enemy,p.battle.enemy,move==='burst'?555:440);
  setTimeout(()=>{cue.innerHTML=next;},1180);
 }
 setTimeout(()=>{
  arena.classList.remove('inMotion');card.replaceChildren();
  buttons.forEach(el=>{el.disabled=false;el.classList.remove('resolving');});
 },reduce?360:1270);
}
function calls(){
 return '<article class="card"><div class="between"><h3>Community calls</h3><span class="tag">24h</span></div><p>Opt-in wallet calls, grouped by pool, metric and UTC hour. These don’t change trading scores.</p>'+
 (s.calls.slice(0,8).map(c=>'<div class="entry"><div>'+link(deep(c),esc(c.symbol))+' · '+chains[c.chain]+'<p>'+metrics[c.metric]+' · '+new Date(c.hour).toISOString().slice(11,16)+' UTC</p></div><div><b>↑ '+c.higher+' &nbsp; ↓ '+c.lower+'</b><p>'+c.matched+' matched · '+c.missed+' missed · '+c.flat+' flat · '+c.missing+' missing</p></div></div>').join('')||'<p class="empty">No public calls in the last day.</p>')+'</article>';
}
function journal(){
 const count=result=>p.history.filter(h=>h.result===result).length;
 return '<article class="card"><div class="between"><h2>My readings</h2><button class="minor" data-action="refresh">Refresh ↻</button></div><p>'+(s.owner?'Same pool, first reading 60–70 minutes later. Missing data stays ungraded.':'Private practice log. Sign in for automatic one-hour reviews.')+'</p>'+
 '<div class="tally"><b>'+count('matched')+' matched</b><b>'+count('missed')+' missed</b><b>'+count('flat')+' flat</b><b>'+count('missing')+' missing</b></div>'+
 (p.history.map((h,i)=>'<div class="entry"><div>'+link(deep(h),esc(h.symbol))+' · '+chains[h.chain]+' · '+esc(h.call)+'<p>'+metrics[h.metric]+' '+money(h.value)+' · '+new Date(h.at).toLocaleString()+'</p></div><div><b>'+(h.result?esc(h.result)+(h.mark?' · '+money(h.mark):''):s.owner?'Review from '+stamp(h.at+3600000):'Practice')+'</b>'+(h.share?'<button class="minor" data-hide="'+i+'">Unshare</button>':'')+'</div></div>').join('')||'<div class="quiet"><h3>Feed your pet to start a log.</h3><button data-nav="den">Choose a pool →</button></div>')+'</article>';
}
function draw(){
 $('content').setAttribute('aria-busy','false');
 document.body.classList.toggle('inArena',tab==='live'||tab==='battle');
 $('expand').href=tab==='battle'?'/pet/#battle':'/pet/';
 $('account').innerHTML=s.owner?'<span class="tag">'+short(s.owner)+' · Saved</span>':'<span>Guest · Device only</span> <button class="minor" data-action="wallet">Sign in ↗</button>';
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.nav===(tab==='live'?'battle':tab))));
 const stage=tab==='battle'&&$('duel');
 $('content').innerHTML=tab==='live'?'<div id="reef"></div>':tab==='battle'?lobby()+arena():tab==='log'?'<div class="layout">'+journal()+calls()+'</div>':'<div class="layout">'+habitat(tab==='gear')+(tab==='gear'?wardrobe():tab==='passport'?collection():pantry())+'</div>';
 if(stage)$('duel').replaceWith(stage);
 mount();
}
async function update(d){
 if(s.owner)apply(await api(d));
 else{
  if(d.action==='feed'){
   if(Date.now()-active().seenAt>600000)throw Error('Refresh to use a current pool.');
   feed(guest,active(),{...d,share:false},Date.now());
  }else play(guest,d,Date.now());
  try{localStorage.setItem('axo-pet-preview-1',JSON.stringify(guest));}catch{notice('Device storage unavailable. Keep this tab open.');}
  s.now=Date.now();draw();
 }
}
const content=$('content');
function restoreScreen(){
 content.classList.remove('wide');
 if(document.fullscreenElement===content)document.exitFullscreen().catch(()=>{});
}
async function toggleScreen(){
 if(content.classList.contains('wide')||document.fullscreenElement===content){restoreScreen();return;}
 if(document.fullscreenEnabled){
  try{await content.requestFullscreen();return;}catch{}
 }
 content.classList.add('wide');
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&content.classList.contains('wide'))restoreScreen();
 if(tab!=='battle'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!['1','2','3','4'].includes(e.key)||e.target.matches('input,textarea,select'))return;
 const button=content.querySelectorAll('[data-move]')[Number(e.key)-1];
 if(button&&!button.disabled){e.preventDefault();button.click();}
});
async function click(d){
 if(d.action==='expand')return toggleScreen();
 if(d.nav){
  if(tab==='live'){
   stopArena();duelCode='';sessionStorage.removeItem('axo-reef-room');
   if(location.hash.startsWith('#invite='))history.replaceState(null,'',location.pathname);
  }
  if(d.nav!=='battle')restoreScreen();
  tab=d.nav;training=false;
  if(tab==='passport')await loadPassport();
  draw();if(tab==='log'||tab==='den'||tab==='battle')await refresh();return;
 }
 if(d.action==='name'){
  const dlg=$('rename'),field=$('nickname');field.value=p.nickname||pets[p.species].name;
  dlg.showModal();field.select();return;
 }
 if(d.action==='sync'){
  if(!embedded){location.assign('/?view=compact-intel&stream=home&room=pet#passport');return;}
  if(passport?.connected)await parent.AxoHatcheryHeat?.refresh(true);
  else await parent.AxoHatcheryHeat?.connect();
  await loadPassport();draw();
  if(!passport?.pet)notice('Pet unverified. Complete Hatchery sign-in and hatch a pet first.');
  return;
 }
 if(['practice','host','invite'].includes(d.action)){
  tab='live';draw();enter(p,d.action==='invite'?duelCode:'',d.action==='practice');return;
 }
 if(d.slot){
  const choice=p.gear?.[d.slot]===+d.choice?0:+d.choice;
  await update({action:'gear',slot:d.slot,choice});bounce();return;
 }
 if(d.action==='train'){training=!training;draw();return;}
 if(d.answer||Object.hasOwn(routines,d.action)){
  if(d.answer&&d.answer!==exercise(s.now).answer){notice('Try again. Think about your energy and the incoming hit.');return;}
  training=false;await update({action:d.answer?'train':d.action,answer:d.answer});bounce();notice('+5 play XP · Come back tomorrow.');return;
 }
 if(d.chain){chain=d.chain;key='';call='';draw();return;}
 if(d.metric){metric=d.metric;call='';draw();return;}
 if(d.call){call=d.call;draw();return;}
 if(d.species!==undefined){await update({action:'select',species:+d.species});bounce();return;}
 if(d.action==='wallet'){
  if(embedded&&typeof parent.axoHolderSignIn==='function'){await parent.axoHolderSignIn();await refresh();}
  else location.assign('/?view=compact-intel&stream=home&room=pet'+(duelCode?'#invite='+duelCode:''));
  return;
 }
 if(d.action==='refresh')return refresh();
 if(d.action==='feed'){
  const c=active(),name=p.nickname||pets[p.species].name;
  await update({action:'feed',key:c.key,seenAt:c.seenAt,metric,call,share});
  key='';share=false;call='';draw();bounce();notice(name+' gained 20 play XP · '+c.symbol+' is in your scout log.');return;
 }
 if(d.action==='begin')return update({action:'begin'});
 if(d.move){
  const previous={hp:p.battle.hp,enemy:p.battle.enemy,label:moves(p.battle).find(([key])=>key===d.move)[1]};
  await update({action:'move',move:d.move,number:p.battle.number,turn:p.battle.turn});
  bounce();feedback(d.move,previous);return;
 }
 if(d.hide!==undefined){const h=p.history[+d.hide];await update({action:'unshare',at:h.at,key:ref(h)});}
}
$('naming').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 busy=true;
 try{await update({action:'name',name:$('nickname').value});$('rename').close();}
 catch(e){$('name-error').textContent=e.message;}finally{busy=false;}
};
$('cancel').onclick=()=>$('rename').close();
document.addEventListener('change',e=>{
 if(e.target.id==='level'){tryLevel=Number(e.target.value);draw();}
 if(e.target.id==='pool'){key=e.target.value;call='';draw();}
 if(e.target.id==='share')share=e.target.checked;
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||busy||!s)return;busy=true;
 try{await click(b.dataset);}
 catch(err){notice(err.message);if(s.owner)await refresh();}
 finally{busy=false;}
});
if(embedded){
 new ResizeObserver(()=>parent.postMessage({kind:'axo-pet-height',height:Math.ceil(document.body.getBoundingClientRect().height)+8},location.origin)).observe(document.body);
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data==='axo-pet-wallet'&&!busy&&!playing())refresh();});
}
window.addEventListener('pageshow',e=>{if(e.persisted&&!busy&&!playing())refresh();});
await refresh();
