import {forms,portraitPath} from './battle.js';
const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const cycle=icon('M20 6v5h-5M4 18v-5h5M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3');
const close=icon('M6 6l12 12M6 18 18 6');
const crown=icon('M3 5l5 4 4-6 4 6 5-4-2 11H5L3 5zm3 15h12');
const date=t=>new Date(t).toLocaleDateString('en-GB',{month:'short',day:'numeric',timeZone:'UTC'});
const number=n=>n.toLocaleString('en-US');
const accuracy=p=>Math.round(100*p.correct/(3*p.games))+'%';
const face=p=>`<img src="${portraitPath(0,{form:p.form})}" alt="${forms[p.form]}" draggable="false">`;
const tabName={weekly:'This week',career:'All time'};
function podium(rows,esc){
 return `<ol class="scoutPodium" aria-label="Leading scouts" data-seats="${Math.min(rows.length,3)}">${rows.slice(0,3).map(p=>`
  <li class="place${Math.min(p.rank,3)}">
   <div class="scoutHalo">${face(p)}<b>${p.rank===1?crown:''}#${p.rank}</b></div>
   <div class="scoutPlinth"><strong>${esc(p.alias)}</strong><span>${number(p.points)} <small>pts</small></span></div>
  </li>`).join('')}</ol>`;
}
function row(p,esc){
 return `<tr class="${p.me?'myScout':''}"><td>${p.rank}</td>
  <th scope="row">${face(p)}<span>${esc(p.alias)}${p.me?'<em>You</em>':''}</span></th>
  <td>${number(p.games)}</td><td>${number(p.wins)}</td><td>${accuracy(p)}</td>
  <td>${number(p.points)}</td></tr>`;
}
function table(group,esc){
 const pin=group.mine&&!group.rows.some(p=>p.me);
 return `<table aria-label="Scout standings"><thead><tr><th>#</th><th>Scout</th><th>Duels</th><th>Wins</th>
  <th><span>Accuracy</span><abbr title="Accuracy">Acc.</abbr></th><th>Pts</th></tr></thead>
  <tbody>${group.rows.map(p=>row(p,esc)).join('')}</tbody>
  ${pin?`<tfoot>${row(group.mine,esc)}</tfoot>`:''}</table>`;
}

export function openRanks({esc}){
 if(document.getElementById('scoutRanks'))return;
 const dlg=document.createElement('dialog');
 dlg.id='scoutRanks';dlg.setAttribute('aria-labelledby','scoutRanksTitle');
 dlg.innerHTML=`<div class="scoutTop">
  <div><small>Scout Rush &nbsp; / &nbsp; Leaderboard</small><h2 id="scoutRanksTitle">Top <em>Scouts</em></h2></div>
  <button type="button" class="scoutReload" aria-label="Refresh standings" title="Refresh">${cycle}</button>
  <button type="button" class="scoutClose" aria-label="Close leaderboard" autofocus>${close}</button></div>
  <div class="scoutFilter"><div role="group" aria-label="Rank period">
   ${Object.entries(tabName).map(([id,label])=>`<button type="button" data-period="${id}" aria-pressed="${id==='weekly'}">${label}</button>`).join('')}
  </div><span class="scoutDate"></span></div>
  <div class="scoutBody"></div>
  <div class="scoutFoot"><div class="scoutPersonal"></div>
   <span role="status" class="scoutRefreshLabel"></span></div>`;
 const find=selector=>dlg.querySelector(selector);
 const body=find('.scoutBody'),refresh=find('.scoutReload'),status=find('.scoutRefreshLabel');
 let selected='weekly',data;
 const lifetime= new AbortController();
 function paint(){
  for(const tab of dlg.querySelectorAll('[data-period]'))tab.setAttribute('aria-pressed',String(tab.dataset.period===selected));
  if(!data)return;
  const group=data[selected],weekly=selected==='weekly';
  find('.scoutDate').textContent=weekly?date(data.weekStart)+' – '+date(data.weekEnd-1)+' UTC':'Career standings';
  const position=group.mine?.rank;
  find('.scoutPersonal').textContent=data.played===null?'Sign in to track your rank':
   (position?'You · #'+number(position):'Unranked')+'   /   '+data.played+' of '+data.dailyLimit+' rivals today';
  const note=weekly?'Weeks start Monday at 00:00 UTC.':'Includes earlier duels from before weekly rankings began.';
  const caption=group.total>group.rows.length?'Top '+group.rows.length+' of '+number(group.total):
   number(group.total)+' scout'+(group.total===1?'':'s');
  body.innerHTML=`${group.rows.length?podium(group.rows,esc):`<div class="scoutVacant">
   ${crown}<h3>${weekly?'The week is wide open':'The first spot is open'}</h3>
   <p>Finish a Scout Rush duel with a friend. Both scouts need to answer at least two rounds.</p></div>`}
   <div class="scoutGuide"><small>${caption}</small>
   <details><summary>How scoring works</summary>
   <p>Each correct read earns 1 point. A win adds 1 more. Your first ${data.dailyLimit} different rivals each UTC day count. Other games can still earn play XP.</p>
   <p>Accuracy counts all three rounds per ranked duel. It breaks point ties, followed by wins. Matching scores share a place. ${note}</p>
   <p>Scouts appear under random call signs. Your wallet address stays private.</p></details></div>
   ${group.rows.length?table(group,esc):''}`;
  body.scrollTop=0;
 }
 async function load(){
  if(refresh.disabled)return;
  refresh.disabled=true;body.setAttribute('aria-busy','true');
  status.textContent='Refreshing…';
  if(!data)body.innerHTML='<div class="scoutVacant"><p>Loading standings…</p></div>';
  try{
   const res=await fetch('/api/pet/ranks',{cache:'no-store',signal:AbortSignal.any([lifetime.signal,AbortSignal.timeout(10000)])});
   if(!res.ok)throw Error();
   const next=await res.json();
   if(!Array.isArray(next.weekly?.rows)||!Array.isArray(next.career?.rows)||!Number.isFinite(next.now))throw Error();
   if(!dlg.open)return;
   data=next;paint();
   status.textContent='As of '+new Date(data.now).toISOString().slice(11,16)+' UTC';
  }catch{
   if(!dlg.open)return;
   status.textContent=data?'Refresh failed · Showing previous results':'Standings unavailable';
   if(!data)body.innerHTML='<div class="scoutVacant"><h3>Can’t reach the standings</h3><button type="button" data-retry>Try again</button></div>';
  }finally{body.removeAttribute('aria-busy');refresh.disabled=false;}
 }
 dlg.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(btn?.classList.contains('scoutClose'))dlg.close();
  if(btn===refresh||btn?.hasAttribute('data-retry'))load();
  if(btn?.dataset.period){selected=btn.dataset.period;paint();}
 });
 dlg.addEventListener('close',()=>{lifetime.abort();dlg.remove();},{once:true});
 document.body.append(dlg);dlg.showModal();load();
}
