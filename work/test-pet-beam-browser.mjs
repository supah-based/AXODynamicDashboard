// Exercise the actual room event, pooled Three.js impact and GPU shader
// together, on an isolated local page with no wallet or gameplay writes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,
 args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
 await page.route('**/pet/beam-proof',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 await page.goto(origin+'/pet/beam-proof');
 const samples=await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {energyBeam}=await import('./beams.js');
  const {impactPool}=await import('./impacts.js');
  const {clearFX}=await import('./fx.js');
  const {event}=await import('./axo-pet-melee.mjs');
  const {fighter,reef}=await import('./reef.js');
  const {kits}=await import('./axo-pet-combat.mjs');
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,30);
  const renderer=new T.WebGLRenderer();renderer.setSize(240,240);
  camera.position.z=10;
  // Check real pixels as well as object transforms. A black or failed
  // shader can still have a valid material and the expected uniforms.
  const beam=energyBeam(scene),gl=renderer.getContext(),pixels=new Uint8Array(64*4);
  function width(move){
   beam(.22,0,move,{x:-2,y:0,z:0},{x:2,y:0,z:0});
   renderer.render(scene,camera);
   check(renderer.info.render.calls===1,'One beam should take one draw');
   gl.readPixels(120,88,1,64,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let lit=0;
   for(let i=0;i<pixels.length;i+=4)if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>54)lit++;
   return lit;
  }
  const light=width(1),ultimate=width(5);
  check(light>0&&ultimate>light,'Missing core or ultimate failed to broaden');
  beam(1);check(!scene.children[0].visible,'Expired beam remained visible');
  clearFX(scene);scene.clear();

  const game=reef([fighter(0,{form:0}),fighter(1,{form:1})],'duel',false);
  const [a,b]=game.players,draw=impactPool(scene,0);
  const active=()=>scene.children.filter(m=>m.name==='Strike beam'&&m.visible);
  const cases=[['hit',1],['hit',3],['hit',4],['hit',5],['block',4],['parry',3],['miss',5],['hit',11]];
  const patterns=new Set();
  let n=0;
  for(const [form,kit] of kits.entries())for(const [kind,move] of cases){
   const label=kit.name+' '+kind+' '+move;
   const guarded=kind==='block'||kind==='parry',miss=kind==='miss';
   const t=++n;
   game.frame=t*30;
   Object.assign(a,{gear:{form},x:-1.6,h:.2,z:0,aimX:1,aimZ:0});
   Object.assign(b,{x:1.6,h:.3,z:0});
   const shot={x:1.79,h:.79,z:.12,dx:-1,dz:0};
   event(game,kind,0,miss?0:1,move,kind==='hit'?15:0,false,move===11?shot:null);
   // Positions can change between simulation and rendering. The effect
   // must preserve the recorded origin and stop at the old contact.
   a.x=-2.83;b.x=2.86;
   camera.position.set(Math.sin(t)*9,Math.cos(t)*3,Math.cos(t)*8);
   camera.lookAt(0,1,0);
   draw(game,camera,t,false,true);
   draw(game,camera,t+.083,false,true);
   renderer.render(scene,camera);
   check(active().length===1,label+' duplicate or missing beam');
   const u=active()[0].material.uniforms,from=u.startAt.value,to=u.endAt.value;
   patterns.add(u.pattern.value.toArray().join(','));
   check(u.tint.value.equals(new T.Color(kit.color)),label+' wrong tint');
   check(!!u.guard.value===guarded&&!!u.miss.value===miss,label+' stale contact flags');
   if(move===11){
    check(from.x>to.x&&to.x===shot.x&&to.y===shot.h&&to.z===shot.z,label+' retraced to the shooter');
   }else{
    check(from.x>-1.6&&from.x<-1,label+' lost the recorded attack origin');
    if(guarded)check(to.x>.8&&to.x<1.3,label+' crossed the shield');
    else if(!miss)check(to.x===1.6,label+' lost the recorded contact');
   }
   scene.traverse(m=>check(m.matrixWorld.elements.every(Number.isFinite),label+' nonfinite transform'));
   draw(game,camera,t+.21,false,true);
   if(move===1||miss)check(!active().length,label+' short lash persisted');
   if(move===5&&!miss)check(active().length===1,label+' ultimate cut off');
   draw(game,camera,t+.89,false,true);
   check(!active().length,label+' duplicate snapshot restarted the effect');
  }
  check(patterns.size===kits.length,'Repeated form pattern');
  event(game,'hit',0,1,5,21);
  draw(game,camera,n+1,false,true);
  check(active().length===1,'Missing active beam before reduced motion');
  draw(game,camera,n+1.02,true);
  check(scene.children.every(m=>!m.visible),'Reduced motion retained a contact');
  draw(game,camera,n+1.04,false,true);
  check(!active().length,'Resuming motion replayed the contact');
  clearFX(scene);renderer.dispose();

  // In the daily duel the shot leaves the current pose, then the
  // leading edge arrives exactly at the turn's official impact time.
  const {paintedFighter,sheet}=await import('./sprites.js');
  const {playTurn,attachFX}=await import('./fx.js');
  const {timing}=await import('./battle.js');
  for(const [form,kit] of kits.entries()){
   const gear={form,tool:1},atlas=sheet(gear);
   await atlas.loading;await atlas.motionReady;
   const duel=new T.Scene(),flash=new T.PointLight(),f=paintedFighter(duel,0,gear,1,false);
   attachFX(duel,f,kit.color,true,0);
   const beam=duel.getObjectByName('Strike beam'),u=beam.material.uniforms;
   for(const move of ['pet','burst']){
    const battle={form,enemy:100,hp:100,log:[{move,dealt:12,enemy:'Jab'}]};
    const {impact}=timing(move);
    const step=(beat,reduced=false)=>playTurn([f],flash,battle,1,beat,reduced);
    step(impact*.42);check(!beam.visible,'Premature '+move+' on '+kit.name);
    step(impact*.91);check(beam.visible&&u.endAt.value.x<1.54,'Lost leading edge on '+kit.name);
    step(impact);check(beam.visible&&Math.abs(u.endAt.value.x-1.54)<1e-5,'Wrong contact on '+kit.name);
    check(u.startAt.value.x>f.model.position.x&&u.startAt.value.distanceTo(u.endAt.value)>.4,'Wrong cast origin on '+kit.name);
    step(impact+.201);check(!beam.visible,'Stale cast on '+kit.name);
    battle.log[0].enemy='Shell';
    step(impact);check(beam.visible&&u.guard.value===1&&u.endAt.value.x<1.25,'Missed guard on '+kit.name);
    step(impact,true);check(!beam.visible,'Reduced motion cast on '+kit.name);
   }
   clearFX(duel);
  }
  return n;
 });
 assert.equal(samples,80);
 assert.deepEqual(errors,[]);
 console.log('PASS',samples,'live beam samples covering all forms, GPU output, shields, projectile direction, lifetime and reduced motion, plus 20 daily special and ultimate sequences.');
}finally{await browser.close();}
