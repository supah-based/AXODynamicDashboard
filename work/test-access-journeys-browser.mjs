import assert from 'node:assert/strict';
import {runtimeDependency} from './axo-runtime.mjs';
import {accessPolicy} from './axo-access.mjs';
const {chromium}=runtimeDependency('playwright');
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
page.setDefaultTimeout(7500);
page.setDefaultNavigationTimeout(60000);
const address='0x'+'91'.repeat(20),wallet='0x'+'42'.repeat(20),pair='0x'+'36'.repeat(20);
const policy=accessPolicy(),errors=[],reads=[],calls=[];
let slow,release,failed=false,verified=false,remaining={aiRequests:14,voiceSeconds:174};
const stamp=Date.now();
function access(){
 const tier=policy.tiers[verified?1:0];
 return {authenticated:verified,tier,wallet:verified?wallet:null,balance:'1200000',limits:policy.serviceLimits[tier.id],
  features:{ask:verified,voice:verified,customCards:false,projectMonitoring:false},remaining,
  resetAt:stamp+3600000,checkedAt:stamp,expiresAt:stamp+7200000};
}
const locator=s=>page.locator(s);
const shot=async label=>{if(process.env.AXO_UX_SHOTS)await page.screenshot({path:'outputs/axo-flow-'+label+'.png'});};
const noOverflow=async selector=>assert.equal(await locator(selector).evaluate(el=>el.clientWidth+1>=el.scrollWidth),true,selector+' should fit');
page.on('pageerror',err=>errors.push(err.message));
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.hostname!=='127.0.0.1')return r.abort();
  if(path==='/api/ai/status')return r.fulfill({json:{configured:true,liveConfigured:true,maxVoiceSeconds:300}});
  if(path==='/api/auth/status')return r.fulfill(failed?{status:503,json:{error:'No check available'}}:{json:access()});
  if(path==='/api/auth/challenge')return r.fulfill({json:{message:'Test ownership'}});
  if(path==='/api/auth/verify'){verified=true;return r.fulfill({json:access()});}
  if(path==='/api/personal-workspace')return r.fulfill({json:{wallet,revision:0,value:{}}});
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(path.startsWith('/api/ai/')&&r.request().method()==='POST'){calls.push(path);return r.fulfill({status:403,json:{error:'Disabled in fixture'}});}
  if(path==='/api/project'){
   const {chain,address:token,pool}=Object.fromEntries(u.searchParams);
   if(!pool)reads.push(chain);
   if(chain==='arc'&&slow)await slow;
   const p={chain,address:token,pair,id:chain+':'+pair,name:'Sample',symbol:'SMP',liquidity:35200,price:1,seenAt:stamp};
   const pools=chain==='base'?[p,{...p,pair:'0x'+'83'.repeat(32)},p,{...p,chain:'bsc'},{...p,address:wallet},{...p,pair:'bad'}]:
    chain==='robinhood'?[{...p,chain:'base'},{...p,address:wallet}]:
    chain==='solana'?[{...p,address:token.toLowerCase(),pair:'E'.repeat(44)}]:[p];
   return r.fulfill({json:{project:{chain,address:token,pool},market:{status:'available',primary:p},identity:{symbol:'SMP',name:'Sample',links:[]},pools,receivedAt:stamp}});
  }
  return r.continue();
 });
 await page.goto('http://127.0.0.1:43187/?view=compact-intel',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoStreamGuide&&window.axoRecentStreams&&typeof axoHolderRequire==='function'&&axoHolderAccess!==null);
 await page.evaluate(()=>{
  window.micCount=0;window.signCount=0;
  navigator.mediaDevices.getUserMedia=async()=>{++window.micCount;throw new Error('No microphone in this test');};
 });
 const accessPanel=locator('[data-holder-panel]'),voice=locator('#askForm .axo-live-toggle');
 await locator('.ax-skip').focus();await page.keyboard.press('Enter');
 assert.equal(await locator('#board').evaluate(el=>el===document.activeElement),true);
 assert.equal(new URL(page.url()).hash,'');
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.keyboard.press('Control+k');
 await page.getByText('Quick actions',{exact:true}).waitFor();
 await page.setViewportSize({width:320,height:780});
 await noOverflow('.axo-stream-finder');
 await shot('quick');
 await page.setViewportSize({width:390,height:844});
 await locator('[data-quick-view]').filter({hasText:'Find a token'}).click();
 assert.equal(await locator('[data-search-kind="projects"]').getAttribute('aria-pressed'),'true');
 await locator('[data-search-kind="saved"]').click();
 await locator('[data-quick-view]').filter({hasText:'Save this stream'}).click();
 await locator('#axoStreamName').waitFor();
 await page.keyboard.press('Escape');
 await page.keyboard.press('Control+k');
 await locator('#axoFinderQuery').fill('display');
 await locator('[data-finder-index]').filter({hasText:'Display & keyboard'}).click();
 await locator('dialog.ax-preferences[open]').waitFor();
 await page.keyboard.press('Escape');
 await voice.click();
 await accessPanel.waitFor();
 assert.match(await accessPanel.innerText(),/Live voice access/);
 assert.equal(await page.evaluate(()=>window.micCount),0);
 await page.keyboard.press('Escape');
 assert.equal(await voice.evaluate(el=>el===document.activeElement),true);
 await locator('#ask').fill('Compare Base and Arc');
 await locator('#ask').press('Enter');
 await accessPanel.waitFor();
 assert.match(await accessPanel.innerText(),/Your question is still/);
 assert.equal(await locator('[data-holder-connect-sign]').count(),1);
 await shot('guest');
 for(const theme of ['dark','light']){
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:844});
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await noOverflow('html');await noOverflow('.drawer');await noOverflow('.holder-tools');
   assert.equal(await locator('[data-holder-return]').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight),true);
  }
 }
 await page.setViewportSize({width:390,height:844});
 await locator('[data-holder-return]').click();
 assert.equal(await locator('#ask').inputValue(),'Compare Base and Arc');
 assert.equal(await locator('#ask').evaluate(el=>el===document.activeElement),true);
 await locator('#ask').fill('Look up '+address+' on Base');
 await locator('#ask').press('Enter');
 await shot('handoff');
 await locator('[data-holder-find]').click();
 assert.equal(await locator('#axoFinderQuery').inputValue(),address);
 assert.deepEqual(reads,[],'A draft cannot trigger a remote lookup');
 await page.keyboard.press('Escape');
 assert.equal(await locator('#ask').inputValue(),'Look up '+address+' on Base');
 await locator('#ask').fill('Compare Base and Arc');
 await locator('[data-public-find]').click();
 const search=locator('#axoFinderQuery'),finder=locator('.axo-stream-finder');
 assert.equal(await locator('[data-search-kind="projects"]').getAttribute('aria-pressed'),'true');
 await search.fill(address);
 await locator('[data-lookup-chain="base"]').waitFor();
 assert.equal(await locator('[data-lookup-chain]').count(),4);
 assert.deepEqual(reads,[],'Typing should not start a network query');
 await locator('[data-lookup-chain="robinhood"]').click();
 await page.getByText(/No matching pools returned/).waitFor();
 await locator('[data-lookup-chain="arc"]').waitFor();
 slow=new Promise(resolve=>{release=resolve;});
 await locator('[data-lookup-chain="arc"]').click();
 await locator('[data-lookup-chain="base"]').click();
 await page.waitForFunction(()=>document.querySelector('[data-finder-count]').textContent.includes('2 pools on Base'));
 release();
 await page.waitForTimeout(140);
 assert.equal(await locator('[data-finder-index]').count(),2);
 assert.equal(await finder.evaluate(el=>el.open),true);
 await shot('pools');
 await page.setViewportSize({width:320,height:750});await noOverflow('.axo-stream-finder');
 await search.press('Enter');
 assert.equal(await finder.evaluate(el=>el.open),true,'Never auto-select a pool from two matches');
 await locator('[data-finder-index]').last().click();
 await page.waitForFunction(()=>axoStream.type==='project');
 assert.deepEqual(await page.evaluate(()=>axoStream.project),{chain:'base',address,pool:'0x'+'83'.repeat(32)});
 await page.goBack();
 await page.waitForFunction(()=>axoStream.type==='home');
 await locator('[data-public-find]').click();
 await search.fill('B'.repeat(44));
 assert.equal(await locator('[data-lookup-chain]').count(),1);
 await locator('[data-lookup-chain="solana"]').click();
 await page.getByText(/No matching pools returned/).waitFor();
 await search.fill(address);
 await locator('[data-lookup-chain="bsc"]').click();
 await page.waitForFunction(()=>axoStream.type==='project'&&axoStream.chain==='bsc');
 assert.deepEqual(await page.evaluate(()=>axoStream.project),{chain:'bsc',address,pool:pair});
 await page.evaluate(()=>axoGoStream({type:'discovery',discovery:{chains:['base'],liqMin:25000}}));
 await page.evaluate(()=>axoGoStream({type:'news'}));
 await page.keyboard.press('Control+k');
 await locator('[data-quick-view]').first().waitFor();
 await noOverflow('.axo-stream-finder');
 await shot('recent');
 await locator('[data-quick-view]').first().click();
 await page.waitForFunction(()=>axoStream.type==='discovery');
 assert.deepEqual(await page.evaluate(()=>[axoStream.discovery.chains,axoStream.discovery.liqMin]),[['base'],25000]);
 assert.equal(await page.evaluate(()=>window.signCount),0);
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>document.documentElement.dataset.theme='dark');
 failed=true;
 await locator('[data-access-summary]').click();
 await locator('[data-holder-refresh]').waitFor();
 assert.equal(await locator('[data-holder-connect-sign]').count(),0);
 failed=false;
 await locator('[data-holder-refresh]').click();
 await locator('[data-holder-connect-sign]').waitFor();
 await page.keyboard.press('Escape');
 await page.evaluate(wallet=>{
  axoWallet={kind:'evm',address:wallet,reown:true,provider:{request:async({method})=>{
   if(method==='eth_accounts')return [wallet];
   if(method==='eth_chainId')return '0x2105';
   if(method==='personal_sign'){window.signCount++;return '0x'+'1'.repeat(130);}
  }}};
  axoWalletLabel();
 },wallet);
 await locator('#ask').press('Enter');
 await locator('[data-holder-connect-sign]').click();
 await page.getByText('Review question',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.signCount),1);
 assert.equal(await page.evaluate(()=>window.micCount),0);
 assert.deepEqual(calls,[]);
 await shot('holder');
 await locator('.holder-panel details summary').focus();
 await page.keyboard.press('Tab');
 assert.equal(await locator('.holder-panel a').first().evaluate(el=>el===document.activeElement),true);
 assert.ok(await locator('#close').evaluate(el=>el.getBoundingClientRect().top>=0));
 await locator('[data-holder-return]').click();
 assert.equal(await locator('#ask').inputValue(),'Compare Base and Arc');
 assert.equal(await locator('#ask').evaluate(el=>el===document.activeElement),true);
 await page.keyboard.press('Control+k');
 assert.equal(await locator('.ax-find-aid b').innerText(),'Quick actions','Recent history stays out of the signed workspace');
 await search.fill('tier');
 await locator('[data-finder-index]').filter({hasText:'Wallet & AXO access'}).first().click();
 await locator('[data-holder-return]').click();
 remaining={aiRequests:0,voiceSeconds:0};
 await voice.click();
 await page.getByText('Daily voice limit reached').waitFor();
 await page.keyboard.press('Escape');
 await locator('#ask').press('Enter');
 await page.getByText('Daily AI limit reached').waitFor();
 assert.equal(await page.evaluate(()=>window.micCount),0);
 assert.deepEqual(calls,[]);
 await page.keyboard.press('Escape');
 remaining={aiRequests:1,voiceSeconds:60};
 await voice.click();
 await page.waitForFunction(()=>window.micCount===1);
 assert.deepEqual(calls,[],'No provider calls before a microphone is available');
 await page.waitForFunction(()=>!axoLive);
 await page.evaluate(()=>axoHolderPanel());
 assert.match(await accessPanel.innerText(),/1,200,000 AXO/);
 verified=false;
 await page.evaluate(()=>axoHolderRefresh());
 assert.doesNotMatch(await accessPanel.innerText(),/1,200,000 AXO|0x4242|AI requests left/);
 assert.match(await accessPanel.innerText(),/Check AXO holdings/);
 assert.equal(await locator('#close').evaluate(el=>el===document.activeElement),true);
 assert.deepEqual(errors,[]);
 console.log('PASS guest, signed and exhausted access, live click before microphone, draft return, lookup races and exact identities, recent stream navigation and phone fit.');
}finally{release?.();await browser.close();}
