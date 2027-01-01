const pretty=n=>String(n||'5000000').replace(/\B(?=(\d{3})+(?!\d))/g,',');
const when=t=>new Intl.DateTimeFormat(undefined,{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(t);
const local=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16);
const stamp=t=>new Date(t).toISOString().replaceAll(/[-:]/g,'').slice(0,15)+'Z';
const calendarText=s=>s.replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,'\\n');
function calendar(item){
 const link=document.createElement('a');
 const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AXO//Community Events//EN','BEGIN:VEVENT','UID:'+item.id+'@streams.axo.vision','DTSTAMP:'+stamp(Date.now()),
  'DTSTART:'+stamp(item.when),'DTEND:'+stamp(item.when+3600000),'SUMMARY:'+calendarText(item.title),'DESCRIPTION:'+calendarText(item.details),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
 link.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));link.download='axo-event.ics';
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}

export function mountServices({host,esc,icon,wallet,connect,mode,visit,agent}){
 const lifetime=new AbortController(),signal=lifetime.signal;
 const home=mode==='services',poll=mode==='polls',kind=poll?'poll':'event';
 const find=q=>host.querySelector(q);
 const routeProject=()=>new URL(location.href).searchParams.get('communityId')||'';
 let info={},failed=false,selected=routeProject(),items=[],manager=false,identity=wallet();
 let creating=false,confirm='',rev=0,working=false;
 host.className='ars';
 host.innerHTML='<link rel="stylesheet" href="/raid-services.css"><div class="arsNotice" role="status"></div><div class="arsView">Checking your project access…</div>';
 if(agent&&home){
  const style=document.createElement('link');
  style.rel='stylesheet';style.href='/raids/finder.css';host.prepend(style);
 }
 const view=find('.arsView'),notice=find('.arsNotice');
 const note=msg=>{notice.textContent=msg;};
 const gate=()=>info.signed&&wallet()&&wallet()===info.owner;
 const jump=(k,label,glyph,primary=true)=>`<button type="button" class="${primary?'primary':''}" data-go="${k}">${glyph?icon(glyph):''}${label}</button>`;
 const action=(key,label,glyph,cls='')=>`<button type="button" data-do="${key}" class="${cls}">${glyph?icon(glyph):''}${label}</button>`;
 const entries=()=>info.projects||[];
 const project=()=>entries().find(p=>p.id===selected);
 let finder,traceMode=0;
 function terminal(projects){
  const guest=!gate();
  const status=[
   ['lock.chain',String(info.lock?.chainId||4663),true],
   ['project.setup',failed?'unavailable':info.enabled?'enabled':'offline',info.enabled],
   ['lock.reader',failed?'unknown':info.lock?.enabled?'enabled':'offline',info.lock?.enabled],
   ['wallet.sign',guest?'not signed':'verified',!guest],
   ['telegram.link',guest?'sign in':info.linked?'linked':'not linked',!guest&&info.linked],
   ['projects.list',failed||!info.enabled?'unavailable':projects.length+' listed',!failed&&info.enabled]
  ];
  const trace=status.map(([name,value,ok],i)=>`<li><small>0${i+1}</small><b>${name}</b><span class="${ok?'ok':''}">${esc(value)}</span></li>`).join('');
  return `<div class="osSide">
   <section class="osConsole" aria-label="Agent terminal">
    <div class="between"><h2><i aria-hidden="true">&gt;_</i> Access terminal</h2>
    <button type="button" class="osReload" data-do="reload" title="Refresh project status" aria-label="Refresh project status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10a7.5 7.5 0 0 1 13-3l1 2m0-5v5h-5M19 14a7.5 7.5 0 0 1-13 3l-1-2m0 5v-5h5"/></svg></button></div>
    <div class="osModes">${['Trace','Projects','Holders'].map((name,i)=>`<button type="button" data-trace="${i}" aria-pressed="${traceMode===i}">${name}</button>`).join('')}</div>
    <div class="osLog">
     <ol ${traceMode===0?'':'hidden'}>${trace}</ol>
     <div ${traceMode===1?'':'hidden'}><h3>One lock per project</h3><p>Connect your wallet, check your token and verify Telegram admin access. Set the holder threshold and cooldown, then review all checks.</p><p>Once they pass, lock ${esc(pretty(info.lock?.amount))} AXO for 30 days with GemPad on Robinhood. Access ends when the lock expires.</p></div>
     <div ${traceMode===2?'':'hidden'}><h3>Post to your group</h3><p>Choose your project. Sign in with the wallet holding its token, then link the Telegram account you use in that chat.</p><p>Check your balance and cooldown. Preview the X link before sending it to the group.</p></div>
    </div>
    <div class="osLine"><span>${failed?'Check connection':info.enabled?'Setup enabled':'Preview mode'}<i></i></span>${guest&&info.enabled?action('sign','Sign in','arrow','osLogin'):'<button type="button" data-guide>How it works ↗</button>'}</div>
   </section>
   <section class="osTools">
    <h2>${icon('team')} Community tools</h2>
    ${[['hunt','fox','Fox Hunt','Find questions'],['events','events','Events','Plan a session'],['polls','recap','Holder polls','Take a vote']].map(([key,glyph,label,hint])=>`<button type="button" data-go="${key}"><span>${icon(glyph)}</span>${label}<small>${hint}</small>${icon('arrow')}</button>`).join('')}
   </section>
  </div>`;
}
 function drawHome(){
  const mine=gate()&&entries().filter(p=>p.managed),has=mine?.length>0,resume=gate()&&info.draft;
  const amount=esc(pretty(info.lock?.amount));
  const projects=info.enabled?entries().filter(p=>!p.managed||p.lock?.unlockAt>Date.now()):[];
  const legacy='<div class="arsOrbit" aria-hidden="true"><div class="arsScan"></div><img src="/raids/dispatch.webp" alt=""><i></i><i></i></div>';
  finder?.abort();
  view.innerHTML=`<div class="arsHome${agent?' osDesk':''}">
   <div class="arsIdentity">
    ${agent?agent('dispatch','raid.dispatch()'):legacy}
    <h1>${has?'Manage your <em>raids.</em>':'Share X posts in <em>Telegram.</em>'}</h1>
    <p>A raid is a public X link shared by a verified holder. The bot posts it to the project’s Telegram chat after confirmation.</p>
    ${agent?`<div class="osSearch"></div><div class="osJumps"><button type="button" class="demoLink" data-guide>${icon('tg')} Try the demo</button>${jump('raid','AXO room','horn',false)}${jump('studio','X Studio','x',false)}</div>`:''}
   </div>
   <div class="arsActions">
    <section class="arsSetup">
     ${agent?'<div class="sysCap">For project owners</div>':''}
     <h2>${icon('tune')} Project setup</h2>
     <ol class="arsGuide">
      <li><b>Check your token</b><span>Connect your wallet and enter your project’s token contract.</span></li>
      <li><b>Verify Telegram</b><span>Add the bot as admin, set holder rules and review the checks.</span></li>
      <li><b>Lock <em>${amount} AXO</em></b><span>Confirm a 30-day GemPad lock here, activate Raids and share your invite.</span></li>
     </ol>
     <div class="row">${has?jump('projects','Manage projects','tg'):''}${jump('new',resume?'Resume setup':has?'Add project':info.enabled?'Set up my project':'Preview setup',has?'plus':'arrow',!has)}</div>
     ${failed?action('reload','Retry connection','clock','small'):!info.enabled?'<small>Registration is offline. Wait to lock AXO.</small>':info.setupOnly?'<small>Pilot mode · Check setup now. Locking opens later.</small>':''}
    </section>
    <section class="arsJoin">
     ${agent?'<div class="sysCap">For token holders</div>':''}
     <div><strong>${agent?icon('tg'):''} Share a post</strong><span>Choose your project, verify your wallet and link Telegram. Preview your X link before sending.</span></div>
     ${jump('projects','Find my project','team',true)}
    </section>
   </div>
   ${agent?terminal(projects):''}
  </div>`;
  if(!agent)return;
  const target=find('.osSearch');
  finder=new AbortController();
  const current=AbortSignal.any([signal,finder.signal]);
  import('/raids/finder.js').then(({mountFinder})=>{
   if(!current.aborted)mountFinder({host:target,projects,visit,icon,esc,signal:current});
  }).catch(()=>{if(!current.aborted)target.innerHTML=jump('projects','Browse projects','team',false);});
}
 async function request(url,d){
  const res=await fetch('/api/raids/projects'+url,{signal:AbortSignal.any([signal,AbortSignal.timeout(24000)]),cache:'no-store',
   ...(d?{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({...d,owner:wallet(),id:selected})}:{})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Please try again.');
  return data;
 }
 function drawPanel(){
  const p=project(),title=poll?'Holder polls':'Community events';
  const panel=(headline,txt,cta)=>`<div class="arsPanel box"><h3>${headline}</h3><p>${txt}</p><div class="row">${cta}</div></div>`;
  let main='';
  if(failed)main=panel('Connection unavailable','Check your connection and try again.',action('reload','Retry','clock'));
  else if(!info.enabled)main=panel('Telegram setup pending','This service opens when the project bot is online. It uses the project’s existing AXO lock.',jump('projects','View setup','tg'));
  else if(!gate())main=panel('Verify your wallet','Use your project wallet or the address holding your tokens.',action('sign','Verify wallet','check','primary'));
  else if(!info.linked)main=panel('Link your Telegram','Use the code from the project bot, then come back here.',jump('projects','Link Telegram','tg'));
  else if(!p&&selected)main=panel('Project unavailable','Check the invite or choose an active community.',jump('projects','Browse projects','team'));
  else if(!p)main=panel('No project yet','Set up a Telegram community to start using this service.',jump('new','Add project','plus'));
  else {
   const list=items.filter(a=>a.kind===kind).sort((a,b)=>Number(a.closed)-Number(b.closed)||a.when-b.when);
   const fields=poll?`<div class="arsChoices">${[1,2,3,4].map(n=>`<label>Choice ${n}${n>2?' · optional':''}<input name="option" maxlength="54" ${n<3?'required':''}></label>`).join('')}</div>`:'';
   const form=`<form class="arsForm box"><label>${poll?'Question':'Event title'}<input name="title" required minlength="3" maxlength="90" placeholder="${poll?'Which feature should we demo?':'Project AMA'}"></label>
   <label>${poll?'Context':'Details and meeting instructions'} · optional<textarea name="details" maxlength="320"></textarea></label>
   ${fields}<label>${poll?'Voting closes':'Starts'} · ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}<input type="datetime-local" name="when" required min="${local(Date.now()+120000)}" value="${local(Date.now()+86400000)}"></label>
   <div class="row"><button class="primary" type="submit">${poll?'Open poll':'Create event'}</button>${action('cancel','Cancel')}</div><small>Visible here to eligible community members. No automatic Telegram post.</small></form>`;
   main=`<div class="between arsChoose"><label>Community<select aria-label="Community">${entries().map(v=>`<option value="${esc(v.id)}" ${v.id===selected?'selected':''}>${esc(v.name)} · ${esc(v.chain)}</option>`).join('')}</select></label>
   ${manager&&!creating?action('create',poll?'New poll':'New event','plus','primary'):''}${action('reload','Refresh','clock','small')}</div>`;
   if(creating)main+=form;
   else if(p.paused)main+=panel('Project paused','The project manager can resume access in Projects.',jump('projects','View project','team'));
   else if(!list.length)main+=panel(poll?'No polls yet':'No upcoming events',manager?'Create the first one for your community.':'Refresh to check for new activities.',jump('services','More services','services',false));
   else main+=`<div class="arsItems">${list.map(a=>{
    const lead=a.closed?(a.cancelled?'Cancelled':poll?'Final results':'Ended'):poll?'Closes':'Starts';
    const answers=poll?`<div class="arsResults">${a.options.map((o,i)=>{
      const pct=a.count?Math.round(a.counts[i]*100/a.count):0;
      return `<button type="button" data-do="vote" data-choice="${i}" aria-pressed="${a.choice===i}" ${a.closed?'disabled':''} style="--pct:${pct}%"><span>${a.choice===i?'✓ ':''}${esc(o)}</span><b>${pct}% · ${a.counts[i]}</b></button>`;
    }).join('')}</div>`:'';
    const close=confirm===a.id?action('confirm',poll?'Confirm close':'Confirm cancellation','check')+action('cancel','Keep open'):action('close',poll?'Close poll':'Cancel event','','quiet');
    return `<article class="box" data-item="${a.id}"><span class="label mint">${lead} · ${esc(when(a.when))}</span><h3>${esc(a.title)}</h3><p>${esc(a.details)}</p>${answers}
     <small>${a.count} ${poll?'votes':'attending'}${poll?' · One choice per member':' · 60 minutes'}</small><div class="row">${!poll&&!a.closed?action(a.choice?'leave':'join',a.choice?'Cancel RSVP':'Count me in','check',a.choice?'':'primary')+action('calendar','Calendar','events'):''}${action('copy','Copy link','arrow','small')}${manager&&!a.closed?close:''}</div></article>`;
   }).join('')}</div>`;
  }
  view.innerHTML=`<div class="arsBand ${kind}"><span class="tag">${icon(poll?'recap':'events')} Holder access</span><h1>${title}</h1><p>${poll?'Make a choice, see the results and change your vote before closing.':'Find the next meetup, save your spot and add it to your calendar. Times are local.'}</p></div>${main}`;
 }
 const paint=()=>home?drawHome():drawPanel();
 async function run(task){
  if(working||signal.aborted)return;
  working=true;const v=++rev;note('');view.setAttribute('aria-busy','true');
  try{await task(()=>v===rev&&!signal.aborted);}
  catch(e){if(v===rev&&!signal.aborted){note(e.message||'Try again shortly.');notice.scrollIntoView({block:'nearest'});}}
  finally{if(v===rev){view.removeAttribute('aria-busy');working=false;}}
 }
 async function refresh(ok,focus=''){
  items=[];manager=false;confirm='';
  if(!home&&project()&&gate()&&info.linked&&info.enabled&&!project().paused){
   let result;
   try{result=await request('/community/list',{});}
   catch(e){if(ok()){paint();}throw e;}
   if(!ok())return;
   items=result.items;manager=result.manager;
  }
  if(!ok())return;
  paint();
  const card=[...view.querySelectorAll('[data-item]')].find(el=>el.dataset.item===focus);
  if(card){card.classList.add('arsFocus');card.scrollIntoView({block:'nearest'});}
 }
 async function load(ok){
  const [r]=await Promise.allSettled([request('')]);
  if(!ok())return;
  failed=r.status!=='fulfilled';info=r.value||{};
  if(!selected)selected=entries().find(p=>p.managed)?.id||entries()[0]?.id||'';
  await refresh(ok,new URL(location.href).searchParams.get('activity'));
 }
 function switchIdentity(){
  // The directory can already know the signed cookie while wallet restore
  // is pending. Compare browser identities and handle the paired events once.
  const next=wallet();
  if(next===identity)return;
  identity=next;
  ++rev;working=false;creating=false;items=[];selected=routeProject();manager=false;confirm='';info={};
  view.textContent='Refreshing access…';void run(load);
 }
 for(const evt of ['axo:wallet-state','axo:holder-access'])window.addEventListener(evt,switchIdentity,{signal});
 host.addEventListener('change',e=>{
  if(e.target.matches('.arsChoose select')){
   if(working){e.target.value=selected;return;}
   selected=e.target.value;creating=false;
   const dest=new URL(location.href);dest.searchParams.delete('activity');dest.searchParams.set('communityId',selected);history.replaceState(history.state,'',dest);
   void run(refresh);
  }
 },{signal});
 host.addEventListener('submit',e=>{
  if(!e.target.matches('.arsForm'))return;
  e.preventDefault();const f=new FormData(e.target);
  void run(async ok=>{
   const d={kind,when:Date.parse(f.get('when')),title:f.get('title'),details:f.get('details'),options:f.getAll('option').filter(v=>v.trim())};
   await request('/community/create',d);
   if(!ok())return;
   creating=false;await refresh(ok);if(ok())note(poll?'Poll opened.':'Event added.');
  });
 },{signal});
 host.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||button.type==='submit')return;
  const {go,do:key,choice}=button.dataset;
  if(button.hasAttribute('data-trace')){
   traceMode=Number(button.dataset.trace);
   find('.osModes').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el===button));
   [...find('.osLog').children].forEach((el,i)=>el.hidden=i!==traceMode);
   return;
  }
  if(go)return visit(go);
  if(!key)return;
  void run(async ok=>{
   if(key==='reload'){
    creating=false;
    await load(ok);
    if(ok()&&button.matches('.osReload'))find('.osReload')?.focus({preventScroll:true});
    return;
   }
   if(key==='sign'){await connect();if(ok())await load(ok);return;}
   if(key==='create'||key==='cancel'){creating=key==='create';confirm='';paint();if(creating)find('[name=title]')?.focus();return;}
   const item=items.find(a=>a.id===button.closest('[data-item]')?.dataset.item);
   if(!item)return;
   if(key==='close'){confirm=item.id;paint();return;}
   if(key==='calendar')return calendar(item);
   if(key==='copy'){
    const q=new URLSearchParams({raidTab:mode,communityId:selected,activity:item.id});
    const url=location.origin+'/raids/?'+q;
    try{await navigator.clipboard.writeText(url);if(ok())note('Community link copied.');}catch{if(ok())note(url);}
    return;
   }
   if(!['confirm','join','leave','vote'].includes(key))return;
   await request('/community/'+(key==='confirm'?'close':'respond'),{item:item.id,choice:key==='vote'?Number(choice):key==='join'});
   if(ok())await refresh(ok,item.id);
  });
 },{signal});
 void run(load);
 return ()=>{++rev;lifetime.abort();};
}
