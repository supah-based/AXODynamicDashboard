// Optional service alongside the AXO-only room. No Telegram credentials, on-chain
// transactions or token approvals are handled in the browser.
const networks={robinhood:'Robinhood',base:'Base',bsc:'BNB Chain',ethereum:'Ethereum',arc:'Arc'};
const date=t=>Number.isSafeInteger(t)&&t>0?new Date(t).toLocaleString([], {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const short=s=>s?s.slice(0,6)+'…'+s.slice(-4):'';
const number=value=>/^\d+(?:\.\d+)?$/.test(value)?String(value).replace(/^\d+/,v=>v.replace(/\B(?=(\d{3})+(?!\d))/g,',')):'—';
const postURL=s=>{
 const m=/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([a-z0-9_]{1,15})\/status\/([1-9]\d{0,19})\/?(?:[?#]\S*)?$/i.exec((s||'').trim());
 return m&&BigInt(m[2])<2n**64n?'https://x.com/'+m[1]+'/status/'+m[2]:'';
};
const wallet=()=>typeof axoHolderMatches==='function'&&axoHolderMatches()&&typeof axoWallet!=='undefined'?axoWallet?.address?.toLowerCase():'';
const roomURL=id=>location.origin+'/raids/?'+new URLSearchParams({projectRaid:id});
const activeLock=l=>l?.enabled===true&&l.chainId===4663&&/^0x[0-9a-f]{40}$/i.test(l.token)&&number(l.amount)!=='—';

function destinationId(value){
 const raw=value.trim();
 if(/^@[a-z][a-z0-9_]{3,31}$/i.test(raw)||/^-[1-9]\d{4,15}$/.test(raw))return raw;
 // Send only the identifier. A pasted private message link stays in the browser.
 const link=/^(?:https:\/\/)?t\.me\/([^?#]+)(?:[?#].*)?$/i.exec(raw)?.[1];
 const handle=/^([a-z][a-z0-9_]{3,31})(?:\/\d+){0,2}\/?$/i.exec(link||'');
 if(handle&&!/^joinchat$/i.test(handle[1]))return '@'+handle[1];
 const message=/^c\/([1-9]\d{0,11})\/\d+(?:\/\d+)?\/?$/.exec(link||'');
 if(message&&Number(message[1])<=997852516352)return String(-1000000000000-Number(message[1]));
 throw Error('Use an @username, numeric chat ID or Telegram message link. Invite links cannot identify a chat.');
}
const interval=n=>n%1440===0?`${n/1440} day${n===1440?'':'s'}`:n%60===0?`${n/60} hour${n===60?'':'s'}`:`${n} min`;

export function mountProjectRaids({host,esc,icon,target,choose,studio,ghost,agent}){
 const lifetime=new AbortController();
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:lifetime.signal});
 const find=key=>host.querySelector(key);
 const button=(action,label,glyph='',style='')=>`<button type="button" class="${style}" data-project-action="${action}">${glyph?icon(glyph):''}${label}</button>`;
 const external=(url,label,style='')=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="btn ${style}">${label}${icon('arrow')}</a>`;
 const tile=(title,value)=>`<div><small>${title}</small><b>${value}</b></div>`;
 const label=(title,field,hint='')=>`<label>${title}${field}${hint?' <small>'+hint+'</small>':''}</label>`;
 const submit=(text,glyph)=>`<button class="primary" type="submit">${icon(glyph)}${text}</button>`;
 const note=(title,body,controls='')=>`<div class="prPrompt"><h3>${title}</h3><p>${body}</p>${controls?'<div class="row">'+controls+'</div>':''}</div>`;
 let data=null,signup=target==='new',selected=signup?'':target,draft=null,editing=false,access=null,link='',review='',sent='',message='',busy=false,rev=0;
 let connected=wallet(),locks=null,channel=null,fields={},lockProof=null,preflight=false;
 const signed=()=>data?.signed&&Boolean(connected)&&data.owner===connected&&connected===wallet();
 const linked=()=>signed()&&data.linked;
 const project=()=>data?.projects.find(p=>p.id===selected);
 const botName=()=>/^[A-Za-z0-9_]{4,32}$/.test(data?.username)?data.username:'';
 const app=()=>find('.prBody');
 const alert=()=>find('.prAlert');
 const stopped=()=>lifetime.signal.aborted;
 const online=()=>data?.enabled===true;
 host.className='pr';
 host.innerHTML='<link rel="stylesheet" href="/project-raids.css"><div class="prBody"></div><div class="prAlert" role="alert"></div><div class="prStatus" role="status"></div>';
 function reset(){
  channel=null;fields={};editing=false;lockProof=null;preflight=false;
  access=null;review='';sent='';link='';message='';locks=null;
 }
 function select(id){
  reset();signup=id==='new';if(!signup)selected=id;
  choose(signup?'new':selected);
 }
 function connection(){
  if(!signup&&!online())return note('Sharing is offline','Check back when the Telegram bot is available. You don’t need to lock AXO to join as a holder.',button('refresh','Check again','clock','primary'));
  if(!online())return note('Telegram setup pending','Project raids are offline. Wait to lock AXO. You’ll need Telegram admin access, your project token address and a minimum balance for members.',button('refresh','Check again','clock'));
  if(!signed())return note('Verify your wallet',signup?'Connect the wallet that owns your '+number(data.lock?.amount||'5000000')+' AXO GemPad lock on Robinhood. You can also create a lock after signing in.':'Sign in with the wallet holding your '+esc(project()?.symbol||'project tokens')+'. Holders don’t need to lock AXO or approve spending.',button('sign','Connect & verify','check','primary'));
  if(!linked()){
   if(!link)return note('Link your Telegram','Get a private code from '+(botName()?'@'+esc(botName()):'the AXO bot')+'. '+(signup?'Use the account that manages your group or channel.':'Use the account you joined this project’s Telegram chat with. Need an invite? Ask a project admin.'),button('link','Get a Telegram code','tg','primary'));
   return `<form data-project-form="verify"><h3>Enter your private code</h3><p>Open the bot, press Start and enter the six digits here. Keep this tab open and never share your code.</p>
    <div class="row">${external(link,'Open bot','prBlue')}${button('link','New code','','quiet')}</div>
    ${label('Telegram code','<input inputmode="numeric" name="code" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" placeholder="000000">')}
    ${submit('Verify Telegram','check')}</form>`;
  }
  return '';
 }
 function account(){
  if(!signed())return '';
  return `<div class="prAccount"><span>${icon('check')} ${esc(short(connected))}</span>${linked()?'<span>'+icon('tg')+' Telegram linked</span>'+button('logout','Unlink','','inline tiny'):''}</div>`;
 }
 function lockStep(cfg){
  const found=locks?.map(l=>`<button type="button" class="prLockPick" data-lock="${esc(l.lockId)}"><span>${number(l.amount)} AXO<small>#${esc(l.lockId)} · Until ${date(l.unlockAt)}</small></span>${icon('arrow')}</button>`).join('');
  return `<div class="prLockStart">
    <h3>Verify your AXO lock</h3>
    <p>Use one active GemPad lock of at least <strong>${number(cfg.amount)} AXO</strong> on Robinhood. The connected wallet must own it.</p>
    ${found?`<div class="prLockList"><b>Select a lock to verify</b>${found}</div>`:''}
    ${locks&&!found?'<p class="tiny">No match in the latest 12 locks. Enter an older lock ID below or create a new lock.</p>':''}
    <div class="row">${button('find-locks',locks?'Check again':'Find my locks','lock',locks?'small':'primary')}</div>
    <details class="prManual"><summary>I have a lock ID</summary><form data-project-form="verify-lock">
     ${label('GemPad lock ID','<input name="lockId" inputmode="numeric" pattern="0|[1-9][0-9]{0,77}" maxlength="78" placeholder="Numeric lock ID" autocomplete="off" required>')}
     ${submit('Verify lock','check')}</form></details>
    <details class="prManual"><summary>Create a new lock on GemPad</summary>
     <p>Choose Robinhood and a standard, non-vesting token lock. Set ${esc(short(connected))} as the owner. Check the amount received, fees and unlock date before signing on GemPad.</p>
     <small class="prLockCaption">AXO contract · Robinhood</small><code>${esc(cfg.token)}</code>
     <div class="row">${button('copy-token','Copy contract','','small')}${external('https://gempad.app/create/lock','Open GemPad','prBlue')}</div>
     <p class="tiny">Return here after locking to verify your lock ID. Your community has access until the lock expires.</p>
    </details>
    ${!draft&&!channel?`<div class="row">${button('preflight','Check Telegram before locking','tg','inline')}</div>`:''}
   </div>`;
 }
 function onboarding(){
  const cfg=data.lock,ready=online()&&activeLock(cfg),g=connection();
  const reviewReady=linked()&&draft&&!editing;
  const needsLock=!lockProof&&(!preflight||reviewReady);
  const step=!ready||!signed()||needsLock?0:!linked()||!channel&&!reviewReady?1:reviewReady?3:2;
  const rows=[
   ['AXO lock',lockProof?`${number(lockProof.amount)} AXO · #${esc(lockProof.lockId)}`:`${number(cfg?.amount||'5000000')} AXO on Robinhood`,!!lockProof],
   ['Telegram',esc(channel?.chatTitle||(reviewReady&&draft.chatTitle)||(linked()?'Choose a channel':'Connect your channel')),!!(linked()&&(channel||reviewReady))],
   ['Holder access',reviewReady?`${esc(draft.name)} · ${esc(draft.symbol)}`:'Set the token and cooldown',!!reviewReady],
   ['Activate','Review and share your link',false]
  ];
  const steps=rows.map(([title,detail,done],i)=>`<li ${i===step?'aria-current="step"':''} class="${done?'complete':''}"><span>${done?icon('check'):i+1}</span><div><b>${title}</b><small>${detail}</small></div></li>`).join('');
  const pending=note('GemPad verification offline','Wait for lock verification to come back online before creating a new lock.',button('refresh','Check again','clock'));
  const panel=!online()||!signed()?g:!ready?pending:needsLock?lockStep(cfg):!linked()?g:reviewReady?registration(draft):channel?projectForm():destinationForm();
  return `<div class="prWizard${agent?' osWizard':''}"><aside><div class="prCap">${icon('horn')} Project setup</div>
    <ol aria-label="Application progress">${steps}</ol>
    <p>Only the project owner locks AXO. Holders join with your project token.</p>
   </aside>
   ${agent?`<div class="osGuide">${agent(step===2?'scribe':step===3?'rally':'dispatch',['lock.verify()','telegram.link()','access.rules()','raid.activate()'][step])}<h3>${['Your AXO <em>lock.</em>','Your Telegram <em>chat.</em>','Your holder <em>rules.</em>','Ready for <em>review.</em>'][step]}</h3>
    <p>${['Access runs until the lock expires. Check your Telegram setup before committing funds.','Only the selected group or channel receives your project’s raids.','Members must hold more than your threshold to post.','Check the destination, token and lock details before activating.'][step]}</p></div>`:''}
   <div class="box prStage">${panel}
    ${!needsLock&&signed()&&!reviewReady?`<div class="prBack">${button('pick-lock',lockProof?'Change AXO lock':'Return to AXO lock','','inline')}</div>`:''}
   </div></div>`;
 }
 function destinationForm(){
  const bot=botName();
  const links=bot?`<div class="row">${external('https://t.me/'+bot+'?startgroup&admin=manage_chat','Add to group','prBlue')}${external('https://t.me/'+bot+'?startchannel&admin=post_messages','Add to channel','prBlue')}</div>`:'';
  return `<form data-project-form="destination"><h3>Connect your community</h3>
   <p>Add <b>${bot?'@'+esc(bot):'the AXO bot'}</b> as an administrator. For channels, give it permission to post messages.</p>${links}
   ${label('Telegram group or channel',`<input name="chatId" maxlength="512" placeholder="@community, chat ID or t.me link" value="${esc(fields.chatId||'')}" autocomplete="off" spellcheck="false" required>`,'For private chats, copy a message link from Telegram and paste it here. Invite links won’t work.')}
   <p class="tiny">We check admin access without sending a message. Raids go only to this destination.</p>
   <div class="row">${submit('Check Telegram','tg')}${draft?button('resume','Back to review','','quiet'):''}</div></form>`;
 }
 function rules(v){
  return `<div class="prFields">
   ${label('Must hold more than',`<input name="threshold" inputmode="decimal" pattern="[0-9]+([.][0-9]{1,18})?" maxlength="98" placeholder="Token amount" value="${esc(v.threshold||'')}" required>`,'In your project’s tokens.')}
   ${label('Member cooldown (minutes)',`<input type="number" name="cooldownMinutes" inputmode="numeric" min="1" max="10080" step="1" value="${esc(v.cooldownMinutes??60)}" required>`,'Applies per wallet and Telegram account.')}
  </div>
  <div class="prTimes" role="group" aria-label="Member cooldown presets">${[[15,'15 min'],[60,'1 hour'],[360,'6 hours'],[1440,'1 day']].map(([n,t])=>`<button type="button" aria-pressed="${Number(v.cooldownMinutes??60)===n}" data-minutes="${n}">${t}</button>`).join('')}</div>
  <small class="prLimits">The channel allows up to 8 posts in 24 hours, at least 10 minutes apart. Duplicate links are blocked for 7 days.</small>`;
 }
 function projectForm(){
  const options=data.chains.filter(id=>Object.hasOwn(networks,id)).map(id=>`<option value="${id}" ${fields.chain===id?'selected':''}>${networks[id]}</option>`).join('');
  return `<form data-project-form="prepare"><div class="between"><span class="tag">${icon('check')} ${esc(channel.chatTitle)}</span>${button('change-chat','Change','','inline')}</div>
   <h3>Who can post a raid?</h3>
   <div class="prFields">
    ${label('Project name',`<input name="name" minlength="2" maxlength="48" placeholder="Your project" value="${esc(fields.name||'')}" required>`)}
    ${label('Token network',`<select name="chain" required><option value="">Select a network</option>${options}</select>`)}
   </div>
   ${label('Project token contract',`<input name="token" pattern="0x[a-fA-F0-9]{40}" maxlength="42" placeholder="0x…" value="${esc(fields.token||'')}" required spellcheck="false" autocomplete="off">`)}
   ${rules(fields)}
   <p class="tiny">Your project name, network, token and posting rules will be public.</p>
   <div class="row">${submit(lockProof?'Review project':'Verify project','check')}${draft?button('resume','Back to review','','quiet'):''}</div>
  </form>`;
 }
 function registration(d){
  const line=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return `<form data-project-form="register"><h3>Activate raids for ${esc(d.name)}</h3>
   <p>Check the destination and token. These are fixed once you activate this project.</p>
   <dl class="prReview">
    ${line('Telegram',`${esc(d.chatTitle)} <small>${esc(d.chatId)}</small>`)}
    ${line('Project token',`${esc(d.symbol)} · ${esc(networks[d.chain])}<code>${esc(d.token)}</code>`)}
    ${line('Holders',`More than ${number(d.threshold)} ${esc(d.symbol)}`)}
    ${line('Member cooldown',interval(d.cooldownMinutes??60))}
    ${line('GemPad lock',`#${esc(lockProof.lockId)} · ${number(lockProof.amount)} AXO<small>Unlocks ${date(lockProof.unlockAt)}</small>`)}
   </dl>
   <div class="row">${button('edit','Edit project','','small')}${button('pick-lock','Change lock','','small')}</div>
   <p class="tiny">Activation lists your project and its rules publicly. You decide when to share the invite.</p>
   ${submit('Activate AXO Raids','horn')}</form>`;
 }
 function manager(p){
  if(!p.managed||!signed())return '';
  const expired=p.lock?.unlockAt<=Date.now();
  return `<section class="prManage"><div class="between"><h3>Manage project</h3><span class="tag">${expired?'Expired':p.paused?'Paused':'Registered'}</span></div>
   <p>${icon('tg')} ${esc(p.chatTitle)} ${p.chatId?`<small>· ${esc(p.chatId)}</small>`:''}</p>
   ${p.lock?.lockId?`<p class="tiny">GemPad #${esc(p.lock.lockId)} · ${expired?'Expired':'Unlocks'} ${date(p.lock.unlockAt)}</p>`:''}
   ${expired?'':`<div class="row">${button('invite','Copy project link','arrow','small')}${online()&&linked()?button('pause',p.paused?'Resume raids':'Pause raids','','small'):''}</div>
   ${online()&&linked()?`<details class="prEdit"><summary>Edit holder threshold and cooldown</summary><form data-project-form="settings">${rules(p)}${submit('Save posting rules','check')}</form></details>`:''}`}
  </section>`;
 }
 function xPanel(p){
  if(!p||(!p.managed&&!p.publisher)||p.paused||p.lock?.unlockAt<=Date.now())return '';
  return `<section class="prStudio"><h3>${icon('x')} ${p.managed?'Publishing on X':'Write for '+esc(p.name)}</h3>
   <p>${p.managed?'Connect the project’s X account and set a higher holder threshold. Review each post and image before publishing.':'Hold more than '+number(p.publisher?.threshold)+' '+esc(p.symbol)+' to submit a draft for @'+esc(p.publisher?.username)+'. The manager reviews it before publishing.'}</p>
   <div class="row">${button('studio',p.managed?(p.publisher?'Manage @'+esc(p.publisher.username):'Connect X account'):'Open X Studio','x','small')}</div></section>`;
 }
 function posts(list=[]){
  const entries=list.slice(0,6).map(item=>{
   const url=postURL(item.link);
   if(!url)return '';
   return `<div class="prPost">${icon('x')}<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc('@'+url.split('/')[3])} ↗</a><small>${date(item.at)} · ${item.status==='posted'?'Sent':'Check chat'}</small></div>`;
  }).join('');
  return entries?' <div class="prRecent"><h3>Recent discussions</h3>'+entries+'</div>':'';
 }
 function community(p){
  if(!p)return note('Choose a project','Select the community you want to share a post with.');
  if(p.managed&&p.lock?.unlockAt<=Date.now())return connection()||note('Lock expired','Extended the same GemPad lock? Check it again to keep your project link. Register again only if you’re using a different lock.',button('renew','Recheck extended lock','clock','primary')+button('setup','Register again','plus'));
  if(p.paused)return p.managed&&!linked()?connection():note('Raids paused','An admin has paused posts to this community.',button('refresh','Check again','clock'));
  const gate=connection();
  if(gate)return gate;
  const check=button('check','Check eligibility','check','primary');
  if(sent==='posted')return note('Posted to Telegram','The AXO bot shared the link in '+esc(access.chatTitle)+'. Members can decide whether to join the discussion.',button('again','Back to project','','small'));
  if(sent==='unconfirmed')return note('Delivery unconfirmed','Check the Telegram chat before posting again. We won’t resend the link automatically.',button('again','Review activity','','small'));
  if(!access)return note('Can you post here?','Check your chat membership, token balance and the project’s AXO lock. This check sends no message.',check);
  if(!access.member)return note('Join the community first','Ask a project admin for an invite. Join the Telegram chat with your linked account, then check again.',check);
  if(!access.locked)return note('AXO lock inactive','The project admin needs to restore the community’s AXO lock. Check again once it’s active.',check);
  if(!access.eligible)return note('Balance below the requirement','Your wallet holds '+number(access.balance)+' '+esc(p.symbol)+'. You need more than '+number(access.threshold??p.threshold)+' '+esc(p.symbol)+'.',check);
  if(access.nextPostAt>Date.now())return note('Next raid available '+date(access.nextPostAt),'You meet the holder requirement. The member or channel cooldown is still active.',check);
  const title=esc(access.chatTitle);
  const status=`<div class="between"><span class="tag">${icon('check')} Eligible</span><small>${number(access.balance)} ${esc(p.symbol)}</small></div>`;
  if(review)return `<div class="prPrompt">${status}<h3>Post to ${title}?</h3>
   <p>Check that the post is public. Confirm to send one discussion link to this Telegram chat.</p>
   <a class="prURL" href="${esc(review)}" target="_blank" rel="noopener noreferrer">${esc(review)} ${icon('arrow')}</a>
   <div class="row">${button('post','Post to Telegram','tg','primary')}${button('cancel','Edit link','','quiet')}</div></div>`;
  return `<form data-project-form="review">${status}<h3>Share an X post</h3><p class="prDestination">${icon('tg')} <span>To <b>${title}</b></span></p>
   ${label('Public X post link','<input type="url" name="link" maxlength="400" placeholder="https://x.com/…/status/…" autocomplete="off" spellcheck="false" autocapitalize="off" required>','On X, open a public post and choose Share → Copy link. Paste it here to review before sending.')}
   ${submit('Review post','arrow')}</form>`;
 }
 function holderGuide(){
  return `<div class="prHolderGuide">
   <span aria-hidden="true">${icon('x')}${icon('arrow')}${icon('tg')}</span>
   <div><b>Share a public X post in your project’s Telegram chat.</b>
    <small>Eligible holders confirm each link. The bot never likes, replies or reposts on X.</small></div>
  </div>`;
 }
 function shareSteps(p){
  if(!online()||!p||p.paused||p.managed&&p.lock?.unlockAt<=Date.now())return '';
  const ready=access?.eligible&&access.member&&access.locked&&!(access.nextPostAt>Date.now());
  const step=!signed()?0:!linked()?1:ready?3:2;
  const items=['Wallet','Telegram','Eligibility','Share'].map((name,i)=>{
   const done=i<step||sent==='posted';
   return `<li${done?' class="prDone"':i===step?' aria-current="step"':''}><span>${done?icon('check'):i+1}</span>${name}</li>`;
  }).join('');
  return `<ol class="prShareSteps" aria-label="Steps to share a post">${items}</ol>`;
 }
 function directory(){
  const p=project(),projects=data.projects;
  if(!projects.length){
   const open=online();
   const title=open?'No projects listed yet':'Project raids are offline';
   const detail=open?'Ask your project admin to activate Raids and share the invite link. You can join with your project tokens.':'The directory and Telegram sharing are unavailable. Wait to lock AXO until setup is online.';
   const setup=button('setup',open?'Set up my project':'Preview setup','plus',open?'primary':'small');
   const refresh=button('refresh',open?'Refresh projects':'Check again','clock',open?'small':'primary');
   const panel=`<section class="box prEmpty">${agent?'':ghost('rally')}${holderGuide()}
    <h3>${title}</h3><p>${detail}</p>
    ${open?`<p class="tiny">One admin locks ${number(data.lock?.amount||'5000000')} AXO for the whole community.</p>`:''}
    <div class="row">${open?setup+refresh:refresh+setup}</div>
    ${agent?'<button type="button" class="inline prSample" data-guide>See a sample raid '+icon('arrow')+'</button>':''}</section>`;
   return agent?`<div class="prWelcome">${agent('dispatch','projects.list()')}${panel}</div>`:panel;
  }
  const entries=projects.map(row=>`<option value="${esc(row.id)}" ${row.id===selected?'selected':''}>${esc(row.name)} · ${esc(row.symbol)} · ${esc(networks[row.chain]||row.chain)}${row.managed?' · Admin':''}${row.paused?' · Paused':''}</option>`).join('');
  return `${agent?'<div class="prHeading">'+ghost('dispatch')+holderGuide()+'</div>':holderGuide()}<div class="prGrid"><section class="box prProject" aria-label="Project rules">
   <div class="prSelect">${label('Choose a project',`<select name="community">${p?'':'<option value="">Select a project</option>'}${entries}</select>`)}${button('refresh','Refresh','clock','small')}</div>
   ${selected&&!p?'<p class="amber">That project isn’t currently listed. Check your invite or choose another community.</p>':''}
   ${p?`<div class="prMetrics">${tile('Token on '+esc(networks[p.chain]||p.chain),esc(p.symbol))}${tile('Hold more than',number(access?.threshold??p.threshold))}</div>
   <p class="tiny">${icon('clock')} One post per member every ${interval(access?.cooldownMinutes??p.cooldownMinutes??60)} · Up to 8 per chat in 24 hours</p>
   <details class="prContract"><summary>Token contract <small>${esc(short(p.token))}</small></summary><code>${esc(p.token)}</code></details>${manager(p)}`:''}</section>
   <section class="box prComposer" aria-label="Share to Telegram">${shareSteps(p)}${community(p)}${xPanel(p)}${posts(access?.posts||p?.posts)}</section></div>`;
 }
 function paint(){
  if(stopped())return;
  app().innerHTML=data?`<div class="prHeader">
   <div class="row"><h2>${signup?'Set up AXO Raids':'Project raids'}</h2>
   ${signup?button('browse','View projects','','inline'):data.projects.length?button('setup','Set up project','plus','small'):''}</div>${account()}</div>
   ${message?'<p class="hint">'+esc(message)+'</p>':''}${signup?onboarding():directory()}`:
   busy?'<p class="muted">Checking project access…</p>':note('Couldn’t load projects','Check your connection and try the project directory again.',button('refresh','Retry projects','clock','primary'));
  if(busy)for(const el of app().querySelectorAll('button,input,select'))el.disabled=true;
 }
 function error(text){
  alert().textContent=text;
  if(alert().getBoundingClientRect().bottom>innerHeight-115)alert().scrollIntoView({block:'nearest'});
 }
 async function request(route='',payload){
  const before=rev;
  if(payload&&!signed())throw Error('Your wallet changed. Verify the same address to continue.');
  const result=await fetch('/api/raids/projects'+route,{method:payload?'POST':'GET',cache:'no-store',
   signal:AbortSignal.any([lifetime.signal,AbortSignal.timeout(35000)]),
   ...(payload?{headers:{'x-axo-request':'1','content-type':'application/json'},body:JSON.stringify({...payload,owner:connected})}:{})});
  const response=await result.json();
  if(before!==rev||stopped())throw new DOMException('Session changed','AbortError');
  if(!result.ok)throw Object.assign(Error(response.error||'Try again later.'),{status:result.status,delivery:response.delivery});
  return response;
 }
 async function load(){
  const snapshot=await request();
  if(!Array.isArray(snapshot?.projects))throw Error('Project directory unavailable.');
  data=snapshot;
  if(!signed()){
   data.projects=data.projects.filter(p=>!p.managed);
  }
  draft=signed()?data.draft:null;
  if(!selected&&data.projects.length)selected=data.projects.find(p=>p.managed)?.id||data.projects[0].id;
 }
 async function perform(action,form,id){
  const p=project();
  switch(action){
   case 'sign':
    if(typeof axoHolderSignIn!=='function')throw Error('Open the Streams dashboard to verify your wallet.');
    await axoHolderSignIn();
    if(id!==rev)return;
    connected=wallet();reset();await load();break;
   case 'link':{
    const response=await request('/link',{});
    if(!/^https:\/\/t\.me\/[A-Za-z0-9_]{4,32}\?start=pr_[\w-]{24}$/.test(response.url))throw Error('Invalid bot link. Please try again.');
    link=response.url;break;
   }
   case 'verify':
    await request('/verify',{code:form.code});link='';await load();break;
   case 'logout':
    await request('/logout',{});reset();await load();break;
   case 'setup':if(!signup){select('new');editing=false;}else return false;break;
   case 'browse':if(signup)select(selected);else return false;break;
   case 'choose':select(form.id);break;
   case 'edit':editing=true;fields={...draft};channel=draft.chatId?draft:null;break;
   case 'destination':{
    const result=await request('/destination',{chatId:destinationId(form.chatId)});
    if(!result.chatId||!result.chatTitle)throw Error('Could not confirm your Telegram channel.');
    channel=result;fields.chatId=result.chatId;break;
   }
   case 'change-chat':
    fields={...fields,...form};
    channel=null;break;
   case 'settings':
    await request('/settings',{id:p.id,threshold:form.threshold,cooldownMinutes:form.cooldownMinutes});
    reset();await load();message='Posting rules updated for '+p.name+'.';break;
   case 'resume':editing=false;break;
   case 'prepare':{
    const result=await request('/prepare',{...form,chatId:channel.chatId});
    if(!result?.draft?.id)throw Error('No verified draft received. Try again.');
    draft=result.draft;channel=null;fields={};editing=false;locks=null;message='';break;
   }
   case 'find-locks':{
    const matches=await request('/locks',{});
    locks=matches.locks||[];break;
   }
   case 'verify-lock':{
    const lockId=form.lockId.trim();
    const result=await request('/verify-lock',{lockId});
    if(result.lock?.lockId!==lockId||!(result.lock.unlockAt>Date.now()))throw Error('Check the selected lock and try again.');
    lockProof=result.lock;preflight=false;locks=null;break;
   }
   case 'preflight':preflight=true;break;
   case 'pick-lock':lockProof=null;preflight=false;locks=null;break;
   case 'copy-token':
   case 'invite':{
    const token=action==='copy-token',b=find('[data-project-action="'+action+'"]');
    await navigator.clipboard.writeText(token?data.lock.token:roomURL(p.id));
    if(rev===id)b.innerHTML=icon('check')+(token?'Contract copied':'Link copied');
    return false;
   }
   case 'register':{
    if(!draft||!activeLock(draft.lock)||!linked())throw Error('Refresh the project before registering.');
    if(!lockProof||lockProof.unlockAt<=Date.now()){
     lockProof=null;preflight=false;paint();throw Error('Verify an active GemPad lock before continuing.');
    }
    const {project:registered}=await request('/register',{id:draft.id,lockId:lockProof.lockId});
    select(registered.id);
    draft=null;paint();
    message=registered.name+' is active. Copy your project link to invite holders.';
    await load();break;
   }
   case 'renew':
    await request('/renew',{id:p.id});reset();await load();break;
   case 'pause':
    await request('/pause',{id:p.id,paused:!p.paused});reset();await load();break;
   case 'again':
   case 'check':{
    reset();
    access=await request('/eligibility',{id:p.id});
    break;
   }
   case 'review':
    if(!access?.eligible||!postURL(form.link))throw Error('Use a public X post link with its numeric post ID.');
    review=postURL(form.link);break;
   case 'cancel':{
    const prior=review;review='';paint();
    const field=find('input[name=link]');if(field)field.value=prior;
    return false;
   }
   case 'post':
    if(!review||!access?.eligible||!linked())throw Error('Refresh eligibility and review the link first.');
    try{
     const result=await request('/post',{id:p.id,link:review});
     sent=result.status==='posted'?'posted':'unconfirmed';
    }catch(e){
     if(id!==rev)return;
     if((e.status&&e.status<500)||e.delivery==='not_sent'){
      reset();paint();throw e;
     }
     sent='unconfirmed';
    }
    review='';break;
   case 'refresh':reset();await load();break;
  }
 }
 async function dispatch(action,values){
  if(stopped()||busy)return;
  const id=++rev;
  busy=true;
  const pending=find('.prStatus');
  alert().textContent='';
  pending.textContent=({'verify-lock':'Verifying your GemPad lock…','find-locks':'Looking up your AXO locks…',post:'Sending to Telegram…',destination:'Verifying Telegram permissions…',settings:'Updating posting rules…',prepare:'Checking the bot and token…',register:'Verifying GemPad lock…',check:'Checking membership and holdings…'})[action]||'';
  app().setAttribute('aria-busy','true');
  if(!data)paint();
  for(const el of app().querySelectorAll('button,input,select'))el.disabled=true;
  try{
   const redraw=await perform(action,values,id);
   if(!stopped()&&id===rev&&redraw!==false){
    paint();
    const step=!signup&&['sign','link','verify','check','again','review','post'].includes(action)&&find('.prComposer > :is(form,.prPrompt)');
    if(step){
     // The previous control was replaced. Keep keyboard users and narrow screens at the new step.
     const heading=step.querySelector('h3');
     if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
     step.scrollIntoView({block:'nearest'});
    }else if(['register','prepare','verify','verify-lock','preflight','pick-lock','setup','post','link','destination','edit','change-chat','resume','settings'].includes(action)&&host.getBoundingClientRect().top<-48)host.scrollIntoView({block:'start'});
   }
  }catch(e){
   if(stopped()||id!==rev)return;
   if(e.status===401&&action!=='verify'){reset();data=null;draft=null;}
   if(!data){busy=false;paint();}
   error(e.message||'Something went wrong. Please try again.');
  }finally{
   if(!stopped()&&id===rev){
    busy=false;pending.textContent='';app().removeAttribute('aria-busy');
    for(const el of app().querySelectorAll('button,input,select'))el.disabled=false;
   }
  }
 }
 listen(host,'click',e=>{
  const action=e.target.closest('button[data-project-action]')?.dataset.projectAction;
  if(busy)return;
  if(action==='studio'&&project())return studio(project().id);
  const lockPick=e.target.closest('button[data-lock]');
  if(lockPick)return void dispatch('verify-lock',{lockId:lockPick.dataset.lock});
  const preset=e.target.closest('button[data-minutes]');
  if(preset){
   const input=preset.form.elements.cooldownMinutes;
   input.value=preset.dataset.minutes;input.dispatchEvent(new Event('input',{bubbles:true}));
   return;
  }
  if(action)void dispatch(action,action==='change-chat'?Object.fromEntries(new FormData(find('form[data-project-form=prepare]'))):undefined);
 });
 listen(host,'submit',e=>{
  const action=e.target.dataset.projectForm;if(!action)return;
  e.preventDefault();void dispatch(action,Object.fromEntries(new FormData(e.target)));
 });
 listen(host,'change',e=>{
  if(e.target.name==='community')void dispatch('choose',{id:e.target.value});
 });
 listen(host,'input',e=>{
  if(e.target.name==='cooldownMinutes')for(const el of e.target.form.querySelectorAll('[data-minutes]'))el.setAttribute('aria-pressed',String(el.dataset.minutes===e.target.value));
 });
 function changed(){
  const next=wallet();if(next===connected)return;
  connected=next;data=null;draft=null;editing=false;reset();++rev;busy=false;
  void dispatch('refresh');
 }
 listen(window,'axo:wallet-state',changed);listen(window,'axo:holder-access',changed);
 void dispatch('refresh');
 return ()=>{++rev;lifetime.abort();};
}
