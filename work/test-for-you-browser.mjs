import assert from 'node:assert/strict';
import {runtimeDependency} from './axo-runtime.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {accessPolicy} from './axo-access.mjs';
import {emptyWorkspace} from './axo-personal-model.mjs';
import D from './axo-trading-desk-model.cjs';
import {policy as telegramPolicy} from './axo-telegram-policy.mjs';

const {chromium}=runtimeDependency('playwright');
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(45000);
const at=Date.now()-40000,hex=n=>'0x'+String(n).padStart(40,'0'),errors=[],policy=accessPolicy();
const projects=Array.from({length:15},(_,i)=>{
 const chain=D.CHAIN_IDS[i%5],sol=chain==='solana',pair=sol?'P'.repeat(43)+'ABC'[i/5]:hex(i+20);
 return {chain,pair,id:chain+':'+pair,address:sol?'Q'.repeat(43)+'ABC'[i/5]:hex(i+1),
  symbol:'TEST'+(i+1),name:'Fixture '+chain,provider:'GeckoTerminal',price:.03,seenAt:at,createdAt:at-(i+1)*12000000,
  change1:3,change24:i%3===2?-24:13,changes:{m5:1,h1:3,h24:i%3===2?-24:13},
  volume5:20000,volume1:85000,volume24:900000,liquidity:120000,marketCap:800000,
  transactions:{m5:{buys:32,sells:15},h1:{buys:102,sells:64},h24:{buys:812,sells:476}}};
});
const sample=createTradingDesk({getPools:()=>projects,signalBook:createSignalBook()}).snapshot();
const reportId='a'.repeat(64),alerted=projects[1],alertProject={chain:alerted.chain,address:alerted.address,pool:alerted.pair};
const alert={id:reportId,chain:alerted.chain,project:alertProject,at,title:'Fixture price move',why:'Review trading volume.',values:['Sample at alert time']};
let projectReads=0,releaseProject;
const delayedProject=new Promise(done=>{releaseProject=done;});
sample.changes=projects.slice(0,3).map((p,i)=>({...p,pool:p.pair,toAt:at,metric:['price','volume24','liquidity'][i],change:[10,55,-12][i]}));
const root='http://127.0.0.1:43187/?view=compact-intel',loc=sel=>page.locator(sel),tab=loc('.sb-tabs [data-desk-page=personal]');
const panel=loc('.fy-desk'),dialog=loc('dialog.fy-settings'),shots=name=>page.screenshot({path:'outputs/axo-flow-'+name+'.png'});
const wallet=hex(71),workspace=emptyWorkspace(),consentOps=[];
let finishInbox;
const pendingInbox=new Promise(done=>{finishInbox=done;});
workspace.preferences.communitySharing=true;
let signed=false,selective=false;
workspace.memory={...workspace.memory,enabled:true,events:[{kind:'inferred',text:'Tool hatchery',at:at-120000}]};
workspace.preferences.dashboard={style:'launch',chains:['arc'],adapt:true,start:true};
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,360));});
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.hostname!=='127.0.0.1')return r.abort();
  if(path==='/api/auth/status')return r.fulfill({json:{authenticated:signed,wallet:signed?wallet:null,tier:policy.tiers[signed?2:0],
   limits:policy.serviceLimits[policy.tiers[signed?2:0].id],features:{ask:signed,voice:signed},resetAt:at+86400000,expiresAt:at+7200000,checkedAt:Date.now(),remaining:{aiRequests:30}}});
  if(path==='/api/telegram/status')return r.fulfill({json:{active:true,channel:'@fixture',community:!selective,...(selective?{policy:telegramPolicy,posted:3,threshold:85,
   paper30d:{1:{positive:5,resolved:9,medianNetPct:1.75,missing:2,pending:1}}}:{})}});
  if(path==='/api/telegram/report')return r.fulfill({json:alert});
  if(path==='/api/signal-inbox'){
   if(r.request().method()==='POST')await pendingInbox;
   return r.fulfill({json:{rows:[{id:'secret',type:'alarm',title:'Private signal',at}]}});
  }
  if(path==='/api/personal-workspace'){
   const data=r.request().method()==='POST'?r.request().postDataJSON():{};
   if(data.value)Object.assign(workspace,data.value);
   if(data.op){
    consentOps.push(data.op);
    if(data.op==='enable-telegram')workspace.preferences.telegramSince=Date.now();
    else if(data.op==='revoke-telegram')delete workspace.preferences.telegramSince;
   }
   return r.fulfill({json:{wallet,revision:1,value:workspace}});
  }
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(path==='/api/trading-desk')return r.fulfill({json:sample});
  if(path==='/api/project'){
   if(u.searchParams.get('pool')===alerted.pair&&u.searchParams.get('address')===alerted.address){
    projectReads++;await delayedProject;
   }
   const q=Object.fromEntries(u.searchParams),pools=projects.filter(p=>p.address===q.address);
   return r.fulfill({json:{project:{chain:q.chain,address:q.address,pool:q.pool},pools,market:{primary:pools[0]},receivedAt:Date.now()}});
  }
  return r.continue();
 });
 await page.goto(root,{waitUntil:'domcontentloaded'});
 await tab.waitFor().catch(async err=>{
  console.log(await page.evaluate(()=>({loaded:typeof window.AxoForYou, model:typeof window.AxoForYouModel,
   sample:window.axoDeskSnapshot?.().sample?.rows?.length,tabs:document.querySelector('.sb-tabs')?.textContent,
   scripts:[...document.scripts].slice(-5).map(s=>s.src),state:document.readyState})));throw err;
 });
 await tab.click();await panel.waitFor();
 assert.equal(await panel.locator('.mq-grid>.mq').count(),10);
 assert.equal(await panel.locator('[data-mq-score]').count(),10);
 assert.equal(await panel.locator('[data-fy-change]').count(),3);
 await panel.locator('[data-fy-style=rebound]').click();
 await panel.locator('[data-fy-settings]').click();
 await dialog.locator('[name=chain][value=base]').check();
 await dialog.locator('[name=start]').check();
 await dialog.locator('[type=submit]').click();
 assert.match(await panel.innerText(),/Prioritizing Base/);
 await page.reload({waitUntil:'domcontentloaded'});await panel.waitFor();
 await page.waitForFunction(()=>document.querySelector('.fy-desk .mq'));
 assert.equal(await panel.locator('[data-fy-style=rebound]').getAttribute('aria-pressed'),'true');
 assert.match(await panel.innerText(),/1h recovery/);
 await shots('for-you');
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900});await page.waitForTimeout(300);
  await panel.evaluate(el=>el.scrollIntoView({block:'start'}));
  if(width===390)await shots('for-you-mobile');
  const fit=el=>el.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1);
  assert(await fit(panel),'Personal grid '+width);
  await panel.locator('[data-fy-settings]').click();
  assert(await fit(dialog),'Preferences '+width);
  if(width===390)await shots('for-you-settings');
  await dialog.locator('[data-fy-cancel]').click();
 }
 await page.setViewportSize({width:1440,height:960});
 signed=true;
 await page.evaluate(async address=>{
  axoWallet={kind:'evm',address,name:'Fixture',chain:'0x2105',provider:{request:async()=>[]}};
  window.dispatchEvent(new Event('axo:wallet-state'));await axoHolderRefresh();
 },wallet);
 await page.waitForFunction(()=>axoPersonal.ready);
 await page.waitForFunction(()=>document.querySelector('[data-fy-style=launch]')?.getAttribute('aria-pressed')==='true');
 assert.match(await panel.innerText(),/Prioritizing Arc/);
 assert.match(await panel.innerText(),/Since your last visit/);
 assert.equal(await panel.locator('.fy-tools button').first().getAttribute('data-fy-tool'),'hatchery');
 await page.evaluate(()=>axoGoStream({type:'profile'}));
 const consent=loc('[data-fy-telegram]').first();
 await consent.waitFor();
 assert(!(await consent.isChecked()));
 await consent.click();
 await page.waitForFunction(()=>!!axoPersonal.value?.preferences.telegramSince);
 assert(await consent.isChecked());
 await consent.click();
 await page.waitForFunction(()=>!axoPersonal.value?.preferences.telegramSince);
 assert.deepEqual(consentOps,['enable-telegram','revoke-telegram']);
 await page.evaluate(()=>axoGoStream({type:'home'}));
 await tab.click();await panel.waitFor();
 await panel.locator('[data-fy-unread]').click();
 await page.waitForFunction(()=>axoStream.type==='inbox'&&!!document.activeElement?.closest('[data-card="stream-data-inbox"]'));
 assert.match(await loc('[data-card="stream-data-inbox"]').innerText(),/Private signal/);
 const saveStarted=page.waitForRequest(r=>r.url().endsWith('/api/signal-inbox')&&r.method()==='POST');
 await page.evaluate(()=>{
  window.lateInbox=intelPrivateUpdate('inbox','/api/signal-inbox',{id:'secret',action:'useful'}).catch(error=>error.message);
 });
 await saveStarted;
 await page.evaluate(()=>{axoWallet=null;window.dispatchEvent(new Event('axo:wallet-state'));});
 await page.waitForFunction(()=>!axoPersonal.owner);
 finishInbox();
 assert.match(await page.evaluate(()=>window.lateInbox),/Wallet changed/);
 assert.equal(await page.evaluate(()=>axoIntel.inbox),null);
 await page.evaluate(()=>axoGoStream({type:'home'}));
 await tab.click();await panel.waitFor();
 assert.doesNotMatch(await panel.innerText(),/Prioritizing Arc/);
 await page.setViewportSize({width:390,height:890});
 selective=true;
 const link=root+'&stream=project&chain=base&address='+projects[1].address+'&pool='+projects[1].pair;
 await page.goto(link+'&report='+reportId,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>axoStream.type==='project'&&axoStream.project.chain==='base');
 const banner=loc('#axo-report-context');
 await banner.waitFor({state:'visible'});
 assert.match(await banner.innerText(),/Fixture price move/);
 assert(await banner.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 assert.equal(await page.evaluate(()=>axoStreamProject),null);
 releaseProject();
 await page.waitForFunction(pair=>axoStreamProject?.pair===pair,alerted.pair);
 assert.equal(projectReads,1);
 assert.equal(await page.evaluate(()=>axoStream.project.pool),projects[1].pair);
 assert.equal(await loc('dialog[open]:has([data-trade-form])').count(),0);
 await page.evaluate(()=>axoGoStream({type:'home'}));
 assert(!(await banner.isVisible()));assert(!new URL(page.url()).searchParams.has('report'));
 alert.project={...alertProject,pool:hex(33)};
 await page.goto(link+'&report='+reportId,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(pair=>axoStreamProject?.pair===pair,alerted.pair);
 assert(!(await banner.isVisible()),'A snapshot from another pool must not appear.');
 await page.evaluate(async address=>{
  axoWallet={kind:'evm',address,name:'Fixture',chain:'0x2105',provider:{request:async()=>[]}};
  window.dispatchEvent(new Event('axo:wallet-state'));await axoHolderRefresh();
 },wallet);
 await page.waitForFunction(()=>axoPersonal.ready);
 await page.evaluate(()=>axoGoStream({type:'profile'}));
 const sharing=loc('.fy-sharing').filter({hasText:'Telegram · Selective alerts'}).first();
 await sharing.waitFor();
 assert.match(await sharing.innerText(),/Up to 40 alerts per 24 hours, at least 15 minutes apart/);
 assert.match(await sharing.innerText(),/Current minimum 85\/100/);
 assert.match(await sharing.innerText(),/5 of 9 positive after 1h/);
 assert.match(await sharing.innerText(),/\$25,000/);
 assert.equal(await sharing.locator('input').count(),0);
 assert(await sharing.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
 assert.deepEqual(errors,[]);
 console.log('PASS For you styles, rings, settings, brief, 3 widths, wallet switch during a save, guest restore, Telegram consent and read-only project links.');
}finally{finishInbox();releaseProject();await browser.close();}
