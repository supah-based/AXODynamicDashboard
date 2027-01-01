(() => {
const params=new URLSearchParams(location.search);
if(params.get('room')==='arena'||params.get('room')==='pet'&&/^#(?:battle|fighter|invite=[\w-]{24})$/.test(location.hash)&&!params.has('gameLogin')){
 location.replace('/arena/'+location.hash);
 return;
}
class AxoRaidRoom extends HTMLElement {
 connectedCallback(){
  if(this.cleanup)return;
  const params=new URLSearchParams(location.search);
  const standalone=this.hasAttribute('standalone');
  const root=this.shadowRoot||this.attachShadow({mode:'open'});
  root.innerHTML='<link rel="stylesheet" href="/raid-room.css"><div class="shell"><div class="between title"><div><h2><strong>AXO</strong> Raids</h2><p id="permission">Connecting to Streams…</p></div><div class="row tight" id="start"></div></div><nav id="tabs" aria-label="Room"></nav><main id="app"></main><div class="between foot" id="foot"></div></div><dialog id="modal"><form id="form"></form></dialog><div class="toast" id="toast" role="status"></div>';
if(standalone){
 const style=document.createElement('link');
 style.rel='stylesheet';style.href='/raids/os.css';root.prepend(style);
 const desktop=style.cloneNode();desktop.href='/raids/desktop.css';root.append(desktop);
}
const $=id=>root.getElementById(id);
const ghost=scene=>standalone?`<axo-raid-ghost scene="${scene}" aria-hidden="true"><img src="/raids/${scene}.webp" width="1536" height="1024" alt=""></axo-raid-ghost>`:'';
const agent=standalone?(scene,command)=>`<div class="osAgent">
 <div class="osMark" aria-hidden="true"><span>Community agent</span>${document.querySelector('.brand .word')?.outerHTML||'AXO'}</div>
 <div class="osPortal">
  <div class="osHalo" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="osReticle" aria-hidden="true"></div>
  <span class="osSource" aria-hidden="true"><i></i>AXO · RAIDS</span>
  <button class="osReplay" type="button" data-replay title="Replay the AXO entrance" aria-label="Replay AXO and panel animations"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg>Replay</button>
  ${ghost(scene)}
  <button class="osCode" type="button" data-source aria-pressed="false" title="Toggle AXO’s code portrait" aria-label="Show AXO as source code"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16"/></svg><span>Source</span></button>
  <code class="osCommand" aria-hidden="true">&gt; ${command}<i></i></code>
 </div>
</div>`:null;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const icons={home:'M3 11 12 3l9 8v9H3z M9 20v-6h6v6',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',tune:'M3 6h6m4 0h8M3 18h10m4 0h4M9 4h4v4H9z M13 16h4v4h-4z',services:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',events:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4 M7 15l3 3 6-5',packt:'M12 2l9 5-9 5-9-5z M3 12l9 5 9-5 M3 17l9 5 9-5',horn:'M3 9h4l13-5v16L7 15H3z M7 15l2 6h4l-2-5 M7 9v6',fox:'M3 3l6 5h6l6-5-1 10-8 8-8-8z M4 13l4-1 4 9 4-9 4 1 M9 15h.2M15 15h.2',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',tg:'M3 11 21 4l-4 16-6-5-3 3v-5l9-6-10 5z',recap:'M4 20V4m0 16h16M9 16v-4m5 4V6m5 10V9',plus:'M4 12h16M12 4v16',flag:'M5 21V4m0 1c5-5 8 4 15-1v10c-7 5-10-4-15 1',check:'M4 12l5 5L20 6',heart:'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z',x:'M4 4h4l12 16h-4z M4 20l6-7m4-4 6-5',team:'M4 21v-2a6 6 0 0 1 12 0v2 M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 6m1 4q4 1 3 7',close:'M5 5l14 14M19 5 5 19',arrow:'M6 17 18 5m-11 0h11v11',add:'M12 5v14M5 12h14'};
const icon=i=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>';
const btn=(a,t,c='',i='',id='')=>'<button type="button" class="'+c+'" data-a="'+a+'" data-id="'+id+'">'+(i?icon(i):'')+t+'</button>';
const block=(h,c='')=>'<section class="box '+c+'">'+h+'</section>';

const name=i=>'Scout '+i.slice(0,5).toUpperCase(),avatar=i=>'<span class="person" title="'+name(i)+'" style="--color:'+['#bff86a','#ffa5b7','#78d7ff','#e5b7ff','#ffc884'][parseInt(i[0],16)%5]+'">'+i.slice(0,2).toUpperCase()+'</span>',fmt=n=>String(n).padStart(2,'0');
const sections=[['services','Services','services'],['projects','Projects','tg'],['studio','X Studio','x'],['packt','PACKT','packt'],['events','Events','events'],['polls','Polls','recap'],['raid','Raids','horn'],['hunt','Fox Hunt','fox']];
const pilot=k=>['raid','hunt','end'].includes(k);
const initial=params.get('raidTab');
let me,mode=sections.some(([key])=>key===initial)||initial==='end'?initial:'services',rooms=[],current={},timer,offset=0,state={},previous='',loading=false,working=false,detached=false;
let target=params.get('round'),intent=params.get('create'),projectMount;
let projectTarget=params.get('projectRaid')||'';
let studioTarget=mode==='studio'?params.get('communityId')||'':'';
if(projectTarget)mode='projects';
if(target||intent)mode=intent==='hunt'?'hunt':'raid';
if(params.get('quest')==='hunt')mode='hunt';
const wallet=()=>typeof axoHolderMatches==='function'&&axoHolderMatches()&&typeof axoWallet!=='undefined'?axoWallet?.address?.toLowerCase():null;
async function connect(){
 if(typeof axoHolderSignIn!=='function')throw Error('Open the dashboard to verify your wallet.');
 await axoHolderSignIn();
}
function updateLocation(push=false){
 const u=new URL(location.href);
 for(const k of ['round','create','projectRaid','quest','xResult'])u.searchParams.delete(k);
 if(mode!=='packt')u.searchParams.delete('packt');
 if(!['events','polls'].includes(mode)){u.searchParams.delete('communityId');u.searchParams.delete('activity');}
 if(!standalone)u.searchParams.set('room','raid');
 u.searchParams.set('raidTab',mode);
 if(mode==='studio'&&studioTarget)u.searchParams.set('communityId',studioTarget);
 if(mode==='projects'&&projectTarget)u.searchParams.set('projectRaid',projectTarget);
 if(push&&standalone)history.pushState(null,'',u);
 else history.replaceState(history.state,'',u);
}
function navMarkup(menu){
 const tab=([key,label,glyph])=>btn('tab',label,key===mode?'on':'',glyph,key);
 if(!standalone)return menu.map(tab).join('');
 const primary=['services','projects','raid','studio'];
 const links=menu.filter(([k])=>!primary.includes(k));
 const text={services:'Desk',projects:'Projects',raid:'AXO room',studio:'X Studio'};
 const quick=key=>tab([key,text[key],key==='services'?'home':key==='projects'?'team':key==='raid'?'horn':'x']);
 const open=links.some(([k])=>k===mode);
 return quick('services')+quick('projects')+
  `<button type="button" class="more${open?' on':''}" popovertarget="extraTools" aria-label="More community tools">${icon('services')}Tools</button>`+
  quick('raid')+quick('studio')+
  `<div popover="auto" id="extraTools"><b>Community tools</b>${links.map(tab).join('')}</div>`;
}
function visit(next,id){
 // Keep the destination when switching directly between the two project tools.
 // An explicit empty ID from "Browse projects" clears an unavailable invite.
 const last=mode==='projects'?projectTarget:mode==='studio'?studioTarget:'';
 const choice=id??last;
 const projectId=typeof choice==='string'&&choice!=='new'?choice:'';
 const add=next==='new';
 if(add)next='projects';
 if(!sections.some(([k])=>k===next)&&next!=='end')return;
 if(next===mode&&!add){
  if(mode==='projects'&&projectTarget==='new')projectMount?.querySelector('[data-project-action=browse]')?.click();
  return;
 }
 ++generation;releaseProjects();target=null;intent=null;
 if(add)projectTarget='new';
 else if(next==='projects')projectTarget=projectId;
 if(next==='studio')studioTarget=projectId;
 mode=next;previous='';updateLocation(true);draw();
 if(pilot(mode))void refresh();
 if(standalone)window.scrollTo(0,0);
 else if($('tabs').getBoundingClientRect().top<15)$('tabs').scrollIntoView({block:'start'});
 $('tabs').querySelector('[aria-current=page]')?.focus({preventScroll:true});
}
function mountService(){
 if(projectMount)return;
 const host=document.createElement('div');
 projectMount=host;
 $('app').replaceChildren(host);
 host.textContent='Opening '+sections.find(([key])=>key===mode)[1]+'…';
 const source=mode==='projects'?'/project-raids-ui.js':mode==='packt'?'/packt.js':mode==='studio'?'/x-studio.js':'/raid-services.js';
 import(source).then(module=>{
  if(detached||projectMount!==host)return;
  const setup=module.mountProjectRaids||module.mountStudio||module.mountPackt||module.mountServices;
  host.dispose=setup({host,esc,icon,wallet,connect,mode,visit,ghost,agent,studio:id=>visit('studio',id),packt:()=>visit('packt'),projects:id=>visit('projects',id),
   target:mode==='studio'?studioTarget:projectTarget,choose:id=>{if(projectMount===host){if(mode==='studio')studioTarget=id;else projectTarget=id;updateLocation();}}});
 }).catch(()=>{
  if(projectMount===host)host.innerHTML=block('<p>Couldn’t load this service.</p>'+btn('retry-service','Try again','pad'));
 });
}
function releaseProjects(){projectMount?.dispose?.();projectMount=null}
const now=()=>Date.now()+offset;
const active=()=>rooms.find(r=>r.id===current[mode]),isLive=r=>!r.done&&r.end>now();
const doneCount=r=>r.items.filter(i=>i.out).length;
const clock=r=>{const s=Math.max(0,Math.ceil((r.end-now())/1000));return fmt(Math.floor(s/60))+':'+fmt(s%60)};
const facePile=r=>'<div class="faces">'+r.joined.slice(0,5).map(avatar).join('')+'</div>';
function toast(t){clearTimeout(timer);$('toast').textContent=t;timer=setTimeout(()=>$('toast').textContent='',3200)}
const xlink=(url,txt,c='thread')=>'<a class="'+c+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+txt+' ↗</a>';
const leadLink=r=>r.link?xlink(r.link,'Open X post','btn'):'';
const label=r=>r.type==='raid'?'Raid':'Fox Hunt';
function joinBtn(r,c='primary'){if(r.joined.includes(me))return btn('team','On the team',c,'check');return btn('join',r.type==='raid'?'Join raid':'Join hunt',c,'team')}
function hero(r){
 const hunt=r.type==='hunt';
 return '<section class="hero '+(hunt?'hunt':'')+'">'+(hunt?'':ghost('rally'))+'<div class="between"><span class="live">'+(hunt?'FOX HUNT':'LIVE RAID')+'</span><span class="clock">'+icon('clock')+'<span data-time>'+clock(r)+'</span></span></div><div><h1>'+esc(r.title)+'</h1><p>'+esc(r.brief)+'</p><div class="row controls">'+joinBtn(r)+(hunt?btn('thread','Add a thread','glass','plus'):leadLink(r))+(r.host===me||state.mod?btn('close','End early','glass'):'')+'</div></div></section>';
}

function telegram(r){
 return block('<div class="between"><div class="flex"><span class="type">'+icon('tg')+'</span><h3>'+esc(state.title)+'</h3></div><span class="label blue">'+r.delivery+'</span></div><p class="muted pad">One Telegram message shows attendance and progress. Notes and drafts stay in the room.</p>','tg')
}
function team(r){
 const list=r.joined.map(i=>{const g=r.items.find(j=>j.owner===i);return '<div class="between gap"><span class="flex tight">'+avatar(i)+name(i)+(i===me?' · You':'')+'</span><span class="muted tiny">'+(i===r.host?'Host':g?g.out?'Ready':'Working':r.items.some(j=>j.help.some(n=>n.user===i))?'Helping':'Joined')+'</span></div>'}).join('');
 return block('<div id="crew" class="between"><h2>In the room</h2><span class="tag">'+r.joined.length+' joined</span></div><div class="gap">'+list+'</div><hr class="sep"><p class="checkin">Use original work. Ask permission before sharing a teammate’s contribution.</p>'+(r.joined.includes(me)&&r.host!==me?btn('leave','Leave round','inline pad'):''))
}
function roster(r){
 const hunt=r.type==='hunt',n=doneCount(r),all=r.items.length;
 const items=r.items.map((g,i)=>{
  const mine=g.owner===me,free=g.owner===null;
  const claim=free?btn('claim',hunt?'Take thread':'Take role','small','plus',i):
   mine?btn('submit',hunt?'Add answer':'Add work','primary small','add',i):btn('help','Help out','small','',i);
  const foot=g.out?(mine?'<span class="tag">Ready</span>':btn('thanks',g.thanks.includes(me)?'Thanked':'Thank','small '+(g.thanks.includes(me)?'mint':''),'heart',i)):claim;
  const status=free?'Open':name(g.owner)+(mine?' · You':'')+(g.out?' · Ready':' · Working');
  const help=g.help.map(x=>'<div class="note tiny"><b class="blue">'+name(x.user)+'</b> · '+esc(x.text)+'</div>').join('');
  return '<div class="entry"><div class="info">'+(free?'<span class="type">'+icon(hunt?'x':'flag')+'</span>':avatar(g.owner))+'<div><h3>'+esc(g.title)+'</h3><p>'+status+(g.link?' · '+xlink(g.link,'Source thread'):'')+(mine&&!g.out?' · '+btn('release','Release','inline tiny','',i):'')+'</p>'+(g.out?'<div class="note">'+esc(g.out)+'</div>':'')+help+'</div></div>'+foot+'</div>'
 }).join('');
 return block('<div class="between"><h2>'+(hunt?'Threads we found':'Pick a role')+'</h2><div class="flex tight">'+facePile(r)+'<span class="tiny muted">'+r.joined.length+' joined</span></div></div><div class="flex gap"><div class="track"><span style="width:'+(all?100*n/all:0)+'%"></span></div><b class="tiny mint">'+n+' / '+all+' ready</b></div><p class="muted gap">'+(hunt?'One lead per thread. Others can add context here.':'Claim a part or help someone finish theirs.')+'</p><div class="cards">'+(items||'<p class="hint pad">No leads yet. Bring back the first question from X to get started.</p>')+'</div>')
}
function recap(r){
 const withWork=r.items.filter(i=>i.out),thanks=r.items.reduce((s,i)=>s+i.thanks.length,0);
 const parts=r.items.filter(g=>g.out||g.help.length).map(g=>'<div class="entry"><div class="info">'+avatar(g.out?g.owner:g.help[0].user)+'<div><h3>'+esc(g.title)+'</h3>'+(g.out?'<p>'+esc(g.out)+'</p><div class="tiny mint gap">'+name(g.owner)+(g.thanks.length?' · '+g.thanks.length+' thanks':'')+'</div>':'')+g.help.map(n=>'<div class="note tiny"><b class="blue">'+name(n.user)+'</b> · '+esc(n.text)+'</div>').join('')+(g.link?xlink(g.link,'Source thread'):'')+'</div></div></div>').join('');
 const contributors=[...new Set(r.items.flatMap(g=>[...(g.out?[g.owner]:[]),...g.help.map(n=>n.user)]))];
 const result=block('<div class="between"><span class="tag">'+label(r)+' · Closed</span>'+facePile(r)+'</div><h2 class="pad">'+esc(r.title)+'</h2><p class="gap muted">Called by '+name(r.host)+' · '+r.joined.length+' joined · '+contributors.length+' contributed · '+thanks+' thanks</p>'+(parts||'<p class="pad muted">This round ended before any work was submitted.</p>')+'<hr class="sep"><div class="hint">'+(contributors.length?'Thanks to '+contributors.map(name).join(', ')+' for working together. ':'')+withWork.length+' of '+r.items.length+' '+(r.type==='hunt'?'questions have a draft answer.':'contributions are ready for the host.')+'</div>'+(r.link?'<div class="pad">'+xlink(r.link,'Original X post')+'</div>':''));
 const stats=block('<h2>Community activity</h2><p class="muted gap">Recent closed rounds</p><div class="pair pad">'+[['Rounds',rooms.filter(k=>k.done).length],['Members',new Set(rooms.filter(k=>k.done).flatMap(k=>k.joined)).size],['Came back',[...new Set(rooms.flatMap(k=>k.joined))].filter(i=>rooms.filter(k=>k.done&&k.joined.includes(i)).length>1).length],['Contributions',rooms.filter(k=>k.done).reduce((s,k)=>s+doneCount(k)+k.items.reduce((z,g)=>z+g.help.length,0),0)]].map(([l,v])=>'<div class="metric"><b class="lime">'+v+'</b><small>'+l+'</small></div>').join('')+'</div><p class="tiny muted pad">“Came back” counts people who joined two or more closed rounds. No social actions or trading activity are scored.</p>');
 return grid(result,stats);
}
const grid=(left,right)=>'<div class="grid"><div class="stack">'+left+'</div><div class="stack">'+right+'</div></div>';
const roomQuest='<small class="roomQuest">AXO members · Your public X or Telegram post needs separate verification in <a href="/hatchery/#quests">Hatchery quests</a> for XP.</small>';

function roomDesk({hunt,closed,enabled,cta}){
 const title=closed?'Round recaps':hunt?'Find real questions':'Team up on an AXO post';
 const info=closed?'Review what the group made together and see who contributed.':hunt?'Find a public thread where AXO can help. Bring it here so one teammate can draft an answer with the group.':'Join a timed session with the AXO Telegram group. Choose a role and contribute an idea, visual or draft.';
 const status=!enabled?'AXO room is offline':state.paused?'Rounds are paused':closed?'No recaps yet':!me?'Link your Telegram account':'No live round';
 const next=!enabled?'Group rounds need the AXO Telegram bot. You can still explore project raids.':state.paused?'An admin paused new rounds. Completed rounds are still available.':!me?'Use the private code from the AXO bot to verify group membership.':closed?'Completed rounds will appear here.':'Start a round or join when another member starts one.';
 const controls=state.paused&&!closed?'':!enabled?btn('refresh','Check again','','clock'):closed&&me?btn('tab','AXO room','primary','horn','raid'):cta;
 return `<div class="roomDesk">
  <section class="roomStage">
   <div class="roomScene">${hunt?'<div class="huntBackdrop"></div>':agent('rally',closed?'room.recap()':'room.broadcast()')}</div>
   <div class="roomBrief"><span class="sysCap">${hunt?'FOX HUNT':closed?'TEAM HISTORY':'AXO COMMUNITY ONLY'}</span>
    <h1>${title}</h1><p>${info}</p>
   </div>
  </section>
  <div class="roomSide">
   <section class="roomWindow roomAccess"><div class="sysTitle">${icon('horn')} ${closed?'Recaps':hunt?'Fox Hunt':'AXO group rounds'}<span class="sysLight ${enabled&&!state.paused?'ready':''}"></span></div>
    <div><h2>${status}</h2><p>${next}</p></div>
    ${!closed?`<ol class="roundPath"><li>Join with Telegram</li><li>${hunt?'Find a thread':'Claim a role'}</li><li>Contribute</li></ol><small class="hostInfo">Join without a wallet · Host with 1M AXO</small>`:''}
    <div class="row controls">${controls}${closed?'':btn('tab','Recaps','quiet','recap','end')}</div>
    ${roomQuest}
   </section>
   <section class="roomWindow roomShare"><div class="sysTitle">${icon('tg')} Project raids</div>
    <div><h2>Share an X post in your group</h2><p>Find your project, verify your holdings and preview the link. The bot sends it to your project’s Telegram chat once you confirm.</p></div>
    <div class="row"><button type="button" class="primary" data-path="projects">Find my project ${icon('arrow')}</button><button type="button" data-path="new">Set up Raids</button></div>
    <button type="button" class="sysDemo" data-guide>${icon('services')} See a sample raid</button>
   </section>
  </div>
 </div>`;
}

function draw(){
 const closed=mode==='end',hunt=mode==='hunt',enabled=state.enabled;
 $('permission').textContent=me?state.title+' · '+name(me)+(state.mod?' · Admin':''):enabled?'AXO community · Members only':'AXO community · Room offline';
 $('start').innerHTML=me&&!state.paused?btn('new','Call a raid','primary','horn','raid')+btn('new','Start Fox Hunt','','fox','hunt'):'';
 const menu=standalone?['services','raid','hunt','end','projects','studio','events','polls','packt'].map(key=>
  key==='end'?[key,'Recaps','clock']:key==='services'?[key,'Overview','services']:key==='raid'?[key,'AXO room','horn']:sections.find(([k])=>k===key)):sections.concat(pilot(mode)?[['end','Recaps','clock']]:[]);
 if(standalone){
  const title=menu.find(([k])=>k===mode)?.[1]||'Services';
  $('tabs').setAttribute('aria-label','AXO Raids');
  $('permission').previousElementSibling.textContent=mode==='services'?'AXO Raids':title;
  document.title=title+' · AXO Raids';
  root.host.dataset.view=mode;
  const path=document.getElementById('activeApp');
  if(path)path.textContent=mode==='services'?'Desk':title;
 }
 $('tabs').innerHTML=navMarkup(menu);
 const selected=$('tabs').querySelector('[data-a=tab].on');
 selected?.setAttribute('aria-current','page');
 if(standalone&&selected&&$('tabs').scrollWidth>$('tabs').clientWidth){
  $('tabs').scrollLeft=selected.offsetLeft-($('tabs').clientWidth-selected.offsetWidth)/2;
 }
 if(!pilot(mode)){
  $('permission').textContent=({services:'Community services',projects:'Telegram raids',studio:'Publishing · Review queue',packt:'Project groups',events:'Community calendar',polls:'Holder decisions'})[mode];
  $('start').innerHTML=mode==='projects'?'':btn('setup-project','Set up Raids','small','plus');$('foot').innerHTML='';
  if(standalone&&['services','projects'].includes(mode)){
   $('permission').textContent='';
   $('start').innerHTML='';
  }
  mountService();return;
 }
 releaseProjects();
 $('foot').innerHTML=me?'<span>Linked for up to 8 hours</span><div class="row">'+(state.mod?btn(state.paused?'resume':'pause',state.paused?'Resume room':'Pause room','quiet'):'')+btn('logout','Unlink Telegram','quiet')+'</div>':'<span>The bot posts round updates to Telegram. Your drafts stay in the room.</span>';
 const group=rooms.filter(r=>closed?r.done:r.type===mode&&!r.done);
 const r=group.find(j=>j.id===current[mode])||group[0];if(r)current[mode]=r.id;
 const select=group.length<2?'':'<div class="row" style="margin-bottom:14px"><select id="round" aria-label="Select round">'+group.map(j=>'<option value="'+j.id+'" '+(r===j?'selected':'')+'>'+esc(j.title)+' · '+new Date(j.start).toLocaleDateString()+'</option>').join('')+'</select></div>';
 const about=closed?['Group recaps','Revisit completed work, see who helped and pick up the best ideas.']:hunt?['Find real questions','Bring back a public thread where you can help. One teammate drafts an answer while others add evidence.']:['Build something together','Gather the group for a timed creative sprint. Pick a role, contribute an idea and see what the team made.'];
 const cta=!enabled?'':!me?btn('link','Link Telegram','primary','tg'):state.paused||closed?'':btn('new',hunt?'Start Fox Hunt':'Call a raid','primary',hunt?'fox':'horn',mode);
 const intro='<section class="hero '+(hunt?'hunt':'')+'">'+(hunt?'':ghost('rally'))+'<div><span class="tag">'+(closed?'Recaps':hunt?'Fox Hunt':'Raid Room')+'</span></div><div><h1>'+about[0]+'</h1><p>'+about[1]+'</p><div class="row controls">'+cta+'</div></div></section>';
 const how=block('<h2>'+(!enabled?'Waiting for the AXO bot':state.paused?'On pause':me?closed?'No recaps yet':'No live round':'Join the room')+'</h2><p class="pad muted">'+(!enabled?'This community pilot opens when Telegram is connected on the server.':state.paused?'An admin paused new rounds. You can still read past recaps.':me?'Open a new round or come back when a teammate starts one.':'Link your AXO group membership with a private code from Telegram.')+'</p><hr class="sep"><h3>Who can join?</h3><p class="gap muted">Every group member can take part. To host, sign in with a wallet holding at least 1M AXO.</p><p class="pad tiny muted">Public replies are optional. Keep drafts original and disclose project ties.</p>');
 if(standalone&&!r&&!me)$('foot').innerHTML='';
 if(r||!standalone)$('foot').insertAdjacentHTML('beforeend',roomQuest);
 $('app').innerHTML=select+(!r?standalone?roomDesk({hunt,closed,enabled,cta}):grid(intro,how):closed?recap(r):grid(hero(r)+roster(r),telegram(r)+team(r)));
 if($('round'))$('round').onchange=e=>{current[mode]=e.target.value;draw()};
}
const modal=$('modal'),form=$('form');
function dialog(title,content,submit,fn){
 form.innerHTML='<div class="between"><h2>'+title+'</h2>'+btn('dismiss','Close','quiet','close')+'</div>'+content+'<div role="alert" class="err" id="err"></div>'+(submit?'<div class="end">'+btn('dismiss','Cancel','quiet')+'<button type="submit" class="primary">'+submit+'</button></div>':'');
 form.onsubmit=async e=>{
  e.preventDefault();if(!fn||working)return;working=true;
  const go=form.querySelector('button[type=submit]');go.disabled=true;
  try{const msg=await fn(Object.fromEntries(new FormData(form)));modal.close();if(msg)toast(msg);}
  catch(err){$('err').textContent=err.message}finally{working=false;go.disabled=false;}
 };
 modal.showModal();modal.scrollTop=0;
}
async function request(path,data){
 const r=await fetch('/api/raids/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','x-axo-request':'1'},body:data&&JSON.stringify(data),signal:AbortSignal.timeout(20000)});
 const s=await r.json();if(!r.ok)throw Error(s.error||'Try again shortly.');return s;
}
let generation=0;
function apply({now:at,...s}){
 offset=at?at-Date.now():0;
 const latest=JSON.stringify(s);if(previous===latest||detached)return;
 previous=latest;state=s;me=s.me;rooms=s.rooms||[];
 if(!me&&modal.open&&!$('code'))modal.close();
 if(me&&target){
  const found=rooms.find(r=>r.id===target);target=null;
  if(found){mode=found.done?'end':found.type;current[mode]=found.id;}
 }
 if(active()?.done&&mode!=='end'){current.end=active().id;mode='end';updateLocation()}
 draw();
 if(me&&['raid','hunt'].includes(intent)&&!modal.open){
  const kind=intent;intent=null;start(kind);
 }
}
async function refresh(){
 if(loading||detached||!pilot(mode))return;loading=true;
 const gen=generation;
 try{const s=await request('state');if(gen===generation)apply(s);}
 catch(e){if(detached||!pilot(mode))return;previous='';$('permission').textContent='Offline · Retrying';$('app').innerHTML=block('<p>'+esc(e.message)+'</p>'+btn('refresh','Retry','pad'));if(modal.open)modal.close();}
 finally{loading=false;}
}
async function act(action,props={},r=active()){
 ++generation;
 const next=await request('action',{action,round:r?.id,...props});++generation;
 if(action==='create'){mode=props.type;current[mode]=next.rooms[0].id;}
 apply(next);
}
async function link(){
 const {url,title}=await request('link',{});
 dialog('Link Telegram to the AXO room','<p class="muted pad">Open the bot, press Start and enter the six-digit code here within five minutes. Only members of '+esc(title)+' can join.</p><div class="pad">'+xlink(url,'Open Telegram','btn')+'</div><label for="code">Private code</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required>','Verify',async d=>{
  await request('verify',d);++generation;modal.close();await refresh();
 });
}
function start(type){
 if(!state.signed||typeof axoHolderMatches!=='function'||!axoHolderMatches()){
  intent=type;
  return dialog('Verify your wallet','<p class="pad">Hosts need a signed Streams wallet holding at least 1M AXO. You can still join any active round without signing.</p><div class="pad">'+btn('wallet','Connect &amp; verify','primary')+'</div>');
 }
 const h=type==='hunt';
 dialog(h?'Start a Fox Hunt':'Call a raid','<p class="muted gap">'+(h?'Pick a topic. Scouts find real questions, then teammates help one person draft an answer.':'Bring the group around your original X post. Choose a useful thing the team can make together.')+'</p>'+
 '<label for="title">Round name</label><input id="title" name="title" required maxlength="54" value="'+(h?'Where are newcomers getting stuck?':'Build a 30-second project intro')+'">'+
 (!h?'<label for="link">AXO post on X · optional</label><input id="link" name="link" maxlength="400" placeholder="https://x.com/…/status/…"><small>Even without an X link, the bot announces the round in Telegram.</small>':'')+
 '<label for="brief">Team brief</label><textarea id="brief" name="brief" required maxlength="180">'+(h?'Find unanswered questions about the project. Bring back useful threads and check the sources together.':'Help us explain what AXO does in 30 seconds. We’ll choose one original group contribution for the announcement.')+'</textarea>'+
 (!h?'<label for="roles">Team roles · one per line</label><textarea id="roles" name="roles" maxlength="420" required>Test the first step\nWrite the hook\nSuggest a visual\nCheck the facts</textarea><small>Choose 1–6 roles, up to 60 characters each. Try a translation, a meme or a short video.</small>':'')+
 '<label for="duration">Time together</label><select class="wide" id="duration" name="minutes"><option value="10">10 minutes</option><option value="15" selected>15 minutes</option><option value="30">30 minutes</option></select>'+
 '<p class="tiny muted pad">Confirm one announcement in '+esc(state.title)+'. Only the title, timer, progress and Streams link go to Telegram.</p>','Start & post',async d=>{
  await act('create',{type,title:d.title,brief:d.brief,minutes:Number(d.minutes),roles:h?[]:d.roles.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),link:d.link?.trim()});
  return 'Round open. Check the Telegram status here.';
 });
}
async function handle(a,id){
 if(a==='dismiss'){intent=null;modal.close();return;}
 if(a==='refresh')return refresh();
 if(a==='setup-project')return visit('new');
 if(a==='retry-service'){releaseProjects();draw();return;}
 if(a==='tab'||a==='open-room'){$('extraTools')?.hidePopover?.();return visit(id);}
 if(a==='link')return link();
 if(a==='logout'){await request('logout',{});++generation;apply({enabled:true});return;}
 if(a==='wallet'){
  modal.close();await axoHolderSignIn();if(!axoHolderMatches())intent=null;previous='';await refresh();return;
 }
 if(a==='new'){intent=null;return start(id);}
 if(a==='pause'||a==='resume')return dialog(a==='pause'?'Close all rounds and pause?':'Reopen the room?','',a==='pause'?'Pause':'Resume',()=>act(a));
 const r=active();if(!r||!isLive(r))return refresh();
 const index=Number(id),g=r.items[index],h=r.type==='hunt';
 if(a==='team')return $('crew').scrollIntoView({block:'center'});
 if(a==='close')return dialog('Finish this round?','<p class="pad">Close assignments and publish the recap in Streams.</p>','Finish round',()=>act(a,{},r));
 if(a==='thread'&&h)return dialog('Bring back a thread','<label for="thread">Public X thread</label><input id="thread" name="link" required maxlength="400" placeholder="https://x.com/…/status/…"><label for="question">What are they asking?</label><textarea required maxlength="150" id="question" name="question"></textarea><p class="tiny muted gap">Bring a real question. Leave out personal details and calls to target an account.</p>','Add to hunt',d=>act(a,d,r));
 if(a==='help'||a==='submit'){
  const helping=a==='help';
  return dialog(helping?'Help '+name(g.owner):h?'Draft your answer':'Share your work','<div class="hint pad">'+esc(g.title)+'</div><label for="work">'+(helping?'Add useful context for your teammate':'Your contribution')+'</label><textarea id="work" name="work" required maxlength="400"></textarea><p class="tiny muted gap">Shared inside the group. The lead decides whether to reply publicly.</p>',helping?'Add context':'Mark ready',d=>act(a,{...d,index,owner:g.owner},r));
 }
 await act(a,{index},r);
}
const click=e=>{const el=e.target.closest('button[data-a]');if(!el||working)return;
 el.disabled=true;handle(el.dataset.a,el.dataset.id).catch(e=>{toast(e.message);refresh()}).finally(()=>{el.disabled=false});
};
root.addEventListener('click',click);
const watch=setInterval(()=>{if(!document.hidden&&!working)refresh()},5500);
const clockTick=setInterval(()=>{
 const r=active();if(r&&!r.done)root.querySelectorAll('[data-time]').forEach(n=>n.textContent=clock(r));
},1000);
// Rebuild the room on history navigation so every tab receives its own
// URL state, even when the previous view was an individual project or poll.
const restoreTab=()=>{this.cleanup();this.cleanup=null;this.connectedCallback();};
const recheck=()=>{if(pilot(mode)&&!working){previous='';void refresh();}};
if(standalone){
 window.addEventListener('popstate',restoreTab);
 window.addEventListener('axo:holder-access',recheck);
}
const closeDesk=standalone&&window.axoDesktop?.mount({root,visit,icon});
const disconnectOS=standalone&&window.axoRaidOS?.attach(this);
this.cleanup=()=>{if(closeDesk)closeDesk();if(disconnectOS)disconnectOS();window.removeEventListener('popstate',restoreTab);window.removeEventListener('axo:holder-access',recheck);detached=true;clearTimeout(timer);clearInterval(watch);clearInterval(clockTick);root.removeEventListener('click',click);modal.close();releaseProjects();};
draw();
refresh();
 }
 disconnectedCallback(){this.cleanup?.();this.cleanup=null;}
}
customElements.define('axo-raid-room',AxoRaidRoom);
class AxoPetHost extends HTMLElement {
 connectedCallback(){
  if(this.frame)return;
  const frame=this.frame=document.createElement('iframe');
  frame.allowFullscreen=true;
  frame.title='AXO Pet · Habitat';frame.style.cssText='display:block;width:100%;height:880px;border:0;border-radius:16px';
  const invite=location.hash.match(/^#(?:invite|rush)=([\w-]{24})$/);
  const focus=location.hash==='#log'&&params.get('chain');
  frame.src=params.has('gameLogin')?'/pet/?gameLogin=1'+(invite?location.hash:'#den'):'/pet/'+(focus?'?chain='+encodeURIComponent(focus):'')+(invite||['#passport','#battle','#log','#gear','#league'].includes(location.hash)?location.hash:'');
  this.listen=e=>{
   if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.kind!=='axo-pet-height')return;
   const h=e.data.height;if(Number.isFinite(h))frame.style.height=Math.min(9000,Math.max(420,h))+'px';
  };
  this.sync=()=>frame.contentWindow?.postMessage('axo-pet-wallet',location.origin);
  window.addEventListener('message',this.listen);
  window.addEventListener('axo:wallet-state',this.sync);window.addEventListener('axo:holder-access',this.sync);
  this.replaceChildren(frame);
 }
 disconnectedCallback(){
  window.removeEventListener('message',this.listen);window.removeEventListener('axo:wallet-state',this.sync);window.removeEventListener('axo:holder-access',this.sync);this.frame=null;
 }
}
customElements.define('axo-pet-host',AxoPetHost);
class ScoutCalls extends HTMLElement {
 connectedCallback(){
  const root=this.shadowRoot||this.attachShadow({mode:'open'});
  const render=async()=>{
   try{
    const r=await fetch('/api/pet/calls',{cache:'no-store'});if(!r.ok)return;
    const {calls=[],scouts=[]}=await r.json();if(!this.isConnected)return;
    root.replaceChildren();
    if(!calls.length&&!scouts.length)return;
    root.innerHTML='<style>:host{display:block;margin:12px 0;font:13px/1.5 system-ui}a{display:block;color:inherit;text-decoration:none;padding:8px 0;border-bottom:1px solid #87999044}a:hover{text-decoration:underline}</style><b>Pet scouts · 24h</b>';
    for(const c of scouts){
     const a=document.createElement('a');
     a.href='/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:c.chain,address:c.address,...(c.pool?{pool:c.pool}:{})});
     a.textContent=(c.symbol||c.address.slice(0,6)+'…'+c.address.slice(-4))+' · '+c.chain+' · '+(c.source==='solana'?'Verified mint':'Hatchery scout')+' ↗';
     a.title=c.address;root.append(a);
    }
    if(calls.length){const caption=document.createElement('div');caption.textContent='Shared 1h forecasts. Separate from conviction.';root.append(caption);}
    for(const c of calls.slice(0,5)){
     const a=document.createElement('a');a.href='/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:c.chain,address:c.address,pool:c.pool});
     a.textContent=c.symbol+' · '+c.chain+' · '+({volume1:'1h volume',price:'Price',liquidity:'Liquidity'})[c.metric]+'  ↑ '+c.higher+'  ↓ '+c.lower+' · '+new Date(c.hour).toISOString().slice(11,16)+' UTC · '+c.matched+' matched / '+c.missed+' missed · '+c.flat+' flat · '+c.missing+' missing';
     root.append(a);
    }
   }catch{}
  };
  render();this.timer=setInterval(render,60000);
 }
 disconnectedCallback(){clearInterval(this.timer);}
}
customElements.define('axo-scout-calls',ScoutCalls);
if(['pet','raid','radar','today','alpha','scout'].includes(params.get('room'))){
 const page=params.get('room')==='raid'?'raids':params.get('room');
 window.axoDeskShowPage?.(page);
}
})();
