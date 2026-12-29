import {scoutControls} from './rewards.js';
// The page only submits a side. The room server deals, keeps time and saves XP.
import {poolCard,lessons,format,measure} from './rush.js';
import {forms,portraitPath,previewXP,level} from './battle.js';
const $=id=>document.getElementById(id);
const codeKey='axo-scout-rush-seat';
export const rushInvite=/^#rush=([\w-]{24})$/.exec(location.hash)?.[1]||'';
const vs='<i class="duelVS">VS</i>';
const name=i=>['A','B'][i]||'—';
const net=()=>location.protocol==='https:'?'wss:':'ws:';
const mark='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5c0 3-2 6-5 6S7 12 7 9zM7 6H3q0 6 5 6m9-6h4q0 6-5 6M12 15v4m-5 1h10"/></svg>';
const button=(key,label,style='',off=false)=>`<button type="button" class="${style}" data-duel="${key}" ${off?'disabled':''}>${label}</button>`;
const tag=text=>`<span class="duelTag">${text}</span>`;
const title=`<span class="duelBrand">Scout <em>Rush</em></span>`;
function remembered(id,owner){
 try{
  const [room,who,seat]=(sessionStorage.getItem(codeKey)||'').split('|');
  return id&&owner&&room===id&&who===owner&&['0','1'].includes(seat)?{seat}:null;
 }catch{return null;}
}
function remember(id,owner,seat){
 try{if(id)sessionStorage.setItem(codeKey,id+'|'+owner+'|'+seat);else sessionStorage.removeItem(codeKey);}catch{}
}
const rules=`<div class="duelRules"><b>3 rounds</b><span>18s to pick</span><span>Most correct wins</span></div>
 <p class="duelNote">Earn 2 pet play XP per correct pick and 2 more for a win. Both players must answer at least two rounds. Limit 24 XP per UTC day. Check Rewards after the duel to claim eligible AXO.pet XP.</p>`;
export function createRushDuel({read,esc,chains,deep,openLogin,draw,refresh,chain,soloURL,sound}){
 let code=rushInvite,state,ws,active=!!code,retry,wakeup,timer,attempt=0,offset=0;
 let warning='',connecting=false,session='',closed=false,exitTo='',pending=null,prompted=false;
 const inviteURL=()=>'/pet/#rush='+code;
 const duelURL=()=>code?inviteURL():soloURL();
 const isPlaying=()=>['question','reveal','countdown'].includes(state?.phase);
 const viewPhase=()=>state?.phase||'invite';
 const alias=(p,i)=>`${forms[p?.form]||'AXO'} · ${i===state?.you?'You':'Rival'}`;
 const portrait=p=>`<img src="${portraitPath(p.species,{form:p.form})}" alt="">`;
 function roster(r,lobby=false){
  const one=i=>{
   const player=r.players[i],self=r.you===i;
   if(!player)return '<div class="rusher awaiting"><span>?</span><b>Open seat</b></div>';
   const disclosed=['reveal','settling'].includes(r.phase);
   const answer=r.answers[i];
   const status=!player.online?'Offline':lobby?'Ready':disclosed?(answer==null?'No pick':name(answer)+(answer===r.winner?' ✓':' ×')):
    r.phase==='question'?(player.locked?'Locked':'Picking'):r.phase==='result'&&player.vote?'Rematch?':self?'You':'Rival';
   const playerTitle=lobby||disclosed||r.phase==='question'||!player.online||player.vote?alias(player,i):forms[player.form];
   return `<div class="rusher ${self?'mySide':'otherSide'}">
    ${portrait(player)}<span><b>${playerTitle}</b><small class="${player.online?'':'isOffline'}">${status}</small>
     ${lobby?'':`<i aria-hidden="true" class="duelPips">${[0,1,2].map(j=>{
      const h=r.history[j];
      return `<i class="${!h?'':h.answers[i]===h.winner?'wonPip':'lostPip'}"></i>`;
     }).join('')}</i>`}</span>
    ${lobby?'':`<strong>${player.score}</strong>`}</div>`;
  };
  return `<div class="duelRoster">${one(0)}${vs}${one(1)}</div>`;
 }
 function lobby(r){
  const ready=r?.players.length===2&&r.players.every(p=>p.online);
  const host=r?.you===0;
  let main;
  if(r){
   main=`<h2>${ready?host?'Both pets ready':'You’re in':host?'Invite a friend':'Waiting for host'}</h2>
    ${roster(r,true)}
    ${host?`<div class="duelInvite"><input id="rushInvite" aria-label="Private challenge link" readonly value="${esc(location.origin+inviteURL())}">${button('copy','Copy link')}${navigator.share?button('share','Share'):''}</div>`:''}
    ${rules}
    <div class="duelTotal"><span>Pet play XP today</span><b>${r.daily} / 24</b></div>
    <div class="duelActions">${host?button('start','Start duel →','duelPrimary',!ready):'<span class="duelNote">The host starts the duel.</span>'}
    <small>Lobby closes in <b data-count></b></small></div>`;
  }else{
   const action=code?'join':'host',verb=code?'Join duel':'Host duel';
   main=`<h2>${connecting?'Connecting…':closed?'Room closed':code?'You’ve been challenged':'Challenge a friend'}</h2>
    ${rules}
    ${!read().owner?'<p class="duelNote">Sign in with a wallet to play. No entry fee or token transfer.</p>':''}
    <div class="duelActions">${closed?button('leave','Back to Scout Rush','duelPrimary'):button(action,read().owner?verb+' →':'Sign in to '+verb.toLowerCase(),'duelPrimary',connecting)}</div>`;
  }
  return `<div class="duelLobby">${tag('Private duel &nbsp; / &nbsp; '+(r?chains[r.chain]||'All chains':'1 vs 1'))}${main}</div>`;
 }
 function live(r){
  const revealed=r.phase==='reveal',mine=r.answers[r.you];
  const [label,question,hint,why]=lessons[r.metric];
  const lock=mine??pending;
  const outcome=mine==null?'Time’s up':r.winner===mine?'Good read!':'Missed this one';
  const picks=r.pair.map((pool,i)=>poolCard(pool,i,r,revealed?{index:mine}:null,{esc,duel:true,lock})).join('');
  return `${roster(r)}
   <div class="duelRound">${tag('0'+(r.index+1)+' / 03 &nbsp; · &nbsp; '+chains[r.pair[0].chain]+' &nbsp; / &nbsp; '+label)}
   <strong class="duelSeconds">${revealed?r.index===2?'Results in ':'Next in ':''}<span data-count></span></strong></div>
   <div class="duelTime"><i></i></div>
   <h2 tabindex="-1" aria-live="polite">${revealed?outcome:question}</h2>
   <div class="rushDuel">${picks}<span class="rushVs" aria-hidden="true">VS</span></div>
   <div class="duelHelp" role="status">${revealed?why:lock!=null?`${mine==null?'Sending':'Locked'} ${name(lock)} · Waiting for the reveal`:hint}</div>`;
 }
 function finish(r){
  const a=r.players[r.you],b=r.players[1-r.you];
  const pet=read().pet;
  let resultTag='Final score';
  if(pet?.rush?.last===r.gameId){
   const xp=previewXP(pet),rank=level(xp);
   resultTag+=' · '+forms[a.form]+' · '+(level(xp-r.xp)<rank?'Level up! ':'')+'Lv '+rank;
  }
  const headline=a.score===b.score?'It’s a draw':a.score>b.score?'You win!':'Rival wins';
  const reason={participation:'No XP. Both players must pick in at least two rounds.',save:'Couldn’t save this result. No XP confirmed.',cap:'Daily limit reached. Resets at 00:00 UTC.'}[r.reason];
  const lines=r.history.map(h=>{
   const token=h.pair[h.winner],key=h.metric;
   return `<div class="duelRead">
    <span class="${h.answers[r.you]===h.winner?'readRight':'readWrong'}">${h.answers[r.you]===h.winner?'✓':'×'}</span>
    <div><small>${chains[token.chain]} · ${lessons[key][0]}</small><b>${name(h.winner)} · ${esc(token.symbol)} · ${format(measure(token,key),key)}</b></div>
    ${h.pair.map((p,i)=>`<a class="${h.winner===i?'topRead':''}" href="${esc(deep(p))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(p.symbol)} in Streams" title="${esc(p.symbol)} · ${esc(p.pool)}">${name(i)} ↗</a>`).join('')}</div>`;
  }).join('');
  return `<div class="duelVerdict">${tag(resultTag)}<h2>${headline}</h2><strong id="duelXP">${mark}+${r.xp} play XP</strong></div>
   ${roster(r)}
   <div class="duelTotal"><span>${reason||'Scout Rush · Pet play XP today'}</span><b>${r.daily} / 24</b></div>
   <div class="duelProgress"><i style="width:${100*r.daily/24}%"></i></div>
   <div class="duelHistory"><small>Higher reading &nbsp; / &nbsp; Open pools in Streams</small>${lines}</div>
   <div class="duelActions">${button('rematch',a.vote?'Waiting for rival…':b.vote?'Accept rematch':'Rematch ↻','duelPrimary',closed||!b.online||a.vote)}${button('leave','Back to solo')}</div>`;
 }
 function body(){
  const r=state;
  let markup;
  if(!r||r.phase==='lobby')markup=lobby(r);
  else if(r.phase==='countdown')markup=`${roster(r)}<div class="duelGetReady">${tag('Get ready')}<b data-count></b><small>Pick A or B · One point per correct answer</small></div>`;
  else if(r.phase==='settling')markup=`${roster(r)}<h2>Saving scores…</h2>`;
  else if(r.phase==='question'||r.phase==='reveal')markup=live(r);
  else markup=finish(r);
  return `<div class="duelTop">${title}${r?.phase==='result'?scoutControls(read(),r.gameId):button('leave','Leave ×','duelExit',r?.phase==='settling')}</div>
   ${markup}
   <div role="status" id="duelMsg" ${!warning?'hidden':''}>${esc(warning)}</div>
   ${exitTo?`<div class="duelConfirm"><div><h2>Leave this duel?</h2><p>Leaving ends the game for both pets. Neither pet earns XP.</p>${button('stay','Keep playing','duelPrimary')}${button('confirm','End duel')}</div></div>`:''}`;
 }
 function screen(){
  return `<section id="rushMatch" data-phase="${viewPhase()}" aria-label="Scout Rush duel">
   <div id="rush" class="duelPanel">${body()}</div></section>`;
 }
 function tick(){
  const el=$('rushMatch');if(!el||!state)return;
  const ms=Math.max(0,state.until-performance.now()-offset);
  const left=Math.ceil(ms/1000),lobby=state.phase==='lobby';
  const count=el.querySelector('[data-count]');
  const label=lobby?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):left+(state.phase==='countdown'?'':'s');
  if(count&&count.textContent!==label)count.textContent=label;
  const line=el.querySelector('.duelTime i');
  if(line){
   line.style.transform='scaleX('+Math.min(1,ms/(state.phase==='reveal'?4000:18000))+')';
   line.classList.toggle('urgent',ms<5000&&state.phase==='question');
  }
 }
 function paint(){
  const el=$('rushMatch');if(!active||!el)return;
  el.dataset.phase=viewPhase();
  $('rush').innerHTML=body();tick();
 }
 function message(text){
  warning=text;
  const el=$('duelMsg');if(el){el.textContent=text;el.hidden=!text;}
 }
 function received(r){
  if(r.error){message(r.error);return;}
  if(!/^[\w-]{24}$/.test(r.id)||!Array.isArray(r.players)||!r.players[r.you])return;
  clearTimeout(wakeup);
  offset=r.now-performance.now();
  const phaseChange=r.phase!==state?.phase||r.index!==state?.index||r.gameId!==state?.gameId;
  // A rival can lock a pick between our pointerdown and click. Keep the
  // selection buttons mounted so the player doesn't lose a tap or keyboard focus.
  const rosterOnly=!phaseChange&&!connecting&&r.phase==='question'&&r.players[r.you].locked===state.players[state.you].locked;
  if(phaseChange||r.players[r.you].locked)pending=null;
  if(phaseChange&&r.phase==='reveal')sound(r.answers[r.you]===r.winner?'correct':'miss');
  if(phaseChange&&r.phase==='countdown'){$('scoutRanks')?.close();$('scoutRewards')?.close();}
  if(phaseChange&&r.phase==='question')sound('open');
  code=r.id;attempt=0;connecting=false;state=r;warning='';closed=false;
  if(r.phase==='result'||r.phase==='settling')exitTo='';
  remember(code,session,r.you);
  if(location.hash!=='#rush='+code)history.replaceState(null,'',inviteURL());
  $('expand').href=inviteURL();
  const bar=$('rushMatch')?.querySelector('.duelRoster');
  if(rosterOnly&&bar){bar.outerHTML=roster(r);message('');tick();return;}
  paint();
  if(phaseChange){
   window.scrollTo(0,0);
   if(r.phase==='result')void refresh();
  }
 }
 function disconnect(leave=false){
  clearTimeout(retry);clearTimeout(wakeup);clearInterval(timer);
  if(ws){
   const old=ws;ws=null;
   if(leave&&old.readyState===1)old.send(JSON.stringify({action:'leave'}));
   old.close();
  }
  connecting=false;pending=null;
 }
 function connect(){
  if(!active||!read().owner||ws)return;
  session=read().owner;warning='';closed=false;connecting=true;
  const url=new URL('/api/pet/arena',location.href);
  url.protocol=net();
  url.search=new URLSearchParams({mode:'rush',...(code?{invite:code,...remembered(code,session)}:{chain:chain()})});
  const sock=ws=new WebSocket(url);
  clearInterval(timer);timer=setInterval(tick,120);
  wakeup=setTimeout(()=>{if(sock===ws&&connecting)sock.close();},8000);
  sock.onmessage=e=>{
   if(sock!==ws)return;
   let r;try{r=JSON.parse(e.data);}catch{return;}
   received(r);
  };
  sock.onclose=e=>{
   if(sock!==ws)return;
   disconnect();
   if(!active)return;
   if(![1000,4003,4001].includes(e.code)&&code&&attempt<5){
    warning='Reconnecting… The round clock keeps running.';
    connecting=true;pending=null;paint();
    retry=setTimeout(connect,Math.min(5200,500*2**attempt++));return;
   }
   closed=true;
   if(state?.phase!=='result')state=null;
   warning=e.reason||'Connection lost. Reload the invite to reconnect.';
   if([1000,4001,4003].includes(e.code))remember();
   paint();
  };
  paint();
 }
 function stop(){
  disconnect(true);remember();session='';exitTo='';attempt=0;active=false;closed=false;
  code='';state=null;warning='';prompted=false;
 }
 function mount(){
  if(!active)return;
  if(!ws&&!closed&&!connecting&&read().owner&&(prompted||remembered(code,read().owner))){
   prompted=false;connect();
  }
  tick();
 }
 function guard(target){
  if(!active)return true;
  if(target==='log')return false;
  if(state?.phase==='settling')return false;
  if(isPlaying()||state?.phase==='lobby'&&state.players.length===2){
   exitTo=target;paint();$('rushMatch').querySelector('[data-duel=stay]')?.focus();return false;
  }
  stop();return true;
 }
 function send(d){
  if(ws?.readyState!==1||connecting){message('Waiting for connection…');return false;}
  ws.send(JSON.stringify(d));return true;
 }
 function pick(i){
  if(exitTo||pending!==null||state?.phase!=='question'||state.players[state.you].locked||![0,1].includes(i))return;
  if(send({action:'pick',gameId:state.gameId,index:state.index,pick:i})){
   pending=i;sound('open');paint();
  }
 }
 async function handle(key){
  if(key==='host'||key==='join'){
   if(ws||connecting)return;
   active=true;
   draw();window.scrollTo(0,0);
   if(!read().owner){prompted=true;openLogin();return;}
   connect();return;
  }
  if(key==='stay'){exitTo='';paint();return;}
  if(key==='leave'||key==='confirm'){
   if(key==='leave'&&!guard('solo'))return;
   const dest=exitTo;
   stop();history.replaceState(null,'',soloURL());
   if(dest&&dest!=='solo'){
    setTimeout(()=>document.querySelector('nav [data-nav="'+dest+'"]')?.click(),0);return;
   }
   draw();window.scrollTo(0,0);await refresh();return;
  }
  if(key==='share'){
   try{await navigator.share({title:'Scout Rush',text:'Challenge my pet in Scout Rush!',url:location.origin+inviteURL()});}
   catch(e){if(e.name!=='AbortError')message('Use Copy link to invite your rival.');}return;
  }
  if(key==='copy'){
   const field=$('rushInvite');
   if(!field)return;
   try{await navigator.clipboard.writeText(field.value);message('Link copied. Share it privately with your rival.');}
   catch{field.select();message('Link selected. Copy it to invite a friend.');}return;
  }
  if(key==='start'||key==='rematch'){message('');send({action:key});}
 }
 window.addEventListener('pagehide',()=>disconnect());
 window.addEventListener('keydown',e=>{
  if(!active||e.repeat||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||e.target.matches('input,textarea,select'))return;
  if(e.key==='Escape'&&exitTo){exitTo='';paint();return;}
  if(state?.phase==='question'&&/^[ab12]$/i.test(e.key)){
   e.preventDefault();pick(/^[a1]$/i.test(e.key)?0:1);
  }
 });
 return {get active(){return active;},mount,guard,screen,handle,pick,duelURL,
  ownerChanged(next){if(session&&session!==next){stop();history.replaceState(null,'',soloURL());}}
 };
}
