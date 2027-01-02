/* Presentation and navigation only. No change to screening, accounts or execution. */
(function(){
 const nav=axoShortcutBar.closest('.top-instruments'),helpers=AxoDiscoveryFilters;
 document.querySelector('.ax-skip')?.addEventListener('click',event=>{
  event.preventDefault();
  const board=$('board');
  board.focus({preventScroll:true});board.scrollIntoView({block:'start',behavior:'instant'});
 });
 nav.classList.add('axo-ux-nav');
 const status=document.createElement('div');status.className='axo-navigation-context';status.innerHTML='<button type="button" class="btn" data-stream-back aria-label="Back to previous stream" title="Back to previous stream">←</button><span data-current-stream role="status" aria-atomic="true"></span><button type="button" class="btn" data-find-stream title="Find a stream · Ctrl/⌘ K">Find stream <kbd>⌘ / Ctrl K</kbd></button>';nav.prepend(status);
 const focusHeading=document.querySelector('.focus-heading'),heading=document.querySelector('.stream-heading'),focusDeck=$('axoFocus');
 const marketContext=document.createElement('details'),contextToggle=document.createElement('summary');
 marketContext.className='axo-market-context';contextToggle.textContent='Market context';
 focusHeading.before(marketContext);marketContext.append(contextToggle,focusHeading,focusDeck);
 const intelTools=document.querySelector('.axo-intel-shortcuts'),intelState=document.querySelector('.axo-intel-bar');
 const insights=document.createElement('details');
 insights.className='as-insights';
 insights.innerHTML='<summary>Insights</summary>';
 if(intelTools){
  for(const el of intelTools.querySelectorAll('[data-intel-nav]')){
   const label={inbox:'Inbox',hatchery:'Community',quality:'Data quality'}[el.dataset.intelNav];
   if(label)el.textContent=label;
  }
  intelTools.addEventListener('click',e=>{if(e.target.closest('[data-intel-nav]'))insights.open=false;});
 }
 insights.addEventListener('toggle',()=>requestAnimationFrame(layout));
 const projectTools=document.createElement('details');projectTools.className='axo-project-tools';
 const projectToggle=document.createElement('summary');projectToggle.textContent='Tools';projectTools.append(projectToggle);
 const projectRow=document.createElement('div');projectRow.className='axo-project-context-row';
 let contextScope=null,homeContextOpen=false;
 function updateContext(){
  const home=axoStream.type==='home';
  const project=axoStream.type==='project',scope=home?'home':project?'project':'stream';
  heading.classList.toggle('as-reading',!!axoExpanded.size);
  if(scope===contextScope)return;
  insights.remove();insights.open=false;
  if(contextScope==='home')homeContextOpen=marketContext.open;
  if(home){
   heading.append(marketContext);
   if(intelState)marketContext.append(intelState);
   if(intelTools)marketContext.append(intelTools);
  }else if(project){
   heading.before(marketContext);
   marketContext.append(projectRow);projectRow.append(focusDeck,projectTools);
   if(intelTools)projectTools.append(intelTools);
   if(intelState)projectTools.append(intelState);
  }else{
   heading.before(marketContext);
   if(intelState)heading.after(intelState);
   if(intelTools){insights.append(intelTools);heading.append(insights);}
  }
  if(!project&&projectRow.isConnected){marketContext.insertBefore(focusDeck,projectRow);projectTools.open=false;projectRow.remove();}
  marketContext.open=home?homeContextOpen:true;
  contextToggle.hidden=!home;
  marketContext.classList.toggle('home',home);
  marketContext.classList.toggle('project',project);
  heading.classList.toggle('axo-home-heading',home);
  contextScope=scope;
 }
 marketContext.addEventListener('toggle',()=>requestAnimationFrame(layout));
 projectTools.addEventListener('toggle',()=>requestAnimationFrame(layout));
 const finder=document.createElement('dialog');
 finder.className='axo-stream-finder';
 finder.setAttribute('aria-labelledby','axoFinderTitle');
 finder.innerHTML='<div class="row spread"><h2 id="axoFinderTitle">Find in AXO</h2><button type="button" class="btn" data-finder-close aria-label="Close stream finder">×</button></div>'+
  '<label class="as-only" for="axoFinderQuery">Search streams, projects, cards and saved views</label>'+
  '<input id="axoFinderQuery" type="search" maxlength="160" autocomplete="off" placeholder="Stream, ticker, contract or action…">'+
  '<div class="ag-search-types" role="group" aria-label="Search in">'+
  [['all','All'],['projects','Projects'],['streams','Streams'],['cards','Cards'],['saved','Saved']].map(([key,title])=>
   '<button type="button" data-search-kind="'+key+'" aria-pressed="false">'+title+'</button>').join('')+
  '</div><div class="as-networks" hidden role="group" aria-label="Filter projects by network"></div>'+
  '<p class="mini" data-finder-count role="status"></p><div data-finder-results></div>';
 document.body.append(finder);
 const netFilter=finder.querySelector('.as-networks');
 const projectButton=document.createElement('button');
 projectButton.className='as-search';projectButton.type='button';
 projectButton.setAttribute('aria-label','Search projects by name, ticker or contract');
 projectButton.setAttribute('aria-haspopup','dialog');
 projectButton.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg><span>Search projects<span> by name, ticker or contract</span></span><kbd>5 chains</kbd>';
 document.querySelector('.app>header .brand').after(projectButton);
 projectButton.addEventListener('click',()=>openFinder('projects'));
 let opener=null,undo=null,draftError='',draftKeys=[],rangeTimer=null,desiredScroll=null,navEpoch=0;const positions=new WeakMap();
 function moveSettings(){const group=axoShortcutBar.querySelector('.axo-saved-group');if(group&&axoToolBar.parentElement!==group)group.append(axoToolBar);}
 moveSettings();const shortcutBase=axoRenderShortcuts;axoRenderShortcuts=function(...args){const focus=axoToolBar.contains(document.activeElement)?document.activeElement:null,result=shortcutBase(...args);moveSettings();focus?.focus({preventScroll:true});return result;};
 function positionSettings(){for(const detail of axoToolBar.querySelectorAll('details[open]')){const anchor=detail.querySelector('summary').getBoundingClientRect(),panel=detail.querySelector('.instrument-popover');if(!panel)continue;if(anchor.bottom<=0||anchor.top>=innerHeight){detail.open=false;continue;}const below=innerHeight-anchor.bottom-16,above=anchor.top-16,down=below>=160||below>=above,space=Math.max(60,down?below:above),height=Math.min(panel.scrollHeight+2,space,520),top=down?anchor.bottom+6:Math.max(8,anchor.top-height-6);Object.assign(panel.style,{position:'fixed',top:top+'px',left:Math.max(12,Math.min(anchor.right-320,innerWidth-332))+'px',right:'auto',width:Math.min(320,innerWidth-24)+'px',maxHeight:Math.min(space,520)+'px',boxSizing:'border-box'});}}
 axoToolBar.addEventListener('toggle',positionSettings,true);let settingFrame=0;function scheduleSettings(){if(!settingFrame)settingFrame=requestAnimationFrame(()=>{settingFrame=0;positionSettings();});}window.addEventListener('resize',scheduleSettings);window.addEventListener('scroll',scheduleSettings,{passive:true});
 function updateNavigation(){const label=status.querySelector('[data-current-stream]'),title=axoStreamTitle();if(label.textContent!==title){label.textContent=title;label.title=title;}status.querySelector('[data-stream-back]').disabled=!axoStreamBack.length;updateContext();}
 const finderAliases={bsc:'bsc binance smart chain',base:'coinbase',robinhood:'rh robin hood',solana:'sol',arc:'circle',launchpads:'launch pad graduation',new:'discovery tokens new pools',discovery:'tokens pools',paper:'simulated trading pnl trades positions',watchlist:'following saved tokens',news:'narratives headlines'};
 const helper=document.createElement('div'),count=finder.querySelector('[data-finder-count]');
 helper.className='ax-find-aid';count.before(helper);
 const field=$('axoFinderQuery');
 field.spellcheck=false;field.autocapitalize='none';
 const task=(label,aliases,run)=>({label,kind:'Action',aliases,run});
 const tasks=[
  task('Wallet & AXO access','holder tier allowance limits voice sign in connect',()=>void axoHolderPanel()),
  task('Save this stream','bookmark shortcut',()=>axoSaveStreamPanel()),
  task('Manage saved streams','rename shortcuts',()=>axoManageStreams()),
  task('Display & keyboard · Sound','reduce motion shortcuts compact spacing settings audio mute volume interface sounds',()=>document.querySelector('[data-ax-display]')?.click())
 ];
 let projectChain='',delay=null;
 const chainKeys=['solana','base','bsc','robinhood','arc'];
 const isAddress=q=>/^0x[0-9a-f]{40}$/i.test(q)||/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q);
 // A name lookup is opt-in via the Projects tab. Keep pasted addresses local
 // until the user chooses the network, and don't forward free-form prompts.
 const isName=q=>q.length>=2&&q.length<=72&&!/^0x[0-9a-f]{3}/i.test(q)&&
   !/^[^\s]{30,}$/.test(q)&&q.split(/\s+/).length<=6&&/^[\p{L}\p{N}\p{M} ._&'+-]+$/u.test(q);
 const labelChain=c=>c==='bsc'?'BNB':c==='robinhood'?'Robinhood':axoChainNames[c];
 const identity=p=>p.chain+'|'+(p.chain==='solana'?p.address:p.address.toLowerCase());
 function externalProject(p){
  let key;
  try{key=AxoStreamSchema.exact({chain:p.chain,address:p.address,pair:p.pair},true);}catch{return;}
  if(projectChain&&projectChain!==key.chain)return;
  return {label:p.symbol||p.name||shortId(key.address),kind:'Project',chain:key.chain,address:key.address,pair:key.pool,
   poolData:p,title:axoChainNames[key.chain]+' · '+key.address+' · Pool '+key.pool,
   detail:axoChainNames[key.chain]+' · '+shortId(key.address),run:()=>axoOpenProjectStream({...p,address:key.address,pair:key.pool})};
 }
 function projectLine(p){
  const pool=p.poolData||{},symbol=String(p.label),name=pool.name&&pool.name.toLowerCase()!==symbol.toLowerCase()?pool.name:'';
  const logo=typeof watchOverviewArtwork==='function'&&pool.address?watchOverviewArtwork(pool)?.logo:null;
  const seen=pool.seenAt,dated=pool.observationStatus==='stale'||!Number.isFinite(seen)||seen>Date.now()+10000||Date.now()-seen>900000;
  const change=pool.change24??pool.changes?.h24,hasMove=Number.isFinite(change)&&!dated;
  const liq=Number.isFinite(pool.liquidity)&&pool.liquidity>=0?fmt(pool.liquidity):'';
  return '<i aria-hidden="true">'+esc([...symbol].slice(0,2).join('').toUpperCase())+(logo?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="'+esc(logo)+'">':'')+'</i>'+
   '<span class="as-identity"><b>'+esc(symbol)+'</b> '+esc(name)+'<small>'+esc(p.detail)+'</small></span>'+
   '<span class="as-quote">'+(hasMove?'<b class="'+(change>0?'as-rise':change<0?'as-fall':'')+'">'+esc(axoCardPct(change))+' · 24h</b>':dated?'Saved data':'')+
    '<small>'+(liq?esc(liq)+' liq.':'Open project')+'</small></span>';
 }
 finder.addEventListener('error',e=>{if(e.target.matches?.('[data-project-result] img'))e.target.remove();},true);
 function lookupName(query,term){
  const controller=new AbortController();lookup=controller;
  const relevant=()=>lookup===controller&&finder.open&&mode==='projects'&&field.value.trim()===query;
  const results=finder.querySelector('[data-finder-results]');
  results.setAttribute('aria-busy','true');
  count.textContent='Searching '+(projectChain?axoChainNames[projectChain]:'all five chains')+'…';
  delay=setTimeout(async()=>{
   if(!relevant())return;
   const timer=setTimeout(()=>controller.abort(),9000);
   try{
    const params=new URLSearchParams({scope:'projects',q:term});
    if(projectChain)params.set('chain',projectChain);
    const res=await fetch('/api/search?'+params,{signal:controller.signal,cache:'no-store'});
    if(!res.ok)throw Error('Search unavailable');
    const data=await res.json();
    if(!Array.isArray(data.items)||controller.signal.aborted)throw Error('Missing results');
    if(!relevant())return;
    const remote=data.items.map(externalProject).filter(Boolean);
    const merged=new Map();
    for(const entry of [...remote,...matches]){
     const key=identity(entry);
     if(!merged.has(key))merged.set(key,entry);
    }
    const exact=p=>[p.label,p.poolData?.name].some(s=>s?.toLowerCase()===term.toLowerCase());
    const next=[...merged.values()].sort((a,b)=>Number(exact(b))-Number(exact(a)));
    // A result under the pointer or keyboard focus must stay in the same slot.
    if(results.matches(':focus-within,:hover')&&matches.length){
     const prior=new Set(matches.map(identity));
     matches.push(...next.filter(p=>!prior.has(identity(p))));
     renderMatches(true);
    }else{matches=next;renderMatches();}
    count.textContent=(matches.length?matches.length+(matches.length===1?' project':' projects')+' · Check the chain and contract before opening.':
     'No matching projects. Try another chain or paste the contract.')+(data.partial?' Some sources are delayed.':'');
   }catch{
    if(!relevant())return;
    count.textContent=matches.length?'Showing loaded projects. Online search is unavailable.':'Search is temporarily unavailable. Try again or paste the contract.';
    helper.innerHTML='<div class="ax-recent-list"><button type="button" data-project-retry>Retry search</button></div>';
   }finally{
    clearTimeout(timer);
    if(relevant()){results.removeAttribute('aria-busy');lookup=null;}
   }
  },320);
 }
 let lookup=null,quick=[];
 const shortId=s=>s.slice(0,6)+'…'+s.slice(-5);
 function clearLookup(){
  clearTimeout(delay);lookup?.abort();lookup=null;quick=[];
  helper.replaceChildren();finder.querySelector('[data-finder-results]').removeAttribute('aria-busy');
 }
 function showSuggestions(query){
  const maybeAddress=/^0x[0-9a-f]{40}$/i.test(query)?'evm':/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(query)?'solana':null;
  if(maybeAddress&&['projects','all'].includes(mode)){
   const chains=Object.keys(axoChainNames).filter(c=>(c==='solana')===(maybeAddress==='solana'));
   const networkButtons=chains.map(c=>{
    const icon=axoShortcutBar.querySelector('[data-common-stream="'+CSS.escape(c)+'"] svg')?.outerHTML||'';
    return '<button type="button" data-lookup-chain="'+c+'">'+icon+esc(axoChainNames[c])+'</button>';
   });
   helper.innerHTML='<b>Check this contract on</b><div class="ax-network-list">'+networkButtons.join('')+'</div>';
   if(!matches.length)count.textContent='Select a network to check for pools outside this list.';
   else if(matches.length>1)count.textContent='Multiple matches. Choose the exact chain and pool.';
   return;
  }
  let heading='Recently viewed';
  if(mode==='saved'&&!axoShortcuts.length){
   quick=[tasks[1]];
   heading='';
   count.textContent='Save the current view to reopen it with fresh data.';
  }else if(!query&&mode==='all'){
   quick=window.axoRecentStreams?.()||[];
   if(!quick.length){
    heading='Quick actions';
    quick=[{label:'Find a token',stay:true,run:()=>{mode='projects';search();field.focus();}},
     {label:'Discovery',run:()=>axoShortcutBar.querySelector('[data-common-stream="new"]').click()},
     {label:'Access',run:tasks[0].run}];
   }
  }else if(query&&mode==='all'&&isName(query.replace(/^\$/,''))){
   quick=[{label:'Search projects across chains',stay:true,run:()=>{mode='projects';search();field.focus();}}];
   heading='';
  }else if(mode==='projects'&&!matches.length){
   count.textContent=query?'Enter a project name, ticker or complete contract.':'Search by name, ticker or contract. No wallet needed.';
  }else if(mode==='projects'&&!query){
   count.textContent='From your Watchlist and recent markets · Type to search all projects.';
  }
  if(quick.length)helper.innerHTML=(heading?'<b>'+heading+'</b>':'')+
   '<div class="ax-recent-list">'+quick.map((p,i)=>'<button type="button" title="'+esc(p.label)+'" data-quick-view="'+i+'">'+esc(p.label)+'</button>').join('')+'</div>';
 }
 async function lookupAddress(chain){
  const token=field.value.trim();
  const expected=AxoStreamSchema.exact({chain,address:token});
  lookup?.abort();
  const request=new AbortController();lookup=request;
  const results=finder.querySelector('[data-finder-results]');
  const relevant=()=>lookup===request&&finder.open&&field.value.trim()===token;
  for(const button of helper.querySelectorAll('[data-lookup-chain]'))button.setAttribute('aria-pressed',String(chain===button.dataset.lookupChain));
  results.replaceChildren();results.setAttribute('aria-busy','true');matches=[];
  count.textContent='Checking '+axoChainNames[chain]+' pools…';
  const timer=setTimeout(()=>request.abort(),15000);
  try{
   const data=await window.AxoResearchAdapter.project(expected,{signal:request.signal});
   if(!relevant())return;
   if(request.signal.aborted)throw Error('Network lookup timed out');
   const pools=new Map();
   for(const p of data.pools||[]){
    let identity;
    try{identity=AxoStreamSchema.exact({chain:p.chain,address:p.address,pair:p.pair},true);}catch{continue;}
    if(identity.chain!==chain||identity.address!==expected.address)continue;
    pools.set(identity.pool,{...p,chain,address:identity.address,pair:identity.pool});
   }
   const rows=[...pools.values()];
   if(rows.length===1){opener=null;finder.close();axoOpenProjectStream(rows[0]);return;}
   if(!rows.length){
    count.textContent='No matching pools returned on '+axoChainNames[chain]+'. Check the token address or network.';
    return;
   }
   count.textContent=rows.length+' pools on '+axoChainNames[chain]+'. Choose one to open.';
   matches=rows.map(p=>({poolData:p,label:p.symbol||p.name||shortId(p.address),kind:'Project',chain,
    title:p.address+' · Pool '+p.pair,
    detail:[axoChainNames[chain],p.dex,'Pool '+shortId(p.pair)].filter(Boolean).join(' · '),
    run:()=>axoOpenProjectStream(p)}));
   renderMatches();
  }catch{
   if(relevant())count.textContent='Could not check '+axoChainNames[chain]+'. Select the network to retry.';
  }finally{
   clearTimeout(timer);
   if(relevant()){results.removeAttribute('aria-busy');lookup=null;}
  }
 }
 function finderItems(){
  const streams=axoCommonStreams.map(p=>({label:p.name,kind:p.type==='chain'?'Chain':'Stream',aliases:finderAliases[p.key]||'',
   element:()=>axoShortcutBar.querySelector('[data-common-stream="'+CSS.escape(p.key)+'"]')}));
  const saved=axoShortcuts.map(s=>({label:s.name,kind:'Saved',
   element:()=>axoShortcutBar.querySelector('[data-stream-shortcut="'+CSS.escape(s.id)+'"]')}));
  return [...streams,{label:'My profile',kind:'Account',element:()=>axoProfileButton},
   ...tasks,...(window.AxoStreamGuide?.cards()||[]),...saved,...projects];
 }
 let matches=[],mode='all',projects=[];
 function search(){
  clearLookup();
  const projectMode=mode==='projects';
  finder.dataset.scope=mode;
  $('axoFinderTitle').textContent=projectMode?'Find a project':'Find in AXO';
  field.placeholder=projectMode?'Name, ticker or contract address':mode==='saved'?'Search saved views':mode==='cards'?'Search stream cards':'Stream, ticker or action…';
  const query=finder.querySelector('input').value.trim();
  const term=projectMode?query.replace(/^\$/,''):query;
  netFilter.hidden=!projectMode||isAddress(query);
  if(!netFilter.hidden){
   if(!netFilter.childElementCount)netFilter.innerHTML=['',...chainKeys].map(c=>'<button type="button" data-project-net="'+c+'">'+(c?esc(labelChain(c)):'All chains')+'</button>').join('');
   for(const b of netFilter.children)b.setAttribute('aria-pressed',String(projectChain===b.dataset.projectNet));
  }
  const terms=term.toLowerCase().split(/\s+/).filter(Boolean);
  const scopes={cards:['Card'],saved:['Saved'],streams:['Stream','Chain','Account'],projects:['Project']};
  const seenProjects=new Set();
  const all=finderItems().filter(p=>{
   if(scopes[mode]&&!scopes[mode].includes(p.kind))return false;
   if(projectMode&&!netFilter.hidden&&projectChain&&p.chain!==projectChain)return false;
   if(p.kind==='Project'&&p.chain==='solana'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(query))return query===p.address||query===p.pair;
   if(!terms.every(term=>(p.label+' '+p.kind+' '+(p.aliases||'')).toLowerCase().includes(term)))return false;
   if(projectMode&&!isAddress(query)){
    const key=identity(p);
    if(seenProjects.has(key))return false;
    seenProjects.add(key);
   }
   return true;
  });
  if(terms.length){
   const q=terms.join(' ');
   const rank=p=>[p.address,p.pair].some(s=>s&&s.toLowerCase()===q)?0:String(p.label).toLowerCase()===q?1:String(p.label).toLowerCase().startsWith(q)?2:3;
   all.sort((a,b)=>rank(a)-rank(b));
  }
  matches=all.slice(0,120);
  for(const b of finder.querySelectorAll('[data-search-kind]'))b.setAttribute('aria-pressed',String(b.dataset.searchKind===mode));
  finder.querySelector('[data-finder-count]').textContent=all.length?(all.length>120?'Showing 120 of '+all.length+' matches. Keep typing to narrow them.':all.length+(all.length===1?' match':' matches')):mode==='saved'&&!axoShortcuts.length?'Choose Tools → Save to keep a stream here.':mode==='projects'?'No matching projects. Search uses loaded pools and your Watchlist.':'No matches. Try a different name or search All.';
  if(mode==='projects'&&all.length)count.textContent+=' · Loaded pools and Watchlist';
  showSuggestions(query);
  renderMatches();
  if(projectMode&&term&&!isAddress(query)&&isName(term))lookupName(query,term);
 }
 function renderMatches(append=false){
  const results=finder.querySelector('[data-finder-results]');
  const from=append?results.childElementCount:0;
  const html=matches.slice(from).map((p,n)=>{
   const i=n+from;
   if(mode==='projects'&&p.kind==='Project')return '<button type="button" data-project-result data-finder-index="'+i+'" title="'+esc(p.title||p.label)+'">'+projectLine(p)+'</button>';
   const detail=p.detail||p.kind;
   const source=p.chain?axoShortcutBar.querySelector('[data-common-stream="'+CSS.escape(p.chain)+'"]'):p.element?.();
   const icon=source?.querySelector('svg')?.outerHTML||axoHeaderSvg(p.kind==='Saved'?'<path d="M6 4h12v17l-6-4-6 4z"/>':'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>');
   return '<button type="button" data-finder-index="'+i+'" title="'+esc(p.title||p.label)+'"><i aria-hidden="true">'+icon+'</i><span>'+esc(p.label)+'</span><small>'+esc(detail)+'</small></button>';
  }).join('');
  if(append)results.insertAdjacentHTML('beforeend',html);
  else{results.innerHTML=html;results.scrollTop=0;}
 }
 function openFinder(scope='all',initial=''){
  if(finder.open||modalOpen||document.querySelector('dialog[open]'))return;
  projectChain='';mode=scope;projects=window.AxoStreamGuide?.projects()||[];opener=document.activeElement;
  field.value=initial;search();finder.showModal();field.focus();
 }
 window.addEventListener('axo:find-contract',e=>openFinder('projects',e.detail));
 finder.addEventListener('input',e=>{if(e.target===field&&!e.isComposing)search();});
 finder.addEventListener('compositionend',search);
 finder.addEventListener('close',()=>{
  if(finder.open)return;
  clearLookup();
  if(opener?.isConnected)opener.focus({preventScroll:true});
  opener=null;matches=[];projects=[];
 });
 finder.addEventListener('click',e=>{
  if(e.target===finder||e.target.closest('[data-finder-close]')){finder.close();return;}
  const network=e.target.closest('[data-project-net]');
  if(network||e.target.closest('[data-project-retry]')){
   if(network)projectChain=network.dataset.projectNet;
   search();return;
  }
  const filter=e.target.closest('[data-search-kind]');
  const chain=e.target.closest('[data-lookup-chain]');
  if(chain){void lookupAddress(chain.dataset.lookupChain);return;}
  const recent=e.target.closest('[data-quick-view]');
  if(recent){
   const item=quick[Number(recent.dataset.quickView)];
   if(!item?.stay){opener=null;finder.close();}
   item?.run();return;
  }
  if(filter){mode=filter.dataset.searchKind;projectChain='';search();field.focus();return;}
  const b=e.target.closest('[data-finder-index]');
  if(b){const item=matches[Number(b.dataset.finderIndex)];opener=null;finder.close();if(item?.run)item.run();else item?.element()?.click();}
 });
 finder.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation();finder.close();return;
  }
  const rows=[...finder.querySelectorAll('[data-finder-index]')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   if(!rows.length)return;
   e.preventDefault();
   const i=rows.indexOf(document.activeElement);
   const next=i<0?(e.key==='ArrowDown'?0:rows.length-1):(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;
   rows[next].focus();
  }else if(e.key==='Enter'&&e.target===field){
   e.preventDefault();
   const options=helper.querySelectorAll('[data-lookup-chain]');
   if(mode==='projects'&&lookup)return;
   if(options.length&&rows.length!==1)(rows[0]||options[0]).focus();
   else if(mode==='projects'&&rows.length>1)rows[0].focus();
   else if(rows.length>1&&matches[0]?.kind==='Project'&&matches[1]?.kind==='Project'&&matches[0].label===matches[1].label)rows[0].focus();
   else if(!rows.length&&mode==='all'&&quick[0]?.stay)quick[0].run();
   else rows[0]?.click();
  }
 });
 document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!modalOpen){e.preventDefault();openFinder();}});
 document.addEventListener('click',e=>{if(e.target.closest('[data-public-find]'))openFinder('projects');else if(e.target.closest('[data-find-cards]'))openFinder('cards');else if(e.target.closest('[data-find-stream]'))openFinder();const back=e.target.closest('[data-stream-back]');if(back&&!back.disabled){const previous=axoStreamBack.at(-1);desiredScroll=positions.get(previous)??0;}},true);
 const go=axoGoStream;axoGoStream=function(value,push=true){const scroll=scrollY,index=axoStreamBack.length,restore=desiredScroll;desiredScroll=null;clearDraft(false);undo=null;const result=go(value,push);if(push!==false&&axoStreamBack.length>index)positions.set(axoStreamBack[index],scroll);updateNavigation();const epoch=++navEpoch;requestAnimationFrame(()=>{if(epoch!==navEpoch)return;window.scrollTo({top:restore??0,behavior:'instant'});if(window.AxoStreamGuide)return;const active=axoShortcutBar.querySelector('.axo-common-group [aria-current="page"]'),group=active?.parentElement;if(active&&group&&group.scrollWidth>group.clientWidth)group.scrollTo({left:Math.max(0,active.offsetLeft-group.offsetLeft-group.clientWidth/2),behavior:'instant'});});return result;};

 function clearDraft(refresh=true){clearTimeout(rangeTimer);draftError='';draftKeys=[];for(const el of document.querySelectorAll('[data-discovery-range]')){delete el.dataset.discoveryDraft;el.removeAttribute('aria-invalid');if(axoStream.discovery)el.value=helpers.format(axoStream.discovery[el.dataset.discoveryRange]);}if(refresh&&axoStream.type==='discovery')axoFocusRender();}
 function remember(){undo={id:axoStream.id,discovery:structuredClone(axoStream.discovery)};}
 function apply(d,{id=axoStream.id}={}){clearDraft(false);axoStream.discovery=d;axoStream.id=id;discoverySave();render(true);void discoveryLoad();}
 window.axoDiscoveryStyle=function(style){
  if(axoStream.type!=='discovery'||style!=='all'&&!Object.hasOwn(discoveryCategories,style))return;
  if(draftError){$('axoFocus').querySelector('[aria-invalid=true]')?.focus();return;}
  remember();
  const categories=style==='all'?Object.keys(discoveryCategories):[style];
  apply({...axoStream.discovery,categories},{id:['sniper','degen'].includes(style)?style:null});
 };
 window.axoDiscoveryRangeInput=function(el){
  clearTimeout(rangeTimer);el.dataset.discoveryDraft='true';const fields=[...$('axoFocus').querySelectorAll('[data-discovery-range]')],d={...axoStream.discovery},errors=[];
  for(const field of fields){const key=field.dataset.discoveryRange,r=helpers.parse(field.value,key.startsWith('score')?100:1e15);if(!r.valid)errors.push({keys:[key],message:(field.getAttribute('aria-label')||'Amount')+' needs a nonnegative amount'+(key.startsWith('score')?' up to 100.':', for example 50k or 1m.')});else d[key]=r.value;}
  errors.push(...helpers.validate(d));draftError=errors[0]?.message||'';draftKeys=[...new Set(errors.flatMap(x=>x.keys))];
  for(const field of fields){if(draftKeys.includes(field.dataset.discoveryRange))field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');}
  if(errors.length){axoFocusRender();return;}
  for(const field of fields)delete field.dataset.discoveryDraft;axoStream.discovery=d;discoverySave();rangeTimer=setTimeout(()=>render(true),250);
 };
 function enhanceFilters(){
  if(axoStream.type!=='discovery')return;const controls=$('axoFocus').querySelector('.discovery-controls');if(!controls)return;
  let details=controls.querySelector('.axo-advanced-filters');if(!details){details=document.createElement('details');details.className='axo-advanced-filters';details.innerHTML='<summary><span data-extra-filter-label>More filters</span></summary><p class="mini">Amounts accept 50k, 1m or 100,000. Changes apply when the ranges are valid.</p>';controls.querySelector('.discovery-category').after(details);for(const selector of ['.discovery-ranges','.discovery-requirements']){const el=controls.querySelector(selector);if(el)details.append(el);}const info=document.createElement('div');info.className='axo-filter-chips';info.setAttribute('aria-label','Active extra filters');details.before(info);const error=document.createElement('div');error.className='axo-filter-error';error.id='axoFilterError';error.setAttribute('role','status');details.after(error);const recovery=document.createElement('div');recovery.className='axo-filter-recovery';controls.querySelector('.discovery-status').after(recovery);}
  for(const field of controls.querySelectorAll('[data-discovery-range]')){field.type='text';field.inputMode='decimal';field.setAttribute('aria-describedby','axoFilterError');if(field!==document.activeElement&&field.dataset.discoveryDraft!=='true')field.value=helpers.format(axoStream.discovery[field.dataset.discoveryRange]);}
  const chips=helpers.chips(axoStream.discovery),strip=controls.querySelector('.axo-filter-chips');strip.innerHTML=chips.map(c=>'<button type="button" class="btn" data-clear-filter="'+esc(c.key)+'" aria-label="Remove filter: '+esc(c.label)+'">'+esc(c.label)+' <span aria-hidden="true">×</span></button>').join('')+(undo?'<button type="button" class="btn" data-filter-undo>Undo filter change</button>':'');
  controls.querySelector('[data-extra-filter-label]').textContent='More filters'+(chips.length?' · '+chips.length+' active':'');
  const savedError=helpers.validate(axoStream.discovery)[0]?.message;
  controls.querySelector('.axo-filter-error').innerHTML=draftError?'<span>'+esc(draftError)+' Changes are not applied.</span> <button type="button" class="btn" data-discard-filter-edits>Discard edits</button>':savedError?'<span>'+esc(savedError)+' Adjust these ranges or reset filters.</span>':'';
  if(draftError||savedError)details.open=true;
  const d=axoStream.discovery,count=discoveryPicks().length,loading=d.categories.some(c=>discoveryJobs.has(discoveryRequestKey(c,axoStream.chain))),recovery=controls.querySelector('.axo-filter-recovery');
  recovery.innerHTML=!count?(!d.categories.length?'<button class="btn" data-recover-categories>Include project categories</button>':!d.chains.length?'<button class="btn" data-recover-chains>Include all chains</button>':chips.length?'<button class="btn" data-clear-extra-filters>Clear extra filters</button>':!loading?'<button class="btn" data-retry-discovery>Retry collection</button>':''):'';
 }
 const focus=axoFocusRender;axoFocusRender=function(...args){const result=focus(...args);enhanceFilters();return result;};
 const renderBase=render;render=function(...args){const result=renderBase(...args);updateNavigation();return result;};
 document.addEventListener('click',e=>{
  if(axoStream.type!=='discovery')return;const b=e.target.closest('[data-clear-filter],[data-filter-undo],[data-discard-filter-edits],[data-discovery-reset],[data-clear-extra-filters],[data-recover-categories],[data-recover-chains],[data-retry-discovery]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(b.hasAttribute('data-discard-filter-edits')){clearDraft();return;}
  if(b.hasAttribute('data-filter-undo')){if(undo){const previous=undo;undo=null;apply(previous.discovery,{id:previous.id});}return;}
  if(b.hasAttribute('data-retry-discovery')){for(const c of axoStream.discovery.categories)discoveryData.delete(discoveryRequestKey(c,axoStream.chain));void discoveryLoad();axoFocusRender();return;}
  remember();const d={...axoStream.discovery};if(b.hasAttribute('data-discovery-reset')){apply(discoverySettings(),{id:null});return;}
  if(b.hasAttribute('data-recover-categories'))d.categories=[...discoveryDefaults.categories];else if(b.hasAttribute('data-recover-chains'))d.chains=[...discoveryDefaults.chains];else if(b.hasAttribute('data-clear-extra-filters')){for(const [key]of helpers.ranges){d[key+'Min']=key==='liq'?1000:null;d[key+'Max']=null;}for(const key of Object.keys(helpers.requirements))d[key]=false;}else{const key=b.dataset.clearFilter;if(Object.hasOwn(helpers.requirements,key))d[key]=false;else if(helpers.ranges.some(([k])=>key===k+'Min'||key===k+'Max'))d[key]=key==='liqMin'?1000:null;}
  apply(d);
 },true);
 document.addEventListener('focusout',e=>{if(e.target.matches?.('[data-discovery-range]')&&!draftError)setTimeout(()=>{if(axoStream.type==='discovery')axoFocusRender();},0);});
 const css=document.createElement('style');css.textContent=`
 .stream-heading{gap:8px}.axo-home-heading{flex-wrap:wrap}.axo-market-context.home{margin-inline-start:auto;min-width:0}.axo-market-context.home[open]{flex:1 1 100%}.axo-market-context>summary{width:max-content;max-width:100%;padding:7px 10px;min-height:34px;align-content:center;cursor:pointer;color:var(--ax-text);font-size:12px;border:1px solid var(--ax-border);border-radius:7px;background:var(--ax-surface)}.axo-market-context>summary[hidden]{display:none}.axo-market-context.home[open]>summary{margin-bottom:8px}.stream-heading .axo-intel-shortcuts{margin:0 0 0 auto;flex:none}.stream-heading .axo-intel-shortcuts .btn{min-width:34px;min-height:34px}
 @media(max-width:550px){.axo-home-heading #axoStreamStatus{display:none}.stream-heading .axo-intel-shortcuts .btn{padding:5px;min-width:34px;min-height:34px}}
 .axo-navigation-context{flex:1 1 100%;display:flex;align-items:center;gap:8px;min-width:0}.axo-navigation-context>[data-current-stream]{font-size:11px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.axo-navigation-context button{min-height:30px;font-size:10px;padding:5px 8px;flex:none}.axo-navigation-context kbd{font:9px system-ui;color:var(--ax-muted);margin-left:5px}.axo-ux-nav{gap:7px}.axo-ux-nav .axo-stream-toolbar{gap:6px}.axo-ux-nav .axo-saved-group{flex:1 1 100%;flex-wrap:wrap;gap:5px}.axo-ux-nav .axo-stream-settings{margin-left:auto}.axo-ux-nav .axo-stream-settings details>summary{width:30px;height:30px;min-width:30px;min-height:30px;padding:5px}.axo-ux-nav .axo-saved-icons{max-width:50%;overflow-x:auto;flex-wrap:nowrap}
 .axo-advanced-filters{padding:7px 0;border-block:1px solid var(--ax-border);margin:7px 0}.axo-advanced-filters>summary{font-size:11px;cursor:pointer;min-height:28px;align-content:center;color:var(--ax-text)}.axo-advanced-filters .discovery-ranges{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:9px;margin:10px 0}.axo-advanced-filters .discovery-ranges fieldset{min-width:0;padding:7px;gap:6px;display:flex;flex:initial}.axo-advanced-filters .discovery-ranges input{width:0;flex:1;max-width:none;min-width:0;min-height:32px;font:12px system-ui;padding:5px;background:var(--ax-inset);border:1px solid var(--ax-border);border-radius:4px}.discovery-requirements{display:flex;flex-wrap:wrap;gap:8px}.discovery-requirements label{display:flex;align-items:center;gap:5px;min-height:30px;font-size:11px}.discovery-requirements input{width:16px;height:16px}.axo-filter-chips,.axo-filter-recovery{display:flex;flex-wrap:wrap;gap:5px}.axo-filter-chips:empty,.axo-filter-error:empty,.axo-filter-recovery:empty{display:none}.axo-filter-chips button,.axo-filter-recovery button,.axo-filter-error button{font-size:10px;min-height:28px;padding:4px 7px}.axo-filter-error{font-size:11px;color:var(--ax-amber);line-height:1.5;margin:5px 0}.axo-advanced-filters input[aria-invalid=true]{outline:2px solid var(--ax-amber)}
 .axo-stream-finder{border:1px solid var(--ax-border);border-radius:14px;background:var(--ax-surface);color:var(--ax-text);width:min(460px,calc(100vw - 24px));max-height:80dvh;box-sizing:border-box;padding:18px;box-shadow:0 20px 80px #0006}.axo-stream-finder::backdrop{background:#0007}.axo-stream-finder h2{font-size:16px}.axo-stream-finder label{display:block;font-size:11px;margin:14px 0 6px}.axo-stream-finder input{box-sizing:border-box;width:100%;min-height:42px;padding:10px;border-radius:7px;border:1px solid var(--ax-border);background:var(--ax-inset);color:var(--ax-text);font:14px system-ui}.axo-stream-finder [data-finder-results]{display:grid;gap:4px;max-height:45dvh;overflow:auto}.axo-stream-finder [data-finder-index]{text-align:left;display:flex;justify-content:space-between;gap:10px;min-height:40px;border:1px solid transparent;border-radius:6px;padding:9px;background:var(--ax-raised);color:var(--ax-text);font:12px system-ui;cursor:pointer}.axo-stream-finder small{font:10px system-ui;color:var(--ax-muted)}.axo-stream-finder :focus-visible,.axo-navigation-context :focus-visible,.axo-filter-chips :focus-visible{outline:2px solid var(--ax-action);outline-offset:2px}
 @media(max-width:700px){.axo-ux-nav .axo-common-group{flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin;padding:3px 1px 5px}.axo-ux-nav .axo-common-group .axo-stream-icon{flex:none;min-width:30px;min-height:30px}.axo-ux-nav .axo-common-group .axo-shortcut-label{display:none}.axo-ux-nav .axo-saved-group{margin:0}.axo-navigation-context kbd{display:none}.axo-advanced-filters .discovery-ranges{grid-template-columns:1fr 1fr}.axo-advanced-filters .discovery-ranges input{font-size:12px}.axo-ux-nav .axo-stream-settings .instrument-popover{top:170px;max-height:calc(100dvh - 190px)}.axo-stream-finder{padding:14px}.axo-filter-chips{margin-top:4px}}
 @media(max-width:430px){.axo-advanced-filters .discovery-ranges{grid-template-columns:1fr}.axo-advanced-filters .discovery-ranges input{font-size:16px;min-height:38px}}
 @media(max-width:360px){.axo-ux-nav .axo-saved-icons{max-width:20%}}
 `;document.head.append(css);updateNavigation();axoFocusRender();layout();
})();
