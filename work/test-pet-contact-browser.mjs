// Real WebGL and Web Audio on an isolated local page. No gameplay writes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,
 args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
 await page.route('**/pet/contact-proof',r=>r.fulfill({contentType:'text/html',
  body:'<!doctype html><body class="inArena"><button>Start</button></body>'}));
 await page.goto(origin+'/pet/contact-proof');
 await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {reachIndicator,impactPool}=await import('./impacts.js');
  const {clearFX}=await import('./fx.js');
  const {fighter,reef}=await import('./reef.js');
  const check=(v,why)=>{if(!v)throw Error(why);};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);
  const renderer=new T.WebGLRenderer();renderer.setSize(300,300);
  const start=new T.Vector3(0,4,7);
  camera.position.copy(start);camera.lookAt(0,1,0);
  const show=reachIndicator(scene),band=scene.children[0],uniforms=band.material.uniforms;
  const pose={x:1,h:2,z:0,feature:{q:.27}};
  show(pose,3.8,true,true,false);
  check(band.visible&&band.scale.x===3.8&&uniforms.charge.value===.27,'Charge did not match range or release');
  const hostile=uniforms.tint.value.getHex();
  renderer.render(scene,camera);
  show(pose,2.4,false,false,true);
  check(hostile!==uniforms.tint.value.getHex()&&uniforms.charge.value>=1,'Ally and reduced-motion marks');
  show(null);
  check(!band.visible,'Cast remained after interruption');
  const g=window.bout=reef([fighter(0,{form:0}),fighter(1,{form:1})],'duel',false);
  const pool=impactPool(scene,0);
  const event=(kind,precision=false)=>{
   const at=g.frame=++g.serial;
   g.impacts=[{id:at,at,i:0,j:1,kind,x:2,y:0,z:0,dx:0,dz:1,move:3,damage:26,ax:2,ay:0,az:-2,precision}];
   camera.position.copy(start);pool(g,camera,at,false);
   renderer.render(scene,camera);
  };
  const shapes=()=>scene.children.find(r=>r.visible)?.children.filter(o=>o.visible&&o.geometry?.type==='ShapeGeometry');
  event('block');check(camera.position.equals(start),'Camera kick on a block');
  event('hit',true);
  const gold=shapes().at(-1).geometry;
  check(shapes().length===3,'Missing timing seal');
  check(camera.position.x===start.x&&camera.position.y!==start.y,'Depth hit should not jerk the camera sideways');
  camera.position.copy(start);pool(g,camera,2.25,false);
  check(camera.position.equals(start),'Contact recoil persisted across repeated packet');
  event('parry');
  check(shapes().at(-1).geometry!==gold,'Parry and precision share a glyph');
  pool(g,camera,3.1,true);
  check(scene.children.every(o=>!o.visible),'Reduced motion retained a burst');
  clearFX(scene);renderer.dispose();
  window.audio=await import('./sound.js');
  window.clips=[];window.loaded=0;
  const decode=AudioContext.prototype.decodeAudioData,play=AudioBufferSourceNode.prototype.start;
  AudioContext.prototype.decodeAudioData=async function(...args){
   const result=await decode.apply(this,args);loaded++;return result;
  };
  AudioBufferSourceNode.prototype.start=function(...args){
   if(!this.loop)clips.push(args[1]);
   return play.apply(this,args);
  };
 });
 await page.click('button');
 await page.waitForFunction(()=>loaded===2);
 const clips=await page.evaluate(()=>{
  audio.beginAudio(bout);
  const e=bout.impacts[0];e.kind='hit';e.precision=true;
  e.at=bout.frame=e.id=bout.serial=4;
  audio.matchSound(bout,0);
  const count=clips.length;
  audio.matchSound(bout,0);
  audio.silence();
  return {clips,count};
 });
 assert.equal(clips.count,clips.clips.length);
 assert(clips.clips.includes(2.795)&&clips.clips.includes(5.601));
 assert.deepEqual(errors,[]);
 console.log('PASS attack timing, ally contrast, interruption, directional contact, precision, parry, reduced motion and cue deduplication.');
}finally{await browser.close();}
