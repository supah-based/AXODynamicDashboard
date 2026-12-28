/* Wallet verification is explicit. Never submit the user's draft or start audio on sign-in. */
let axoHolderAccess=null, axoHolderPolicy=null, axoHolderPending=false, axoHolderGeneration=0, axoHolderConnectIntent=false, axoHolderConnectTimer=null;
let holderIssue='',holderContext='',holderPanelEpoch=0,holderRefreshPromise=null;
const axoHolderMatches=()=>Boolean(axoHolderAccess?.authenticated&&axoWallet?.kind==='evm'&&axoWallet.address.toLowerCase()===axoHolderAccess.wallet);
const holderTime=value=>new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const holderDuration=s=>s===null?'Unlimited':s<60?s+'s':Math.floor(s/60)+'m'+(s%60?' '+s%60+'s':'');
const holderTitles={ask:'Ask Axo',voice:'Live voice',customCards:'Custom research cards',projectMonitoring:'Project monitoring'};
function holderExhausted(feature){
 const left=axoHolderAccess?.remaining;
 if(!left||!axoHolderAccess.features?.[feature])return false;
 return feature==='voice'?left.voiceSeconds===0:['ask','customCards'].includes(feature)&&left.aiRequests===0;
}
function holderAllowed(feature){
 return axoHolderMatches()&&axoHolderAccess.features?.[feature]===true&&!holderExhausted(feature);
}
function axoHolderPaint(){
 const a=axoHolderAccess,verified=axoHolderMatches(),walletButton=$('walletButton');
 if(walletButton&&axoWallet){
  walletButton.textContent=verified?'◈ '+a.tier.name:'◈ Check AXO holdings';
  walletButton.setAttribute('aria-label',verified?'Manage wallet and '+a.tier.name+' access':'Check AXO holdings and verify wallet access');
 }
 const control=document.querySelector('[data-access-summary]');
 if(!control)return;
 const tier=verified&&a.features?.ask&&a.remaining;
 const pending=verified&&a.features?.ask&&!a.remaining;
 const label=holderIssue||pending?'Retry access check':tier?a.remaining.aiRequests+' AI · '+holderDuration(a.remaining.voiceSeconds)+' voice':verified?'Public tier · See access':axoWallet?'Verify wallet':'Holder access';
 const hint=holderIssue|| (tier?a.tier.name+' · '+a.remaining.aiRequests+' AI requests and '+holderDuration(a.remaining.voiceSeconds)+' voice left today. Resets '+holderTime(a.resetAt):'Check wallet, AXO tiers and daily limits for Ask Axo and live voice');
 control.textContent=label;
 control.title=hint;control.setAttribute('aria-label',label+'. '+hint);
 control.dataset.active=String(Boolean(tier));
}
function holderBroadcast(){
 axoHolderPaint();
 if(typeof axoLive!=='undefined'&&axoLive&&!axoHolderMatches())axoEndLive();
 const mounted=modalOpen&&document.querySelector('[data-holder-panel]');
 // A server-side expiry must also remove the visible wallet details in an open drawer.
 if(mounted&&axoHolderPolicy&&!axoHolderPending&&mounted.dataset.accessState!==holderViewKey()){
  const drawer=mounted.closest('.drawer'),top=drawer?.scrollTop;
  const prior=document.activeElement,wasExpanded=mounted.querySelector('details')?.open;
  const controls='button,a,summary';
  const index=[...mounted.querySelectorAll(controls)].indexOf(prior);
  const sameOwner=mounted.dataset.signed===String(axoHolderMatches());
  mounted.outerHTML=holderPanelContent(axoHolderPolicy,holderContext);
  const next=document.querySelector('[data-holder-panel]');
  if(sameOwner&&wasExpanded)next.querySelector('details').open=true;
  const restore=sameOwner&&index>=0?next.querySelectorAll(controls)[index]:null;
  if(drawer)drawer.scrollTop=sameOwner?top:0;
  if(!sameOwner||index>=0)(restore?.textContent===prior.textContent?restore:$('close'))?.focus({preventScroll:true});
 }
 window.dispatchEvent(new Event('axo:holder-access'));
}
function holderViewKey(){
 const a=axoHolderAccess;
 if(!axoHolderMatches())return holderIssue?'unavailable':'guest';
 return [a.tier.id,a.balance,a.remaining?.aiRequests,a.remaining?.voiceSeconds,a.resetAt,a.expiresAt].join('|');
}
async function axoHolderPost(route,body){
 const r=await fetch(route,{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Wallet verification is unavailable.'),{code:d.code,status:r.status});return d;
}
// A wallet change invalidates pending reads. Parallel feature checks share only the in-flight read.
function axoHolderRefresh(){
 if(holderRefreshPromise?.generation===axoHolderGeneration)return holderRefreshPromise.request;
 const generation=++axoHolderGeneration;
 const request=(async()=>{
  try{
   const r=await fetch('/api/auth/status',{cache:'no-store',signal:AbortSignal.timeout(10000)}),d=await r.json();
   if(generation!==axoHolderGeneration)return;
   if(!r.ok||typeof d.authenticated!=='boolean')throw Error();
   axoHolderAccess=d;holderIssue='';
  }catch{
   if(generation!==axoHolderGeneration)return;
   axoHolderAccess=null;holderIssue='Could not check wallet access. Public streams are still available.';
  }
  holderBroadcast();return axoHolderAccess;
 })().finally(()=>{if(holderRefreshPromise?.generation===generation)holderRefreshPromise=null;});
 holderRefreshPromise={generation,request};return request;
}
function holderProgress(message,error=false){
 const el=document.querySelector('[data-holder-progress]');
 if(el){el.textContent=message;el.hidden=!message;el.dataset.error=String(error);}
 const button=document.querySelector('[data-holder-connect-sign]');
 if(button){button.disabled=axoHolderPending;button.setAttribute('aria-busy',String(axoHolderPending));}
}
async function axoHolderSignIn(){
 if(axoHolderPending)return;
 if(!axoWallet||axoWallet.kind!=='evm')return axoHolderConnectAndSign();
 axoHolderPending=true;
 const w=axoWallet,context=holderContext,epoch=holderPanelEpoch;
 const fromPanel=modalOpen&&!!document.querySelector('[data-holder-panel]');
 try{
  holderProgress('Checking the connected account…');
  const [accounts,chain]=await Promise.all([w.provider.request({method:'eth_accounts'}),w.provider.request({method:'eth_chainId'})]);
  const sameWallet=()=>axoWallet?.kind==='evm'&&axoWallet.address.toLowerCase()===w.address.toLowerCase()&&accounts[0]?.toLowerCase()===w.address.toLowerCase();
  if(!sameWallet())throw Error('Your account changed. Reconnect your wallet.');
  const challenge=await axoHolderPost('/api/auth/challenge',{address:w.address,chainId:Number(chain)});
  if(!sameWallet())throw Error('Your wallet changed. Sign in again.');
  const hex='0x'+[...new TextEncoder().encode(challenge.message)].map(x=>x.toString(16).padStart(2,'0')).join('');
  holderProgress('Approve the sign-in message in your wallet.');
  const signature=await w.provider.request({method:'personal_sign',params:[hex,w.address]});
  if(!sameWallet())throw Error('Your wallet changed. Sign in again.');
  holderProgress('Checking your Robinhood AXO balance…');
  const verified=await axoHolderPost('/api/auth/verify',{message:challenge.message,signature});
  if(!sameWallet()||verified.wallet!==w.address.toLowerCase())throw Error('Your wallet changed. Sign in again.');
  ++axoHolderGeneration;axoHolderAccess=verified;holderIssue='';holderBroadcast();
  toast('AXO checked · '+verified.balance+' AXO · '+verified.tier.name+' tier applied');
  if(epoch===holderPanelEpoch&&(!fromPanel||modalOpen)&&(!modalOpen||document.querySelector('[data-holder-panel]')))await axoHolderPanel(context,true);
 }catch(e){
  const message=e.code===4001?'Sign-in declined. You can try again or keep browsing.':e.message;
  holderProgress(message,true);toast(message,'error');
 }finally{
  axoHolderPending=false;
  const progress=document.querySelector('[data-holder-progress]');
  holderProgress(progress?.dataset.error==='true'?progress.textContent:'',progress?.dataset.error==='true');
 }
}
function axoHolderClearConnectIntent(){
 axoHolderConnectIntent=false;
 if(axoHolderConnectTimer){clearTimeout(axoHolderConnectTimer);axoHolderConnectTimer=null;}
}
async function axoHolderConnectAndSign(){
 if(axoHolderPending)return;
 if(axoWallet?.kind==='evm'&&axoWallet.reown)return axoHolderSignIn();
 axoHolderClearConnectIntent();axoHolderConnectIntent=true;
 axoHolderConnectTimer=setTimeout(()=>{axoHolderClearConnectIntent();holderProgress('');},120000);
 holderProgress('Choose a wallet in the connection window.');
 const opened=await axoConnectReown();
 if(!opened){axoHolderClearConnectIntent();holderProgress('Wallet connection unavailable. Retry or continue browsing.',true);}
}
async function axoHolderLogout(){
 ++axoHolderGeneration;axoHolderAccess=null;holderIssue='';holderBroadcast();
 try{await axoHolderPost('/api/auth/logout',{});}catch{toast('Server sign-out could not be confirmed. Try again.','error');}
}
async function axoHolderRequire(feature='ask'){
 await axoHolderRefresh();
 if(holderAllowed(feature))return true;
 await axoHolderPanel(feature,true);return false;
}
function holderAmount(amount){
 return String(amount).replace(/^\d+/,whole=>BigInt(whole).toLocaleString('en-US'))+' AXO';
}
// Only prefill a single, complete contract. The rest of the draft stays in the composer.
function holderDraftToken(){
 const draft=$('ask')?.value||'';
 const tokens=draft.match(/\b(?:0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})\b/g);
 return tokens?.length===1?tokens[0]:'';
}
function holderTierList(d,current){
 return d.tiers.map((t,index)=>{
  const limits=d.serviceLimits[t.id],active=t.id===current;
  const before=index?d.serviceLimits[d.tiers[index-1].id]:null;
  const features=!index?'Browse streams, find projects and save views on this device.':
   !before.aiRequests?'Ask Axo and live voice.':limits.customCards&&!before.customCards?'Custom research cards and project monitoring.':'';
  return '<section class="holder-tier'+(active?' current':'')+'"><div><h3>'+esc(t.name)+'</h3>'+
   (active?'<span>Current</span>':'')+'</div><small>'+(index?holderAmount(t.tokens)+' and above':'No minimum')+'</small>'+
   (index?'<p>'+limits.aiRequests+' backend AI requests/day · '+(limits.voiceSeconds===null?'Unlimited voice':holderDuration(limits.voiceSeconds)+' voice/day')+'</p>':'')+
   (features?'<p>'+features+'</p>':'')+'</section>';
 }).join('');
}
function holderPanelContent(d,feature){
 const a=axoHolderAccess,verified=axoHolderMatches(),tier=verified?a.tier.name:'Public';
 const first=d.tiers.find(t=>{
  const l=d.serviceLimits[t.id];
  return !feature||feature==='ask'?l.aiRequests>0:feature==='voice'?l.voiceSeconds!==0:l[feature];
 });
 const want=holderTitles[feature],ready=want&&holderAllowed(feature),exhausted=holderExhausted(feature)&&verified;
 const title=holderIssue?'Access check unavailable':exhausted?'Daily '+(feature==='voice'?'voice':'AI')+' limit reached':ready?want+' is ready':
  want?want+' access':verified?'Your daily allowance':'Explore AXO Streams';
 const guidance=holderIssue||(exhausted?'Available again '+holderTime(a.resetAt)+'. Browse projects and market data in the meantime.':
  ready?(feature==='voice'?'Choose Start live in the Ask bar to begin.':'Continue from the Ask bar when you’re ready.'):
  want&&first?'Minimum balance of '+holderAmount(first.tokens)+' ('+first.name+' tier).':
  verified?'Your access is automatically applied from verified AXO holdings.':'Browse all five chains, inspect pools and save views without signing in.');
 const draft=feature==='ask'&&$('ask')?.value.trim();
 const tag=verified?tier+' · '+a.wallet.slice(0,6)+'…'+a.wallet.slice(-4):axoWallet?'Wallet connected':'Public access';
 const stat=(label,value)=>'<div><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
 const usage=verified&&a.remaining?'<div class="holder-stats">'+stat('AI requests left',a.remaining.aiRequests)+stat('Voice left',holderDuration(a.remaining.voiceSeconds))+'</div>'+
  '<p>Resets '+esc(holderTime(a.resetAt))+' · Local time</p>':'';
 const details=verified?'<div class="holder-balance"><b>'+esc(holderAmount(a.balance))+'</b><p>Robinhood · Checked '+esc(holderTime(a.checkedAt))+'<br>Signed in until '+esc(holderTime(a.expiresAt))+'</p></div>':'';
 const primary=holderIssue?'<button type="button" class="btn primary" data-holder-refresh>Retry access check</button>':
  verified?'<button type="button" class="btn primary" data-holder-return>'+(draft?'Review question':feature==='voice'?'Return to voice':'Back to stream')+'</button>':
  '<button type="button" class="btn primary" data-holder-connect-sign>'+(axoWallet?.reown?'Check AXO holdings':'Connect wallet &amp; check AXO')+'</button>';
 const walletControls=(verified?'<button type="button" class="btn" data-holder-connect-sign>Recheck AXO holdings</button>':'')+
  (axoWallet?.reown?'<button type="button" class="btn" id="axoManageReown">Manage wallet / switch account</button>':'')+
  (axoWallet?'<button type="button" class="btn" id="axoDisconnect">Disconnect wallet</button>':'')+
  (a?.authenticated?'<button type="button" class="btn" data-holder-logout>Sign out and keep wallet connected</button>':'');
 const buy=d.identity?.tradingUrl;
 return '<div class="holder-panel" data-holder-panel data-access-state="'+esc(holderViewKey())+'" data-signed="'+verified+'"><h2 id="drawerTitle">Wallet &amp; AXO access</h2>'+
  '<section class="holder-intro"><span>'+esc(tag)+'</span><h3>'+esc(title)+'</h3><p>'+esc(guidance)+'</p>'+usage+
  (draft?'<p class="holder-draft">Your question is still in the Ask bar. It hasn’t been sent.</p>':'')+
  (draft&&!ready&&holderDraftToken()?'<button type="button" class="btn holder-lookup" data-holder-find>Look up this contract without signing in →</button>':'')+
  '<p data-holder-progress role="status" hidden></p><div class="holder-actions">'+primary+
  (!verified?'<button type="button" class="btn" data-holder-return>Keep browsing</button>':'')+'</div></section>'+
  (!verified&&!holderIssue?'<p class="holder-note">Sign a message to verify ownership. We check the AXO balance on Robinhood. The signature cannot approve spending or token transfers.</p>':'')+
  details+(walletControls?'<div class="holder-actions secondary">'+walletControls+'</div>':'')+
  '<h3 class="holder-section">AXO tiers <small>Daily limits per wallet</small></h3>'+
  holderTierList(d,verified?a.tier.id:'public')+
  '<details><summary>How access works</summary><p>Your tier is automatically applied from verified AXO holdings. Sign-in uses a wallet message and expires after two hours. The signature cannot approve spending or token transfers.</p>'+
  '<p>One question can use multiple requests for planning and research. Voice also depends on provider capacity, session limits and separate API billing. Standard allowances reset at midnight UTC.</p>'+
  '<p>Signed workspaces are separate from browser saves. Import browser records from your profile. Local alerts need an open dashboard. Credits and reward eligibility are separate.</p></details>'+
  '<div class="holder-actions secondary">'+(buy?'<a class="btn" href="'+esc(buy)+'" target="_blank" rel="noopener noreferrer">Where to buy AXO ↗</a>':'')+
  '<a class="btn" href="https://www.axo.vision/rewards" target="_blank" rel="noopener noreferrer">Reward rules ↗</a></div></div>';
}
async function axoHolderPanel(feature='',checked=false){
 holderContext=Object.hasOwn(holderTitles,feature)?feature:'';
 const epoch=++holderPanelEpoch;
 const initial=holderContext;
 try{
  const [policy]=await Promise.all([axoHolderPolicy||fetch('/api/access-policy',{signal:AbortSignal.timeout(10000)}).then(r=>{
   if(!r.ok)throw Error('Tier information is unavailable.');return r.json();
  }),checked?null:axoHolderRefresh()]);
  if(epoch!==holderPanelEpoch)return;
  axoHolderPolicy=policy;
  open(holderPanelContent(policy,initial));
 }catch(e){
  if(epoch!==holderPanelEpoch)return;
  open('<div class="holder-panel" data-holder-panel><h2 id="drawerTitle">Wallet &amp; AXO access</h2><p>Tier details are unavailable. You can continue exploring public streams.</p><div class="holder-actions"><button class="btn primary" data-holder-refresh>Retry</button><button class="btn" data-holder-return>Keep browsing</button></div></div>');
 }
}
axoAccessPanel=axoHolderPanel;axoUtilityPanel=axoHolderPanel;
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-holder-connect-sign],[data-holder-refresh],[data-holder-logout],[data-holder-info],[data-holder-return],[data-holder-find]');
 if(!b)return;
 if(b.hasAttribute('data-holder-find')){
  const token=holderDraftToken();
  close();window.dispatchEvent(new CustomEvent('axo:find-contract',{detail:token}));
 }else if(b.hasAttribute('data-holder-return')){
  const target=holderContext==='voice'?document.querySelector('.axo-live-toggle'):holderContext==='ask'?$('ask'):null;
  close();
  if(target&&!target.disabled)target.focus({preventScroll:true});
 }else if(b.hasAttribute('data-holder-connect-sign'))void axoHolderConnectAndSign();
 else if(b.hasAttribute('data-holder-logout'))void axoHolderLogout().then(()=>axoHolderPanel());
 else if(b.hasAttribute('data-holder-refresh'))void axoHolderPanel(holderContext);
 else void axoHolderPanel();
});
function holderResetPanel(){
 if(document.querySelector('[data-holder-panel]')){
  ++holderPanelEpoch;holderContext='';
  axoHolderClearConnectIntent();
 }
}
window.addEventListener('axo:drawer-close',holderResetPanel);
const holderAskBase=ask;
ask=async function(q){
 if(!String(q||'').trim())return;
 if(!await axoHolderRequire())return;
 return holderAskBase(q);
};
const holderStartBase=axoStartLive;
let holderStarting=false;
axoStartLive=async function(){
 if(typeof axoLive!=='undefined'&&axoLive)return holderStartBase();
 if(holderStarting)return;
 holderStarting=true;
 try{
  if(!await axoHolderRequire('voice'))return;
  return await holderStartBase();
 }finally{holderStarting=false;}
};
// The signed holder session is the server's authority. Starting voice needs no second signature.
axoVerifyWhaleVoice=async function(){const whale=axoHolderMatches()&&axoHolderAccess.tier.id==='whale';if(axoAiStatus){axoAiStatus.voiceTier=whale?'whale':'standard';axoAiStatus.whaleVerified=whale;}return whale;};
const holderPostBase=axoAiPost;
axoAiPost=async function(route,body,signal){
 if(['/api/ai/ask','/api/ai/intent','/api/ai/voice'].includes(route)&&!await axoHolderRequire(route==='/api/ai/voice'?'voice':'ask'))throw Error('AXO holder access is required.');
 try{return await holderPostBase(route,body,signal);}finally{void axoHolderRefresh();}
};
document.addEventListener('click',e=>{
 if(e.target.closest('#mic')&&!holderAllowed('ask')){
  e.preventDefault();e.stopImmediatePropagation();void axoHolderPanel('ask');
 }
},true);
window.addEventListener('axo:wallet-state',()=>{
 ++axoHolderGeneration;
 if(axoHolderConnectIntent&&axoWallet?.kind==='evm'&&axoWallet.reown){axoHolderClearConnectIntent();queueMicrotask(()=>void axoHolderSignIn());return;}
 if(axoHolderAccess?.authenticated&&!axoHolderMatches())void axoHolderLogout();
 else void axoHolderRefresh();
});
function holderComposer(){
 const notes=document.querySelector('.axo-composer-notes'),status=$('voiceStatus');
 if(!notes||!status)return;
 const actions=document.createElement('div');actions.className='holder-tools';
 actions.innerHTML='<button type="button" data-public-find aria-haspopup="dialog"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12 12 5 5"/></svg>Find a project</button><button type="button" data-holder-info data-access-summary aria-haspopup="dialog">Holder access</button>';
 notes.append(actions);
 $('ask').placeholder=matchMedia('(max-width:600px)').matches?'Ask Axo…':'Ask Axo about this stream…';
 status.setAttribute('role','status');
 let clearStatus;
 const sync=()=>{
  clearTimeout(clearStatus);
  const text=status.textContent;
  const idle=!text||text===axoAiNote()||text==='Checking Axo…';
  actions.hidden=!idle||!!axoLive;
  status.hidden=!actions.hidden;
  if(!idle&&!axoLive&&!$('mic')?.classList.contains('active')){
   clearStatus=setTimeout(()=>{
    if(!axoLive&&status.textContent===text)status.textContent=axoAiNote();
   },10000);
  }
 };
 new MutationObserver(sync).observe(status,{childList:true});
 new MutationObserver(sync).observe($('askForm'),{attributes:true,attributeFilter:['class']});
 sync();axoHolderPaint();
}
holderComposer();
setInterval(()=>{if(!document.hidden)void axoHolderRefresh();},45000);void axoHolderRefresh();
