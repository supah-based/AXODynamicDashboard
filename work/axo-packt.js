// PACKT lives inside the existing Raid Room shadow root.
const escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const date=v=>new Date(v).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const initial=v=>escape(v.slice(0,2).toUpperCase());
const number=n=>Number(n).toLocaleString('en-US');
const btn=(a,label,id='',type='')=>`<button type="button" data-pk="${a}" data-id="${escape(id)}" class="${type}">${label}</button>`;
const avatar=(name,host=false)=>`<span class="pkAvatar${host?' pkHost':''}" aria-hidden="true">${initial(name)}</span>`;
const labels={update:'Project update',brief:'Creative brief',event:'Co-host an event'};
const source='/api/raids/projects/packt';
const href=id=>location.origin+'/?view=compact-intel&stream=home&room=raid&raidTab=packt&packt='+encodeURIComponent(id);
export function mountPackt({host,wallet,connect,studio}){
 const invitation=new URLSearchParams(location.search).get('packt');
 const lifetime=new AbortController(),signal=lifetime.signal;
 let timeout,account=wallet(),data,group='',seat='',board,kind='update',repr='directory',busy=false,rev=0;
 const signed=()=>Boolean(account&&account===wallet()&&account===data?.owner);
 const current=()=>data.groups.find(g=>g.id===group);
 const own=g=>signed()?g.mine:[];
 const find=sel=>host.querySelector(sel);
 host.classList.add('pk');
 host.innerHTML='<link rel="stylesheet" href="/packt.css"><div class="pkPage"></div><div class="pkAlert" role="alert"></div><div class="pkMessage" role="status"></div>';
 const page=find('.pkPage'),alert=find('.pkAlert'),message=find('.pkMessage');
 const notice=(s,error=false)=>{
  alert.textContent=error?s:'';
  message.textContent=error?'':s;
  if(s&&error)alert.scrollIntoView({block:'nearest'});
 };
 function hero(){
  const g=current(),inside=Boolean(g&&board);
  if(inside)return `<div class="pkHead"><div>${btn('back','← All groups','','quiet')}<h2>${escape(g.name)}</h2><p>${escape(g.about)}</p></div>
  <div class="row">${btn('invite','Copy invite',g.id,'small')}${btn('open','Refresh',seat,'small')}</div></div>`;
  return `<div class="pkHero"><div><div class="pkKicker">AXO • Project network</div>
  <h2>PACK<span>T</span></h2>
  <p>Bring your projects together. Plan launches, find creative partners and host events.</p>
  <div class="row">${btn('new','＋ Start a group','','primary')}${btn('studio','X Studio ↗')}</div></div>
  <small class="pkFlag">${data.enabled?(signed()?'Wallet verified':'Browse groups'):'Setup preview'}</small></div>`;
 }
 function status(){
  if(!data.enabled)return '<b>Setup preview</b><p>Group signup opens when the operator connects X Studio. No lock is needed to explore.</p>';
  if(!signed())return '<b>Verify your wallet</b><p>Use the wallet that owns your project’s AXO lock.</p>'+btn('sign','Verify wallet','','primary');
  if(!data.accounts.length)return '<b>Add a project account</b><p>Connect the project’s X account in X Studio to start or join a group.</p>'+btn('studio','Connect X ↗','','primary');
  return '';
 }
 function options(g){
  return own(g).map(r=>{
   const live=r.unlockAt>Date.now();
   return `<div class="pkOwn"><span><b>@${escape(r.username)}</b><small>${r.pending?'Awaiting host approval until':live?'Locked until':'Expired'} ${date(r.expires)}</small></span><div class="row">
   ${r.pending?btn('leave','Withdraw',r.id,'small'):(
    (live&&g.open?btn('open','Open board',r.id,'small primary'):'')+btn('renew',live?'Lock info':'Renew',r.id,'small')+
    (r.role!=='host'&&(!live||!g.open)?btn('leave','Leave',r.id,'small'):'')
   )}</div></div>`;
  }).join('');
 }
 function groupCard(g){
  return `<section class="pkBox${g.id===invitation?' pkInvited':''}" data-group="${escape(g.id)}">
   <div class="pkLine">${avatar(g.host,true)}<div><h3>${escape(g.name)}</h3><small>Host @${escape(g.host)} · ${g.count} active ${g.count===1?'project':'projects'}</small></div></div>
   <p>${escape(g.about)}</p>${options(g)}
   <div class="pkLine">${g.open?btn('apply',own(g).length?'Add another project':'Apply to join',g.id,'small'):'<small>Host lock needs renewal</small>'}
   ${g.open?btn('invite','Copy invite',g.id,'small quiet'):''}</div></section>`;
 }
 function directory(){
  const groups=data.groups.slice().sort((a,b)=>Number(b.id===invitation)-Number(a.id===invitation)||own(b).length-own(a).length);
  return hero()+`<div class="pkTiers"><div><small>Start a group</small><b>${number(data.tier.host)} AXO</b></div>
   <div><small>Join per project</small><b>${number(data.tier.member)} AXO</b></div>
   <div><small>Access via GemPad</small><b>Robinhood Chain</b></div></div>
   <div class="between"><h3>Groups ${groups.length?'· '+groups.length:''}</h3>${btn('back','↻ Refresh','','small quiet')}</div>
   ${invitation&&!groups.some(g=>g.id===invitation)?'<p>That invitation is unavailable. The host may need to renew its lock.</p>':''}
   ${groups.length?'<div class="pkGroups">'+groups.map(groupCard).join('')+'</div>':
    `<div class="pkBox pkEmpty"><div><h3>${data.enabled?'Start the first group':'Plan your first group'}</h3>
     <p>Each project connects its own X account. One wallet can manage several projects. Only members can read the group board.</p>
     ${btn('new',data.enabled?'Set up a group':'Preview setup','','small')}</div>
     <ol><li>Verify your wallet</li><li>Connect a project in X Studio</li><li>Verify an active GemPad lock</li></ol></div>`}
   ${status()?'<div class="pkBox pkStatus">'+status()+'</div>':''}`;
 }
 function signup(){
  const g=current(),renew=repr==='renew',mine=g&&own(g).find(r=>r.id===seat);
  const isHost=renew?mine.role==='host':!g;
  const amount=number(data.tier[isHost?'host':'member']);
  const gate=status(),ready=!gate;
  return `${btn('back','← All groups','','quiet')}
  <div class="pkSetup"><form class="pkBox" data-form="${repr}">
  <div class="pkKicker">${isHost?'Host access':'Member access'} · ${amount} AXO</div>
  <h2>${renew?'Renew your seat':g?'Join '+escape(g.name):'Start a group'}</h2>
  ${g?'<p>'+escape(g.about)+'</p>':''}
  <fieldset ${ready?'':'disabled'}>
  ${renew?'<p>@'+escape(mine.username)+' · Lock #'+escape(mine.lockId)+'</p>':
  `<label>Project account<select required name="key"><option value="">Choose an X Studio account</option>
  ${(signed()?data.accounts:[]).map(a=>`<option value="${escape(a.key)}">@${escape(a.username)}</option>`).join('')}</select></label>
  ${g?'<label>How would you contribute?<textarea name="message" minlength="4" maxlength="160" placeholder="Suggest a project, event or skill" required></textarea></label>':
  '<label>Group name<input required minlength="3" maxlength="36" placeholder="Apeforge" name="name"></label><label>What will you build together?<textarea required minlength="3" name="about" maxlength="140" placeholder="Describe the group for other teams"></textarea></label>'}`}
  <label>GemPad lock ID<input name="lockId" value="${renew?escape(mine.lockId):''}" required inputmode="numeric" pattern="[0-9]{1,78}" maxlength="78" placeholder="Numeric ID on Robinhood"></label>
  <small>${renew?'Recheck an extension or enter a new lock ID.':g?'The host reviews your application. It expires in seven days or when the lock ends.':'The group name, description and host handle will be public.'} Each approved ID is tied to one seat.</small>
  <button class="primary" type="submit">${renew?'Verify lock':g?'Verify & apply':'Verify & create'}</button>
  </fieldset></form>
  <div class="pkStack">${gate?'<div class="pkBox pkStatus">'+gate+'</div>':''}
  <div class="pkBox"><div class="pkKicker">GemPad · Robinhood</div><h3>${amount} AXO</h3>
  <p>Use one active, standard AXO lock. Your wallet must own it. Access stops at expiry. Manage funds on GemPad.</p>
  <small class="pkToken">AXO contract<br>${escape(data.token)}</small>
  ${ready?'<a class="btn small" href="https://gempad.app/create/lock" rel="noopener noreferrer" target="_blank">Open GemPad ↗</a>':''}
  </div>${signed()&&data.enabled?btn('studio','Manage X accounts ↗','','small'):''}</div></div>`;
 }
 function note(n){
  const review=n.mine||board.as.role==='host';
  const open=n.kind!=='update'&&!n.closed&&(!n.when||n.when>Date.now());
  const offered=n.offers.some(o=>o.mine);
  return `<article class="pkBox" data-note="${escape(n.id)}"><div class="between">
  <div class="pkLine">${avatar(n.username)}<div><b>@${escape(n.username)}</b><small>${date(n.at)}</small></div></div>
  <span class="pkChip">${n.closed?'Closed':labels[n.kind]}</span></div>
  ${n.when?'<b class="pkWhen">'+date(n.when)+' · local time</b>':''}
  <p>${escape(n.text)}</p>
  ${n.link?'<a class="pkLink" target="_blank" rel="noopener noreferrer" href="'+escape(n.link)+'">Project source on X ↗</a>':''}
  ${n.offers.map(o=>'<div class="pkOffer"><b>@'+escape(o.username)+'</b> '+escape(o.text)+'</div>').join('')}
  ${!n.mine&&open?`<details><summary>${offered?'Edit your offer':n.kind==='event'?'Offer to co-host':'Offer to help'}</summary><form data-form="offer">
   <label>Your offer<input required name="text" maxlength="200" minlength="4" placeholder="Tell the group what you can contribute"></label>
   <button type="submit" class="small">Share with group</button></form></details>`:''}
  ${review?'<div class="row">'+(open?btn('close','Mark closed',n.id,'small'):'')+btn('hide','Remove',n.id,'quiet small')+'</div>':''}
  </article>`;
 }
 function composer(){
  return `<form class="pkBox pkWrite" data-form="write"><div class="between">
   <label>Share as @${escape(board.as.username)}</label><select aria-label="Update type" name="kind">
   ${Object.entries(labels).map(([v,l])=>`<option value="${v}" ${v===kind?'selected':''}>${l}</option>`).join('')}</select></div>
   <textarea name="text" aria-label="Message to the group" minlength="8" maxlength="550" placeholder="Share a milestone or invite teams to build something together…" required></textarea>
   <label class="pkEvent" ${kind==='event'?'':'hidden'}>Event time in your time zone<input type="datetime-local" name="when" ${kind==='event'?'required':''}></label>
   <input type="url" aria-label="Optional X post" name="link" maxlength="400" placeholder="Link to your own X post (optional)">
   <div class="between"><small>Only visible here. No posts to X.</small><button type="submit" class="primary">Share with group</button></div>
   </form>`;
 }
 function boardView(){
  const isHost=board.as.role==='host';
  return `${hero()}<div class="pkBoard"><aside class="pkStack">
   ${board.requests.length?`<div class="pkBox pkQueue"><h3>Applications · ${board.requests.length}</h3>
    ${board.requests.map(r=>`<div><b>@${escape(r.username)}</b><p>${escape(r.message)}</p>
     <div class="row">${btn('accept','Approve',r.id,'small primary')}${btn('decline','Decline',r.id,'small')}</div></div>`).join('')}</div>`:''}
   <div class="pkBox"><h3>Projects · ${board.team.length}</h3>
    ${board.team.map(r=>`<div class="pkLine">${avatar(r.username,r.role==='host')}<div><b>@${escape(r.username)}</b>
     <small>${r.role==='host'?'Host':'Member'}${r.id===seat?' · You':''}</small></div>
     ${isHost&&r.id!==seat?btn('remove','Remove',r.id,'small quiet'):''}</div>`).join('')}
    ${!isHost?btn('leave','Leave group',seat,'small quiet'):''}</div></aside>
   <div class="pkStack">${composer()}${board.notes.length?board.notes.map(note).join(''):'<div class="pkBox"><h3>Your board is ready</h3><p>Start with a project update. Use a creative brief to find contributors, or post an event to invite a co-host.</p></div>'}</div>
   </div>`;
 }
 function paint(){
  clearTimeout(timeout);
  if(board)timeout=setTimeout(()=>{
   if(signal.aborted||!board)return;
   ++rev;busy=false;data=null;reset();page.innerHTML='';void run('back');
  },Math.min(Math.max(0,board.expires-Date.now()),2147483000));
  page.innerHTML=!data?btn('back','Load PACKT'):board?boardView():repr==='directory'?directory():signup();
 }
 const reset=()=>{
  group='';seat='';board=null;kind='update';repr='directory';
 };
 async function call(op,object){
  const before=rev;
  const r=await fetch(source+(op?'/'+op:''),{
   signal,cache:'no-store',credentials:'same-origin',
   ...(op?{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},
    body:JSON.stringify({...object,owner:account})}:{})
  });
  const result=await r.json();
  if(signal.aborted||rev!==before||account!==wallet())throw new Error('Refresh your wallet.');
  if(!r.ok)throw Object.assign(Error(result.error||'Try again shortly.'),{status:r.status});
  return result;
 }
 async function load(){
  const view=await call();
  if(!Array.isArray(view?.groups))throw Error('Group directory unavailable.');
  data=view;reset();
 }
 function confirmChange(action){
  const prompt={decline:'Decline this application?',remove:'Remove this project from the group?',hide:'Remove the item and all offers?',leave:'Withdraw or leave this group?',close:'Close this collaboration?'};
  if(!prompt[action])return true;
  return window.confirm(prompt[action]);
 }
 async function run(action,node,fields){
  if(busy||signal.aborted||!confirmChange(action))return;
  const mark=++rev;
  const id=node?.dataset.id||'',groupId=node?.closest('[data-group]')?.dataset.group;
  busy=true;page.setAttribute('inert','');page.setAttribute('aria-busy','true');
  notice(['new','apply','renew','invite','sign','studio'].includes(action)?'':action==='back'?'Loading groups…':'Verifying access…');
  let done='',saved=false;
  try{
   if(action==='sign'){await connect();account=wallet();await load();}
   else if(action==='studio'){studio();return;}
   else if(action==='back'){await load();}
   else if(action==='invite'){
    const link=href(id);
    try{await navigator.clipboard.writeText(link);notice('Invitation link copied.');}
    catch{notice(link);}
    return;
   }else if(!fields&&['new','apply','renew'].includes(action)){
    reset();repr=action==='new'?'create':action;
    group=groupId||'';seat=action==='renew'?id:'';
   }else{
    if(!signed())throw Object.assign(Error('Verify your wallet again.'),{status:401});
    const values={...fields,seat:action==='open'||action==='leave'?id:seat,group:groupId||group,
     target:id,note:node?.closest('[data-note]')?.dataset.note};
    if(fields?.when)values.when=Date.parse(fields.when);
    const result=await call(action,values);
    if(result.board){
     board=result.board;seat=values.seat;group=values.group;
     if(action==='write')kind='update';
    }else{
     saved=true;
     await load();
     done=({create:'Group created. Open the board or copy an invitation.',apply:'Application sent. The host can review it in PACKT.',renew:'Lock verified.',leave:'Membership or request removed.'})[action];
    }
   }
   if(rev!==mark||signal.aborted)return;
   paint();notice(done);
   if(['apply','create','open','new','back','renew'].includes(action)&&host.getBoundingClientRect().top<-48)host.scrollIntoView({block:'start'});
  }catch(e){
   if(rev!==mark||signal.aborted)return;
   if(e.status===401||account!==wallet()||saved){data=null;reset();paint();}
   else if(board&&(e.status===403||e.status===409||e.status>=500)){reset();paint();}
   else if(!data)paint();
   notice(saved?'Change saved. Refresh the directory to continue.':e.message||'Try again shortly.',true);
  }finally{
   if(rev===mark&&!signal.aborted){
    page.removeAttribute('inert');page.removeAttribute('aria-busy');busy=false;
   }
  }
 }
 host.addEventListener('click',e=>{
  const n=e.target.closest('button[data-pk]');if(n)void run(n.dataset.pk,n);
 },{signal});
 host.addEventListener('submit',e=>{
  e.preventDefault();
  void run(e.target.dataset.form,e.target,Object.fromEntries(new FormData(e.target)));
 },{signal});
 host.addEventListener('change',e=>{
  if(e.target.name!=='kind')return;
  kind=e.target.value;
  const field=find('.pkEvent');
  field.hidden=kind!=='event';
  field.querySelector('input').required=!field.hidden;
 },{signal});
 function refresh(){
  if(account===wallet()&&signed())return;
  ++rev;busy=false;account=wallet();data=null;reset();page.innerHTML='';void run('back');
 }
 window.addEventListener('axo:wallet-state',refresh,{signal});
 window.addEventListener('axo:holder-access',refresh,{signal});
 void run('back');
 return ()=>{++rev;clearTimeout(timeout);lifetime.abort();host.replaceChildren();};
}
