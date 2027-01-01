// Real Raid Room shell and dynamic modules. No production service calls.
import {chromium} from 'playwright';
import {publicOrigin} from './axo-request-origin.mjs';
import {communityAsset} from './axo-community-store.mjs';
import {createProjectActivities} from './axo-raid-services.mjs';
import {fail} from './axo-community-store.mjs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
const owner='0x'+'1'.repeat(40);
const data={enabled:true,linked:true,chains:['base'],signed:true,lock:{enabled:true,amount:'5000000',chainId:4663,days:30,contract:'0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682',token:'0x219b75d4068253cee3e83b8ad97ac8393d76fb1d'},owner,projects:[
 {id:'garden',name:'Apeforge Garden',owner,admin:4,managed:true,chain:'base',symbol:'GARDEN',threshold:'2000',lock:{unlockAt:Date.now()+86400000}},
 {id:'wave',name:'Wave Club',owner,admin:4,managed:true,chain:'base',symbol:'WAVE',threshold:'10',lock:{unlockAt:Date.now()+86400000}}]};
const probe=()=>({checkedAt:Date.now()});
const activities=createProjectActivities({db:{read:()=>data,update:fn=>fn(data)},enabled:true,limit(){},control:probe,
 qualified:()=>({holder:{eligible:true},proof:probe()}),now:Date.now});
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost'),p=u.pathname;
  if(await communityAsset(process.cwd(),req,res,u))return;
  if(p==='/os-fixture'){
   res.setHeader('content-type','text/html');
   return res.end('<!doctype html><script defer data-axo-os src="/axo-products.js"></script><div data-os-top><button data-motion>Motion</button></div><button id="wallet">Wallet</button>');
  }
  if(p==='/api/auth/status'){
   res.setHeader('content-type','application/json');
   return res.end(JSON.stringify({wallet:owner,authenticated:true,expiresAt:Date.now()+60000}));
  }
  if(p.startsWith('/api/raids/projects/community/')){
   req.headers.origin=publicOrigin();
   return await activities(req,res,p.slice('/api/raids/projects/community'.length),{s:{owner},m:{uid:4},live(){}});
  }
  let json;
  if(p==='/api/raids/projects')json=data;
  else if(p==='/api/raids/pilot')json={enabled:true,paused:false,ready:true,checkedAt:Date.now(),telegram:'verified',token:'verified',blockAt:Date.now(),liveRaids:0,liveHunts:0};
  else if(p==='/api/raids/projects/check-token')json={chain:'base',token:owner,symbol:'WAVE',decimals:18};
  else if(p==='/api/raids/projects/x')json={enabled:false,signed:true,owner,apps:[],accounts:[],projects:[]};
  else if(p==='/api/raids/projects/packt')json={enabled:false,accounts:[],groups:[],tier:{host:'5000000',member:'1000000'}};
  else if(p==='/api/raids/state')json={enabled:false};
  else{res.writeHead(404);res.end();return;}
  res.setHeader('content-type','application/json');res.end(JSON.stringify(json));
 }catch(e){fail(res,e);}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const home='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1120,height:940}});
 page.setDefaultTimeout(7500);
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith(home)?route.continue():route.abort());
 const room=page.locator('axo-raid-room');
 const art=async scene=>{
  const image=room.locator('axo-raid-ghost[scene="'+scene+'"] img').first();
  await image.waitFor({state:'attached'});
  await room.locator('axo-raid-ghost[scene="'+scene+'"]').first().waitFor();
  assert.equal(await image.evaluate(async img=>{await img.decode();return img.naturalWidth}),1536);
 };
 const tab=async k=>{
  if(['hunt','polls','events','end','packt'].includes(k))await room.locator('.more').click();
  await room.locator('[data-a=tab][data-id='+k+']').click();
 };
 const click=k=>room.locator('[data-do='+k+']').first().click();
 const fill=(n,v)=>room.locator('[name='+n+']').fill(v);
 const shows=s=>room.getByText(s,{exact:false}).first().waitFor();
 const motion=page.locator('#motion'),replay=room.locator('.osAgent [data-replay]');
 const flux=page.locator('canvas#flux'),appearance=page.locator('#appearance');
 const guide=page.locator('#raidGuide'),demo=room.locator('dialog#walkthrough');
 const writes=[],record=req=>{if(req.method()==='POST')writes.push(req.url());};
 const canvas=room.locator('axo-raid-ghost canvas'),panels=room.locator('.osResolve');
 async function replayOnce(){
  await replay.click();
  await panels.first().waitFor({state:'attached'});
  await canvas.waitFor();
  assert.equal(await canvas.count(),1);
  assert(await room.locator('axo-raid-ghost[projected] img').isHidden());
 }
 async function checkStopped(){
  await page.locator('#motion[aria-pressed=false]').waitFor();
  await flux.waitFor({state:'hidden'});
  await canvas.waitFor({state:'detached'});
  assert.equal(await room.locator('[data-source]:visible').count(),0);
  assert.equal(await panels.count(),0);
  assert.equal(await room.locator('axo-raid-ghost[projected]').count(),0);
  await room.locator('axo-raid-ghost img').waitFor();
 }
 async function fit(width,name){
  await page.setViewportSize({width,height:width>600?940:844});
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
  const clipped=await room.evaluate(el=>[document.documentElement,el,...el.shadowRoot.querySelectorAll('.shell,#tabs,#walkthrough[open],.ars,.arsItems,.arsHome,.arsGuide,.arsSetup,.arsJoin,article,.arsChoose,.arsForm,.osSide,.osConsole,.arf,.arfPanel,.prWizard,.prStage,.prHeader')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName));
  assert.deepEqual(clipped,[],width+'px '+clipped);
  if(name&&process.env.AXO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'raids-'+name+'.png'),fullPage:true});
 }
 // OS is separately hosted. Its opt-in script mounts alongside motion,
 // keeps the wallet intact and uses the public Streams origin.
 await page.goto(home+'/os-fixture');
 const switcher=page.locator('axo-products');
 await page.locator('[data-motion]+axo-products[active=os]').waitFor();
 assert(await page.locator('#wallet').isVisible());
 const icons=switcher.locator('nav a');
 assert.deepEqual(await icons.evaluateAll(list=>list.map(a=>a.href)),[
  'https://www.axo.vision/','https://streams.axo.vision/?view=compact-intel',
  'https://streams.axo.vision/arena/','https://streams.axo.vision/hatchery/','https://streams.axo.vision/raids/'
 ]);
 await page.evaluate(()=>sessionStorage.setItem('axo-raids-return','/?view=compact-intel&stream=base&invite=private'));
 await page.goto(home+'/raids');await shows('Manage your raids');await shows('Project setup');
 assert.equal(page.url(),home+'/raids/');
 await page.locator('#raidWallet:has-text("Disconnect")').waitFor();
 assert.equal(await page.locator('.app, .axo-trading-desk, iframe').count(),0);
 await art('dispatch');
 await flux.waitFor();
 assert.equal(await switcher.locator('nav [aria-current=page]').getAttribute('data-app'),'raids');
 assert.equal(await switcher.locator('nav #backStreams').getAttribute('href'),'/?view=compact-intel&stream=base');
 assert.equal(await switcher.locator('nav #axoPlay').getAttribute('href'),'/arena/');
 const code=room.locator('.osAgent [data-source]');
 await code.click();
 assert.equal(await code.getAttribute('aria-pressed'),'true');
 await replayOnce();
 assert.equal(await code.getAttribute('aria-pressed'),'false');
 for(const width of [320,375,390,590,591,681,768,900,1024,1440]){
  await page.setViewportSize({width,height:844});
  assert(await page.evaluate(()=> {
   const rects=[...document.querySelector('.top').children].map(el=>el.getBoundingClientRect()).filter(r=>r.width);
   return rects.every((r,i)=>r.left>=0&&r.right<=innerWidth+1&&(!i||r.left>=rects[i-1].right-1));
  }),'Raids header at '+width);
  if(width===320){
   await switcher.getByRole('button',{name:'Switch AXO product'}).click();
   await switcher.locator('#picker:popover-open').waitFor();
   assert.equal(await switcher.locator('#picker a:visible').count(),5);
   await page.setViewportSize({width:1280,height:800});
   await switcher.locator('#picker').waitFor({state:'hidden'});
  }
 }
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'night');
 await appearance.click();await page.locator('html[data-theme=day]').waitFor();
 await fit(1120,'day');
 await appearance.click();await page.locator('html[data-theme=night]').waitFor();
 await room.locator('.osModes [data-trace="1"]').click();
 await shows('One lock per project');
 assert.equal(await motion.getAttribute('aria-pressed'),'true');
 await panels.first().waitFor({state:'detached'});
 await replayOnce();
 const firstCanvas=await canvas.elementHandle();
 await replayOnce();
 assert.equal(await firstCanvas.evaluate(node=>node.isConnected),false);
 await shows('One lock per project');
 await motion.click();await checkStopped();
 await motion.click();await page.locator('#motion[aria-pressed=true]').waitFor();
 await flux.waitFor();

 // Replay must leave the live form and the signed-in identity intact.
 await room.locator('[data-go=new]').click();
 await fit(320,'wizard-token-small');await fit(1280,'wizard-token');
 await room.locator('input[name=name]').fill('Wave Club');
 await room.locator('select[name=chain]').selectOption('base');
 await room.locator('input[name=token]').fill(owner);
 await room.locator('[data-project-form="check-token"] button[type=submit]').click();
 const chat=room.locator('[name=chatId]');
 await chat.fill('@wave_club');
 await fit(390,'wizard-chat');await fit(1120);
 const beforeReplay=page.url();
 await panels.first().waitFor({state:'detached'});
 await replayOnce();
 await panels.first().waitFor({state:'detached'});
 assert.equal(page.url(),beforeReplay);
 assert.equal(await chat.inputValue(),'@wave_club');
 assert(await page.evaluate(()=>window.axoHolderMatches()));

 // The walkthrough is a local demo, including when a real setup is in progress.
 page.on('request',record);
 await guide.click();await demo.waitFor();
 assert(await demo.evaluate(el=>el.matches(':modal')));
 const next=demo.locator('[data-demo-next]');
 for(let i=0;i<2;i++){
  const previous=await demo.innerText();
  await next.click();
  assert.notEqual(await demo.innerText(),previous);
 }
 await demo.locator('[data-destination=projects]').waitFor();
 await demo.locator('[data-destination=new]').waitFor();
 await fit(320,'guide');
 await page.keyboard.press('Escape');
 await demo.waitFor({state:'hidden'});
 assert.equal(page.url(),beforeReplay);
 assert.equal(await chat.inputValue(),'@wave_club');
 assert(await page.evaluate(()=>window.axoHolderMatches()));
 page.off('request',record);
 assert.deepEqual(writes,[]);
 await fit(1120);
 await page.goBack();await shows('Manage your raids');
 const hatcheryQuest=room.getByRole('link',{name:'Hatchery quests',exact:true});
 assert.equal(await hatcheryQuest.count(),0);
 await tab('raid');await shows('AXO room is offline');
 assert.equal(await hatcheryQuest.getAttribute('href'),'/hatchery/#quests');
 await hatcheryQuest.click({trial:true});
 await art('rally');
 await canvas.waitFor();
 await page.emulateMedia({reducedMotion:'reduce'});
 await checkStopped();
 await page.goBack();await shows('Manage your raids');
 await page.goForward();await shows('AXO room is offline');
 // AXO pilot downtime must leave both independent project paths accessible.
 await room.locator('[data-path=projects]').click();await shows('Community directory');
 await room.locator('[data-room-search]').fill('wave');
 assert.equal(await room.locator('[data-room]:visible').count(),1);
 await room.locator('[data-room=wave]').click();await shows('Manage project');
 assert.equal(await hatcheryQuest.count(),0);
 await page.goBack();await shows('AXO room is offline');
 await room.locator('[data-path=new]').click();await room.locator('.prWizard').waitFor();
 assert.equal(new URL(page.url()).searchParams.get('projectRaid'),'new');
 await page.goBack();await shows('AXO room is offline');
 await page.goBack();await shows('Project setup');
 // Trigger even if the replay control is visually hidden in reduced motion.
 await replay.evaluate(button=>button.click());await checkStopped();
 await fit(1120,'services');await fit(810);await fit(390,'mobile');await fit(320);
 // Search is local. Enter opens the selected project, never a creation request.
 const finder=room.locator('.arf input[role=combobox]'),wave=room.getByRole('option',{name:/Wave Club/});
 async function selectedWave(){
  await shows('Manage project');
  assert.equal(page.url(),home+'/raids/?raidTab=projects&projectRaid=wave');
  assert.equal(await room.locator('[name=community]').inputValue(),'wave');
  await page.goBack();await shows('Manage your raids');
 }
 page.on('request',record);
 await finder.fill('wAvE cLuB');
 await wave.waitFor();await fit(320);
 assert.equal(await finder.getAttribute('aria-expanded'),'true');
 await finder.press('Escape');
 assert.equal(await finder.getAttribute('aria-expanded'),'false');
 assert.equal(await finder.inputValue(),'wAvE cLuB');
 await finder.click();await wave.click();await selectedWave();
 await finder.fill('$wAVE');
 await finder.press('ArrowDown');
 assert.equal(await wave.getAttribute('aria-selected'),'true');
 assert.equal(await finder.getAttribute('aria-activedescendant'),await wave.getAttribute('id'));
 assert(await finder.evaluate(el=>el.getRootNode().activeElement===el));
 await finder.press('Enter');await selectedWave();
 page.off('request',record);
 assert.deepEqual(writes,[]);
 await room.locator('[data-go=projects]').first().click();await shows('Community directory');
 await room.locator('[data-room=garden]').click();await shows('Manage project');
 await room.locator('[data-project-action=studio]').click();await room.locator('.xsBody').waitFor();
 assert.equal(new URL(page.url()).searchParams.get('communityId'),'garden');
 await tab('projects');await shows('Manage project');
 await room.locator('[name=community]').selectOption('wave');
 await page.waitForURL(/projectRaid=wave/);
 await tab('studio');await room.locator('.xsBody').waitFor();
 assert.equal(new URL(page.url()).searchParams.get('communityId'),'wave');
 await tab('projects');await shows('Manage project');
 assert.equal(await room.locator('[name=community]').inputValue(),'wave');
 await tab('services');await shows('Project setup');
 await tab('events');
 await shows('No upcoming events');await click('create');
 await fill('title','Meet the artists');await fill('details','Bring your pet design to the project’s Telegram group.');
 await fit(320);await room.locator('.arsForm button[type=submit]').click();
 await shows('Meet the artists');await click('join');await shows('1 attending');
 await fit(390,'event');await click('leave');await shows('0 attending');
 await tab('polls');await click('create');await fill('title','Which game should we host next?');
 const choices=room.locator('[name=option]');
 await choices.nth(0).fill('Scout Rush');await choices.nth(1).fill('Fox Hunt');await choices.nth(2).fill('Whale Hunt');
 await room.locator('.arsForm button[type=submit]').click();
 await shows('Which game should we host next?');
 await click('vote');await shows('100% · 1');await fit(1120,'polls');await fit(320);
 await click('close');await click('confirm');await shows('Final results');
 await room.locator('select').selectOption('wave');await shows('No polls yet');
 await tab('services');await shows('Project setup');
 await tab('studio');await room.locator('.xsBody').waitFor();
 await tab('packt');await page.waitForTimeout(250);assert.equal(await room.getByText('Couldn’t load this service.').count(),0);
 await tab('hunt');await shows('Find real questions');
 await hatcheryQuest.click({trial:true});
 await tab('services');await shows('Project setup');
 // On a direct link the directory can return the signed cookie's account
 // before the wallet has been restored in the browser. Force this ordering.
 const restored=Promise.withResolvers(),listed=[];
 await page.route('**/api/auth/status',async route=>{
  await restored.promise;
  await route.continue();
 },{times:1});
 const track=req=>{if(req.url()===home+'/api/raids/projects/community/list')listed.push(req.postDataJSON().id);};
 page.on('request',track);
 await page.goto(home+'/?view=compact-intel&stream=home&room=raid&raidTab=polls&communityId=wave&unexpected=drop',{waitUntil:'domcontentloaded'});
 assert.equal(page.url(),home+'/raids/?raidTab=polls&communityId=wave');
 try{await shows('Verify your wallet');}finally{restored.resolve();}
 await shows('No polls yet');
 assert.equal(await room.locator('.arsChoose select').inputValue(),'wave');
 await page.goto(home+'/raids/?raidTab=events&communityId=expired');
 await shows('Project unavailable');
 // A missing invitation must never switch to the first managed project.
 assert.deepEqual(listed,['wave']);
 page.off('request',track);
 await page.goto(home+'/raid-room/?quest=hunt');await shows('Find real questions');

 // The dedicated page must work without the Streams document. Use a
 // test provider and in-memory challenge to exercise signing and logout.
 const actions=[];
 await page.route('**/api/auth/**',route=>{
  const key=new URL(route.request().url()).pathname.split('/').pop();
  actions.push(key);
  const json=key==='challenge'?{message:'Test session'}:
   key==='verify'?{wallet:owner,authenticated:true,expiresAt:Date.now()+60000}:{authenticated:false};
  return route.fulfill({json});
 });
 await page.addInitScript(address=>{
  const listeners={};
  window.ethereum={on:(name,fn)=>{listeners[name]=fn;},request:async({method,params})=>{
   if(method==='eth_accounts'||method==='eth_requestAccounts')return [address];
   if(method==='eth_chainId')return '0x1';
   if(method==='personal_sign'&&params[1]===address&&params[0]==='0x546573742073657373696f6e')return 'fixture';
   throw Error('Unexpected wallet request');
  }};
  window.switchAccount=()=>listeners.accountsChanged(['0x'+'2'.repeat(40)]);
 },owner);
 await page.goto(home+'/raids/');await shows('Set up my project');
 await art('dispatch');
 assert.equal(await room.locator('axo-raid-ghost canvas').count(),0);
 await fit(1440,'start');await fit(390,'launch');await fit(320);
 await room.locator('[data-go=new]').click();await shows('Verify your wallet');
 await page.goBack();await shows('Set up my project');
 const sign=page.locator('#raidWallet');
 await sign.click();
 await page.locator('#raidWallet:has-text("Disconnect")').waitFor();
 assert(await page.evaluate(()=>window.axoHolderMatches()));
 await shows('Manage your raids');
 await page.evaluate(()=>window.switchAccount());
 await page.waitForFunction(()=>!window.axoHolderMatches()&&document.querySelector('#raidStatus').textContent.includes('Wallet changed'));
 await shows('Set up my project');
 assert.deepEqual(actions,['status','challenge','verify','logout']);
 assert.deepEqual(errors,[]);
 console.log('AXO Raids Chrome passed • product navigation, OS fixture, code portrait, guide, themes, project finder, replay, reduced motion, wizard state, offline room paths, service hub, holder mode, Events, RSVP, private polls, community switch, Studio, PACKT, Fox Hunt and 320–1440 px.');
}finally{await browser.close();server.close();}
