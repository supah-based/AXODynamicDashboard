// Run against a local Streams server. The gesture, decoding, scheduling,
// mute and exit are real. Hold only the practice clock to replay contacts.
import {signedArena} from './test-pet-passport-fixture.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,
 args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:760}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().endsWith('.wav'))errors.push(r.url()+' '+r.status());});
 await page.addInitScript(()=>{
  const timer=window.setInterval;
  window.setInterval=function(fn,ms,...a){
   if(Math.abs(ms-1000/30)<.01){window.stepRoom=fn;return 0;}
   return timer(fn,ms,...a);
  };
  // Observe real Web Audio nodes without replacing any output or decoding.
  const seen=new WeakMap(),clips=new WeakMap(),started=new WeakMap();
  const bytes=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData;
  const {start,stop}=AudioBufferSourceNode.prototype;
  const events=window.events=[],loaded=window.loaded=[];
  Response.prototype.arrayBuffer=async function(...args){
   const data=await bytes.apply(this,args);
   seen.set(data,this.url.split('/').pop());return data;
  };
  BaseAudioContext.prototype.decodeAudioData=function(data,...args){
   const name=seen.get(data),pending=decode.call(this,data,...args);
   if(name)pending.then(buffer=>{
    clips.set(buffer,name);loaded.push(name);
   },()=>{});
   return pending;
  };
  AudioBufferSourceNode.prototype.start=function(...args){
   start.apply(this,args);
   const item={name:clips.get(this.buffer)||'noise',offset:args[1]||0,length:args[2],
    duration:this.buffer.duration,loop:this.loop,from:this.loopStart,to:this.loopEnd,
    ahead:(args[0]||0)-this.context.currentTime,
    rate:this.playbackRate.value,running:this.context.state==='running',stopped:false};
   events.push(item);started.set(this,item);
  };
  AudioBufferSourceNode.prototype.stop=function(...args){
   stop.apply(this,args);
   const item=started.get(this);if(item)item.stopped=true;
  };
  window.loops=()=>events.filter(e=>e.loop&&!e.stopped);
 });
 await signedArena(page);
 await page.goto(origin+'/arena/?mode=vault#battle');
 await page.locator('#champ canvas').waitFor();
 assert.equal(await page.evaluate(()=>events.length),0,'Autoplay before first gesture');
 await page.locator('.playPractice').click();
 await page.locator('#map canvas').waitFor();
 await page.waitForFunction(()=>typeof stepRoom==='function');
 await page.waitForFunction(()=>{
  stepRoom();
  return loaded.includes('arena-strikes.wav')&&loaded.includes('arena-places.wav')&&
   loops().some(e=>e.name==='arena-places.wav');
 },null,{timeout:10000,polling:70});
 const checkRoom=async from=>{
  const beds=await page.evaluate(()=>loops());
  assert.equal(beds.length,2,'Expected one noise bed and one environment layer');
  const room=beds.find(b=>b.name==='arena-places.wav');
  assert(room?.running&&room.duration>=13.999);
  assert.deepEqual([room.offset,room.from,room.to],[from,from,from+7]);
 };
 await checkRoom(7);
 await page.evaluate(async()=>{
  const sound=await import('/pet/sound.js');
  const {reef,fighter}=await import('/pet/reef.js');
  const {event}=await import('/pet/axo-pet-melee.mjs');
  const g=reef([0,1,2].map(n=>fighter(n,{form:n})),'classic',false);
  g.frame=32;sound.beginAudio(g);
  const once=()=>sound.matchSound(structuredClone(g),0);
  window.repeat=once;
  window.hit=(kind,move)=>{
   g.frame++;
   event(g,kind,0,1,move);
   if(kind==='hit')event(g,kind,0,2,move);
   once();
  };
  const verify=(ok,msg)=>{if(!ok)throw Error(msg);};
  once();
  const strikes=()=>events.filter(e=>e.name==='arena-strikes.wav');
  hit('hit',4);
  const first=events.length;
  for(let i=0;i<5;i++)once();
  verify(events.length===first,'Repeated packet played cues twice');
  hit('block',4);hit('miss',5);
  verify(strikes().length===1,'Blocked, missed or multi-target cast replayed beam');
  hit('break',3);
  const count=events.length;
  once();verify(events.length===count,'Repeated guard break');
  const [beam,glass]=strikes();
  verify(beam?.running&&beam.offset===0&&beam.length===1,'Missing sweep');
  verify(glass?.running&&glass.offset===1&&glass.length===1.8&&glass.rate>1,'Missing fracture');
  sound.silence();
  sound.finishSound(true);
  verify(strikes().length===3&&strikes()[2].offset===1&&strikes()[2].rate<1,'Missing slow finish');
 });
 assert.equal(await page.evaluate(()=>loops().length),0,'World bus still active after replay reset');
 await page.evaluate(()=>repeat());await checkRoom(0);
 await page.evaluate(async()=>{
  const {spotlight}=await import('/pet/sound.js');
  spotlight(8,4,true,.45);
 });
 const speaker=page.locator('.liveTop [data-audio]');
 await speaker.click();
 assert.equal(await speaker.getAttribute('aria-pressed'),'false');
 assert.equal(await page.evaluate(()=>loops().length),0);
 assert(await page.evaluate(()=>events.some(e=>e.name==='arena-strikes.wav'&&e.offset===0&&e.ahead>3&&e.stopped)),
  'Mute failed to cancel a scheduled ultimate');
 assert(await page.evaluate(()=>{
  const n=events.length;hit('hit',5);hit('break',4);
  return events.length===n&&!loops().length;
 }),'A muted packet produced audio');
 await speaker.click();
 await page.evaluate(()=>repeat());
 await checkRoom(0);
 assert.equal(await page.evaluate(()=>events.filter(e=>e.name==='arena-strikes.wav').length),4,'Unmute replayed old strikes');
 await page.locator('.liveTop [data-nav=battle]').click();
 await page.locator('#champ canvas').waitFor();
 assert.equal(await page.evaluate(()=>loops().length),0,'Ambient loop survived match exit');
 for(const name of ['arena-places.wav','arena-strikes.wav']){
  assert.equal(await page.evaluate(name=>loaded.filter(clip=>clip===name).length,name),1,'Decoded twice '+name);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS Actual Web Audio, two venue loops, simultaneous targets, repeated packets, guard breaks, slow finish, mute and match exit.');
}finally{await browser.close();}
