// Scouts go through the private Streams session. The arcade cannot award Hatchery XP.
const quest='https://axo.pet/hatchery?view=quests#quest-feed-contract';
const $=id=>document.getElementById(id);
const short=s=>s.slice(0,6)+'…'+s.slice(-5);
const xp=n=>Number.isSafeInteger(n)?'+'+n:'—';
const jewel='<i class="denArt" aria-hidden="true" style="background-position:0 100%"></i>';

export function createContractScout({read,esc,chains,link,deep,draw,access,hatchery,refresh,notice}){
 let draft='',review=null,receipt=null;
 function reset(value=''){draft=value;review=null;receipt=null;}
 function target(){
  const {selected,chain}=read(),raw=draft.trim();
  return {chain,reference:raw||selected?.address||'',...(!raw&&selected?{pool:selected.pool}:{})};
 }
 function controls(){
  const {chain,owner}=read(),sol=chain==='solana',auth=hatchery.current();
  const connect=!owner||!sol&&!auth,gate=auth?.scout;
  const title=sol?'Scout a Solana mint':'Feed a Contract Crystal';
  const detail=sol?'Verified mints go to Streams research. Solana earns no Hatchery XP.':
   !auth?'Sign in to earn eligible Pet and Epoch XP on AXO.pet.':
   !gate?.available&&gate?.reason?esc(gate.reason)+' '+link(quest,'Open quests'):
   (gate?.completed?'Daily quest complete. More research may earn no extra XP.':'AXO.pet decides Pet and Epoch XP for each submission.');
  const label=!owner?'Connect wallet':connect?'Sign in to AXO.pet':sol?'Check mint':'Review contract';
  const subject=target().reference;
  return `<section class="scoutContract"><div class="scoutHead">${jewel}<div><h3>${title}</h3><p>${detail}</p></div></div>
    <button class="go" data-scout="${connect?'connect':'review'}" ${!connect&&!subject?'disabled':''}>${label} <span id="nativeTarget">${esc(subject?short(subject):chains[chain])}</span></button></section>`;
 }
 function input(value){
  draft=value;
  const {reference,chain}=target();
  if($('nativeTarget'))$('nativeTarget').textContent=reference?short(reference):chains[chain];
  const button=document.querySelector('[data-scout="review"]');
  if(button)button.disabled=!reference;
  const lab=$('feedSearch')?.closest('.pantry');
  if(lab)lab.dataset.typed=String(!!value.trim());
 }
 function status(r){
  if(r.status!=='confirmed')return 'Receipt pending · Check AXO.pet before retrying';
  if(r.queued)return 'Queued for Streams research';
  if(Date.now()-r.at>=86400000)return 'No eligible market found in 24h';
  return 'Waiting for an eligible Streams market';
 }
 function panel(){
  const r=receipt&&read().entries?.find(e=>e.id===receipt.id)||receipt||review?.offer;
  if(!r)return '';
  const sol=r.source==='solana',pet=hatchery.current()?.pet;
  const label=receipt?sol?'Mint verified':'Contract fed':sol?'Confirm mint':'Confirm contract';
  const intro=receipt?status(r):sol?'Streams research only · No Hatchery XP':
   'Feed '+esc(pet?.name||'your pet')+' on AXO.pet'+(review.gate?.completed?' · Daily quest already complete':'');
  const results=sol?`<p>Finalized slot ${esc(r.slot)}${receipt?' · No Hatchery XP':''}</p>`:receipt?
   `<div class="scoutXP"><div>Pet XP<strong>${xp(r.petXP)}</strong></div><div>Epoch XP<strong>${xp(r.epochXP)}</strong></div></div>
    <p>${r.epoch?esc(r.epoch)+' · ':''}AXO.pet receipt${r.epochXP==null?' · Epoch XP was not reported.':''}</p>`:
   '<p>AXO.pet sets the reward. A submission can use your daily quest and may earn zero XP.</p>';
  const buttons=receipt?`<p>${r.share?'Shared in Pet scouts for 24 hours.':'Private receipt.'} ${link(deep(r),'Open project')}</p>
    <button class="go" data-nav="log">Scout log <span>→</span></button><button class="minor" data-den="back">Done</button>`:
   `<p>After confirmation, Streams will research this token when a matching market is available.</p>
    <label class="opt"><input id="shareScout" type="checkbox"> Also list this token in Pet scouts for 24 hours. Your wallet and XP stay private.</label>
    <button class="go" data-scout="send">${sol?'Send mint to Streams':'Feed on AXO.pet'} <span>→</span></button><button class="minor" data-scout="cancel">Edit selection</button>`;
  return `<section class="scoutReview" aria-live="polite">
   <div class="scoutHead">${jewel}<div><h2>${label}</h2><p>${intro}</p></div></div>
   <div class="scoutTarget"><strong>${esc(chains[r.chain])}${r.symbol?' · '+esc(r.symbol):''}</strong>
    <code>${esc(r.address)}</code>${r.pool?'<small>Pool · '+esc(short(r.pool))+'</small>':''}
    <small>Wallet · ${esc(short(read().owner))}</small></div>${results}${buttons}</section>`;
 }
 function journal(entries){
  if(!entries?.length)return '';
  return `<section class="scoutHistory"><div class="between"><h2>Scout log</h2>${link(quest,'Hatchery')}</div>${entries.map(r=>{
   const sol=r.source==='solana',confirmed=r.status==='confirmed';
   const label=sol?'Mint · Slot '+esc(r.slot):confirmed?'Pet XP '+xp(r.petXP)+' · Epoch XP '+xp(r.epochXP):'XP unconfirmed';
   return `<div class="scoutEntry"><div class="between"><strong>${link(deep(r),esc(r.symbol||short(r.address)))} · ${esc(chains[r.chain])}</strong>
    ${r.share&&confirmed?'<button class="minor" data-hide-scout="'+esc(r.id)+'">Unshare</button>':''}</div>
    <code>${esc(r.address)}</code><b>${label}</b>
    <p>${status(r)} · ${new Date(r.at).toLocaleString()}</p></div>`;
  }).join('')}</section>`;
 }
 function repaint(){
  draw();
  const pane=document.querySelector('#denPanel .denScroll');
  if(pane)pane.scrollTop=0;
 }
 async function handle(action){
  if(action==='cancel'){review=null;repaint();return;}
  const btn=document.querySelector('[data-scout="'+action+'"]');
  if(!btn)return;
  btn.disabled=true;btn.setAttribute('aria-busy','true');
  notice(action==='connect'?'Waiting for wallet…':action==='review'?'Checking the exact token…':'Saving your scout…');
  try{
   if(action==='connect'){
    if(!read().owner){notice('');return await access.open();}
    await hatchery.connect();repaint();return;
   }
   if(action==='review'){
    const selected=target();
    if(!selected.reference)throw Error('Paste a contract or select a token.');
    const next=await hatchery.scout('/scout-preview',selected);
    if(!next.offer?.id||next.offer.chain!==selected.chain)throw Error('Check the chain and address again.');
    review=next;repaint();return;
   }
   if(action!=='send'||!review)return;
   const {offer}=review;
   const next=await hatchery.scout('/scout',{id:offer.id,share:$('shareScout').checked});
   const r=next.receipt;
   if(!r||r.id!==offer.id||r.address!==offer.address||r.chain!==offer.chain||r.status!=='confirmed')
    throw Error('Check Scout log for the receipt before retrying.');
   receipt=r;review=null;draft='';repaint();
   await refresh();
  }catch(e){
   if(action==='send'){review=null;await refresh(true);}
   if(e.code==='hatchery_sign_in_required'){hatchery.reset();draw();}
   if(e.code==='quest_unavailable'||e.code==='known_scout')await refresh(true);
   notice(action==='send'&&!e.code?'Connection interrupted. Check Scout log before trying again.':e.message);
  }finally{btn.removeAttribute('aria-busy');btn.disabled=false;}
 }
 return {get draft(){return draft;},reset,controls,input,panel,journal,handle};
}
