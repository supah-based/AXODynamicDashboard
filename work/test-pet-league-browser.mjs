// Real League service and static client, disposable session and example markets.
// No network provider, active wallet or live XP writer is used.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {communityAsset} from './axo-community-store.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {publicOrigin} from './axo-request-origin.mjs';
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'league-browser-'));
const addr=n=>'0x'+String(n).padStart(40,'0');
const owner=addr(21),hour=3600000;
let at=Date.UTC(2026,11,30,11),active=false;
const start=at;
const snapshot=()=>({rows:['TIDE','PEARL','REEF'].map((symbol,i)=>({
 project:{symbol,address:addr(i+1),pair:addr(11+i),chain:'base',provider:'Example feed',observationStatus:'available',seenAt:at,
 liquidity:[32000,90000,60000][i],price:[.024,1.8,.34][i],volume1:[24000,38000,12000][i]*(at>start?1.32:1),transactions:{h1:{buys:32,sells:18}}},
 risk:{status:'screened',fresh:true,observedAt:at}}))});
const auth={verifiedSession(){if(!active)throw Object.assign(Error(),{status:401});return {address:owner};}};
const service=createPetService({auth,file:path.join(tmp,'pet.json'),now:()=>at,snapshot});
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname.startsWith('/type/')){
  res.writeHead(200,{'content-type':'font/woff2'});res.end(await fs.readFile(path.join('outputs','assets',path.basename(u.pathname))));return;
 }
 if(u.pathname==='/api/raids/state'||u.pathname==='/api/hatchery-heat'){
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({enabled:false,connected:false,wallet:owner}));return;
 }
 if(req.method==='POST')req.headers.origin=publicOrigin();
 if(await communityAsset(process.cwd(),req,res,u)||await service.handle(req,res,u))return;
 res.writeHead(404);res.end();
});
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const site='http://127.0.0.1:'+server.address().port+'/pet/#league';
 browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(7500);
 const capture=async name=>{if(process.env.AXO_CAPTURE_DIR)await p.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'league-'+name+'.png'),fullPage:true});};
 await p.goto(site);
 await p.locator('#foxGame [data-fox="start"]').filter({hasText:'Sign in'}).waitFor();
 assert.equal(await p.locator('.leagueRank').count(),0);
 assert.match(await p.locator('.scoutRep').innerText(),/Sign in/i);
 assert.deepEqual(await p.locator('.scoutRoutes a').evaluateAll(links=>links.map(a=>new URL(a.href).searchParams.get('room'))),['today','scout','alpha']);
 assert.equal(await p.locator('[data-research-slot] a').count(),0);
 active=true;
 for(let i=1;i<=3;i++){
  const wallet=addr(i+20),offer=await service.scouts.prepare(wallet,{chain:'base',reference:addr(i),pool:addr(i+10)});
  await service.scouts.reserve(wallet,offer,true,true);
  await service.scouts.complete(wallet,offer,{petXP:9,epochXP:3,epoch:'AXO-2026-W53',firstScout:true});
 }
 at+=hour;
 await service.review();await p.reload();
 await p.locator('.leagueRank.mine').waitFor();
 await p.locator('.scoutRep b').waitFor();
 assert.match(await p.locator('.scoutRep').innerText(),/5 reputation.*Gem Hunter/i);
 const compose=new URL(await p.locator('.leagueFind .scoutResearch a').getAttribute('href'),site);
 assert.deepEqual(Object.fromEntries(compose.searchParams),{
  view:'compact-intel',stream:'home',room:'alpha',compose:'1',chain:'base',address:addr(1)
 });
 active=false;
 await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await p.locator('.scoutRep').filter({hasText:'Record unavailable'}).waitFor();
 assert.equal(await p.locator('[data-research-slot] a').count(),0);
 active=true;
 await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await p.locator('.leagueFind .scoutResearch a').waitFor();
 await p.locator('axo-alpha-radar .status.up').first().waitFor();
 assert.match(await p.locator('.leagueFind').innerText(),/9 PET XP.*3 EPOCH XP/i);
 assert.match(await p.locator('axo-alpha-radar a.market').first().getAttribute('href'),/stream=project.*chain=base.*address=.*pool=/);
 await p.locator('axo-alpha-radar select').selectOption('solana');
 await p.locator('axo-alpha-radar .info').filter({hasText:'No qualifying'}).waitFor();
 await p.locator('axo-alpha-radar select').selectOption('all');
 await p.locator('#foxGame [data-fox="start"]').click();
 for(const [i,ticker] of ['TIDE','PEARL','TIDE'].entries()){
  await p.locator('.foxPicks').waitFor();
  if(i===0){
   const layouts=[];
   for(const width of [1366,1024,844,390,320]){
    await p.setViewportSize({width,height:width===844?390:890});
    await p.waitForTimeout(150);
    const bad=await p.evaluate(()=>[document.documentElement,document.querySelector('.leagueWrap'),document.querySelector('nav'),...document.querySelectorAll('.leagueBlock,.foxPicks,.scoutBridge,.scoutRoutes')].filter(n=>n.scrollWidth>n.clientWidth+3).map(n=>n.tagName+'.'+n.className+' '+n.scrollWidth+'/'+n.clientWidth));
    if(width===1366||width===390||bad.length)await capture('hunt-'+width);
    if(bad.length)layouts.push({width,bad});
   }
   assert.deepEqual(layouts,[]);
  }
  await p.locator('.foxPicks button').filter({hasText:ticker}).click();
  await p.locator('.foxTrail .hit').nth(i).waitFor();
 }
 await p.reload();await p.getByText('Fox caught!').waitFor();
 await p.locator('.scoutRep').filter({hasText:'Fox Tracker'}).waitFor();
 assert.equal(await p.locator('.scoutRep b').textContent(),'8');
 assert.match(await p.locator('.leagueRank.mine').innerText(),/8 pts/i);
 const scoutLink=await p.locator('axo-alpha-radar .scout').first().getAttribute('href');
 await p.locator('.leagueActions [data-action="pickScout"]').click();
 await p.locator('#feedSearch').waitFor();
 await p.locator('.denScroll [data-scout="connect"]').first().waitFor();
 await p.goto(new URL(scoutLink,site).href);
 await p.locator('#feedSearch').waitFor();
 const q=new URL(scoutLink,site).searchParams;
 assert.equal(await p.locator('#pool').inputValue(),[q.get('chain'),q.get('address'),q.get('pool')].join(':'));
 assert.deepEqual(errors,[]);
 console.log('Scout League browser passed • guest, signed Pet receipts, 5 layouts, radar filters and links, three Fox Hunt rounds, persistence and scout handoff.');
}finally{
 await browser?.close();server.close();await fs.rm(tmp,{recursive:true,force:true});
}
