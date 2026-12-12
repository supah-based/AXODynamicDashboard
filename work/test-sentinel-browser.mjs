import assert from 'node:assert/strict';
import {runtimeDependency} from './axo-runtime.mjs';
import {accessPolicy} from './axo-access.mjs';
import {createSentinel} from './axo-sentinel.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {flowSummary} from './axo-wallet-flow.mjs';
import Desk from './axo-trading-desk-model.cjs';

const {chromium}=runtimeDependency('playwright');
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'});
page.setDefaultTimeout(7500);
const address=i=>'0x'+String(i).repeat(40),wallet=address(9),stamp=Date.now()-40000,policy=accessPolicy(),errors=[];
let signed=false;
const projects=Desk.CHAIN_IDS.map((chain,i)=>{
 const pair=chain==='solana'?'T'.repeat(44):address(i+2);
 return {chain,id:chain+':'+pair,pair,address:chain==='solana'?'S'.repeat(44):address(i+1),symbol:['SOLTEST','BASETEST','BNBTEST','RHTEST','ARCTEST'][i],
  name:'Fixture '+chain,dex:'Fixture',provider:'GeckoTerminal',price:.025,liquidity:120000,marketCap:800000,volume1:85000,volume5:20000,volume24:900000,
  seenAt:stamp,createdAt:stamp-7200000,change1:3,change24:13,changes:{m5:2,h1:3,h24:13},
  transactions:{m5:{buys:32,sells:15},h1:{buys:102,sells:64},h24:{buys:812,sells:476}},participants:{m5:{unique:27,buyers:19,sellers:12},h1:{unique:70}}};
});
const p=projects.find(p=>p.chain==='base'),book=createSignalBook(),desk=createTradingDesk({getPools:()=>projects,signalBook:book});
await desk.scan();
assert(desk.snapshot().signals.live.length>=3);
const trades=[7,8,9].map(n=>({chain:'base',address:p.address,pool:p.pair,symbol:p.symbol,tx:'0x'+String(n).repeat(64),at:stamp,
 wallet:address(n),side:'buy',verified:true,early:true,provider:'Test RPC',usd:160*n,amount:9000}));
const service=createSentinel({desk,book,push:{publicKey:'QUJD'},auth:{checkWalletFeature:async()=>true},flow:{view:()=>({...flowSummary(trades,Date.now()),enabled:true})},
 changes:()=>({events:[{kind:'project',metric:'liquidity',symbol:p.symbol,chain:p.chain,address:p.address,pool:p.pair,change:18,toAt:stamp}]})});
const shot=async label=>{if(process.env.AXO_UX_SHOTS)await page.screenshot({path:'outputs/axo-flow-'+label+'.png'});};
const loc=s=>page.locator(s),hub=loc('[data-sx-hub]'),dialog=loc('dialog.sx-dialog');
const tab=key=>hub.locator('[data-sx-page="'+key+'"]');
const submit=dialog.locator('[name=submitPlan]');
const fit=async el=>assert(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),'Screen overflow');
page.on('pageerror',err=>errors.push(err.message));
try{
 await page.addInitScript(()=>{
  // Never register a real push subscription or prompt the operator in this suite.
  window.requests=0;
  const sub={endpoint:'https://fcm.googleapis.com/fcm/send/'+'A'.repeat(60),unsubscribe:async()=>{window.detached=true;}};
  const reg={active:true,pushManager:{getSubscription:async()=>sub}};
  Object.defineProperty(navigator,'serviceWorker',{value:{addEventListener(){},register:async()=>reg,getRegistration:async()=>reg}});
  Object.defineProperty(window,'Notification',{value:{requestPermission:async()=>{window.requests++;return 'granted';}}});
 });
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.hostname!=='127.0.0.1')return r.abort();
  if(path==='/api/auth/status')return r.fulfill({json:{authenticated:signed,wallet:signed?wallet:null,tier:policy.tiers[signed?2:0],
    limits:policy.serviceLimits[policy.tiers[signed?2:0].id],features:{ask:signed,voice:signed,projectMonitoring:signed},
    resetAt:stamp+3600000,expiresAt:stamp+7200000,checkedAt:stamp,remaining:{aiRequests:30,voiceSeconds:174}}});
  if(path==='/api/personal-workspace')return r.fulfill({json:{wallet,revision:0,value:{}}});
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(path==='/api/trading-desk')return r.fulfill({json:desk.snapshot()});
  if(path==='/api/sentinel'){
   const post=r.request().method()==='POST';
   assert(!post||signed);
   if(post||u.search)assert.equal(r.request().headers()['x-axo-owner'],wallet);
   if(post)assert.equal(r.request().headers()['x-axo-request'],'1');
   try{return await r.fulfill({json:post?await service.change(wallet,r.request().postDataJSON()):u.search?await service.view(wallet):service.publicView()});}
   catch(e){return r.fulfill({status:400,json:{error:e.message}});}
  }
  return r.continue();
 });
 await page.goto('http://127.0.0.1:43187/?view=compact-intel',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoSentinel&&window.axoDeskSnapshot?.().sample?.rows?.length);
 assert.deepEqual(errors,[]);
 await loc('[data-sentinel-brief] button').click();
 await hub.waitFor();await hub.getByText('What did I miss?',{exact:true}).waitFor();
 await page.evaluate(()=>scrollTo(0,0));await shot('sentinel-today');
 assert.match(await hub.innerText(),/18.0%/);
 assert.equal(await hub.locator('[data-sx-watch]').count(),3);
 await tab('flow').click();assert.match(await hub.innerText(),/Cluster of buys/);
 await tab('lab').click();assert.match(await hub.innerText(),/Signal outcomes/);
 await hub.locator('[data-sx-hours="6"]').click();
 await tab('watches').click();assert.match(await hub.innerText(),/Sign in/);
 signed=true;
 await page.evaluate(async wallet=>{axoWallet={kind:'evm',address:wallet,reown:true};await axoHolderRefresh();},wallet);
 await page.evaluate(()=>ask('Find early Base projects gaining holders with increasing liquidity'));
 await dialog.waitFor();
 assert.equal(await dialog.locator('[name=chain]').inputValue(),'base');
 assert.equal(await dialog.locator('[name=kind]').inputValue(),'growth');
 await submit.click();await dialog.waitFor({state:'hidden'});
 await hub.locator('[data-sx-pause]').click();await hub.locator('[data-sx-resume]').click();
 assert.equal((await service.view(wallet)).rules.length,1);
 assert.equal(await page.evaluate(()=>window.requests),0);
 await hub.locator('[data-sx-push]').click();
 await hub.locator('[data-sx-mute]').click();
 await hub.getByText('Resume push').waitFor();
 await hub.locator('[data-sx-unpush]').click();
 await page.waitForFunction(()=>window.detached);
 assert.equal(await page.evaluate(()=>window.requests),1);
 await page.evaluate(address=>axoRealtimeDashboard({transcripts:[],realtimeHintPending:true,projectHint:{address,request:'Look up '+('0x'+'7'.repeat(40))+' on Solana'}},'Build a paper plan for Base',new AbortController().signal),p.address);
 await dialog.waitFor();
 assert.equal(await dialog.locator('[name=pool]').inputValue(),Desk.poolKey(p));
 await dialog.locator('[name=targets]').fill('50,20');assert(await submit.isDisabled());
 await dialog.locator('[name=targets]').fill('20,50,100,150,200');assert(await submit.isEnabled());
 await dialog.locator('[data-sx-move]').fill('50');
 assert.match(await dialog.locator('output').innerText(),/2 targets/);
 await shot('sentinel-plan');await submit.click();await dialog.waitFor({state:'hidden'});
 assert.match(await hub.innerText(),/BASETEST/);
 await hub.locator('[data-sx-cancel]').click();await hub.getByText(/Cancelled before entry/).waitFor();
 await page.evaluate(p=>axoOpenProjectStream(p),p);
 await loc('[data-path="sx-watch"]').click();
 assert.equal(await dialog.locator('[name=pool]').inputValue(),Desk.poolKey(p));
 await page.keyboard.press('Escape');
 await loc('[data-path="sx-plan"]').click();
 assert.equal(await dialog.locator('[name=pool]').inputValue(),Desk.poolKey(p));
 await page.keyboard.press('Escape');
 await page.evaluate(()=>AxoSentinel.go('today'));
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:844});
  await page.evaluate(w=>{document.documentElement.dataset.theme=w===320?'light':'dark';layout();},width);
  for(const key of ['today','flow','lab','plans','watches']){
   await tab(key).click();await fit(hub);
   if(key==='flow'&&width===390){await page.evaluate(()=>scrollTo(0,0));await shot('sentinel-mobile');}
  }
  await hub.locator('[data-sx-rule="conviction"]').click();await fit(dialog);await page.keyboard.press('Escape');
 }
 signed=false;
 await page.evaluate(()=>{axoWallet=null;window.dispatchEvent(new Event('axo:wallet-state'));});
 assert.equal(await hub.locator('[data-sx-pause]').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS Sentinel briefing, public research, signed monitor, voice planning, scale-out validation, wallet reset and desktop/mobile fit');
} catch(e){
 console.error(errors.slice(-6),await page.evaluate(()=>({type:axoStream.type,hub:document.querySelector('[data-sx-hub]')?.innerText.slice(0,430),dialog:document.querySelector('.sx-dialog')?.innerText.slice(-250)})));
 await shot('sentinel-debug');throw e;
}finally{await browser.close();}
