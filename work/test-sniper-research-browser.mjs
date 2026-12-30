// In-memory paper snapshots against the real dashboard. No operator ledger writes.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {AXO} from './axo-identity.mjs';
import {rules} from './axo-sniper-patterns.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1030},reducedMotion:'reduce'});
 page.setDefaultTimeout(25000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(home+'/?view=compact-intel&stream=paper&sniper=active',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.AxoTrader&&window.axoDeskSnapshot);
 assert.equal(await page.evaluate(()=>window.AxoTrader.studyTab()),'active');
 const now=Date.now(),chains=['base','bsc','solana','robinhood','arc'];
 const scan={seen:71,fresh:30,qualified:1,reason:'Waiting for a later quote',rejections:{'Low depth':41}};
 function book(styles){
  const lanes=chains.flatMap(chain=>styles.map(s=>({chain,style:s.key,cash:50000,closed:0,wins:0,realized:0,missed:0,flags:0,maxDrawdown:0,costs:0,recent:[],scan,
   stats:{proven:false,risk:.75,n:0,days:0,tokens:0,net:0}})));
  return {version:2,seed:50000,status:'running',asOf:now,styles,lanes,diagnostics:Object.fromEntries(chains.map(c=>[c,scan]))};
 }
 const raw=book([{key:'scalp',label:'Scalp'},{key:'flip',label:'Dip flip'},{key:'break',label:'New breakout'}]);
 const study=raw.study={...book(rules),version:'sniper-1',portfolio:{open:0,pending:1,reserved:0,unpriced:0,limit:6},regimes:{},
  health:{attemptAt:now,successAt:now,providerAt:now,total:355,usable:150,history:131,missingChains:[]}};
 const address='0x'+'b'.repeat(40),pair='0x'+'c'.repeat(40);
 const opportunity={...rules[0],style:rules[0].key,chain:'base',address,pair,symbol:'REEF',name:'Reef Research',provider:'Example pool',price:.015,liquidity:91000,volume1:22000,volume5:2175,
  change5:2,change1:-4,buys:21,sells:15,buyRatio:1.4,friction:1.76,ageMinutes:32,observations:12,firstAt:now-1200000,seenAt:now,
  state:'pending',score:91,security:'passed',route:'unknown',reason:'Waiting for a later pool observation.'};
 study.opportunities=[opportunity,{...opportunity,symbol:'THIN',price:1234,security:'stale',state:'unpriced',seenAt:now-181000,reason:'The pool has no fresh quote.'},
  {...opportunity,state:'blocked',security:'rejected',score:99,reason:'Reported restriction.'},
  {...opportunity,state:'confirming',security:'insufficient',reason:'Waiting for a higher low.'}];
 study.shadow=[{...opportunity,at:now,reason:'Portfolio limit',state:'blocked',
  marks:[5,15,30,60,360,1440].map((minutes,i)=>({minutes,status:i<2?'measured':i===2?'missing':'pending',change:i===0?-3:20,executable:false}))}];
 const stats={chain:'',style:rules[0].key,version:study.version,closed:28,wins:16,net:390,fees:150,meanWin:200,meanLoss:-180,profitFactor:1.12,expectancy:14,withoutBest:-180,
  mfe:4.1,mae:-3.2,capture:27,minutes:32,tokens:22,days:9,drawdownPct:19,missed:12,streak:1,holdoutNet:40,paired:2,vsFixed:25,vsTrail:-101};
 Object.assign(stats,{stressed50:-232,stressed100:-720,stressCount:28,conservativeNet:-1232,stressRoiPct:-.51,roiPct:.33,openCount:0,reserveCount:1});
 study.experiments=[{start:now-86400000,end:now+27*86400000,results:[{chain:'',style:'dip',label:'Higher low after the bounce',closed:3,open:2,unknown:1,skipped:1,net:-320,filtered:69,stressDelta:420,stressFiltered:21,status:'collecting'}]}];
 study.stopBuffers=[{chain:'base',style:'dip',points:2.5,samples:6}];
 study.performance=[stats,{...stats,style:'scalp',version:'control-2',net:-76}];
 study.cohorts=[{...stats,dimension:'age',bucket:'Young pools'},{...stats,dimension:'pressure',bucket:'Strong pressure'}];
 const position={...opportunity,checked:true,entryAt:now-600000,signalAt:now-650000,until:now+1200000,basis:3200,debit:3200,fee:24,
  quote:{markAt:now,mark:.0156,pnl:102},plan:{remaining:1000000,profile:'protected',mfePct:4.7,maePct:-.3,protectedPct:.5,legs:[]}};
 study.lanes[0].open=position;
 study.lanes[0].recent=[{...position,pnl:73,returnPct:2.28,exitReason:'Protection',exitSignalAt:now-20000,closedAt:now,exitPrice:.0155,
  costs:48,finalNet:3273,finalFee:24,costBreakdown:{network:10,impact:4,slippage:16,fee:18,tax:0,taxKnown:true}}];
 study.portfolio.open=1;
 const get=sel=>page.locator('.tr-board '+sel);
 const tab=k=>get('.tr-nav [data-trader-tab="'+k+'"]').click();
 const scope=k=>get('[data-trader-chain="'+k+'"]').click();
 const install=()=>page.evaluate(b=>{
  const original=window.axoDeskSnapshot;
  window.axoDeskSnapshot=()=>{const v=original();return {...v,sample:{...v.sample,trader:b}};};
  window.axoLayoutHold?.reset();window.AxoTrader.refresh();
 },raw);
 await install();
 await get('.tr-candidate').first().waitFor();
 const fits=async(scene,width)=>{
  await page.setViewportSize({width,height:1040});
  await page.evaluate(w=>{document.documentElement.dataset.theme=w===320?'light':'dark';layout();},width);
  await page.waitForTimeout(100);
  const clipped=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.tr-board,.tr-candidate,.tr-sniper,.tr-chain button,.tr-line,.tr-facts,.tr-totals')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className+' '+n.scrollWidth+'/'+n.clientWidth));
  assert.deepEqual(clipped,[],scene+' '+width);
  if(process.env.AXO_CAPTURE_DIR&&[1440,390].includes(width)){
   await page.waitForTimeout(300);
   await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'research-'+scene+'-'+width+'.png'),fullPage:true});
  }
 };
 assert.equal(await get('.tr-candidate').count(),2);
 assert.match(await get('.tr-candidate').first().innerText(),/Route unknown.*1.8%/i);
 assert.doesNotMatch(await get('.tr-candidate').last().innerText(),/1234|1,234/);
 await get('.tr-candidate summary').first().click();
 assert.match(await get('.tr-candidate').first().innerText(),new RegExp(pair));
 for(const w of [1440,1024,850,390,320])await fits('active',w);
 await scope('arc');assert.equal(await get('.tr-candidate').count(),0);
 await scope('');await tab('watch');
 await get('[data-trader-reason=blocked]').click();
 assert.equal(await get('.tr-candidate').count(),1);
 assert.match(await get('.tr-candidate').innerText(),/Rejected/);
 await tab('open');assert.match(await get('.tr-line').innerText(),/Protected trigger \+0\.50%/);
 await tab('closed');await get('.tr-line summary').click();
 assert.match(await get('.tr-line').innerText(),/Costs across all fills.*Capture 48\.5%/s);
 await fits('closed',320);
 await tab('method');assert.match(await get('.tr-rules').innerText(),/95/);
 await tab('reserve');assert.match(await get('.tr-label').first().innerText(),/Unpriced/);
 await tab('strategies');assert.equal(await get('.tr-comparison>div').count(),20);
 await tab('performance');assert.equal(await get('.tr-candidate').count(),2);
 assert.match(await get('.tr-candidate').first().innerText(),/−\$1\.80/);
 assert.match(await get('.tr-candidate').first().innerText(),/−\$2\.32/);
 assert.match(await get('.tr-cohorts').first().innerText(),/Higher low[\s\S]*\$4\.20/);
 let probes=0;
 await page.route('**/api/simulation?*',async r=>{
  const u=new URL(r.request().url()),id=Object.fromEntries(u.searchParams);
  if(id.address!==AXO.address||id.pool!==AXO.pool||id.chain!==AXO.chain)return r.abort();
  const t=Date.now();
  probes++;
  await r.fulfill({json:{...id,kind:'exact-pool-paper-v1',status:'quoted',paperOnly:true,block:521254,
   receivedAt:t,expiresAt:t+90000,quoteToken:'0x'+'0'.repeat(40),quoteDecimals:18,
   buyInRaw:'20000000000000000',buyOutRaw:'3333',sellInRaw:probes===1?'3333':'2222',sellOutRaw:'17400000000000000',lossPct:13}});
 });
 await get('[data-trader-benchmark]').click();
 await get('[data-axo-benchmark]').getByText(/Blocked by the 4%/).waitFor();
 assert.match(await get('[data-axo-benchmark]').innerText(),/14\.94%/);
 await get('[data-trader-benchmark]').click();
 await get('[data-axo-benchmark]').getByText(/Exact quote unavailable/).waitFor();
 assert.equal(probes,2);
 await get('[data-trader-segment]').selectOption('pressure');
 assert.match(await get('.tr-cohorts').last().innerText(),/Strong pressure/);
 await fits('performance',320);
 await tab('shadow');
 assert.match(await get('.tr-intervals').innerText(),/Unproven.*Missing.*Pending/s);
 assert.equal(new URL(page.url()).searchParams.get('sniper'),'shadow');
 await fits('shadow',390);
 await get('[data-trader-book=control]').click();
 assert.equal(new URL(page.url()).searchParams.has('sniper'),false);
 await tab('strategies');assert.equal(await get('.tr-comparison>div').count(),15);
 await get('[data-trader-book=study]').click();
 await get('[data-trader-project]').first().click();
 await page.waitForFunction(()=>new URLSearchParams(location.search).get('stream')==='project');
 const q=new URL(page.url()).searchParams;
 assert.equal(q.get('address'),address);assert.equal(q.get('pool'),pair);assert(!q.has('sniper'));
 await page.goBack();
 await get('.tr-candidate').first().waitFor();
 assert.equal(await page.evaluate(()=>window.AxoTrader.studyTab()),'active');
 await get('[data-trader-tool=degen]').click();
 assert.equal(new URL(page.url()).searchParams.get('section'),'degen');
 assert.deepEqual(errors,[]);
 console.log('Research UI passed • direct link, independent books, positions, eligibility, stale quotes, comparisons, missed outcomes, exact navigation, dark/light and five widths.');
}finally{await browser.close();}
