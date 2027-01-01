// Isolated Chrome tests. No wallet, provider writes, XP changes or external calls.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {communityAsset} from './axo-community-store.mjs';

const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
  res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
   <link rel="stylesheet" href="/hatchery/main.css"><link rel="stylesheet" href="/hatchery/play.css">
   <button id="open">Return to pet</button>
   <script type="module">
    import {playActivity} from '/hatchery/play.js';
    import {drill} from '/pet/axo-pet-friends.mjs';
    window.start=opts=>{
     window.round=new AbortController();
     window.outcome=null;
     window.sequence=drill(opts.form);
     playActivity({...opts,signal:window.round.signal}).then(ok=>window.outcome=ok);
    };
   </script>`);
  return;
 }
 if(await communityAsset(process.cwd(),req,res,url))return;
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const home='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:840},hasTouch:true});
const loc=s=>page.locator(s);
const dialog=loc('#hatch-play');
const done=loc('[data-hp-done]');
page.setDefaultTimeout(4500);
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url());});
const shot=async label=>{
 if(process.env.AXO_HATCHERY_QA)await dialog.screenshot({path:process.env.AXO_HATCHERY_QA+'/play-'+label+'.png'});
};
async function start(action,form=0,rank=1,extra={}){
 await page.evaluate(o=>window.start(o),{action,form,rank,name:'Moon',symbol:'GEM',...extra});
 await dialog.waitFor();
 assert(await dialog.evaluate(el=>el.open&&el.scrollWidth<=el.clientWidth+1),action+' fits');
 assert(await done.isHidden());
 assert(await dialog.locator('.hp-pet').evaluate(el=>el.clientWidth>=125&&el.clientHeight>=125),action+' shows pet');
 assert.equal(await dialog.locator('[data-pet-form="'+form+'"]').count(),1);
}
async function result(ok){
 await page.waitForFunction(()=>window.outcome!==null);
 assert.equal(await page.evaluate(()=>window.outcome),ok);
 assert.equal(await dialog.count(),0);
}
async function commit(){
 await done.waitFor();
 assert.equal(await page.evaluate(()=>window.outcome),null);
 await done.click();
 await result(true);
}
try{
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.origin!==home||u.pathname.startsWith('/api/')){errors.push(u.origin+u.pathname);return r.abort();}
  return r.continue();
 });
 await page.goto(home);
 await page.waitForFunction(()=>!!window.start);
 await page.evaluate(()=>window.start({form:1,action:'feed',practice:true}));await result(false);
 await start('cuddle');await shot('cuddle');
 const pad=await loc('[data-hp-stroke]').boundingBox();
 const drag=async(box,x,y,dx,dy)=>{
  const left=box.x+x*box.width,top=box.y+y*box.height;
  await page.mouse.move(left,top);await page.mouse.down();
  await page.mouse.move(left+dx,top+dy,{steps:10});await page.mouse.up();
 };
 await drag(pad,.2,.4,pad.width*.7,0);
 assert.equal(await loc('.hp-hit').count(),2);
 await loc('[data-hp-stroke]').tap();await commit();
 await start('train',4,8);await shot('train');
 const seq=await page.evaluate(()=>window.sequence);
 const keys=['pulse','guard','burst'];
 await page.keyboard.press(String((keys.indexOf(seq[0])+1)%3+1));
 assert.equal(await loc('.hp-hit').count(),0);
 for(const move of seq)await page.keyboard.press(String(keys.indexOf(move)+1));
 await commit();
 await start('feed',9,10);await shot('feed');
 const gem=await loc('[data-hp-gem]').boundingBox();
 await drag(gem,.5,.5,90,-84);
 await done.waitFor();
 assert.equal(await done.innerText(),'Feed GEM');
 await page.keyboard.press('Escape');await result(false);
 await start('feed',1);await loc('[data-hp-gem]').tap();await commit();
 await start('play',2,1,{practice:true});
 assert.match(await dialog.innerText(),/practice/i);await shot('catch');
 for(let i=0;i<4;i++)await loc('[data-hp-snack]').tap();
 await commit();
 await start('rest',8,20);await shot('rest');
 for(let i=0;i<3;i++)await loc('[data-hp-light]:enabled').first().tap();
 await loc('.hp-nap').waitFor();await shot('dream');await commit();
 await start('feed');await loc('[data-hp-gem]').tap();await page.evaluate(()=>window.round.abort());await result(false);
 await page.setViewportSize({width:320,height:640});
 await page.emulateMedia({reducedMotion:'reduce'});
 for(let form=0;form<10;form++){
  const action=['feed','train','play','rest','cuddle'][form%5];
  await start(action,form,form+1,{name:'<img src=oops>',symbol:'<img src=bad>'});
  assert.equal(await dialog.locator('img').count(),0);
  assert.equal(await dialog.evaluate(el=>el.getAnimations({subtree:true}).length),0);
  if(form===1)await shot('phone');
  await loc('[data-hp-simple]').tap();
  assert.equal(await dialog.locator('img').count(),0);
  await commit();
 }
 await page.setViewportSize({width:650,height:320});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await start('train',8,11,{paused:true});
 assert.equal(await dialog.evaluate(el=>el.getAnimations({subtree:true}).length),0);
 await shot('landscape');
 await loc('[data-hp-close]').tap();await result(false);
 await start('feed',0,10,{paused:true});await page.keyboard.press('Enter');await commit();
 assert.deepEqual(errors,[]);
 console.log('PASS Hatchery games · strokes, touch catch, combos, sleep, toss, explicit confirmations, cancellation, guest practice, mobile and reduced motion.');
}finally{await browser.close();server.close();}
