// Real Streams UI and scout logic, disposable wallets and in-memory discoveries.
// No real session, account edits, network publication, XP writes or transactions.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
import {communityAction,communityView,reviewCommunity} from './axo-scout-community.mjs';
import {bindHatch,createPet,lineageKeys} from './axo-pet-battle.mjs';
import {discovery} from './axo-pet-league.mjs';
import Stream from './axo-stream-schema.cjs';

const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const address=n=>'0x'+String(n).padStart(40,'0'),a=address(9921),b=address(9922);
const hour=3600000,start=Date.now()-hour*7,errors=[],actions=[];
let now=start;
const data={players:{[a]:createPet(),[b]:createPet()}},pools=new Map();
bindHatch(data.players[a],{genesisId:'AXO-0000000008',lineageId:lineageKeys[0],xp:0},start);
bindHatch(data.players[b],{genesisId:'AXO-0000000009',lineageId:lineageKeys[0],xp:0},start);
const seed=(n,symbol)=>{
 const p={chain:'base',address:address(n),pool:address(n+100),symbol,provider:'Local fixture',seenAt:start,price:.125,liquidity:91000,volume1:17000};
 pools.set(Stream.key(p),p);
 const r={...p,id:'fixture-receipt-'+n,source:'hatchery',at:start,status:'confirmed',firstScout:true,petXP:9,epochXP:3,share:true,radar:true};
 (data.players[a].scouts??=[]).push(r);
 discovery(data,a,r,pools,start);
};
seed(1,'REEF');seed(2,'TIDE');
const view=(owner,profile=null)=>communityView(data,owner,pools,now,{profile});
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 async function open(session,room){
  const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
  page.setDefaultNavigationTimeout(40000);
  page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  let wallet=null;
  const auth=()=>wallet?{authenticated:true,wallet,tier:{id:'holder',name:'Fixture'},features:{},checkedAt:now}:{authenticated:false};
  await page.route('**/api/**',async r=>{
   const request=r.request(),url=new URL(request.url());
   if(url.origin!==new URL(home).origin)return r.abort();
   if(url.pathname==='/api/auth/status')return r.fulfill({json:auth()});
   if(url.pathname==='/api/pet/community'){
    if(request.method()==='POST'){
     const d=request.postDataJSON();
     assert(wallet&&wallet===d.owner);
     assert.equal(request.headers()['x-axo-request'],'1');
     try{communityAction(data,wallet,d,pools,now);actions.push(d.action);}
     catch(e){return r.fulfill({status:e.status||400,json:{error:e.message}});}
    }
    const result=view(wallet,url.searchParams.get('profile'));
    return r.fulfill({json:result});
   }
   if(request.method()!=='GET'||url.pathname.startsWith('/api/raids/'))return r.fulfill({json:{}});
   return r.continue();
  });
  const hub=page.locator('axo-scout-hub'),get=sel=>hub.locator(sel);
  await page.goto(home+'/?view=compact-intel&stream=home&room='+room,{waitUntil:'domcontentloaded'});
  await get('#body[aria-busy=false]').waitFor();
  if(session){
   wallet=session;
   await page.evaluate(a=>{
    axoWallet={kind:'evm',chain:4663,address:a.wallet,name:'Fixture',provider:{request:async()=>[]}};
    axoHolderAccess=a;
    window.dispatchEvent(new Event('axo:holder-access'));
   },auth());
   await get('#body[aria-busy=false]').waitFor();
  }
  async function fit(width,theme,scene){
   await page.setViewportSize({width,height:960});
   await page.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
   await page.waitForTimeout(550);
   await get('#body[aria-busy=false]').waitFor();
   if(scene==='discussion'){
    await get('[data-discussion] summary').waitFor();
    if(!await get('[data-discussion]').evaluate(d=>d.open))await get('[data-discussion] summary').click();
    await get('.note').nth(1).waitFor();
   }
   const clipped=await hub.evaluate(el=>[document.documentElement,el,...el.shadowRoot.querySelectorAll('#body,section,article,.marks,form')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.tagName+'.'+n.className+' '+n.scrollWidth+'/'+n.clientWidth));
   assert.deepEqual(clipped,[],scene+' '+width);
   if(process.env.AXO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'scout-'+scene+'-'+width+'.png'),fullPage:true});
  }
  return {page,hub,get,fit};
 }
 const first=await open(a,'alpha&compose=1&chain=base&address='+address(2));
 const consent=first.get('form[data-form=profile]');
 await consent.waitFor();
 assert.equal(await consent.locator('[name=public]').isChecked(),false);
 await consent.locator('[name=name]').fill('Pearl Scout');
 await consent.locator('[name=bio]').fill('I follow pool depth and changes in activity.');
 await consent.locator('button.primary').click();
 assert.deepEqual(actions,[]);
 await consent.locator('[name=public]').check();
 await consent.locator('button.primary').click();
 const publish=first.get('form[data-form=publish]');
 await publish.waitFor();
 assert.equal(view(null).feed.length,0);
 assert.equal(await publish.locator('select').inputValue(),'fixture-receipt-2');
 await publish.locator('textarea').fill('Volume is holding near the high. I am watching whether liquidity follows.');
 await first.fit(390,'light','composer');
 await publish.locator('button.primary').click();
 await first.get('.thesis').waitFor();
 assert.deepEqual(actions,['profile','publish']);
 assert.equal(view(null).feed[0].address,address(2));
 assert.equal(new URL(first.page.url()).searchParams.has('compose'),false);
 const id=view(a).mine.id;
 for(const [hours,price] of [[1,.15],[6,.1]]){
  now=start+hours*hour;
  for(const p of pools.values())Object.assign(p,{seenAt:now,price});
  reviewCommunity(data,pools,now);
 }
 communityAction(data,b,{action:'profile',name:'Coral Watch',bio:'I check secondary pools.',public:true},pools,now);
 const second=await open(b,'alpha');
 await second.get('[data-filter=mine]').waitFor();
 await second.get('[data-filter=reviewed]').click();
 await second.get('[data-discussion] summary').click();
 const form=second.get('form[data-form=note]');
 for(const [kind,text] of [['evidence','The latest depth is holding above ninety thousand.'],['challenge','The price has already given back the first hour rise.']]){
  await form.locator('select').selectOption(kind);
  await form.locator('textarea').fill(text);
  // A routine refresh must preserve the open discussion, filter and draft.
  await second.page.evaluate(()=>render(true));
  await second.page.waitForTimeout(120);
  assert.equal(await form.locator('textarea').inputValue(),text);
  assert.equal(await second.get('[data-filter=reviewed]').getAttribute('aria-pressed'),'true');
  await form.locator('button').click();
  await second.get('.note').filter({hasText:text}).waitFor();
 }
 assert.deepEqual(view(null).feed[0].notes.map(n=>n.kind),['evidence','challenge']);
 await second.fit(1440,'dark','discussion');
 await second.fit(320,'light','discussion');
 await second.get('[data-profile="'+id+'"]').first().click();
 await second.get('.hero h1').filter({hasText:'Pearl Scout'}).waitFor();
 assert.equal(new URL(second.page.url()).searchParams.get('profile'),id);
 assert.equal(await second.get('button[data-act=edit]').count(),0);
 await second.fit(390,'dark','profile');
 const guest=await open(null,'scout&profile='+id);
 await guest.get('.hero h1').filter({hasText:'Pearl Scout'}).waitFor();
 for(const [hub,selector,coat] of [[guest,'.hero .avatar','chad'],[second,'.profileBtn .avatar','ape']]){
  const img=hub.get(selector).first();
  assert.equal(await img.getAttribute('src'),'/pet/arena-'+coat+'-idle.webp');
  await img.evaluate(el=>el.decode());
 }
 const publicData=JSON.stringify(view(null,id));
 assert(![a,b,'fixture-receipt-',address(1),'petXP','epochXP'].some(v=>publicData.includes(v)));
 await first.get('.profileBtn').click();
 await first.get('[data-act=edit]').click();
 await first.get('[name=public]').uncheck();
 await first.get('form[data-form=profile] button.primary').click();
 await first.get('.hero .label').filter({hasText:'Private scout'}).waitFor();
 assert.equal(view(null,id).profile,null);
 assert.equal(view(null).feed.length,0);
 assert.equal(new URL(guest.page.url()).searchParams.get('profile'),id);
 await guest.page.reload({waitUntil:'domcontentloaded'});
 await guest.get('#body[aria-busy=false]').waitFor().catch(e=>{throw Error(e.message+' • '+guest.page.url()+' • '+errors);});
 assert.equal(await guest.get('.hero h1').textContent(),'Profile unavailable');
 assert.equal(await guest.get('[data-entry]').count(),0);
 assert.equal(view(a).results.length,1);
 if(await first.page.locator('[data-desk-page=today]').first().isHidden())await first.page.locator('[data-more-views]').first().click();
 await first.page.locator('[data-desk-page=today]').first().click();
 await first.get('#pulse [data-network]').first().waitFor();
 assert.equal(await first.get('#pulse [data-network]').count(),5);
 assert.equal(await first.get('.profileBtn').textContent(),'Pearl Scout');
 assert.match(await first.get('#body').textContent(),/TIDE/);
 await first.get('[data-act=pin]').click();
 assert.equal(await first.page.evaluate(()=>localStorage.getItem('axo-today-start')),'yes');
 await first.fit(390,'light','today');
 await first.fit(320,'dark','today');
 await first.get('[data-page=paper]').click();
 await first.page.waitForURL(/stream=paper/);
 await first.page.goBack();
 await first.get('[data-network=base]').waitFor();
 await first.get('[data-network=base]').click();
 await first.page.waitForURL(/stream=chain&chain=base/);
 assert.deepEqual(errors,[]);
 console.log('Scout hub passed • opt-in, exact Pet receipt, publication, two wallets, evidence, challenge, privacy, responsive layouts.');
}finally{await browser.close();}
