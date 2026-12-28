// Run from the repository root with the local Streams server running.
// Produce transparent stills of the actual rig for startup and WebGL fallback.
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';

const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',
 headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 await page.route('**/pet/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>AXO</title>'}));
 await page.goto((process.env.AXO_TEST_URL||'http://127.0.0.1:43187')+'/pet/');
 const stills=await page.evaluate(async runner=>{
  const T=await import('./three.module.js');
  const {studio,loadRunner,puppet,motion,standby,disposeRig}=await import('./model.js');
  const asset=loadRunner(false,runner?1:0);
  await asset.loading;
  if(asset.error)throw asset.error;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(520,600);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,520/600,.1,20);
  studio(renderer,scene);
  scene.add(new T.HemisphereLight('#ffebda','#ffc38d',.87));
  for(const [color,power,x,y,z] of [['#ffe0c0',2.33,-2.2,5.9,3.8],['#ffb761',5.38,0,2.4,-5.7],
   ['#6ed9ff',4.04,-4.1,1.34,-3.3],['#cbdfff',1.04,4,1.45,3.1]]){
   const lamp=new T.DirectionalLight(color,power);
   lamp.position.set(x,y,z);
   scene.add(lamp);
  }
  camera.position.set(0,2.45,6.51);
  camera.lookAt(0,1.64,0);
  const images=[];
  const plans=[0,1,2,3,4,5].map(i=>[i,runner?1:0,(runner?'runner-':'axo-')+i]);
  if(!runner)plans.push([3,2,'cat'],[1,3,'pup'],[2,4,'frog']);
  for(const [i,form,key] of plans){
   const group=new T.Group();
   scene.add(group);
   const f=puppet(group,i,{form});
   motion(f,0,true);
   standby(f,0,0,true,0);
   f.model.rotation.y=.51;
   f.head.rotation.y=-.095;
   f.glance.set(5,1);
   f.tail.rotation.y=.69;
   f.elbows[1].rotation.x=-1.24;
   f.hands[1].rotation.x=-.31;
   renderer.render(scene,camera);
   images.push([key,renderer.domElement.toDataURL('image/webp',.89)]);
   disposeRig(group);
   scene.remove(group);
  }
  renderer.dispose();
  return images;
 },process.argv.includes('--runner'));
 for(const [key,image] of stills){
  if(!image.startsWith('data:image/webp;base64,'))throw Error('WebP export failed');
  await writeFile('outputs/axo-pet/'+key+'.webp',Buffer.from(image.split(',')[1],'base64'));
 }
}finally{await browser.close();}
