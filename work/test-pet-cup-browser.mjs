import {signedArena} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const p=await browser.newPage({viewport:{width:1376,height:862},reducedMotion:'reduce',hasTouch:true});
p.on('pageerror',err=>errors.push(err.message));
p.on('response',r=>{if(r.status()>=400&&new URL(r.url()).pathname.startsWith('/pet/'))errors.push(r.status()+' '+r.url());});
p.setDefaultTimeout(20000);
const tap=sel=>p.locator(sel).tap();
const snap=async name=>{if(process.env.AXO_CAPTURE_DIR)await p.screenshot({path:process.env.AXO_CAPTURE_DIR+'/Arcade-'+name+'.png'});};
try{
 // Keep the game clock deterministic while switching between participant and spectator.
 await p.addInitScript(()=>{
  const native=window.setInterval;
  window.setInterval=function(callback,ms,...a){
   if(Math.abs(ms-1000/30)<.01){window.bout=callback;return 0;}
   return native(callback,ms,...a);
  };
 });
 await signedArena(p);
 await p.goto(home+'/pet/#battle');
 const manifest=await p.request.get(home+'/pet/app.webmanifest');
 assert(manifest.ok());const app=await manifest.json();
 assert.equal(app.start_url,'/pet/#battle');
 for(const icon of app.icons)assert((await p.request.get(home+icon.src)).ok());
 await p.locator('#champ canvas').waitFor();
 assert.equal(await p.locator('[data-mode]').count(),11);
 // Verified players can cycle through fighters. A passive belongs to a hatch, never the displayed form.
 const fighter=p.locator('.fighterKey small'),first=await fighter.innerText();
 assert.match(first,/fighter/i);
 await tap('[data-cycle="1"]');
 await p.waitForFunction(label=>document.querySelector('.fighterKey small')?.innerText!==label,first);
 assert.notEqual(await fighter.innerText(),first);
 await p.locator('.traitChip').getByText('Hatch traits').waitFor();
 await tap('[data-cycle="-1"]');
 await p.waitForFunction(label=>document.querySelector('.fighterKey small')?.innerText===label,first);
 await p.locator('.traitChip').getByText('Hatch traits').waitFor();
 const fit=async()=>{
  const sizes=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,innerHeight,document.documentElement.scrollHeight]);
  assert.equal(sizes[0],sizes[1],String(sizes));assert.equal(sizes[2],sizes[3],String(sizes));
  const box=await p.locator('.playPractice').boundingBox();
  assert(box&&box.y+box.height<=sizes[2]);
 };
 await tap('.consoleBar [data-action=expand]');await p.locator('body.maximized').waitFor();
 await tap('.consoleBar [data-action=expand]');await p.locator('body:not(.maximized)').waitFor();
 await tap('.consoleBar .idTag');await p.locator('#access').waitFor();await p.keyboard.press('Escape');
 for(const [mode,width,height] of [['vault',1376,862],['rugfall',390,844],['whale',812,375]]){
  await p.setViewportSize({width,height});await tap('[data-mode='+mode+']');await fit();
  await p.waitForTimeout(500);await snap('lobby-'+mode);
  await tap('.playPractice');await p.locator('#map canvas').waitFor();
  await p.evaluate(()=>{for(let i=0;i<145;i++)window.bout();});
  assert.equal(await p.locator('#roster span').count(),4);
  assert(await p.locator('#objective').isVisible());
  const controls=await p.locator('#controls').boundingBox();assert(controls.y+controls.height<=height);
  await p.waitForTimeout(500);await snap('game-'+mode);
  await tap('.liveTop [data-nav=battle]');await p.locator('#champ canvas').waitFor();
 }
 await tap('[data-format=cup]');assert.equal(await p.locator('#challenge').inputValue(),'rugfall');
 await p.locator('#ante').selectOption('1000');assert.match(await p.locator('#estimate').textContent(),/4,000.*No transfers/);
 await tap('.playPractice');await p.locator('#map canvas').waitFor();
 const rounds=await p.evaluate(()=>{
  const history=[],active=[];let skipped=false;
  for(let n=0;n<15000;n++){
   const label=document.querySelector('#bracket b').textContent;
   if(/^(Playing|Watching)/.test(label)&&!history.includes(label)){
    history.push(label);active.push(!document.querySelector('#controls').hidden);
    if(history.length===2){
     const skip=document.querySelector('.skipBout');
     if(!skip)throw Error('Missing local spectator shortcut');
     skip.click();skipped=true;
    }
   }
   if(/wins|You win!|No champion/.test(label))return {history,active,skipped,final:label};
   window.bout();
  }
  return {history,active};
 });
 assert.equal(rounds.history.length,3,JSON.stringify(rounds));assert.match(rounds.final,/wins|You win!/);
 assert.equal(rounds.skipped,true);
 assert.equal(rounds.active[0],true);assert.equal(rounds.active[1],false);
 assert.deepEqual(errors,[]);
 console.log('Chrome passed • touch controls, home-screen assets, verified profile, fullscreen, three worlds and a complete tournament.',rounds);
}finally{await browser.close();}
