// Entirely local. Both write paths are intercepted and never hit a wallet or Hatchery.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {bindHatch,createPet,play} from './axo-pet-battle.mjs';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:375,height:820},reducedMotion:'reduce'});
const q=s=>page.locator(s),owner='0x'+'b'.repeat(40),pet=createPet(),errors=[];
const original={genesisId:'AXO-0000936669',lineageId:'sapphire_tide',lineage:'Sapphire Chain Courier',
 level:1,xp:0,epochXp:0,name:'Pip',nft:{status:'unminted'},actions:{},vitals:{}};
const linked={wallet:owner,connected:true,hatched:false,enrollment:{x:true,telegram:true,canHatch:true},checkedAt:Date.now()};
const state=()=>({now:Date.now(),owner,pet,calls:[],candidates:[]});
let hatches=0,bindings=0;
page.setDefaultTimeout(15500);
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname,d=req.method()==='POST'?req.postDataJSON():null;
  if(path==='/api/pet/state')return route.fulfill({json:state()});
  if(path==='/api/hatchery-heat/hatch'){
   hatches++;assert.deepEqual(d,{owner,name:'Pip'});linked.hatched=true;linked.pet=original;
  }
  if(path.startsWith('/api/hatchery-heat'))return route.fulfill({json:linked});
  if(path==='/api/pet/action'){
   assert.equal(d.owner,owner);
   if(d.action==='bind'){bindings++;assert.deepEqual(d,{owner,action:'bind'});}
   bindHatch(pet,original,Date.now());
   if(d.action!=='bind')play(pet,d,Date.now());
   return route.fulfill({json:state()});
  }
  if(d)errors.push(path);
  return route.fulfill({json:{}});
 });
 const open=()=>page.goto(home+'/arena/#passport');
 await open();await q('#hatchName').fill('Pip');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await q('.rollArt .axoPetStage[data-pet-age="0"]').count(),10);
 assert.match(await q('.rollOdds').innerText(),/60%/);
 await q('#birthButton').click();
 await q('.revealed').waitFor();
 assert.match(await q('.birthHeader').innerText(),/Overcharge/);
 assert.equal(pet.gear.form,9);
 const petStage=()=>q('#habitat .axoPetStage').getAttribute('aria-label');
 assert.equal(await petStage(),'Baby Ape');
 for(const [age,label] of ['Baby','Kid','Teen','Grown'].entries()){
  await q('[data-age="'+age+'"]').click();
  assert.equal(await petStage(),label+' Ape');
  assert.equal(await q('[data-age][aria-current]').getAttribute('data-age'),'0');
 }
 assert.deepEqual(await q('.rollSet em').allTextContents(),['Common','Uncommon','Rare']);
 const saved=await q('.rollLine b').allTextContents();
 await q('.buildGuide summary').click();assert.equal(await q('.counters').count(),2);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await q('.birthActions [data-nav=gear]').click();
 assert(await q('[data-form="8"]').isDisabled());
 await q('[data-float-level="20"]').click();
 assert(await q('[data-form="9"]').isEnabled());
 assert(await q('[data-form="0"]').isDisabled());
 await q('[data-slot=float][data-choice="1"]').click();
 await q('[data-slot=float][aria-pressed=true]').waitFor();
 assert.equal(pet.gear.float,1);
 original.xp=280;original.level=5;
 await open();await page.reload();await q('.revealed').waitFor();
 assert.equal(await petStage(),'Kid Ape');
 await q('.birthActions [data-nav=gear]').click();
 assert.equal(await q('[data-form]:enabled').count(),1);
 assert.equal(pet.birth.form,9);assert.equal(pet.birth.trait,0);
 await page.setViewportSize({width:1280,height:800});
 original.xp=1200;original.level=10;
 await open();await page.reload();await q('.birthActions [data-nav=gear]').click();
 assert.equal(await q('[data-form]:enabled').count(),1);
 assert.equal(await q('[data-form="9"]').getAttribute('aria-pressed'),'true');
 assert.equal(pet.gear.form,9);assert.equal(pet.birth.form,9);
 await open();await page.reload();await q('.revealed').waitFor();
 assert.equal(await petStage(),'Grown Ape');
 assert.match(await q('.birthHeader').innerText(),/Overcharge/);
 assert.deepEqual(await q('.rollLine b').allTextContents(),saved);
 assert.equal(await q('#birthButton').count(),0);
 // A legacy user chooses a character in AXO.pet after the old Arena bind.
 // Refresh sends only the wallet and action, never a body or traits.
 original.character={source:'legacy',form:2,locked:true,genesisId:original.genesisId};
 await q('[data-hatch=refresh]').click();
 await q('#habitat .axoPetStage[aria-label="Grown Cat"]').waitFor();
 assert.equal(bindings,2);
 assert.deepEqual(await q('.rollLine b').allTextContents(),saved);
 assert.equal(pet.gear.float,1);
 await q('.birthActions [data-nav=gear]').click();
 assert.equal(await q('[data-form="2"]').getAttribute('aria-pressed'),'true');
 assert.equal(await q('[data-form]:enabled').count(),1);
 await page.goto(home+'/arena/#den');await page.reload();
 await q('.denHatch .axoPetStage[aria-label="Grown Cat"]').waitFor();
 assert.equal(bindings,2);
 // A signed hatch with no old Arena save previews the same body. It
 // remains a preview until the user brings their pet into Arena.
 delete pet.birth;pet.gear.form=0;
 await open();await page.reload();
 await q('#birthButton[data-hatch=reveal]').waitFor();
 assert.equal(await petStage(),'Grown Cat');
 assert.equal(bindings,2);
 await q('#birthButton').click();await q('.revealed').waitFor();
 assert.equal(bindings,3);assert.equal(pet.gear.form,2);
 assert.deepEqual(await q('.rollLine b').allTextContents(),saved);
 assert.equal(hatches,1);assert.deepEqual(errors,[]);
 console.log('PASS Named hatch through passport, refresh, birth trait, preview isolation and three independent, permanent combat rolls.');
}finally{await browser.close();}
