import {runtimeDependency} from './axo-runtime.mjs';const {chromium}=runtimeDependency('playwright');
import fs from 'node:fs';import assert from 'node:assert/strict';import {createAiApi,AI_MODEL} from './axo-ai-api.mjs';import {createActionApi,makeResearchActions} from './axo-action-api.mjs';import {createHistoryApi} from './axo-history-api.mjs';
const d=JSON.parse(fs.readFileSync('work/axo-ecosystem-fixture.json','utf8')),first=d.community.projects[0];first.name='<img src=x onerror="window.untrustedExecuted=true">';
let context;const ai=createAiApi({getState:()=>({feeds:{}}),getEcosystem:async()=>d,localProvider:{answer:async p=>{context=p.context;return {model:AI_MODEL,value:{answer:'Fixture grounded answer',cards:['ecosystem'],sources:['axo-ecosystem']}}}}});const answer=await ai.answer('How are rewards paid?',[],{type:'axo',chain:'robinhood'});assert.equal(context.activeStream.type,'axo');assert.equal(context.feeds.find(f=>f.id==='axo-ecosystem').data.rewards.paidTotals,null);assert.equal(answer.actions[0].kind,'ecosystem');assert.equal(makeResearchActions(['markets'],'Review community contracts',{type:'hatchery'})[0].kind,'hatchery');
const actions=createActionApi({getEcosystem:async()=>d});const r=await actions.run(makeResearchActions(['markets'],'Review AXO rewards',{})[0],{requestId:'eco'});assert.match(JSON.stringify(r.sections),/Actually paid to holders/);
for(const chain of ['solana','base','bsc','robinhood','arc','ethereum']){
 const intent=makeResearchActions(['markets'],'Review Hatchery projects',{type:'hatchery',chain})[0];
 assert.deepEqual(intent.scope.chains,[chain]);
 const review=await actions.run(intent,{requestId:'crew-'+chain});
 assert.equal(review.sections[0].rows.length,Math.min(5,d.community.projects.filter(p=>p.chain===chain).length));
}
assert.deepEqual(makeResearchActions(['markets'],'Hatchery projects on Base',{type:'hatchery',chain:'robinhood'})[0].scope.chains,['base']);
const history=await createHistoryApi({fetchImpl:async url=>{
 const request=new URL(url),id='robinhood_'+d.identity.address;
 assert(request.pathname.startsWith('/api/v2/networks/robinhood/pools/'+d.identity.pool));
 if(request.pathname.endsWith('/ohlcv/hour')){
  assert.equal(request.searchParams.get('token'),d.identity.address);
  return Response.json({data:{attributes:{ohlcv_list:[]}}});
 }
 return Response.json({data:{attributes:{address:d.identity.pool},relationships:{base_token:{data:{id}}}},
  included:[{id,attributes:{address:d.identity.address}}]});
}}).history({chain:'robinhood',address:d.identity.address,pool:d.identity.pool});
assert.equal(history.status,'unavailable');assert.match(history.reason,/No trading candles/);
const browser=await chromium.launch({...(process.env.AXO_BROWSER_CHANNEL==='chromium'?{}:{channel:process.env.AXO_BROWSER_CHANNEL||'msedge'}),headless:true});try{const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/api/axo-ecosystem',route=>route.fulfill({json:{...d,asOf:Date.now()}}));let release;await page.route('**/api/project?**',async route=>{await new Promise(r=>release=r);await route.fulfill({json:{pools:[]}})});await page.goto('http://127.0.0.1:43187');await page.locator('[data-common-stream="hatchery"]').click();await page.locator('[data-eco-project]').first().click();assert.equal(await page.locator('#detail img').count(),0);assert.match(await page.locator('#drawerTitle').textContent(),/<img/);assert.equal(await page.evaluate(()=>window.untrustedExecuted),undefined);assert.equal(await page.locator('[data-eco-fetch]').count(),1);assert.match(await page.locator('#detail').textContent(),/Earliest returned receipt/);
await page.locator('[data-eco-fetch]').click();await page.waitForTimeout(100);await page.locator('#close').click();release();await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>modalOpen),false);
await page.locator('[data-eco-project]').first().click();await page.locator('[data-eco-fetch]').click();await page.waitForTimeout(100);await page.evaluate(()=>ecoProjectDetail(axoEco.data.community.projects[1]));const title=await page.locator('#drawerTitle').textContent();release();await page.waitForTimeout(150);assert.equal(await page.locator('#drawerTitle').textContent(),title);await page.locator('#close').click();
await page.locator('[data-common-stream="axo"]').click();await page.locator('[data-save-metric="stream-data-axo-fees"]').click();const kept=page.locator('[data-saved-metric="stream-data-axo-fees"]');assert.match(await kept.textContent(),/4.9% \/ 4.9%/);assert.doesNotMatch(await kept.textContent(),/Current holders/);assert.deepEqual(errors,[]);console.log('PASS: Luna scope/action evidence, exact Robinhood pool without candles, escaped community name, dismissed/switched drawer late responses suppressed, per-card kept fee metrics.');}finally{await browser.close()}
