// Standalone Raids uses the same server-issued, HttpOnly wallet session as
// Streams. No wallet address, signatures or session tokens go into storage.
(()=>{
 'use strict';
 const back=document.getElementById('backStreams');
 try{
  const path=sessionStorage.getItem('axo-raids-return');
  if(back&&path?.startsWith('/?'))back.href=path;
 }catch{}
 const button=document.getElementById('raidWallet'),status=document.getElementById('raidStatus');
 if(!button||!status)return;
 const valid=value=>typeof value==='string'&&/^0x[0-9a-f]{40}$/i.test(value)?value.toLowerCase():null;
 const provider=window.ethereum?.request?window.ethereum:null;
 let session=null,expiry,epoch=0,signer=null,connecting=null,leaving=null,checking=null;
 window.axoWallet=null;
 window.axoHolderMatches=()=>Boolean(session&&session.expiresAt>Date.now()&&session.wallet===window.axoWallet?.address);
 function say(text,link=false){
  status.textContent=text;status.hidden=!text;
  if(link){
   const a=document.createElement('a');
   a.href='/?view=compact-intel';a.textContent='Connect in Streams';
   status.append(' ',a);
  }
 }
 function paint(){
  const address=session?.wallet;
  button.disabled=!!(connecting||leaving);
  button.setAttribute('aria-busy',String(button.disabled));
  button.textContent=leaving?'Disconnecting…':connecting?'Connecting…':address?address.slice(0,6)+'…'+address.slice(-4)+' · Disconnect':'Connect wallet';
  button.title=address?'Disconnect '+address+' from AXO on this browser':'Sign in to AXO using your wallet';
 }
 function publish(next){
  clearTimeout(expiry);
  const old=session?.wallet;
  session=next;
  window.axoWallet=next?{kind:'evm',address:next.wallet,provider}:null;
  if(next)expiry=setTimeout(()=>{
   publish(null);say('Your AXO session expired. Connect again to continue.');
  },Math.max(0,next.expiresAt-Date.now()));
  paint();
  if(old!==next?.wallet){
   window.dispatchEvent(new Event('axo:wallet-state'));
   window.dispatchEvent(new Event('axo:holder-access'));
  }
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
   const accounts=provider?await provider.request({method:'eth_accounts'}):[];
   if(stamp!==epoch)return;
   if(accounts?.length&&valid(accounts[0])!==owner.wallet)return logout('Wallet changed. Connect again to verify the new address.');
   publish(owner);say('');
  }catch{
   if(stamp===epoch){publish(null);say('Could not check the AXO session. Connect to try again.');}
  }finally{checking=null;}
 }
 async function verify(){
  if(!provider){say('Open this page in a wallet browser or connect in Streams and return here.',true);return false;}
  const stamp=++epoch;
  let verifying=false;
  try{
   say('Select your EVM wallet.');
   const [address]=await provider.request({method:'eth_requestAccounts'});
   signer=valid(address);
   if(!signer)throw Error('Choose an EVM account to continue.');
   const chainId=Number(await provider.request({method:'eth_chainId'}));
   const confirm=async()=>{
    const [accounts,chain]=await Promise.all([provider.request({method:'eth_accounts'}),provider.request({method:'eth_chainId'})]);
    if(stamp!==epoch||valid(accounts[0])!==signer||Number(chain)!==chainId)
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
   publish(owner);say('');return true;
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
 window.axoHolderSignIn=()=>{
  if(connecting)return connecting;
  if(leaving)return Promise.resolve(false);
  if(window.axoHolderMatches())return Promise.resolve(true);
  connecting=verify().finally(()=>{connecting=null;paint();});
  paint();return connecting;
 };
 function switched(accounts){
  const current=valid(accounts?.[0]);
  if(signer&&signer!==current)++epoch;
  if(session&&session.wallet!==current)void logout('Wallet changed. Connect again to continue.');
 }
 provider?.on?.('accountsChanged',switched);
 provider?.on?.('disconnect',()=>switched([]));
 provider?.on?.('chainChanged',()=>{if(signer)++epoch;});
 button.addEventListener('click',()=>{if(session)void logout('Wallet disconnected.');else void window.axoHolderSignIn();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void restore();});
 window.addEventListener('pageshow',e=>{if(e.persisted)void restore();});
 paint();void restore();
})();
