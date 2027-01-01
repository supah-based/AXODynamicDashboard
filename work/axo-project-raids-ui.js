import {raidHub,roomPhoto} from '/raid-hub.js';
import {raidTerms as activeLock,gemPadFlow} from '/raid-gempad.js';
// The wallet signs the fixed GemPad calls. The server verifies the resulting deposit.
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
 let connected=wallet(),locks=null,channel=null,fields={},lockProof=null,checkedToken=null,lockOpen=false,verifiedDraft='';
 const signed=()=>data?.signed&&Boolean(connected)&&data.owner===connected&&connected===wallet();
 const linked=()=>signed()&&data.linked;
 const project=()=>data?.projects.find(p=>p.id===selected);
 const botName=()=>/^[A-Za-z0-9_]{4,32}$/.test(data?.username)?data.username:'';
 const app=()=>find('.prBody');
 const alert=()=>find('.prAlert');
 const stopped=()=>lifetime.signal.aborted;
 const hub=raidHub({button,esc,icon,date,number,networks});
 const gem=gemPadFlow({button,esc,short,request,
  provider:()=>typeof axoWallet!=='undefined'?axoWallet?.provider:null,
  notify:text=>{if(!stopped())(find('.gemProgress')||find('.prStatus')).textContent=text;}
 });
 let pilotData,diagnostics,trial;
 function readPilot(){
  if(signup||project()||selected==='pilot'||stopped())return;
  fetch('/api/raids/pilot',{cache:'no-store',signal:AbortSignal.any([lifetime.signal,AbortSignal.timeout(15000)])})
   .then(r=>r.ok?r.json():{enabled:true,ready:false}).catch(()=>({enabled:true,ready:false})).then(v=>{
    if(stopped())return;
    pilotData=v;
    const slot=find('.rhPilot');
    if(slot){
     const expanded=slot.querySelector('details').open;
     slot.outerHTML=hub.pilot(v);
     if(expanded)find('.rhPilot details').open=true;
    }
   });
 }
 const online=()=>data?.enabled===true;
 host.className='pr';
 host.innerHTML='<link rel="stylesheet" href="/project-raids.css"><link rel="stylesheet" href="/raid-hub.css"><div class="prBody"></div><div class="prAlert" role="alert"></div><div class="prStatus" role="status"></div>';
 host.insertAdjacentHTML('afterbegin','<link rel="stylesheet" href="/raid-onboard.css">');
 function reset(){
  gem.forget();
  diagnostics=trial=null;
  channel=null;fields={};editing=false;lockProof=null;checkedToken=null;lockOpen=false;verifiedDraft='';
  access=null;review='';sent='';link='';message='';locks=null;
 }
 function select(id){
  reset();signup=id==='new';if(!signup)selected=id;
  choose(signup?'new':selected);
  if(!selected&&!signup)readPilot();
 }
 function connection(){
  if(!signup&&!online())return note('Sharing is offline','Check back when the Telegram bot is available. You don’t need to lock AXO to join as a holder.',button('refresh','Check again','clock','primary'));
  if(!online())return note('Telegram setup pending','Project raids are offline. Wait to lock AXO. You’ll need Telegram admin access, your project token address and a minimum balance for members.',button('refresh','Check again','clock'));
  if(!signed())return note('Verify your wallet',signup?'Use the wallet that will own the '+number(data.lock?.amount||'5000000')+' AXO lock. We’ll check your project and Telegram first. Signing in won’t move tokens.':'Sign in with the wallet holding your '+esc(project()?.symbol||'project tokens')+'. Holders don’t need to lock AXO or approve spending.',button('sign','Connect & verify','check','primary'));
  if(!linked()){
   if(!link)return note('Link your Telegram','Get a private code from '+(botName()?'@'+esc(botName()):'the AXO bot')+'. '+(signup||selected==='pilot'?'Use the account that manages your group or channel.':'Use the account you joined this project’s Telegram chat with. Need an invite? Ask a project admin.'),button('link','Get a Telegram code','tg','primary'));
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
 // A saved draft can resume after a browser switch. Re-run the checks for
 // this Telegram session before showing the wallet transaction controls.
 const hasDraft=()=>Boolean(signed()&&draft?.id&&!editing&&draft.until>Date.now());
 const currentDraft=()=>hasDraft()&&linked()&&verifiedDraft===draft.id&&
   Number.isSafeInteger(draft.checkedAt)&&Math.abs(Date.now()-draft.checkedAt)<600000;
 const changeToken=()=>button('edit-token','Change project','','inline');
 function tokenForm(){
  const options=data.chains.filter(id=>Object.hasOwn(networks,id)).map(id=>`<option value="${id}" ${fields.chain===id?'selected':''}>${networks[id]}</option>`).join('');
  return `<form data-project-form="check-token">
   <h3>Which project is yours?</h3>
   <p>Choose the token your members hold. We’ll check its contract on the network you select.</p>
   <div class="prFields">
    ${label('Project name',`<input name="name" minlength="2" maxlength="48" placeholder="Your project" value="${esc(fields.name||'')}" required>`)}
    ${label('Token network',`<select name="chain" required><option value="">Select…</option>${options}</select>`)}
   </div>
   ${label('Project token contract',`<input name="token" pattern="0x[a-fA-F0-9]{40}" maxlength="42" placeholder="0x…" value="${esc(fields.token||'')}" required autocapitalize="none" spellcheck="false" autocomplete="off">`)}
   <div class="row">${submit('Check token','check')}${draft?button('resume','Back to draft','','quiet'):''}</div>
   <p class="tiny">Read only. No AXO lock needed yet.</p>
  </form>`;
 }
 function checks(d){
  const fresh=currentDraft(),hold=data.setupOnly&&fresh;
  const badge=label=>`<dt>${fresh?icon('check'):''}${label}</dt>`;
  return `<section class="prPreflight">
   <h3>${hold?'Setup verified':fresh?'Ready for the AXO lock':'Resume your project'}</h3>
   <p>${hold?'AXO is testing registration. Your draft is saved. Wait to lock tokens until activation opens.':fresh?'All checks passed. Confirm these details before you lock any AXO.':'Your saved settings are below. Recheck access to continue.'}</p>
   <dl class="prReview">
    <div>${badge('Token')}<dd>${esc(d.name)} · ${esc(d.symbol)}<small>${esc(networks[d.chain])}</small><code>${esc(d.token)}</code></dd></div>
    <div>${badge('Telegram')}<dd>${esc(d.chatTitle)}<small>${esc(d.chatId)}${fresh?' · Admin and bot verified':''}</small></dd></div>
    <div>${badge('Holders')}<dd>More than ${number(d.threshold)} ${esc(d.symbol)}<small>One post every ${interval(d.cooldownMinutes)}</small></dd></div>
    <div>${badge('GemPad')}<dd>${number(data.lock.amount)} AXO · 30 days · Robinhood<small>${fresh?'Lock reader online':'Recheck required'}</small></dd></div>
   </dl>
   <small>${fresh?'Checked '+date(d.checkedAt):'Draft saved until '+date(d.until)}</small>
   <div class="row">${hold?button('refresh','Refresh status','clock','small'):button('show-lock',fresh?'Continue to lock':'Recheck setup',fresh?'lock':'check','primary')}${button('edit','Edit setup','','small')}</div>
  </section>`;
 }
 function lockStep(cfg){
  const found=locks?.map(l=>`<button type="button" class="prLockPick" data-lock="${esc(l.lockId)}"><span>${number(l.amount)} AXO<small>#${esc(l.lockId)} · Until ${date(l.unlockAt)}</small></span>${icon('arrow')}</button>`).join('');
  return `<div class="prLockStart">
    <h3>Lock AXO with GemPad</h3>
    ${gem.panel(connected)}
    <div class="gemProgress prStatus" role="status"></div>
    <div class="gemExisting">Already locked your AXO?</div>
    ${found?`<div class="prLockList"><b>Select a lock to verify</b>${found}</div>`:''}
    ${locks&&!found?'<p class="tiny">No match in the latest 12 locks. Enter an older lock ID below or create a new lock.</p>':''}
    <div class="row">${button('find-locks',locks?'Check again':'Find my locks','lock','small')}</div>
    <details class="prManual"><summary>I have a lock ID</summary><form data-project-form="verify-lock">
     ${label('GemPad lock ID','<input name="lockId" inputmode="numeric" pattern="0|[1-9][0-9]{0,77}" maxlength="78" placeholder="Numeric lock ID" autocomplete="off" required>')}
     ${submit('Verify lock','check')}</form></details>
    <div class="prBack">${button('resume','Review checks','','inline')}</div>
   </div>`;
 }
 function onboarding(){
  const cfg=data.lock,ready=online()&&activeLock(cfg),g=connection();
  const saved=hasDraft(),token=saved?draft:checkedToken,dest=linked()&&(saved?draft:channel);
  const reviewReady=linked()&&saved;
  const step=!ready||!token?0:!dest?1:!reviewReady?2:lockProof?4:3;
  const rows=[
   ['Project',token?`${esc(token.symbol)} · ${esc(networks[token.chain])}`:'Connect wallet and check token'],
   ['Telegram',esc(dest?.chatTitle||(linked()?'Choose a channel':'Verify admin permissions'))],
   ['Rules',reviewReady?`Over ${number(draft.threshold)} ${esc(draft.symbol)} · ${interval(draft.cooldownMinutes)}`:'Set the threshold and cooldown'],
   ['AXO lock',lockProof?`${number(lockProof.amount)} AXO · #${esc(lockProof.lockId)}`:`${number(cfg?.amount||'5000000')} AXO · 30 days`],
   ['Activate','Review and share your link']
  ];
  const steps=rows.map(([title,detail],i)=>`<li ${i===step?'aria-current="step"':''} class="${i<step?'complete':''}"><span>${i<step?icon('check'):i+1}</span><div><b>${title}</b><small>${detail}</small></div></li>`).join('');
  const pending=note('GemPad verification offline','Wait for lock verification to come back online before creating a new lock.',button('refresh','Check again','clock'));
  const panel=!online()||!signed()?g:!ready?pending:!token?tokenForm():
   !linked()?g:reviewReady?data.setupOnly?checks(draft):lockProof?registration(draft):lockOpen&&currentDraft()?lockStep(cfg):checks(draft):
   channel?projectForm():destinationForm();
  return `<div class="prWizard prSetup${agent?' osWizard':''}"><aside><div class="prCap">${icon('horn')} Project setup</div>
    <ol aria-label="Application progress">${steps}</ol>
    <p>Only the project owner locks AXO. Holders join with your project token.</p>
   </aside>
   ${agent?`<div class="osGuide">${agent(step===2?'scribe':step===4?'rally':'dispatch',['project.token()','telegram.link()','access.rules()','lock.verify()','raid.activate()'][step])}<h3>${['Your project <em>token.</em>','Your Telegram <em>chat.</em>','Your holder <em>rules.</em>','Your AXO <em>lock.</em>','Ready for <em>review.</em>'][step]}</h3>
    <p>${['Connect your wallet and check the contract your members hold.','Only the selected group or channel receives your project’s raids.','Members must hold more than your threshold to post.','Lock 5,000,000 AXO for 30 days on Robinhood. Access ends when your lock expires.','Check the destination, token and lock details before activating.'][step]}</p></div>`:''}
   <div class="box prStage">
    <div class="prStepTitle"><span>Step ${step+1} / 5</span>${rows[step][0]}</div>
    ${step===1?`<div class="prToken"><span>${icon('check')} ${esc(token.symbol)} · ${esc(networks[token.chain])}</span>${changeToken()}</div>`:''}
    ${panel}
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
  return `<form data-project-form="prepare">
   <h3>Who can post a raid?</h3>
   <div class="prToken"><span>${icon('check')} ${esc(checkedToken.symbol)} · ${esc(networks[checkedToken.chain])}</span>${changeToken()}</div>
   <div class="prToken"><span>${icon('tg')} ${esc(channel.chatTitle)}</span>${button('change-chat','Change chat','','inline')}</div>
   ${rules(fields)}
   <p class="tiny">Your project name, network, token and posting rules will be public after activation.</p>
   <div class="row">${submit('Check setup','check')}${draft?button('resume','Back to draft','','quiet'):''}</div>
  </form>`;
 }
 function registration(d){
  const line=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return `<form data-project-form="register"><h3>Activate raids for ${esc(d.name)}</h3>
   <p>Activation assigns this lock ID to one project. Its token and Telegram destination are permanent.</p>
   <dl class="prReview">
    ${line('Telegram',`${esc(d.chatTitle)} <small>${esc(d.chatId)}</small>`)}
    ${line('Project token',`${esc(d.symbol)} · ${esc(networks[d.chain])}<code>${esc(d.token)}</code>`)}
    ${line('Holders',`More than ${number(d.threshold)} ${esc(d.symbol)}`)}
    ${line('Member cooldown',interval(d.cooldownMinutes??60))}
    ${line('GemPad lock',`#${esc(lockProof.lockId)} · ${number(lockProof.amount)} AXO<small>Unlocks ${date(lockProof.unlockAt)}</small>`)}
   </dl>
   <div class="row">${button('edit','Edit setup','','small')}${button('pick-lock','Change lock','','small')}</div>
   <p class="tiny">Activation lists your project and its rules publicly. You decide when to share the invite.</p>
   ${submit('Activate AXO Raids','horn')}</form>`;
 }
 function manager(p){
  if(!p.managed||!signed())return '';
  const expired=p.lock?.unlockAt<=Date.now();
  return `<section class="prManage"><div class="between"><h3>Manage project</h3><span class="tag">${expired?'Expired':p.paused?'Paused':'Registered'}</span></div>
   <p>${icon('tg')} ${esc(p.chatTitle)} ${p.chatId?`<small>· ${esc(p.chatId)}</small>`:''}</p>
   ${p.lock?.lockId?`<p class="tiny">GemPad #${esc(p.lock.lockId)} · ${expired?'Expired':'Unlocks'} ${date(p.lock.unlockAt)}</p>`:''}
   ${hub.management(p,diagnostics,online()&&linked())}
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
 function campaignButton(url,pin){
  const p=project();
  if(!p.managed||!linked()||!online()||p.paused||p.lock?.unlockAt<=Date.now())return '';
  return `<button type="button" class="inline tiny" data-feature="${esc(url)}" data-pin="${pin}">${pin?'Feature for up to 24h':'End campaign'}</button>`;
 }
 function campaigns(p){
  const stats=p.managed?p.stats:access?.stats;
  const items=(stats?.campaigns||[]).filter(r=>r.until>Date.now()&&postURL(r.link));
  if(!items.length)return '';
  return `<section class="prRecent"><h3>Active campaigns</h3>${items.map(r=>`<div class="rhFeature">
   ${external(postURL(r.link),'Read @'+esc(r.link.split('/')[3])+' on X','small')}
   <small>Until ${date(r.until)}</small>${campaignButton(r.link,false)}</div>`).join('')}</section>`;
 }
 function posts(list=[]){
  const entries=list.slice(0,6).map(item=>{
   const url=postURL(item.link);
   if(!url)return '';
   const feature=item.status==='posted'&&!project()?.stats?.campaigns?.some(r=>r.link===url&&r.until>Date.now())?campaignButton(url,true):'';
   return `<div class="prPost">${icon('x')}<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc('@'+url.split('/')[3])} ↗</a><small>${date(item.at)} · ${item.status==='posted'?'Sent':'Check chat'}</small>${feature}</div>`;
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
 function rehearsal(){
  const v=trial;
  const entry=!data.pilotEnabled||!online()?note('Pilot check unavailable','The AXO room and the project bot must both be online.',button('refresh','Check again','clock')):
   !signed()?note('Verify your wallet','Connect the wallet you want to test against your example holder threshold. No tokens will move.',button('sign','Connect & verify','check','primary')):
   !linked()?connection():`<form data-project-form="pilot-check">
    <h3>Try holder rules</h3>
    <p>Use your AXO Telegram admin account. The test checks the bot, your permissions, AXO on Robinhood and the GemPad reader.</p>
    ${rules(v||{})}
    ${submit('Run read-only test','check')}</form>`;
  return `<div class="prGrid"><section class="box prProject">
   <h3>AXO admin rehearsal</h3><p>Only the configured AXO chat can be tested here. These settings are temporary. No lock, registration, channel post or settings change.</p>
   ${v?`<dl class="prReview">
     <div><dt>Telegram</dt><dd>${esc(v.chatTitle)}<small>Admin and bot permissions verified</small></dd></div>
     <div><dt>Wallet balance</dt><dd>${number(v.balance)} AXO<small>${v.eligible?'Above':'At or below'} your example threshold</small></dd></div>
     <div><dt>Cooldown</dt><dd>${interval(v.cooldownMinutes)}</dd></div>
     <div><dt>GemPad reader</dt><dd>Available<small>${number(v.lockAmount)} AXO · 30 days for new projects</small></dd></div>
    </dl><p>Checked ${date(v.checkedAt)}. This test does not verify a paid lock or delivery.</p>`:
    `<p>${icon('lock')} AXO · Robinhood</p><code>${esc(data.lock.token)}</code>`}
   </section><section class="box prComposer">${entry}</section></div>`;
 }
 function directory(){
  if(selected==='pilot')return rehearsal();
  const p=project(),projects=data.projects;
  if(!p)return hub.directory(data,pilotData,draft,!!selected);
  const entries=projects.map(row=>`<option value="${esc(row.id)}" ${row.id===selected?'selected':''}>${esc(row.name)} · ${esc(row.symbol)} · ${esc(networks[row.chain]||row.chain)}${row.managed?' · Admin':''}${row.paused?' · Paused':''}</option>`).join('');
  return `${hub.banner(p)}<div class="prGrid"><section class="box prProject" aria-label="Project rules">
   <div class="prSelect">${label('Choose a project',`<select name="community">${p?'':'<option value="">Select a project</option>'}${entries}</select>`)}${button('refresh','Refresh','clock','small')}</div>
   ${selected&&!p?'<p class="amber">That project isn’t currently listed. Check your invite or choose another community.</p>':''}
   ${p?`<div class="prMetrics">${tile('Token on '+esc(networks[p.chain]||p.chain),esc(p.symbol))}${tile('Hold more than',number(access?.threshold??p.threshold))}</div>
   <p class="tiny">${icon('clock')} One post per member every ${interval(access?.cooldownMinutes??p.cooldownMinutes??60)} · Up to 8 per chat in 24 hours</p>
   <details class="prContract"><summary>Token contract <small>${esc(short(p.token))}</small></summary><code>${esc(p.token)}</code></details>${manager(p)}`:''}</section>
   <section class="box prComposer" aria-label="Share to Telegram">${shareSteps(p)}${community(p)}${campaigns(p)}${xPanel(p)}${posts(access?.posts||p?.posts)}</section></div>${hub.board(p,access?.stats||p.stats)}`;
 }
 function paint(){
  if(stopped())return;
  app().innerHTML=data?`<div class="prHeader">
   <div class="row"><h2>${signup?'Set up AXO Raids':selected==='pilot'?'AXO pilot':project()?'Project raids':'Community directory'}</h2>
   ${signup||project()||selected==='pilot'?button('browse','View projects','','inline'):button('setup',draft?'Resume setup':online()?'Set up my project':'Preview setup','plus','primary')}</div>${account()}</div>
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
  readPilot();
 }
 async function perform(action,form,id){
  const p=project();
  if(action.startsWith('gem-')){
   const owner=connected,projectId=draft?.id;
   const active=()=>id===rev&&!stopped()&&signup&&online()&&lockOpen&&!lockProof&&!data.setupOnly&&
    owner===connected&&currentDraft()&&draft.id===projectId&&activeLock(draft.lock);
   if(!active()){
    gem.forget();verifiedDraft='';lockOpen=false;
    throw Error('Please recheck your setup before locking AXO.');
   }
   const proof=await gem.run(action.slice(4),{owner,id:projectId,active});
   if(proof&&active()){lockProof=proof;locks=null;}
   return;
  }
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
   case 'browse':select('');break;
   case 'choose':select(form.id);break;
   case 'check-token':{
    const name=form.name.trim(),token=form.token.toLowerCase(),chain=form.chain;
    if(name.length<2||!/^[\p{L}\d $&/_()'+-]+$/u.test(name))throw Error('Use a project name without links, tags or emoji.');
    const result=await request('/check-token',{chain,token:form.token});
    if(result?.chain!==chain||result.token?.toLowerCase()!==token||!result.symbol||!Number.isInteger(result.decimals))
     throw Error('Could not confirm the project token. Check its network and contract.');
    if(fields.chain!==chain||fields.token!==token)delete fields.threshold;
    checkedToken={chain,token,symbol:result.symbol,decimals:result.decimals};
    fields={...fields,chain,token,name};
    channel=lockProof=locks=null;verifiedDraft='';editing=true;lockOpen=false;
    break;
   }
   case 'edit':
   case 'edit-token':{
    if(hasDraft()){
     fields={...draft};checkedToken=draft;channel=draft;
    }else if(form)fields={...fields,...form};
    if(action==='edit-token')checkedToken=channel=null;
    lockProof=locks=null;verifiedDraft='';editing=true;lockOpen=false;break;
   }
   case 'destination':{
    const result=await request('/destination',{chatId:destinationId(form.chatId)});
    if(!result.chatId||!result.chatTitle)throw Error('Could not confirm your Telegram channel.');
    channel=result;fields.chatId=result.chatId;break;
   }
   case 'change-chat':
    fields={...fields,...form};
    channel=null;break;
   case 'campaign':
    await request('/campaign',{id:p.id,link:form.link,pin:form.pin});
    reset();await load();message=form.pin?'Featured in the room. No Telegram message sent.':'Campaign ended.';break;
   case 'pilot-check':{
    trial=null;
    const result=await request('/pilot-check',{threshold:form.threshold,cooldownMinutes:form.cooldownMinutes});
    if(rev===id&&result.test)trial=result;
    break;
   }
   case 'diagnostics':{
    const report=await request('/diagnostics',{id:p.id});
    if(rev===id)diagnostics=report;
    break;
   }
   case 'brand':{
    const body={id:p.id,tagline:form.tagline};
    for(const key of ['banner','logo'])body[key]=form['remove-'+key]?null:await roomPhoto(form[key],key);
    if(rev!==id||stopped())return;
    await request('/brand',body);
    await load();message='Public room updated.';break;
   }
   case 'settings':
    await request('/settings',{id:p.id,threshold:form.threshold,cooldownMinutes:form.cooldownMinutes});
    reset();await load();message='Posting rules updated for '+p.name+'.';break;
   case 'resume':
    gem.forget();editing=false;channel=checkedToken=lockProof=locks=null;fields={};lockOpen=false;break;
   case 'prepare':
   case 'show-lock':{
    gem.forget();
    if(action==='show-lock'&&!data.setupOnly&&currentDraft()){lockOpen=true;break;}
    const source=action==='show-lock'?draft:checkedToken;
    const values=action==='show-lock'?draft:{...fields,...form,chatId:channel?.chatId};
    if(!source||!linked()||!values.chatId)throw Error('Check the token and Telegram destination first.');
    const {name,chain,token,chatId,threshold,cooldownMinutes}=values;
    const {draft:next}=await request('/prepare',{name,chain,token,chatId,threshold,cooldownMinutes});
    if(!next?.id||next.owner!==connected||!Number.isSafeInteger(next.checkedAt)||!(next.until>Date.now())||!activeLock(next.lock))
     throw Error('No current setup checks received. Wait to lock AXO and try again.');
    if(next.chain!==source.chain||next.token!==source.token||next.symbol!==source.symbol||next.chatId!==chatId)
     throw Error('Your project details changed. Check the token and chat again before locking.');
    data.lock=next.lock;draft=next;verifiedDraft=draft.id;lockOpen=editing=false;channel=checkedToken=locks=lockProof=null;fields={};message='';break;
   }
   case 'find-locks':{
    const matches=await request('/locks',{});
    locks=matches.locks||[];break;
   }
   case 'verify-lock':{
    const lockId=form.lockId.trim();
    const result=await request('/verify-lock',{lockId});
    if(result.lock?.lockId!==lockId||!(result.lock.unlockAt>Date.now()))throw Error('Check the selected lock and try again.');
    lockProof=result.lock;locks=null;break;
   }
   case 'pick-lock':gem.forget();lockProof=null;lockOpen=true;locks=null;break;
   case 'invite':{
    const b=find('[data-project-action="invite"]');
    await navigator.clipboard.writeText(roomURL(p.id));
    if(rev===id)b.innerHTML=icon('check')+'Link copied';
    return false;
   }
   case 'register':{
    if(data.setupOnly||!hasDraft()||!activeLock(draft.lock)||!linked()){
     lockProof=null;lockOpen=false;paint();throw Error('Recheck your project setup before registering.');
    }
    if(!lockProof||lockProof.unlockAt<=Date.now()){
     lockProof=null;lockOpen=true;paint();throw Error('Verify an active GemPad lock before continuing.');
    }
    const {project:registered}=await request('/register',{id:draft.id,lockId:lockProof.lockId});
    select(registered.id);
    draft=null;paint();
    message=registered.name+' is active. Copy your project link to invite holders.';
    await load();break;
   }
   case 'renew':
    await request('/renew',{id:p.id});reset();await load();message='GemPad lock checked. Access through '+date(project()?.lock?.unlockAt)+'.';break;
   case 'pause':
    await request('/pause',{id:p.id,paused:!p.paused});reset();await load();break;
   case 'again':
   case 'check':{
    reset();
    access=await request('/eligibility',{id:p.id});
    if(access?.stats?.summary)p.activity=access.stats.summary;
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
     if(sent==='posted'&&result.stats&&access){
      access.stats=result.stats;access.posts=result.posts;p.activity=result.stats.summary;
      if(p.managed)p.stats=result.stats;
     }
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
  const pending=action.startsWith('gem-')&&find('.gemProgress')||find('.prStatus:not(.gemProgress)');
  alert().textContent='';
  pending.textContent=action.startsWith('gem-')?'Checking your wallet and simulating the lock…':({'pilot-check':'Checking the AXO community…',diagnostics:'Verifying connections…',brand:'Saving your public room…','check-token':'Checking the token contract…','show-lock':'Rechecking setup…','verify-lock':'Verifying your GemPad lock…','find-locks':'Looking up your AXO locks…',post:'Sending to Telegram…',destination:'Verifying Telegram permissions…',settings:'Updating posting rules…',prepare:'Checking the bot, token and GemPad…',register:'Verifying GemPad lock…',check:'Checking membership and holdings…'})[action]||'';
  app().setAttribute('aria-busy','true');
  if(!data)paint();
  for(const el of app().querySelectorAll('button,input,select'))el.disabled=true;
  try{
   const redraw=await perform(action,values,id);
   if(!stopped()&&id===rev&&redraw!==false){
    paint();
    const step=signup&&!['refresh','find-locks'].includes(action)?find('.prStage') : !signup&&['sign','link','verify','check','again','review','post'].includes(action)&&find('.prComposer > :is(form,.prPrompt)');
    if(step){
     // The previous control was replaced. Keep keyboard users and narrow screens at the new step.
     const heading=step.querySelector('h3');
     if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
     step.scrollIntoView({block:'nearest'});
    }else if(action==='pilot-check')find('.prProject')?.scrollIntoView({block:'center'});
    else if(['choose','browse','register','prepare','verify','verify-lock','pick-lock','setup','post','link','destination','edit','change-chat','resume','settings'].includes(action)&&host.getBoundingClientRect().top<-48)host.scrollIntoView({block:'start'});
   }
  }catch(e){
   if(stopped()||id!==rev)return;
   if(action.startsWith('gem-'))paint();
   if(action==='pilot-check'||action==='diagnostics'){
    trial=diagnostics=null;
    paint();
   }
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
  if(busy||action?.startsWith('gem-')&&!e.isTrusted)return;
  const pin=e.target.closest('[data-feature]');
  if(pin)return void dispatch('campaign',{link:pin.dataset.feature,pin:pin.dataset.pin==='true'});
  const room=e.target.closest('button[data-room]');
  if(room)return void dispatch('choose',{id:room.dataset.room});
  if(action==='studio'&&project())return studio(project().id);
  const lockPick=e.target.closest('button[data-lock]');
  if(lockPick)return void dispatch('verify-lock',{lockId:lockPick.dataset.lock});
  const preset=e.target.closest('button[data-minutes]');
  if(preset){
   const input=preset.form.elements.cooldownMinutes;
   input.value=preset.dataset.minutes;input.dispatchEvent(new Event('input',{bubbles:true}));
   return;
  }
  if(action){
   const form=e.target.closest('form');
   const values=form&&['change-chat','edit-token'].includes(action)?Object.fromEntries(new FormData(form)):undefined;
   void dispatch(action,values);
  }
 });
 listen(host,'submit',e=>{
  const action=e.target.dataset.projectForm;if(!action||action.startsWith('gem-'))return;
  e.preventDefault();void dispatch(action,Object.fromEntries(new FormData(e.target)));
 });
 listen(host,'change',async e=>{
  if(e.target.matches('.rhBrand input[type=file]')){
   const el=e.target,k=el.name,file=el.files[0],preview=el.form.querySelector('[data-look="'+k+'"]');
   preview.hidden=true;
   if(!file)return;
   try{
    const image=await roomPhoto(file,k);
    if(el.files[0]!==file||!el.isConnected)return;
    preview.src=image;preview.hidden=false;
    const clear=el.form.elements['remove-'+k];if(clear)clear.checked=false;
   }catch(err){if(el.files[0]===file){el.value='';error(err.message);}}
   return;
  }
  if(e.target.name==='community')void dispatch('choose',{id:e.target.value});
 });
 listen(host,'input',e=>{
  if(e.target.hasAttribute('data-room-search')){
   const q=e.target.value.toLowerCase().trim();
   for(const node of app().querySelectorAll('[data-room]')){
    const p=data.projects.find(p=>p.id===node.dataset.room);
    node.hidden=![p.name,p.symbol,p.token,networks[p.chain]].join(' ').toLowerCase().includes(q);
   }
   find('[data-no-match]').hidden=!!find('[data-room]:not([hidden])');
  }
  if(e.target.name==='cooldownMinutes')for(const el of e.target.form.querySelectorAll('[data-minutes]'))el.setAttribute('aria-pressed',String(el.dataset.minutes===e.target.value));
 });
 function changed(){
  const next=wallet();if(next===connected){
   if(!busy&&signup&&lockOpen&&currentDraft()&&!lockProof)paint();
   return;
  }
  connected=next;data=null;draft=null;editing=false;reset();++rev;busy=false;
  void dispatch('refresh');
 }
 listen(window,'axo:wallet-state',changed);listen(window,'axo:holder-access',changed);
 void dispatch('refresh');
 return ()=>{++rev;lifetime.abort();};
}
