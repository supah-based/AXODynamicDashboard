import {signedArena} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {powers} from './axo-pet-field.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:760},reducedMotion:'reduce'});
const errors=[],writes=[],rooms=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
page.on('request',req=>{if(!['GET','HEAD','OPTIONS'].includes(req.method()))writes.push(req.url());});
page.on('websocket',ws=>{if(ws.url().includes('/api/pet/arena'))rooms.push(ws.url());});
const loc=s=>page.locator(s);
const steps=n=>page.evaluate(n=>{for(let i=0;i<n;i++)window.bout();},n);
const stars=()=>page.evaluate(()=>localStorage.getItem('axo-arcade-stars-v1'));
const active=()=>loc('#roster .mine i').getAttribute('title');
const exit=async()=>{
 await loc('.liveTop [data-nav=battle]').click();
 await loc('#champ canvas').waitFor();
};
const tour=async mode=>{
 await page.selectOption('#challenge',mode);
 await loc('[data-action=tour]').click();
 await loc('.tour #map canvas').waitFor();
};
async function carousel(){
 await loc('#inspectDrops').click();
 assert.equal(await loc('#inspectDrops').getAttribute('aria-pressed'),'true');
 const keys=Object.keys(powers);
 const first=await loc('#tryDrop').getAttribute('data-supply');
 assert.equal(first,'blink');
 for(let i=0;i<keys.length;i++){
  const kind=keys[(i+keys.indexOf(first))%keys.length],power=powers[kind];
  assert.equal(await loc('#tryDrop').getAttribute('data-supply'),kind);
  assert.equal(await loc('.relicStand b').textContent(),power.title);
  assert((await loc('.relicStand span').textContent()).includes(power.info));
  assert((await loc('.relicStand small').textContent()).includes(power.seconds?power.seconds+'s':'Instant'));
  assert(await loc('.relicStand').evaluate(stand=>[stand,...stand.querySelectorAll('button')].every(el=>{
   const b=el.getBoundingClientRect();
   return b.width>0&&b.top>=0&&b.bottom<=innerHeight+1&&b.left>=-1&&b.right<=innerWidth+1;
  })),kind+' outside viewport');
  await loc('#nextDrop').click();
 }
 assert.equal(await loc('#tryDrop').getAttribute('data-supply'),first,'Next wraps');
 await loc('#prevDrop').click();
 assert.equal(await loc('#tryDrop').getAttribute('data-supply'),keys[keys.indexOf(first)-1]);
 await loc('#nextDrop').click();
 await loc('#inspectDrops').click();
 assert(await loc('.relicStand').isHidden());
 assert.equal(await loc('#inspectDrops').getAttribute('aria-pressed'),'false');
 await loc('#inspectDrops').click();
}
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
 await tour('duel');
 await carousel();
 await loc('#tryDrop').click();
 await loc('.matchHud #map canvas').waitFor();
 assert.equal(await loc('#trainingTag').textContent(),'Training');
 assert.equal(await loc('#roster>span').count(),2);
 assert.equal(await active(),null,'Wait for Go to equip a timed power');
 await steps(92);
 assert.equal(await active(),powers.blink.title);
 assert.match(await loc('#perk').textContent(),/Flash loan/);
 await page.setViewportSize({width:568,height:320});
 await loc('#matchMenu').click();
 assert.match(await loc('#attemptGoals').textContent(),/Stars paused/);
 assert(await loc('.supplyList summary').isVisible(),'Landscape HUD must leave power-ups available inside Pause');
 await loc('.supplyList summary').click();
 assert.equal(await loc('[data-try]').count(),Object.keys(powers).length);
 await loc('[data-try=buyback]').click();
 assert(await loc('#fightGuide').isHidden());
 await steps(1);
 assert.equal(await active(),powers.buyback.title);
 await page.setViewportSize({width:1280,height:760});
 await page.keyboard.down('Space');await steps(2800);await page.keyboard.up('Space');
 await loc('.starResult').waitFor();
 assert.match(await loc('.starResult').textContent(),/Stars paused/);
 assert.equal(await stars(),null,'Drills never save mastery credit');
 await exit();
 await tour('duel');
 await loc('#inspectDrops').click();
 const kinds=Object.keys(powers);
 for(let i=kinds.indexOf('blink');i<kinds.indexOf('refund');i++)await loc('#nextDrop').click();
 await loc('#tryDrop').click();
 await loc('.matchHud #map canvas').waitFor();
 await steps(91);
 assert.match(await loc('#trainingTag').textContent(),/Gas refund pending/);
 await loc('#matchMenu').click();
 await loc('.supplyList summary').click();
 await loc('[data-try=heal]').click();
 assert.match(await loc('#trainingTag').textContent(),/Gas refund \+ Dip tonic pending/);
 await page.keyboard.down('r');await steps(2);await page.keyboard.up('r');
 assert.match(await loc('#perk').textContent(),/Gas refund/);
 assert.equal(await loc('#trainingTag').textContent(),'Training · Dip tonic pending');
 const healed=await page.evaluate(()=>{
  for(let i=0;i<600;i++){
   window.bout();
   if(document.getElementById('perk').textContent.includes('Dip tonic'))return true;
  }
  return false;
 });
 assert(healed,'The first damage must trigger the banked heal');
 assert.equal(await loc('#trainingTag').textContent(),'Training');
 await exit();
 await page.setViewportSize({width:390,height:844});
 await tour('ball');
 await carousel();
 await loc('#tryDrop').click();
 await loc('.matchHud #map canvas').waitFor();
 await steps(92);
 assert.equal(await active(),powers.blink.title);
 await loc('#matchMenu').click();
 await loc('#fightGuide [data-action=practice]').click();
 await loc('.matchHud #map canvas').waitFor();
 await steps(92);
 assert.equal(await active(),null,'Restart clears the trial');
 assert.equal(await loc('#trainingTag').textContent(),'');
 await loc('#matchMenu').click();
 assert.match(await loc('#attemptGoals').textContent(),/Stage goals/);
 await loc('#resumeFight').click();
 await exit();
 await page.setViewportSize({width:1280,height:760});
 await loc('[data-action=allGames]').click();
 await loc('[data-stage=plain]').click();
 await loc('[data-action=closeBrowse]').click();
 await tour('duel');
 assert.equal(await loc('#inspectDrops,.relicStand').count(),0);
 await loc('.tour [data-action=practice]').click();
 await loc('.matchHud #map canvas').waitFor();
 await steps(120);
 await loc('#matchMenu').click();
 assert.equal(await loc('.supplyList,[data-try]').count(),0);
 assert.equal(await active(),null);
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(rooms,[]);
 console.log('PASS Ring and skyline relic tours, local trials and switching, no stars, restart, plain rules and no writes or arena sockets.');
}finally{await browser.close();}
