// Real dashboard and real paper-evidence normalization with local-only
// deterministic quotes. No remote APIs, ledger writes or wallet actions.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {runtimeDependency} from './axo-runtime.mjs';
import {createPoolSimulator,paperEvidence} from './axo-paper-pool.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {createTraderLab} from './axo-trader-lab.mjs';
import {rules} from './axo-sniper-patterns.mjs';

const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname));
const at=Date.now(),now=()=>at,hex=(n,size=40)=>'0x'+n.toString(16).padStart(size,'0');
const names={arc:'Arc',robinhood:'Robinhood',solana:'Solana',base:'Base',bsc:'BNB Chain'};
const projects=['arc','robinhood','solana'].map((chain,i)=>{
 const sol=chain==='solana',address=sol?'1'.repeat(31)+'2':hex(21+i),pair=sol?'1'.repeat(31)+'3':hex(71+i,64);
 return {chain,address,pair,id:chain+':'+pair,symbol:'LAB'+i,name:names[chain]+' test project',provider:'Fixture',
  dex:sol?'PumpSwap':'Uniswap v4',price:.1,seenAt:at-2000,createdAt:at-7200000,liquidity:120000,
  marketCap:800000,volume1:22000,volume5:2800,volume24:90000,transactions:{m5:{buys:32,sells:15},h1:{buys:110,sells:80}}};
});
const quote=async p=>{
 const sol=p.chain==='solana';
 return {...p,status:'available',source:sol?'PumpSwap':'EVM RPC',venue:sol?'PumpSwap':'Uniswap v4',
  method:sol?'reserve-model':'v4-exact-quoter',block:sol?88442:27755,blockAt:at-3000,receivedAt:at,
  quoteToken:sol?'So11111111111111111111111111111111111111112':hex(99),quoteUsd:1,
  feeBps:30,tokenDecimals:6,quoteDecimals:6,buyInRaw:'50000000',buyOutRaw:'500000000',
  sellInRaw:'500000000',sellOutRaw:'49360000'};
};
const screen=async p=>({...p,at,source:'Fixture RPC',status:'measured',buyTax:null,sellTax:null,
 holderStatus:p.chain==='robinhood'?'aggregate':'unknown',unknowns:['Transfers untested'],reasons:[]});
const simulator=createPoolSimulator({evm:quote,solana:quote,now,screen});
const quotes={};
for(const p of projects){
 const q=await simulator.simulation(p);
 assert.equal(q.status,'quoted');assert.equal(q.paperOnly,true);
 quotes[p.chain]=q;
}
const sample=createTradingDesk({getPools:()=>projects,getSimulation:p=>quotes[p.chain],now}).snapshot();
const trader=sample.trader=createTraderLab({now}).view(),study=trader.study;
for(const book of [trader,study])Object.assign(book,{status:'running',asOf:at});
study.health={successAt:at,providerAt:at,attemptAt:at,usable:3,total:3,missingChains:[],
 models:projects.map(({chain})=>({chain,usable:1,quoted:1}))};
study.opportunities=projects.map(p=>{
 const row=sample.rows.find(r=>r.project.chain===p.chain);
 assert.equal(row?.execution.status,'paper-quoted');
 const proof=paperEvidence(row,at);
 assert.equal(proof.status,'modeled',proof.reason);
 return {...p,...rules[0],style:rules[0].key,state:'pending',score:85,observations:15,firstAt:at-60000,
  security:proof.status,securityReason:proof.reason,paper:proof.paper,friction:2.55,route:row.execution.status,
  ageMinutes:120,buys:32,sells:15,buyRatio:32/15,reason:'Another observation is required.'};
});
study.opportunities.push({...study.opportunities[0],symbol:'PREV7',seenAt:at-190000,state:'unpriced'});
study.performance=[{...study.performance.find(p=>p.chain===''&&p.style===rules[0].key),review:'model'}];
const chainAppearance=JSON.parse(await fs.readFile(new URL('./axo-chain-palette.json',import.meta.url),'utf8'));
const browser=await runtimeDependency('playwright').chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:980},reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[],checks=[];
 let variant='current';
 page.setDefaultTimeout(14000);
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname,params=Object.fromEntries(u.searchParams);
  if(u.origin!==origin)return r.abort();
  if(!path.startsWith('/api/'))return path==='/'||/^\/(?:type|assets)\//.test(path)||/\.(css|js)$/.test(path)?r.continue():r.abort();
  const respond=json=>r.fulfill({json});
  if(path==='/api/dashboard')return respond({version:3,chainAppearance,chains:Object.entries(names).map(([id,name])=>({id,name})),feeds:{},events:[],capabilities:{}});
  if(path==='/api/trading-desk')return respond(sample);
  if(path==='/api/stream-memory')return respond({revision:0,shortcuts:[],preferences:{},tombstones:[],projects:[]});
  const p=projects.find(p=>p.chain===params.chain&&p.address===params.address&&p.pair===params.pool);
  if(path==='/api/project'&&p)return respond({project:params,market:{status:'available',primary:p},pools:[p],receivedAt:at,
   identity:{name:p.name,symbol:p.symbol,links:[]},onchain:{simulation:{status:'unavailable'}},enrichment:{}});
  if(path==='/api/simulation'&&p){
   checks.push({...params,method:r.request().method()});
   const q=structuredClone(quotes[p.chain]);
   if(variant==='restricted')Object.assign(q.screen,{status:'restricted',reasons:['Freeze authority enabled']});
   if(variant==='expired'){q.receivedAt=at-100000;q.expiresAt=at-10000;}
   if(variant==='mismatch')q.pool=hex(551,64);
   return respond(q);
  }
  return r.fulfill({status:503,json:{status:'unavailable',error:'Disabled in paper fixture'}});
 });
 const cards=page.locator('.tr-board .tr-candidate'),readiness=page.locator('[data-card="stream-data-project-readiness"]');
 const tab=key=>page.locator('.tr-nav [data-trader-tab="'+key+'"]').click();
 const fits=async(el,width)=>{
  await page.setViewportSize({width,height:980});
  await page.evaluate(w=>{document.documentElement.dataset.theme=w<600?'light':'dark';layout();},width);
  await page.waitForTimeout(140);
  assert.deepEqual(await el.evaluateAll(nodes=>[document.documentElement,...nodes].filter(n=>n.scrollWidth>n.clientWidth+2)
   .map(n=>[n.className,n.scrollWidth,n.clientWidth])),[],'Overflow at '+width);
 };
 const check=async(p,type,phrase)=>{
  variant=type;
  await readiness.locator('[data-intel-simulate]').click();
  await readiness.getByText(phrase,{exact:true}).first().waitFor({timeout:6500}).catch(async e=>{console.error(type,checks.length,await readiness.innerText(),await page.evaluate(()=>[axoStreamProject.id,axoSimulationCache.get(axoEvidenceKey(axoStreamProject))?.pool]));throw e;});
  assert.deepEqual(checks.at(-1),{chain:p.chain,address:p.address,pool:p.pair,method:'GET'});
  const text=await readiness.innerText();
  assert.doesNotMatch(text,/Round-trip simulation completed|Reported buy \/ sell tax|0% \/ 0%/i);
  return text;
 };
 await page.goto(origin+'/?view=compact-intel&stream=paper&sniper=active',{waitUntil:'domcontentloaded'});
 await cards.first().waitFor();
 assert.equal(await cards.count(),4);
 const old=cards.filter({hasText:'PREV7'});
 await old.locator('summary').click();
 assert.match(await old.innerText(),/Stale data.*Route unknown.*Est. round trip —/s);
 assert.doesNotMatch(await old.innerText(),/Two-way loss|Paper checks only/);
 await tab('method');
 assert.match(await page.locator('.tr-rules').innerText(),/0\.50% allowance.*halves the risk budget.*does not verify sellability/s);
 await tab('performance');
 assert.match(await cards.first().innerText(),/Includes paper pool models/);
 await tab('active');
 for(const [i,p] of [...projects.entries()].reverse()){
  const card=cards.filter({hasText:p.symbol});
  await card.locator('summary').click();
  const details=await card.innerText();
  assert.match(details,/Security · Paper checks only.*Est. round trip 2\.5[0-9]?%/s);
  assert.match(details,/holder coverage incomplete.*taxes unknown.*Buy tax —.*Sell tax —/s);
  assert.match(details,p.chain==='solana'?/PumpSwap · Slot 88442/:/Uniswap v4 · Block 27755/);
  assert.match(details,/Two-way loss 1\.3% before allowances\. Transfers untested\./);
  assert.doesNotMatch(details,/Security · Passed/);
  const width=[1366,390,320][i];
  await fits(cards,width);
  await card.locator('[data-trader-project]').click();
  await readiness.waitFor();
  const params=new URL(page.url()).searchParams;
  assert.equal(params.get('address'),p.address);assert.equal(params.get('pool'),p.pair);
  const ready=await check(p,'current','Paper pool model');
  assert.match(ready,/1\.28%.*Partial · on-chain.*Holder data/is);
  assert.match(ready,p.chain==='solana'?/PumpSwap · Slot 88442/:/Uniswap v4 · Block 27755/);
  assert.match(ready,/No wallet transaction was signed or sent/);
  await fits(readiness,width);
  if(p.chain==='arc'){
   assert.doesNotMatch(await check(p,'expired','Dated paper quote'),/Both directions measured|1\.28%|Partial · on-chain/);
   assert.doesNotMatch(await check(p,'mismatch','Identity unverified'),/Both directions measured|1\.28%|Partial · on-chain|Paper pool model/);
  }
  if(p.chain==='solana')assert.match(await check(p,'restricted','Restriction reported'),/Freeze authority enabled/);
  await page.goBack();
  await cards.first().waitFor();
 }
 assert.deepEqual(errors,[]);
 console.log('Paper model UI passed • Arc and Robinhood V4, Solana, modeled costs, holder gaps, restrictions, stale and mismatched quotes, desktop and mobile.');
}finally{await browser.close();}
