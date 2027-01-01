// The wallet, NFT detail and XP examples here are isolated browser fixtures.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {slots,forms,hatchRoll} from './axo-pet-battle.mjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:768},reducedMotion:'reduce'});
let visit=0;
const q=s=>page.locator(s),open=async screen=>{
 await page.goto(home+'/arena/?mode=duel&fixture='+(++visit)+'#'+screen);
 await q('.petLocker').waitFor();
};
const wallet='0x'+'b'.repeat(40);
const profile={species:0,gear:{form:2},feeds:13,playXP:2940,history:[],wins:0,played:1};
const original={name:'Suki',lineage:'Sapphire Chain Courier',lineageId:'sapphire_tide',xp:40,level:2,
 genesisId:'AXO-BEEF123456',epochXp:70,nft:{status:'unminted'},vitals:{happiness:91,curiosity:50,bond:20,energy:40},actions:{}};
const linked={wallet,connected:true,checkedAt:Date.now(),pet:null};
let signed=false;
const errors=[],sheets=new Set(),writes=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{
 const path=new URL(r.url()).pathname;
 if(path.startsWith('/pet/kit-')&&r.ok())sheets.add(path);
 if(path.startsWith('/pet/')&&r.status()>=400)errors.push(path);
});
page.on('request',req=>{if(req.method()==='POST')writes.push(req.url());});
page.on('websocket',ws=>{if(ws.url().includes('/api/pet/arena'))errors.push('Power runs cannot open multiplayer rooms');});
try{
 await page.addInitScript(()=>{
  const native=window.setInterval;
  window.setInterval=function(callback,ms,...a){
   if(Math.abs(ms-1000/30)<.01){window.bout=callback;return 0;}
   return native(callback,ms,...a);
  };
 });
 await page.route('**/api/pet/state',r=>r.fulfill({json:{now:Date.now(),owner:signed?wallet:null,pet:signed?profile:null,calls:[],candidates:[]}}));
 await page.route('**/api/hatchery-heat*',r=>r.fulfill({json:linked}));
 await open('gear');
 assert.equal(await q('#habitat canvas,.renderSetting').count(),0);
 assert.equal(await q('.closet button .kitSprite').count(),20);
 assert.equal(await q('.paperDoll .floatie').count(),0);
 await q('[data-slot=head][data-choice="1"]').click();
 assert.equal(await q('.paperDoll .head.floatie').count(),1);
 for(const rank of [10,13,16,20]){
  await q('[data-float-level="'+rank+'"]').click();
  assert.equal(await q('.paperDoll .floatie').count(),1);
  assert.equal(await q('#level').inputValue(),String(rank));
  assert.equal(await q('.paperDoll .float').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.match(await q('.kitStage .tag').innerText(),/preview/i);
 }
 await q('[data-float-level="0"]').click();
 assert.equal(await q('.paperDoll .head.floatie').count(),1);
 assert.equal(await q('#level').inputValue(),'1');
 for(const [slot] of slots)await q('[data-slot="'+slot+'"]').last().click();
 assert.equal(await q('.closet [aria-pressed=true]').count(),8);
 assert.equal(await q('.paperDoll i').count(),8);
 await q('#showGear').click();await q('#habitat canvas').waitFor();
 assert(await q('#habitat canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0)));
 await q('#compareFit').click();assert.equal(await q('#habitat canvas').count(),0);
 assert.equal(await q('.paperDoll .face').isVisible(),false);
 await q('#compareFit').click();assert.equal(await q('.paperDoll .face').isVisible(),true);
 for(let i=0;i<forms.length;i++){
  await q('[data-form="'+i+'"]').click();
  assert.equal(await q('.paperDoll .fighterArt').count(),1);
  assert.equal(await q('.paperDoll').getAttribute('data-pet-form'),String(i));
  assert.equal(await q('.paperDoll').getAttribute('data-pet-age'),'0');
  assert.equal(await q('.closet [aria-pressed=true]').count(),8);
 }
 await page.reload();await q('.paperDoll').waitFor();
 assert.equal(await q('.closet [aria-pressed=true]').count(),8);
 assert.equal(await q('[data-form="9"]').getAttribute('aria-pressed'),'true');
 await q('[data-float-level="16"]').click();
 assert.equal(await q('.paperDoll .head').count(),1);
 assert.equal(await q('.paperDoll .float').count(),1);
 for(const width of [320,390,768,860,1280]){
  await page.setViewportSize({width,height:800});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'wardrobe '+width);
  assert(await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const stage=rect('#habitat'),icon=rect('.paperDoll .floatie');
   return icon.top>=stage.top&&icon.bottom<=rect('.paperDoll .fighterArt').top;
  }),'floating badge has headroom at '+width);
 }
 await open('passport');
 assert.equal(await q('#habitat canvas').count(),0);
 assert.match(await q('.kitStage').innerText(),/Guest preview/i);
 assert.equal(await q('[data-upgrade]').count(),10);
 for(let i=3;i>=0;i--){
  await q('[data-age="'+i+'"]').click();
  assert.equal(await q('#habitat .floatie').count(),+(i===3));
  assert.equal(await q('#habitat .axoPetStage').getAttribute('data-pet-age'),String(i));
  assert.equal(await q('#habitat .axoPetStage').getAttribute('data-pet-form'),'9','retain Ape in every age preview');
  assert.equal(await q('[data-age][aria-current]').getAttribute('data-age'),'0','preview cannot advance XP');
  assert.match(await q('.ageMark').innerText(),i===0?/Lv 1/i:/preview/i);
 }
 await q('[data-hatch=trial]').click();
 await q('.revealed').waitFor();
 const trial=await q('.birthHeader small').textContent();
 await page.reload();await q('.revealed').waitFor();
 assert.equal(await q('.birthHeader small').textContent(),trial);
 await q('[data-hatch=leaveTrial]').click();
 await page.evaluate(()=>{
  const key='axo-pet-preview-1',pet=JSON.parse(localStorage.getItem(key));
  pet.playXP=1200;localStorage.setItem(key,JSON.stringify(pet));
 });
 await open('gear');
 for(const i of [8,9]){
  await q('[data-form="'+i+'"]').click();
  assert.match(await q('.fighterArt image').getAttribute('href'),i===8?/arena-chad-idle/:/arena-ape-idle/);
  await q('[data-slot=float][data-choice="'+(i-7)+'"]').click();
  assert.equal(await q('.paperDoll .float').count(),1);
  assert.match(await q('.battleSpecs').textContent(),i===8?/Star halo/:/Winged heart/);
  await q('#showGear').click();await q('#habitat canvas').waitFor();
  await q('#showGear').click();
 }
 await page.reload();await q('.paperDoll').waitFor();
 assert.equal(await q('[data-slot=float][aria-pressed=true]').getAttribute('data-choice'),'2');
 signed=true;await open('passport');
 assert.equal(await q('a[href="https://axo.pet/hatchery#hatch-gate"]').count(),1);
 linked.pet=original;await q('[data-hatch=refresh]').click();
 await q('.proof').waitFor();assert.match(await q('.proof').textContent(),/not minted/);
 assert.equal(await q('[data-run]').count(),0,'Play XP cannot grow a Hatchery baby');
 assert.equal(await q('.kitStage h2').textContent(),original.name);
 assert.equal(await q('[data-age][aria-current]').getAttribute('data-age'),'0');
 assert.equal(await q('.kitStage .tag').textContent(),original.genesisId);
 const linkedForm=String(hatchRoll(original.genesisId).form);
 assert.equal(await q('#habitat .axoPetStage').getAttribute('data-pet-form'),linkedForm);
 assert.equal(await q('.growLine [data-pet-form="'+linkedForm+'"]').count(),4,'use the signed hatch before binding');
 linked.wallet='0x'+'a'.repeat(40);await page.reload();await q('.petBook').waitFor();
 assert.equal(await q('.proof').count(),0);assert(!(await q('.kitStage').innerText()).includes(original.genesisId));
 linked.wallet=wallet;original.xp=1230;original.level=10;
 original.nft={status:'minted',blockNumber:101,contractAddress:'0x'+'1'.repeat(40),transactionHash:'0x'+'2'.repeat(64),tokenId:'9007199254740993123456789'};
 await open('passport');await q('.proof summary').click();assert((await q('.proof').textContent()).includes(original.nft.tokenId));
 assert.equal(await q('.rankSupply .available').count(),10);
 assert.equal(await q('#habitat .floatie').count(),1);
 for(const width of [320,390,768,860,1280]){
  await page.setViewportSize({width,height:800});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'passport '+width);
 }
 await q('[data-run=cycle]').click();await q('#map canvas').waitFor();
 await page.waitForFunction(()=>window.bout);
 await page.evaluate(()=>{for(let i=0;i<91;i++)window.bout();});
 assert.match(await q('#trainingTag').textContent(),/Full send/);
 assert.equal(await q('#roster .mine i').getAttribute('title'),'Gas rush');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-arcade-stars-v1')),null);
 assert.equal(sheets.size,6);assert(!sheets.has('/pet/kit-ages.webp'),'No generic AXO growth sheet');
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS Painted wardrobe, all forms and gear, 5 layouts, signed passport, growth, power runs, wallet mismatch and guest isolation.');
}finally{await browser.close();}
