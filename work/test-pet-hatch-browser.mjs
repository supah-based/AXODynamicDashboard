// Entirely local. Both write paths are intercepted and never hit a wallet or Hatchery.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {bindHatch,createPet,play} from './axo-pet-battle.mjs';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:375,height:820},reducedMotion:'reduce'});
const q=s=>page.locator(s),owner='0x'+'b'.repeat(40),pet=createPet(),errors=[];
const genesisId='AXO-0000936669';
const original={genesisId,lineageId:'sapphire_tide',lineage:'Sapphire Chain Courier',
 character:{genesisId,form:9,source:'hatch',locked:true,identityVerified:true,canChoose:false},
 level:1,xp:0,epochXp:0,name:'Pip',nft:{status:'unminted'},actions:{},vitals:{}};
const linked={wallet:owner,connected:true,hatched:false,passport:{x:true,telegram:true},enrollment:{x:true,telegram:true,canHatch:true},checkedAt:Date.now()};
let signedOwner=null,eligible=true;
const state=()=>({now:Date.now(),owner:signedOwner,pet:signedOwner&&linked.hatched&&eligible?pet:null,calls:[],candidates:[]});
let hatches=0,bindings=0,showReceipt=false;
const scene=q('#axo-reveal[open]');
async function dismissScene(label,escape=false){
 await scene.waitFor();
 assert.match(await scene.locator('.rv-head').innerText(),label);
 assert.equal(await scene.getAttribute('data-preview'),'false');
 assert.equal(await scene.locator('.rv-hero .axoPetStage').getAttribute('data-pet-form'),String(pet.birth.form));
 assert.deepEqual(await scene.locator('.rv-rolls b').allTextContents(),await q('.rollLine b').allTextContents());
 if(escape)await page.keyboard.press('Escape');
 else await scene.locator('[data-reveal=done]').click();
 await scene.waitFor({state:'hidden'});
}
page.setDefaultTimeout(15500);
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/api/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname,d=req.method()==='POST'?req.postDataJSON():null;
  if(path==='/api/pet/state')return route.fulfill({json:state()});
  if(path==='/api/hatchery-heat/hatch'){
   hatches++;assert.deepEqual(d,{owner,name:'Pip'});linked.hatched=true;linked.pet=original;
  }
  if(path.startsWith('/api/hatchery-heat')){
   if(showReceipt){
    showReceipt=false;
    await page.evaluate(()=>{
     const dlg=document.createElement('dialog');dlg.id='receipt';dlg.textContent='Scout receipt';
     document.body.append(dlg);dlg.showModal();
    });
   }
   return route.fulfill({json:{...linked,petAccess:linked.hatched&&linked.petAccess!==false,checkedAt:Date.now()}});
  }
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
 const roomSockets=[];
 page.on('websocket',ws=>roomSockets.push(ws.url()));
 await page.goto(home+'/arena/#invite='+'a'.repeat(24));
 await q('.arenaGate').waitFor();
 assert.equal(await q('.arenaGate [data-entry=wallet]').count(),1);
 assert.equal(await q('.arenaGate a[href="/hatchery/#passport"]').count(),1);
 for(const [width,height] of [[320,740],[844,390],[1440,900]]){
  await page.setViewportSize({width,height});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'gate width '+width);
  if(process.env.AXO_GATE_QA)await page.screenshot({path:'work/qa-raids70/arena-gate-'+width+'.png'});
 }
 await page.setViewportSize({width:375,height:820});
 for(const key of ['ArrowRight','1','Enter'])await page.keyboard.press(key);
 await q('[data-preview-fighter="9"]').click();
 await q('.passHero .axoPetStage[data-pet-form="9"]').waitFor();
 const deny=async label=>{
  await page.goto(home+'/pet/?fixture='+label+'#rush='+'b'.repeat(24));
  await q('.arenaGate').waitFor();
  assert.equal(await q('.playPractice,#rushMatch,#habitat,[data-hatch],[data-duel]').count(),0,label);
 };
 signedOwner=owner;linked.hatched=true;linked.pet=original;
 linked.passport.telegram=false;await deny('missing-tg');
 linked.passport.telegram=true;linked.passport.x=false;await deny('missing-x');
 linked.passport.x=true;linked.pet.character.identityVerified=false;await deny('unverified');
 linked.pet.character.identityVerified=true;linked.wallet='0x'+'1'.repeat(40);await deny('mismatch');
 linked.wallet=owner;linked.petAccess=false;await deny('no-access-grant');
 linked.petAccess=true;eligible=false;await deny('no-authorized-save');
 assert.deepEqual(roomSockets,[]);assert.equal(bindings+hatches,0);
 linked.hatched=false;delete linked.pet;eligible=true;
 await open();await q('#hatchName').fill('Pip');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await q('.passRoster button').count(),10);
 assert.equal(await q('.playPractice,[data-hatch=trial]').count(),0);
 await q('#birthButton').click();
 await q('.revealed').waitFor();
 await dismissScene(/New hatch/i);
 assert.match(await q('.birthHeader').innerText(),/Overcharge/);
 assert.equal(pet.gear.form,9);
 const petStage=()=>q('#habitat .axoPetStage').getAttribute('aria-label');
 assert.equal(await petStage(),'Baby Ape');
 for(const [age,label] of ['Baby','Kid','Teen','Grown'].entries()){
  await q('[data-age="'+age+'"]').click();
  assert.equal(await petStage(),label+' Ape');
  assert.equal(await q('[data-age][aria-current]').getAttribute('data-age'),'0');
 }
 assert.equal(await scene.count(),0,'Previewing future ages must never reveal an evolution.');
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
 await open();await page.reload();await q('.revealed').waitFor();
 assert.equal(await scene.count(),0,'Refreshing the same pet must never repeat the hatch.');
 original.xp=280;original.level=5;
 await q('[data-hatch=refresh]').click();
 await dismissScene(/Evolution/i,true);
 assert.equal(await petStage(),'Kid Ape');
 await q('.birthActions [data-nav=gear]').click();
 assert.equal(await q('[data-form]:enabled').count(),1);
 assert.equal(pet.birth.form,9);assert.equal(pet.birth.trait,0);
 await page.setViewportSize({width:1280,height:800});
 await open();await page.reload();await q('.revealed').waitFor();
 original.xp=1200;original.level=10;
 showReceipt=true;
 await q('[data-hatch=refresh]').click();
 await q('#receipt[open]').waitFor();
 await q('#habitat .axoPetStage[aria-label="Grown Ape"]').waitFor();
 assert.equal(await scene.count(),0,'A pending evolution must wait for receipts to close.');
 await page.keyboard.press('Escape');
 await dismissScene(/Evolution/i);
 await q('.birthActions [data-nav=gear]').click();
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
 original.character={...original.character,source:'legacy',form:2};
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
 await page.emulateMedia({reducedMotion:'no-preference'});
 await q('#birthButton').click();await q('.revealed').waitFor();
 await scene.locator('[data-reveal=skip]').click();
 await dismissScene(/Passport replay/i);
 assert.equal(bindings,3);assert.equal(pet.gear.form,2);
 assert.deepEqual(await q('.rollLine b').allTextContents(),saved);
 // Revoked access must also shut down an already-open lobby before a keyboard start.
 await page.goto(home+'/arena/?fixture=revoked#battle');await q('.playPractice').waitFor();
 eligible=false;
 await page.keyboard.press('Enter');
 await q('.arenaGate').waitFor();
 assert.equal(await q('#reef,.playPractice,#map canvas').count(),0);
 eligible=true;
 await q('[data-entry=refresh]').click();
 await q('.playPractice').waitFor();
 signedOwner=null;
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await q('[data-entry=wallet]').waitFor();
 assert.deepEqual(roomSockets,[]);
 assert.equal(hatches,1);assert.deepEqual(errors,[]);
 console.log('PASS Wallet, X, Telegram, invite and revocation gates, verified hatch, evolution, deferred reveal, explicit bind replay, preview isolation and permanent combat rolls.');
}finally{await browser.close();}
