import {passport as signedPassport} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPet,previewXP} from './axo-pet-battle.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[],page=await browser.newPage({viewport:{width:1366,height:900},hasTouch:true});
page.setDefaultTimeout(14000);
page.on('pageerror',e=>errors.push(e.message));
const owner='0x'+'b'.repeat(40),pet=createPet(),address='0x'+'a'.repeat(40),pool='0x'+'d'.repeat(40);
const mint='So11111111111111111111111111111111111111112';
const native={name:'Pip',lineage:'Emerald Protocol Builder',xp:521,level:6,streak:8,epochXp:14,epoch:'AXO-2026-W53',
 vitals:{energy:70,curiosity:88,happiness:86,bond:74},actions:Object.fromEntries(['cuddle','train','play','rest'].map(k=>[k,{available:true,done:false}]))};
const local=()=>({now:Date.now(),owner,pet,calls:[],candidates:[{key:'base:'+address+':'+pool,chain:'base',address,pool,symbol:'TEST',price:3,liquidity:42000,volume1:932,provider:'Test',explorer:'https://basescan.org/address/'+address,seenAt:Date.now()}]});
let solanaScout=null;
const passport=()=>({...signedPassport(owner,native),solanaScout,scout:{available:true}});
const get=s=>page.locator(s).first(),tap=async s=>get(s).click(),action=k=>tap('[data-scout="'+k+'"]');
const screenshot=async name=>{
 if(process.env.AXO_CAPTURE_DIR)await page.screenshot({path:process.env.AXO_CAPTURE_DIR+'/'+name+'.png'});
};
async function fits(){
 const overflow=await page.evaluate(()=>[document.documentElement,document.querySelector('.denScroll')].some(n=>n.scrollWidth>n.clientWidth+1));
 assert.equal(overflow,false);
}
const previews=[],requests=[];let offer;
try{
 await page.route('**/api/pet/state',r=>r.fulfill({json:local()}));
 await page.route('**/api/pet/community?summary=1',r=>{
  assert.equal(r.request().method(),'GET');
  return r.fulfill({json:{owner,mine:{},eligible:(pet.scouts||[]).map(row=>({
   id:row.id,chain:row.chain,address:row.address,reason:row.share?null:'No pool yet'
  }))}});
 });
 await page.route('**/api/pet/action',r=>{
  const d=r.request().postDataJSON();assert.equal(d.owner,owner);assert.equal(d.action,'hideScout');
  pet.scouts.find(s=>s.id===d.id).share=false;return r.fulfill({json:local()});
 });
 await page.route('**/api/hatchery-heat',r=>r.fulfill({json:passport()}));
 await page.route('**/api/hatchery-heat/scout-preview',r=>{
  const d=r.request().postDataJSON();previews.push(d);
  const sol=d.chain==='solana';
  offer={id:String(previews.length),address:d.reference,chain:d.chain,pool:d.pool||null,symbol:d.pool?'TEST':null,expires:Date.now()+120000,
   source:sol&&!d.hatchery?'solana':'hatchery',slot:sol?442113211:null};
  return r.fulfill({json:{wallet:owner,offer,gate:{available:true}}});
 });
 await page.route('**/api/hatchery-heat/scout',r=>{
  const d=r.request().postDataJSON();requests.push(d);
  const receipt={...offer,at:Date.now(),status:'confirmed',queued:true,share:d.share};
  if(offer.chain!=='solana'){Object.assign(receipt,{petXP:4,epochXP:0,epoch:native.epoch});native.xp+=4;}
  if(offer.chain==='solana'&&offer.source==='hatchery'){
   Object.assign(receipt,{petXP:8,epochXP:8,epoch:native.epoch,slot:442113231});
   solanaScout.remainingToday--;native.xp+=8;native.epochXp+=8;
  }
  pet.scouts??=[];pet.scouts.unshift(receipt);
  return r.fulfill({json:{...passport(),receipt}});
 });
 await page.goto(home+'/pet/');await tap('[data-den=snack]');await tap('.denCrystal');
 await get('[data-scout=review]').waitFor();await fits();await screenshot('ScoutLab');
 await action('review');await get('[data-scout=send]').waitFor();
 assert.deepEqual(previews[0],{owner,chain:'base',reference:address,pool});
 assert.equal(requests.length,0);assert.match(await get('.scoutReview').innerText(),/Pip/);
 await action('cancel');assert.equal(requests.length,0);
 const input=get('#feedSearch input'),newAddress='0x'+'c'.repeat(40);
 await input.fill(newAddress);
 assert(!await get('#pool').isVisible());await action('review');await get('[data-scout=send]').waitFor();
 assert.deepEqual(previews[1],{owner,chain:'base',reference:newAddress});
 assert.equal(await get('.scoutTarget code').textContent(),newAddress);
 assert.equal(await get('#shareScout').isChecked(),false);
 await fits();await screenshot('ScoutReview');
 await get('#shareScout').check();await action('send');await get('.scoutXP').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#denError')?.textContent);
 assert.deepEqual(requests,[{owner,id:'2',share:true,radar:true}]);
 assert.deepEqual(await page.locator('.scoutXP strong').allTextContents(),['+4','+0']);
 const research='.scoutResearch a';
 const composer=new URL(await get(research).getAttribute('href'),home);
 assert.deepEqual(Object.fromEntries(composer.searchParams),{
  view:'compact-intel',stream:'home',room:'alpha',compose:'1',chain:'base',address:newAddress
 });
 await page.setViewportSize({width:390,height:844});await fits();await screenshot('ScoutReceipt');
 await tap('.scoutReview [data-nav=log]');await get('.scoutHistory').waitFor();
 assert.match(await get('.scoutHistory').textContent(),/Epoch XP \+0/);
 await get('.scoutHistory .scoutResearch a').waitFor();
 await tap('[data-hide-scout]');await page.locator('[data-hide-scout]').waitFor({state:'detached'});
 assert(!pet.scouts[0].share);
 await tap('nav [data-nav=den]');await tap('[data-den=scout]');
 await tap('[data-chain=solana]');await input.fill(mint);await action('review');
 await get('[data-scout=send]').waitFor();
 assert.deepEqual(previews[2],{owner,chain:'solana',reference:mint});
 assert.match(await get('.scoutReview').innerText(),/No Hatchery XP/);
 await page.setViewportSize({width:320,height:640});await fits();await screenshot('ScoutSolana');
 await action('send');await page.getByText('Mint verified',{exact:true}).waitFor();
 assert.equal(await page.locator('.scoutXP').count(),0);
 assert.deepEqual(requests[1],{owner,id:'3',share:false});
 solanaScout={dailyLimit:3,remainingToday:2,gate:{available:true}};
 await page.reload();await tap('[data-den=scout]');await tap('[data-chain=solana]');await input.fill(mint);
 await page.getByText('Review mint for XP',{exact:false}).first().waitFor();
 await action('research');await get('[data-scout=send]').waitFor();
 assert.equal(previews[3].hatchery,undefined);
 assert.match(await get('.scoutReview').innerText(),/No Hatchery XP/);
 await action('cancel');await action('review');await get('[data-scout=send]').waitFor();
 assert.deepEqual(previews[4],{owner,chain:'solana',reference:mint,hatchery:true});
 assert.match(await get('.scoutReview').innerText(),/Feed Pip/);
 assert.equal(requests.length,2);
 await fits();await action('send');await page.getByText('Mint fed',{exact:true}).waitFor();
 assert.deepEqual(await page.locator('.scoutXP strong').allTextContents(),['+8','+8']);
 assert.match(await get('.scoutReview').innerText(),/442113231/);
 await get('.scoutResearch small').filter({hasText:'No pool yet'}).waitFor();
 assert.equal(await page.locator(research).count(),0);
 await fits();await screenshot('SolanaXP');assert.equal(requests.length,3);
 assert.equal(previewXP(pet),0);assert.deepEqual(errors,[]);
 console.log('Scout passed in Chrome • exact pool, pasted address override, cancel, opt-in and unshare, separate native and mint receipts, desktop and narrow mobile.');
}finally{await browser.close();}
