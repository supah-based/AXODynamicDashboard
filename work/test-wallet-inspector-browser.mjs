/* Isolated public samples. Abort every request other than the fixture page
   and Sentinel's normal, address-free GET. No live wallets or explorer calls. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runtimeDependency} from './axo-runtime.mjs';
import {flowSummary} from './axo-wallet-flow.mjs';
const {chromium}=runtimeDependency('playwright');
const browser=await chromium.launch({channel:process.env.AXO_BROWSER_CHANNEL||'chrome',headless:true});
const page=await browser.newPage(),errors=[],leaks=[];
const at=Date.now()-40000,account='0x'+'ab'.repeat(20),privateQuery='0x'+'cd'.repeat(20),sol='So11111111111111111111111111111111111111112';
const token={chain:'base',address:'0x'+'1'.repeat(40),pool:'0x'+'2'.repeat(40)};
const feed=[{...token,wallet:account,tx:'0x'+'5'.repeat(64),symbol:'TEST',usd:1200,amount:30,at,side:'buy',verified:true,early:true,provider:'Test RPC'},
 {chain:'solana',address:'A'.repeat(44),pool:'B'.repeat(44),wallet:sol,tx:'C'.repeat(80),symbol:'TESTSOL',usd:320,amount:14,at,side:'sell',verified:false}];
const result={at,flow:{enabled:true,...flowSummary(feed,at)}};
const src=file=>readFileSync(new URL('./axo-'+file,import.meta.url),'utf8');
page.setDefaultTimeout(5000);
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.pathname==='/fixture'&&req.method()==='GET')return r.fulfill({contentType:'text/html',body:'<main id="board" class="sx-card"></main>'});
  if(url.pathname==='/api/sentinel'&&!url.search&&req.method()==='GET')return r.fulfill({json:result});
  leaks.push(url.pathname);return r.abort();
 });
 await page.goto('http://127.0.0.1:43187/fixture');
 await page.addStyleTag({content:src('sentinel.css')});
 for(const file of ['hatchery-networks.cjs','stream-schema.cjs','trading-desk-model.cjs','sentinel-model.cjs'])
  await page.addScriptTag({content:src(file)});
 await page.evaluate(({token,account,at})=>{
  const noop=()=>{};
  Object.assign(window,{layout:noop,render:noop,axoHolderMatches:()=>false,axoChainNames:{base:'Base',bsc:'BNB',solana:'Solana'},
   $:id=>document.getElementById(id),esc:t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
   axoStream:{type:'inbox'},ask:noop,axoRunIntent:noop,axoExtraCards:()=>[],axoOrderCards:noop,axoStreamTitle:noop,axoStreamCardVisible:noop,
   axoRenderShortcuts:noop,hidden:[],titles:{},axoCommonStreams:[],axoIntel:{dossiers:new Map()},axoOpenProjectStream:p=>window.opened=p});
  window.open=url=>{window.explorer=url;};
  const source={identity:token,positions:[{account,at,block:199,amount:'12.345'}]};
  axoIntel.dossiers.set(AxoTradingDesk.poolKey(token),{identity:token,progress:{largeWallets:source}});
 },{token,account,at});
 await page.addScriptTag({content:src('sentinel-ui.js')});
 await page.evaluate(()=>{
  document.getElementById('board').innerHTML='<div class="sx" data-sx-hub></div>';
  AxoSentinel.go('flow');
 });
 const form=page.locator('[data-sx-inspector]'),input=form.locator('input'),status=form.locator('[role=status]');
 await page.locator('[data-sx-inspect]').click();
 assert.equal(await input.inputValue(),account);
 assert.match(await status.innerText(),/12.345 tokens/);
 assert.equal(await status.locator('[data-sx-open]').count(),2);
 assert.equal((await status.innerText()).match(/RPC checked/g).length,1);
 await status.locator('[data-sx-open]').first().click();
 assert.equal(await page.evaluate(()=>window.opened.pair),token.pool);
 await form.locator('select').selectOption('bsc');
 assert.equal(await status.innerText(),'');
 await input.press('Enter');
 assert.match(await status.innerText(),/No matching address/);
 await form.locator('select').selectOption('base');
 await input.fill('0x'+account.slice(2).toUpperCase());await input.press('Enter');
 assert.match(await status.innerText(),/RPC checked/);
 await form.locator('select').selectOption('solana');await input.fill(sol);await input.press('Enter');
 assert.match(await status.innerText(),/Feed only/);
 await status.locator('[data-sx-explorer]').click();
 assert.equal(await page.evaluate(()=>window.explorer),'https://solscan.io/account/'+sol);
 await input.fill(sol.toLowerCase());await input.press('Enter');
 assert.doesNotMatch(await status.innerText(),/Feed only/);
 await input.fill('<img src=x onerror=alert()>');await input.press('Enter');
 assert.match(await status.innerText(),/valid public address/);
 await form.locator('select').selectOption('arc');await input.fill(privateQuery);await input.press('Enter');
 assert.match(await status.innerText(),/No matching address/);
 assert.equal(await page.evaluate(q=>[location.href,JSON.stringify(sessionStorage),JSON.stringify(localStorage)].some(s=>s.includes(q)),privateQuery),false);
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:840});
  assert.ok(await form.evaluate(f=>f.scrollWidth<=f.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
 }
 await form.getByText('Clear',{exact:true}).click();
 assert.equal(await input.inputValue(),'');assert.equal(await status.innerText(),'');
 assert.deepEqual(errors,[]);assert.deepEqual(leaks,[]);
 console.log('PASS Wallet Inspector: local-only matching, network isolation, Solana case, public cohort, RPC labels, exact pool, no disclosure, 320px fit.');
}finally{await browser.close();}
