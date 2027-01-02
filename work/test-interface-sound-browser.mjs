import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1250,height:940}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.axSoundProbe={starts:0,levels:[]};
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
   window.axSoundProbe.starts++;return start.apply(this,args);
  };
  const amp=AudioParam.prototype.linearRampToValueAtTime;
  AudioParam.prototype.linearRampToValueAtTime=function(value,...args){
   window.axSoundProbe.levels.push(value);return amp.call(this,value,...args);
  };
 });
 const count=()=>page.evaluate(()=>window.axSoundProbe.starts);
 await page.goto((process.env.AXO_TEST_URL||'http://127.0.0.1:43187')+'/?view=compact-intel&room=today',{waitUntil:'domcontentloaded',timeout:60000});
 const settings=page.locator('dialog.ax-preferences'),open=()=>page.locator('[data-ax-display]').first().click();
 await page.locator('axo-scout-hub h1').first().waitFor();
 assert.equal(await count(),0);
 await open();
 assert.equal(await count(),2);
 const sound=settings.locator('[data-ax-sound]'),volume=settings.locator('[data-ax-volume]');
 assert.equal(await volume.inputValue(),'32');
 await sound.uncheck();
 assert.equal(await volume.isDisabled(),true);
 await page.keyboard.press('Escape');
 await page.locator('[data-more-views]').first().click();
 await page.locator('[data-desk-page=alpha]').first().click();
 await page.waitForTimeout(150);
 assert.equal(await count(),2);
 await open();
 await sound.check();
 await page.waitForTimeout(160);
 await volume.press('ArrowRight');
 assert.equal(await volume.inputValue(),'33');
 assert.equal(await count(),6);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('axo-interface-audio-v1'))),{enabled:true,volume:33});
 await page.keyboard.press('Escape');
 await page.waitForTimeout(125);
 await page.evaluate(()=>document.querySelector('[data-desk-page=today]').click());
 await page.waitForTimeout(150);
 assert.equal(await count(),6,'scripted navigation stays silent');
 await page.evaluate(()=>document.documentElement.classList.add('axo-voice-active'));
 await open();
 assert.equal(await count(),6,'no tap over a voice session');
 await page.evaluate(()=>document.documentElement.classList.remove('axo-voice-active'));
 await page.setViewportSize({width:320,height:680});
 assert(await settings.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.equal(await page.evaluate(()=>Math.max(...window.axSoundProbe.levels)),.085);
 assert.deepEqual(errors,[]);
 console.log('PASS Streams audio · trusted taps only, quiet mix, mute, persisted volume, live voice suppression and 320px controls');
}finally{await browser.close();}
