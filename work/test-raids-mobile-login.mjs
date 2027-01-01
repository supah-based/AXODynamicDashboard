// No real wallet, Telegram, chain or internet calls. All browser requests
// (including the public-looking fixture origin) are intercepted locally.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const host='https://streams.axo.vision',address='0x'+'a'.repeat(40),other='0x'+'b'.repeat(40);
const room='XY053Ja1upMo39IfGP40LHGV';
const read=f=>readFile(new URL(f,import.meta.url));
const html=String(await read('axo-raids.html')).replace(/<script src="(?!\/raids\/login\.js)[^"]+" defer><\/script>/g,'')
 .replace(/<link rel="(?:icon|preload)"[^>]+>/g,'');
const client=String(await read('axo-raids-login.js')),css=String(await read('axo-raids.css'));
const providerFixture='('+function(){
 let account=null,onWallet,onModal,open=false;
 const provider={request:async({method,params})=>{
  window.calls.push(method);
  if(method==='eth_accounts')return [account];
  if(method==='eth_chainId')return '0x1';
  if(method==='personal_sign'&&params[1]===account){
   if(window.rejectSign)throw Object.assign(Error('Rejected'),{code:4001});
   return 'test-signature';
  }
  throw Error('Unexpected request');
 }};
 window.remoteProvider=provider;
 window.pair=(value,next=provider)=>{account=value;onWallet({connected:!!value,account:{isConnected:!!value,address:value},provider:next});};
 window.finish=()=>{open=false;onModal({open});};
 window.AxoReown={
  init:async()=>({subscribeState(fn){onModal=fn;},getState(){return {open};}}),
  subscribe:async fn=>{onWallet=fn;if(window.returnAccount)window.pair(window.returnAccount);},
  open:async view=>{window.calls.push(view);onModal({open:false,loading:true});open=true;onModal({open});}
 };
}.toString()+')();';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:393,height:777},isMobile:true,hasTouch:true,serviceWorkers:'block'});
const errors=[],requests=[],auth=[];
let active=null,unavailable=false,delayed;
page.setDefaultTimeout(4800);
page.on('pageerror',err=>errors.push(err.message));
await page.addInitScript(()=>{
 window.calls=[];
 Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
  if(window.denied)throw Error('Denied');
  window.copied=text;
 }}});
});
await page.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),p=u.pathname;
 requests.push(p);
 if(p==='/raids/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
 if(p==='/raids/login.js')return route.fulfill({contentType:'text/javascript',body:client});
 if(p==='/raids/main.css')return route.fulfill({contentType:'text/css',body:css});
 if(p==='/raids/streams-grotesk.woff2')return route.fulfill({contentType:'font/woff2',body:await read('../outputs/assets/streams-grotesk.woff2')});
 if(p==='/reown.js')return route.fulfill({contentType:'text/javascript',body:unavailable?'window.AxoReown=null;':providerFixture});
 if(p.startsWith('/api/auth/')){
  const action=p.split('/').pop();auth.push(action);
  if(action==='challenge'){
   assert.deepEqual(req.postDataJSON(),{address,chainId:1});
   return route.fulfill({json:{message:'Test ownership'}});
  }
  if(action==='verify'){
   assert.deepEqual(req.postDataJSON(),{message:'Test ownership',signature:'test-signature'});
   if(delayed){delayed.enter();await delayed.finished;}
   active=address;
  }else if(action==='logout')active=null;
  else assert.equal(action,'status');
  return route.fulfill({json:active?{authenticated:true,wallet:active,expiresAt:Date.now()+60000}:{authenticated:false}});
 }
 return route.abort();
});
const q=id=>page.locator('#'+id),sheet=q('raidWalletSheet');
const activate=async()=>{
 await q('raidWallet').click();await sheet.waitFor();
};
const load=async path=>{
 await page.goto(path);
 await page.evaluate(()=>document.fonts.ready);
};
try{
 await load(host+'/raids/?projectRaid=new&code=secret&tgWebAppData=private#token');
 await activate();
 assert.match(await q('rwInfo').innerText(),/lock/);
 assert.equal(await q('rwMeta').getAttribute('href'),'https://link.metamask.io/dapp/streams.axo.vision/raids/?projectRaid=new');
 assert.equal(await q('rwOpen').getAttribute('href'),host+'/raids/?projectRaid=new');
 assert.equal(requests.includes('/reown.js'),false);
 for(const width of [320,390,760,1100]){
  await page.setViewportSize({width,height:width===320?570:820});
  await sheet.evaluate(el=>Promise.all(el.getAnimations().map(anim=>anim.finished)));
  assert(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().bottom<=innerHeight+1&&el.getBoundingClientRect().left>=0));
 }
 await page.setViewportSize({width:390,height:844});
 if(process.env.AXO_CAPTURE_DIR)await page.screenshot({path:process.env.AXO_CAPTURE_DIR+'/raids-mobile-wallet.png'});
 await q('rwCopy').click();assert.equal(await page.evaluate(()=>window.copied),host+'/raids/?projectRaid=new');
 await page.evaluate(()=>window.denied=true);await q('rwCopy').click();
 assert(await q('rwUrl').isVisible());assert.equal(await q('rwUrl').inputValue(),host+'/raids/?projectRaid=new');
 await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
 await load(host+'/raids/?projectRaid='+room+'&return=https://example.com/&invite=anything#secret');await activate();
 assert.equal(await q('rwOpen').getAttribute('href'),host+'/raids/?projectRaid='+room);
 await q('rwConnect').click();await sheet.waitFor({state:'hidden'});
 await page.evaluate(()=>window.finish());await sheet.waitFor();
 assert(await q('rwSign').isHidden());
 await q('rwConnect').click();await sheet.waitFor({state:'hidden'});
 await page.evaluate(a=>{window.pair(a);window.finish();},address);
 await q('rwSign').waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls),['Connect','Connect']);
 assert.deepEqual(auth,['status','status']);
 await page.evaluate(()=>window.rejectSign=true);await q('rwSign').click();
 await page.waitForFunction(()=>document.querySelector('#raidStatus').textContent.includes('cancelled'));
 assert(!await page.evaluate(()=>window.axoHolderMatches()));
 assert.deepEqual(auth.slice(-1),['challenge']);
 await page.evaluate(()=>window.rejectSign=false);await activate();await q('rwSign').click();
 await page.waitForFunction(()=>window.axoHolderMatches());
 assert.deepEqual(auth.slice(-2),['challenge','verify']);
 await page.evaluate(a=>window.pair(a),other);
 await page.waitForFunction(()=>document.querySelector('#raidStatus').textContent.includes('Wallet changed'));
 assert(!await page.evaluate(()=>window.axoHolderMatches()));
 assert.equal(auth.at(-1),'logout');
 // Account change during challenge verification must revoke the issued cookie.
 await page.evaluate(a=>window.pair(a),address);await activate();
 const entered=Promise.withResolvers(),finished=Promise.withResolvers();
 delayed={enter:entered.resolve,finished:finished.promise};
 await q('rwSign').click();await entered.promise;
 await page.evaluate(()=>window.pair(null));finished.resolve();
 await page.waitForFunction(()=>!document.querySelector('#raidWallet').disabled);
 assert.deepEqual(auth.slice(-2),['verify','logout']);
 assert(!await page.evaluate(()=>window.axoHolderMatches()));
 delayed=null;
 unavailable=true;
 await load('http://127.0.0.1:43187/raids/?projectRaid=https%3A%2F%2Fbad.example%2F&foo=private');await activate();
 assert(await q('rwMeta').isHidden());
 assert.equal(await q('rwOpen').getAttribute('href'),'http://127.0.0.1:43187/raids/');
 await q('rwConnect').click();await q('rwMessage').waitFor();
 assert.match(await q('rwMessage').innerText(),/unavailable/);
 unavailable=false;
 await q('rwConnect').click();await sheet.waitFor({state:'hidden'});
 await page.evaluate(()=>window.finish());await sheet.waitFor();
 active=address;
 await page.addInitScript(a=>{localStorage.setItem('@appkit/eip155:connected_connector_id','fixture');window.returnAccount=a;},address);
 await load(host+'/raids/?projectRaid=new');
 await page.waitForFunction(()=>window.axoHolderMatches()&&!!window.remoteProvider&&window.axoWallet.provider===window.remoteProvider);
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts']);
 // A valid cookie survives a missing transport. Reconnect from a separate
 // gesture, then rebind only after the new provider confirms the account.
 await page.evaluate(a=>window.pair(a,null),address);
 assert(await page.evaluate(()=>window.axoHolderMatches()&&!window.axoWallet.provider));
 await page.evaluate(()=>window.axoRaidReconnect());
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts','Connect']);
 await page.evaluate(a=>{window.replacement={request:window.remoteProvider.request};window.pair(a,window.replacement);window.finish();},address);
 await page.waitForFunction(()=>window.axoWallet?.provider===window.replacement);
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts','Connect','eth_accounts']);
 assert(await sheet.isHidden());
 await page.evaluate(()=>window.pair(null));
 await page.waitForFunction(()=>!window.axoHolderMatches()&&!document.querySelector('#raidWallet').disabled);
 // A wallet callback advertising the cookie address cannot bind a provider
 // whose actual selected account is different.
 active=address;
 await load(host+'/raids/?projectRaid=new');
 await page.waitForFunction(()=>!!window.axoWallet?.provider);
 await page.evaluate(([a,b])=>window.pair(a,{request:async()=>[b]}),[address,other]);
 await page.waitForFunction(()=>!window.axoHolderMatches()&&!document.querySelector('#raidWallet').disabled);
 assert.equal(auth.at(-1),'logout');
 // Pending reads must not restore a signed-out cookie after returning to
 // the page from a wallet.
 active=address;
 await load(host+'/raids/?projectRaid=new');
 await page.waitForFunction(()=>!!window.axoWallet?.provider);
 await page.evaluate(a=>window.pair(a,{request:()=>new Promise(resolve=>window.finishRead=()=>resolve([a]))}),address);
 active=null;
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await page.waitForFunction(()=>!window.axoHolderMatches());
 await page.evaluate(()=>window.finishRead());
 assert(!await page.evaluate(()=>window.axoWallet));
 // On an injected browser, account access is requested only on demand.
 active=address;
 await page.addInitScript(a=>{
  let allowed=false;
  const listeners={};
  window.emitAccounts=accounts=>listeners.accountsChanged(accounts);
  window.ethereum={on:(name,fn)=>{listeners[name]=fn;},request:async({method})=>{
   window.calls.push(method);
   if(method==='eth_requestAccounts')allowed=true;
   else if(method!=='eth_accounts')throw Error('Unexpected wallet request');
   return allowed?[a]:[];
  }};
 },address);
 await load(host+'/raids/?projectRaid=new');
 await page.waitForFunction(()=>window.axoHolderMatches());
 assert(await page.evaluate(()=>window.axoWallet.provider===null&&!window.AxoReown));
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts']);
 assert(await page.evaluate(()=>window.axoRaidReconnect()));
 assert(await page.evaluate(()=>window.axoWallet.provider===window.ethereum));
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts','eth_requestAccounts']);
 await page.evaluate(a=>window.emitAccounts([a]),other);
 await page.waitForFunction(()=>!window.axoWallet&&!document.querySelector('#raidWallet').disabled);
 assert.equal(auth.at(-1),'logout');
 assert(!await page.evaluate(()=>window.axoRaidReconnect()));
 assert.deepEqual(await page.evaluate(()=>window.calls),['eth_accounts','eth_requestAccounts']);
 assert.deepEqual(errors,[]);
 console.log('PASS Raids mobile wallet · private handoff links, 320–1100 px, Telegram copy fallback, explicit WalletConnect signing, rejection, switch during verification, logout, recovery and restoration.');
}finally{await browser.close();}
