// Isolated signed sessions. Stop the local Streams server before running on port 43187.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {chromium} from 'playwright';
import {Wallet} from 'ethers';
import {createHolderAuth} from './axo-holder-auth.mjs';
import {AXO} from './axo-identity.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {communityAsset} from './axo-community-store.mjs';
import {day,previewXP} from './axo-pet-battle.mjs';

const home='http://127.0.0.1:43187';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-rush-'));
const file=path.join(dir,'pets.json');
const auth=createHolderAuth({readHoldings:async wallet=>({
 wallet,chainId:AXO.chainId,token:AXO.address,decimals:18,blockAt:Date.now(),rawBalance:'0'
})});
const addr=n=>'0x'+String(n).padStart(40,'0');
// Supply a just-captured public candidate array to replay an actual market snapshot.
// The server still enforces the original timestamps and the normal freshness rules.
const snapshot=process.env.AXO_RUSH_SNAPSHOT;
const rows=snapshot?JSON.parse(await fs.readFile(snapshot,'utf8')).map(p=>({
 project:{...p,pair:p.pool,observationStatus:'available'},risk:{excluded:p.excluded}
})):['base','arc'].flatMap((chain,c)=>Array.from({length:6},(_,i)=>({project:{
 chain,address:addr(100*c+i+1),pair:addr(100*c+i+21),seenAt:Date.now()-4000,price:2,
 liquidity:10000*(i+1),volume1:3000*(7-i),observationStatus:'available',symbol:chain.toUpperCase()+i,provider:'Fixture'
}})));
const api=createPetService({auth,file,rushSecret:randomBytes(32).toString('hex'),snapshot:()=>({rows})});
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,home);
 if(['/type/geist-latin-wght-normal.woff2','/type/space-grotesk-latin-wght-normal.woff2'].includes(u.pathname)){
  const font=await fs.readFile(path.join('outputs','assets',path.basename(u.pathname)));
  res.writeHead(200,{'content-type':'font/woff2'});res.end(font);return;
 }
 if(u.pathname==='/api/raids/state'){
  res.writeHead(200,{'content-type':'application/json'});res.end('{"enabled":false}');return;
 }
 if(await communityAsset(process.cwd(),req,res,u)||await api.handle(req,res,u)||await auth.handle(req,res,u))return;
 res.writeHead(404);res.end();
});
const stop=api.attach(server),errors=[];
let browser;

async function player(width,height,signInOnInvite=false){
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<600,isMobile:width<600});
 const wallet=Wallet.createRandom();
 async function post(name,data){
  const res=await context.request.post(home+'/api/auth/'+name,{data,headers:{'x-axo-request':'1',origin:home}});
  const body=await res.json();
  assert.ok(res.ok(),body.error);
  return body;
 }
 const page=await context.newPage(),frames=[];
 if(signInOnInvite){
  await page.exposeFunction('fixtureWallet',async({method,params})=>{
   if(method==='eth_requestAccounts')return [wallet.address];
   if(method==='eth_chainId')return '0x1237';
   assert.equal(method,'personal_sign');
   assert.equal(params[1],wallet.address);
   const bytes=Buffer.from(params[0].slice(2),'hex');
   assert.match(bytes.toString(),/^127\.0\.0\.1:43187 wants you to sign in/);
   return wallet.signMessage(bytes);
  });
  await page.addInitScript(()=>{window.ethereum={request:args=>window.fixtureWallet(args)};});
 }else{
  const {message}=await post('challenge',{address:wallet.address,chainId:AXO.chainId});
  assert.equal((await post('verify',{message,signature:await wallet.signMessage(message)})).authenticated,true);
 }
 // Only the native account is simulated here. test-pet-rush-xp covers the real
 // HTTP bridge, proof and private receipt reconciliation with both repositories.
 const owner=wallet.address.toLowerCase(),claims=[];
 await page.route('**/api/hatchery-heat**',async route=>{
  const request=route.request(),post=request.method()==='POST';
  let receipt;
  if(post){
   const {gameId}=frames.at(-1);
   assert.ok(request.url().endsWith('/scout-rush'));
   assert.deepEqual(request.postDataJSON(),{owner,gameId});
   claims.push(gameId);
   if(claims.length===1)return route.fulfill({status:502,json:{code:'rush_unconfirmed',error:'Check the same duel again.'}});
   receipt={owner,gameId,epochId:'AXO-2026-W48',petXp:2,epochXp:2};
  }
  await route.fulfill({json:{wallet:owner,connected:true,hatched:true,passportReady:true,
   scoutRush:{eligible:true,version:1,epochId:'AXO-2026-W48'},pet:{name:'Pixel',xp:receipt?106:104,epochXp:receipt?30:28},receipt}});
 });
 page.setDefaultTimeout(12000);
 page.on('pageerror',err=>errors.push(err.message));
 page.on('websocket',socket=>{
  if(new URL(socket.url()).searchParams.get('mode')!=='rush')return;
  socket.on('framereceived',({payload})=>{
   const state=JSON.parse(String(payload));
   if(state.error)errors.push(state.error);
   if(state.phase)frames.push(state);
  });
 });
 return {page,frames,owner,claims,state:()=>frames.at(-1)};
}
const duel=(p,key)=>p.page.locator('[data-duel="'+key+'"]');
const panel=(p,phase)=>p.page.locator('#rushMatch[data-phase="'+phase+'"]');
async function waitForState(p,condition){
 for(let i=0;i<200;i++){
  if(condition(p.state()))return p.state();
  await p.page.waitForTimeout(35);
 }
 assert.fail('Unexpected duel state '+p.state()?.phase+' · '+errors.join(', '));
}
async function fits(p){
 const layout=await p.page.evaluate(()=>{
  const match=document.getElementById('rushMatch');
  return [document.documentElement,match].filter(n=>n&&n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.tagName);
 });
 assert.deepEqual(layout,[],'Duel should fit without sideways scrolling');
}
async function capture(p,name){
 if(process.env.AXO_CAPTURE_DIR)await p.page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'duel-'+name+'.png')});
}
const pick=(p,i)=>p.page.locator('button[data-duel-pick="'+i+'"]').click();

try{
 await new Promise((ok,fail)=>server.once('error',fail).listen(43187,'127.0.0.1',ok));
 browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const host=await player(1366,820),friend=await player(390,844,true),both=[host,friend];
 async function together(phase){
  await Promise.all(both.map(p=>panel(p,phase).waitFor()));
  await Promise.all(both.map(fits));
 }
 const equip=await host.page.context().request.post(home+'/api/pet/action',{headers:{'x-axo-request':'1',origin:home},
  data:{owner:host.owner,action:'gear',slot:'form',choice:3}});
 assert.ok(equip.ok());
 await host.page.goto(home+'/pet/#log');
 await duel(host,'host').waitFor();
 await capture(host,'solo');
 await duel(host,'ranks').click();
 await host.page.locator('#scoutRanks .scoutVacant h3').waitFor();
 await host.page.locator('#scoutRanks .scoutClose').click();
 await duel(host,'rewards').click();
 await host.page.locator('#scoutRewards .awardEmpty').waitFor();
 await host.page.locator('#scoutRewards [data-claim=close]').click();
 await host.page.selectOption('#rushChain','base');
 await duel(host,'host').click();
 const invite=await host.page.locator('#rushInvite').inputValue();
 assert.ok(invite.startsWith(home+'/pet/#rush='));
 assert.match(new URL(invite).hash,/^#rush=[\w-]{24}$/);
 await capture(host,'invite');
 await friend.page.goto(invite);
 await duel(friend,'join').waitFor();
 assert.equal(friend.frames.length,0,'Opening an invitation should not claim a seat');
 await duel(friend,'join').click();
 await friend.page.locator('[data-connect=wallet]').click();
 await friend.page.locator('#access').waitFor({state:'hidden'});
 await together('lobby');
 assert.deepEqual(host.state().players.map(p=>p.form),[3,0]);
 await capture(friend,'joined');
 assert.equal(friend.page.url(),invite);
 await duel(host,'start').click();

 for(const [index,metric] of ['liquidity','volume1','turnover'].entries()){
  await together('question');
  const round=host.state();
  assert.equal(round.index,index);
  assert.equal(round.metric,metric);
  assert.equal(round.chain,'base');
  assert.equal(round.pair.length,2);
  assert.ok(round.pair.every(p=>p.chain==='base'&&rows.some(row=>row.project.chain===p.chain&&row.project.pair===p.pool&&row.project.seenAt===p.seenAt)));
  assert.deepEqual(friend.state().pair,round.pair);
  assert.equal(friend.state().until,round.until);
  for(const p of both){
   const names=await panel(p,'question').locator('.rushToken b').allTextContents();
   assert.deepEqual(names,round.pair.map(m=>m.symbol));
  }
  const value=p=>metric==='turnover'?p.volume1/p.liquidity:p[metric];
  const winner=value(round.pair[0])>value(round.pair[1])?0:1;
  const rivalChoice=index===0?winner:1-winner;
  if(index===0){
   await capture(host,'desktop');await capture(friend,'mobile');
  }
  if(index===0)await panel(host,'question').locator('[data-duel-pick="0"]').focus();
  await pick(friend,rivalChoice);
  await Promise.all(both.map(p=>waitForState(p,s=>s?.phase==='question'&&s.players[1].locked)));
  if(index===2){await capture(host,'turnover');await capture(friend,'locked');}
  if(index===0)assert.equal(await host.page.evaluate(()=>document.activeElement.dataset.duelPick),'0','A rival lock should preserve the player’s focus');
  if(index===1){
   // Reload after committing. The same signed wallet retains its seat and answer.
   const before=friend.frames.length;
   await friend.page.reload();
   await panel(friend,'question').waitFor();
   const resumed=await waitForState(friend,s=>friend.frames.length>before&&s?.phase==='question'&&s.players[1].locked);
   assert.equal(resumed.you,1);
   assert.equal(resumed.gameId,round.gameId);
   assert.equal(resumed.until,round.until);
   assert.deepEqual(resumed.pair,round.pair);
   assert.equal(await panel(friend,'question').locator('button[data-duel-pick]:disabled').count(),2);
   assert.equal(await panel(friend,'question').locator('.isLocked').count(),1);
  }
  assert.equal(host.state().players[0].locked,false);
  assert.equal(await panel(host,'question').locator('.higher').count(),0);
  if(index===2)await host.page.keyboard.press(winner?'b':'a');
  else await pick(host,winner);
  await together('reveal');
  for(const p of both){
   assert.deepEqual(p.state().answers,[winner,rivalChoice]);
   assert.equal(p.state().winner,winner);
  }
  if(index===1){
   await capture(friend,'reveal');
   await friend.page.setViewportSize({width:320,height:680});await fits(friend);
   await friend.page.setViewportSize({width:390,height:844});
  }
 }
 await together('result');
 const first=host.state().gameId;
 for(const [seat,p] of both.entries()){
  const xp=seat===0?8:2;
  const final=p.state();
  assert.equal(final.history.length,3);
  const links=await p.page.locator('.duelRead a').evaluateAll(ns=>ns.map(n=>n.href));
  assert.equal(links.length,6);
  for(const [i,pool] of final.history.flatMap(r=>r.pair).entries()){
   const url=new URL(links[i]);
   assert.equal(url.origin,home);
   assert.equal(url.searchParams.get('stream'),'project');
   for(const k of ['chain','address','pool'])assert.equal(url.searchParams.get(k),pool[k]);
  }
  assert.equal(final.xp,xp);
  assert.equal(final.daily,xp);
  assert.match(await p.page.locator('#duelXP').innerText(),new RegExp('\\b'+xp+'\\b'));
  const saved=(await p.page.context().request.get(home+'/api/pet/state'));
  assert.ok(saved.ok());
  const {pet,rushAwards}=await saved.json();
  assert.equal(rushAwards.enabled,true);
  assert.deepEqual(rushAwards.games.map(g=>g.gameId),[final.gameId]);
  assert.equal(pet.playXP,xp);
  assert.equal(previewXP(pet),xp);
  assert.equal(pet.rush.day,day(final.now));
  assert.equal(pet.rush.earned,xp);
  assert.equal(pet.rush.games,1);
  await p.page.locator('.duelVerdict .duelTag').filter({hasText:/Lv 1/i}).waitFor();
  assert.equal(pet.rush.wins,seat===0?1:0);
  assert.equal(pet.rush.correct,seat===0?3:1);
  for(const frame of p.frames){
   for(const participant of both)assert.ok(!JSON.stringify(frame).toLowerCase().includes(participant.owner));
   if(frame.phase==='question'){
    assert.equal(frame.winner==null,true,'Do not send correct answers before reveal');
    assert.equal(frame.answers?.[1-seat]==null,true,'Opponent picks stay hidden until reveal');
    assert.ok((frame.history?.length||0)<=frame.index);
   }
  }
  await p.page.waitForTimeout(510);
  await capture(p,seat===0?'result':'mobile-result');
  await duel(p,'ranks').click();
  await p.page.locator('#scoutRanks .scoutPodium').waitFor();
  assert.equal(await p.page.locator('#scoutRanks .scoutPlinth').count(),2);
  assert.match(await p.page.locator('#scoutRanks .scoutPlinth').first().textContent(),/4 pts/);
  await capture(p,seat?'mobile-ranks':'ranks');
  await p.page.locator('#scoutRanks [data-period=career]').click();
  assert.equal(await p.page.locator('#scoutRanks .scoutPlinth').count(),2);
  await p.page.locator('#scoutRanks .scoutClose').click();
  await duel(p,'rewards').click();
  const awards=p.page.locator('#scoutRewards');
  const claim=awards.locator('[data-claim=claim]:enabled');
  await claim.waitFor();
  await awards.getByText(/Claim by/).waitFor();
  assert.equal(p.claims.length,0);
  await claim.click();
  await awards.getByText('Check again').waitFor();
  await claim.click();
  await awards.locator('.awardGot').waitFor();
  assert.match(await awards.innerText(),/2 pet XP.*2 epoch XP/i);
  assert.deepEqual(p.claims,[final.gameId,final.gameId]);
  assert.ok(await awards.evaluate(n=>n.scrollWidth<=n.clientWidth));
  await capture(p,seat?'mobile-rewards':'rewards');
  await awards.locator('[data-claim=close]').click();
 }
 await duel(host,'rematch').click();
 await waitForState(friend,s=>s?.phase==='result'&&s.players[0].vote);
 await duel(friend,'rematch').click();
 await together('question');
 for(const p of both){
  const state=p.state();
  assert.notEqual(state.gameId,first);
  assert.equal(state.index,0);
  assert.equal(state.players.every(player=>!player.locked&&player.score===0),true);
 }
 await duel(host,'leave').click();
 await duel(host,'stay').click();
 await panel(host,'question').waitFor();
 await duel(host,'leave').click();
 await duel(host,'confirm').click();
 await host.page.locator('#rushChain').waitFor();
 await panel(friend,'invite').waitFor();
 await friend.page.goto(home+'/pet/#log');
 await friend.page.goto(invite);
 await friend.page.reload();
 await duel(friend,'join').click();
 await friend.page.locator('#duelMsg').filter({hasText:/expired/i}).waitFor();
 await friend.page.locator('.consoleBar .idTag').click();
 await friend.page.locator('[data-connect=logout]').click();
 await friend.page.locator('[data-connect=wallet]').waitFor();
 assert.equal((await (await friend.page.context().request.get(home+'/api/pet/state')).json()).owner,null);
 const stored=JSON.parse(await fs.readFile(file,'utf8'));
 assert.equal(stored.players[host.owner].playXP,8);
 assert.equal(stored.players[friend.owner].playXP,2);
 assert.deepEqual(errors,[]);
 console.log('Scout Rush Chrome passed • signed private invite, same-chain pool snapshots, locked answer privacy, reconnect, three reveals, persisted play XP, rematch and phone layout.');
}finally{
 await browser?.close();stop();server.close();
 await fs.rm(dir,{recursive:true,force:true});
}
