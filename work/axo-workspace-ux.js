/* Task-focused navigation and local filters. No new data requests or trading actions. */
(function(){
 const focusDeck=$('axoFocus');let query='',watchMode='all',owner='',undo=null,undoTimer=0,searchTimer=0,projectFrame=0,projectScope='',projectSection=null;
 const ownerKey=()=>axoUserKey()+':'+axoUserGeneration;
 function userScope(){const next=ownerKey();if(next!==owner){owner=next;query='';watchMode='all';undo=null;clearTimeout(undoTimer);clearTimeout(searchTimer);const field=focusDeck.querySelector('[data-watch-query]');if(field){field.value='';delete field.dataset.userEdited;}}return next;}
 userScope();
 function matches(p){userScope();const state=watchOverviewState(p),text=[p.name,p.symbol,p.address].filter(Boolean).join(' ').toLowerCase();return (!query||text.includes(query.toLowerCase()))&&(watchMode==='all'||watchMode==='alerts'&&state.enabled.length>0||watchMode==='gaps'&&!state.fresh);}
 window.axoWatchViewMatches=matches;
 const overviewBase=watchOverviewRows;watchOverviewRows=()=>{const visible=new Set(watchRows().map(watchIdentity));return overviewBase().filter(r=>visible.has(watchIdentity(r.p)));};
 const markupBase=watchOverviewMarkup;watchOverviewMarkup=function(){const count=watchOverviewRows().length;let html=markupBase().replace(count+' projects · all saved chains',count+' of '+axoWatch.length+' saved projects');if(!count&&axoWatch.length)html=html.replace('No watched projects yet. Choose Watch on a project or launchpad row.','No followed projects match these filters. Clear filters above to see all your saved projects.');return html;};
 function watchControls(){
  userScope();
  const empty=!axoWatch.length;
  document.querySelector('.focus-heading h2').textContent=empty?'Start your Watchlist':'Filter your Watchlist';
  document.querySelector('.focus-heading .mini').textContent='';
  if(!focusDeck.querySelector('.axo-watch-controls'))focusDeck.innerHTML='<div class="axo-watch-controls"><label>Filter projects<input type="search" data-watch-query maxlength="160" autocomplete="off" placeholder="Filter by name or ticker"></label><label>Chain<select data-watch-chain aria-label="Watchlist chain"><option value="">All chains</option>'+Object.entries(axoChainNames).map(([key,name])=>'<option value="'+esc(key)+'">'+esc(name)+'</option>').join('')+'</select></label><label>Show<select data-watch-mode aria-label="Watchlist focus"><option value="all">All follows</option><option value="alerts">Active alerts</option><option value="gaps">Data gaps</option></select></label><button class="btn" data-watch-clear>Clear filters</button><button class="btn" data-watch-stream-refresh title="Refresh evidence for the matching followed projects">Refresh visible</button><div class="as-watch-start"><p>Star a project to follow its price, activity and alerts here.</p><button class="btn" data-watch-find>Search projects</button><button class="btn" data-watch-discover>Browse Discovery</button></div><div class="axo-watch-result" role="status" aria-live="polite"></div><div class="axo-watch-undo" role="status"></div></div>';
  const field=focusDeck.querySelector('[data-watch-query]');if(field!==document.activeElement)field.value=query;focusDeck.querySelector('[data-watch-chain]').value=axoStream.chain||'';focusDeck.querySelector('[data-watch-mode]').value=watchMode;focusDeck.querySelector('[data-watch-clear]').disabled=!query&&watchMode==='all'&&!axoStream.chain;
  focusDeck.querySelector('.axo-watch-controls').classList.toggle('as-empty',empty);
  const shown=watchRows(),n=shown.length,pending=shown.filter(p=>axoResearchCache.get(axoProjectKey(p))?.loading).length,refresh=focusDeck.querySelector('[data-watch-stream-refresh]');refresh.disabled=!n||pending>0;refresh.textContent=pending?'Refreshing…':'Refresh visible';const message=n+' of '+axoWatch.length+' followed projects'+(pending?' · refreshing '+pending:'')+(!n&&axoWatch.length?' · Clear filters to broaden this view.':'');const result=focusDeck.querySelector('.axo-watch-result');if(result.textContent!==message)result.textContent=message;
  const area=focusDeck.querySelector('.axo-watch-undo'),undoHtml=undo&&undo.owner===owner&&undo.expires>Date.now()?'<span>Removed '+esc(undo.p.symbol||undo.p.name||'project')+'.</span> <button class="btn" data-watch-undo>Undo removal</button>':'';const undoKey=undoHtml?undo.owner+':'+undo.p.chain+':'+undo.p.address+':'+undo.expires:'';if(area.dataset.undoKey!==undoKey){area.innerHTML=undoHtml;area.dataset.undoKey=undoKey;}
 }
 function projectCards(){return [...$('board').children].filter(el=>el.matches('.card[data-card]')).map(el=>({id:el.dataset.card,title:el.querySelector('h2,h3')?.textContent?.trim()||titles[el.dataset.card]||'Project details',el}));}
 function jump(id){
  if(axoStream.type!=='project')return;
  const target=projectCards().find(card=>card.id===id);
  if(!target){toast('That section is not available yet.');return;}
  projectSection=id;
  const tools=document.querySelector('.axo-project-tools'),bar=document.querySelector('.axo-market-context.project');
  if(tools)tools.open=false;
  layout();projectControls();
  const heading=target.el.querySelector('h2,h3')||target.el;
  heading.tabIndex=-1;heading.focus({preventScroll:true});
  const offset=(bar?.offsetHeight||0)+40,rect=target.el.getBoundingClientRect();
  const dock=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--axo-composer-clearance'))||100;
  if(rect.top>=offset&&rect.bottom<=innerHeight-dock)return;
  window.scrollTo({top:Math.max(0,rect.top+scrollY-offset),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 const anchorCard=axoProjectCard;
 axoProjectCard=function(project,...args){
  const markup=anchorCard(project,...args);
  if('project-'+project.id!==axoProjectAnchorId())return markup;
  const template=document.createElement('template');template.innerHTML=markup;
  const card=template.content.firstElementChild,content=card?.querySelector('.pc-content');
  if(!content)return markup;
  const priceRow=content.querySelector('.pc-price-row'),metrics=content.querySelector('.pc-metrics');
  if(!priceRow||!metrics)return markup;
  content.prepend(priceRow,metrics);
  const [cap,holders,fdv,liquidity,hourly,daily,trades]=metrics.children;
  if(daily)metrics.append(cap,liquidity,fdv,holders,hourly,daily);
  const details=document.createElement('details');details.className='axo-project-depth';details.dataset.pcKey='workspace-details';
  const summary=document.createElement('summary');summary.textContent='More project data';details.append(summary);
  const links=card.querySelector('.pc-project-links');
  if(links)details.append(links);
  if(trades)details.append(trades);
  const extra=content.querySelectorAll(':scope > .axo-decision-brief, :scope > .pc-periods, :scope > .pc-mini, :scope > .axo-momentum, :scope > .pc-flow, :scope > .pc-signal, :scope > .axo-intel-evidence');
  details.append(...extra);
  const security=card.querySelector(':scope > .pc-security'),actions=card.querySelector(':scope > .pc-actions');
  if(security)content.after(security);
  if(actions)actions.after(details);else content.after(details);
  return template.innerHTML;
 };
 // Keep the selected quote visible during enrichment without seeding the
 // research cache, score, risk checks or trade panel with search data.
 const preview=document.createElement('section');
 preview.className='as-snapshot';preview.setAttribute('aria-label','Selected project snapshot');
 let quote=null,previewContent='';
 const openProject=axoOpenProjectStream;
 axoOpenProjectStream=function(p){
  quote=null;
  if(p?.address&&p.pair&&(p.name||p.symbol)){
   try{quote={...AxoStreamSchema.exact({chain:p.chain,address:p.address,pair:p.pair},true),poolData:p};}catch{}
  }
  return openProject(p);
 };
 function syncProjectQuote(){
  const target=axoStream.project;
  if(!quote||axoStream.type!=='project'||axoStreamProject||!target||quote.chain!==target.chain||
    quote.address!==target.address||quote.pool!==target.pool){
   quote=null;preview.remove();return;
  }
  const context=document.querySelector('.axo-market-context');
  if(!context)return;
  const p=quote.poolData,change=p.change24??p.changes?.h24;
  const stamp=Number.isFinite(p.seenAt)&&p.seenAt>0&&p.seenAt<=Date.now()?new Date(p.seenAt).toISOString():'';
  const recent=stamp&&Date.now()-p.seenAt<=900000&&p.observationStatus!=='stale';
  const state=axoStreamResearch?.error&&!axoProjectLoading?'Pool check unavailable':'Checking exact pool…';
  const address=target.address.slice(0,6)+'…'+target.address.slice(-5);
  const title=[p.symbol,p.name!==p.symbol?p.name:''].filter(Boolean).join(' · ');
  const metric=(label,value)=>'<span>'+label+'<b>'+esc(value)+'</b></span>';
  const content='<div><strong>'+esc(title)+'</strong><span title="'+esc(target.address)+'">'+esc(axoChainNames[p.chain]+' · '+address)+'</span></div>'+
   (stamp?'<div class="as-snapshot-values">'+metric('Price',Number.isFinite(p.price)&&p.price>0?axoCardPrice(p.price):'—')+
   metric('24h',Number.isFinite(change)?axoCardPct(change):'—')+metric('Liquidity',Number.isFinite(p.liquidity)?fmt(p.liquidity):'—')+'</div>':'')+
   '<small role="status">'+esc(state)+(stamp?' · '+(recent?'Snapshot ':'Saved quote ')+esc(stamp.slice(0,16).replace('T',' '))+' UTC':'')+'</small>';
  if(previewContent!==content){preview.innerHTML=content;previewContent=content;}
  if(preview.nextElementSibling!==context)context.before(preview);
 }
 function projectControls(){
  if(axoStream.type!=='project')return;document.querySelector('.focus-heading h2').textContent='Project sections';
  const scope=axoStreamIdentity();
  if(projectScope!==scope){projectScope=scope;projectSection=null;}
  const cards=projectCards(),p=axoStreamProject,heading=p?.name||p?.symbol||(axoStreamResearch?.error&&!axoProjectLoading?'Pool unavailable':'Loading exact project');
  const anchor=axoProjectAnchorId(),active=projectSection||anchor;
  const quick=[['Top',anchor],['Chart','stream-data-project-chart'],['Pools',axoVenueCardId],['Risk','stream-data-risk-project']];
  const html='<nav class="axo-project-navigation" aria-label="Project sections"><div class="axo-project-orientation"><strong>'+esc(heading)+'</strong></div>'+
   '<div class="axo-project-jumps">'+quick.map(([label,id])=>'<button class="btn" type="button" data-project-jump="'+esc(id)+'" '+(id&&id===active?'aria-current="location" ':'')+(cards.some(c=>c.id===id)?'':'disabled')+'>'+label+'</button>').join('')+
   '<label><select data-project-section aria-label="All project sections"><option value="">Sections…</option>'+cards.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('')+'</select></label></div></nav>';
  if(!focusDeck.querySelector('.axo-project-navigation'))focusDeck.innerHTML=html;else{const t=document.createElement('template');t.innerHTML=html;const old=focusDeck.firstElementChild;if(old.outerHTML!==t.content.firstElementChild.outerHTML)window.axoPatchLiveCard(old,t.content.firstElementChild);}
 }
 const focusBase=axoFocusRender;axoFocusRender=function(...args){syncProjectQuote();document.documentElement.classList.toggle('axo-project-workspace',axoStream.type==='project');if(axoStream.type==='watchlist'){watchControls();return;}if(axoStream.type==='project'){projectControls();return;}return focusBase(...args);};
 const order=axoOrderCards;axoOrderCards=function(cards){const rows=order(cards);if(axoStream.type!=='project'||Date.now()<manualUntil||axoStream.requested)return rows;const priority=[axoProjectAnchorId(),'stream-data-project-chart',axoVenueCardId,'stream-data-project-brief','stream-data-risk-project','stream-data-project-activity','stream-data-project-progress','stream-data-project-dexchart'];const rank=id=>id===priority[0]?-2:pins.includes(id)?-1:priority.indexOf(id)>0?priority.indexOf(id):100;return rows.map((r,i)=>({r,i})).sort((a,b)=>rank(a.r[0])-rank(b.r[0])||a.i-b.i).map(x=>x.r);};
 const visible=axoStreamCardVisible;axoStreamCardVisible=function(id){if(!visible(id))return false;if(axoStream.type!=='watchlist'||!id.startsWith('project-'))return true;const p=axoProjectMap.get(id);return !!p&&watchRows().some(w=>watchIdentity(w)===watchIdentity(p));};
 function applyWatch(){clearTimeout(searchTimer);window.axoLayoutHold?.reset();render(true);}
 document.addEventListener('input',e=>{if(!e.target.matches('[data-watch-query]')||axoStream.type!=='watchlist')return;query=e.target.value.trim().slice(0,160);clearTimeout(searchTimer);searchTimer=setTimeout(applyWatch,160);});
 document.addEventListener('change',e=>{if(e.target.matches('[data-project-section]')){const id=e.target.value;e.target.value='';delete e.target.dataset.userEdited;if(id)jump(id);return;}if(axoStream.type!=='watchlist')return;if(e.target.matches('[data-watch-chain]')){axoStream.chain=e.target.value||null;applyWatch();}if(e.target.matches('[data-watch-mode]')){watchMode=e.target.value;applyWatch();}});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-project-jump],[data-watch-clear],[data-watch-find],[data-watch-discover],[data-watch-undo],[data-watch-stream-refresh],[data-watch-stream-remove]');if(!b)return;if(b.hasAttribute('data-project-jump')){jump(b.dataset.projectJump);return;}
  if(axoStream.type!=='watchlist')return;userScope();
  if(b.hasAttribute('data-watch-stream-refresh')){setTimeout(()=>{if(axoStream.type==='watchlist')watchControls();},0);return;}
  if(b.hasAttribute('data-watch-find')){window.dispatchEvent(new CustomEvent('axo:find-contract',{detail:''}));return;}
  if(b.hasAttribute('data-watch-discover')){axoShortcutBar.querySelector('[data-common-stream="new"]')?.click();return;}
  if(b.hasAttribute('data-watch-clear')){query='';watchMode='all';axoStream.chain=null;applyWatch();return;}
  if(b.hasAttribute('data-watch-undo')){const entry=undo;undo=null;clearTimeout(undoTimer);if(!entry||entry.owner!==ownerKey()||entry.expires<=Date.now()){watchControls();return;}if(!axoWatch.some(p=>watchIdentity(p)===watchIdentity(entry.p))){const before=axoWatch;axoWatch=[...axoWatch];axoWatch.splice(Math.min(entry.index,axoWatch.length),0,entry.p);try{if(axoWatchSave()===false)throw Error('Watchlist could not be saved.');}catch(err){axoWatch=before;toast(err.message,'error');} $('axoWatchButton').textContent='Watchlist · '+axoWatch.length;}applyWatch();return;}
  const index=axoWatch.findIndex(p=>p.id===b.dataset.watchStreamRemove),p=axoWatch[index];if(!p)return;const key=ownerKey();setTimeout(()=>{if(ownerKey()!==key||axoWatch.some(w=>watchIdentity(w)===watchIdentity(p)))return;undo={p:structuredClone(p),index,owner:key,expires:Date.now()+30000};clearTimeout(undoTimer);undoTimer=setTimeout(()=>{undo=null;if(axoStream.type==='watchlist')watchControls();},30010);if(axoStream.type==='watchlist')watchControls();},0);
 },true);
 const layoutBase=layout;layout=function(...args){const result=layoutBase(...args);if(axoStream.type==='project'&&!projectFrame)projectFrame=requestAnimationFrame(()=>{projectFrame=0;projectControls();});return result;};
 const css=document.createElement('style');css.textContent=`
 #axoFocus:has(.axo-project-navigation),#axoFocus:has(.axo-watch-controls){display:block}html{scroll-padding-top:40px;scroll-padding-bottom:120px}.axo-watch-controls{display:flex;align-items:end;flex-wrap:wrap;gap:8px;min-width:0}.axo-watch-controls label{font-size:10px;display:grid;gap:5px;min-width:0}.axo-watch-controls label:first-child{flex:2 1 230px}.axo-watch-controls input,.axo-watch-controls select,.axo-project-jumps select{box-sizing:border-box;min-height:34px;max-width:100%;border:1px solid var(--ax-border);background:var(--ax-inset);color:var(--ax-text);border-radius:7px;padding:6px 8px;font:12px system-ui}.axo-watch-controls>.btn,.axo-watch-undo .btn{min-height:32px;font-size:11px}.axo-watch-result{flex:1 1 100%;font-size:10px;color:var(--ax-muted)}.axo-watch-undo{font-size:11px;display:flex;align-items:center;gap:8px}.axo-watch-undo:empty{display:none}.axo-project-navigation{min-width:0;width:100%}.axo-project-orientation{display:flex;align-items:center;gap:7px;min-width:0;font-size:11px;margin-bottom:8px}.axo-project-orientation strong{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.axo-project-orientation img{border-radius:50%;object-fit:cover}.axo-project-orientation>span{color:var(--ax-muted);font-size:10px;flex:none}.axo-project-check{margin-left:auto;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.axo-project-check.risk{color:var(--ax-red)}.axo-project-jumps{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.axo-project-jumps .btn{min-height:32px;font-size:11px;padding:6px 10px}.axo-project-jumps label{min-width:0;flex:1;max-width:300px}.axo-project-jumps select{width:100%}.axo-project-jumps :focus-visible,.axo-watch-controls :focus-visible{outline:2px solid var(--ax-action);outline-offset:2px}.card h2[tabindex="-1"]:focus,.card h3[tabindex="-1"]:focus{outline:2px solid var(--ax-action);outline-offset:3px}
 @media(max-width:700px){#axoFocus:has(.axo-project-navigation),#axoFocus:has(.axo-watch-controls){display:block}.axo-project-jumps label{flex:1 1 100%;max-width:none}.axo-watch-controls label:first-child{flex:1 1 100%}.axo-watch-controls label:not(:first-child){flex:1}.axo-watch-controls input,.axo-watch-controls select,.axo-project-jumps select{font-size:16px;min-height:38px}.axo-project-orientation>strong{flex:1}.axo-project-orientation>span:not(.axo-project-check){display:none}.axo-project-jumps .btn{flex:1}.axo-watch-controls>.btn{min-height:38px}}
 `;document.head.append(css);axoFocusRender();render(true);
})();
