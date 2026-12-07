/* Pace new background cards without changing what the reader is looking at. */
(function(){
 const board=$('board'),known=new WeakSet([...board.children]),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const quietMs=3000,intervalMs=15000;
 const waiting=new Map(),hydrated=new Set();
 let scope=axoContextScope(),revealing=null,lastRevealAt=-Infinity;
 const mark=()=>[...board.children].filter(el=>el.matches('.card[data-card]'));
 const kind=([id,html])=>id.startsWith('project-')?'project':id.startsWith('event-')||html.includes(' ch-alert')?'event':
  id.startsWith('news-')&&html.includes('news-card')?'news':null;
 function readyCard(now){
  const placed=new Set(mark().map(el=>el.dataset.card));
  const eligible=id=>!placed.has(id)&&!hidden.includes(id)&&axoStreamCardVisible(id);
  for(const [id,at] of waiting)if(now-at>=quietMs&&eligible(id))return id;
  for(const [id,event] of axoArrivalPending)if(now-event.at>=quietMs&&now-event.at<600000&&eligible(id))return id;
  return null;
 }
 function prepare(cards,background){
  const nextScope=axoContextScope();
  if(scope!==nextScope){
   scope=nextScope;waiting.clear();hydrated.clear();background=false;
  }
  const existing=mark().map(el=>el.dataset.card),displayed=new Set(existing),desired=new Set(cards.map(([id])=>id));
  for(const id of waiting.keys())if(!desired.has(id)||displayed.has(id))waiting.delete(id);
  const now=Date.now();
  if(background)for(const card of cards){
   const type=kind(card);
   const [id]=card;
   if(type&&hydrated.has(type)&&!displayed.has(id)&&!waiting.has(id))waiting.set(id,now);
  }
  const visible=cards.filter(([id])=>id===revealing||!waiting.has(id));
  for(const card of visible){const type=kind(card);if(type)hydrated.add(type);}
  if(!background)return visible;
  const byId=new Map(visible),additions=visible.filter(([id])=>!displayed.has(id));
  return [...existing.filter(id=>byId.has(id)).map(id=>[id,byId.get(id)]),...additions];
 }
 function revealIfReady(){
  if(!waiting.size&&!axoArrivalPending.size)return;
  const now=Date.now();
  if(revealing||axoAutoRunning||scope!==axoContextScope()||now-lastRevealAt<intervalMs||
   now-Math.max(axoLastInput,axoMarketScrollAt)<quietMs||!axoMarketReady()||getSelection()?.isCollapsed===false)return;
  const id=readyCard(now);
  if(!id)return;
  revealing=id;
  try{
   axoAcceptArrival(id);
   axoAutomaticRefresh();
   if(mark().some(el=>el.dataset.card===id))lastRevealAt=now;
   else axoArrivalPromoted.delete(id);
  }finally{waiting.delete(id);revealing=null;}
 }
 window.axoStreamArrival={prepare,revealIfReady,allowsAux:id=>id===revealing||!waiting.has(id)};
 const css=document.createElement('style');
 css.textContent='html[data-theme] #board>.card{transition:opacity .28s ease-out;animation:none;scroll-margin-block-start:42px}html[data-theme] #board>.card.new{animation:none}@media(prefers-reduced-motion:reduce){html[data-theme] #board>.card{transition:none!important}}';
 document.head.append(css);
 const base=layout;layout=function(...args){
  const arrivals=mark().filter(el=>!known.has(el));
  for(const el of arrivals){known.add(el);el.style.removeProperty('transition');el.classList.remove('new');}
  const result=base(...args);
  const arrival=revealing&&arrivals.find(el=>el.dataset.card===revealing);
  if(arrival&&!reduce.matches)arrival.animate([{opacity:.55},{opacity:1}],{duration:360,easing:'ease-out'});
  return result;
 };
})();
