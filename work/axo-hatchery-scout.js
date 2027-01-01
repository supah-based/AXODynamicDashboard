/* One identity from intake through peer research or a chain-bound native quest. */
(()=>{
 const Crew=window.AxoHatcheryNetworks;
 let scope='',draft='',selected=null,latest=null;
 const valid=chain=>Crew.keys.includes(chain)?chain:'';
 function select(chain){
  const next=valid(chain);
  if(scope!==next){scope=next;selected=null;}
 }
 function actions(project){
  const p=Crew.exact(project?.chain,project?.address);
  if(!p)return '';
  const href=p.chain==='ethereum'?Crew.handoff(p):'/hatchery/?'+new URLSearchParams({chain:p.chain,address:p.address})+'#feed';
  return (href?'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">Open Hatchery form ↗</a>':'')+
   '<button type="button" class="btn" data-scout-research="'+esc(JSON.stringify(p))+'">Research in Streams</button>';
 }
 function preview(){
  if(!selected)return '';
  const name=Crew.networks[selected.chain].name;
  return '<div class="hs-preview"><b>'+esc(name)+'</b><a href="'+esc(Crew.explorer(selected))+'" target="_blank" rel="noopener noreferrer">'+
   esc(selected.address)+' ↗</a><div class="hs-actions">'+actions(selected)+'</div></div>';
 }
 function suggestions(sample,now,chain){
  if(!sample)return '';
  const seen=new Set(),Desk=window.AxoTradingDesk;
  const rows=sample.rows.filter(r=>r.project&&(!chain||r.project.chain===chain)&&
   Crew.exact(r.project.chain,r.project.address)&&Desk.qualifies(r,'active',now)&&
   r.risk?.status!=='warning'&&!r.promoted&&r.execution?.status!=='restriction'&&r.project.liquidity>0&&axoSuggestedProject(r.project))
   .sort((a,b)=>(b.project.volume1||0)-(a.project.volume1||0))
   .filter(({project:p})=>{
    const key=chain?Desk.tokenKey(p):p.chain;
    if(seen.has(key))return false;
    seen.add(key);return true;
   }).slice(0,chain?3:5);
  return rows.length?'<div class="hs-sample"><small>Active pools · 1h volume</small>'+rows.map(({project:p})=>
   '<button type="button" data-desk-inspect="'+esc(Desk.poolKey(p))+'"><small>'+esc(Crew.networks[p.chain].name)+'</small><b>'+
   esc(p.symbol||p.address.slice(0,8))+'</b><span>'+esc(Number.isFinite(p.volume1)?fmt(p.volume1):'—')+'</span></button>').join('')+'</div>':'';
 }
 function updatePools(sample){
  latest=sample;
  if(axoStream.type!=='hatchery')return;
  const host=document.querySelector('[data-card="stream-data-hatchery-feed"] [data-scout-pools]');
  if(!host||host.contains(document.activeElement)||host.matches(':hover'))return;
  const html=suggestions(sample,Date.now(),axoStream.chain);
  if(host.innerHTML!==html){host.innerHTML=html;layout();}
 }
 function form(sample,now,chain=scope){
  select(chain);
  return '<section class="hs-scout" aria-label="Scout a project"><div class="hs-networks" role="group" aria-label="Hatchery network">'+
   ['',...Crew.keys].map(k=>'<button type="button" data-crew-network="'+k+'" aria-pressed="'+(k===scope)+'">'+esc(Crew.networks[k]?.name||'All')+'</button>').join('')+'</div>'+
   '<form data-eco-feed-form><input aria-label="Project address or explorer link" name="projectReference" maxlength="500" required autocomplete="off" spellcheck="false" '+
   'value="'+esc(draft)+'" placeholder="'+(scope==='solana'?'Solana mint or Solscan link':'Token address, explorer link or EIP-155 ID')+'">'+
   '<button type="submit" class="btn">Scout project</button></form><div data-scout-preview aria-live="polite">'+preview()+'</div>'+
   '<small>'+(scope==='solana'?'Verify a mainnet mint for research. Sign in to Hatchery to check Solana XP availability.':
    'Preview the network and token before sharing. '+(!scope?'Use an exact Solana mint or EVM token. ':'')+'Hatchery confirms nominations and XP.')+'</small>'+
   '<div data-scout-pools>'+suggestions(sample||latest,now,scope)+'</div></section>';
 }
 document.addEventListener('input',e=>{
  if(!e.target.matches('[data-eco-feed-form] [name="projectReference"]'))return;
  draft=e.target.value;selected=null;
  e.target.closest('.hs-scout').querySelector('[data-scout-preview]').replaceChildren();
 });
 document.addEventListener('submit',e=>{
  if(!e.target.matches('[data-eco-feed-form]'))return;
  e.preventDefault();
  const panel=e.target.closest('.hs-scout'),host=panel.querySelector('[data-scout-preview]');
  const chain=panel.querySelector('[data-crew-network][aria-pressed="true"]').dataset.crewNetwork;
  draft=e.target.elements.projectReference.value.trim();
  try{selected=Crew.reference(draft,chain);host.innerHTML=preview();}
  catch(err){selected=null;host.textContent=err.message;}
  if(!panel.closest('[data-signal-board]'))layout();
 });
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-crew-network],[data-scout-research]');
  if(!b)return;
  if(b.hasAttribute('data-crew-network')){
   if(b.closest('[data-signal-board]'))return;
   select(b.dataset.crewNetwork);
   axoEco.search='';axoEco.page=0;axoEco.status='all';
   axoGoStream({type:'hatchery',chain:scope||null},false);
   return;
  }
  const raw=JSON.parse(b.dataset.scoutResearch),p=Crew.exact(raw.chain,raw.address);
  if(!p)return;
  document.querySelector('.axo-desk-dialog[open]')?.close();
  select(p.chain);
  axoEco.search='';axoEco.page=0;axoEco.status='all';
  window.AxoCommunityLabUI.inspect(p);
 });
 window.AxoHatcheryScout={get scope(){return scope;},select,form,actions,updatePools};
})();
