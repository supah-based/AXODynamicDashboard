import {hatchRoll} from './axo-pet-genetics.mjs';
// Browser + signed client + Streams bridge. No external traffic or real accounts.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {getBytes} from 'ethers';
import {chromium} from 'playwright';
import {communityAsset} from './axo-community-store.mjs';
import {enrollment,fetchImpl,wallet,owner,board,writes,token,postUrl,epoch} from './test-hatchery-fixture.mjs';


const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(await communityAsset(process.cwd(),req,res,url))return;
 if(url.pathname==='/hatchery-networks.js'){
  res.setHeader('content-type','text/javascript');
  res.end(await readFile(new URL('./axo-hatchery-networks.cjs',import.meta.url)));return;
 }
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const home='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[];
const loc=q=>page.locator(q);
const click=q=>loc(q).first().click();
const has=text=>page.getByText(text,{exact:false}).first().waitFor();
const simple=async()=>{await click('#hatch-play [data-hp-simple]');await click('#hatch-play [data-hp-done]');};
const snap=async key=>{
 if(process.env.AXO_HATCHERY_QA)await page.screenshot({path:process.env.AXO_HATCHERY_QA+'/'+key+'.png'});
};
const tab=async id=>{await click('#dock a[href="#'+id+'"]');await loc('body[data-page="'+id+'"]').waitFor();};
let signed=false;
page.setDefaultTimeout(5000);
page.on('pageerror',err=>errors.push(err.message));
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,160));});
try{
 await page.addInitScript(address=>{
  const events={};
  window.ethereum={request:({method,params})=>method==='eth_accounts'?[address]:window.fakeSign(params),on:(k,f)=>events[k]=f};
  window.changeAccount=()=>events.accountsChanged([]);
 },owner);
 await page.exposeFunction('fakeSign',params=>wallet.signMessage(getBytes(params[0])));
 await page.route('**/*',async r=>{
  const req=r.request(),{pathname,origin,search}=new URL(req.url());
  if(origin!==home){errors.push('Unexpected request '+origin);return r.abort();}
  if(!pathname.startsWith('/api/'))return r.continue();
  if(pathname==='/api/auth/status')return r.fulfill({json:signed?{authenticated:true,wallet:owner,expiresAt:Date.now()+100000}:{authenticated:false}});
  if(pathname==='/api/auth/logout')return r.fulfill({json:{ok:true}});
  if(pathname==='/api/axo-ecosystem')return r.fulfill({json:{asOf:Date.now(),currentEpoch:{id:epoch,participants:77,xp:201}}});
  if(pathname==='/api/project'){
   const address=new URL(req.url()).searchParams.get('address'),chain='robinhood',pool='0x'+'f'.repeat(64);
   const p={chain,address:token,pair:pool,seenAt:Date.now(),volume24:10000,liquidity:120};
   return r.fulfill({json:{project:{chain,address,pool},market:{primary:p}}});
  }
  if(pathname==='/api/pet/state')return r.fulfill({json:{owner,pet:{feeds:0}}});
  if(pathname.startsWith('/api/hatchery-heat')){
   const resp=await fetchImpl(pathname+search,{credentials:'same-origin',redirect:'error',headers:{...req.headers(),origin:"http://127.0.0.1:43187",host:"127.0.0.1:43187"},method:req.method(),body:req.postData()});
   return r.fulfill({status:resp.status,contentType:'application/json',body:await resp.text()});
  }
  errors.push('Unknown API '+pathname);return r.abort();
 });
 await page.goto(home+'/hatchery?chain=base&address='+token);
 assert.equal(new URL(page.url()).pathname,'/hatchery/');
 await has('Your first hatch');await page.waitForTimeout(600);await snap('newGuest');
 assert.equal(await loc('[data-do=train]').count(),0);
 await click('[data-do=preview]');await loc('#axo-reveal[data-preview=true]').waitFor();await click('[data-reveal=skip]');await click('[data-reveal=done]');assert.equal(writes.length,0);
 await loc('axo-products nav [data-app=hatchery][aria-current=page]').waitFor();
 await click('[data-do=right]');await click('[data-rank="7"]');
 await loc('[data-pet-age="2"][data-pet-form="1"]').waitFor();
 await click('[data-do=pause]');assert(await loc('body.still').count());
 await tab('review');assert.equal(await loc('[data-index]').count(),0);
 await tab('feed');assert.equal(await loc('[name=reference]').inputValue(),token);assert.equal(writes.length,0);
 signed=true;await page.reload();await tab('passport');
 enrollment.telegram=false;
 await click('[data-do=connect]');await has('One passport · One pet');
 assert.equal(await loc('[name=name]').count(),0);
 enrollment.telegram=true;await click('.detail [data-do=sync]');await loc('[name=name]').fill('Moon');await click('#hatch button');
 await loc('#axo-reveal[data-kind=hatch][data-preview=false]').waitFor();
 await click('[data-reveal=skip]');assert.equal(await loc('#axo-reveal [data-tier]').count(),3);await click('[data-reveal=done]');
 await has('Wallet bound');await click('[data-do=membership]');await has('Make your first AXO call');
 assert.equal(await loc('[href="https://axo.pet/nft"]').count(),1);
 assert(await loc('summary').first().evaluate(s=>s.firstChild.textContent.trim().length>0));
 await page.waitForTimeout(380);await snap('passport');
 await tab('nest');await has('Moon');await click('[data-do=rest]');await click('#hatch-play [data-hp-close]');
 assert(!writes.includes('/api/hatchery/care'));
 await click('[data-do=rest]');await simple();await has('rest saved');
 await page.mouse.move(0,0);await page.waitForTimeout(500);await snap('care');
 await tab('review');
 for(const score of [5,0]){
  await loc('.queue button:enabled').filter({hasText:score?'AXO':'MOON'}).first().click();
  assert.equal(await loc('[name=score]:checked').count(),0);
  await click('[name=score][value="'+score+'"]');
  await click('[data-do=market]');
  if(!score){
   await has('Inspect pool');
   const url=new URL(await loc('.lookup a').getAttribute('href'),home);
   assert.equal(url.searchParams.get('address'),token);
   assert.equal(url.searchParams.get('pool'),'0x'+'f'.repeat(64));
   await snap('rating');
  }else await has('No matched pool');
  await click('#vote button');await has(score+'/10 recorded');
 }
 await tab('feed');await click('#lookup button');await has('Check the match');
 assert(!await loc('[name=share]').isChecked());assert(await loc('[name=radar]').isDisabled());
 await click('#submitFeed .primary');await click('#hatch-play [data-hp-close]');
 assert.equal(await loc('#submitFeed').count(),1);
 await click('#submitFeed .primary');await simple();await has('4 Pet XP · 0 Epoch XP');
 await tab('quests');await page.waitForTimeout(450);await snap('dailyLog');
 await click('[data-social=friends]');await has('Bring a friend');await loc('.inviteURL input').waitFor();
 await click('[data-social=telegram]');assert.equal(await loc('#proof').count(),0);
 await click('[data-social=x]');await loc('#proof input[type=url]').fill(postUrl);await click('[name=attest]');
 await click('#proof button');await has('5 Pet XP · 5 Epoch XP');assert.equal(await loc('#proof').count(),0);
 await tab('nest');await loc('body.empowered').waitFor();
 await page.waitForTimeout(600);await snap('dailyEarned');
 await tab('quests');assert.equal(await loc('.missionRow[data-state=done]').count(),4);
 await tab('rewards');await click('[data-do=claim]');await has('7 Pet XP · 7 Epoch XP');
 assert.equal(await loc('[data-do=claim]').count(),0);
 await click('[data-do=epoch]');await has('Crew XP');assert.equal(await loc('.lookup b').first().textContent(),'77');
 assert.equal(writes.filter(p=>p.endsWith('/claim')).length,1);
 const genesisId=board.pet.genesisId;
 board.pet.arena={...hatchRoll(genesisId),genesisId,selection:'legacy',canChoose:true,locked:false,identityVerified:true};
 await click('[data-do=sync]');await tab('passport');
 await click('[href="#passport/character"]');await has('Pick your fighter');
 assert.equal(await loc('.fighterOption').count(),10);
 await click('[data-form="9"]');await page.waitForTimeout(380);await snap('picker');
 await page.setViewportSize({width:320,height:745});
 await loc('.smallPreview [data-pet-form="9"]').waitFor();await snap('picker320');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.detail').scrollWidth<=document.querySelector('.detail').clientWidth+1));
 await click('#choosePet .primary');assert.equal(writes.filter(p=>p.endsWith('/form')).length,0);
 await click('[name=confirm]');await click('#choosePet .primary');
 await loc('#axo-reveal[data-kind=choice] .rv-hero [data-pet-form="9"]').waitFor();await click('[data-reveal=skip]');await click('[data-reveal=done]');await has('Ape · Permanent');
 assert.equal(writes.filter(p=>p.endsWith('/form')).length,1);
 await page.setViewportSize({width:1440,height:900});await tab('nest');await loc('#companion [data-pet-form="9"]').waitFor();
 board.pet.xp=180;board.pet.level=4;await click('[data-do=sync]');
 await loc('#axo-reveal[data-kind=evolution]').waitFor();await click('[data-reveal=skip]');
 await loc('#axo-reveal .rv-hero [data-pet-age="1"][data-pet-form="9"]').waitFor();
 const beforeReplay=writes.length;
 await click('[data-reveal=again]');await click('[data-reveal=skip]');await click('[data-reveal=done]');
 assert.equal(writes.length,beforeReplay);
 board.dailyPromotionQuest.prerequisites.xConnected=false;
 await click('[data-do=sync]');await has('Verify your passport');
 assert.equal(await loc('[data-do=train]').count(),0);
 assert.equal(await loc('#axo-reveal').count(),0);
 board.dailyPromotionQuest.prerequisites.xConnected=true;
 board.pet.name='Moon <img src=bad>';await click('[data-do=sync]');await has('Moon <img');
 assert.equal(await loc('h1 img').count(),0);
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const width of [1440,1024,901,820,650,591,393,320]){
  await page.setViewportSize({width,height:width>900?760:800});
  for(const id of ['nest','passport','review','quests','rewards','feed']){
   await tab(id);
   const fit=await page.evaluate(()=>{
    const header=document.querySelector('header'),dock=document.querySelector('#dock');
    return document.documentElement.scrollWidth<=innerWidth+1&&header.scrollWidth<=innerWidth+1&&
     Array.from(dock.children).every(el=>el.getBoundingClientRect().right<=innerWidth+1)&&
     Array.from(document.querySelectorAll('.panel')).every(el=>el.scrollWidth<=el.clientWidth+1);
   });
   assert(fit,'Layout '+id+' at '+width);
   if(width===393&&['passport','nest','quests','rewards'].includes(id))await snap(id+'393');
  }
 }
 await page.evaluate(()=>window.changeAccount());await tab('nest');await has('Your first hatch');
 assert.equal(await page.getByText('Moon <img').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Hatchery Chrome passed · guest, social enrollment, signed hatch, passport, one-time fighter choice, evolution, replay, revoked X, care, onboarding and weekly votes, native scout, social proof, claim, switch, layouts 320–1440.');
} catch(err){
 console.error(errors,await loc('#feedback').textContent());throw err;
}finally{await browser.close();server.close();}
