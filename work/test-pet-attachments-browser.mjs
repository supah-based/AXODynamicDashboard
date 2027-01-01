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
  const {stageInfo,stageMarkup}=await import('./stages.js');
  const {fittings,sockets,feet,region,wornParts,placement}=await import('./axo-pet-attachments.mjs');
  const {sheet,paintedFighter,portraitFrame,inkFloat}=await import('./sprites.js');
  const {createDecal,disposeDecals}=await import('./decals.js');
  const {keepsake}=await import('./keepsakes.js');
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,30);
  camera.position.z=10;
  const renderer=new T.WebGLRenderer();renderer.setSize(256,256);
  const states=[{},{wind:1},{strike:1},{strike:1,kick:1},{hurt:1},{block:1},
   {blink:true},{run:1},{run:1,step:-1},{air:1},{land:1},{win:1},
   {run:1,phase:.25},{run:1,phase:.75},{rush:1},{upper:true},{air:1,fall:1},{down:1}];
  const tiers=[10,13,16,20],badges=[];
  for(let level=1;level<=20;level++){
   const auto=wornParts({},level),crown=wornParts({head:1},level);
   check(crown.length===1&&crown[0][0]==='head'&&crown[0][1]===fittings.head[0]&&crown[0][1].float,'Sky crown override at '+level);
   if(level<10){
    check(!auto.length,'Early badge at '+level);
    continue;
   }
   check(auto.length===1&&auto[0][0]==='float'&&auto[0][1].float,'Missing grown badge at '+level);
   if(tiers.includes(level))badges.push(auto[0][1]);
   check(auto[0][1]===badges.at(-1),'Unexpected badge change at '+level);
  }
  check(new Set(badges.map(item=>item.box.slice(0,4).join())).size===tiers.length,'Reuse of earned badge artwork');
  let total=0;
  const loaded=new Set();
  for(const [form,coat] of coats.entries()){
   const atlas=sheet({form});await atlas.loading;await atlas.motionReady;
   const previous=[];
   for(const [age,rank] of [1,4,7,10].entries()){
    const info=stageInfo({form,rank});
    const preview=document.createElement('div');
    preview.innerHTML=stageMarkup({form,rank},false);
    check(info.age===age&&info.src==='/pet/arena-'+coat+'-idle.webp','Wrong form or age '+coat);
    check(preview.querySelector('image').getAttribute('href')===info.src&&
     preview.querySelector('svg').getAttribute('aria-label')===info.label+' '+info.name,'Broken portrait '+coat);
    check(!!preview.querySelector('.floatie')===(age===3),'Growth emblem '+coat);
    const actor=paintedFighter(scene,0,{form,head:2,tool:2},rank,false,true);
    for(const [i,state] of states.entries()){
     actor.paint(i,state,-1);
     actor.model.updateMatrixWorld(true);
     const [hat,weapon]=actor.parts.map(part=>part.prop.getWorldPosition(new T.Vector3()));
     const hand=actor.card.localToWorld(actor.gripPoint.clone());
     check(hand.distanceTo(weapon)<1e-6,'Young fighter grip '+coat+' '+i);
     if(age)check(hat.y>previous[i],'Young fighter growth '+coat+' '+i);
     previous[i]=hat.y;
    }
   }
   const bare=paintedFighter(scene,0,{form},1,true);
   check(!bare.parts.length,'Unexpected gear for '+coat);
   const models=fittings.head.map((_,i)=>paintedFighter(scene,0,{form,head:i+1,tool:i+1},1,true));
   const grown=tiers.map((level,i)=>paintedFighter(scene,0,{form,head:i?i+1:0,tool:i+1},level,true));
   const override=paintedFighter(scene,0,{form,head:1,tool:1},20,true);
   check(override.parts.length===2&&override.parts.some(p=>p.item===fittings.head[0]),'Stacked crown on '+coat);
   for(const group of [models,grown])for(const [kit,f] of group.entries()){
    const expected={tool:fittings.tool[kit]};
    if(group===models||kit>0)expected.head=fittings.head[kit];
    if(group===grown)expected.float=badges[kit];
    check(f.parts.length===Object.keys(expected).length,'Unexpected gear count on '+coat);
    for(const [slot,item] of Object.entries(expected)){
     check(f.parts.find(p=>p.slot===slot)?.item===item,'Wrong '+slot+' on '+coat);
    }
    for(const {prop,slot,item} of f.parts){
     const tex=prop.material.map;
     for(let i=0;i<200&&!tex.image;i++)await new Promise(r=>setTimeout(r,25));
     check(tex.image?.width===1254&&tex.image?.height===1254,'Missing gear sheet '+item.sheet);
     if(slot==='float'){
      check(new URL(tex.image.src).pathname==='/pet/kit-floats.webp','Wrong badge sheet');
      const [x,y,w,h]=item.box;
      check(x>=0&&y>=0&&w>0&&h>0&&x+w<=1254&&y+h<=1254,'Invalid badge crop');
      const uv=prop.geometry.attributes.uv;
      check(Math.abs(uv.getX(0)-x/1254)<1e-6&&Math.abs(uv.getY(0)-1+y/1254)<1e-6,'Badge UV drift');
     }
     loaded.add(tex);
     check(prop.geometry.index.count===(slot==='tool'?12:6),'Grip must have a gap');
     if(item.float){
      f.paint(0,{},1);
      const y=prop.getWorldPosition(new T.Vector3()).y;
      f.paint(30,{},1);
      check(Math.abs(prop.getWorldPosition(new T.Vector3()).y-y)>1e-5,'Frozen hover on held pose '+coat);
     }
    }
    for(const [i,state] of states.entries()){
     for(const face of [-1,1]){
      f.paint(i,state,face);f.model.updateMatrixWorld(true);
      check(f.card.userData.exposure===i,coat+' exposure '+i);
      const page=Math.floor(i/6),pose=i%6;
      const {x0,x1}=region(page,form,pose);
      const px=3.53*(form>=5?.93:1)/512;
      for(const {prop,slot,item} of f.parts){
       const [x,y,h,k,a,b]=sockets[coat][i];
       const [tx,ty,tilt]=item.float?placement(coat,i,slot,item,i,expected.head):slot==='head'?[x,y,a]:[h,k,b];
       if(item.float)check(ty<y,'Floating item below head on '+coat+' '+i);
       if(slot==='float'&&expected.head===fittings.head[2]){
        check(ty<placement(coat,i,slot,item,i)[1],'Badge fails to clear Gem cap on '+coat+' '+i);
       }
       const position=prop.getWorldPosition(new T.Vector3());
       if(slot==='tool'){
        bare.paint(i,state,face);
        for(const actor of [f,bare]){
         const beam=actor.card.localToWorld(actor.gripPoint.clone());
         check(position.distanceTo(beam)<1e-6,'Beam socket drift '+coat+' '+i+' '+face);
        }
       }
       const horizontal=face*px*(pose%3*512+tx-(x0+x1)/2);
       const vertical=px*(feet[page][form][pose]-ty)-.91;
       check(Math.hypot(position.x-horizontal,position.y-vertical)<1e-6,coat+' '+slot+' drift '+i);
       const axis=prop.localToWorld(new T.Vector3(0,1,0)).sub(position);
       const theta=tilt*Math.PI/180;
       check(Math.hypot(axis.x-face*px*Math.sin(theta),axis.y-px*Math.cos(theta))<1e-6,'Skew '+coat);
      }
      total++;
     }
    }
   }
   for(const f of [models[0],grown.at(-1)]){
    f.paint(22,{win:1},1);
    portraitFrame(document.querySelector('div'),f);
   }
   renderer.render(scene,camera);disposeDecals(scene);scene.clear();
  }
  check(loaded.size===3,'Share a single texture per atlas');
  check(document.querySelector('canvas')?.width===288,'Missing victory portrait');
  // A cat bows under one floating item, even in the Ink fallback.
  for(const [rank,head] of [[1,0],[1,1],[10,0],[13,2],[16,3],[20,1]]){
   const gear={form:2,head},ink=createDecal(scene,0,gear,true,rank);
   inkFloat(ink,gear,rank);
   check(!!ink.floating===(rank>=10||head===1),'Wrong Ink emblem');
   const cue=keepsake(scene,2,ink.floating);
   cue({u:.38,show:1},ink.model,camera,1,true);
   const crown=scene.children.at(-1).children[0];
   check(crown.visible!==!!ink.floating,'Unexpected second crown');
   check(crown.position.y>.9,'Bow crown sits on ears');
   ink.paint(45,{},1);
   renderer.render(scene,camera);disposeDecals(scene);scene.clear();
  }
  renderer.dispose();
  return total;
 });
 assert.equal(count,2880);
 assert.deepEqual(errors,[]);
 console.log('PASS',count,'gear states across every fighter, pose and facing, floating Sky crown, grown badges, shared textures and victory portraits.');
}finally{await browser.close();}
