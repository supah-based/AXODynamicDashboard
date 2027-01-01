// Isolated loopback fixture. The real Streams server must be stopped before this check.
import {passport,cachedPassport} from './test-pet-passport-fixture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright';
import {Wallet} from 'ethers';
import {createHolderAuth} from './axo-holder-auth.mjs';
import {AXO} from './axo-identity.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {communityAsset} from './axo-community-store.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-live-pet-'));
const auth=createHolderAuth({readHoldings:async wallet=>({wallet,chainId:AXO.chainId,token:AXO.address,decimals:18,blockAt:Date.now(),rawBalance:'0'})});
const api=createPetService({auth,file:path.join(dir,'pets.json'),snapshot:()=>({rows:[]})});
const home='http://127.0.0.1:43187';
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,home);
 if(await communityAsset(process.cwd(),req,res,u)||await api.handle(req,res,u)||await auth.handle(req,res,u))return;
 res.writeHead(404);res.end();
});
const stop=api.attach(server,cachedPassport);
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
 await new Promise((ok,fail)=>server.once('error',fail).listen(43187,'127.0.0.1',ok));
 const signed=async()=>{
  const context=await browser.newContext({viewport:{width:980,height:850}});
  const headers={'x-axo-request':'1',origin:home},w=Wallet.createRandom();
  const post=async(path,data)=>{
   const r=await context.request.post(home+'/api/auth/'+path,{headers,data});const result=await r.json();assert(r.ok(),result.error);return result;
  };
  const {message}=await post('challenge',{address:w.address,chainId:4663});
  const proof=await post('verify',{message,signature:await w.signMessage(message)});
  assert.equal(proof.authenticated,true);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/hatchery-heat*',r=>r.fulfill({json:passport(w.address.toLowerCase())}));
  page.setDefaultTimeout(15000);return page;
 };
 const left=await signed(),right=await signed();
 let remoteGear;
 right.on('websocket',ws=>ws.on('framereceived',({payload})=>{
  if(!remoteGear&&typeof payload==='string'&&payload.startsWith('{'))
   remoteGear=JSON.parse(payload).game?.players?.[0]?.gear;
 }));
 await left.goto(home+'/arena/#gear');
 for(const [slot,choice] of [['head',3],['tool',4]]){
  const item=left.locator('[data-slot="'+slot+'"][data-choice="'+choice+'"]');
  await item.click();
  await left.locator('[data-slot="'+slot+'"][aria-pressed=true]').waitFor();
 }
 await left.goto(home+'/pet/#fighter');
 await left.locator('[data-form="5"]').click();
 await left.locator('[data-form="5"][aria-pressed=true]').waitFor();
 await left.locator('[data-action=toPlay]').click();
 await left.locator('#challenge').selectOption('climb');
 await left.locator('[data-action=host]').click();
 await left.locator('.waiting .roster').getByText(/Penguin/).waitFor();
 await right.goto(await left.locator('.invite input').inputValue());
 await right.locator('[data-action=invite]').click();
 await left.locator('#start').click();
 for(const p of [left,right]){
  await p.locator('#map canvas').waitFor();
  await p.locator('#objective:not([hidden])').waitFor();
  assert.match(await p.locator('.liveTop').innerText(),/Candle Climb/);
  assert.equal(await p.locator('#roster .balance').count(),2);
  assert.match(await p.locator('#roster img').first().getAttribute('src'),/penguin-/);
 }
 await left.waitForFunction(()=>parseInt(document.querySelector('#clock').textContent)<90);
 assert.equal(remoteGear?.head,3);assert.equal(remoteGear?.tool,4);
 await left.keyboard.press('r');
 await left.waitForFunction(()=>document.querySelector('#toss')?.textContent.includes('.'));
 await right.waitForFunction(()=>parseInt(document.querySelector('#roster span:last-child b').textContent)>0);
 await right.keyboard.down('c');
 await right.waitForFunction(()=>document.querySelector('#smash')?.textContent.includes('.'));
 await right.keyboard.up('c');
 await left.context().close();await right.context().close();
 const host=await signed(),rival=await signed();
 await host.goto(home+'/pet/#fighter');
 await host.locator('[data-form="2"]').click();
 await host.locator('[data-form="2"][aria-pressed=true]').waitFor();
 await host.locator('[data-action=toPlay]').click();
 await host.locator('#challenge').selectOption('rug');
 await host.locator('[data-action=host]').click();
 const url=await host.locator('.invite input').inputValue();
 assert(url.startsWith(home+'/arena/#invite='));
 await rival.goto(url);
 await rival.locator('[data-action=invite]').click();
 await host.locator('#start').click();
 for(const p of [host,rival]){
  await p.locator('#map canvas').waitFor();
  await p.waitForFunction(()=>document.getElementById('clock')?.textContent.endsWith('s'));
  assert.equal(await p.locator('#roster span').count(),2);
  assert.match(await p.locator('.liveTop').innerText(),/Rug Pull/);
  assert.match(await p.locator('#roster img').first().getAttribute('src'),/cat-/);
  if(p===host){
   assert.match(await p.locator('#special').getAttribute('aria-label'),/Short Squeeze/);
   assert.match(await p.locator('#petStrike').getAttribute('aria-label'),/Bear Trap/);
  }
 }
 await host.keyboard.down('q');
 await host.locator('#block[aria-pressed=true]').waitFor();
 await host.keyboard.up('q');
 await host.locator('#block[aria-pressed=false]').waitFor();
 await host.keyboard.press('Shift');
 await host.waitForFunction(()=>document.querySelector('#evade').textContent!=='Dodge');
 await host.locator('[data-cheer="0"]').click();
 await rival.locator('#cheers').getByText(/GM!/).waitFor();
 await host.keyboard.down('f');
 await host.waitForFunction(()=>document.querySelector('#special')?.textContent.endsWith('s'));
 await host.keyboard.up('f');
 await rival.keyboard.press('e');
 await rival.waitForFunction(()=>document.querySelector('#petStrike')?.textContent.endsWith('s'));
 await rival.waitForFunction(()=>document.querySelector('#verdict.danger'));
 // Run diagonally into the open lane. Straight left walks into the solid
 // launch tower, and holding jump does not repeat after a landing.
 await host.keyboard.down('ArrowDown');
 await host.keyboard.down('ArrowLeft');
 await Promise.all([host,rival].map(p=>p.locator('.finalCut:not([hidden])').waitFor()));
 await host.locator('.skipCut').click();
 await host.waitForFunction(()=>document.querySelector('#roster span')?.innerText.includes('Out'));
 await host.keyboard.up('ArrowLeft');await host.keyboard.up('ArrowDown');
 await rival.getByText('You won!').waitFor();
 await rival.locator('#rematch').click();
 await host.getByText('Vote for rematch · 1/2').waitFor();
 await host.locator('#rematch').click();
 for(const p of [host,rival]){
  await p.locator('#controls').waitFor();
  await p.waitForFunction(()=>document.querySelector('#clock')?.textContent.startsWith('Ready'));
  assert.equal(await p.locator('#roster span').count(),2);
 }
 await Promise.all([host,rival].map(p=>p.context().close()));
 // Exercise Connect from the game shell with an isolated, zero-balance test wallet.
 const organizer=await browser.newPage({viewport:{width:1136,height:812}});
 await organizer.route('**/api/hatchery-heat*',r=>r.fulfill({json:passport(wallet.address.toLowerCase())}));
 organizer.on('pageerror',err=>errors.push(err.message));
 const wallet=Wallet.createRandom(),requests=[];
 await organizer.exposeFunction('testWallet',async({method,params})=>{
  requests.push(method);
  if(method==='eth_requestAccounts')return [wallet.address];
  if(method==='eth_chainId')return '0x1237';
  assert.equal(method,'personal_sign');assert.equal(params[1],wallet.address);
  const bytes=Buffer.from(params[0].slice(2),'hex');
  assert.match(bytes.toString(),/sign in/i);
  return wallet.signMessage(bytes);
 });
 await organizer.addInitScript(()=>{window.ethereum={request:args=>window.testWallet(args)};});
 await organizer.goto(home+'/pet/#battle');
 await organizer.locator('.consoleBar .idTag').click();
 await organizer.locator('[data-connect=wallet]').click();
 await organizer.locator('#access').waitFor({state:'hidden',timeout:8000});
 assert.deepEqual(requests,['eth_requestAccounts','eth_chainId','personal_sign']);
 await organizer.locator('[data-format=cup]').click();
 await organizer.locator('#ante').selectOption('1000');
 await organizer.locator('[data-action=host]').click();
 const invite=await organizer.locator('.invite input').inputValue();
 const participants=[organizer];
 for(let i=1;i<4;i++){
  const guest=await signed();await guest.goto(invite);await guest.locator('[data-action=invite]').click();
  await guest.locator('.waiting').waitFor();participants.push(guest);
 }
 await organizer.getByText(/4,000 AXO simulated pool/).waitFor();
 await organizer.locator('#start').click();
 for(const [seat,player] of participants.entries()){
  await player.locator('#bracket .playing').waitFor();
  assert.match(await player.locator('#bracket').textContent(),seat<2?/Playing · Semi 1/:/Watching · Semi 1/);
  assert.equal(await player.locator('#controls').isVisible(),seat<2);
  assert.equal(await player.locator('.skipBout').count(),0,'Only offline bouts can be accelerated');
  assert.match(await player.locator('.poolPreview').textContent(),/4,000.*No transfers/);
 }
 assert.deepEqual(errors,[]);
 console.log('Chrome passed • signed Candle Climb with shared projectile damage and a launcher, then two independent signed wallets created and accepted a private invitation, tested guard and dodge, shared the same knockout, skipped or watched the replay and started a rematch. Four signed sessions also joined one cup, with two spectators and a simulated entry pool.');
}finally{
 await browser.close();stop();server.close();await fs.rm(dir,{recursive:true,force:true});
}
