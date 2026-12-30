// The wallet authenticates play. Telegram uses the existing Raid Room session.
// X is a separate, optional read-only account link.
const $=id=>document.getElementById(id);
const embed=parent!==window;
const walletIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7l13-4v4M3 7h17v14H3zM20 12h-6v4h6"/></svg>';
const tgIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M2 10L21 3l-3 18-8-6 7-8-9 7z"/></svg>';
const xIcon='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h5l13 18h-5zM21 3l-8 9M3 21l8-9"/></svg>';
async function call(path,payload){
 const r=await fetch('/api/'+path,{method:payload?'POST':'GET',headers:{'x-axo-request':'1','Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(18000),body:payload?JSON.stringify(payload):undefined});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Connection unavailable.');return data;
}
const short=a=>a.slice(0,6)+'…'+a.slice(-4);
export function createAccess(state,refresh,notice){
 const popup=document.createElement('dialog');
 popup.id='access';popup.setAttribute('aria-labelledby','accessTitle');document.body.append(popup);
 let tg,loading;
 function account(){
  const {owner,x}=state();
  $('account').innerHTML='<div class="playerID"><button data-link="accounts" title="Telegram community" aria-label="Telegram community" class="'+(tg?.me?'connected':'')+'">'+tgIcon+'</button><button data-link="accounts" title="X account" aria-label="X account" class="'+(x?.handle?'connected':'')+'">'+xIcon+'</button><button class="idTag" data-link="accounts">'+walletIcon+(owner?short(owner):'Connect')+'</button></div>';
 }
 function paint(){
  const {owner,x}=state();
  const wallet=owner?short(owner):'Play privately with friends';
  const btn=(key,t)=>'<button data-connect="'+key+'">'+t+'</button>';
  popup.innerHTML='<div class="accessHead"><div><small>AXO Pet</small><h2 id="accessTitle">Player connections</h2></div>'+btn('close','Close')+'</div>'+
  '<p>Practice as a guest. Sign a wallet message to host, join and save your pet. Social links are optional.</p>'+
  '<div class="accountRow">'+walletIcon+'<div><b>Wallet</b><small>'+wallet+'</small></div>'+btn(owner?'logout':'wallet',owner?'Sign out':'Connect')+'</div>'+
  '<div class="accountRow">'+tgIcon+'<div><b>Telegram</b><small>'+(tg?.me?'Raid Room connected · This browser':tg?.enabled?'Use your AXO community bot':tg?'Community bot offline':'Checking the bot…')+'</small></div>'+(tg?.enabled?btn(tg.me?'tgOut':'tg',tg.me?'Disconnect':'Link'):btn('refresh','Retry'))+'</div>'+
  '<div id="botCode"></div>'+
  '<div class="accountRow">'+xIcon+'<div><b>X</b><small id="xName"></small></div>'+(owner&&x?.handle?btn('unlink','Unlink'):owner&&x?.enabled?btn('x','Link X'):'')+'</div>'+
  '<p class="safety">No posting permissions, token approvals or transfers. Signing out ends the Streams wallet session on this device.</p><div id="response" role="status"></div>';
  $('xName').textContent=x?.handle?'@'+x.handle:x?.enabled?owner?'Read-only profile':'Connect a wallet first':'X linking offline';
 }
 async function telegram(){
  if(!loading)loading=call('raids/state').catch(()=>({enabled:false})).finally(()=>{loading=null;});
  tg=await loading;account();
 }
 async function open(){
  paint();if(!popup.open)popup.showModal();
  if(!tg){await telegram();if(popup.open)paint();}
 }
 async function login(){
  if(embed&&typeof parent.axoHolderSignIn==='function')await parent.axoHolderSignIn();
  else if(window.ethereum?.request){
   const req=(method,params=[])=>window.ethereum.request({method,params});
   const [address]=await req('eth_requestAccounts'),chainId=Number(await req('eth_chainId'));
   const {message}=await call('auth/challenge',{address,chainId});
   const hex='0x'+Array.from(new TextEncoder().encode(message),v=>v.toString(16).padStart(2,'0')).join('');
   const signature=await req('personal_sign',[hex,address]);
   await call('auth/verify',{message,signature});
  }else{
   const dest='/?view=compact-intel&stream=home&room=pet&gameLogin=1'+(/^#(?:invite|rush)=[\w-]{24}$/.test(location.hash)||location.hash==='#log'?location.hash:'#battle');
   window.top.location.href=dest;return;
  }
  await refresh();
  if(!state().owner)throw Error('Sign-in was not completed.');
  popup.close();notice('Connected · '+short(state().owner));
  if(embed&&new URLSearchParams(location.search).has('gameLogin')){
   const hash=parent.location.hash;
   parent.location.replace(/^#(?:rush=[\w-]{24}|log)$/.test(hash)?'/pet/'+hash:'/arena/'+(/^#invite=[\w-]{24}$/.test(hash)?hash:''));
  }
 }
 async function handle(key){
  const owner=state().owner;
  if(key==='close'){popup.close();return;}
  if(key==='wallet')return login();
  if(key==='logout'){await call('auth/logout',{});await refresh();}
  if(key==='tg'){
   const {url}=await call('raids/link',{});
   if(!/^https:\/\/t\.me\/\w+\?start=rr_[\w-]+$/.test(url))throw Error('Unexpected bot link.');
   $('botCode').innerHTML='<a target="_blank" rel="noopener noreferrer">Open AXO bot ↗</a><p>Press Start, then enter the six-digit code here within five minutes.</p><form><input aria-label="Telegram verification code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required><button>Verify</button></form>';
   $('botCode').querySelector('a').href=url;
   $('botCode').querySelector('form').onsubmit=e=>{e.preventDefault();run('verify');};
   return;
  }
  if(key==='verify')await call('raids/verify',{code:$('botCode').querySelector('input').value});
  if(key==='tgOut')await call('raids/logout',{});
  if(['tgOut','verify','refresh'].includes(key))await telegram();
  if(key==='x'){
   const {url}=await call('pet/social',{owner,action:'start'});
   if(new URL(url).origin!=='https://x.com')throw Error('Unexpected provider.');
   window.top.location.href=url;return;
  }
  if(key==='unlink'){await call('pet/social',{owner,action:'unlink'});await refresh();}
  paint();
 }
 let pending=false;
 async function run(key){
  if(pending)return;
  pending=true;popup.setAttribute('aria-busy','true');
  try{await handle(key);}
  catch(e){$('response').textContent=e.code===4001?'Sign-in cancelled.':e.message;}
  finally{pending=false;popup.removeAttribute('aria-busy');}
 }
 popup.addEventListener('click',e=>{const key=e.target.closest('button')?.dataset.connect;if(key)run(key);});
 async function init(){
  const query=new URLSearchParams(location.search);
  if(query.has('state')&&(query.has('code')||query.has('error'))){
   history.replaceState(null,'','/pet/#battle');
   try{
    if(query.has('error'))throw Error('X sign-in cancelled.');
    await call('pet/social',{action:'finish',owner:state().owner,state:query.get('state'),code:query.get('code')});
    await refresh();notice('X account linked.');
   }catch(e){notice(e.message);}
  }
 }
 return {account,open,init};
}
