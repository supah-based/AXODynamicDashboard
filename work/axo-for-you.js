/* A separately ranked desk tab. Explicit preferences also work without account memory. */
(function(M,D){
 const guestKey='axo-guest-dashboard-v1',started=Date.now();
 let prefs,order=[],scope='',limit=10,visited=null,telegram={},lastOwner=null,moreChanges=false;
 const dialog=document.createElement('dialog');
 dialog.className='fy-settings';
 dialog.setAttribute('aria-labelledby','fy-title');
 document.body.append(dialog);
 const ready=()=>axoPersonal.ready&&axoHolderMatches();
 const active=()=>ready()&&prefs.adapt&&memoryActive();
 const current=()=>document.querySelector('[data-active-desk="personal"]');
 const name=c=>axoChainNames[c]||c;
 const refresh=()=>{if(current())axoDeskShowPage('personal');};
 function restore(stored){
  const guest=!axoPersonal.owner;
  prefs=M.preferences(guest?axoReadJson(guestKey,{}):stored);
  if(lastOwner!==axoPersonal.owner){
   dialog.close();dialog.innerHTML='';axoIntel.inbox=null;
   visited=null;lastOwner=axoPersonal.owner;moreChanges=false;
  }
  order=[];scope='';limit=10;
 }
 restore(axoPersonal.value?.preferences?.dashboard);
 const settings=()=>structuredClone(prefs);
 const todayFirst=()=>{try{return localStorage.getItem('axo-today-start')==='yes';}catch{return false;}};
 function commit(v){
  if(v.start)try{localStorage.removeItem('axo-today-start');}catch{}
  prefs=M.preferences(v);scope='';order=[];limit=10;
  if(ready())axoPersonalDirty();
  else if(!axoPersonal.owner){
   try{localStorage.setItem(guestKey,JSON.stringify(prefs));}catch{toast('This view will last until reload.');}
  }
 }
 const chainOptions=()=>D.CHAIN_IDS.map(c=>'<label><input type="checkbox" name="chain" value="'+c+'" '+(prefs.chains.includes(c)?'checked':'')+'>'+name(c)+'</label>').join('');
 const styles=()=>Object.entries(M.styles).map(([v,label])=>'<button type="button" data-fy-style="'+v+
  '" aria-pressed="'+(v===prefs.style)+'">'+label+'</button>').join('');
 const setupButton='<button type="button" data-fy-settings>Customize</button>';
 function configure(){
  dialog.innerHTML='<form><div class="fy-head"><h2 id="fy-title">Customize For you</h2><button type="button" aria-label="Close settings" data-fy-cancel>×</button></div>'+
   '<p>Choose what appears first. AXO scores and conviction stay the same.</p>'+
   '<label>Trading style<select name="style">'+Object.entries(M.styles).map(([v,label])=>'<option value="'+v+'" '+(prefs.style===v?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
   '<fieldset><legend>Preferred chains</legend><div class="fy-flex">'+chainOptions()+'</div><p>Leave empty for all chains. The desk’s chain filter always takes priority.</p></fieldset>'+
   '<label>Discover outside your preferences<select name="explore">'+[0,1,2].map(n=>'<option value="'+n+'" '+(n===prefs.explore?'selected':'')+'>'+(n?n+' in 5 when available':'No reserved slots')+'</option>').join('')+'</select></label>'+
   '<label><input type="checkbox" name="start" '+(prefs.start&&!todayFirst()?'checked':'')+'> Open For you first on Home</label>'+
   '<label><input type="checkbox" name="adapt" '+(prefs.adapt?'checked':'')+'> Use recent activity and alert feedback</label>'+
   '<p>'+(!ready()?'Guest choices stay on this device. Sign in and enable AXO memory for activity learning.':
    memoryActive()?'With memory on, recent chains and tools get a small boost. Mark alerts useful or noise to tune the inbox.':
    'Activity learning is paused. Enable Learning and AXO memory in your profile to use it.')+'</p>'+
   '<div class="fy-head"><button type="button" data-fy-reset>Reset choices</button><button type="submit">Save view</button></div></form>';
  dialog.showModal();
 }
 dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const data=new FormData(e.target);
  commit({style:data.get('style'),chains:data.getAll('chain'),explore:Number(data.get('explore')),adapt:data.has('adapt'),start:data.has('start')});
  dialog.close();refresh();
  if(axoStream.type==='profile')render(true);
 });
 dialog.addEventListener('click',e=>{
  if(e.target.closest('[data-fy-cancel]'))dialog.close();
  if(e.target.closest('[data-fy-reset]')){
   const form=dialog.querySelector('form');
   form.elements.style.value='balanced';form.elements.explore.value='1';
   for(const box of form.querySelectorAll('input'))box.checked=box.name==='adapt';
  }
 });
 const profilePanel=()=>'<div class="fy-head"><b>For you · '+M.styles[prefs.style]+'</b>'+setupButton+'</div>';
 function telegramPanel(){
  const p=axoPersonal.value?.preferences||{},enabled=!!p.telegramSince;
  if(telegram.policy?.mode==='selective'){
   const {maxPer24h,minimumGapMinutes,minimumGapHours,minBuyUsd,minConviction}=telegram.policy;
   const gap=minimumGapMinutes?minimumGapMinutes+' minutes':minimumGapHours+' hours';
   const rules='Up to '+maxPer24h+' alerts per 24 hours, at least '+gap+' apart. '+
    'Screened breakouts, recoveries, holder growth and public buys of '+Number(minBuyUsd).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})+
    ' or more with follow-through. Current minimum '+(telegram.threshold??minConviction)+'/100. Scores measure evidence. Private activity stays out.';
   const recent=telegram.paper30d?.[1],summary=recent?.resolved?
    '<p class="mini">'+esc('30d paper results · '+recent.positive+' of '+recent.resolved+' positive after 1h · '+
     recent.medianNetPct+'% median · '+recent.missing+' missing · '+recent.pending+' pending')+'</p>':'';
   return '<div class="fy-sharing"><strong>Telegram · Selective alerts</strong><p class="mini">'+
    esc(telegram.active?rules:'Channel reporting is currently off.')+'</p>'+
    (telegram.active&&Number.isInteger(telegram.posted)?'<p class="mini">'+esc(telegram.posted+' sent in the last 24h · Target '+telegram.policy.targetPer24h+' when qualified')+'</p>':'')+summary+
    (enabled?'<label><input data-fy-telegram type="checkbox" checked> Previously allowed anonymous contributions · uncheck to revoke</label>':'')+'</div>';
  }
  const status=!telegram.active?'Channel reporting is currently off.':!telegram.community?'The channel publishes market reports only.':
   !p.communitySharing?'Enable community contributions above to opt in.':'Channel reporting enabled'+(telegram.channel?' · '+telegram.channel:'')+'.';
  return '<div class="fy-sharing"><strong>Telegram reports</strong><p class="mini">'+
   esc(status)+
   ' Only counts of public contributions from five or more consenting accounts can appear. Private activity and account names stay out. Opting out stops future inclusion. Published posts remain.</p>'+
   '<label><input data-fy-telegram type="checkbox" '+(enabled?'checked':'')+(!enabled&&(!p.communitySharing||!telegram.community)?' disabled':'')+
   '> Include my future public contributions in anonymous totals</label></div>';
 }
 function reading(row){
  const facts=AxoMarkets.facts(row.project,row);
  return {value:axoScoreData(facts.p,facts).score,blocked:facts.blocked,conviction:AxoMarkets.conviction(facts)?.value};
 }
 const time=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 function brief(sample,chain,events,at){
  const since=events.filter(e=>e.at<started&&e.kind==='inferred').at(-1)?.at;
  const b=M.briefing(sample,{chain,since,watch:axoWatch,prefs,at});
  const label=since&&since===b.since?'Since your last visit':'Last 24h';
  const lines=b.rows.map(({event:e,key,follow})=>
   '<button type="button" class="fy-event" data-fy-change="'+esc(key)+'"><span><strong>'+esc(e.symbol||name(e.chain))+
   '</strong> '+esc(name(e.chain))+(follow?' · Watching':'')+'</span><span>'+esc(axoChangeLabels[e.metric]||e.metric)+
   ' <b class="'+(e.change>=0?'fy-up':'fy-down')+'">'+esc(axoCardPct(e.change))+'</b></span><time>'+esc(time(e.toAt))+' ↗</time></button>').join('');
  const toggle=b.rows.length>1?'<button type="button" data-fy-expand aria-expanded="'+moreChanges+'">'+(moreChanges?'Less':'+'+(b.rows.length-1)+' more')+'</button>':'';
  return '<section class="fy-brief" data-expanded="'+moreChanges+'"><div class="fy-head"><strong>'+label+'</strong>'+toggle+'<button type="button" data-fy-tool="changes">All changes ↗</button></div>'+
   (lines?'<div class="fy-events">'+lines+'</div>':'<p>No comparable changes in the latest pool sample.</p>')+
   '<small>Up to 30 changes · '+esc(time(b.since))+' onward</small></section>';
 }
 function view(sample,chain){
  const at=Date.now(),events=active()?memoryRecord().events:[];
  const rows=(sample?.rows||[]).filter(r=>axoSuggestedProject(r.project));
  const picks=M.picks(rows,{chain,at,prefs,events,watch:axoWatch,feedback:axoFeedback,limit,rating:reading});
  const next=JSON.stringify([chain,prefs,axoPersonal.owner,active()]);
  if(scope!==next){order=[];scope=next;}
  const sort=new Map(order.map((key,i)=>[key,i]));
  const shown=picks.result.sort((a,b)=>(sort.get(a.key)??1e5)-(sort.get(b.key)??1e5));
  order=shown.map(x=>x.key);
  const unread=ready()?axoIntel.inbox?.rows?.filter(r=>!r.readAt&&!r.muted).length:0;
  const description={balanced:'Fresh activity and project evidence',scalp:'Positive 5m and 1h moves with accelerating turnover',launch:'Pools opened in the past 24 hours',
    rebound:'Down 15% or more in 24h with a 1h recovery',swing:'Sustained activity, rising price and $100k+ liquidity'}[prefs.style];
  const quick=picks.tools.map(id=>'<button type="button" data-fy-tool="'+id+'">'+M.tools[id]+' ↗</button>').join('');
  const header='<section class="fy-overview"><div class="fy-intro"><div class="fy-head"><h3>For you</h3>'+setupButton+'</div>'+
   '<p>'+esc(description)+'</p><div class="fy-flex fy-styles">'+styles()+'</div>'+
   '<small>'+esc(chain?name(chain)+' only':picks.preferred.length?'Prioritizing '+picks.preferred.map(name).join(' · '):'All five chains')+
   ' · '+(active()?'Learning on':'Manual preferences')+'</small></div>'+brief(sample||{rows:[]},chain,events,at)+'</section>';
  return '<section class="fy-desk" aria-label="Personal market briefing">'+header+
   '<div class="fy-head"><div class="fy-flex fy-tools">'+quick+(unread?'<button type="button" data-fy-unread>'+unread+' unread</button>':'')+'</div>'+
   '<button type="button" data-fy-rank>Re-rank ↻</button></div>'+
   '<div class="fy-legend">'+shown.length+' of '+picks.total+' current projects · matches first, then market evidence · scores unchanged</div>'+
   (shown.length?'<div class="mq-grid">'+shown.map(item=>AxoMarkets.card(item.row.project,{row:item.row,context:item.reason})).join('')+'</div>':
    '<div class="mq-message">No eligible projects in this sample. <button data-desk-page="markets">See Markets</button></div>')+
   (shown.length<picks.total?'<div class="fy-flex"><button type="button" data-fy-more>Show more</button></div>':'')+'</section>';
 }
 function record(text){
  if(!active()||!text)return;
  const previous=memoryRecord().events.findLast(e=>e.text===text);
  if(!previous||Date.now()-previous.at>300000)memoryEvent('inferred',text);
 }
 function tool(id){
  if(!Object.hasOwn(M.tools,id))return;
  record('Tool '+id);
  if(id==='inbox')AxoSentinel.go('today');
  else if(['watchlist','discovery','changes'].includes(id))axoGoStream({type:id});
  else{
   const tab=document.querySelector('.sb-tabs [data-desk-page="'+id+'"]');
   if(tab)tab.click();else axoDeskShowPage(id);
  }
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const d=button.dataset;
  if('fySettings'in d){configure();return;}
  if('fyExpand'in d){moreChanges=!moreChanges;refresh();return;}
  if('fyStyle'in d){commit({...prefs,style:d.fyStyle});refresh();return;}
  if('fyMore'in d){limit+=10;refresh();return;}
  if('fyRank'in d){order=[];refresh();return;}
  if('fyUnread'in d){
   tool('inbox');
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(axoStream.type!=='inbox')return;
    const inbox=document.querySelector('[data-card="stream-data-inbox"]');
    inbox?.querySelector('[data-inbox-action],[data-inbox-refresh]')?.focus({preventScroll:true});
    inbox?.scrollIntoView({block:'start',behavior:'instant'});
   }));
   return;
  }
  if(d.fyTool){tool(d.fyTool);return;}
  if(d.fyChange){
   const row=axoDeskSnapshot().sample?.rows.find(r=>D.poolKey(r.project)===d.fyChange);
   if(row)axoOpenProjectStream(row.project);
   else toast('This observation is no longer in the sample.');
  }
 });
 document.addEventListener('click',e=>{
  const d=e.target.closest('button')?.dataset;
  if(!d)return;
  const id=d.deskPage||d.commonStream;
  if(Object.hasOwn(M.tools,id))record('Tool '+id);
  const c=d.deskChain||d.mqProject?.split(':')[0]||d.scopeChain;
  if(D.CHAIN_IDS.includes(c))record('Chain '+c);
 },true);
 document.addEventListener('change',async e=>{
  if(e.target.matches('[data-desk-chain-picker]')&&D.CHAIN_IDS.includes(e.target.value))record('Chain '+e.target.value);
  if(!e.target.matches('[data-fy-telegram]'))return;
  e.target.disabled=true;
  const owner=axoPersonal.owner;
  try{
   if(axoPersonal.dirty){
    clearTimeout(axoPersonalTimer);await axoPersonalSave();
   }
   if(!ready()||owner!==axoPersonal.owner)return;
   await axoPersonalSave(e.target.checked?'enable-telegram':'revoke-telegram');
   toast('Telegram preference updated.');
  }catch(error){toast(error.message,'error');}
  render(true);
 });
 function resetOwner(){
  if(visited===axoPersonal.owner&&visited!==null)return;
  visited=axoPersonal.owner;
  if(visited)record('Visited Streams');
  if(prefs.start&&!todayFirst()&&axoStream.type==='home'&&!new URLSearchParams(location.search).has('room'))axoDeskShowPage('personal');
  else refresh();
 }
 window.addEventListener('axo:personal-ready',resetOwner);
 window.addEventListener('axo:wallet-state',()=>{if(!ready()){dialog.close();order=[];refresh();}});
 const prioritize=(inbox)=>M.alerts(inbox?.rows||[],active());
 window.AxoForYou={view,settings,restore,profilePanel,telegramPanel,prioritize,active};
 axoDeskShowPage(todayFirst()?'today':prefs.start?'personal':'markets');
 resetOwner();
 fetch('/api/telegram/status',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(d=>{
  telegram=d||{};
  if(axoStream.type==='profile')render(false);
 }).catch(()=>{});
})(AxoForYouModel,AxoTradingDesk);
