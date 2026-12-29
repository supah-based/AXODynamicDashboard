// Private claims stay outside the WebSocket room. The game never calculates
// wallet XP. Only a receipt corroborated by the signed Hatchery board counts.
const icon=path=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const cup=icon('M7 4h10v5c0 3-2 6-5 6S7 12 7 9zM7 6H3q0 6 5 6m9-6h4q0 6-5 6M12 15v4m-5 1h10');
const gem=icon('M3 9l4-5h10l4 5-9 12zM3 9h18M10 4 8 9l4 12 4-12-2-5');
export function scoutControls(s,game=''){
 const pending=s?.rushAwards?.enabled?s.rushAwards.games.filter(g=>!g.receipt).length:0;
 return `<div class="scoutTools">
  <button data-duel="ranks" aria-label="Scout Rush leaderboard" title="Leaderboard" aria-haspopup="dialog">${cup}<b>Leaderboard</b></button>
  <button data-duel="rewards" data-game="${game}" aria-label="AXO.pet rewards${pending?', '+pending+' to check':''}" title="AXO.pet rewards" aria-haspopup="dialog">${gem}<b>Rewards</b>${pending?' <i>'+pending+'</i>':''}</button></div>`;
}
const date=ms=>new Date(ms).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const number=n=>Number.isSafeInteger(n)?n.toLocaleString():'—';
const cmd=(id,label,game='')=>`<button data-claim="${id}" data-game="${game}">${label}</button>`;
const link='<a href="https://axo.pet/hatchery" target="_blank" rel="noopener noreferrer">Open AXO.pet ↗</a>';
export function openRewards({read,now,esc,hatchery,refresh,login,game}){
 if(document.getElementById('scoutRewards'))return;
 const owner=read().owner,dlg=document.createElement('dialog');
 dlg.id='scoutRewards';dlg.setAttribute('aria-labelledby','scoutRewardsTitle');
 dlg.innerHTML=`<div class="awardHead"><div><small>Scout Rush &nbsp; / &nbsp; AXO.pet</small><h2 id="scoutRewardsTitle">Duel <em>rewards</em></h2></div>
  <button data-claim="close" aria-label="Close rewards" autofocus>${icon('M6 6l12 12M6 18 18 6')}</button></div>
  <div class="awardBody"></div><div class="awardNote" role="status"></div>
  <div class="awardRules">Both scouts must answer at least two rounds. Earn 2 XP per correct pick and 2 for a win, up to 24 per UTC day. Claim within 24 hours and before the epoch closes. Streams play XP is separate.</div>`;
 document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});
 const body=dlg.querySelector('.awardBody'),note=dlg.querySelector('.awardNote');
 let busy=false,retry='',confirmed=null;
 function paint(message=''){
  if(!dlg.open||read()?.owner!==owner)return;
  const {enabled,games=[]}=read().rushAwards||{},board=hatchery.current(),pet=board?.pet;
  let heading='';
  if(!owner)heading='Sign in to Streams and challenge a friend to earn XP for your hatched pet. '+cmd('login','Sign in');
  else if(!enabled)heading='AXO.pet rewards are offline here. Play XP and standings still count in Streams.';
  else if(!board)heading='Link the same wallet to verify your pet and epoch. '+cmd('connect','Link AXO.pet');
  else if(!board.scoutRush)heading='This Hatchery hasn’t enabled Scout Rush rewards yet. '+cmd('sync','Check again');
  else if(!board.scoutRush.eligible)heading=(!board.hatched||!board.passportReady?'Hatch your pet and complete its Crew passport. ':'Rewards are currently unavailable for this account or epoch. ')+link+' '+cmd('sync','Refresh');
  else heading=`<div class="awardStats"><div><small>${esc(board.scoutRush.epochId)}</small><b>${esc(pet?.name||'Your pet')}</b></div>
    <div><small>Pet XP</small><b>${number(pet?.xp)}</b></div><div><small>Epoch XP</small><b>${number(pet?.epochXp)}</b></div></div>`;
  const rows=games.filter(g=>g.expiresAt>now()).sort((a,b)=>Number(b.gameId===game)-Number(a.gameId===game));
  body.innerHTML=`<div class="awardInfo">${heading}</div>`+(rows.length?rows.map(g=>{
   const r=g.receipt||(confirmed?.gameId===g.gameId?confirmed:null);
   const previous=g.finishedAt<board?.scoutRush?.startsAt;
   const actions=r?`<div class="awardGot">✓ +${r.petXp} pet XP · +${r.epochXp} epoch XP<small>${esc(r.epochId)} · Confirmed</small></div>`:
    enabled&&board?.scoutRush?.eligible?cmd('claim',previous?'Check receipt':retry===g.gameId?'Check again':'Claim XP',g.gameId):'';
   return `<div class="awardGame"><div><b>${g.correct} – ${g.rivalCorrect} &nbsp; ${g.correct>g.rivalCorrect?'Win':g.correct===g.rivalCorrect?'Draw':'Loss'}</b><small>${date(g.finishedAt)}</small>${!r&&board?.scoutRush?.eligible?'<small>'+(previous?'Epoch closed':'Claim by '+date(Math.min(g.expiresAt,board.scoutRush.endsAt||Infinity)))+'</small>':''}</div>${actions}</div>`;
  }).join(''):enabled?'<div class="awardEmpty">No qualifying duels in the last 24 hours. Challenge a friend and make at least one correct pick.</div>':'');
  note.textContent=message;
  for(const btn of body.querySelectorAll('button'))btn.disabled=busy;
 }
 async function run(action,id){
  if(busy||read()?.owner!==owner)return;
  busy=true;
  const claiming=action==='claim';
  paint(claiming?'Checking your receipt with AXO.pet…':'Checking your Hatchery…');
  let message='';
  try{
   if(action==='connect')await hatchery.connect();
   else if(claiming){
    const {receipt:r}=await hatchery.scout('/scout-rush',{gameId:id});
    if(!r||r.owner!==owner||r.gameId!==id)throw Error('Missing receipt. Check this duel again.');
    confirmed=r;retry='';message='AXO.pet confirmed your duel.';
    if(read()?.owner===owner)await refresh();
   }else{
    if(game&&!read().rushAwards?.games.some(g=>g.gameId===game))await refresh();
    if(read()?.owner===owner&&hatchery.current())await hatchery.resume(true);
   }
  }catch(e){
   if(claiming)retry=id;
   message=e.code?e.message:claiming?'XP unconfirmed. Check this duel again.':'Couldn’t verify AXO.pet. Check your wallet and try again.';
   if(claiming&&read()?.owner===owner&&['hatchery_sign_in_required','wallet_session_required','wallet_changed','wallet_required'].includes(e.code))await hatchery.resume();
  }finally{busy=false;paint(message);}
 }
 dlg.addEventListener('click',e=>{
  const d=e.target.closest('button')?.dataset;
  if(!d)return;
  if(d.claim==='close'||d.claim==='login'){dlg.close();if(d.claim==='login')login();return;}
  if(d.claim)void run(d.claim,d.game);
 });
 dlg.showModal();paint();
 if(read().rushAwards?.enabled&&(hatchery.current()||game))void run('sync');
}
