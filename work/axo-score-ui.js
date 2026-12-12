function axoScoreSnapshot(input){
 return window.AxoMarkets?.facts(input)??axoRowModel(input);
}
function axoScoreData(input,m=axoScoreSnapshot(input)){
 const p=m.p,r=m.riskState||axoRiskState(p),d=axoRiskCache.get(p.id);
 const exact=d?.chain===p.chain&&axoRowEq(d.address,p.address,p.chain)&&d.source==='GoPlus';
 const h=m.h,trend=watchOverviewTrend(p,h);
 const risk={...r,checks:exact?d.checks:[],verification:exact?d.verification:null};
 // A restriction observed by the desk must also cap the project and Discovery score.
 if(m.row?.risk?.excluded||m.row?.execution?.status==='restriction')risk.excluded=true;
 else if(m.blocked)risk.status='warning';
 return AxoScore.evaluate({...p,seenAt:m.seen,observationStatus:m.fresh?p.observationStatus:'stale'},{
  risk,technical:window.axoTechnicalData?.get(axoContractKey(p)+':'+(p.chain==='solana'?p.pair:String(p.pair).toLowerCase()))||null,
  holders:h,trend:trend?{...trend,status:'available'}:{},narrative:window.axoScoreNarrative?.(p)??{}
 });
}

// One visible number, one independent 0–100 arc. Missing evidence is distinct from a measured zero.
window.AxoScoreRing=(()=>{
 let active=null,pinned=false,tip=null,nextExpiry=Infinity;
 const target=e=>e.target.closest?.('[data-mq-score]');
 function render(m,full=false,s=axoScoreData(m.p,m)){
  const {p,blocked}=m,reading=window.AxoMarkets?.conviction(m);
  const number=s.score??'—',value=reading?.value??null;
  const key=window.AxoTradingDesk?.poolKey(p)??p.id;
  const basis=reading?.label||(blocked?'Withheld due to a risk flag':'No fresh setup for this pool');
  const label='AXO score '+(s.score===null?'unavailable':number+' out of 100')+'. Conviction '+
   (value===null?'unavailable':value+' out of 100')+'. '+(full?'Toggle score breakdown.':'Show score details.');
  const times=[reading?.until,s.at&&s.at+(m.deskObservation||p.provider!=='GeckoTerminal'?180001:900001)];
  for(const item of s.rows)if(item.known){
   if(['security','holders'].includes(item.id))times.push(item.at+300001);
   if(item.id==='narrative')times.push(item.at+900001);
  }
  const at=Date.now(),until=Math.min(...times.filter(t=>t>at));
  nextExpiry=Math.min(nextExpiry,until);
  return '<button type="button" class="ax-score-ring'+(full?' axo-score-badge" data-axo-score-open':'"')+
   ' data-mq-score="'+esc(key)+'" data-ax-until="'+until+'" aria-label="'+esc(label)+'"'+
   ' data-ax-coverage="'+s.coverage+'" data-ax-label="'+esc(s.label)+'" data-ax-conviction="'+(value??'')+'" data-ax-basis="'+esc(basis)+'">'+
   '<svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">'+
   '<circle class="ax-ring-track" cx="21" cy="21" r="18"'+(value===null?' stroke-dasharray="2.71 3.57"':'')+'/>'+
   (value>0?'<circle class="ax-ring-fill" cx="21" cy="21" r="18" pathLength="100" stroke-dasharray="'+value+' 100" transform="rotate(-90 21 21)"/>':'')+
   '</svg><b>'+number+'</b></button>';
 }
 function close(){
  active?.removeAttribute('aria-describedby');
  active=null;pinned=false;tip?.remove();
 }
 function display(button){
  if(active!==button)close();
  active=button;
  if(!tip){
   tip=document.createElement('div');
   tip.id='axo-score-tooltip';
   tip.setAttribute('role','tooltip');
  }
  const d=button.dataset,score=button.textContent;
  const line=(name,value,note)=>'<div><strong>'+name+'</strong><b>'+esc(value)+'</b></div><p>'+esc(note)+'</p>';
  tip.innerHTML=line('AXO score',score==='—'?'Unavailable':score+'/100',
   score==='—'?'Needs a fresh market observation.':d.axLabel+' · '+d.axCoverage+'% coverage')+
   line('Conviction',d.axConviction===''?'Unavailable':d.axConviction+'/100',d.axBasis)+
   '<small>The ring shows setup strength. Neither rating predicts profit.</small>';
  const parent=button.closest('dialog[open]')||document.body;
  if(tip.parentElement!==parent)parent.append(tip);
  button.setAttribute('aria-describedby',tip.id);
  const rect=button.getBoundingClientRect(),width=tip.offsetWidth,height=tip.offsetHeight;
  const left=Math.max(8,Math.min(innerWidth-width-8,rect.right-width));
  const top=rect.top>=height+16?rect.top-height-8:Math.min(innerHeight-height-8,rect.bottom+8);
  tip.style.left=left+'px';tip.style.top=Math.max(8,top)+'px';
 }
 function toggle(button){
  if(active===button&&pinned)return close();
  display(button);pinned=true;
 }
 document.addEventListener('pointerover',e=>{
  const b=target(e);
  if(b&&b!==active&&e.pointerType!=='touch'&&!pinned)display(b);
 });
 document.addEventListener('pointerout',e=>{
  if(active&&target(e)===active&&!pinned&&!active.contains(e.relatedTarget)&&active!==document.activeElement)close();
 });
 document.addEventListener('focusin',e=>{const b=target(e);if(b)display(b);else close();});
 document.addEventListener('focusout',e=>{if(active&&target(e)===active)close();});
 document.addEventListener('pointerdown',e=>{if(active&&target(e)!==active)close();},true);
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}},true);
 document.addEventListener('scroll',close,true);
 window.addEventListener('resize',close);
 // Refresh the readings in place without moving cards, closing details or stealing focus.
 function refresh(newSample=false){
  if(active&&!active.isConnected)close();
  const at=Date.now();
  if(!window.AxoMarkets||(!newSample&&at<nextExpiry))return;
  nextExpiry=Infinity;
  for(const button of document.querySelectorAll('[data-mq-score]')){
   const due=Number(button.dataset.axUntil);
   if(!newSample&&due>at){nextExpiry=Math.min(nextExpiry,due);continue;}
   const p=AxoMarkets.projectForScore(button.dataset.mqScore);
   if(!p)continue;
   const m=axoScoreSnapshot(p),s=axoScoreData(p,m),full=button.hasAttribute('data-axo-score-open');
   const template=document.createElement('template');
   template.innerHTML=render(m,full,s);
   const next=template.content.firstElementChild;
   for(const {name,value} of next.attributes)if(button.getAttribute(name)!==value)button.setAttribute(name,value);
   if(button.innerHTML!==next.innerHTML)button.replaceChildren(...next.childNodes);
   if(active===button)display(button);
   if(full){
    const details=button.closest('.pc-card')?.querySelector('.axo-score-detail');
    if(details){
     template.innerHTML=axoScoreMarkup(p,s);
     const updated=template.content.firstElementChild;
     if(details.innerHTML!==updated.innerHTML)details.replaceChildren(...updated.childNodes);
    }
   }
  }
 }
 return {render,refresh,toggle};
})();

function axoScoreMarkup(p,s=axoScoreData(p)){return '<details class="axo-score-detail" data-pc-key="axo-score"><summary>Axo score breakdown · '+(s.score??'—')+'/100 · '+s.coverage+'% evidence coverage</summary><div class="axo-score-components">'+s.rows.map(r=>'<div title="'+esc(r.reason+(r.at?' · '+new Date(r.at).toLocaleString():''))+'"><span>'+esc(r.label)+'</span><b>'+r.points+'/'+r.max+'</b><small>'+esc(r.known?'Observed':'Evidence unavailable')+'</small></div>').join('')+'</div><p>'+esc(s.label)+'. '+esc(s.limits)+'</p><p>Weights: liquidity 20, trading activity 15, closed-bar entry suitability 15, contract screening 25, holder participation 15, narrative evidence 10. Severe flags cap the score at 19; other risk flags at 59; incomplete screening at 69.</p></details>'}
const scoreCardBase=axoProjectCard;
axoProjectCard=function(p,...args){
 const t=document.createElement('template');
 t.innerHTML=scoreCardBase(p,...args);
 const m=axoScoreSnapshot(p),s=axoScoreData(p,m),card=t.content.querySelector('.pc-card');
 card?.insertAdjacentHTML('afterbegin',AxoScoreRing.render(m,true,s));
 t.content.querySelector('.pc-content')?.insertAdjacentHTML('beforeend',axoScoreMarkup(p,s));
 return t.innerHTML;
};
document.addEventListener('click',e=>{
 const button=e.target.closest?.('[data-mq-score]');
 if(!button)return;
 e.preventDefault();e.stopImmediatePropagation();
 AxoScoreRing.toggle(button);
 if(!button.hasAttribute('data-axo-score-open'))return;
 const details=button.closest('.pc-card')?.querySelector('.axo-score-detail');
 if(details){details.open=!details.open;layout();}
},true);
const scoreSettingsBase=discoverySettings;discoverySettings=function(v){const d=scoreSettingsBase(v);for(const k of ['scoreMin','scoreMax'])d[k]=v?.[k]==null||v[k]===''?null:Number.isFinite(Number(v[k]))?Math.min(100,Math.max(0,Number(v[k]))):null;return d};
const scoreNumericBase=discoveryNumeric;discoveryNumeric=function(p,d){if(!scoreNumericBase(p,d))return false;if(d.scoreMin==null&&d.scoreMax==null)return true;const s=axoScoreData(p).score;return s!==null&&(d.scoreMin==null||s>=d.scoreMin)&&(d.scoreMax==null||s<=d.scoreMax)};
const scoreRankSettings=discoverySettings;discoverySettings=function(v){return {...scoreRankSettings(v),rankBy:v?.rankBy==='axoScore'?'axoScore':'activity'}};
const scoreRankPicks=discoveryPicks;discoveryPicks=function(){const rows=scoreRankPicks();return axoStream.discovery?.rankBy==='axoScore'?rows.filter(p=>axoScoreData(p).score!==null).sort((a,b)=>axoScoreData(b).score-axoScoreData(a).score||watchIdentity(a).localeCompare(watchIdentity(b))):rows};
const scoreWanted=axoIntentWanted;axoIntentWanted=function(q){return scoreWanted(q)||/\bscores?\b/i.test(q)&&/\b(?:above|below|between|over|under|highest|lowest|minimum|maximum|at least|find|show)\b/i.test(q)};
const scoreFocusBase=axoFocusRender;axoFocusRender=function(...args){scoreFocusBase(...args);if(axoStream.type!=='discovery')return;const ranges=$('axoFocus').querySelector('.discovery-ranges');if(ranges&&!ranges.querySelector('[data-discovery-range="scoreMin"]'))ranges.insertAdjacentHTML('beforeend','<fieldset><legend>Axo score · evidence /100</legend><input type="number" min="0" max="100" step="1" placeholder="Min" aria-label="Axo score minimum" data-discovery-range="scoreMin"><input type="number" min="0" max="100" step="1" placeholder="Max" aria-label="Axo score maximum" data-discovery-range="scoreMax"></fieldset>');for(const k of ['scoreMin','scoreMax']){const el=ranges?.querySelector('[data-discovery-range="'+k+'"]');if(el&&el!==document.activeElement&&el.dataset.discoveryDraft!=='true')el.value=axoStream.discovery[k]??''}};
const scoreCss=document.createElement('style');scoreCss.textContent='.axo-score-detail{font-size:10px;margin-top:10px;padding:8px;border:1px solid var(--ax-border);border-radius:7px}.axo-score-detail summary{cursor:pointer;line-height:1.5}.axo-score-components{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.axo-score-components>div{display:grid;grid-template-columns:1fr auto;gap:2px 6px}.axo-score-components small{grid-column:1/-1;color:var(--ax-muted);font-size:8px}.axo-score-detail p{font-size:9px;line-height:1.6;color:var(--ax-muted)}';document.head.append(scoreCss);render(false);

try{if(axoStream.type==='discovery'){const saved=JSON.parse(localStorage.getItem('axo-discovery-filters-v1')||'null');if(saved?.discovery)axoStream.discovery=discoverySettings(saved.discovery)}const saved=JSON.parse(localStorage.getItem('axo-stream-shortcuts-v1')||'[]');axoShortcuts=axoShortcuts.map(s=>({...s,stream:axoNormalizeStream(saved.find(r=>r.id===s.id)?.stream||s.stream)}));axoRenderShortcuts()}catch{}render(true);
