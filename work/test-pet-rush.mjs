import {passport,wallet} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPet} from './axo-pet-battle.mjs';
import {drawRound,grade,fresh} from './axo-pet-rush.js';

const now=Date.now();
const chains=['base','robinhood','bsc','solana','arc'];
const rows=(chain,t=now)=>['SHELL','PEARL'].map((symbol,i)=>{
 const address=chain==='solana'?['So11111111111111111111111111111111111111112','EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'][i]:'0x'+(i?'a':'b').repeat(40);
 const pool=chain==='solana'?(i?'B':'A').repeat(44):'0x'+(i?'c':'d').repeat(40);
 return {chain,symbol,price:1,liquidity:i?40000:20000,volume1:i?800:600,address,pool,
  key:`${chain}:${address}:${pool}`,provider:'Test',seenAt:t-5000,explorer:'https://example.com/'};
});
const sample=chains.flatMap(k=>rows(k));
for(const chain of chains){
 for(const [metric,symbol] of Object.entries({liquidity:'PEARL',volume1:'PEARL',turnover:'SHELL'})){
  const r=drawRound(sample,now,metric,chain);
  assert.ok(r.pair.every(p=>p.chain===chain));
  assert.equal(r.pair[r.winner].symbol,symbol);
  assert.equal(grade(r,r.winner,now),true);
  assert.equal(grade(r,1-r.winner,now),false);
  assert.equal(grade(r,2,now),null);
  assert.equal(grade(r,r.winner,r.until),null);
 }
}
const [a,b]=sample;
for(const bad of [{seenAt:now-600000},{seenAt:now+1},{excluded:true},{liquidity:0},{volume1:null},{price:NaN},{address:''},{pool:''}]){
 assert.equal(fresh({...a,...bad},now),false);
}
for(const bad of [{seenAt:a.seenAt-120001},{address:a.address},{pool:a.pool},{chain:'arc'},{liquidity:20100}]){
 assert.equal(drawRound([a,{...b,...bad}],now,'liquidity'),null);
}
assert.equal(drawRound([a,{...b,volume1:1200}],now,'turnover'),null);
assert.equal(drawRound([a,b],now,'price'),null);
const used=new Set([a.key,b.key]);
assert.ok(drawRound(sample,now,'liquidity','',used).pair.every(p=>!used.has(p.key)));

const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:840},reducedMotion:'reduce'}),errors=[],writes=[];
page.setDefaultTimeout(15000);
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(r.method()==='POST')writes.push(r.url());});
let available=true;
try{
 await page.route('**/api/hatchery-heat*',r=>r.fulfill({json:passport()}));
 await page.route('**/api/pet/state',r=>{
  const stamp=Date.now();
  return r.fulfill({json:{owner:wallet,pet:createPet(),candidates:available?chains.flatMap(k=>rows(k,stamp)):[],now:stamp,calls:[]}});
 });
 await page.goto((process.env.AXO_TEST_URL||'http://127.0.0.1:43187')+'/pet/#battle');
 const click=s=>page.locator(s).first().click(),rush=k=>click('[data-rush="'+k+'"]');
 await page.locator('#challenge').waitFor({state:'attached'});
 const games=await page.locator('.districts [data-mode]').evaluateAll(ns=>ns.map(n=>n.dataset.mode));
 assert.equal(new Set(games).size,11);
 for(let i=0;i<games.length;i++){
  await page.selectOption('#challenge',games[i]);
  assert.equal(await page.locator('.districts [aria-pressed=true]').getAttribute('data-mode'),games[i]);
  assert.ok(await page.locator('.districts [aria-pressed=true]').evaluate(n=>{
   const a=n.getBoundingClientRect(),b=n.parentNode.getBoundingClientRect();
   return a.left>=b.left-2&&a.right<=b.right+2;
  }),games[i]);
 }
 await click('[data-step-stage="1"]');
 assert.equal(await page.locator('#challenge').inputValue(),games[0]);
 await click('[data-action=lab]');
 await page.locator('#labWatch:enabled').waitFor();
 assert.equal(await page.innerText('#labScore'),'0 / 5 cleared');
 assert.notEqual(await page.innerText('#labCount'),'Demo','Reduced motion waits for an explicit demo');
 await click('[data-lab=pace]');
 assert.equal(await page.locator('[data-lab=pace]').getAttribute('aria-pressed'),'true');
 await click('[data-lab=pace]');
 await click('#labWatch');
 await page.waitForFunction(()=>document.querySelector('#labCount').textContent==='Demo');
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>document.querySelector('#labScore').textContent==='1 / 5 cleared');
 await page.keyboard.up('Space');
 for(let i=1;i<5;i++){
  await click('[data-lesson="'+i+'"]');
  await click('#labWatch');
  await page.waitForFunction(()=>document.querySelector('#labCount').textContent==='Demo'&&document.querySelector('#labHit').textContent.includes('%'));
  assert.equal(await page.innerText('#labScore'),'1 / 5 cleared','Watching a demo does not complete it');
 }
 await click('[aria-label="Exit to arena"]');
 await page.selectOption('#challenge','whale');
 await click('.rushKey');
 await page.locator('button.rushPick').first().waitFor();
 assert.match(await page.innerText('.rushQuestion h2'),/last hour/);
 await page.selectOption('#rushChain','base');
 for(const [index,name] of ['PEARL','PEARL','SHELL'].entries()){
  await page.locator('button.rushPick').filter({hasText:name}).click();
  assert.equal(await page.innerText('.higher .rushToken b'),name);
  assert.equal(await page.locator('.rushSteps .passed').count(),index+1);
  if(index<2)await rush('next');
 }
 assert.match(await page.innerText('.rushQuestion h2'),/3 \/ 3/);
 await rush('again');
 for(const [width,height] of [[320,568],[390,844],[844,390],[1440,860]]){
  await page.setViewportSize({width,height});
  await rush('0');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(width===390)assert.ok(await page.locator('.rushNext').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
  await page.selectOption('#rushChain','arc');
 }
 assert.equal(new URL(page.url()).searchParams.get('chain'),'arc');
 await page.reload();
 await page.locator('button.rushPick').first().waitFor();
 assert.equal(await page.inputValue('#rushChain'),'arc');
 await rush('1');
 const [first,second]=await page.locator('.rushSide a').evaluateAll(ns=>ns.map(a=>a.href));
 assert.notEqual(first,second);
 for(const link of [first,second]){
  const params=new URL(link).searchParams;
  assert.equal(params.get('stream'),'project');
  assert.ok(rows('arc').some(r=>['address','chain','pool'].every(k=>params.get(k)===r[k])));
 }
 const params=new URL(second).searchParams;
 await rush('scout1');
 assert.equal(await page.locator('#denPanel #pool').inputValue(),['chain','address','pool'].map(k=>params.get(k)).join(':'));
 await page.keyboard.press('Escape');
 available=false;
 await click('nav [data-nav=log]');
 await page.locator('.rushQuiet').waitFor();
 assert.equal(await page.locator('button.rushPick').count(),0);
 available=true;await rush('refresh');
 await page.locator('button.rushPick').first().waitFor();
 assert.deepEqual(errors,[]);
 assert.deepEqual(writes,[]);
 console.log('Scout Rush passed • five chains, expiry, distinct pools, 11 stages, practice takeover, passport play, mobile, 3/3, exact Scout and Streams handoffs, missing data and no writes.');
}finally{await browser.close();}
