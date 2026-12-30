// X Studio holds only an unsent local draft. Account credentials stay on the
// server and each manager publication requires its own explicit preview.
const api='/api/raids/projects/x';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const unit=s=>/^\d+(?:\.\d+)?$/.test(s)?String(s).replace(/^\d+/,x=>x.replace(/\B(?=(\d{3})+(?!\d))/g,',')):'—';
const networks={robinhood:'Robinhood',base:'Base',arc:'Arc',bsc:'BNB Chain',ethereum:'Ethereum'};
const labels={pending:'In review',publishing:'Publishing',unconfirmed:'Check X',posted:'Published',declined:'Declined',withdrawn:'Withdrawn',expired:'Expired'};
const date=t=>Number.isSafeInteger(t)?new Date(t).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const paths={
 x:'M3 4h5l13 16h-5z M3 20l7-7m4-4 5-5',
 image:'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 17l6-6 6 6 3-3 3 3 M16 7a1 1 0 1 1 0 2 1 1 0 0 1 0-2',
 pencil:'M4 20l5-1 12-12-4-4L5 15z M14 6l4 4',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 check:'M4 12l5 5L20 6',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5',
 back:'M20 12H4l6-6m-6 6 6 6',
 refresh:'M20 11a8 8 0 1 0-2 6 M20 4v7h-7'
};
const icon=k=>k?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`:'';
const button=(action,label,glyph='',style='',key='')=>`<button type="button" class="${style}" data-studio="${action}" data-key="${esc(key)}">${icon(glyph)}${esc(label)}</button>`;
const primary=(a,t,i,k)=>button(a,t,i,'primary',k);
const heading=(title,desc)=>`<h2>${esc(title)}</h2><p class="muted">${esc(desc)}</p>`;
const card=(inside,cls='')=>`<section class="box ${cls}">${inside}</section>`;
const profile=s=>`<div class="xsProfile"><span>${icon('x')}</span><strong>@${esc(s)}</strong></div>`;
const actions=s=>`<div class="row xsActions">${s}</div>`;
const external=url=>/^https:\/\/x\.com\/(?:[a-zA-Z0-9_]{1,15}|i)\/status\/[0-9]+$/.test(url)?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(url)}">View post ↗</a>`:'';
const weighted=text=>text.trim().normalize('NFC').split(/(\s+)/u).reduce((sum,part)=>{
 let total=0;
 for(const c of part){
  const n=c.codePointAt(0);
  total+=n<=4351||n>=8192&&n<=8205||n>=8208&&n<=8223||n>=8242&&n<=8247?1:2;
 }
 return sum+(/^https?:\/\/\S+$/i.test(part)?Math.max(23,total):total);
},0);
const formatImage=async file=>{
 if(!['image/png','image/jpeg'].includes(file.type)||file.size>12*1024*1024)throw Error('Choose a still PNG or JPEG under 12 MB.');
 const bytes=new DataView(await file.arrayBuffer());
 if(file.size<24||(file.type==='image/png'?bytes.getUint32(0)!==0x89504e47:bytes.getUint16(0)!==0xffd8))throw Error('That file is not a PNG or JPEG.');
 if(file.type==='image/png')for(let pos=8;pos+12<=file.size;pos+=12+bytes.getUint32(pos)){
  if(bytes.getUint32(pos+4)===0x6163544c)throw Error('Use a still photo or illustration.');
 }
 let bitmap;
 try{bitmap=await createImageBitmap(file);}catch{throw Error('Couldn’t read this image. Try a different PNG or JPEG.');}
 try{
  // Export only the decoded pixels. Strip metadata, including location.
  let scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  for(let n=0;n<8;n++){
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const img=canvas.toDataURL(file.type,.89);
   if(img.length<1398100&&img.startsWith('data:'+file.type+';base64,'))return img;
   scale*=.78;
  }
  throw Error('Try a smaller image.');
 }finally{bitmap.close();}
};

// Preserve just the public project ID through the same-tab OAuth redirect.
// The server still verifies the wallet, manager, project and X account.
const returnTo='axo-studio-return';
function resumeProject(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(returnTo));
  sessionStorage.removeItem(returnTo);
  if(saved?.expires>Date.now()&&typeof saved.id==='string'&&/^[\w-]{1,64}$/.test(saved.id))return saved.id;
 }catch{}
 return '';
}
export function mountStudio({host,wallet,connect,projects,packt,ghost,target='',choose=()=>{}}){
 const life=new AbortController(),find=q=>host.querySelector(q);
 const on=(el,event,handler)=>el.addEventListener(event,handler,{signal:life.signal});
 const result=new URLSearchParams(location.search).get('xResult');
 host.className='xs';
 host.innerHTML='<link rel="stylesheet" href="/x-studio.css"><div class="xsNotice" role="status"></div><div class="xsProblem" role="alert"></div><div class="xsBody"></div>';
 const body=find('.xsBody'),info=find('.xsNotice'),err=find('.xsProblem');
 const returned=result?resumeProject():'';
 let data,desk,owner=wallet(),rev=0,busy=false,selected=target||returned,mode=result&&(!selected||result!=='connected')?'accounts':'work',attention='',preview=null;
 if(returned&&!target)choose(returned);
 let local={text:'',image:null,alt:''};
 const signed=()=>Boolean(owner&&wallet()===owner&&data?.owner===owner&&data.signed);
 const own=()=>signed()?data.accounts:[];
 const project=()=>data?.projects.find(p=>p.id===selected);
 const clear=()=>{desk=null;preview=null;attention='';local={text:'',image:null,alt:''};};
 const stale=n=>life.signal.aborted||n!==rev||owner!==wallet();
 async function request(route='',payload){
  const id=rev;
  if(payload&&!signed())throw Error('Verify your wallet again.');
  const res=await fetch(api+route,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.any([life.signal,AbortSignal.timeout(60000)]),
   ...(payload?{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({...payload,owner})}:{})});
  const response=await res.json();
  if(stale(id))throw Error('Your session changed.');
  if(!res.ok)throw Object.assign(Error(response.error||'Try again shortly.'),{status:res.status,delivery:response.delivery});
  return response;
 }
 async function load(){
  const state=await request();
  if(!Array.isArray(state.projects)||!Array.isArray(state.accounts)||!Array.isArray(state.apps))throw Error('X Studio is unavailable.');
  data=state;
  if(!signed())data={...state,apps:[],accounts:[],projects:[]};
  if(!selected){
   selected=(data.projects.find(p=>p.managed)||data.projects.find(p=>p.studio)||data.projects[0])?.id||'';
  }
 }
 const art=(tag,title,copy,extra='')=>card(`${ghost('scribe')}<div><span class="tag">${tag}</span><h2>${title}</h2><p>${copy}</p>${extra}</div>`,'xsArt');
 function welcome(){
  const text=data.enabled?'Verify your wallet to submit a draft or connect an account.':'The operator needs to enable X publishing on this server.';
  return `<div class="xsGrid">${art('X Studio','Write for your project','Turn a new release, a community win or an original illustration into a post for the project’s X account.') }
   ${card(heading(data.enabled?'Join the studio':'Publishing is offline',text)+
   '<ol class="xsSteps"><li>Link your Telegram membership in Projects.</li><li>Meet the project’s contributor threshold.</li><li>Send a draft for the manager to approve.</li></ol>'+
   actions((data.enabled?primary('verify','Verify wallet','shield'):'')+button('projects','Projects','arrow')))}</div>`;
 }
 const bar=()=>`<div class="xsBar"><div class="xsViews" role="group" aria-label="Studio view">
  <button type="button" data-studio="work" aria-pressed="${mode!=='accounts'}">${icon('pencil')} Post desk</button>
  <button type="button" data-studio="accounts" aria-pressed="${mode==='accounts'}">${icon('x')} Accounts${signed()&&own().length?' · '+own().length:''}</button></div>
  ${signed()&&project()?button('projects',project().managed?'Telegram settings':'Project room','back','xsBack'):''}</div>`;
 function addApp(){
  const url=esc(data.callbackUrl);
  const shared=data.shared===true;
  const p=project(),publishing=attention==='add-publisher'&&p?.managed;
  const guide=shared?art('Recommended','Connect with AXO','Use the AXO app to authorize your account directly on X. You keep control of your login and API keys.'):card(`<span class="tag">X Developer Console</span><h2>App setup</h2>
   <ol class="xsSteps"><li>Choose a confidential Web App and enable OAuth 2.0.</li><li>Set Read and Write for publishing or Read only for PACKT.</li><li>Paste this exact callback URL into the app settings.</li></ol>
   <label>Callback URL<input name="callback" value="${url}" readonly></label>${actions(button('copy','Copy callback URL'))}
   <p class="muted">Use only an app approved for this controlled deployment. Never share credentials from another organization.</p>`);
  return `<div class="xsGrid">${card(`<h2>${publishing?'Connect X for '+esc(p.name):shared?'Add an X account':'Add an X app'}</h2>
   <form data-studio-form="add" autocomplete="off">
    <label>Project label<input name="label" required maxlength="60" placeholder="Apeforge" value="${publishing?esc(p.name):''}" autocomplete="off"></label>
    ${shared?'<label>Project X account<input name="userId" required maxlength="19" placeholder="@Apeforge" autocapitalize="none" autocomplete="off" spellcheck="false"></label><small>Use your @handle or numeric ID. Sign in with that same account on X.</small>':'<label>Numeric X user ID<input name="userId" required inputmode="numeric" pattern="[1-9][0-9]{0,18}" maxlength="19" placeholder="Numeric account ID" autocomplete="off"></label>'}
    ${shared?'':`<label>Client ID<input name="clientId" required minlength="8" maxlength="512" autocomplete="off" spellcheck="false" autocapitalize="none"></label>
    <label>Client secret<input name="clientSecret" required minlength="8" type="password" maxlength="4096" autocomplete="off" spellcheck="false"></label>`}
    <fieldset class="xsPermissions"><legend>Account access</legend>
     <label><input name="scope" value="publish" type="radio" ${publishing?'checked':''}><span>X Studio · Publish<small>Approve each holder draft before it goes live.</small></span></label>
     <label><input name="scope" value="read" type="radio" ${publishing?'':'checked'}><span>PACKT only · Read<small>Verify your account without publishing.</small></span></label>
    </fieldset>
    ${shared?'':'<small>Your private credentials go to this deployment’s server.</small>'}
    ${actions('<button class="primary" type="submit">'+(publishing?'Save &amp; connect on X':shared?'Save account':'Save X app')+'</button>'+button(publishing?'work':'accounts','Cancel'))}
   </form>`)}${guide}</div>`;
 }
 const canOwn=()=>data.selfServe===true&&location.protocol==='https:'&&data.callbackUrl===location.origin+api+'/callback';
 const canAdd=()=>data.enabled&&location.protocol==='https:'&&(data.shared===true||canOwn());
 function accounts(){
  const intro=art('Project owners','Bring your X account','Authorize each account on X. Its credentials stay private. Use your connected accounts in PACKT or assign one to a project.',actions(button('packt','Open PACKT','arrow')));
  if(!signed())return `<div class="xsGrid">${intro}${card(heading('Verify your wallet','Use your signed wallet to connect project accounts or review their permissions.')+actions(primary('verify','Verify wallet','shield')))}</div>`;
  if((attention==='add'||attention==='add-publisher')&&canAdd())return addApp();
  const rows=data.apps.map(app=>{
   const linked=own().find(a=>a.key===app.key),confirm=linked&&'unlink:'+app.key===attention;
   const remove=app.selfServe&&!linked;
   const erase=remove&&attention==='remove:'+app.key;
   const control=linked?confirm?
    `<p class="amber">Disconnect @${esc(linked.username)}? This removes its publishing assignments, expires pending drafts and interrupts PACKT access.</p>${actions(button('accounts','Keep account')+button('disconnect','Disconnect now','','xsDanger',app.key))}`:
    button('unlink','Disconnect','','small',app.key):
    erase?actions(button('accounts','Cancel')+button('remove-app','Confirm removal','','xsDanger',app.key)):
     actions(primary('authorize','Connect on X','x',app.key)+(remove?button('remove-review','Remove','','quiet',app.key):''));
   return `<div class="xsConnection"><div><b>${esc(app.label)}</b><small>${linked?'@'+esc(linked.username):'Awaiting authorization'} · ${(linked?.readOnly??app.readOnly)?'PACKT only':'Publishing'}</small></div>${control}</div>`;
  }).join('');
  const p=project();
  const next=p?.managed&&data.linked&&data.raids&&data.enabled?
   card(heading(p.name,'Connect a publishing account, then set the holder threshold for this project. You approve each draft.')+
    actions((own().some(a=>!a.readOnly)?primary('settings','Publishing settings','arrow'):'')+button('packt','Open PACKT','','quiet'))):intro;
  return `<div class="xsGrid">${card(heading('Project accounts','Each connection belongs to this verified wallet.')+
   (data.enabled&&rows?rows:`<p class="hint">${data.enabled?'Add your first project account.':'X authorization is offline.'}</p>`)+
   (canAdd()?actions(primary('add',data.shared?'Add X account':'Add X app','x')):'<details><summary>How do I add an X app?</summary><p>Ask your AXO operator to enable the hosted app or configure an authorized private deployment. Never share credentials from another organization.</p></details>'))}${next}</div>`;
 }
 function setup(p){
  const publishers=own().filter(a=>!a.readOnly);
  const selected=publishers.some(a=>a.key===p.studio?.key);
  const pending=data.apps.some(a=>!a.readOnly&&!own().some(v=>v.key===a.key));
  const add=canAdd()?primary('add-publisher',data.shared?'Connect X account':'Add X app','x'):'';
  const fields=!publishers.length?`<ol class="xsSteps"><li>Authorize the project’s X account.</li><li>Set a holder threshold above ${unit(p.threshold)} ${esc(p.symbol)}.</li><li>Review submissions in your queue.</li></ol>`+
   actions(pending||!add?primary('accounts',pending?'Finish connecting':'Manage accounts','x'):add):
   `<form data-studio-form="configure"><label>Publish as<select name="key" required>${!selected&&(publishers.length>1||p.studio)?'<option value="">Choose an account</option>':''}${publishers.map(a=>`<option value="${esc(a.key)}" ${a.key===p.studio?.key?'selected':''}>@${esc(a.username)}</option>`).join('')}</select></label>
    <label>Contributor threshold · ${esc(p.symbol)}<input name="threshold" required type="text" inputmode="decimal" autocomplete="off" maxlength="80" placeholder="More than ${unit(p.threshold)}" value="${esc(p.studio?.threshold)}">
    <small>Enter a value above the Telegram threshold of ${unit(p.threshold)} ${esc(p.symbol)}. Holders must exceed both.</small></label>${p.studio?'<p class="amber">Changing the account or threshold expires pending drafts.</p>':''}
    ${p.studio&&!selected?'<p class="amber">Select a connected account before saving.</p>':''}
    ${actions('<button type="submit" class="primary">Save settings</button>'+(pending||!add?button('accounts','Manage accounts','x','quiet'):button('add-publisher','Connect another','x','quiet'))+(p.studio?button('disable-review','Turn off','','quiet'):''))}</form>`;
  if(attention==='disable')return card(heading('Turn off submissions?',`Stop submissions for @${p.studio.username} and expire pending drafts.`)+actions(button('settings','Cancel')+button('disable','Turn off now','','xsDanger')));
  return card(heading('Publishing settings · '+p.name,'You approve each post on the project’s X account. Holders can contribute text and an image.')+fields+(p.studio?actions(button('work','Back to desk','back','quiet')):''));
 }
 function requirements(p){
  return card(`<div class="xsSpread"><span class="label mint">Contributor access</span>${p.paused?'<span class="tag demo">Paused</span>':''}</div>
   ${profile(p.studio.username)}
   <div class="xsAmount"><small>Hold more than</small><strong>${unit(p.studio.threshold)} ${esc(p.symbol)}</strong><small>${esc(networks[p.chain]||p.chain)} · Telegram membership required</small></div>
   ${desk?.balance!=null?`<p class="${desk.eligible?'mint':'amber'}">${desk.eligible?'Eligible':'Below the requirement'} · ${unit(desk.balance)} ${esc(p.symbol)}</p>`:''}
   ${p.managed?actions(button('settings','Edit settings')+button('accounts','Accounts','x','quiet')):''}
   <details><summary>Token details</summary><code>${esc(p.token)}</code></details>`,'xsAccess');
 }
 function compose(p){
  const photo=local.image?`<div class="xsPhoto"><img alt="Selected image" src="${local.image}">${button('remove','Remove image','','small')}</div><label>Image description <small>Optional</small><textarea name="alt" rows="2" maxlength="500" placeholder="Describe the image for people who can’t see it">${esc(local.alt)}</textarea></label>`:'';
  return card(`<div class="xsSpread"><h2>New draft</h2>${button('work','Close','','quiet')}</div>
    <p class="muted">The project manager will decide whether to publish as @${esc(p.studio.username)}. Up to 3 drafts per 24 hours.</p>
    <form data-studio-form="compose"><label>Post text<textarea name="text" required maxlength="840" rows="5" placeholder="What’s new in ${esc(p.name)}?">${esc(local.text)}</textarea></label>
    <div class="xsSpread"><input type="file" name="file" hidden accept="image/jpeg,image/png">${button('photo',local.image?'Change image':'Add image','image','small')}<span class="xsCount" aria-live="polite"></span></div>
    ${photo||'<small>Still PNG or JPEG · 12 MB max · resized before upload</small>'}
    ${actions('<button class="primary" type="submit">Review draft '+icon('arrow')+'</button>')}</form>`);
 }
 function review(p){
  const r=preview,isNew=!r.id,pending=r.status==='pending',approve=p.managed&&pending&&!p.paused&&r.username===p.studio.username;
  const prompt=isNew?'Only the project manager can publish. Sending this draft queues it for review.':
   approve?'Publishing sends this exact text and image to the public X account.':'';
  return card(`<div class="xsSpread"><span class="label mint">${isNew?'Review your draft':esc(labels[r.status])+' · '+esc(r.author)}</span>
    ${button(isNew?'compose':'work',isNew?'Edit':'Back','back','quiet')}</div>
   <div class="xsPost">${profile(r.username)}<p>${esc(r.text)}</p>
    ${r.image?`<img src="${esc(r.image)}" alt="${esc(r.alt)}">${r.alt?`<small>Image description · ${esc(r.alt)}</small>`:''}`:''}</div>
    ${prompt?`<p class="muted">${prompt}</p>`:''}
    ${r.status==='unconfirmed'?'<p class="amber">Check the project’s X timeline before taking further action. No automatic retry.</p>':''}
    ${actions(isNew?primary('submit','Send for approval','arrow'):
     (approve?primary('publish','Publish as @'+r.username,'x'):'')+
     (pending&&p.managed?button('decline','Decline'):'')+
     (pending&&r.mine?button('withdraw','Withdraw'):'')+external(r.url))}
   `);
 }
 function queue(p){
  const pending=desk.drafts.filter(d=>d.status==='pending').length;
  return card(`<div class="xsSpread"><h2>${p.managed?'Review queue':'My drafts'}</h2>${button('desk','Refresh','refresh','small')}</div>
   <p class="muted">${pending} in review · Drafts expire after 48 hours.</p>
   ${desk.eligible&&!p.paused?actions(primary('compose','Write a draft','pencil')):''}
   ${desk.drafts.length?desk.drafts.map(r=>`<button type="button" class="xsEntry" data-studio="open" data-key="${esc(r.id)}">
    <span><span class="xsMeta">${r.image?icon('image'):''}${esc(r.mine?'You':r.author)} · ${esc(date(r.at))}</span>
     <b>${esc(r.text)}</b></span><span class="xsFlag ${r.status==='pending'?'mint':r.status==='unconfirmed'?'amber':''}">${esc(labels[r.status])} ›</span></button>`).join(''):
    '<p class="xsEmpty">No drafts yet.</p>'}`);
 }
 function work(){
  if(!signed())return welcome();
  const aside=art('X Studio','Community stories','Holders write the posts. Project managers review every word and image before publishing.');
  const p=project();
  if(selected&&!p)return `<div class="xsGrid">${card(heading('Project unavailable','This link may have expired. Choose an active project to continue.')+actions(primary('projects','Browse projects','arrow')))}${aside}</div>`;
  if(!data.enabled||!data.raids)return `<div class="xsGrid">${card(heading('Posting is offline','An operator needs to enable Project Raids and X publishing.')+actions(button('accounts','Manage X accounts','x')))}${aside}</div>`;
  if(!data.linked||!p)return `<div class="xsGrid">${card(heading(data.linked?'Set up a project':'Link Telegram',data.linked?'Register a community or select an active project in Projects.':'Use the private verification code in Projects. Return here when Telegram is linked.')+actions(primary('projects','Open Projects','arrow')))}${aside}</div>`;
  const choose=`<label class="xsPicker">Community<select name="project" ${preview||mode==='compose'?'disabled':''}>${data.projects.map(a=>`<option value="${esc(a.id)}" ${a.id===p.id?'selected':''}>${esc(a.name)} · ${esc(a.symbol)}${a.managed?' · Manager':''}</option>`).join('')}</select></label>`;
  if(!p.studio||mode==='settings')return choose+`<div class="xsGrid">${p.managed?setup(p):card(heading('Submissions are closed','Choose a different project or wait for the manager to enable publishing.'))}${aside}</div>`;
  const content=preview?review(p):mode==='compose'?compose(p):desk?queue(p):
   card(heading(p.managed?'Review community drafts':'Write for '+p.name,p.managed?'Open the queue to review posts and make the final call.':'Check your Telegram membership and token balance to submit a draft. Managers review each post before it goes live.')+
    actions(primary('desk',p.managed?'Open queue':'Check my access',p.managed?'arrow':'shield')));
  return choose+`<div class="xsGrid">${content}${requirements(p)}</div>`;
 }
 function paint(){
  body.innerHTML=data?bar()+(mode==='accounts'?accounts():work()):card(heading('X Studio','Check the connection and reload the studio.')+actions(button('refresh','Reload','refresh')));
  const count=find('.xsCount');
  if(count){count.textContent=weighted(local.text)+' / 280';count.classList.toggle('amber',weighted(local.text)>280);}
 }
 function previewPost(r){
  if(typeof r.image==='string'&&!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(r.image))throw Error('The image could not be verified.');
  preview=r;mode='review';
 }
 async function authorize(key){
  const {url}=await request('/connect',{key});
  const destination=new URL(url);
  if(!['https://x.com','https://twitter.com'].includes(destination.origin)||destination.pathname!=='/i/oauth2/authorize'||destination.username||destination.password)throw Error('X authorization is unavailable.');
  try{
   sessionStorage.removeItem(returnTo);
   if(project()?.managed&&!data.apps.find(a=>a.key===key)?.readOnly)
    sessionStorage.setItem(returnTo,JSON.stringify({id:selected,expires:Date.now()+300000}));
  }catch{}
  location.assign(destination.href);
 }
 async function run(action,key,n){
  const p=project(),id=p?.id;
  if(action==='verify'){await connect();if(n===rev)restart();return;}
  if(action==='projects'){
   if((mode==='compose'||preview&&!preview.id)&&(local.image||local.text.trim())&&!confirm('Discard this unsent draft?'))return 'keep';
   return projects(id||(!signed()?selected:''));
  }
  if(action==='packt')return packt();
  if(action==='refresh'||action==='ready'){
   await load();
   if(action==='ready'&&result)info.textContent=result==='connected'&&signed()&&own().length?'X account connected.':result==='connected'?'Verify the connected wallet to check your X account.':'Couldn’t connect the X account. Check your app and try again.';
   return;
  }
  if(action==='accounts'||action==='work'||action==='settings'){
   if((mode==='compose'||preview&&!preview.id)&&(local.image||local.text.trim())&&!confirm('Discard this unsent draft?'))return 'keep';
   attention='';mode=action;
   if(action!=='work')clear();
   preview=null;local={text:'',image:null,alt:''};return;
  }
  if(action==='authorize')return authorize(key);
  if((action==='add'||action==='add-publisher'&&p?.managed)&&canAdd()){
   mode='accounts';attention=action;return;
  }
  if(action==='copy'){
   const field=find('[name=callback]');
   try{await navigator.clipboard.writeText(field.value);info.textContent='Callback URL copied.';}
   catch{throw Error('Select the callback URL and copy it manually.');}
   return 'keep';
  }
  if(action==='add-app'&&canAdd()){
   const fields=find('form[data-studio-form=add]').elements;
   const params={label:fields.label.value.trim(),userId:fields.userId.value.trim(),readOnly:fields.scope.value!=='publish'};
   const open=attention==='add-publisher'&&p?.managed;
   const shared=data.shared===true;
   if(shared&&!params.userId.startsWith('@')&&!/^\d+$/.test(params.userId))params.userId='@'+params.userId;
   if(!shared){
    if(!canOwn())throw Error('Use an approved private deployment to configure your X app.');
    params.clientId=fields.clientId.value.trim();params.clientSecret=fields.clientSecret.value.trim();fields.clientSecret.value='';
   }
   let added;
   try{added=await request('/add-app',params);}
   catch{throw Error(shared?'Couldn’t add the account. Check the handle or ID and try again.':'Couldn’t save this X app. Check your account ID and OAuth settings, then re-enter the secret.');}
   clear();data=null;await load();
   if(open){
    paint();
    return authorize(added.key);
   }
   info.textContent=(shared?'Account saved.':'X app saved.')+' Choose Connect on X to authorize the account.';return;
  }
  if(action==='remove-review'){attention='remove:'+key;return;}
  if(action==='remove-app'&&attention==='remove:'+key){
   await request('/remove-app',{key});clear();data=null;await load();info.textContent='X app removed.';return;
  }
  if(action==='unlink'){attention='unlink:'+key;return;}
  if(action==='disconnect'){
   const account=own().find(a=>a.key===key);
   if(!account||attention!=='unlink:'+key)return;
   await request('/disconnect',{key,userId:account.userId});clear();data=null;await load();info.textContent='X account disconnected from AXO.';return;
  }
  if(action==='select'){clear();selected=key;choose(key);mode='work';return;}
  if(action==='disable-review'){attention='disable';return;}
  if(action==='disable'||action==='configure'){
   if(action==='disable'&&attention!=='disable')return;
   const body={id};
   if(action==='configure'){
    body.key=find('[name=key]').value;body.threshold=find('[name=threshold]').value.trim();
    if(!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(body.threshold))throw Error('Use a decimal amount without commas.');
   }
   await request('/'+action,body);mode='work';clear();data=null;await load();
   info.textContent=action==='disable'?'Submissions are off.':'Publishing settings saved.';return;
  }
  if(action==='desk'){mode='work';desk=await request('/desk',{id});return;}
  if(action==='compose'){preview=null;mode='compose';return;}
  if(action==='remove'){local.image=null;local.alt='';return;}
  if(action==='file'){const img=await formatImage(key);if(!stale(n)){local.image=img;local.alt='';}return;}
  if(action==='review'){
   const text=local.text.trim().normalize('NFC');
   if(!text||weighted(text)>280)throw Error('Enter a post of 1–280 weighted characters.');
   previewPost({...local,text,username:p.studio.username});return;
  }
  if(action==='open'){
   const r=desk.drafts.find(d=>d.id===key);if(!r)return;
   const image=r.image?(await request('/image',{id,draft:r.id})).image:null;
   if(r.image&&!image)throw Error('Image unavailable. Check the draft again.');
   previewPost({...r,image});return;
  }
  const r=preview;if(!r)return;
  if(!['submit','publish','withdraw','decline'].includes(action))return;
  const isNew=action==='submit',publishing=action==='publish';
  if(isNew?!!r.id:!r.id)return;
  if(publishing&&(!p.managed||r.status!=='pending'||p.paused||p.studio.username!==r.username))return;
  const payload=isNew?{id,username:r.username,threshold:p.studio.threshold,text:r.text,image:r.image,alt:r.alt}:{id,draft:r.id};
  let response;
  try{response=await request('/'+action,payload);}
  catch(e){
   if(stale(n))return;
   if(e.delivery==='not_sent'||e.status&&e.status<500)throw e;
   mode='work';clear();paint();
   throw Error(publishing?'Publication could not be confirmed. Check X and the queue before taking further action.':'Couldn’t confirm the change. Check your queue first.');
  }
  clear();mode='work';paint();
  info.textContent=publishing?(response.status==='posted'?'Published on X.':'Check X before taking further action. Publication could not be confirmed.'):
   isNew?'Sent to the project manager for approval.':action==='withdraw'?'Draft withdrawn.':'Draft declined.';
  if(publishing&&response.status==='posted')info.insertAdjacentHTML('beforeend',external(response.url));
  desk=await request('/desk',{id});
 }
 function disable(flag){
  body.inert=flag;body.setAttribute('aria-busy',String(flag));
 }
 async function act(action,key){
  if(busy||life.signal.aborted)return;
  if(action==='photo'){find('[name=file]').click();return;}
  const n=rev;busy=true;disable(true);err.textContent='';
  const msg={desk:'Checking your access…',authorize:'Opening X…',publish:'Sending to X…',submit:'Sending draft…',file:'Preparing image…',ready:'Opening Studio…'};
  info.textContent=msg[action]||'';
  try{
   if(await run(action,key,n)==='keep')return;
   if(stale(n))return;
   if(info.textContent===msg[action])info.textContent='';
   paint();
  }catch(e){
   if(stale(n))return;
   if(info.textContent===msg[action])info.textContent='';
   if(e.status===401){clear();data=null;mode='work';}
   if(!data)paint();
   if(action==='file'&&find('[name=file]'))find('[name=file]').value='';
   err.textContent=e.message||'Try again shortly.';
  }finally{
   if(!stale(n)){
    busy=false;disable(false);
    if(action!=='ready'&&host.getBoundingClientRect().top<-48)host.scrollIntoView({block:'start'});
   }
  }
 }
 function restart(){
  ++rev;busy=false;clear();data=null;owner=wallet();mode=mode==='accounts'?'accounts':'work';body.innerHTML='';void act('refresh');
 }
 on(host,'click',e=>{const el=e.target.closest('button[data-studio]');if(el)void act(el.dataset.studio,el.dataset.key);});
 on(host,'submit',e=>{e.preventDefault();void act(({compose:'review',add:'add-app',configure:'configure'})[e.target.dataset.studioForm]);});
 on(host,'input',e=>{
  if(e.target.name==='text'){
   local.text=e.target.value;
   const used=weighted(local.text),count=find('.xsCount');count.textContent=used+' / 280';count.classList.toggle('amber',used>280);
  }
  if(e.target.name==='alt')local.alt=e.target.value;
 });
 on(host,'change',e=>{
  if(e.target.name==='project')void act('select',e.target.value);
  if(e.target.name==='file'&&e.target.files[0])void act('file',e.target.files[0]);
 });
 on(window,'pagehide',()=>{const f=find('[name=clientSecret]');if(f)f.value='';});
 on(window,'axo:wallet-state',()=>{if(wallet()!==owner)restart();});
 on(window,'axo:holder-access',()=>{if(wallet()!==owner)restart();});
 void act('ready');
 return ()=>{++rev;life.abort();clear();data=null;host.replaceChildren();};
}
