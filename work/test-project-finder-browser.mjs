// Real Streams navigation and dialog, with deterministic public market responses.
// Start the local dashboard first. No accounts, signatures, or upstream API keys.
import assert from 'node:assert/strict';
import {runtimeDependency} from './axo-runtime.mjs';
const {chromium}=runtimeDependency('playwright');
const origin='http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1360,height:840},reducedMotion:'reduce',serviceWorkers:'block'});
page.setDefaultTimeout(12500);
page.setDefaultNavigationTimeout(60000);
const errors=[],searches=[],opened=[];
page.on('pageerror',err=>errors.push(err.message));
const ticket='QZ441';
const makeProject=(chain,byte,name)=>({
 id:chain+':0x'+byte.repeat(32),chain,address:'0x'+byte.repeat(20),pair:'0x'+byte.repeat(32),
 symbol:ticket,name,price:.0123,change24:6.25,liquidity:78110,marketCap:1200000,volume24:127000,seenAt:Date.now()
});
const base=makeProject('base','71','First <b data-untrusted>project</b>'),
 rh=makeProject('robinhood','82','Second project');
let finishProject;
const allowProject=new Promise(resolve=>{finishProject=resolve;});
const results=[base,rh,{...base,pair:'0x'+'62'.repeat(20)},{...rh,address:'broken'}];
let releaseOld,oldStarted,failure=true;
const waiting=new Promise(resolve=>{oldStarted=resolve;}),old=new Promise(resolve=>{releaseOld=resolve;});
const dialog=page.locator('.axo-stream-finder'),field=dialog.locator('#axoFinderQuery');
const rows=dialog.locator('[data-project-result]');
const button=page.locator('header .as-search');
const chip=c=>dialog.locator('[data-project-net="'+c+'"]');
const ready=()=>dialog.locator('[data-finder-results]:not([aria-busy=true])').waitFor({state:'attached'});
async function fits(label){
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 const widths=await page.evaluate(()=>{
  const d=document.querySelector('.axo-stream-finder');
  return [document.documentElement,...(d.open?[d,d.querySelector('[data-finder-results]')]:[])].map(e=>[e.clientWidth,e.scrollWidth]);
 });
 for(const [client,scroll] of widths)assert.ok(scroll<=client+1,label+' horizontal overflow '+JSON.stringify(widths));
}
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname;
  if(u.origin!==origin)return r.abort();
  if(path==='/api/events')return r.fulfill({contentType:'text/event-stream',body:'data: {}\n\n'});
  if(path==='/api/search'){
   const q=u.searchParams.get('q'),chain=u.searchParams.get('chain');
   searches.push(Object.fromEntries(u.searchParams));
   if(q==='DelayFixture'){
    oldStarted();
    await old;
    return r.fulfill({json:{items:[makeProject('arc','10','Outdated fixture')]}}).catch(()=>{});
   }
   if(q==='FailFixture'&&failure){failure=false;return r.fulfill({status:503,json:{error:'No data'}});}
   const items=q==='FailFixture'?[{...base,observationStatus:'stale'}]:q===ticket?results:[];
   // Deliberately include a different chain so the browser also guards the selection.
   return r.fulfill({json:{items,source:'Streams',partial:q==='FailFixture',receivedAt:Date.now()}});
  }
  if(path==='/api/project'){
   const {chain,address,pool}=Object.fromEntries(u.searchParams);
   opened.push({chain,address,pool});
   if(address===rh.address)await allowProject;
   return r.fulfill({json:{project:{chain,address,pool},identity:{symbol:rh.symbol,name:rh.name,links:[]},
    market:{status:'available',primary:rh},pools:[base,rh],receivedAt:Date.now()}});
  }
  if(path.startsWith('/api/ai/')&&r.request().method()==='POST'){
   errors.push('Project search called a paid AI endpoint');return r.abort();
  }
  return r.continue();
 });
 await page.goto(origin+'/?view=compact-intel',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoStreamGuide&&document.querySelector('.as-search'),null,{timeout:60000});
 await button.click();
 assert.equal(await dialog.getAttribute('data-scope'),'projects');
 assert.equal(await field.evaluate(e=>document.activeElement===e),true);
 assert.equal(await dialog.locator('[data-project-net]').count(),6);
 assert.equal(await chip('').getAttribute('aria-pressed'),'true');
 await fits('desktop finder');

 // Several changes before one debounce deadline must cost one external lookup.
 await field.evaluate((input,ticker)=>{
  for(let i=1;i<=ticker.length;i++){
   input.value='$'+ticker.slice(0,i);input.dispatchEvent(new Event('input',{bubbles:true}));
  }
 },ticket);
 await ready();
 assert.deepEqual(searches,[{scope:'projects',q:ticket}]);
 assert.equal(await rows.count(),2);
 assert.equal(await rows.locator('[data-untrusted]').count(),0);
 assert.match(await rows.first().innerText(),/First <b data-untrusted>project<\/b>/);
 assert.match(await rows.first().innerText(),/Base/);
 assert.match(await rows.last().innerText(),/Robinhood/);
 await field.press('Enter');
 assert(await dialog.isVisible(),'An ambiguous ticker must never auto-open the first token');
 assert.equal(await rows.first().evaluate(el=>el===document.activeElement),true);

 await field.fill('FailFixture');
 await dialog.locator('[data-project-retry]').click();
 await ready();
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/Saved data/);
 assert.doesNotMatch(await rows.first().innerText(),/24h/);
 await field.fill('DelayFixture');
 await Promise.race([waiting,page.waitForTimeout(6000).then(()=>{throw Error('Delayed search never started');})]);
 await field.fill(ticket);await ready();
 releaseOld();await page.waitForTimeout(100);
 assert.equal(await rows.count(),2);
 assert.doesNotMatch(await dialog.innerText(),/Outdated fixture/);

 for(const width of [390,320]){
  await page.setViewportSize({width,height:780});
  await fits(width+'px finder');
 }
 await chip('robinhood').click();await ready();
 assert.equal(await chip('robinhood').getAttribute('aria-pressed'),'true');
 assert.deepEqual(searches.at(-1),{scope:'projects',q:ticket,chain:'robinhood'});
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/Second project/);
 await fits('filtered finder');
 await rows.first().click();
 await dialog.waitFor({state:'hidden'});
 const preview=page.locator('.as-snapshot');
 await preview.waitFor();
 assert.match(await preview.innerText(),/Second project/);
 assert.match(await preview.innerText(),/Checking exact pool/);
 await fits('320px selected quote');
 finishProject();
 await preview.waitFor({state:'detached'});
 await page.waitForFunction(pair=>axoStream.type==='project'&&axoStreamProject?.pair===pair,rh.pair);
 const target={chain:rh.chain,address:rh.address,pool:rh.pair};
 assert.deepEqual(await page.evaluate(()=>axoStream.project),target);
 assert(opened.some(p=>p.chain===rh.chain&&p.address===rh.address&&p.pool===rh.pair));
 await fits('320px project page');
 await button.click();await field.fill(rh.address);
 await dialog.locator('[data-lookup-chain="robinhood"]').waitFor();
 assert.equal(await dialog.locator('[data-project-net]:visible').count(),0);
 await field.press('Escape');
 await dialog.waitFor({state:'hidden'});
 assert.equal(await button.evaluate(e=>e===document.activeElement),true);
 assert(!searches.some(q=>q.q===rh.address),'A pasted contract waits for an explicit network choice');
 assert.deepEqual(errors,[]);
 console.log('Project finder Chrome passed · debounce, stale and failed lookups, escaped labels, network filters, exact stream and narrow layouts.');
}finally{
 finishProject();releaseOld();
 await browser.close();
}
