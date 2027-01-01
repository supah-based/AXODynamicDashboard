// Standalone Raids uses the same server-issued, HttpOnly wallet session as
// Streams. Raids keeps no wallet addresses, signatures or session tokens in
// browser storage. The existing Streams Reown client handles wallet pairing.
(()=>{
 'use strict';
 const button=document.getElementById('raidWallet'),status=document.getElementById('raidStatus');
 if(!button||!status)return;
 const valid=value=>typeof value==='string'&&/^0x[0-9a-f]{40}$/i.test(value)?value.toLowerCase():null;
 const injected=typeof window.ethereum?.request==='function'?window.ethereum:null;
 const sheet=document.getElementById('raidWalletSheet'),ui=id=>document.getElementById('rw'+id);
 const short=wallet=>wallet.slice(0,6)+'…'+wallet.slice(-4);
 let kitJob,remote,modalPending=false,modalOpened=false,loading=false;
 let session=null,expiry,epoch=0,signer=null,connecting=null,leaving=null,checking=null;
 window.axoWallet=null;
 window.axoHolderMatches=()=>Boolean(session&&session.expiresAt>Date.now()&&session.wallet===window.axoWallet?.address);
 function say(text){
  status.textContent=text;status.hidden=!text;
 }
 // Only public navigation keys may cross to a different browser. Never
 // forward OAuth results, codes, Telegram parameters, fragments or drafts.
 function carryURL(){
  const u=new URL('/raids/',location.origin),q=new URLSearchParams(location.search);
  const id=k=>/^[\w-]{24}$/.test(q.get(k)||'')?q.get(k):'';
  const tab=q.get('raidTab'),project=['new','pilot'].includes(q.get('projectRaid'))?q.get('projectRaid'):id('projectRaid');
  if(project)u.searchParams.set('projectRaid',project);
  else if(id('round'))u.searchParams.set('round',id('round'));
  else if(['projects','studio','packt','events','polls','raid','hunt','end'].includes(tab)){
   u.searchParams.set('raidTab',tab);
   if(['events','polls','studio'].includes(tab)&&id('communityId'))u.searchParams.set('communityId',id('communityId'));
   if(['events','polls'].includes(tab)&&id('activity'))u.searchParams.set('activity',id('activity'));
  }
  return u;
 }
 function tip(message=''){
  ui('Message').hidden=!message;ui('Message').textContent=message;
 }
 function options(){
  const u=carryURL(),setup=u.searchParams.get('projectRaid')==='new';
  ui('Info').textContent=remote?'Confirm this account and approve the AXO sign-in message in your wallet.':
   setup?'Choose the wallet that will own your project’s AXO lock. You can check setup before locking.':
   'Use the wallet that holds your community’s token. You’ll approve a sign-in message next.';
  ui('Title').textContent=remote?'Verify your wallet':'Connect wallet';
  ui('Sign').hidden=!remote;
  ui('Address').textContent=remote?short(remote.address):'';
  ui('Label').textContent=loading?'Opening wallets…':remote?'Manage wallet':'WalletConnect';
  ui('Connect').disabled=loading;
  ui('Sign').disabled=loading;
  ui('Open').href=u.href;ui('Url').value=u.href;
  if(u.origin==='https://streams.axo.vision'){
   ui('Meta').href='https://link.metamask.io/dapp/'+u.host+u.pathname+u.search;
   ui('Meta').hidden=false;
  }
 }
 function showOptions(){
  if(session||connecting||leaving||sheet.open)return;
  tip();ui('Url').hidden=true;options();sheet.showModal();
 }
 function pair({account,provider:next,connected}){
  const address=valid(account?.address);
  if(connected&&address&&typeof next?.request==='function'){
   const changed=remote?.address!==address||remote?.provider!==next;
   remote={address,provider:next};
   if(!injected&&changed){
    switched([address]);
    if(session){
     if(window.axoWallet?.provider)publish(session);
     void attach(session);
    }
   }
  }else if(remote){
   remote=null;
   if(!injected){
    if(account?.isConnected===false)switched([]);
    else if(session)publish(session);
   }
  }
  if(sheet.open)options();
 }
 function hasPairing(){
  if(window.AxoReown?.hasPersistedSession)return window.AxoReown.hasPersistedSession();
  // Match axo-reown-entry.js without reading wallet or session data.
  try{
   for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i)||'';
    if(key==='@appkit/eip155:connected_connector_id'||key.startsWith('wc@2:client:')&&key.includes('//session'))return true;
   }
  }catch{}
  return false;
 }
 // Load the existing WalletConnect client only on demand. A provider
 // callback can display an account, but can never trigger a signature.
 function loadKit(){
  if(kitJob)return kitJob;
  kitJob=(async()=>{
   if(!window.AxoReown)await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='/reown.js';script.async=true;script.onload=resolve;
    script.onerror=()=>{script.remove();reject(Error('Wallet client unavailable'));};
    document.head.append(script);
   });
   const kit=await window.AxoReown.init();
   await window.AxoReown.subscribe(pair);
   kit.subscribeState(state=>{
    if(!modalPending)return;
    if(state.open)modalOpened=true;
    if(!modalOpened||state.open!==false)return;
    modalPending=false;showOptions();
   });
   return kit;
  })().catch(e=>{kitJob=null;throw e;});
  return kitJob;
 }
 async function chooseWallet(){
  if(loading||session)return;
  const manage=!!remote;
  loading=true;tip();options();
  try{
   const kit=await loadKit();
   if(!sheet.open||session||remote&&!manage)return;
   sheet.close();modalPending=true;modalOpened=false;
   await window.AxoReown.open(manage?'Account':'Connect');
   if(modalPending&&kit.getState().open===false){modalPending=false;showOptions();}
  }catch{
   if(!sheet.open&&!modalPending)return;
   modalPending=false;showOptions();
   tip('WalletConnect is unavailable. Try again or open this link in your wallet browser.');
  }finally{loading=false;if(sheet.open)options();}
 }
 ui('Connect').addEventListener('click',chooseWallet);
 ui('Close').addEventListener('click',()=>sheet.close());
 ui('Copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(ui('Url').value);tip('Link copied. Paste it into your wallet browser.');}
  catch{ui('Url').hidden=false;ui('Url').select();tip('Select and copy the link below.');}
 });
 ui('Sign').addEventListener('click',()=>{
  if(!remote||loading||connecting||leaving||session)return;
  sheet.close();void signIn(remote.address);
 });
 sheet.addEventListener('keydown',e=>e.stopPropagation());
 function paint(){
  const address=session?.wallet;
  button.disabled=!!(connecting||leaving);
  button.setAttribute('aria-busy',String(button.disabled));
  button.textContent=leaving?'Disconnecting…':connecting?'Connecting…':address?address.slice(0,6)+'…'+address.slice(-4)+' · Disconnect':'Connect wallet';
  button.title=address?'Disconnect '+address+' from AXO on this browser':'Sign in to AXO using your wallet';
 }
 function publish(next,provider=null){
  clearTimeout(expiry);
  const old=session?.wallet,oldProvider=window.axoWallet?.provider;
  // An outstanding provider read must never revive a revoked session.
  if(old&&old!==next?.wallet)++epoch;
  session=next;
  if(next){modalPending=false;if(sheet.open)sheet.close();}
  if(!next)window.axoWallet=null;
  else if(old!==next.wallet||oldProvider!==provider)window.axoWallet={kind:'evm',address:next.wallet,provider};
  if(next)expiry=setTimeout(()=>{
   publish(null);say('Your AXO session expired. Connect again to continue.');
  },Math.max(0,next.expiresAt-Date.now()));
  paint();
  if(old!==next?.wallet||oldProvider!==window.axoWallet?.provider)window.dispatchEvent(new Event('axo:wallet-state'));
  if(old!==next?.wallet)window.dispatchEvent(new Event('axo:holder-access'));
 }
 async function auth(route,body){
  const res=await fetch('/api/auth/'+route,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(18000),
   ...(body?{method:'POST',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify(body)}:{})});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'AXO wallet verification is unavailable.');
  return data;
 }
 function verified(data){
  const wallet=valid(data.wallet);
  if(data.authenticated!==true||!wallet||!Number.isFinite(data.expiresAt)||data.expiresAt<=Date.now())
   throw Error('Wallet verification expired. Connect again.');
  return {wallet,expiresAt:data.expiresAt};
 }
 function logout(message){
  if(leaving)return leaving;
  ++epoch;publish(null);
  leaving=auth('logout',{}).then(()=>say(message),()=>say('AXO could not confirm sign-out. Reload this page and try again.'))
   .finally(()=>{leaving=null;paint();});
  paint();return leaving;
 }
 // An authenticated cookie permits viewing a room. Only bind a provider
 // after it independently reports the same selected account as the cookie.
 async function attach(owner,requestAccess=false){
  const stamp=epoch,provider=injected||remote?.provider;
  let accounts;
  try{
   if(provider)accounts=await provider.request({method:requestAccess?'eth_requestAccounts':'eth_accounts'});
  }catch{}
  if(stamp!==epoch||provider!==(injected||remote?.provider)||owner.expiresAt<=Date.now())return false;
  if((accounts?.length&&valid(accounts[0])!==owner.wallet)||(!injected&&remote&&remote.address!==owner.wallet)){
   await logout('Wallet changed. Connect again to verify the new address.');return false;
  }
  const match=!!provider&&Array.isArray(accounts)&&accounts.length>0;
  publish(owner,match?provider:null);
  say(!match&&requestAccess?'Grant access to the signed wallet and try again.':'');
  return match;
 }
 async function restore(){
  if(connecting||leaving||checking)return;
  const stamp=epoch;
  checking=auth('status');
  try{
   const data=await checking;
   if(stamp!==epoch)return;
   if(!data.authenticated){publish(null);return;}
   const owner=verified(data);
   // A previous Streams wallet may have signed with WalletConnect. The
   // signed cookie also works here without an injected extension.
   await attach(owner);
   if(stamp===epoch&&session&&!injected&&!remote&&hasPairing()){
    // Re-use a browser session signed in Streams. Restore subscriptions
    // if the wallet client is available, without opening a chooser.
    void loadKit().catch(()=>{});
   }
  }catch{
   if(stamp===epoch){publish(null);say('Could not check the AXO session. Connect to try again.');}
  }finally{checking=null;}
 }
 async function verify(expected){
  const stamp=++epoch,provider=expected?remote?.provider:injected;
  let verifying=false;
  try{
   say('Select your EVM wallet.');
   const [address]=await provider.request({method:expected?'eth_accounts':'eth_requestAccounts'});
   signer=valid(address);
   if(!signer)throw Error('Choose an EVM account to continue.');
   if(expected&&(signer!==expected||remote?.address!==expected||provider!==remote.provider))
    throw Error('Wallet changed. Check the selected account and reconnect.');
   const chainId=Number(await provider.request({method:'eth_chainId'}));
   const confirm=async()=>{
    const [accounts,chain]=await Promise.all([provider.request({method:'eth_accounts'}),provider.request({method:'eth_chainId'})]);
    if(stamp!==epoch||valid(accounts[0])!==signer||Number(chain)!==chainId||
     expected&&(remote?.address!==expected||remote.provider!==provider))
     throw Error('Wallet changed. Reconnect and verify the new account.');
   };
   const {message}=await auth('challenge',{address,chainId});
   await confirm();
   say('Approve the AXO sign-in message in your wallet.');
   const hex='0x'+Array.from(new TextEncoder().encode(message),v=>v.toString(16).padStart(2,'0')).join('');
   const signature=await provider.request({method:'personal_sign',params:[hex,address]});
   await confirm();
   say('Verifying your wallet…');
   verifying=true;
   const owner=verified(await auth('verify',{message,signature}));
   await confirm();
   if(owner.wallet!==signer)throw Error('Wallet verification did not match. Connect again.');
   publish(owner,provider);say('');return true;
  }catch(error){
   const message=error.code===4001?'Sign-in cancelled. You can continue browsing.':
    error.name==='TimeoutError'?'Wallet verification timed out. Connect again.':error.message||'Sign-in failed. Connect again.';
   // Verification can rotate the cookie even if the account changed
   // while the request was in flight. Revoke that session before retry.
   if(verifying)await logout(message);
   else say(message);
   return false;
  }finally{signer=null;}
 }
 function signIn(expected){
  connecting=verify(expected).finally(()=>{connecting=null;paint();});
  paint();return connecting;
 }
 window.axoHolderSignIn=()=>{
  if(connecting)return connecting;
  if(leaving)return Promise.resolve(false);
  if(window.axoHolderMatches())return Promise.resolve(true);
  if(!injected){showOptions();return Promise.resolve(false);}
  return signIn();
 };
 // User-initiated recovery for a cookie restored without its wallet. A
 // successful pairing only restores the provider. Never resume a payment.
 window.axoRaidReconnect=async()=>{
  if(loading||connecting||leaving)return false;
  if(!window.axoHolderMatches()){say('Sign in again to reconnect your wallet.');return false;}
  if(injected)return attach(session,true);
  const stamp=epoch;
  loading=true;
  try{
   await loadKit();
   if(stamp!==epoch||!window.axoHolderMatches())return false;
   if(remote&&await attach(session))return true;
   if(stamp!==epoch||!window.axoHolderMatches())return false;
   await window.AxoReown.open(remote?'Account':'Connect');
   return window.axoHolderMatches()&&!!window.axoWallet.provider;
  }catch{
   say('WalletConnect is unavailable. Reconnect in your wallet browser.');
   return false;
  }finally{loading=false;}
 };
 function switched(accounts){
  const current=valid(accounts?.[0]);
  if(signer&&signer!==current)++epoch;
  if(session&&session.wallet!==current)void logout('Wallet changed. Connect again to continue.');
 }
 injected?.on?.('accountsChanged',switched);
 injected?.on?.('disconnect',()=>switched([]));
 injected?.on?.('chainChanged',()=>{if(signer)++epoch;});
 button.addEventListener('click',()=>{if(session)void logout('Wallet disconnected.');else void window.axoHolderSignIn();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void restore();});
 window.addEventListener('pageshow',e=>{if(e.persisted)void restore();});
 paint();void restore();
})();
