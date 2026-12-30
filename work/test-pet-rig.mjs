// Run against the local Streams server. No login, third-party data or gameplay writes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.AXO_TEST_URL||'http://127.0.0.1:43187').origin;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',
 headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{
  if(/Shader Error|INVALID_OPERATION|WebGL context lost|3D presentation unavailable/.test(m.text()))errors.push(m.text());
 });
 await page.route('**/api/pet/state',r=>r.fulfill({json:{now:Date.now(),owner:null,pet:null,calls:[],candidates:[]}}));
 await page.addInitScript(()=>localStorage.setItem('axo-pet-render','model'));
 await page.goto(origin+'/pet/#fighter');
 await page.locator('#duel canvas').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-render')),'hd');
 assert.equal(await page.locator('[data-render=model]').count(),0);
 // Legacy rig checks use direct imports only. Players never load this module.
 const sizes=await page.evaluate(async()=>{
  const T=await import('./three.module.js');
  const {loadRunner,puppet,foot,motion,disposeRig,holdTool}=await import('./model.js');
  const {slots,pets}=await import('./battle.js');
  const result=[];
  function check(condition,message){if(!condition)throw Error(message);}
  for(const form of [1,0,2,3,4,5,6,7])for(const light of [false,true]){
   const asset=loadRunner(light,form);
   await asset.loading;
   if(asset.error)throw asset.error;
   const field=new T.Group();
   const first=puppet(field,0,{form},1,light),second=puppet(field,0,{form},1,light);
   check(first.head!==second.head,'Shared pose');
   first.head.rotation.x=.21;
   check(second.head.rotation.x===0,'State leaked across fighters');
   const skin=f=>f.model.getObjectByName('AXO_Skin');
   check(skin(first).geometry===skin(second).geometry,'Duplicated shared buffers');
   check(skin(first).skeleton!==skin(second).skeleton,'Shared skeleton');
   result.push(skin(first).geometry.attributes.position.count);
   disposeRig(field);
   for(let kind=0;kind<pets.length;kind++){
    for(let choice=0;choice<=2;choice++){
     const parent=new T.Group();
     const gear=Object.fromEntries(slots.map(([key])=>[key,choice]));
     gear.form=form;
     const f=puppet(parent,kind,gear,6,light);
     const visible=[];
     f.model.traverse(o=>{if(o.isSkinnedMesh&&o.visible){
      visible.push(o.material.name);
      check(o.skeleton===skin(f).skeleton,'Detached clothing');
     }});
     if(form!==1)check(visible.filter(n=>['Axo','Cat','Pup','Frog'].includes(n)).join()===['Axo','','Cat','Pup','Frog','','',''][form],'Mixed forms');
     check(visible.filter(n=>n.startsWith('sig')).join()==='sig'+kind,'Incorrect lineage');
     check(visible.filter(n=>n.startsWith('kit')).join()===(choice?'':'kit'+kind),'Incorrect jacket');
     for(const [key] of slots){
      if(key!=='habitat')check(visible.filter(n=>n.startsWith(key)).join()===(choice?key+choice:''),'Incorrect '+key);
     }
     motion(f,1,false);
     holdTool(f,.67);
     foot(f,0,-.116,.116,-.28);
     foot(f,1,.116,-.116,.28);
     parent.updateMatrixWorld(true);
     for(const foot of f.feet){
      const ankle=foot.getWorldPosition(new T.Vector3());
      check(Math.abs(ankle.y-(form===1?.373:.283))<.001,'Planted ankle missed the floor');
     }
     disposeRig(parent);
    }
   }
  }
  return result;
 });
 for(let i=0;i<sizes.length;i+=2)assert(sizes[i]>sizes[i+1],'Lightweight rig should have fewer vertices');
 // If a painted sheet fails, duel stills and the live Ink fallback stay available.
 await page.route(/\/pet\/arena-\w+\.webp$/,r=>r.abort());
 await page.reload();
 await page.locator('#duel[data-fallback] img').first().waitFor();
 await page.waitForFunction(()=>[...document.querySelectorAll('#duel img')].every(i=>i.naturalWidth>0));
 assert.equal(await page.locator('#duel img').count(),2);
 await page.locator('[data-action=begin]').click();
 await page.locator('[data-move=pulse]').click();
 await page.getByText('Turn 2 / 12').waitFor();
 await page.locator('[data-action=toPlay]').click();
 await page.locator('#challenge').selectOption('climb');
 await page.locator('[data-action=practice]').click();
 // Missing assets now give us a painted canvas fighter without another
 // network request. Verify the last-resort 2D board separately, without GL.
 await page.locator('#map[data-ink] canvas').waitFor();
 await page.locator('.liveTop [data-nav=battle]').click();
 const flat=await browser.newPage();
 flat.on('pageerror',e=>errors.push(e.message));
 await flat.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return type.includes('webgl')?null:get.call(this,type,...args);
  };
 });
 await flat.goto(origin+'/pet/#battle');
 await flat.locator('#challenge').selectOption('climb');
 await flat.locator('[data-action=practice]').click();
 await flat.locator('#map[data-fallback] .skyFallback i').first().waitFor();
 await flat.locator('.liveTop [data-nav=battle]').click();
 await flat.locator('#challenge').selectOption('classic');
 await flat.locator('[data-action=practice]').click();
 await flat.locator('#map[data-fallback] .flat i').first().waitFor();
 assert.deepEqual(errors,[]);
 console.log('All eight 3D forms at both resolutions passed for six lineages, gear, planted stances, independent poses and playable fallbacks.');
}finally{await browser.close();}
