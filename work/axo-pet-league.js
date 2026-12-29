import {portraitPath,forms} from './battle.js';
import './radar.js';
const fox=`<svg class="foxMark" viewBox="0 0 80 80" aria-hidden="true"><path fill="#fe9844" d="M4 5 31 21 40 20 49 21 76 5 70 41 78 54 40 77 2 54 10 41Z"/><path fill="#ffdd99" d="M4 51 24 48 40 67 56 48 76 51 40 77Z"/><path fill="#452039" d="M13 18 26 26 15 34ZM67 18 54 26 65 34ZM17 39 31 43 29 49 24 49ZM63 39 49 43 51 49 56 49ZM33 61 47 61 40 69Z"/></svg>`;
const num=n=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(n);
const date=t=>new Date(t).toLocaleDateString('en-GB',{month:'short',day:'numeric',timeZone:'UTC'});
const time=t=>new Date(t).toISOString().slice(11,16)+' UTC';
const xp=n=>Number.isSafeInteger(n)?'+'+n:'—';
const pct=(n,d)=>((n/d-1)*100).toFixed(1)+'%';
const badge=points=>points>=60?'Pathfinder':points>=30?'Tracker':points>=10?'Ranger':'Explorer';
const streamRoom=(room,params={})=>'/?'+new URLSearchParams({view:'compact-intel',stream:'home',room,...params});
const openStreams='target="_blank" rel="noopener noreferrer"';
function communityStrip(owner){
 return `<section class="scoutBridge" aria-label="AXO Streams">
  <svg aria-hidden="true" viewBox="0 0 64 68" width="50" height="54">
   <path fill="#073c52" stroke="#52ead5" stroke-width="2" d="M32 2 60 17 58 47 32 65 6 47 4 17Z"/>
   <path fill="#2a86a1" d="M32 6 56 19 32 33 8 19Z"/><path fill="#1e6783" d="M8 19 32 33 32 60 10 45Z"/>
   <path fill="#9be93a" d="m32 12 6 14 12 5-12 5-6 15-6-15-12-5 12-5Z"/>
   <path fill="#f3ffb2" d="m32 12 6 14-6 5-6 5-12-5 12-5Z"/>
   <path fill="#fff" d="m48 9 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
  </svg>
  <div class="scoutRep" role="status"><strong>Scout reputation</strong>
   <small>${owner?'Checking your scout record…':'Sign in to track your discoveries and earn badges.'}</small></div>
  <div class="scoutRoutes">
   <a href="${streamRoom('today')}" ${openStreams}>AXO Today</a>
   <a href="${streamRoom('scout')}" ${openStreams}>${owner?'My profile':'Profile'}</a>
   <a href="${streamRoom('alpha')}" ${openStreams}>Alpha Feed ↗</a>
  </div>
 </section>`;
}
// Public research is a separate choice from a temporary, anonymous radar share.
// The receipt ID stays here. Only the token and chain preselect the composer.
export const researchSlot=(r,esc)=>`<div class="scoutResearch" data-research-slot="${esc(r.id)}" hidden></div>`;
let pending;
export async function mountCommunity(owner,esc){
 pending?.abort();
 const rep=document.querySelector('.scoutRep'),slots=[...document.querySelectorAll('[data-research-slot]')];
 if(!owner||!rep&&!slots.length)return;
 for(const slot of slots){slot.hidden=true;slot.replaceChildren();}
 if(rep)rep.innerHTML='<strong>Scout reputation</strong><small>Checking your scout record…</small>';
 const request=pending=new AbortController();
 const timer=setTimeout(()=>request.abort(),7500);
 try{
  const res=await fetch('/api/pet/community?summary=1',{cache:'no-store',signal:request.signal});
  if(!res.ok)throw Error();
  const {mine,eligible,owner:current}=await res.json();
  if(current!==owner||!mine||!Array.isArray(eligible))throw Error();
  if(request!==pending)return;
  if(rep?.isConnected){
   const stats=mine.stats;
   const highlights=[mine.name,mine.public?'Public':'Private',stats.finds+' '+(stats.finds===1?'find':'finds'),stats.sustained+' sustained'].filter(Boolean);
   const award=mine.badges.at(-1);
   rep.innerHTML=`<strong><b>${esc(mine.rep)}</b> reputation${award?' · '+esc(award):''}</strong>
    <small>${esc(highlights.join(' · '))}</small>`;
  }
  for(const slot of slots){
   const r=eligible.find(item=>item.id===slot.dataset.researchSlot);
   if(!slot.isConnected||!r)continue;
   if(r.reason){
    slot.innerHTML=`<small>Alpha Feed · ${esc(r.reason)}</small>`;
    slot.hidden=false;
    continue;
   }
   const url=streamRoom('alpha',{compose:'1',chain:r.chain,address:r.address});
   slot.innerHTML=`<a href="${esc(url)}" ${openStreams}>Share research ↗</a><small>Review before posting to the Alpha Feed.</small>`;
   slot.hidden=false;
  }
 }catch{
  if(rep?.isConnected&&request===pending)rep.querySelector('small').textContent='Record unavailable. Refresh to try again.';
 }finally{clearTimeout(timer);if(request===pending)pending=null;}
}
function trail(h,owner,esc,chains){
 const done=h?.done,active=h&&!h.expired&&!done;
 const moves=h?.moves||[],hits=moves.filter(x=>x.best===x.pick).length;
 const track=`<div class="foxTrail" aria-label="${hits} correct of three">${[0,1,2].map(i=>`<i class="${moves[i]?moves[i].best===moves[i].pick?'hit':'miss':active&&moves.length===i?'live':''}">${moves[i]?moves[i].best===moves[i].pick?'✓':'×':i+1}</i>`).join('')}</div>`;
 const title=done?(hits===3?'Fox caught!':'Trail complete'):active?h.clue.label:h?.expired?'The trail went cold':'Track the fox';
 const last=moves.at(-1),summary=last?`<span class="foxLast" role="status">${last.best===last.pick?'✓ Found it':'Missed'} · ${esc(h.pools[last.best].symbol)} was the trail.</span>`:'';
 const choice=(p,i)=>`<button data-fox="${i}" data-id="${h.id}" data-step="${moves.length}"><small>${String.fromCharCode(65+i)} · ${esc(p.address.slice(0,5))}…${esc(p.address.slice(-3))}</small><strong>${esc(p.symbol)}</strong>
   <span>${h.clue.metric==='liquidity'?'Liquidity':'1h volume'} <b>$${num(h.clue.metric==='liquidity'?p.liquidity:p.volume1)}</b></span>
   ${h.clue.metric==='turnover'?`<span>Liquidity <b>$${num(p.liquidity)}</b></span>`:''}</button>`;
 return `<article class="leagueBlock foxGame" id="foxGame"><div class="leagueTop"><small>Daily quest &nbsp; / &nbsp; Fox Hunt</small>${track}</div>
  <div class="foxLead">${fox}<div><h2 tabindex="-1">${title}</h2><p>${done?'+'+hits+' league points · Next hunt at 00:00 UTC':active?h.clue.question:'Read three live pool clues in three minutes. Each hit earns one league point.'}</p></div></div>
  ${active?`<div class="foxPicks">${h.pools.map(choice).join('')}</div>
    <div class="foxMeta"><span>${chains[h.pools[0].chain]} · ${time(Math.min(...h.pools.map(p=>p.seenAt)))}</span><b data-hunt-until="${h.expires}"></b></div>${summary}`:
  done?`${summary}<button data-nav="log">Train in Scout Rush →</button>`:
  `<button data-fox="start">${!owner?'Sign in to play':h?.expired?'Start a fresh trail':'Start Fox Hunt'} →</button>`}</article>`;
}
function standings(league,esc){
 return `<article class="leagueBlock"><div class="leagueTop"><h2>Weekly standings</h2><small>${league.total} scouts</small></div>
 <div class="leagueRows">${league.leaders.map(r=>`<div class="leagueRank ${r.me?'mine':''}"><b>#${r.rank}</b>
  <img src="${portraitPath(0,{form:r.form})}" alt="${forms[r.form]}">
  <div><strong>${esc(r.alias)}${r.me?' · You':''}</strong><small>${r.finds} find${r.finds===1?'':'s'} · ${r.calls} call${r.calls===1?'':'s'} · ${r.trails} clue${r.trails===1?'':'s'}</small></div><b>${r.points} pts</b></div>`).join('')||'<p>Be first on the board. Solve a clue or feed your pet a new project.</p>'}</div>
 <details><summary>How to score</summary><p>Earn 2 points per new contract or mint with a positive Pet XP receipt, up to three distinct finds daily and once per token per week. After one hour, add 3 if hourly volume grew at least 25% and liquidity held at least 90% of its initial value and $10K.</p>
 <p>Each correct one-hour forecast or Fox Hunt clue adds 1 point, up to three of each daily. Ties use sustained discoveries, then total finds. Matching scores share rank. Resets Monday at 00:00 UTC.</p></details></article>`;
}
function journal(mine,esc,chains,deep){
 return `<article class="leagueBlock"><div class="leagueTop"><h2>My discoveries</h2><button data-action="refresh">Refresh ↻</button></div>
  ${mine?.discoveries.map(r=>{
    const verdict=r.closed==='sustained'?'Sustained · +3 pts':r.closed==='reviewed'?'Reviewed':r.closed==='missing'?'Reading unavailable':r.closed==='excluded'?'Risk flag':r.base?'Check from '+time(Math.max(r.at,r.base.seenAt)+3600000):'Waiting for pool';
    return `<div class="leagueFind"><div class="leagueTop"><a href="${esc(deep(r))}" target="_blank" rel="noopener">${esc(r.symbol||r.address.slice(0,8))} · ${chains[r.chain]} ↗</a><small>${verdict}</small></div>
     <b>${xp(r.petXP)} Pet XP &nbsp; ${xp(r.epochXP)} Epoch XP</b>
     <small>${esc(r.epoch||'Epoch unavailable')} · ${date(r.at)} ${time(r.at)}</small>
     ${r.after?`<small>1h volume Δ ${pct(r.after.volume1,r.base.volume1)} · Liquidity Δ ${pct(r.after.liquidity,r.base.liquidity)}</small>`:''}${researchSlot(r,esc)}</div>`;
  }).join('')||'<p>Your first qualifying AXO.pet feed will appear here with its receipt and a one-hour market check.</p>'}
  <p>Only AXO.pet awards native XP. A dash means the Hatchery didn’t report an amount. See Scout log for all submissions.</p></article>`;
}
export function leagueScreen({s,p,esc,chains,deep,name}){
 const l=s.league;
 if(!l)return '<div class="layout"><button data-action="refresh">League offline · Retry</button></div>';
 const m=l.mine,r=m?.row;
 return `<section class="leagueWrap">
 <section class="leagueHero">
 <div><small>Weekly season &nbsp; / &nbsp; ${date(l.start)} – ${date(l.end-1)} UTC</small>
 <h1>Scout <em>League</em></h1>
 <div class="leaguePlayer"><img src="${portraitPath(p.species,p.gear)}" alt=""><div><strong>${esc(name)} · ${badge(r?.points||0)}</strong><small>${esc(r?.alias||'Unranked')} &nbsp; ${r?.rank?'#'+r.rank:''} &nbsp; ${r?.points||0} pts</small></div></div>
 <div class="leagueActions"><button data-action="pickScout">Scout a project ↗</button><button data-nav="log">Scout Rush</button></div></div>
 </section>
 ${communityStrip(s.owner)}
 <div class="leagueGrid">
  ${trail(m?.hunt,s.owner,esc,chains)}
  <article class="leagueBlock leagueQuests"><div class="leagueTop"><h2>Daily missions</h2><small>00:00 UTC</small></div>
  <button data-action="pickScout"><i>01</i><span>Discover a token<small>Feed a contract or mint · AXO.pet XP</small></span><b>${m?.today||0}/3</b></button>
  <button data-action="pickScout"><i>02</i><span>Call the move<small>Correct 1h forecasts · League points</small></span><b>${m?.forecast||0}/3</b></button>
  <button data-nav="log"><i>03</i><span>Challenge a rival<small>Scout Rush · Open Rewards after a duel</small></span><b>→</b></button></article>
 </div>
 <axo-alpha-radar in-league></axo-alpha-radar>
 <div class="leagueGrid">${journal(m,esc,chains,deep)}${standings(l,esc)}</div>
 </section>`;
}
export function mountLeague(offset){
 const timer=document.querySelector('[data-hunt-until]');
 if(!timer)return;
 function step(){
  if(!timer.isConnected)return;
  const seconds=Math.max(0,Math.ceil((Number(timer.dataset.huntUntil)-Date.now()-offset)/1000));
  timer.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' left';
  if(seconds>0)setTimeout(step,500);
  else{
   document.querySelectorAll('.foxPicks button').forEach(b=>b.disabled=true);
   timer.innerHTML='<button data-action="refresh">Time up · Refresh</button>';
  }
 }
 step();
}
