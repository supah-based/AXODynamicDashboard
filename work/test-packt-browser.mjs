// Real browser and PACKT handler, isolated local state, simulated locks and X.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createPackt} from './axo-packt.mjs';
import {fail} from './axo-community-store.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-pk-page-'));
const capture=process.env.AXO_CAPTURE_DIR;
const url='http://127.0.0.1:43187';
const fixture=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#050a0d;margin:0}axo-raid-room{max-width:1120px;margin:auto}</style></head>
<body><axo-raid-room></axo-raid-room><script>
function axoDeskShowPage(){}
let axoWallet=null;const axoHolderMatches=()=>Boolean(axoWallet);
window.setAccount=n=>{axoWallet=n?{address:'0x'+String(n).padStart(40,'0')}:null;window.dispatchEvent(new Event('axo:wallet-state'));};
async function axoHolderSignIn(){window.setAccount(1)}
</script><script src="/raid-room.js"></script></body></html>`;
const routes={
 '/raid-room.js':'work/axo-raid-room.js','/packt.css':'work/axo-packt.css','/packt.js':'work/axo-packt.js','/raid-room.css':'work/axo-raid-room.css',
 '/type/geist-latin-wght-normal.woff2':'outputs/assets/geist-latin-wght-normal.woff2',
 '/type/space-grotesk-latin-wght-normal.woff2':'outputs/assets/space-grotesk-latin-wght-normal.woff2',
 '/community/sail.jpg':'outputs/axo-telegram/sail.jpg'
};
const names={1:['Apeforge','ReefLab'],2:['CoveStudio']};
const x={enabled:true,
 accounts:async owner=>names[Number(owner)].map((username,i)=>({key:String(i),userId:username+'-id',username})),
 async verify({owner,key}){return (await this.accounts(owner))[Number(key)];}
};
const lock={config:{enabled:true,token:'0x'+'b'.repeat(40)},verify:async({lockId})=>({lockId,checkedAt:Date.now(),unlockAt:Date.now()+86400000})};
const config={x,limit(){},file:path.join(dir,'board.json'),locks:{host:lock,member:lock}};
let api=createPackt({...config,x:{enabled:false}}),session=null;
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1120,height:950}}),errors=[];
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url()),p=u.pathname;
  if(u.origin!==url){errors.push(u.origin);return r.abort();}
  if(p==='/')return r.fulfill({contentType:'text/html',body:fixture});
  if(routes[p])return r.fulfill({path:path.resolve(routes[p])});
  if(!p.startsWith('/api/raids/projects/packt'))return r.fulfill({status:404});
  const req=Readable.from([Buffer.from(r.request().postData()||'')]);
  req.method=r.request().method();req.headers={...r.request().headers(),origin:url,host:'127.0.0.1:43187'};
  let status,body;
  const res={writeHead(v){status=v;},end(v){body=v;}};
  try{await api.handle(req,res,p.slice('/api/raids/projects/packt'.length),{s:session,live(){}});}
  catch(e){if(!e.publicMessage)errors.push(e.message);fail(res,e);}
  return r.fulfill({status,body,contentType:'application/json'});
 });
 const wait=async s=>page.getByText(s,{exact:false}).first().waitFor();
 const click=async op=>page.locator('[data-pk="'+op+'"]').first().click();
 const fill=async(key,value)=>page.locator('[name="'+key+'"]').first().fill(value);
 const submit=async action=>page.locator('form[data-form="'+action+'"] button[type=submit]').first().click();
 const fit=async(name,w)=>{
  await page.setViewportSize({width:w,height:930});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(100);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page overflow at '+w);
  assert(await page.locator('.pk').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Panel overflow at '+w);
  if(capture&&name)await page.screenshot({path:path.join(capture,'packt-'+name+'.png'),fullPage:true});
 };
 const login=async n=>{
  session=n?{owner:'0x'+String(n).padStart(40,'0')}:null;
  await page.evaluate(v=>window.setAccount(v),n);
 };
 await page.goto(url+'/?view=compact-intel&stream=home&room=raid&raidTab=packt');
 await wait('Plan your first group');
 await fit('offline',1120);await fit('',320);
 await click('new');await wait('Group name');
 assert(await page.locator('[name=name]').isDisabled());
 await click('back');await wait('Plan your first group');
 api=createPackt(config);
 await login(1);await wait('Start the first group');
 await click('new');await wait('Group name');
 await page.locator('[name=key]').selectOption('0');
 await fill('name','Apeforge');
 await fill('about','Games, live spaces and new partnerships across the Apeforge ecosystem.');
 await fill('lockId','0');
 await fit('',320);await fit('setup',1120);await submit('create');
 await wait('Open board');await click('open');await wait('Your board is ready');
 await page.locator('[name=kind]').selectOption('event');
 await fill('text','Who can co-host a hands-on Scout League demo? We’ll bring a new map and run a live Fox Hunt.');
 const soon=new Date(Date.now()+4*3600000);
 await fill('when',new Date(soon.getTime()-soon.getTimezoneOffset()*60000).toISOString().slice(0,16));
 await submit('write');await wait('Mark closed');
 await login(2);await wait('Apply to join');
 assert.equal(await page.locator('.pkWrite').count(),0);
 await click('apply');await page.locator('[name=key]').selectOption('0');
 await fill('message','Our hosts can run the demo and welcome new players.');
 await fill('lockId','1');await submit('apply');await wait('Awaiting host approval');
 await login(1);await wait('Open board');await click('open');await wait('Applications');
 await click('accept');await wait('Projects · 2');
 await login(2);await wait('Open board');await click('open');await wait('Offer to co-host');
 await page.locator('summary').first().click();
 await page.locator('form[data-form=offer] input').fill('We’ll handle the Q&A and the new player workshop.');
 await submit('offer');await wait('Edit your offer');
 await login(1);await wait('Open board');await click('open');await wait('We’ll handle');
 await fit('board',1120);await fit('phone',390);await fit('',320);
 await login(0);await wait('Verify your wallet');
 assert.equal(await page.locator('.pkOffer').count(),0);
 await fit('groups',1120);
 assert.deepEqual(errors,[]);
 console.log('PACKT Chrome passed • offline, directory, host setup, applications, approval, events, co-host offers, wallet switching and 320–1120 px.');
}finally{
 await browser.close();await fs.rm(dir,{recursive:true,force:true});
}
