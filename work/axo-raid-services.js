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

export function mountServices({host,esc,icon,wallet,connect,mode,visit}){
 const lifetime=new AbortController(),signal=lifetime.signal;
 const home=mode==='services',poll=mode==='polls',kind=poll?'poll':'event';
 const find=q=>host.querySelector(q);
 let info={},studio={},failed=false,admin=true,selected=new URL(location.href).searchParams.get('communityId')||'',items=[],manager=false;
 let creating=false,confirm='',rev=0,working=false;
 host.className='ars';
 host.innerHTML='<link rel="stylesheet" href="/raid-services.css"><div class="arsNotice" role="status"></div><div class="arsView">Checking your project access…</div>';
 const view=find('.arsView'),notice=find('.arsNotice');
 const note=msg=>{notice.textContent=msg;};
 const gate=()=>info.signed&&wallet()&&wallet()===info.owner;
 const jump=(k,label,glyph,primary=true)=>`<button type="button" class="${primary?'primary':''}" data-go="${k}">${glyph?icon(glyph):''}${label}</button>`;
 const action=(key,label,glyph,cls='')=>`<button type="button" data-do="${key}" class="${cls}">${glyph?icon(glyph):''}${label}</button>`;
 const entries=()=>info.projects||[];
 const project=()=>entries().find(p=>p.id===selected);
 function drawHome(){
  const mine=gate()&&entries().filter(p=>p.managed&&p.lock?.unlockAt>Date.now()).length;
  const amount=pretty(info.lock?.amount),signed=gate(),linked=signed&&info.linked;
  const accounts=signed&&studio.accounts?.length;
  const management=[
   ['projects','tg','Telegram raids','Share X posts with verified holders in your Telegram group.','Project setup','relay'],
   ['studio','x','X Studio','Review original posts and images from your top holders.','Approval required','beacon'],
   ['packt','packt','AXO PACKT','Plan launches, share updates and co-host events with partner projects.','5M host · 1M join','sail'],
   ['events','events','Community events','Schedule a Space, game night or AMA and collect RSVPs.','Included with Raids','meteor'],
   ['polls','recap','Holder polls','Ask your community to choose the next feature or event.','Included with Raids','lighthouse'],
   ['hunt','fox','Fox Hunt','Find a real question and help your team research the answer.','AXO community','compass']
  ];
  const steps=admin?[
   [signed,'Verify your wallet',signed?esc(info.owner.slice(0,6)+'…'+info.owner.slice(-4)):'Use your GemPad lock owner'],
   [linked,'Link Telegram','Verify your admin account'],
   [mine,'Register a project','Set the project token & threshold'],
   [mine,'Verify a GemPad lock',amount+' AXO on Robinhood']
  ]:[
   [signed,'Verify your wallet','Connect the address holding your tokens'],
   [linked,'Link Telegram','Confirm your membership with the bot'],
   [false,'Choose your community','Check its token threshold'],
   [false,'Take part','Share a post, vote or join an event']
  ];
  const next=steps.findIndex(([ok])=>!ok);
  view.innerHTML=`<div class="arsHero">
   <div class="arsIntro">
    <div class="arsRole" role="group" aria-label="Your role"><button type="button" data-do="manager" aria-pressed="${admin}">Project team</button><button type="button" data-do="holder" aria-pressed="${!admin}">Holder</button></div>
    <div class="arsHeroText"><h1>${admin?mine?'Manage your<br>community.':'Bring your<br>holders together.':'Get involved<br>with your project.'}</h1>
    <p>${admin?'Set who can share, publish and participate. You stay in control of your project accounts.':'Find your group, check your balance and join community activities with your wallet.'}</p>
    <div class="row">${admin&&!mine?jump('new','Set up Telegram','tg'):jump('projects',admin?'Manage projects':'Find my project','team')}${admin?jump('packt','Start a PACKT','packt',false):jump('events','View events','events',false)}</div></div>
   </div>
   <div class="arsChecklist">
    <div class="between"><strong>${admin?'Project setup':'Join a project'}</strong><small>${info.enabled?(admin&&mine?'Registered':steps.filter(([ok])=>ok).length+' / 4'):'Setup preview'}</small></div>
    <ol>${steps.map(([ok,title,detail],i)=>`<li class="${ok?'ok':next===i?'next':''}"><span>${ok?icon('check'):i+1}</span><div><b>${title}</b><small>${detail}</small></div></li>`).join('')}</ol>
    <div class="arsBottom">${failed?action('reload','Retry connection','clock','small'):!info.enabled?'Telegram setup is offline. No lock is needed to explore.':!signed?action('sign','Verify wallet','check','small'):jump(admin&&!mine?'new':'projects',admin&&!mine?'Continue setup':'Open projects','arrow',false)}</div>
   </div></div>
   <div class="between arsCatalog"><h2>Services</h2><small>${accounts?accounts+' X account'+(accounts===1?'':'s')+' connected':admin?'Choose a tool to get started':'Your project sets access'}</small></div>
   <div class="arsTiles">${management.map(([k,g,title,copy,fee,asset])=>`<button type="button" data-go="${k}" class="arsTile"><span class="arsTileHead" style="--art:url('/community/${asset}.jpg')">${icon(g)}<b>${title}</b>${icon('arrow')}</span><span class="arsTileDesc">${copy}</span><span class="arsMeta">${fee}</span></button>`).join('')}</div>
   <div class="arsHelp"><div><strong>AXO community room</strong><small>Join creative rounds or review previous contributions.</small></div><div class="row">${jump('raid','Live raids','horn',false)}${jump('end','Recaps','recap',false)}</div></div>
   <details class="arsInfo"><summary>How do the AXO locks work?</summary><p>Project teams verify a standard ${amount} AXO lock on Robinhood for Telegram, X Studio, events and polls. Access lasts until unlock. PACKT uses a separate group check of 5 million AXO to host or 1 million per joining account. Verify your setup before creating any lock. AXO Raids never takes custody of your tokens.</p><p>Holders meet the project’s token threshold. X Studio requires a higher threshold and the manager’s approval for every post. Project API fees may apply.</p></details>`;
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
  const [r,a]=await Promise.allSettled([request(''),home?request('/x'):null]);
  if(!ok())return;
  failed=r.status!=='fulfilled';info=r.value||{};studio=a.value||{};
  if(!project())selected=entries().find(p=>p.managed)?.id||entries()[0]?.id||'';
  await refresh(ok,new URL(location.href).searchParams.get('activity'));
 }
 function switchIdentity(){
  ++rev;working=false;creating=false;items=[];selected='';manager=false;confirm='';studio={};info={};
  view.textContent='Refreshing access…';void run(load);
 }
 for(const evt of ['axo:wallet-state','axo:holder-access'])window.addEventListener(evt,()=>{if((info.owner||null)!==wallet())switchIdentity();},{signal});
 host.addEventListener('change',e=>{
  if(e.target.matches('.arsChoose select')){
   if(working){e.target.value=selected;return;}
   selected=e.target.value;creating=false;
   const dest=new URL(location.href);dest.searchParams.delete('activity');dest.searchParams.set('communityId',selected);history.replaceState(history.state,'',dest);
   void run(refresh);
  }
 },{signal});
 host.addEventListener('submit',e=>{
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
  if(go)return visit(go);
  if(!key)return;
  void run(async ok=>{
   if(key==='reload'){creating=false;return load(ok);}
   if(key==='sign'){await connect();if(ok())await load(ok);return;}
   if(key==='manager'||key==='holder'){admin=key==='manager';paint();return;}
   if(key==='create'||key==='cancel'){creating=key==='create';confirm='';paint();if(creating)find('[name=title]')?.focus();return;}
   const item=items.find(a=>a.id===button.closest('[data-item]')?.dataset.item);
   if(!item)return;
   if(key==='close'){confirm=item.id;paint();return;}
   if(key==='calendar')return calendar(item);
   if(key==='copy'){
    const q=new URLSearchParams({view:'compact-intel',stream:'home',room:'raid',raidTab:mode,communityId:selected,activity:item.id});
    const url=location.origin+'/?'+q;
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
