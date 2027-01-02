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
page.setDefaultNavigationTimeout(30000);
const address=i=>'0x'+String(i).repeat(40),wallet=address(9),stamp=Date.now()-40000,policy=accessPolicy(),errors=[];
let signed=false;
const projects=Desk.CHAIN_IDS.map((chain,i)=>{
 const pair=chain==='solana'?'T'.repeat(44):address(i+2);
 return {chain,id:chain+':'+pair,pair,address:chain==='solana'?'S'.repeat(44):address(i+1),symbol:['SOLTEST','BASETEST','BNBTEST','RHTEST','ARCTEST'][i],
  name:'Fixture '+chain,dex:'Fixture',provider:'GeckoTerminal',price:.025,liquidity:120000,marketCap:800000,volume1:85000,volume5:20000,volume24:900000,
  seenAt:stamp,createdAt:stamp-7200000,change1:3,change24:13,changes:{m5:2,h1:3,h24:13},
  transactions:{m5:{buys:32,sells:15},h1:{buys:102,sells:64},h24:{buys:812,sells:476}},participants:{m5:{unique:27,buyers:19,sellers:12},h1:{unique:70}}};
});
const p=projects.find(p=>p.chain==='base'),desk=createTradingDesk({getPools:()=>projects,signalBook:createSignalBook()});
// Pin entry checks before any scan. The live-setup cases inject their own signals
// below, so loading the page after the desk cache expires cannot change the fixture.
const fixture=desk.snapshot();
assert.equal(fixture.signals.live.length,0);
assert.ok(fixture.rows.find(row=>row.project.chain==='base')?.entry);
const shot=async label=>{if(process.env.AXO_UX_SHOTS)await page.screenshot({path:'outputs/axo-flow-'+label+'.png'});};
const loc=s=>page.locator(s),hub=loc('[data-sx-hub]'),dialog=loc('dialog.sx-dialog');
const tab=key=>hub.locator('[data-sx-page="'+key+'"]');
const submit=dialog.locator('[name=submitPlan]');
const fit=async el=>assert(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),'Screen overflow');
page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack?.slice(0,480))});
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.hostname!=='127.0.0.1')return r.abort();
  if(path==='/api/auth/status')return r.fulfill({json:{authenticated:signed,wallet:signed?wallet:null,tier:policy.tiers[signed?2:0],
    limits:policy.serviceLimits[policy.tiers[signed?2:0].id],features:{ask:signed,voice:signed,projectMonitoring:signed},
    resetAt:stamp+3600000,expiresAt:stamp+7200000,checkedAt:stamp,remaining:{aiRequests:30,voiceSeconds:174}}});
  if(path==='/api/personal-workspace')return r.fulfill({json:{wallet,revision:0,value:{}}});
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(path==='/api/trading-desk'){
   const sample=structuredClone(fixture);
   for(const [i,row] of sample.rows.entries()){
    row.holders={count:1372*(i+1),at:stamp};
    row.points=[.021,.020,.023,.022,.023,.025].map((v,n)=>[stamp-(5-n)*60000,v]);
   }
   return r.fulfill({json:sample});
  }
  if(path==='/api/trade/receipt'){
   const t=r.request().postDataJSON();assert.equal(t.wallet,wallet);assert.equal(t.chain,'base');
   return r.fulfill({json:{...t,status:'confirmed',paid:t.amountRaw,received:'5000000000',fee:'3000000000000',block:15,checkedAt:Date.now()}});
  }
  return r.continue();
 });
 await page.goto('http://127.0.0.1:43187/?view=compact-intel',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoSentinel&&window.axoDeskSnapshot?.().sample?.rows?.length);
 assert.deepEqual(errors,[]);

 const view=loc('[data-trading-desk]'),grid=view.locator('.mq-market'),cards=grid.locator('.mq-grid>.mq');
 await grid.waitFor();
 await page.waitForTimeout(500);
 await shot('markets');
 assert.equal(await cards.count(),5);
 const base=grid.locator('[data-mq-id^="base:"]');
 const ring=base.locator('[data-mq-score]'),tip=loc('#axo-score-tooltip');
 const checkRings=async()=>{
  assert.equal(await grid.locator('.mq-grid [data-mq-score]').count(),await cards.count());
  const misplaced=await cards.evaluateAll(list=>list.filter(card=>{
   const b=card.querySelector('[data-mq-score]').getBoundingClientRect(),c=card.getBoundingClientRect();
   return b.top<c.top||b.top-c.top>10||c.right-b.right>10||b.right>c.right||b.width<36||
    b.left<card.querySelector('.mq-fav').getBoundingClientRect().right-1||
    card.querySelector('.mq-name').clientWidth<40;
  }).map(c=>c.dataset.mqId));
  assert.deepEqual(misplaced,[]);
 };
 await checkRings();
 for(const card of await cards.all()){
  await fit(card);
  const value=await card.locator('[data-mq-score]').evaluate(button=>{
   const row=axoDeskSnapshot().sample.rows.find(r=>AxoTradingDesk.poolKey(r.project)===button.dataset.mqScore);
   return {actual:button.textContent,expected:String(axoScoreData(row.project).score),arc:button.dataset.axConviction,
    progress:button.querySelector('.ax-ring-fill')?.getAttribute('stroke-dasharray'),expectedArc:String(row.entry.conviction)};
  });
  assert.equal(value.actual,value.expected);
  assert.equal(value.arc,value.expectedArc);
  assert.equal(value.progress,value.arc+' 100');
  assert.deepEqual(await card.locator('[data-mq-service]').evaluateAll(list=>list.map(x=>x.dataset.mqService)),['dex','dextools','gmgn','matcha']);
  assert.equal(await card.locator('[data-mq-trade]').count(),1);
  assert.equal(await card.locator('.mq-changes b').count(),4);
 }
 assert.equal(await base.locator('.mq-rail a').count(),4);
 await ring.hover();await tip.waitFor();
 assert.match(await tip.innerText(),/AXO score[\s\S]*Conviction[\s\S]*Entry checks/);
 assert.match(await ring.getAttribute('aria-label'),/score \d+ out of 100. Conviction \d+ out of 100/);
 assert.equal(await ring.getAttribute('aria-describedby'),'axo-score-tooltip');
 await shot('score-hover');
 await page.mouse.move(0,0);await tip.waitFor({state:'detached'});
 await ring.focus();await tip.waitFor();
 await page.keyboard.press('Escape');await tip.waitFor({state:'detached'});
 await page.keyboard.press('Enter');await tip.waitFor();
 await page.keyboard.press('Tab');await tip.waitFor({state:'detached'});
 assert.equal(await loc('dialog[open]').count(),0);
 const retired=await ring.evaluate(button=>{
  const row=axoDeskSnapshot().sample.rows.find(r=>AxoTradingDesk.poolKey(r.project)===button.dataset.mqScore);
  const saved=row.entry;
  button.focus();
  try{
   row.entry={...saved,expiresAt:Date.now()-1};
   AxoScoreRing.refresh(true);
   return {arc:button.dataset.axConviction,tooltip:document.getElementById('axo-score-tooltip')?.innerText,
    focused:document.activeElement===button};
  }finally{row.entry=saved;AxoScoreRing.refresh(true);}
 });
 assert.equal(retired.arc,'');assert.equal(retired.focused,true);assert.match(retired.tooltip,/No fresh setup/);
 await page.keyboard.press('Escape');
 const readings=await page.evaluate(()=>{
  const sample=axoDeskSnapshot().sample,book=sample.signals,live=book.live,scan=book.lastScan;
  const r=structuredClone(sample.rows.find(r=>r.project.chain==='base')),p=r.project;
  const key=AxoTradingDesk.poolKey(p),signal={...r.entry,key,address:p.address,pool:p.pair,chain:p.chain,pattern:'strength',conviction:86};
  function read(input,row){
   const t=document.createElement('template');t.innerHTML=AxoMarkets.card(input,{row});
   const btn=t.content.querySelector('[data-mq-score]');
   return [btn.textContent,btn.dataset.axConviction,!!btn.querySelector('.ax-ring-fill'),
    btn.querySelector('.ax-ring-track').hasAttribute('stroke-dasharray'),btn.dataset.axBasis];
  }
  try{
   const cases={};
   book.live=[signal];book.lastScan=Date.now()-190000;cases.oldScan=read(p,r);
   book.lastScan=Date.now();cases.live=read(p,r);
   book.live=[{...signal,pool:'0x'+'b'.repeat(40)}];cases.otherPool=read(p,r);
   book.live=[{...signal,provider:'Different'}];cases.provider=read(p,r);
   book.live=[{...signal,expiresAt:Date.now()-1}];cases.expired=read(p,r);
   book.live=[];
   cases.zero=read(p,{...r,entry:{...r.entry,conviction:0}});
   cases.full=read(p,{...r,entry:{...r.entry,conviction:100}});
   cases.stale=read({...p,pair:'0x'+'e'.repeat(40),seenAt:Date.now()-950000},r);
   const saved=axoIntel.dossiers.get(key);
   try{
    axoIntel.dossiers.set(key,{narrative:{verified:true,sources:['Fixture'],at:Date.now(),confirmations:2}});
    cases.withNarrative=read(p,r);
    cases.risk=read(p,{...r,risk:{excluded:true}});
   }finally{if(saved)axoIntel.dossiers.set(key,saved);else axoIntel.dossiers.delete(key);}
   cases.undated=read({...p,address:undefined,pair:undefined,seenAt:null},null);
   cases.otherTime=read(p,{...r,entry:{...r.entry,observedAt:p.seenAt-1}});
   return cases;
  }finally{book.live=live;book.lastScan=scan;}
 });
 assert.deepEqual(readings.live.slice(1),['86',true,false,'Live setup · Steady climb']);
 for(const name of ['otherPool','provider','expired','stale','risk','otherTime','oldScan'])
  assert.deepEqual(readings[name].slice(1,4),['',false,true],name);
 assert.equal(readings.stale[0],'—');
 assert.deepEqual(readings.undated.slice(0,4),['—','',false,true]);
 assert.equal(Number(readings.withNarrative[0]),Number(readings.live[0])+10);
 assert(Number(readings.risk[0])<=19);
 assert.deepEqual(readings.zero.slice(1,4),['0',false,false]);
 assert.deepEqual(readings.full.slice(1,4),['100',true,false]);
 assert.equal(await grid.locator('[data-mq-id^="arc:"] .mq-rail a').count(),2);
 const surfaces=await page.evaluate(input=>{
  const prev=axoStream,watch=axoWatch;
  try{
   const p={...input,provider:'Test',price:1,liquidity:120000,marketCap:800000,volume1:85000,volume24:900000,holders:100,holdersAt:Date.now()};
   axoWatch=[p];axoStream={type:'watchlist'};
   const html={watch:watchOverviewMarkup(),project:axoProjectCard(p),list:axoProjectRow(p),launchpad:lpCompactRow({...p,platformName:'Fixture',phase:'New'})};
   axoStream={type:'discovery'};
   axoRiskCache.set(p.id,{status:'available',address:p.address,chain:p.chain,receivedAt:Date.now(),source:'GoPlus',
    checks:['is_honeypot','cannot_sell_all','owner_change_balance'].map(key=>({key,value:'0'}))});
   html.discovery=axoDiscoveryRows([p],5);
   axoRiskCache.delete(p.id);
   return Object.entries(html).map(([name,value])=>{
    const root=document.createElement('template');root.innerHTML=value;
    const rail=root.content.querySelector('.mq-rail');
    return [name,rail?.querySelector('[data-mq-trade]')?.dataset.mqTrade||value.slice(0,500),
     [...root.content.querySelectorAll('.mq-rail [data-mq-service]')].map(a=>a.dataset.mqService),
     [...root.content.querySelectorAll('.mq .mq-values:not(.mq-more .mq-values) small')].map(n=>n.textContent),
     [...root.content.querySelectorAll('[data-mq-score]')].map(n=>n.dataset.mqScore)];
   });
  }finally{axoStream=prev;axoWatch=watch;}
 },p);
 for(const [name,key,actions,labels,scores] of surfaces){
  assert.equal(key,Desk.poolKey(p),name);
  assert.deepEqual(scores,[key],name);
  assert.deepEqual(actions,['dex','dextools','gmgn','matcha'],name);
  assert.deepEqual(labels,['5m','1h','6h','24h','Mkt cap','Liquidity','Vol 24h','Holders'],name);
 }
 await grid.locator('input').fill('basetest');
 assert.equal(await cards.count(),1);
 await grid.locator('input').fill('');
 await base.locator('[data-mq-trade]').click();
 const trade=loc('dialog[open]:has([data-trade-form])');
 await trade.waitFor();assert.match(await trade.innerText(),/BASETEST/);
 assert.equal(await trade.locator('[name=side]').inputValue(),'buy');
 assert(await trade.locator('[type=submit]').isDisabled());
 await trade.locator('[data-trade-close]').first().click();
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(300);
 await view.evaluate(el=>el.scrollIntoView({block:'start'}));await shot('markets-mobile');
 await fit(view);await fit(grid);await fit(base);
 await checkRings();await ring.click();await tip.waitFor();await fit(tip);await shot('score-mobile');
 await ring.click();await tip.waitFor({state:'detached'});
 await page.setViewportSize({width:320,height:780});await fit(grid);await fit(base);await checkRings();
 await ring.click();await tip.waitFor();
 assert(await tip.evaluate(el=>{const r=el.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight;}));
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:1440,height:940});
 await view.locator('.sb-tabs [data-desk-page=positions]').click();
 const connect=async w=>page.evaluate(addr=>{axoWallet={kind:'evm',address:addr,chain:'0x2105'};window.dispatchEvent(new Event('axo:wallet-state'));},w);
 await connect(wallet);
 await page.evaluate(({p,wallet})=>{
  const q={digest:'a'.repeat(64),request:{chain:'base',fromToken:'0x'+'0'.repeat(40),toToken:p.address,wallet,amountRaw:'10000000000000000',fromDecimals:18,toDecimals:6},
   quote:{action:{fromToken:{symbol:'ETH'},toToken:{symbol:p.symbol}},estimate:{toAmountMin:'4000000000'}}};
  window.AxoPositions.submitted({project:p},q,'0x'+'a'.repeat(64));
 },{p,wallet});
 await view.locator('[data-status="pending"]').waitFor();assert.equal(await view.locator('.mq-holding').count(),0);
 await view.locator('[data-status="confirmed"]').waitFor();
 const holding=view.locator('.mq-holding');
 await holding.waitFor();assert.match(await holding.innerText(),/5,000/);
 assert.equal(await holding.locator('[data-mq-score]').count(),1);
 await page.evaluate(()=>{
  const sample=structuredClone(axoDeskSnapshot().sample),row=sample.rows.find(r=>r.project.chain==='base');
  row.project.seenAt=Date.now();AxoPositions.observe(sample);row.project.seenAt++;row.project.price*=1.2;
  row.project.liquidity*=.6;
  return new Promise(resolve=>setTimeout(()=>{AxoPositions.observe(sample);axoDeskShowPage('positions');resolve();},40));
 });
 assert.match(await view.innerText(),/Liquidity dropped/);
 await shot('positions');
 await holding.locator('[data-pos-sell]').click();await trade.waitFor();
 assert.equal(await trade.locator('[name=side]').inputValue(),'sell');
 await trade.locator('[data-trade-close]').first().click();
 await connect(address(8));assert.equal(await holding.count(),0);
 await connect(wallet);await holding.waitFor();
 await page.setViewportSize({width:360,height:800});await fit(view);await fit(holding);
 await page.reload({waitUntil:'domcontentloaded'});
 await view.locator('.sb-tabs [data-desk-page=positions]').click();await connect(wallet);await holding.waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS five-chain cards, AXO scores, conviction, tooltip, search, mobile, review-only, receipt settlement, alerts, wallet isolation, reload.');
}finally{await browser.close();}
