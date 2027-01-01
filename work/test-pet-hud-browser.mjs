// Run against the local Streams server. No login, posted results or wallet.
import {signedArena} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',msg=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost|3D presentation unavailable/.test(msg.text()))errors.push(msg.text().slice(0,200));});
const tap=sel=>page.locator(sel).tap();
const text=sel=>page.locator(sel).textContent();
const tick=n=>page.evaluate(n=>{for(let i=0;i<n;i++)window.bout();},n);
const point=async(sel,id,dx=.5)=>{
 const {x,y,width,height}=await page.locator(sel).boundingBox();
 return {id,x:x+width*dx,y:y+height*.5};
};
try{
 // Keep a deterministic room clock and exercise the standard Gamepad API.
 await page.addInitScript(()=>{
  const native=window.setInterval;
  window.setInterval=function(callback,ms,...a){
   if(Math.abs(ms-1000/30)<.01){window.bout=callback;return 0;}
   return native(callback,ms,...a);
  };
  window.controller=[];
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.controller});
  const start=AudioBufferSourceNode.prototype.start;
  window.sounds=[];
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.context.state==='running')window.sounds.push(this.loop?'world':'effect');
   return start.apply(this,args);
  };
 });
 let release;
 const art=new Promise(resolve=>{release=resolve;});
 await page.route('**/pet/arena-penguin.webp',async route=>{await art;await route.continue();});
 await signedArena(page);
 await page.goto(home+'/pet/#battle');
 await page.locator('#champ canvas').waitFor();
 await page.getByRole('button',{name:'Replay fighter entrance'}).press('Enter');
 assert(await page.locator('#champ canvas').isVisible());
 await tap('.playPractice');await page.locator('.arenaLoader').waitFor();
 assert.equal(await page.evaluate(()=>typeof window.bout),'undefined','No simulation before loading');
 release();await page.locator('#map canvas').waitFor();
 assert.equal(await text('#clock'),'Ready · 3');
 assert.equal(await text('#countIn'),'3');
 await tick(64);assert.equal(await text('#countIn'),'1');
 await tap('#matchMenu');await tick(60);
 assert.equal(await text('#clock'),'Ready · 1');
 await tap('[data-pace="0.5"]');await tap('[data-bot=still]');
 await page.getByLabel('Arena ambience').fill('32');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-arena-world')),'32');
 await tap('#resumeFight');await tick(50);
 assert.equal(await text('#countIn'),'1');
 await tick(4);assert.equal(await text('#countIn'),'GO!');
 await tick(50);
 assert(await page.locator('#countIn').isHidden());
 assert(await page.locator('#radar').isVisible());
 assert(await page.locator('#playerFlag').isVisible());
 const sounds=await page.evaluate(()=>window.sounds);
 assert(sounds.includes('world')&&sounds.includes('effect'),JSON.stringify(sounds));
 const client=await page.context().newCDPSession(page);
 const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
 const stick=await point('#stick',1,.84),attack=await point('#strike',2);
 await touch('touchStart',stick);
 await touch('touchStart',stick,attack);await tick(2);
 assert(await page.locator('#stick.engaged').count());
 assert(await page.locator('#strike.held').count());
 await touch('touchEnd',attack);await tick(2);
 assert(await page.locator('#stick.engaged').count());
 assert(!await page.locator('#strike.held').count());
 await touch('touchEnd');await tick(2);
 assert(!await page.locator('#stick.engaged').count());
 for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1024,768]]){
  await page.setViewportSize({width,height});
  const layout=await page.evaluate(()=>{
   const rect=e=>e.getBoundingClientRect();
   const cells=[...document.querySelectorAll('.skillDeck button,#stick,.liveTop button')];
   const failures=cells.filter(e=>{
    const r=rect(e);
    const middle=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return !e.contains(middle)||r.left<-.5||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5;
   }).map(e=>e.id||e.outerHTML.slice(0,44));
   const a=rect(document.querySelector('#map canvas')),b=rect(document.querySelector('.liveTop strong'));
   const c=rect(document.querySelector('#clock'));
   return {failures,overlap:b.right>c.left&&b.bottom>c.top,full:a.width===innerWidth&&a.height===innerHeight};
  });
  assert.deepEqual(layout,{failures:[],overlap:false,full:true},width+'px '+JSON.stringify(layout));
 }
 const gamepad=async buttons=>{
  await page.evaluate(buttons=>{
   window.controller=[{mapping:'standard',connected:true,axes:[.06,0],buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))}];
  },buttons);
  await tick(2);
 };
 await gamepad([9]);assert(await page.locator('#fightGuide').isVisible());
 await gamepad([]);await gamepad([9]);assert(await page.locator('#fightGuide').isHidden());
 await gamepad([]);await gamepad([7]);
 assert(await page.locator('[data-input=gamepad]').count());
 assert(await page.locator('#special.held').count());
 await page.evaluate(()=>{window.controller=[];});await tick(1);
 assert(await page.locator('#fightGuide').isVisible(),'Controller disconnect pauses practice');
 await tap('[data-pace="1"]');await tap('#resumeFight');
 await page.keyboard.press('p');assert(await page.locator('#fightGuide').isVisible());
 await page.keyboard.press('Escape');await page.locator('#fightGuide').waitFor({state:'hidden'});
 await page.keyboard.down('d');await tick(4);await page.keyboard.up('d');
 assert(await page.locator('[data-input=keyboard]').count());
 await page.emulateMedia({reducedMotion:'reduce'});await tick(2750);
 assert.equal(await page.locator('#verdict .matchStats b').count(),4);
 const winners=await page.locator('[data-podium]').count();
 assert.equal(await page.locator('[data-podium] img').count(),winners);
 if(winners){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(count=>document.querySelectorAll('[data-podium] canvas').length===count,winners);
 }
 await tap('#verdict [data-action=practice]');await page.locator('#map canvas').waitFor();
 assert.equal(await text('#clock'),'Ready · 3');
 await tap('.liveTop [data-nav=battle]');await page.locator('#champ canvas').waitFor();
 assert.equal(await page.locator('#fightGuide').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Chrome passed • loading gate, countdown, training speed, sound, multitouch, 5 layouts, gamepad, keyboard, recap and restart.');
}finally{await browser.close();}
