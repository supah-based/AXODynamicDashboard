// Local synthetic AXO project. No Telegram, RPC, wallet or network provider.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import http from 'node:http';
import {communityAsset,send} from './axo-community-store.mjs';
import {updateBrand,brandView,sendArt} from './axo-raid-hub.mjs';

const now=Date.now(),owner='0x'+'b'.repeat(40),id='scouts123456789012345678';
 const lock={enabled:true,amount:'5000000',chainId:4663,token:owner,lockId:'0',unlockAt:now+5*86400000};
 const activity={posts:8,contributors:3,events:1,polls:1};
 const project={name:'AXO Scouts',id,token:owner,managed:true,owner,chain:'robinhood',symbol:'AXO',threshold:'250000',cooldownMinutes:60,activity,lock,
  chatTitle:'AXO fixture',chatId:'-100111111',posts:[{status:'posted',at:now,link:'https://x.com/axo/status/111'}],
  stats:{asOf:now,reviewed:19,eligible:12,uncertain:0,daily:[1,0,1,1,3,2,0],
   leaders:[{alias:'Scout 230CAB',count:5},{alias:'Scout 6DFC23',count:2},{alias:'Scout A991FE',count:1}],
   upcoming:[{id:'sample1',title:'Scout Rush meetup',when:now+3600000,kind:'event',count:7},{id:'sample2',title:'Choose a community game',when:now+8000000,kind:'poll',count:3}]}};
 const data={enabled:true,pilotEnabled:true,owner,signed:true,linked:true,chains:['robinhood'],lock,projects:[project],totals:{locked:'5000000',active:1,posts:8,contributors:3,asOf:now,oldestCheck:now}};
 const errors=[],calls=[];
 const server=http.createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost'),route=u.pathname;
   if(await communityAsset(process.cwd(),req,res,u))return;
   if(route==='/api/auth/status')return send(res,{wallet:owner,authenticated:true,expiresAt:now+3600000});
   if(route==='/api/raids/pilot')return send(res,{ready:true,enabled:true,checkedAt:now,token:'verified',telegram:'verified',liveRaids:2,liveHunts:1});
   if(route==='/api/raids/projects')return send(res,data);
   if(route.startsWith('/api/raids/projects/art/'+id+'/'))return sendArt(res,project,route.split('/').pop());
   if(req.method==='POST'){
    calls.push(route);
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(body.owner,owner);
    if(route==='/api/raids/projects/pilot-check'){
     assert.deepEqual(body,{threshold:'500',cooldownMinutes:'60',owner});
     return send(res,{test:true,checkedAt:now,token:owner,chatTitle:'AXO fixture',threshold:'500',cooldownMinutes:60,balance:'1200',eligible:true,lockAmount:'5000000'});
    }
    assert.equal(body.id,id);
    if(route==='/api/raids/projects/campaign'){
     assert.equal(body.pin,true);
     assert.equal(body.link,project.posts[0].link);
     project.stats.campaigns=[{link:body.link,until:now+86400000}];
     return send(res,{ok:true});
    }
    if(route==='/api/raids/projects/diagnostics')return send(res,{checkedAt:now,token:true,telegram:true,gem:true,unlockAt:lock.unlockAt+86400000});
    if(route==='/api/raids/projects/renew'){lock.unlockAt+=86400000;return send(res,{ok:true});}
    if(route==='/api/raids/projects/brand'){
     updateBrand(project,body,now);
     assert(project.brand.logo&&project.brand.banner);
     return send(res,{brand:brandView(project)});
    }
   }
   errors.push(route);res.writeHead(404);res.end();
  }catch(e){errors.push(e.message);res.writeHead(500);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const home='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1376,height:920},reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===home?r.continue():r.abort());
  const room=page.locator('axo-raid-room');
  const fit=async(width,name)=>{
   await page.setViewportSize({width,height:width>900?960:840});await page.waitForTimeout(140);
   assert.deepEqual(await room.evaluate(e=>[document.documentElement,...e.shadowRoot.querySelectorAll('.rhDirectory,.rhLead,.rhManage,.rhCards,.prGrid,.rhBoards,.rhBrand,.prBody,.prHeader,.box')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName)),[],width+'px');
   if(process.env.AXO_RAID_QA)await page.screenshot({path:process.env.AXO_RAID_QA+'/'+name+width+'.png',fullPage:true});
  };
  const button=key=>room.locator('[data-project-action='+key+']');
  await page.goto(home+'/raids/?projectRaid=pilot');
  const pilot=room.locator('form[data-project-form=pilot-check]');
  await pilot.locator('[name=threshold]').fill('500');
  await pilot.locator('button[type=submit]').click();
  await room.getByText('Above your example threshold',{exact:false}).waitFor();
  assert.equal(await room.locator('a[href*="gempad"],[data-project-form="register"]').count(),0);
  await fit(320,'pilot');
  await page.goto(home+'/raids/?raidTab=projects');
  await room.getByText('Checks passed',{exact:false}).first().waitFor();
  await room.locator('[data-room]').first().waitFor();
  await fit(1360,'network');await fit(320,'network');
  await room.locator('[data-room]').first().click();await room.locator('.rhManage').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('projectRaid'),id);
  await room.getByText('Renew soon',{exact:false}).waitFor();await button('diagnostics').click();
  await room.getByText('New unlock date',{exact:false}).waitFor();
  await button('renew').click();await room.getByText('GemPad lock checked',{exact:false}).waitFor();
  await room.locator('[data-feature][data-pin=true]').click();
  await room.getByText('Active campaigns').waitFor();
  await room.locator('.rhCustomize summary').click();
  const brand=room.locator('.rhBrand');
  await brand.locator('[name=tagline]').fill('Track the signals. Find your crew.');
  for(const key of ['logo','banner']){
   await brand.locator('[name='+key+']').setInputFiles('outputs/assets/raids-rally-v1.webp');
   await brand.locator('[data-look='+key+']').waitFor();
  }
  await fit(320,'brand');await brand.locator('[type=submit]').click();
  await room.getByText('Public room updated.',{exact:false}).waitFor().catch(async e=>{console.error(errors,calls,await room.locator('.prAlert').innerText());throw e;});
  for(const img of await room.locator('.rhBanner img').all())assert(await img.evaluate(async el=>{await el.decode();return el.naturalWidth>100;}));
  assert.equal(await room.locator('.rhRanks li').count(),3);
  assert.equal(await room.locator('.rhPlot i').count(),7);
  assert.match(await room.locator('.rhEvent').first().getAttribute('href'),/raidTab=events&communityId=scouts.+activity=sample1/);
  for(const width of [320,390,820,1360])await fit(width,'manager');
  await page.locator('#appearance').click();await fit(1360,'day');
  await button('browse').click();await room.locator('[data-room]').first().waitFor();
  assert.deepEqual(calls,['/api/raids/projects/pilot-check','/api/raids/projects/diagnostics','/api/raids/projects/renew','/api/raids/projects/campaign','/api/raids/projects/brand']);
  assert.deepEqual(errors,[]);
  console.log('Raids hub passed · local AXO pilot, directory, early renewal, diagnostics, private rankings, scoped event links, JPEG uploads, day/night and phone layouts.');
 }finally{await browser.close();server.close();}
