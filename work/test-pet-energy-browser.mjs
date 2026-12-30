// Exercise the actual browser modules, both sprite renderers and pooled GPU
// resources. No wallet access, storage changes, sockets or practice writes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,
 args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage(),errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
try{
 await page.route('**/pet/energy-proof',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
 await page.goto(home+'/pet/energy-proof');
 const n=await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {fighterEnergy}=await import('./energy.js');
  const {eventMarkers}=await import('./elements.js');
  const {sheet,paintedFighter}=await import('./sprites.js');
  const {createDecal,disposeDecals}=await import('./decals.js');
  const {fighter,holdGoal}=await import('./reef.js');
  const {grant,powers,spend,resetExtras,pickupNoticeTicks}=await import('./axo-pet-field.mjs');
  const {clearFX}=await import('./fx.js');
  const gear={form:0};
  await sheet(gear).loading;
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const renderer=new T.WebGLRenderer(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,30);
  renderer.setSize(160,160);
  camera.position.z=10;
  let frames=0;
  for(const painted of [true,false]){
   const scene=new T.Scene();
   const f=painted?paintedFighter(scene,0,gear,1,true):createDecal(scene,0,gear,true,1);
   f.paint(0,{},1);
   const p=fighter(0,gear),g={frame:73,players:[p]};
   const update=fighterEnergy(f,0,painted);
   const [aura,ribbons]=f.model.children.slice(-2);
   const u=aura.material.uniforms;
   const refresh=(still=false,detail=1)=>{
    const snapshot=JSON.stringify(g);
    update(g,10,still,detail);
    renderer.render(scene,camera);frames++;
    check(JSON.stringify(g)===snapshot,'VFX changed a match');
    const geo=ribbons.geometry;
    check(!ribbons.visible||geo.drawRange.count<=geo.index.count,'Ribbon overflow');
    check(!ribbons.visible||Object.values(geo.attributes).every(x=>x.array.every(Number.isFinite)),'Invalid ribbon');
    check(!aura.visible||[u.weight,u.rush,u.time,u.flight].every(x=>Number.isFinite(x.value)),'Invalid shader input');
   };
   const off=()=>{
    refresh();
    check(!aura.visible&&!ribbons.visible&&(!painted||f.energyRim.value.getHex()===0),'Effect leaked');
   };
   const styles=new Set(),hues=new Set();
   resetExtras(p);off();
   const base=renderer.info.render.calls;
   for(const [id,power] of Object.entries(powers)){
    resetExtras(p);grant(p,id);refresh();
    styles.add(u.style.value);hues.add(u.tint.value.getHex());
    check(aura.visible&&ribbons.visible&&u.rush.value===1,'Missing pickup '+id);
    check(renderer.info.render.calls<=base+2,'Draw call budget');
    const maximum=ribbons.geometry.drawRange.count;
    refresh(false,0);
    check(ribbons.geometry.drawRange.count<=maximum,'Low detail added strokes');
    const stable=ribbons.geometry.attributes.position.array.slice();
    refresh(false,0);
    check(stable.every((v,i)=>v===ribbons.geometry.attributes.position.array[i]),'Paused motion');
    p.flash=pickupNoticeTicks-9;g.frame+=9;refresh();
    check(u.rush.value>0&&u.rush.value<.5,'Pulse decay');
    refresh(true);
    check(!ribbons.visible&&aura.visible===!!power.seconds,'Reduced motion pickup');
    check(!aura.visible||u.rush.value===0&&u.time.value===0,'Moving reduced aura');
    p.flash=0;p.notice=null;refresh();
    check(aura.visible===!!power.seconds,'Instant or persistent state for '+id);
    if(power.seconds){
     const peak=u.weight.value;
     if(id==='cover'){
      const points=ribbons.geometry.attributes.position;
      const z=Array.from({length:2+ribbons.geometry.drawRange.count/3},(_,j)=>points.getZ(j));
      check(Math.min(...z)<-.1&&Math.max(...z)>.1,'Cover did not wrap the fighter');
     }
     p.left=4;refresh();
     check(u.weight.value<peak,'Missing expiry taper');
    }
    resetExtras(p);off();
   }
   check(styles.size===9&&hues.size===9,'Duplicate pickup style');
   grant(p,'blink');spend(p,g.frame);refresh();
   check(aura.visible&&u.rush.value===1,'Dash spend');
   g.frame+=10;off();
   grant(p,'whale');grant(p,'heal');refresh();
   p.flash=0;refresh();
   check(p.buff==='whale'&&u.style.value===3,'Tonic lost the timed buff');
   resetExtras(p);
   for(const [key,move] of [['charge',5],['cast',4]]){
    p[key]=8;refresh();
    const early=u.drawIn.value;
    p[key]=1;refresh();
    check(aura.visible&&u.drawIn.value>early,'Windup');
    p[key]=0;off();
    p.swing=move;p.pulse=21;refresh();
    check(aura.visible&&u.rush.value===1,'Release');
    p.pulse=12;off();
   }
   p.evade=6;refresh();check(aura.visible,'Dodge');
   p.evade=0;off();
   grant(p,'pump');g.over=true;off();g.over=false;
   g.cut={};off();g.cut=null;
   g.frame=-1;off();g.frame=0;p.lives=0;off();
   let disposed=0;
   for(const resource of [aura.material,ribbons.material,ribbons.geometry])
    resource.addEventListener('dispose',()=>disposed++);
   disposeDecals(scene);clearFX(scene);
   check(disposed===3,'Lost dynamic GPU resources');
  }
  // The perimeter is always authoritative even as the warning contracts.
  const scene=new T.Scene(),update=eventMarkers(scene);
  scene.rotation.x=.74;
  const game={event:{x:1,z:.61,radius:2.45,at:50,owner:null},frame:2,players:[{held:holdGoal*.25}]};
  const dial=scene.getObjectByName('Objective dial'),state=dial.material.uniforms;
  function draw(mode,time=1){
   game.mode=mode;
   const snapshot=JSON.stringify(game);
   update(game,time);renderer.render(scene,camera);frames++;
   check(snapshot===JSON.stringify(game),'Marker changed a match');
   check(renderer.info.render.calls<=3,'Objective draw budget');
   return renderer.info.render.calls;
  }
  check(draw('rug')===1&&state.dial.value===0,'Rug warning started late');
  game.frame=26;draw('rug');
  check(state.dial.value===.5&&dial.scale.x===2.45,'Rug timer changed real radius');
  game.event.radius=2.08;
  check(draw('diamond')===3&&state.dial.value===0,'Unclaimed gem');
  const neutral=state.ink.value.getHex();
  game.event.owner=0;draw('diamond');
  check(state.dial.value===.25&&state.ink.value.getHex()!==neutral,'First player progress');
  game.event.owner=null;game.event.contested=true;draw('diamond');
  check(state.dial.value===0&&state.ink.value.getHex()!==neutral,'Contested gem color');
  check(draw('bags',0)===3&&dial.scale.x===.86&&state.clock.value===0,'Bag radius and still mode');
  game.event=null;
  check(draw('bags')===0,'Collected coin visible');
  clearFX(scene);renderer.dispose();
  return frames;
 });
 assert.deepEqual(errors,[]);
 console.log('PASS '+n+' frames. Painted and Ink, all nine pickups, windups, releases, expiry, motion limits, three objective dials and cleanup.');
}finally{await browser.close();}
