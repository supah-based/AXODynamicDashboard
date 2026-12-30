// Match the actual Three.js cutouts to the original sheet cells, including
// the asymmetrical crop adjustments, with a second fighter facing left.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage(),errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGL context lost/.test(m.text()))errors.push(m.text());});
try{
 await page.route('**/pet/grip-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><div style="height:288px"></div>'}));
 await page.goto(home+'/pet/grip-test');
 const count=await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {coats}=await import('./battle.js');
  const {fittings,sockets,feet,region}=await import('./axo-pet-attachments.mjs');
  const {sheet,paintedFighter,portraitFrame}=await import('./sprites.js');
  const {disposeDecals}=await import('./decals.js');
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,30);
  camera.position.z=10;
  const renderer=new T.WebGLRenderer();renderer.setSize(256,256);
  const states=[{},{wind:1},{strike:1},{strike:1,kick:1},{hurt:1},{block:1},
   {blink:true},{run:1},{run:1,step:-1},{air:1},{land:1},{win:1},
   {run:1,phase:.25},{run:1,phase:.75},{rush:1},{upper:true},{air:1,fall:1},{down:1}];
  let total=0;
  const loaded=new Set();
  for(const [form,coat] of coats.entries()){
   const atlas=sheet({form});await atlas.loading;await atlas.motionReady;
   const bare=paintedFighter(scene,0,{form},1,true);
   check(!bare.parts.length,'Unexpected gear for '+coat);
   const models=fittings.head.map((_,i)=>paintedFighter(scene,0,{form,head:i+1,tool:i+1},1,true));
   for(const f of models){
    check(f.parts.length===2,'Missing slot on '+coat);
    for(const {prop,slot,item} of f.parts){
     const tex=prop.material.map;
     for(let i=0;i<200&&!tex.image;i++)await new Promise(r=>setTimeout(r,25));
     check(tex.image?.width===1254&&tex.image?.height===1254,'Missing gear sheet '+item.sheet);
     loaded.add(tex);
     check(prop.geometry.index.count===(slot==='head'?6:12),'Grip must have a gap');
    }
    for(const [i,state] of states.entries()){
     for(const face of [-1,1]){
      f.paint(i,state,face);f.model.updateMatrixWorld(true);
      check(f.card.userData.exposure===i,coat+' exposure '+i);
      const page=Math.floor(i/6),pose=i%6;
      const {x0,x1}=region(page,form,pose);
      const px=3.53*(form>=5?.93:1)/512;
      for(const {prop,slot} of f.parts){
       const [x,y,h,k,a,b]=sockets[coat][i];
       const position=prop.getWorldPosition(new T.Vector3());
       const horizontal=face*px*(pose%3*512+(slot==='head'?x:h)-(x0+x1)/2);
       const vertical=px*(feet[page][form][pose]-(slot==='head'?y:k))-.91;
       check(Math.hypot(position.x-horizontal,position.y-vertical)<1e-6,coat+' '+slot+' drift '+i);
       const axis=prop.localToWorld(new T.Vector3(0,1,0)).sub(position);
       const theta=(slot==='head'?a:b)*Math.PI/180;
       check(Math.hypot(axis.x-face*px*Math.sin(theta),axis.y-px*Math.cos(theta))<1e-6,'Skew '+coat);
      }
      total++;
     }
    }
   }
   models[0].paint(22,{win:1},1);
   portraitFrame(document.querySelector('div'),models[0]);
   renderer.render(scene,camera);disposeDecals(scene);scene.clear();
  }
  check(loaded.size===2,'Share a single texture per atlas');
  check(document.querySelector('canvas')?.width===288,'Missing victory portrait');
  renderer.dispose();
  return total;
 });
 assert.equal(count,1152);
 assert.deepEqual(errors,[]);
 console.log('PASS',count,'paired weapon and headgear states across every fighter, pose and facing, shared textures and victory portraits.');
}finally{await browser.close();}
