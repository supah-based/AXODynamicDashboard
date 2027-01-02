// Real Markets renderer, synthetic pools and no provider, wallet or trade requests.
import assert from 'node:assert/strict';
import {runtimeDependency} from './axo-runtime.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import D from './axo-trading-desk-model.cjs';

const {chromium}=runtimeDependency('playwright');
const address=i=>'0x'+String(i).repeat(40);
const stamp=Date.now()-40000;
const projects=D.CHAIN_IDS.map((chain,i)=>({
 chain,address:chain==='solana'?'S'.repeat(44):address(i+1),pair:chain==='solana'?'T'.repeat(44):address(i+2),
 symbol:['RISE','DROP','FLAT','MISSING','DATED'][i],name:'Fixture '+chain,dex:'Fixture',provider:'GeckoTerminal',
 price:.025,liquidity:120000,marketCap:800000,volume1:85000,volume5:20000,volume24:900000,
 seenAt:i===4?stamp-160000:stamp,createdAt:stamp-7200000,change24:13,changes:{m5:2,h1:[6,-8,0,null,72][i],h24:13},
 transactions:{m5:{buys:32,sells:15},h1:{buys:102,sells:64},h24:{buys:812,sells:476}}
}));
const book=createSignalBook(),desk=createTradingDesk({getPools:()=>projects,signalBook:book});
await book.observe(desk.snapshot(),projects);
const sample=structuredClone(desk.snapshot());
sample.signals.live=[];
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'});
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(30000);
const url='http://127.0.0.1:43187',errors=[];
page.on('pageerror',err=>errors.push(err.message));
try{
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.origin!==url)return r.abort();
  if(path==='/api/trading-desk')return r.fulfill({json:sample});
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(r.request().method()!=='GET')return r.abort();
  return r.continue();
 });
 await page.goto(url+'/?view=compact-intel',{waitUntil:'domcontentloaded'});
 const box=page.locator('.mq-market .mq-readout'),focus=box.locator('.mq-spot'),moves=box.locator('.mq-breadth');
 await box.waitFor();
 assert.equal(await focus.getAttribute('data-desk-project'),D.poolKey(projects[1]));
 await page.evaluate(()=>{axoOpenProjectStream=p=>{window.inspectedKey=AxoTradingDesk.poolKey(p);};});
 await focus.click();
 assert.equal(await page.evaluate(()=>window.inspectedKey),D.poolKey(projects[1]));
 assert.match(await moves.innerText(),/1 up\s+1 down\s+1 flat\s+2 n\/a/);
 await page.locator('[data-mq-mode="movers"]').click();
 assert.equal(await focus.getAttribute('data-desk-project'),D.poolKey(projects[0]));
 assert.match(await moves.innerText(),/1 up\s+0 down/);
 await page.locator('[data-mq-mode="active"]').click();
 for(const width of [1440,1024,760,390,320]){
  await page.setViewportSize({width,height:820});
  await page.waitForTimeout(140);
  const fit=await box.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,height:el.offsetHeight}));
  assert(fit.width+1>=fit.scroll&&fit.height<=(fit.width>680?76:108),JSON.stringify({width,fit}));
 }
 await page.evaluate(()=>{
  const sample=axoDeskSnapshot().sample,p=sample.rows.find(r=>r.project.symbol==='RISE').project;
  sample.signals.lastScan=Date.now();
  sample.signals.live=[{...p,key:AxoTradingDesk.poolKey(p),observedAt:p.seenAt,expiresAt:Date.now()+1400,
   conviction:64,stats:{1:{penalty:0}},pattern:'strength',stage:'watch',blockers:['Check the exit']}];
  axoDeskShowPage('markets');
 });
 assert.match(await focus.innerText(),/RISE/);
 assert.match(await focus.innerText(),/Check the exit/);
 await focus.focus();
 await focus.getByText('Dated · refresh',{exact:false}).waitFor();
 assert(await focus.evaluate(el=>document.activeElement===el));
 await page.evaluate(()=>{
  const sample=axoDeskSnapshot().sample;
  for(const row of sample.rows)row.promoted=true;
  axoDeskShowPage('markets');
 });
 assert.equal(await focus.count(),0);
 assert.match(await box.innerText(),/No standout move/);
 assert.deepEqual(errors,[]);
 console.log('Market readout passed · scoped fresh moves, missing and flat counts, signals, expiry, promotion exclusion and 320–1440 px layout.');
}finally{await browser.close();}
