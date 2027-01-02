/* A local index of mounted cards. Only the original stream and card controls do navigation. */
(()=>{
 const board=$('board'),rail=document.querySelector('.utility-rail');
 const labels={home:'Home',new:'Discovery',watchlist:'Watchlist',launchpads:'Launchpads',hatchery:'Hatchery',news:'News',
  momentum:'Momentum',axo:'AXO',sniper:'Sniper',degen:'Degen',paper:'AXO Trader',portfolio:'Portfolio',
  'risk-review':'Risk',changes:'Changes','research-review':'Research',rebounds:'Rebounds'};
 labels.sentinel='Sentinel';
 const leading=['home','new','watchlist','news','changes','paper','launchpads','sentinel','hatchery'];
 const svg=axoHeaderSvg;
 const icons={
  spark:svg('<path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z"/>'),
  layers:svg('<path d="m3 7 9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5"/>'),
  target:svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>'),
  chart:svg('<path d="M3 3v18h18M8 16v-6m5 6V5m5 11v-4"/>'),
  trend:svg('<path d="m3 18 7-7 4 4 7-9m-6 0h6v6"/>'),
  star:svg('<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'),
  people:svg('<circle cx="9" cy="8" r="3"/><path d="M2 20v-1a7 5 0 0 1 14 0v1M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6"/>'),
  bell:svg('<path d="M4 17h16l-2-3V9a6 6 0 1 0-12 0v5zM10 20q2 3 4 0"/>'),
  news:svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h4m-4 4h10M7 16h10m-3-7h3"/>'),
  shield:svg('<path d="M4 5l8-3 8 3v5q0 8-8 12-8-4-8-12zm5 6 2 2 4-4"/>'),
  pulse:svg('<path d="M2 12h5l3-9 4 18 3-9h5"/>'),
  menu:svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'),
  back:svg('<path d="M20 12H4m7-7-7 7 7 7"/>'),
  find:svg('<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>'),
  cards:svg('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="15" width="7" height="5" rx="1.3"/><rect x="14" y="15" width="7" height="5" rx="1.3"/>'),
  up:svg('<path d="M5 11l7-7 7 7M12 5v15"/>'),
  left:svg('<path d="m15 6-6 6 6 6"/>'),right:svg('<path d="m9 6 6 6-6 6"/>')
 };
 const find=document.querySelector('[data-find-stream]');
 find.innerHTML=icons.cards+'<span>Browse all</span>';
 find.setAttribute('aria-label','Find streams, projects and cards');
 find.setAttribute('aria-keyshortcuts','Control+k Meta+k');
 find.title='Find streams, projects, saved views and cards · '+(navigator.platform.includes('Mac')?'⌘ K':'Ctrl K');
 document.querySelector('.axo-navigation-context [data-stream-back]').innerHTML=icons.back;
 const button=(key,title,html)=>{
  const el=document.createElement('button');
  el.type='button';el.dataset[key]='';el.title=title;el.setAttribute('aria-label',title);el.innerHTML=html;return el;
 };
 // Keep rarely used controls together, with the original elements and handlers.
 const nav=axoShortcutBar.closest('.axo-ux-nav'),tools=button('streamTools','Stream tools and settings',svg('<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>')+'<span>Tools</span>');
 tools.setAttribute('aria-expanded','false');
 nav.append(tools);
 const extras=document.createElement('div');
 extras.className='as-extras';
 tools.setAttribute('aria-controls','asStreamTools');
 for(const el of [document.querySelector('.axo-token-strip'),$('connection'),$('refresh'),$('axoCredits')])if(el)extras.append(el);
 function toggleTools(open){
  nav.classList.toggle('as-expanded',open);
  tools.setAttribute('aria-expanded',String(open));
  if(!open)for(const d of nav.querySelectorAll('details[open]'))d.open=false;
  requestAnimationFrame(layout);
 }
 tools.addEventListener('click',e=>{
  const open=!nav.classList.contains('as-expanded');
  toggleTools(open);
  if(open&&e.detail===0)nav.querySelector('[data-stream-save]')?.focus({preventScroll:true});
 });
 nav.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('as-expanded')&&!nav.querySelector('details[open]')){
   toggleTools(false);tools.focus();
  }
 });
 const previous=button('navPrev','Previous streams',icons.left);
 const next=button('navNext','More streams',icons.right);
 let group;
 const arrows=()=>{
  const slack=group.scrollWidth-group.clientWidth;
  previous.hidden=group.scrollLeft<2;
  next.hidden=slack-group.scrollLeft<2;
 };
 function fitGroup(){
  // Give the six everyday streams one clean row and keep the rest scrollable.
  const first=[...group.querySelectorAll('[data-common-stream]')].slice(0,6);
  const width=first.reduce((sum,b)=>sum+b.getBoundingClientRect().width,0);
  group.style.setProperty('--as-menu-size',Math.ceil(width+5*(first.length-1)+4)+'px');
  arrows();
 }
 const groupSize=new ResizeObserver(fitGroup);
 for(const control of [previous,next])control.addEventListener('click',()=>{
  const direction=control===previous?-1:1;
  group.scrollBy({left:direction*Math.max(120,group.clientWidth*.7),behavior:'instant'});
  arrows();
  if(control.hidden)(direction===1?previous:next).focus({preventScroll:true});
 });
 function showActive(){
  const item=group.querySelector('[aria-current="page"]');
  if(item){
   const active=item.getBoundingClientRect(),box=group.getBoundingClientRect();
   if(active.left<box.left||active.right>box.right)group.scrollLeft+=active.left-box.left-8;
  }
  arrows();
 }
 function shortcuts(){
  groupSize.disconnect();
  const left=group?.scrollLeft||0;
  group?.removeEventListener('scroll',arrows);
  group=axoShortcutBar.querySelector('.axo-common-group');
  const saved=axoShortcutBar.querySelector('.axo-saved-group');
  saved.id='asStreamTools';
  saved.prepend(extras);
  const names=['Feeds','Chains','Filters','Research','Layout'];
  saved.querySelectorAll('.axo-stream-settings summary').forEach((el,i)=>{el.dataset.shortTitle=names[i]||el.title;});
  saved.querySelector('[data-stream-save]').textContent='＋ Save';
  saved.querySelector('[data-stream-manage]').textContent='Manage';
  const controls=[...group.querySelectorAll('[data-common-stream]')];
  for(const key of leading){
   const el=controls.find(b=>b.dataset.commonStream===key);
   if(el)group.append(el);
  }
  for(const b of controls){
   const key=b.dataset.commonStream;
   if(!leading.includes(key))group.append(b);
   if(!b.querySelector('.ag-label')&&labels[key]){
    const label=document.createElement('span');label.className='ag-label';label.textContent=labels[key];b.append(label);
   }
  }
  group.before(previous);group.after(next);
  group.scrollLeft=left;
  group.addEventListener('scroll',arrows,{passive:true});groupSize.observe(group);
  for(const b of [...group.querySelectorAll('[data-common-stream]')].slice(0,6))groupSize.observe(b);
  requestAnimationFrame(()=>{fitGroup();showActive();});
 }
 const renderShortcuts=axoRenderShortcuts;
 axoRenderShortcuts=function(...args){const result=renderShortcuts(...args);shortcuts();return result;};
 shortcuts();
 const section=document.createElement('nav');
 section.className='ag-index';section.setAttribute('aria-label','Cards in this stream');
 const jumpButton=button('findCards','Find a card in this stream',icons.find);
 section.innerHTML='<div class="ag-index-title"><h2>Jump to card</h2><span data-index-count></span></div><div class="ag-links"></div>';
 section.firstElementChild.append(jumpButton);
 const links=section.lastElementChild;
 const views=document.createElement('nav');
 views.className='ag-views';views.setAttribute('aria-label','Stream sections');
 rail.append(views,section);
 const browse=button('exploreStream','Explore this stream',icons.menu+'<span>Explore</span>');
 browse.setAttribute('aria-haspopup','dialog');
 document.querySelector('.axo-ux-nav').append(browse);
 const drawer=document.createElement('dialog');
 drawer.className='ag-drawer';drawer.setAttribute('aria-label','Explore this stream');
 drawer.innerHTML='<div class="ag-drawer-head"><b>Explore this stream</b><button type="button" class="btn" aria-label="Close stream menu" autofocus>×</button></div>';
 document.body.append(drawer);
 const narrow=matchMedia('(max-width:1000px)');
 function closeGuide(){
  if(!drawer.open)return;
  drawer.close();rail.append(views,section);
 }
 function openGuide(){
  if(drawer.open||!narrow.matches)return;
  updateViews();drawer.append(views,section);drawer.showModal();drawer.scrollTop=0;
 }
 browse.addEventListener('click',openGuide);
 drawer.addEventListener('cancel',e=>{e.preventDefault();closeGuide();});
 drawer.addEventListener('click',e=>{if(e.target===drawer||e.target.closest('.ag-drawer-head button'))closeGuide();});
 narrow.addEventListener('change',closeGuide);
 jumpButton.addEventListener('click',closeGuide);
 const dock=document.createElement('div');dock.className='ag-dock';
 const menu=button('openGuide','Explore this stream',icons.menu);
 menu.addEventListener('click',openGuide);
 dock.append(menu,button('jumpTop','Back to stream controls',icons.up));
 document.body.append(dock);
 let items=[],byId=new Map(),frame=0,active='',stream=null;
 let paths=[],previousGuide='',guideFrame=0;
 function bestSetup(){
  const {sample,chain,hours}=window.axoDeskSnapshot?.()||{};
  const {type,project}=axoStream,desk=AxoTradingDesk;
  const scope=type==='home'?chain:type==='paper'?window.AxoTrader?.chain():axoStream.chain;
  let subtitle=scope?axoChainNames[scope]:'All chains',allowed=null;
  const exact=pool=>pool?.address&&(pool.pair||pool.pool)?desk.poolKey(pool):'';
  if(type==='project'){
   allowed=new Set([exact(project)]);subtitle='This pool';
  }else if(type==='watchlist'){
   allowed=new Set(watchOverviewRows().map(r=>exact(r.p)));subtitle='Your follows';
  }else if(type==='discovery'){
   allowed=new Set(discoveryPicks().map(exact));subtitle='Filtered pools';
  }else if(['launchpads','launchpad','rebound','hatchery','portfolio'].includes(type)){
   const ids=[...board.querySelectorAll('[data-project-dashboard],[data-lp-project],[data-project-row]')];
   allowed=new Set(ids.map(el=>{
    const id=el.dataset.projectDashboard||el.dataset.lpProject||el.dataset.projectRow;
    return exact(axoProjectMap.get('project-'+id)||axoProjectMap.get(id));
   }));
   for(const node of board.querySelectorAll('[data-card^="project-"]'))allowed.add(exact(axoProjectMap.get(node.dataset.card)));
   for(const node of board.querySelectorAll('[data-eco-project]')){
    const id=node.dataset.ecoProject;
    allowed.add(exact(axoEco.markets.get(id)||ecoProject(id)?.market));
   }
   for(const node of board.querySelectorAll('[data-desk-inspect]'))allowed.add(node.dataset.deskInspect);
   subtitle='In this stream';
  }else if(type==='axo'){
   allowed=new Set([exact({chain:'robinhood',address:ecoAxoToken,pair:ecoAxoPool})]);subtitle='AXO';
  }
  const rows=new Map((sample?.rows||[]).map(r=>[exact(r.project),r]));
  const ranked=desk.rankedSignals(sample?.signals,scope,hours||1,Date.now()).filter(s=>{
   const row=rows.get(s.key);
   if(!row||row.promoted||row.outside||row.project.observationStatus==='stale'||!axoSuggestedProject(row.project))return false;
   if(window.AxoMarkets){
    const f=AxoMarkets.facts(row.project,row);
    if(f.blocked||!AxoMarkets.conviction(f))return false;
   }
   return (!allowed||allowed.has(s.key))&&row?.quality==='current'&&!row.risk?.excluded&&row.execution?.status!=='restriction'&&desk.fresh(row.project.seenAt,Date.now());
  });
  const normal=ranked.filter(s=>rows.get(s.key).project.change1<100);
  const picked=normal.find(s=>s.stage==='review')||normal[0]||ranked[0];
  if(!picked)return {subtitle};
  const p=rows.get(picked.key).project;
  return {subtitle,key:picked.key,label:p.symbol||p.name,chain:axoChainNames[p.chain],at:picked.observedAt,
   score:picked.conviction,extreme:p.change1>=100,review:picked.stage==='review',change:Number.isFinite(p.change1)?(p.change1>0?'+':'')+p.change1.toFixed(1)+'%':'—'};
 }
 function highlight(s){
  if(!s.key)return '<div class="ag-signal ag-quiet"><small>'+esc(s.subtitle)+'</small><span>No current setup</span></div>';
  return '<button type="button" class="ag-signal" data-path="inspect-setup" title="Inspect this exact pool"><small>'+esc(s.subtitle)+' · '+(s.extreme?'Outlier · watch only':s.review?'Review':'Watch only')+'</small>'+
   '<strong>'+esc(s.label)+' ↗</strong><b>'+esc(s.change)+' 1h</b><span>'+esc(s.chain)+' · Conviction '+esc(s.score)+'/100 · '+new Date(s.at).toISOString().slice(11,16)+' UTC</span></button>';
 }
 function updateViews(){
  guideFrame=0;
  if(typeof axoStreamPaths!=='function')return;
  const state=axoStreamPaths({board,items,jump});
  const lead=bestSetup();
  state.lead=lead;
  paths=[...state.views,...state.related];
  if(lead.key)paths.push({key:'inspect-setup',run:()=>window.axoInspectSetup(lead.key)});
  const signature=JSON.stringify(state);
  if(signature===previousGuide)return;
  previousGuide=signature;
  const focused=views.contains(document.activeElement)?document.activeElement?.dataset.path:null;
  const action=(item,small=false)=>'<button type="button" data-path="'+esc(item.key)+'"'+(item.current?' aria-current="true"':'')+'>'+
   (small?'':icons[item.icon])+'<span>'+esc(item.label)+'</span>'+(small?icons.right:'')+'</button>';
  const displayFocus=document.activeElement?.hasAttribute('data-ax-display');
  const home=axoStream.type==='home';
  const core=['desk-today','desk-radar','desk-alpha','desk-pools','desk-results'];
  const primary=home?core.map(k=>state.views.find(p=>p.key===k)).filter(Boolean):state.views;
  const mainTabs=['desk-markets','desk-setups','desk-positions','desk-personal'];
  const more=home?state.views.filter(p=>!core.includes(p.key)&&!mainTabs.includes(p.key)):[];
  const expanded=views.querySelector('.as-other')?.open||more.some(p=>p.current);
  const focusedOther=document.activeElement===views.querySelector('.as-other summary');
  views.innerHTML='<h2>'+esc(state.title)+'</h2><button class="ax-display" type="button" aria-label="Display, sound and keyboard settings" title="Display, sound and keyboard settings" aria-haspopup="dialog" data-ax-display>'+
    svg('<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>')+'</button><p>'+esc(state.hint)+'</p><div class="ag-paths">'+
    primary.map(item=>action(item)).join('')+'</div>'+(more.length?'<details class="as-other"'+(expanded?' open':'')+'><summary>More tools & community</summary>'+more.map(item=>action(item)).join('')+'</details>':'')+highlight(lead)+
    (!home&&state.related.length?'<div class="ag-related"><b>Related</b>'+state.related.map(item=>action(item,true)).join('')+'</div>':'');
  if(focused)views.querySelector('[data-path="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
  if(focusedOther)views.querySelector('.as-other summary')?.focus({preventScroll:true});
  if(displayFocus)views.querySelector('[data-ax-display]')?.focus({preventScroll:true});
 }
 function queueViews(){if(!guideFrame)guideFrame=requestAnimationFrame(updateViews);}
 views.addEventListener('click',e=>{
  const b=e.target.closest('[data-path]');
  if(!b)return;
  const item=paths.find(p=>p.key===b.dataset.path);
  closeGuide();
  item?.run();queueViews();
 });
 document.addEventListener('change',queueViews);
 const pathWatch=new MutationObserver(queueViews);
 setInterval(()=>{if(!document.hidden)queueViews();},15000);
 pathWatch.observe($('axoFocus'),{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 pathWatch.observe(board,{subtree:true,attributes:true,attributeFilter:['aria-pressed','aria-selected']});
 // Keep the original handlers and state. The popover carries no duplicate card IDs.
 const actions=document.createElement('div');
 actions.className='ag-actions';actions.id='axoCardOptions';actions.popover='auto';
 actions.setAttribute('role','group');document.body.append(actions);
 const extra=[
  ['[data-info-like]','Show more like this','Remove like'],
  ['[data-info-dislike]','Show less like this','Remove dislike'],
  ['[data-pin]','Pin to top','Unpin card'],
  ['[data-hide]','Hide this card']
 ];
 let origin;
 function placeActions(){
  if(!('showPopover' in actions)||!actions.matches(':popover-open'))return;
  if(!origin?.isConnected){actions.hidePopover();return;}
  const r=origin.getBoundingClientRect(),h=actions.offsetHeight;
  const bottom=Math.min(innerHeight,$('askForm')?.getBoundingClientRect().top||innerHeight);
  if(r.bottom<30||r.top>bottom){actions.hidePopover();return;}
  actions.style.left=Math.max(8,Math.min(innerWidth-8,r.right)-actions.offsetWidth)+'px';
  actions.style.top=Math.max(8,Math.min(innerHeight-h-8,r.bottom+h+8>bottom?r.top-h-4:r.bottom+4))+'px';
 }
 function addOptions(tools,label){
  if(!('showPopover' in actions))return;
  if(!tools||tools.querySelector('[data-card-options]')||!extra.some(([key])=>tools.querySelector(key)))return;
  const more=button('cardOptions','Options for '+label,svg('<path stroke-width="3.5" stroke-linecap="round" d="M5 12h.01M12 12h.01M19 12h.01"/>'));
  more.className='iconbtn';
  more.setAttribute('popovertarget',actions.id);
  tools.append(more);
 }
 board.addEventListener('click',e=>{
   const more=e.target.closest('[data-card-options]');
   if(!more)return;
   const tools=more.closest('.card-tools');
   if(origin===more&&actions.matches(':popover-open'))return;
   origin=more;
   actions.setAttribute('aria-label',more.title);
   actions.replaceChildren();
   for(const [key,off,on] of extra){
    const target=tools.querySelector(key);
    if(!target||target.disabled||target.hidden)continue;
    const item=document.createElement('button');
    item.type='button';
    const marked=target.matches('[aria-pressed=true],.pinned');
    item.textContent=marked&&on?on:off;
    if(on)item.setAttribute('aria-pressed',String(marked));
    const graphic=target.querySelector('svg')?.cloneNode(true);
    if(graphic)item.prepend(graphic);
    else item.insertAdjacentHTML('afterbegin',key==='[data-pin]'?svg('<path d="M6 4h12m-10 0v7l-3 4h14l-3-4V4m-4 11v6"/>'):svg('<path d="m6 6 12 12M6 18 18 6"/>'));
    item.addEventListener('click',()=>{actions.hidePopover();if(target.isConnected)target.click();});
    actions.append(item);
   }
   requestAnimationFrame(placeActions);
 });
 actions.addEventListener('toggle',placeActions);
 function updateActive(){
  frame=0;
  placeActions();
  const offset=(document.querySelector('.axo-discovery-ribbon')?.offsetHeight||0)+20;
  const bottom=Math.min(innerHeight,$('askForm')?.getBoundingClientRect().top||innerHeight);
  dock.hidden=scrollY<Math.max(250,innerHeight*.45);
  if(!items.length||section.offsetWidth===0)return;
  let nearest=null,distance=Infinity;
  for(const item of items){
   const box=item.node.getBoundingClientRect();
   if(!box.height||box.bottom<=offset||box.top>=bottom)continue;
   const d=box.top<=offset?0:box.top-offset;
   if(d<distance){nearest=item;distance=d;if(!d)break;}
  }
  const id=nearest?.id||'';
  if(active===id)return;
  active=id;
  for(const node of links.children){
   if(node.dataset.cardJump===id){
    node.setAttribute('aria-current','location');
    if(!links.matches(':hover,:focus-within')&&links.scrollHeight>links.clientHeight){
     const y=node.offsetTop-links.scrollTop;
     if(y<0||y+node.offsetHeight>links.clientHeight)links.scrollTop=node.offsetTop-40;
    }
   }else node.removeAttribute('aria-current');
  }
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(updateActive);}
 const shortText=el=>el?.textContent?.trim().replace(/\s+/g,' ').slice(0,125);
 function rebuild(){
  const entries=[];
  for(const card of board.children){
   const id=card.dataset.card;
   if(!id||card.hidden||card.getAttribute('aria-hidden')==='true'||!card.classList.contains('card'))continue;
   const header=card.querySelector(':scope > .card-header');
   const label=shortText(header?.querySelector('h2'))||shortText(card.querySelector('h2'))||titles[id];
   if(!label||typeof label!=='string')continue;
   addOptions(header?.querySelector(':scope > .card-tools'),label);
   entries.push({id,node:card,label,icon:header?.querySelector('.category-icon svg')});
  }
  items=entries;byId=new Map(entries.map(it=>[it.id,it]));
  section.hidden=!entries.length;
  section.querySelector('[data-index-count]').textContent=String(entries.length);
  const old=new Map([...links.children].map(node=>[node.dataset.cardJump,node]));
  entries.forEach(({id,label,icon},i)=>{
   let b=old.get(id);
   if(!b){
    b=button('cardJump',label,icons.cards+'<span></span>');b.dataset.cardJump=id;
    if(icon)b.firstElementChild.replaceWith(icon.cloneNode(true));
    b.firstElementChild.setAttribute('aria-hidden','true');
   }
   if(b.lastElementChild.textContent!==label){b.lastElementChild.textContent=label;b.title=label;b.setAttribute('aria-label',label);}
   if(links.children[i]!==b)links.insertBefore(b,links.children[i]||null);
   old.delete(id);
  });
  for(const stale of old.values())stale.remove();
  if(stream!==axoStream){stream=axoStream;links.scrollTop=0;showActive();}
  active=null;schedule();queueViews();
 }
 function jump(id){
  const item=byId.get(id);
  if(!item?.node.isConnected){toast('That card has left this stream.');return;}
  const card=item.node;
  const heading=card.querySelector(':scope > .card-header h2')||card;
  if(!heading.hasAttribute('tabindex'))heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  card.scrollIntoView({block:'start',behavior:'instant'});
  schedule();
 }
 section.addEventListener('click',e=>{const b=e.target.closest('[data-card-jump]');if(b){closeGuide();jump(b.dataset.cardJump);}});
 dock.querySelector('[data-jump-top]').addEventListener('click',()=>{
  scrollTo({top:0,behavior:'instant'});find.focus({preventScroll:true});
 });
 const watch=new MutationObserver(records=>{
  if(records.some(r=>r.target===board||r.target.parentElement===board||
    r.target.matches?.('.card-header,.card-heading h2,.card-tools')||r.target.closest?.('.card-heading h2')))rebuild();
 });
 watch.observe(board,{childList:true,subtree:true});
 const size=new ResizeObserver(schedule);size.observe(board);
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',schedule);
 function projects(){
  const found=new Map();
  const candidates=[...axoWatch,...(window.axoDeskProjects?.()||[]),...axoProjectMap.values()];
  for(const p of candidates){
   if(!p||!axoChainNames[p.chain]||typeof p.address!=='string'||!p.address||!p.pair)continue;
   const normalize=s=>p.chain==='solana'?s:String(s).toLowerCase();
   const key=p.chain+'|'+normalize(p.address)+'|'+normalize(p.pair);
   if(found.has(key))continue;
   const label=p.symbol||p.name||p.address;
   const chain=axoChainNames[p.chain];
   const short=a=>a.length>13?a.slice(0,6)+'…'+a.slice(-5):a;
   found.set(key,{label,kind:'Project',poolData:p,chain:p.chain,address:p.address,pair:p.pair,
    aliases:[p.name,p.chain,chain,p.address,p.pair].join(' '),
    detail:chain+' · '+short(p.address),title:chain+' · '+p.address+' · Pool '+p.pair,
    run:()=>axoOpenProjectStream(p)});
  }
  const tokens=new Set(),multiple=new Set();
  for(const item of found.values()){
   const token=item.chain+'|'+item.address;
   if(tokens.has(token))multiple.add(token);
   tokens.add(token);
  }
  for(const item of found.values())if(multiple.has(item.chain+'|'+item.address))item.detail+=' · Pool '+item.pair.slice(-5);
  return [...found.values()];
 }
 window.AxoStreamGuide={addOptions,projects,marketChanged:queueViews,cards:()=>items.map(({id,label})=>({label,kind:'Card',run:()=>jump(id)}))};
 rebuild();
})();
