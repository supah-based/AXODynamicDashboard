import {signedArena} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:760},reducedMotion:'reduce'});
const errors=[],writes=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('request',req=>{if(req.method()==='POST')writes.push(req.url());});
const loc=s=>page.locator(s);
const steps=n=>page.evaluate(n=>{for(let i=0;i<n;i++)window.bout();},n);
try{
 await page.addInitScript(()=>{
  const native=window.setInterval;
  window.setInterval=function(callback,ms,...a){
   if(Math.abs(ms-1000/30)<.01){window.bout=callback;return 0;}
   return native(callback,ms,...a);
  };
 });
 await signedArena(page);
 await page.goto(home+'/arena/?mode=duel');
 await loc('#champ canvas').waitFor();
 await loc('#stageGoals').click();
 assert.equal(await loc('#goalsPanel li').count(),3);
 await loc('[data-rival=rookie]').click();
 for(const [width,height] of [[320,568],[568,320],[390,844],[1280,760]]){
  await page.setViewportSize({width,height});
  assert(await loc('#goalsPanel').evaluate(el=>{
   const b=el.querySelector('.startGoals').getBoundingClientRect();
   return el.scrollWidth<=el.clientWidth+1&&b.top>0&&b.bottom<=el.getBoundingClientRect().bottom+1;
  }),width+'px');
 }
 await loc('.startGoals').click();
 await loc('#map canvas').waitFor();
 assert.equal(await loc('#trainingTag').textContent(),'Rookie');
 await steps(122);
 await page.keyboard.down('Space');await steps(255);
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-arcade-stars-v1')),null,'No early award');
 await steps(2450);await page.keyboard.up('Space');
 await loc('.starResult').waitFor();
 assert.equal(await loc('.starResult .lit').first().textContent(),'★ Land a full combo');
 assert.equal(await loc('.starResult .lit').filter({hasText:'precision'}).count(),0);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('axo-arcade-stars-v1')).duel&3),1);
 await loc('[data-action=nextStage]').click();
 await loc('#map canvas').waitFor();
 assert.match(await loc('.liveTop strong').textContent(),/Launchball/);
 await loc('#matchMenu').click();
 await loc('[data-bot=still]').click();
 assert.match(await loc('#attemptGoals').textContent(),/paused/i);
 await loc('#resumeFight').click();
 await loc('.liveTop [data-nav=battle]').click();
 await loc('#champ canvas').waitFor();
 await page.selectOption('#challenge','duel');await page.reload();
 await loc('#stageGoals .lit').first().waitFor();
 await loc('#stageGoals').click();
 assert.equal(await loc('[data-rival=rookie]').getAttribute('aria-pressed'),'true');
 await page.keyboard.press('Escape');
 await loc('[data-action=lab]').click();
 await loc('#labWatch:enabled').waitFor();
 await loc('[data-lesson="4"]').click();
 for(const [width,height] of [[320,568],[568,320],[814,375],[1280,760]]){
  await page.setViewportSize({width,height});
  assert(await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const transport=rect('.labTransport'),hint=rect('#labHint');
   return transport.bottom<=rect('#controls').top+1&&hint.top>rect('.labReading').bottom+50;
  }),width+'px lab');
 }
 await loc('#labWatch').click();
 await page.waitForFunction(()=>document.querySelector('#labHit').textContent.includes('56%'));
 assert.match(await loc('#labScore').textContent(),/^0 \/ 5/);
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS Goals across 4 layouts, difficulty, real practice medal, next stage, persistence, training and Precision demo. No writes to server.');
}finally{await browser.close();}
