// Real Chrome audio graph, source scheduling measured before the device.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import http from 'node:http';
import {communityAsset} from './axo-community-store.mjs';

const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/'){
  res.writeHead(200,{'content-type':'text/html'});
  return res.end('<button id="greet">Hello</button><div id="audio"></div>');
 }
 if(await communityAsset(process.cwd(),req,res,u))return;
 res.writeHead(404);res.end();
});
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/';
 await page.goto(url);
 await page.evaluate(async()=>{
  window.calls=[];
  const start=OscillatorNode.prototype.start,set=AudioParam.prototype.setValueAtTime,starts=new WeakMap();
  AudioParam.prototype.setValueAtTime=function(n,t){starts.set(this,n);return set.call(this,n,t);};
  OscillatorNode.prototype.start=function(...args){calls.push([starts.get(this.frequency),this.type]);return start.apply(this,args);};
  window.fx=await import('/pet/sound.js');
  document.querySelector('#audio').innerHTML=fx.soundButton();
  document.querySelector('#greet').onclick=()=>fx.denSound('hello',0);
  fx.denSound('hello',0);
 });
 const count=()=>page.evaluate(()=>calls.length);
 assert.equal(await count(),0);
 await page.click('#greet');
 await page.waitForFunction(()=>calls.length===1,null,{timeout:3500});
 await page.evaluate(async()=>{
  for(let i=1;i<10;i++){
   await new Promise(r=>setTimeout(r,370));
   fx.denSound('hello',i);
   fx.denSound('hello',i);
  }
 });
 assert.equal(await count(),10);
 assert.equal(await page.evaluate(()=>new Set(calls.map(c=>c[0])).size),10);
 await page.evaluate(()=>{
  const g={mode:'reef',frame:-1,serial:0,players:[{lives:1,x:0,h:0,vy:0,gear:{}}]};
  fx.beginAudio(g);
  g.frame=0;fx.matchSound(g,0);fx.matchSound(g,0);window.game=g;
 });
 assert.equal(await count(),11);
 await page.waitForTimeout(140);
 await page.evaluate(()=>{
  Object.assign(game.players[0],{notice:'heal',flash:42});game.frame=2;
  fx.matchSound(game,0);fx.matchSound(game,0);
 });
 assert.equal(await count(),12);
 await page.click('[data-audio]');await page.waitForTimeout(120);
 await page.evaluate(()=>fx.denSound('correct',2));
 assert.equal(await count(),12);
 assert.equal(await page.getAttribute('[data-audio]','aria-pressed'),'false');
 await page.reload();
 await page.evaluate(async()=>{
  const sound=await import('/pet/sound.js');
  document.querySelector('#audio').innerHTML=sound.soundButton();
 });
 assert.equal(await page.getAttribute('[data-audio]','aria-pressed'),'false');
 await page.addInitScript(()=>{window.AudioContext=undefined;});
 await page.reload();
 await page.evaluate(async()=>{
  const sound=await import('/pet/sound.js');
  document.querySelector('#audio').innerHTML=sound.soundButton();
  document.querySelector('#greet').onclick=()=>sound.denSound('care',5);
 });
 await page.click('[data-audio]');await page.click('#greet');
 assert.deepEqual(errors,[]);
 console.log('Pet sound passed • 10 local voices, gestures, repeated taps and frames, pickup, mute persistence and missing audio support.');
}finally{await browser?.close();server.close();}
