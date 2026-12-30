// Exercise the real render modules using an isolated, credential-free host.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,
 args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
 await page.route('**/pet/motion-proof',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Motion test</title>'}));
 await page.goto(origin+'/pet/motion-proof');
 const forms=await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {animation}=await import('./animation.js');
  const {fighter}=await import('./reef.js');
  const {timeline,poseLive,poseDuel}=await import('./choreography.js');
  const {impactPool}=await import('./impacts.js');
  const {clearFX}=await import('./fx.js');
  const {sheet,paintedFighter}=await import('./sprites.js');
  const {puppet,motion,loadRunner,disposeRig}=await import('./model.js');
  const {createDecal,disposeDecals}=await import('./decals.js');
  const check=(v,why)=>{if(!v)throw Error(why);};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);
  const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(300,300);
  camera.position.set(0,4,7);camera.lookAt(0,1,0);
  const clean=()=>{
   clearFX(scene);disposeRig(scene);disposeDecals(scene);scene.clear();
  };
  const path=[];
  for(let form=0;form<10;form++){
   const gear={form};
   const atlas=sheet(gear);
   await atlas.loading;await atlas.motionReady;
   check(atlas.action&&atlas.motion,'Missing action and movement atlases');
   const cast=[paintedFighter(scene,0,gear,2,true),createDecal(scene,0,gear,true,2)];
   if(form===0||form===1){
    const runner=loadRunner(true,form);
    await runner.loading;
    cast.push(puppet(scene,0,gear,2,true));
   }
   const p={...fighter(0,gear),swing:1,deck:-1,aimX:0,aimZ:1,inv:0,stun:0};
   const track={};
   for(let n=0;n<15;n++){
    p.pulse=21-n;
    const m=animation(track,p,n,n/30,8);
    for(const f of cast){
     if(!f.decal)motion(f,n/30,false);
     f.model.position.set(0,0,0);
     f.model.scale.setScalar(.6);
     poseLive(f,p,n/30,m,false);
     if(n===2){
      check(f.model.position.z>.1,'Attack missing its depth component');
      check(Math.abs(f.model.position.x)<1e-6,'A depth attack moved sideways');
      if(f.painted)path.push(f.model.position.z.toFixed(5)+'/'+f.model.position.y.toFixed(5));
     }
     if(n===14)check(f.model.position.z===0,'Attack offset persisted');
    }
    scene.updateMatrixWorld(true);
    scene.traverse(o=>check(o.matrixWorld.elements.every(Number.isFinite),'Nonfinite live pose'));
    if(!n)renderer.render(scene,camera);
   }
   const duel=timeline({move:'pulse',stage:2,dealt:8},{form,hp:100,enemy:100},.4,0);
   for(const f of cast)poseDuel(f,duel,.4,false);
   scene.updateMatrixWorld(true);
   scene.traverse(o=>check(o.matrixWorld.elements.every(Number.isFinite),'Nonfinite duel pose'));
   clean();
  }
  check(new Set(path).size===10,'Forms need individual footwork');
  const pool=impactPool(scene,0);
  const g={frame:1,serial:1,players:[{gear:{form:0},lives:1,aimX:1,aimZ:0},{lives:2,x:2,z:0,h:0,hitAt:2}]};
  const miss={kind:'miss',move:1,at:1,id:1,i:0,j:0,x:0,y:0,z:0,dx:0,dz:0};
  g.impacts=[miss];
  const before=camera.position.clone();
  pool(g,camera,.1,false);
  const strips=()=>scene.children.filter(r=>r.visible).flatMap(r=>r.children.filter(o=>o.visible&&o.geometry?.userData.temporary));
  check(before.equals(camera.position),'Camera shook on a miss');
  check(strips().length===1,'Missing swipe');
  check(scene.children.every(r=>!r.visible||r.children.every(o=>!o.userData.hitLabel||!o.visible)),'Miss reported damage');
  pool(g,camera,.4,false);
  check(strips().length===0,'A repeated packet replayed the swipe');
  g.frame=g.serial=2;
  g.impacts=[{...miss,kind:'hit',damage:15,move:3,at:2,id:2,j:1,x:2,dx:1,ax:0,ay:0,az:0}];
  for(let i=0;i<10;i++){
   g.players[1].x=2+.35*i;g.players[1].h=.1*i*(9-i);
   pool(g,camera,.5+i/30,false);
   renderer.render(scene,camera);
  }
  check(strips().length===1,'Missing launch path');
  const pos=strips()[0].geometry.attributes.position;
  check(pos.array.every(Number.isFinite),'Nonfinite trail geometry');
  check(pos.getY(20)>pos.getY(0)+.5,'Launch path lost the jump arc');
  g.players[1].lives=1;
  pool(g,camera,.84,false);
  check(strips().length===0,'Trail crossed the respawn');
  pool(g,camera,.89,true);
  check(!scene.children.some(o=>o.visible),'Motion visible in reduced mode');
  clean();renderer.dispose();
  return path.length;
 });
 assert.equal(forms,10);
 assert.deepEqual(errors,[]);
 console.log('PASS 10 forms, painted, ink and skinned rigs, 3D attack direction, curved launches, interruption, whiffs and reduced motion.');
}finally{await browser.close();}
