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
const data={enabled:true,linked:true,signed:true,lock:{amount:'5000000'},owner,projects:[
 {id:'garden',name:'Apeforge Garden',owner,admin:4,managed:true,chain:'base',symbol:'GARDEN',threshold:'2000',lock:{unlockAt:Date.now()+86400000}},
 {id:'wave',name:'Wave Club',owner,admin:4,managed:true,chain:'base',symbol:'WAVE',threshold:'10',lock:{unlockAt:Date.now()+86400000}}]};
const probe=()=>({checkedAt:Date.now()});
const activities=createProjectActivities({db:{read:()=>data,update:fn=>fn(data)},enabled:true,limit(){},control:probe,
 qualified:()=>({holder:{eligible:true},proof:probe()}),now:Date.now});
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#050a0d;color:#eef;margin:0}axo-raid-room{max-width:1120px;margin:auto}</style><axo-raid-room></axo-raid-room><script>window.axoWallet={address:"'+owner+'"};function axoHolderMatches(){return !!axoWallet;}</script><script src="/raid-room.js"></script>';
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost'),p=u.pathname;
  if(await communityAsset(process.cwd(),req,res,u))return;
  if(p==='/'){res.setHeader('content-type','text/html');return res.end(html);}
  if(p.startsWith('/api/raids/projects/community/')){
   req.headers.origin=publicOrigin();
   return await activities(req,res,p.slice('/api/raids/projects/community'.length),{s:{owner},m:{uid:4},live(){}});
  }
  let json;
  if(p==='/api/raids/projects')json=data;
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
 const tab=k=>room.locator('[data-a=tab][data-id='+k+']').click();
 const click=k=>room.locator('[data-do='+k+']').first().click();
 const fill=(n,v)=>room.locator('[name='+n+']').fill(v);
 const shows=s=>room.getByText(s,{exact:false}).first().waitFor();
 async function fit(width,name){
  await page.setViewportSize({width,height:width>600?940:844});
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
  const clipped=await room.evaluate(el=>[document.documentElement,el,...el.shadowRoot.querySelectorAll('.shell,#tabs,.ars,.arsItems,.arsTile,.arsChecklist,article,.arsChoose,.arsForm')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName));
  assert.deepEqual(clipped,[],width+'px '+clipped);
  if(name&&process.env.AXO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'raids-'+name+'.png'),fullPage:true});
 }
 await page.goto(home+'/raids');await shows('Community services');await shows('Project setup');
 await fit(1120,'services');await fit(810);await fit(390,'mobile');await fit(320);
 await click('holder');await shows('Get involved');
 await room.locator('[data-go=events]').first().click();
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
 await room.locator('[data-go=studio]').first().click();await room.locator('.xsBody').waitFor();
 await tab('packt');await page.waitForTimeout(250);assert.equal(await room.getByText('Couldn’t load this service.').count(),0);
 await tab('hunt');await shows('Find real questions');
 await tab('services');await shows('Project setup');assert.deepEqual(errors,[]);
 console.log('AXO Raids Chrome passed • service hub, holder mode, Events, RSVP, private polls, community switch, Studio, PACKT, Fox Hunt and 320–1120 px.');
}finally{await browser.close();server.close();}
