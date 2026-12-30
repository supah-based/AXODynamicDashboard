import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const padFile=fileURLToPath(new URL('./axo-pet-pad.js',import.meta.url));
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('https://axo.test/**',r=>new URL(r.request().url()).pathname==='/pad.js'
  ?r.fulfill({path:padFile,contentType:'text/javascript'})
  :r.fulfill({body:'<meta name="viewport" content="width=device-width"><style>#stick{width:128px;height:128px;touch-action:none}</style><main class="matchHud"><div id="controls"></div><button id="matchMenu">Menu</button><dialog id="menu"><button id="resumeFight">Resume</button></dialog></main>',contentType:'text/html'}));
 await page.goto('https://axo.test/');
 await page.evaluate(async()=>{
  const {mountDeck}=await import('/pad.js');
  const move={name:'skill'};
  window.deck=mountDeck({kit:{super:move,ultimate:move,toss:move},sky:true,local:true,menu:document.querySelector('#menu'),active:()=>true});
 });
 const joy=await page.locator('#stick').boundingBox();
 const flick=async()=>page.touchscreen.tap(joy.x+108,joy.y+28);
 const read=()=>page.evaluate(()=>window.deck.read());
 await flick();await page.locator('#evade').tap();
 let held=await read();
 assert.ok(held.x>.65&&held.z<-.6&&held.jump&&held.dash,JSON.stringify(held));
 held=await read();assert(!held.dash&&!held.x&&!held.z&&!held.jump);
 await flick();await page.keyboard.press('p');await page.keyboard.press('p');
 held=await read();assert(!held.x&&!held.z&&!held.jump);
 const responses=await page.evaluate(()=>{
  let y=0;
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{connected:true,mapping:'standard',axes:[0,y],buttons:[]}]});
  return [-.7,-.59,-.615,-.42,-.75].map(v=>{y=v;deck.poll();return deck.read().jump});
 });
 assert.deepEqual(responses,[true,true,true,false,true]);
 assert.deepEqual(errors,[]);
 console.log('PASS Chrome touch flick, pause reset and gamepad deadzone hysteresis.');
}finally{await browser.close()}
