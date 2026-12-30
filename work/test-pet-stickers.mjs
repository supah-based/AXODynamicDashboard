import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {powers} from './axo-pet-field.mjs';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
const audioStarts=()=>{
 window.clips=[];
 const start=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(t,at,len){
  if(this.context.state==='running')window.clips.push({t,at,len,atlas:this.buffer.duration});
  return start.apply(this,arguments);
 };
};
const page=await browser.newPage({viewport:{width:1340,height:940}});
page.on('pageerror',err=>errors.push(err.message));
page.on('console',message=>{
 if(/Shader Error|INVALID_OPERATION|WebGL context lost|3D presentation unavailable/.test(message.text()))errors.push(message.text().slice(0,320));
});
page.on('response',r=>{
 if(r.status()>=400&&new URL(r.url()).pathname.startsWith('/pet/'))errors.push(r.status()+' '+r.url());
});
page.setDefaultTimeout(40000);
await page.addInitScript(audioStarts);
const button=(key,value)=>page.locator('button[data-'+key+'="'+value+'"]').first();
const click=async(k,v)=>{
 if(k==='mode'&&await page.locator('#browse').isVisible())k='browse-stage';
 if(['mode','launch','stage'].includes(k)&&!await button(k,v).isVisible())await button('action','allGames').click();
 await button(k,v).click();
};
const nav=t=>click('nav',t);
const models=[];
page.on('request',req=>{if(/\.glb(?:$|\?)|\/(model|GLTFLoader|SkeletonUtils)\.js/.test(req.url()))models.push(req.url());});
const fit=async()=>{
 const problems=await page.evaluate(()=>[...document.querySelectorAll('.lineup button,.schools button,#special,.casting,.liveTop,#roster,#controls,.tide,.games,.games button,.playbar,.stageToggle,.fieldGuide,.fieldOptions,.orbit,.visitWorld,.fightKit,.moves,.moves button,.buttons,.audioToggle')].filter(n=>n.scrollWidth>n.clientWidth+2||n.getBoundingClientRect().right>innerWidth+2).map(n=>n.outerHTML.slice(0,130)));
 assert.deepEqual(problems,[]);
};
try{
 await page.route('**/api/pet/state',r=>r.fulfill({json:{now:Date.now(),owner:null,pet:null,calls:[],candidates:[]}}));
 await page.addInitScript(()=>{if(!localStorage.getItem('axo-pet-render'))localStorage.setItem('axo-pet-render','model');});
 await page.goto(home+'/pet/#fighter');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-render')),'hd');
 await page.locator('#duel canvas').waitFor();
 assert.equal(await button('render','hd').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-form]').count(),10);
 assert.equal(await page.locator('[data-species]').count(),6);
 for(let i=0;i<8;i++){
  await click('form',i);await click('species',Math.min(5,i));
  await page.waitForFunction(()=>!document.querySelector('#duel')?.dataset.loading);
  const ultimate=['Whale Wake','Gas Wars','Short Squeeze','Much Moon','Rug Pull','Cold Storage','Chill Yield','Dumpster Dive'][i];
  const special=['Whale Bid','Gas Boost','Bear Trap','Diamond Paws','Liquidity Grab','Ice Slide','Zen Reserve','Loot Swipe'][i];
  assert((await button('action','demo').textContent()).includes(ultimate));
  assert((await button('action','demoPet').textContent()).includes(special));
  const index=await page.evaluate(()=>window.clips.length);
  const old=await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1'));
  await click('action','demo');
  assert.equal(await page.locator('.ultSlate strong').textContent(),ultimate);
  await page.waitForFunction(()=>!!document.querySelector('.demo:enabled'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1')),old);
  const fx=await page.evaluate(index=>window.clips.slice(index).filter(c=>c.atlas===12),index);
  assert.equal(fx.length,1,ultimate+' should have one signature sound');
  assert.equal(fx[0].at,[0,1,2,3,4,1,0,2][i]*2.4);
  {
   await click('action','demoPet');
   await page.locator('.demo:enabled').waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1')),old);
  }
  assert.match(await page.locator('.fighter.hero img').getAttribute('src'),/arena-\w+-idle\.webp/);
 }
 const saved=await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1'));
 assert(await page.evaluate(()=>window.clips.length>0),'Audio should start from a user gesture');
 const speakers=page.locator('[data-audio]');
 await speakers.click();
 const before=await page.evaluate(()=>window.clips.length);
 await click('action','demoChain');
 await page.locator('.demo:enabled').waitFor();
 assert.equal(await page.evaluate(()=>window.clips.length),before,'Mute gates the whole chain');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1')),saved);
 await click('form',4);
 await page.reload();await page.locator('#duel canvas').waitFor();
 assert.equal(await button('form',4).getAttribute('aria-pressed'),'true');
 assert.equal(await speakers.getAttribute('aria-pressed'),'false');
 await speakers.click();
 await page.locator('.fightKit').getByText(/Liquidity Grab/).waitFor();
 await click('action','demoPet');await page.locator('.demo:enabled').waitFor();
 assert(await page.evaluate(()=>window.clips.some(c=>c.at===1.805)),'Frog has its own sound');
 await page.setViewportSize({width:320,height:780});
 for(const [width,height] of [[320,690],[390,844],[768,980],[920,410],[1340,940]]){
  await page.setViewportSize({width,height});await fit();
 }
 await click('action','toPlay');await page.locator('#champ canvas').waitFor();
 assert.equal(await page.locator('[data-mode]').count(),11);
 assert.equal(await page.locator('.fieldGuide>div').count(),Object.keys(powers).length);
 for(const [mode,venue,width] of [['classic','reef',320],['duel','launch',1280],['diamond','tank',390]]){
  await page.setViewportSize({width,height:830});
  await click('mode',mode);
  assert.equal(await page.locator('#challenge').inputValue(),mode);
  await click('action','tour');
  await page.locator('.tour #map canvas').waitFor();
  assert.equal(await page.locator('#map').getAttribute('data-venue'),venue);
  await page.locator('#rotate').click();
  assert.equal(await page.locator('#rotate').textContent(),'Spin');
  const box=await page.locator('#map canvas').boundingBox();
  await page.mouse.move(box.x+box.width*.34,box.y+box.height*.52);
  await page.mouse.down();await page.mouse.move(box.x+box.width*.62,box.y+box.height*.32);await page.mouse.up();
  await page.locator('#turnRight').click();
  await fit();
  if(mode==='diamond'){
   await click('action','practice');
   await page.locator('#roster span').first().waitFor();
   assert.equal(await page.locator('#map').getAttribute('data-venue'),venue);
  }
  await page.locator('.liveTop [data-nav=battle]').click();
  await page.locator('#champ canvas').waitFor();
 }
 await click('stage','plain');assert(await page.locator('.fieldGuide').isHidden());
 await click('mode','duel');await click('launch','practice');await page.locator('#map canvas').waitFor();
 assert.equal(await page.locator('.live .small').getByText(/gold crates/).count(),0);
 await page.locator('.liveTop [data-nav=battle]').click();
 await page.locator('#champ canvas').waitFor();
 await click('stage','arcade');assert(await page.locator('.fieldGuide').isVisible());await click('action','closeBrowse');
 assert(await page.evaluate(async()=>{
  const {sheet}=await import('./sprites.js');
  const all=await Promise.all([0,1,2,3,4,5,6,7].map(async form=>{
   const atlas=sheet({form});await atlas.loading;await atlas.motionReady;
   return [atlas.rig,atlas.motion,atlas.action].every(x=>x?.image.width===1536&&x?.image.height===1024);
  }));
  return all.every(Boolean);
 }));
 for(const challenge of ['climb','wallet','ball','bags','rug','duel','diamond','classic']){
  await page.setViewportSize({width:375,height:812});
  if(challenge==='diamond'||challenge==='duel')await click('mode',challenge);
  else await page.locator('#challenge').selectOption(challenge);
  assert.equal(await button('mode',challenge).getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#challenge').inputValue(),challenge);
  assert.equal(await button('action','practice').textContent(),challenge==='duel'?'Practice vs 1 bot':'Practice vs 3 bots');
  await click('action','practice');await page.locator('#map canvas').waitFor();
  await fit();
  assert.equal(await page.locator('#roster span').count(),challenge==='duel'?2:4);
  assert.equal(await page.locator('#map').getAttribute('data-venue'),['classic','climb'].includes(challenge)?'reef':['duel','rug','ball'].includes(challenge)?'launch':'tank');
  if(['bags','diamond','climb','ball'].includes(challenge))assert.equal(await page.locator('#roster .balance').count(),4);
  else if(challenge==='rug')await page.locator('#verdict.danger').waitFor();
  await page.waitForFunction(()=>document.querySelector('#clock')?.textContent.endsWith('s'));
  if(['climb','wallet','ball'].includes(challenge))await page.locator('#objective:not([hidden])').waitFor();
  if(challenge==='climb'){
   const lens=page.locator('#cameraMode');
   await lens.click();assert.equal(await lens.getAttribute('aria-pressed'),'true');
   await lens.click();assert.equal(await lens.getAttribute('aria-pressed'),'false');
   for(const [key,move] of [['r','toss'],['c','smash']]){
    await page.keyboard.down(key);
    await page.waitForFunction(move=>document.getElementById(move)?.textContent.endsWith('s')&&document.getElementById(move).textContent.includes('.'),move);
    await page.keyboard.up(key);
   }
  }
  assert.match(await page.locator('#special').getAttribute('aria-label'),/Rug Pull/);
  assert.match(await page.locator('#petStrike').getAttribute('aria-label'),/Liquidity Grab/);
  await page.keyboard.down('f');
  await page.waitForFunction(()=>document.querySelector('#special')?.textContent.endsWith('s'));
  await page.keyboard.up('f');await fit();
  if(challenge==='duel'){
   await page.keyboard.down('e');
   await page.waitForFunction(()=>document.querySelector('#petStrike')?.textContent.endsWith('s'));
   await page.keyboard.up('e');
   await fit();
  }
  if(challenge==='classic')await page.locator('#verdict.tideAlert').waitFor();
  await page.locator('.liveTop [data-nav=battle]').click();
  await page.locator('#champ canvas').waitFor();
 }
 assert.deepEqual(models,[],'HD mode should skip all 3D fighter downloads');
 await click('action','changePet');
 assert.equal(await button('render','model').count(),0);
 for(const render of ['hd','ink']){
  await click('render',render);await page.locator('#duel canvas').waitFor();
  await click('action','toPlay');await click('mode','duel');await click('action','practice');await page.locator('#map canvas').waitFor();
  await page.waitForFunction(()=>document.querySelector('#clock')?.textContent.endsWith('s'));
  await page.keyboard.down('d');await page.keyboard.down('j');await page.waitForTimeout(240);
  await page.keyboard.up('j');await page.keyboard.up('d');
  await page.locator('.liveTop [data-nav=battle]').click();await click('action','changePet');await page.locator('#duel canvas').waitFor();
 }
 assert.match(await page.locator('.fighter.hero img').getAttribute('src'),/ink\/frog-5\.webp/);
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('action','demo');await page.locator('.demo:enabled').waitFor();
 assert.equal(await page.locator('.ultSlate').count(),0);
 await click('action','begin');
 assert((await button('move','burst').textContent()).includes('Rug Pull'));
 await click('move','pulse');
 await page.getByText('Turn 2 / 12').waitFor();
 assert.equal(await page.locator('.pow').count(),0);
 await button('move','vault').waitFor();
 await click('move','vault');
 await page.getByText('Turn 3 / 12').waitFor();
 const recent=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('axo-pet-preview-1')).battle.log[0]);
 assert.equal((await recent()).strike,7);assert.equal((await recent()).delta,0);
 assert(await button('move','guard').isDisabled());
 await click('move','pulse');assert.equal((await recent()).strike,8);
 await click('move','pulse');assert.equal((await recent()).strike,9);
 assert.equal(await page.locator('.finalWord').count(),0);
 assert.deepEqual(models,[],'No fighter models or loaders in either sprite style');
 assert.deepEqual(errors,[]);
 console.log('Chrome passed • 144 poses, pet specials, sound, mute persistence, three arena tours, all sixteen signature moves, eight responsive challenges, camera switch, ranged and slam controls, ultimates and both sprite styles.');
}finally{await browser.close();}
