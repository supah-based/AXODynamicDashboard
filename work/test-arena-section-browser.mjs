// Run against a local Streams server. Guest practice only.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {routeTarget} from './axo-pet-tracking.mjs';

const players=[{lives:1,x:-9,h:0,z:0},{lives:1,x:8,h:2,z:0}];
const sky={pads:[{x:10,h:5}]},base={frame:1,players,sky};
const gem={...base,vault:{x:1,h:3,target:0,carrier:1}};
assert.equal(routeTarget(gem,0).label,'GEM');
assert.deepEqual(routeTarget(gem,1),{x:10,h:5.6,z:0,label:'BANK'});
assert.equal(routeTarget({...gem,over:true},1),null);
assert.equal(routeTarget({...gem,frame:-1},1),null);
assert.equal(routeTarget({...base,sky:{ball:{wait:5}}},0),null);
assert.equal(routeTarget({...base,sky:{wallet:{owner:1}}},0).label,'HOT');
assert.equal(routeTarget({...base,mode:'rug',event:{x:1,z:0}},0).label,'RIVAL');
assert.equal(routeTarget({...base,players:[{lives:0},players[1]]},0),null);

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400&&/^\/(arena|pet)\//.test(new URL(r.url()).pathname))errors.push(r.status()+' '+r.url());});
const loc=s=>page.locator(s);
const fit=async s=>assert(await loc(s).evaluate(e=>{
 const r=e.getBoundingClientRect();
 return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
}),s+' outside viewport at '+page.viewportSize().width);
const lobby=async()=>{
 await loc('#champ canvas').waitFor();
 assert(await page.evaluate(()=>window.top===window&&document.body.dataset.screen==='battle'&&!document.querySelector('.card .arenaHome,axo-pet-host')));
};
try{
 await page.goto(home+'/?view=compact-intel&stream=home',{waitUntil:'domcontentloaded'});
 await loc('#axoPlay').waitFor();
 for(const width of [320,360,375,390,430,475,506,576,768,801,920,1120,1280,1320,1366,1380,1439,1440,1600]){
  await page.setViewportSize({width,height:768});
  await fit('#axoPlay');await fit('#axoRaids');await fit('#walletButton');
  assert(await loc('#axoPlay span').isVisible(),'Keep the label on mobile');
  assert(await page.evaluate(()=>{
   const bounds=s=>document.querySelector(s).getBoundingClientRect();
   const play=bounds('#axoPlay'),buy=bounds('.axo-buy-link'),wallet=bounds('#walletButton');
   const raids=bounds('#axoRaids');
   return buy.right<=play.left&&play.right<=raids.left&&raids.right<wallet.left&&Math.abs(play.top-wallet.top)<8;
  }),'Arena and wallet share a row at '+width);
 }
 await loc('#axoPlay').click();await page.waitForURL(home+'/arena/');await lobby();
 assert((await page.title()).includes('AXO Arena'));
 await loc('.consoleBar [data-action=expand]').click();
 await page.waitForFunction(()=>document.fullscreenElement||document.body.classList.contains('cinema'));
 await loc('.consoleBar [data-action=expand]').click();
 await page.waitForFunction(()=>!document.fullscreenElement&&!document.body.classList.contains('cinema'));
 for(const [width,height] of [[320,640],[390,844],[568,320],[814,392],[1024,768],[1280,720]]){
  await page.setViewportSize({width,height});
  await fit('.gameBrand .streamsExit');await fit('.viewKey[data-action=expand]');await fit('.viewKey[data-action=system]');await fit('.playPractice');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.getElementById('gameShell').clientHeight===innerHeight));
 }
 await loc('[data-action=allGames]').first().click();
 const gallery=loc('#browse [data-browse-stage]');
 assert.equal(await gallery.count(),11);
 assert.deepEqual(await gallery.evaluateAll(items=>items.map(i=>i.dataset.browseStage).sort()),
  await loc('#challenge option').evaluateAll(items=>items.map(i=>i.value).sort()));
 await loc('[data-browse-stage=rugfall]').click();
 assert.equal(await loc('#challenge').inputValue(),'rugfall');
 await loc('.districts [data-mode=rugfall]').press('ArrowRight');
 assert.equal(await loc('#challenge').inputValue(),'whale','One stage per key press');
 await loc('[data-action=tour]').click();
 await loc('.tour #map canvas').waitFor();
 assert(await loc('.tour #map').evaluate(m=>m.clientHeight===innerHeight&&m.clientWidth===innerWidth));
 await loc('#tourZoom').click();assert.equal(await loc('#tourZoom').getAttribute('aria-pressed'),'true');
 await loc('.tour [data-nav=battle]').click();await lobby();
 await page.reload();await lobby();
 assert.equal(await loc('#challenge').inputValue(),'whale');
 await page.keyboard.press('Enter');
 await loc('#map canvas').waitFor();
 assert.equal(await loc('.card.matchHud').count(),0);
 assert(await loc('#map').evaluate(m=>m.clientHeight===innerHeight&&m.clientWidth===innerWidth));
 await loc('.liveTop [data-nav=battle]').click();await lobby();
 await loc('.gameBrand .streamsExit').click();await loc('#axoPlay').waitFor();
 assert.equal(new URL(page.url()).pathname,'/');
 await page.goto(home+'/arena?mode=ball');await lobby();
 assert.equal(await loc('#challenge').inputValue(),'ball');
 assert.equal(new URL(page.url()).pathname,'/arena/');
 await page.goto(home+'/?view=compact-intel&room=pet#battle',{waitUntil:'domcontentloaded'});
 await page.waitForURL(home+'/arena/#battle');await lobby();
 assert.deepEqual(errors,[]);
 console.log('Arena passed • Streams entry and return, 11 games, 6 layouts, fullscreen, objectives, keyboard practice and legacy links.');
}finally{await browser.close();}
