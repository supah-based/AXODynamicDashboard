/* Background cards wait outside the canvas. Deliberate reveals use opacity only. */
(function(){
 const board=$('board'),known=new WeakSet([...board.children]),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const waiting=new Set(),hydrated=new Set();
 let scope=axoContextScope(),reviewing=false,fading=false,firstAdded=null;
 const notice=document.createElement('button');
 notice.type='button';notice.className='btn axo-stream-arrivals';notice.dataset.streamArrivals='';notice.hidden=true;
 document.body.append(notice);
 const mark=()=>[...board.children].filter(el=>el.matches('.card[data-card]'));
 const kind=([id,html])=>id.startsWith('project-')?'project':id.startsWith('event-')||html.includes(' ch-alert')?'event':
  id.startsWith('news-')&&html.includes('news-card')?'news':null;
 function pending(){
  const placed=new Set(mark().map(el=>el.dataset.card));
  const priority=[...axoArrivalPending].filter(([id,event])=>Date.now()-event.at<600000&&axoStreamCardVisible(id)).map(([id])=>id);
  return new Set([...waiting,...priority].filter(id=>!placed.has(id)&&!hidden.includes(id)));
 }
 function updateNotice(){
  const count=pending().size;
  if(firstAdded&&!mark().some(el=>el.dataset.card===firstAdded))firstAdded=null;
  notice.hidden=!count&&!firstAdded;
  notice.textContent=count?count+' new '+(count===1?'card':'cards'):'Go to new cards';
  notice.title=count?'Add new cards at the end of this stream':'Scroll to the first newly added card';
  notice.setAttribute('aria-label',count?'Add '+count+' new '+(count===1?'card':'cards')+' at the end of this stream':notice.textContent);
 }
 function prepare(cards,background){
  if(scope!==axoContextScope()){
   scope=axoContextScope();waiting.clear();hydrated.clear();firstAdded=null;background=false;
  }
  const existing=mark().map(el=>el.dataset.card),displayed=new Set(existing),desired=new Map(cards);
  for(const id of waiting)if(!desired.has(id)||displayed.has(id))waiting.delete(id);
  if(!reviewing)for(const card of cards){
   const type=kind(card);
   if(type&&background&&hydrated.has(type)&&!displayed.has(card[0]))waiting.add(card[0]);
  }
  const visible=cards.filter(([id])=>reviewing||!waiting.has(id));
  for(const card of visible){const type=kind(card);if(type)hydrated.add(type);}
  if(!background&&!reviewing)return visible;
  const byId=new Map(visible),additions=visible.filter(([id])=>!displayed.has(id));
  return [...existing.filter(id=>byId.has(id)).map(id=>[id,byId.get(id)]),...additions];
 }
 window.axoStreamArrival={prepare,allowsAux:id=>reviewing||!waiting.has(id)};
 notice.addEventListener('click',()=>{
  const batch=pending();
  if(!batch.size){
   const target=mark().find(el=>el.dataset.card===firstAdded);
   firstAdded=null;
   if(target){
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
   }
   updateNotice();
   return;
  }
  const wasApplying=axoApplyingArrivals;
  reviewing=true;fading=true;axoApplyingArrivals=true;
  try{
   axoAcceptArrivals(batch);
   render(true);
   firstAdded=mark().find(el=>batch.has(el.dataset.card))?.dataset.card||null;
   for(const el of mark())waiting.delete(el.dataset.card);
  }finally{reviewing=false;fading=false;axoApplyingArrivals=wasApplying;updateNotice();}
 });
 const css=document.createElement('style');
 css.textContent='html[data-theme] #board>.card{transition:opacity .28s ease-out;animation:none;scroll-margin-block-start:42px}html[data-theme] #board>.card.new{animation:none}html[data-theme] body .axo-stream-arrivals{position:fixed;inset:auto max(12px,env(safe-area-inset-right)) calc(var(--axo-composer-clearance,105px) + 10px) auto;z-index:18;min-height:44px;background:var(--ax-surface);border-color:var(--ax-action);box-shadow:0 2px 8px #0003;font-weight:650}html[data-theme] body .axo-stream-arrivals[hidden]{display:none}@media(prefers-reduced-motion:reduce){html[data-theme] #board>.card{transition:none!important}}';
 document.head.append(css);
 const base=layout;layout=function(...args){
  const arrivals=mark().filter(el=>!known.has(el));
  for(const el of arrivals){known.add(el);el.style.removeProperty('transition');el.classList.remove('new');}
  const result=base(...args);
  if(fading&&!reduce.matches)for(const el of arrivals)el.animate([{opacity:.55},{opacity:1}],{duration:360,easing:'ease-out'});
  updateNotice();
  return result;
 };
 updateNotice();
})();
