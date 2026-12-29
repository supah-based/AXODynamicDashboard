// Real dashboard with a temporary in-page, paper-only book. No orders or wallet calls.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {createTraderLab} from './axo-trader-lab.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'}),errors=[];
 page.setDefaultTimeout(14000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(home+'/?view=compact-intel&stream=paper',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoTrader&&window.axoDeskSnapshot);
 const book=createTraderLab().view(),now=Date.now(),h=3600000;
 book.status='running';book.asOf=now;
 for(const lane of book.lanes){
  const arc=lane.chain==='arc',many=lane.chain==='base';
  const scan={at:now,seen:arc?8:51,fresh:arc?0:50,qualified:many?3:0,
   reason:arc?'Stale or incomplete quote':many?'Entry candidate':'No matching pattern',
   rejections:arc?{'Stale or incomplete quote':8}:{'No matching pattern':many?47:50}};
  book.diagnostics[lane.chain]=scan;lane.scan={...scan,qualified:many?1:0};
 }
 const base=book.lanes.find(l=>l.chain==='base'),arc=book.lanes.find(l=>l.chain==='arc');
 const token={chain:'base',address:'0x'+'b'.repeat(40),pair:'0x'+'2'.repeat(40),provider:'Sample',symbol:'RIFT',debit:3150,basis:3150,entryAt:now-9*h,
  reservedAt:now-h,missingSince:now-8*h,reason:'Timeout',received:0,fees:35};
 Object.assign(base,{realized:-2450,closed:3,wins:2,costs:85,reserved:[token],reserve:3150,recovered:1,recoveryNet:3410,
  recent:[{...token,symbol:'SURF',recoveredAt:now,exitReason:'Timeout',closedAt:now,pnl:260,exitSignalAt:now-7*h,
   costs:75,returnPct:8.25,finalNet:3410,price:.5,exitPrice:.546,signalAt:now-10*h}]});
 Object.assign(base.stats,{risk:.5,hitRate:2/3,net:700,fillRate:.8,sizingReason:'Unpriced position'});
 arc.open={...token,chain:'arc',price:.25,entryAt:now-h,missingSince:now-300000,until:now-2000,quote:null,signalAt:now-h-30000};
 await page.evaluate(b=>{
  const original=window.axoDeskSnapshot;
  window.axoDeskSnapshot=()=>{const v=original();return {...v,sample:{...v.sample,trader:b}};};
  window.AxoTrader.show('open');
 },book);
 const get=s=>page.locator(s),tab=v=>get('[data-trader-tab="'+v+'"]').first().click(),select=c=>get('[data-trader-chain="'+c+'"]').click();
 const fit=async(width,scene)=>{
  await page.setViewportSize({width,height:960});await page.evaluate(()=>layout());
  await page.waitForTimeout(80);
  const clipped=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.tr-board,.tr-sniper,.tr-chain button,.tr-line,.tr-totals')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className+' '+n.scrollWidth+'/'+n.clientWidth));
  assert.deepEqual(clipped,[],scene+' '+width);
  if(process.env.AXO_CAPTURE_DIR&&[390,1440].includes(width))
   await get('.tr-board').screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'sniper-'+scene+'-'+width+'.png')});
 };
 await get('.tr-sniper').waitFor();
 assert.equal(await get('.tr-chain button').count(),6);
 assert.equal(await get('.tr-totals dd').first().textContent(),'—');
 assert.match(await get('.tr-totals').innerText(),/−\$24\.50/);
 assert.match(await get('.tr-reserve-summary').innerText(),/\$7\.00/);
 assert.match(await get('.tr-scans').innerText(),/200 pools/);
 for(const width of [1440,1024,850,390,320])await fit(width,'all');
 await select('arc');await get('.tr-scan-note summary').click();
 assert.match(await get('.tr-scan-note').innerText(),/Stale or incomplete quote.*8/s);
 await select('base');
 assert.equal(await get('.tr-totals dd').first().textContent(),'$1,475.50');
 await get('[data-trader-style]').selectOption(base.style);
 assert.equal(await get('[data-trader-chain="base"] b').textContent(),'1');
 await tab('reserve');assert.equal(await get('.tr-line').count(),1);
 assert.match(await get('.tr-line').innerText(),/Unsold.*\$31\.50.*\$0\.00/s);
 await get('.tr-line summary').click();await fit(320,'reserves');
 await tab('closed');await get('.tr-line summary').click();
 assert.match(await get('.tr-line').innerText(),/Recovered.*\$34\.10/s);
 await tab('strategies');
 assert.match(await get('.tr-comparison').innerText(),/80\.0%.*Unpriced position.*50%/si);
 assert.deepEqual(errors,[]);
 console.log('Trader browser passed • five chains, incomplete coverage, unpriced marks, reserves, recoveries, after-cost sizing and mobile layouts.');
}finally{await browser.close();}
