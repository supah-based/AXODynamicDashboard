import {signedArena,passport as signedPassport} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {drill,friends,moves,tricks} from './axo-pet-friends.mjs';
import {previewXP,exercise,play,createPet,forms,bindHatch} from './axo-pet-battle.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[],page=await browser.newPage({viewport:{width:1280,height:840},hasTouch:true});
page.setDefaultTimeout(11000);
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400&&r.url().includes('/pet/'))errors.push(r.status()+' '+r.url());});
let savedPet;
const read=async()=>!savedPet.friends?.[0]?null:structuredClone(savedPet);
const item=selector=>page.locator(selector).first();
const key=k=>item('[data-den="'+k+'"]');
const click=k=>key(k).click();
const point=async selector=>{
 const {x,y,width,height}=await item(selector).boundingBox();
 return [Math.round(x+width/2),Math.round(y+height/2)];
};
const saved=async(n,form=0)=>{
 for(let nTry=0;nTry<220&&savedPet.friends?.[form]?.hearts!==n;nTry++)await page.waitForTimeout(20);
 assert.equal(savedPet.friends?.[form]?.hearts,n);
 await page.waitForTimeout(50);
};
async function fits(){
 const bad=await page.evaluate(()=>{
  const off=[];
  for(const node of document.querySelectorAll('.denTask button,.denGames button,.denRoster button,.denHome,.denId button,.denOrb,.denTrick,.petWords')){
   const r=node.getBoundingClientRect();
   if(!r.width)continue;
   if(r.left< -2||r.top<0||r.right>innerWidth+2||r.bottom>innerHeight+2)off.push(node.outerHTML.slice(0,95));
   if(node.matches('button,a')&&!node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))off.push('covered '+node.outerHTML.slice(0,70));
  }
  if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)off.push('overflow');
  return off;
 });
 assert.deepEqual(bad,[],JSON.stringify(page.viewportSize())+' '+JSON.stringify(bad));
}
const fire=async(form,answer)=>{
 const press=k=>page.keyboard.press(String(moves.indexOf(k)+1));
 const seq=drill(form);
 await press(moves.find(k=>k!==seq[0]));
 assert.equal(await page.locator('.got').count(),0);
 for(const step of seq)await press(step);
 assert.equal(await page.locator('.got').count(),4);
 await press(moves.find(k=>k!==answer));
 assert.equal(await page.locator('.got').count(),4);
 await press(answer);
};
try{
 savedPet=await signedArena(page);
 const models=[];
 page.on('request',req=>{if(/\.glb(?:$|\?)|\/(model|GLTFLoader|SkeletonUtils)\.js/.test(req.url()))models.push(req.url());});
 await page.addInitScript(()=>{if(!localStorage.getItem('axo-pet-render'))localStorage.setItem('axo-pet-render','model');});
 await page.goto(home+'/pet/');
 await item('#habitat canvas').waitFor();
 await click('styles');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-render')),'hd');
 assert.equal(await item('[data-render=hd]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-render=model]').count(),0);
 await page.keyboard.press('Escape');
 assert.deepEqual(models,[]);
 await fits();await click('snack');
 const food=await point('[data-snack="0"]'),center=await point('#nest');
 const drag=async target=>{
  await page.mouse.move(...food);await page.mouse.down();await page.mouse.move(...target,{steps:5});await page.mouse.up();
 };
 await drag([25,250]);await page.waitForTimeout(450);
 assert.equal(await read(),null,'a missed drop must cancel the snack');
 await drag(center);await saved(1);
 assert((await read()).friends[0].favorite);assert.equal(previewXP(await read()),0);
 await click('care');await fits();
 const bubbles=await page.locator('.soap').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];}));
 await page.mouse.move(...bubbles[0]);await page.mouse.down();
 for(const xy of bubbles.slice(1))await page.mouse.move(...xy,{steps:4});
 await page.mouse.up();await saved(2);
 await click('train');await fire(0,exercise(Date.now()).answer);await saved(3);
 await click('rest');await fits();
 for(let i=0;i<3;i++)await page.locator('.lamp:enabled').first().press('Enter');
 await item('#wakePet').waitFor();await saved(4);await click('back');
 assert.equal(previewXP(await read()),15);assert.equal((await read()).feeds,0);
 assert((await key('trick').innerText()).includes(tricks[0]));
 await click('trick');assert.equal(await item('#words').innerText(),friends[0].stunt);
 await page.reload();await item('#habitat canvas').waitFor();
 await click('bonds');assert.equal(await page.locator('.friendLog button').count(),forms.length);
 assert.equal(await page.locator('.friendLog button:disabled').count(),0);
 await page.keyboard.press('Escape');
 await click('snack');assert(await item('[data-loved]').isVisible());
 await item('[data-snack="6"]').press('Enter');await key('care').waitFor();assert.equal((await read()).friends[0].hearts,4);
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('.denFaces button:enabled').count(),forms.length);
 for(let form=1;form<8;form++){
  await item('[data-form="'+form+'"]').tap();
  await page.waitForFunction(t=>document.getElementById('words')?.innerText===t,friends[form].hello);
  await key('snack').tap();await item('[data-snack="'+form+'"]').tap();await saved(1,form);
  assert.equal(await item('#words').innerText(),friends[form].yum);
 }
 await key('care').tap();
 for(let i=0;i<4;i++)await page.touchscreen.tap(...await point('.soap:enabled'));
 await saved(2,7);
 assert.equal(previewXP(await read()),15);
 await key('rest').tap();
 for(let i=0;i<3;i++)await page.touchscreen.tap(...await point('.lamp:enabled'));
 await saved(3,7);await item('#wakePet').tap();
 await key('train').tap();await fire(7,exercise(Date.now()).answer);await saved(4,7);
 for(const form of [8,9]){
  assert.equal(previewXP(await read()),15);
  await item('[data-form="'+form+'"]').tap();
  await page.waitForFunction(t=>document.getElementById('words')?.innerText===t,friends[form].hello);
  await key('snack').tap();await fits();
  assert.match(await item('[data-snack="'+form+'"] i').getAttribute('style'),/den-bonus/);
  await item('[data-snack="'+form+'"]').tap();await saved(1,form);
  assert.equal(await item('#words').innerText(),friends[form].yum);
  await key('care').tap();
  for(let i=0;i<4;i++)await page.touchscreen.tap(...await point('.soap:enabled'));
  await saved(2,form);
  await key('rest').tap();
  for(let i=0;i<3;i++)await page.touchscreen.tap(...await point('.lamp:enabled'));
  await saved(3,form);
  assert.match(await item('.denDream i').getAttribute('style'),/den-bonus/);
  await item('#wakePet').tap();
  await key('train').tap();await fire(form,exercise(Date.now()).answer);await saved(4,form);
  await click('trick');assert.equal(await item('#words').innerText(),friends[form].stunt);
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('trick');assert.equal(await page.locator('.trickProp').count(),0);
 for(const [width,height] of [[320,568],[375,667],[412,915],[768,1024],[568,320],[812,375],[1024,768],[1440,900]]){
  await page.setViewportSize({width,height});await fits();
  for(const k of ['snack','care','train','rest']){await click(k);await fits();await click('back');}
 }
 // Leave room for the name and the rename button alongside the painted pet.
 await page.setViewportSize({width:1018,height:882});
 for(let i=0;i<forms.length;i++){
  await item('[data-form="'+i+'"]').click();
  await item('[data-form="'+i+'"][aria-pressed=true]').waitFor();
  const heading=item('.denName h1');
  assert(await heading.evaluate(h=>h.offsetHeight<1.5*parseFloat(getComputedStyle(h).lineHeight)&&h.scrollWidth<=h.clientWidth+1),await heading.textContent());
 }
 assert.deepEqual(models,[]);
 // A connected player starts with an existing companion. Local activity and
 // a deliberate original care save must go through separate requests.
 const owner='0x'+'b'.repeat(40),pet=createPet(),native={
  name:'Pip',lineage:'Emerald Protocol Builder',xp:521,level:6,streak:8,epochXp:14,epoch:'AXO-2026-W53',
  vitals:{energy:0,curiosity:88,happiness:86,bond:74},actions:Object.fromEntries(['cuddle','train','play','rest'].map(k=>[k,{available:true,done:false}]))
 };
 const local=()=>({now:Date.now(),owner,pet,calls:[],candidates:[]});
 const passport=()=>signedPassport(owner,native);
 let requests=0;
 await page.route('**/api/pet/state',r=>r.fulfill({json:local()}));
 await page.route('**/api/pet/action',r=>{
  const d=r.request().postDataJSON();assert.equal(d.owner,owner);play(pet,d,Date.now());
  return r.fulfill({json:local()});
 });
 await page.route('**/api/hatchery-heat',r=>r.fulfill({json:passport()}));
 await page.route('**/api/axo-ecosystem',r=>r.fulfill({json:{asOf:Date.now(),currentEpoch:{id:native.epoch,participants:141,xp:638,startsAt:Date.now()-4000,endsAt:Date.now()+100000}}}));
 await page.route('**/api/hatchery-heat/care',r=>{
  const d=r.request().postDataJSON();assert.deepEqual(d,{owner,action:'train'});requests++;
  native.xp+=4;native.actions.train={done:true,available:false};
  return r.fulfill({json:{...passport(),careReceipt:{action:'train',checkedAt:Date.now()}}});
 });
 await page.reload();await click('hatchery');
 await page.getByText(/141 players/).waitFor();
 assert.equal(await item('.genTitle h2').textContent(),'Pip');
 assert.equal(await page.locator('.genPet .genMeters b').nth(1).textContent(),'0%');
 const capture=async name=>{
  if(process.env.AXO_CAPTURE_DIR)await page.screenshot({path:process.env.AXO_CAPTURE_DIR+'/'+name+'.png'});
 };
 await capture('LinkedPass');
 await item('[data-hatch=join]').click();
 await page.locator('#words').getByText(/Low energy/).waitFor();
 assert.equal(await item('.denId>strong').textContent(),'Brave & curious');
 await click('hatchery');await item('[data-ritual=train]').click();
 await fire(0,exercise(Date.now()).answer);await item('[data-save-ritual=train]').waitFor();
 assert.equal(requests,0);assert.equal(previewXP(pet),5);
 assert.equal(await item('.denName h1').textContent(),'Pip');assert.equal(pet.species,2);
 assert.match(await item('.denProgress').textContent(),/521/);
 await item('[data-save-ritual=train]').click();await page.getByText(/Train saved/).waitFor();
 assert.equal(requests,1);assert.equal(await page.locator('[data-save-ritual]').count(),0);
 assert.match(await item('.denProgress').textContent(),/525/);
 assert.equal(previewXP(pet),5);
 await fits();await page.setViewportSize({width:390,height:844});await fits();
 await click('hatchery');await capture('LinkedPhone');
 assert(await item('[data-ritual=train]').isDisabled());
 await item('[data-hatch=arcade]').click();
 await page.locator('.denName h1').filter({hasText:/^AXO$/}).waitFor();
 assert.equal(await item('.denName h1').textContent(),'AXO');
 await item('[data-form="2"]').click();await page.getByText('Cat',{exact:true}).waitFor();
 assert.match(await item('.denProgress').textContent(),/5 \/ 40/);
 await page.route('**/api/hatchery-heat',r=>r.fulfill({json:{...passport(),wallet:'0x'+'2'.repeat(40)}}));
 await page.reload();await item('.arenaGate').waitFor();assert.equal(await page.locator('.genTitle').count(),0);
 assert(!await page.locator('body').textContent().then(s=>s.includes('Pip')));
 // New hatches own a single body. Its same care needs apply across every personality.
 Object.assign(native,{lineageId:'emerald_sprout',genesisId:'AXO-0000000009'});
 bindHatch(pet,native,Date.now());
 await page.route('**/api/hatchery-heat',r=>r.fulfill({json:passport()}));
 await page.reload();await item('#habitat canvas').waitFor();
 await page.locator('#words').getByText(/Low energy/).waitFor();
 assert.equal(await page.locator('.denRoster [data-form]').count(),0);
 assert.match(await item('.denHatch').textContent(),/Ape/);
 assert.equal(await item('.denHatch .axoPetStage').getAttribute('aria-label'),'Kid Ape');
 assert.equal(await item('.denHome').getAttribute('href'),'/hatchery/');
 assert.equal(await item('.denId>strong').textContent(),friends[9].trait);
 assert.equal(await item('.denName h1').textContent(),'Pip');
 await fits();await capture('DenHatch');
 await click('bonds');
 assert.equal(await page.locator('.friendLog button').count(),1);
 assert.equal(await page.locator('.friendLog [data-form]').count(),0);
 await item('.friendLog [data-den=snack]').click();
 await key('toss').waitFor();
 await click('back');
 await click('styles');
 assert.doesNotMatch(await item('.denStyles').textContent(),/unlocks at level/i);
 await page.keyboard.press('Escape');
 // Keep previously available looks when a v1 owner returns.
 Object.assign(native,{genesisId:'AXO-0000000002'});
 Object.assign(pet.birth,{version:1,genesisId:native.genesisId,form:2});
 pet.gear.form=2;
 await page.reload();await item('#habitat canvas').waitFor();
 await page.locator('#words').getByText(/Low energy/).waitFor();
 assert.deepEqual(await page.locator('.denFaces button:enabled').evaluateAll(nodes=>nodes.map(el=>el.dataset.form)),['2','8']);
 await item('.denFaces [data-form="8"]').click();
 await page.locator('.denId>strong').getByText(friends[8].trait).waitFor();
 assert.equal(await item('.denName h1').textContent(),'Pip');
 assert.equal(pet.birth.form,2);
 assert.match(await item('#words').textContent(),/Low energy/);
 await click('bonds');
 assert.equal(await page.locator('.friendLog button:enabled').count(),2);
 await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 console.log('Pet home passed • drag, cancelled drop, scrub, touch, keyboards, drills, daily rewards, ten favorites, single hatches, legacy looks, persistence, eight viewport sizes and reduced motion.');
}finally{await browser.close();}
