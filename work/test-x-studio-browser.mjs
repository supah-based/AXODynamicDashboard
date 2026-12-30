// Static shadow-root fixture. No wallet, provider or community receives a request.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='https://studio.test',base='/api/raids/projects/x';
const wallet='0x'+'b'.repeat(40),member='0x'+'c'.repeat(40);
const project={id:'cove',name:'Cove Scouts',symbol:'COVE',token:'0x'+'d'.repeat(40),threshold:'500',managed:true,paused:false,chain:'base',studio:null};
const account={key:'cove',username:'CoveScouts',userId:'33213'};
const state={enabled:true,shared:true,selfServe:false,callbackUrl:origin+base+'/callback',raids:false,signed:false,linked:false,owner:null,
 apps:[{key:'cove',label:'Cove Scouts'},{key:'art',label:'Cove Art',readOnly:true}],
 accounts:[account,{key:'art',username:'CoveArt',userId:'33214',readOnly:true}],projects:[project]};
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#050a0d;margin:0}axo-raid-room{max-width:1120px;margin:auto}</style></head>
<body><axo-raid-room></axo-raid-room><script>
let axoWallet;
function axoDeskShowPage(){}
function axoHolderMatches(){return !!axoWallet;}
async function identity(who){await fetch('/test-wallet?owner='+who);axoWallet=who?{address:who}:null;window.dispatchEvent(new Event('axo:wallet-state'));}
async function axoHolderSignIn(){await identity('${wallet}');}
</script><script src="/raid-room.js"></script></body></html>`;
const routes={'/raid-room.js':'work/axo-raid-room.js','/raid-room.css':'work/axo-raid-room.css','/x-studio.js':'work/axo-x-studio.js','/x-studio.css':'work/axo-x-studio.css',
 '/type/geist-latin-wght-normal.woff2':'outputs/assets/geist-latin-wght-normal.woff2','/type/space-grotesk-latin-wght-normal.woff2':'outputs/assets/space-grotesk-latin-wght-normal.woff2','/community/beacon.jpg':'outputs/axo-telegram/beacon.jpg'};
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const errors=[],calls=[],drafts=[];
let eligible=false,photo,uncertain=false,redirect=false;
try{
 const page=await browser.newPage({viewport:{width:1160,height:890},serviceWorkers:'block'});
 page.setDefaultTimeout(4800);
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;
  if(redirect&&u.href==='https://x.com/i/oauth2/authorize?fixture=1'){
   // Simulate the same-tab redirect without letting the browser contact X.
   state.accounts.push({key:'apeforge',username:'ReefTeam',userId:'33219',readOnly:false});
   return route.fulfill({contentType:'text/html',body:`<script>location.replace('${origin}/?raidTab=studio&xResult=connected')</script>`});
  }
  if(u.origin!==origin){errors.push('Unexpected request outside fixture');return route.abort();}
  if(p==='/')return route.fulfill({contentType:'text/html',body:html});
  if(p==='/project-raids-ui.js')return route.fulfill({contentType:'text/javascript',body:'export function mountProjectRaids({target,host}){host.textContent="Returned to "+target;}'});
  if(routes[p])return route.fulfill({path:path.resolve(routes[p])});
  if(p==='/test-wallet'){
   state.owner=u.searchParams.get('owner')||null;state.signed=!!state.owner;
   project.managed=state.owner===wallet;
   return route.fulfill({json:{}});
  }
  if(p==='/api/raids/state')return route.fulfill({json:{enabled:false}});
  if(p===base)return route.fulfill({json:state});
  if(req.method()!=='POST'||!p.startsWith(base+'/')){errors.push(p);return route.abort();}
  const action=p.split('/').pop(),d=req.postDataJSON();
  calls.push(action);
  assert.equal(d.owner,state.owner);assert.equal(req.headers()['x-axo-request'],'1');
  const fail=(status,error)=>route.fulfill({status,json:{error}});
  if(action==='add-app'){
   if(d.label==='Apeforge')assert.deepEqual(d,{label:'Apeforge',userId:'12123',clientId:'test-app',clientSecret:'fixture-only',readOnly:true,owner:wallet});
   else assert.deepEqual(d,{label:'Reef team',userId:'@ReefTeam',readOnly:false,owner:wallet});
   state.apps.push({label:d.label,key:'apeforge',selfServe:true,shared:state.shared,readOnly:d.readOnly});
   return route.fulfill({json:{key:'apeforge'}});
  }
  if(action==='remove-app'){
   assert.equal(d.key,'apeforge');state.apps.pop();
  }else if(action==='connect'){
   assert.equal(d.key,'apeforge');return route.fulfill({json:{url:redirect?'https://x.com/i/oauth2/authorize?fixture=1':'https://x.com.invalid/i/oauth2/authorize'}});
  }else if(action==='disconnect'){
   assert.deepEqual(d,{owner:wallet,key:'art',userId:'33214'});state.accounts.pop();
  }else if(action==='configure'){
   assert.equal(d.id,project.id);assert.equal(d.key,'cove');
   if(d.threshold==='500')return fail(400,'Set a higher threshold.');
   project.studio={username:account.username,key:d.key,threshold:d.threshold};
  }else if(action==='desk'){
   assert.equal(d.id,project.id);
   return route.fulfill({json:{balance:eligible?'3500':'3000',eligible,drafts:drafts.map(r=>({...r,mine:!project.managed}))}});
  }else if(action==='submit'){
   assert.equal(d.id,project.id);assert.equal(d.username,'CoveScouts');assert.equal(d.threshold,'3000');
   assert.equal(d.text,'Explore the new field guide 🌱');assert.equal(d.alt,'Our scouts at sea');
   assert.match(d.image,/^data:image\/jpeg;base64,/);assert(d.image.length<1400000);
   photo=d.image;
   drafts.unshift({id:'alpha',username:d.username,text:d.text,image:true,alt:d.alt,at:Date.now(),author:'Contributor 00ABCD',status:'pending'});
  }else if(action==='image'){
   assert.equal(d.draft,'alpha');return route.fulfill({json:{image:photo}});
  }else if(action==='publish'){
   assert.deepEqual(d,{id:project.id,draft:'alpha',owner:wallet});
   const r=drafts[0];r.status=uncertain?'unconfirmed':'posted';r.image=false;
   r.url=uncertain?undefined:'https://x.com/CoveScouts/status/881122';
   return route.fulfill({json:{status:r.status,url:r.url}});
  }else if(action==='disable'){
   assert.equal(d.id,'cove');project.studio=null;
  }else errors.push(action);
  return route.fulfill({json:{ok:true}});
 });
 const room=page.locator('axo-raid-room'),field=n=>room.locator('[name="'+n+'"]');
 const click=(key,index=0)=>room.locator('[data-studio="'+key+'"]').nth(index).click();
 const expect=t=>room.getByText(t,{exact:false}).first().waitFor();
 const submit=form=>room.locator('[data-studio-form="'+form+'"] [type=submit]').click();
 const fits=async name=>{
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(125);
  const clipped=await room.evaluate(el=>[document.documentElement,el,...el.shadowRoot.querySelectorAll('.xs,.xsGrid,.box,.xsBar,.xsViews,.xsPost,.xsConnection')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName));
  assert.deepEqual(clipped,[],name);
  if(name&&process.env.AXO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'x-studio-'+name+'.png'),fullPage:true});
 };
 const resize=width=>page.setViewportSize({width,height:width<451?844:890});
 await page.goto(origin+'/?view=compact-intel&stream=home&room=raid&raidTab=studio');
 await expect('Write for your project');await fits('welcome');
 await click('verify');await expect('Posting is offline');await click('accounts');await expect('PACKT only');
 await click('add');await expect('Connect with AXO');await fits('shared');await resize(320);await fits('');await resize(1160);
 assert.equal(await room.locator('[name=callback]').count(),0);assert.equal(await field('clientId').count(),0);assert.equal(await field('clientSecret').count(),0);
 await field('userId').fill('@ReefTeam');await field('label').fill('Reef team');await room.locator('[name=scope][value=publish]').check();
 await submit('add');await expect('Account saved');await fits('connections');await click('remove-review');state.shared=false;state.selfServe=true;await click('remove-app');await expect('X app removed');
 await click('add');await fits('setup');await resize(320);await fits('');await resize(1160);assert.equal(await field('callback').inputValue(),state.callbackUrl);
 await field('label').fill('Apeforge');await field('userId').fill('12123');await field('clientId').fill('test-app');
 assert.equal(await field('clientSecret').getAttribute('type'),'password');
 await field('clientSecret').fill('fixture-only');assert(await room.locator('[name=scope][value=read]').isChecked());await submit('add');await expect('X app saved');
 assert(!(await room.evaluate(el=>el.shadowRoot.innerHTML)).includes('fixture-only'));await fits('accounts');await resize(320);await fits('');await resize(1160);
 await click('authorize');await expect('X authorization is unavailable');
 await click('remove-review');assert.equal(calls.filter(a=>a==='remove-app').length,1);await click('remove-app');await expect('X app removed');
 await click('unlink',1);await expect('Disconnect @CoveArt?');assert(!calls.includes('disconnect'));await click('disconnect');
 await expect('X account disconnected');state.raids=true;state.linked=true;
 await page.evaluate(m=>identity(m),member);await expect('Add X app');await click('work');await expect('Submissions are closed');
 await page.evaluate(w=>identity(w),wallet);await expect('Publishing settings');
 assert.equal(await field('key').locator('option').count(),1);
 await field('threshold').fill('500');await submit('configure');await expect('Set a higher');
 await field('threshold').fill('3000');await fits('settings');await submit('configure');await expect('Open queue');
 await page.evaluate(m=>identity(m),member);await expect('Check my access');await click('desk');
 await expect('Below the requirement');assert.equal(await room.locator('[data-studio=compose]').count(),0);
 eligible=true;await click('desk');await click('compose');
 await field('text').fill('🌱'.repeat(141));await submit('compose');await expect('1–280 weighted');
 await field('text').fill('Explore the new field guide 🌱');
 await field('file').setInputFiles(path.resolve('outputs/axo-telegram/sail.jpg'));
 await field('alt').fill('Our scouts at sea');
 await fits('compose');await resize(390);await fits('mobile-compose');await resize(1160);await submit('compose');await expect('Send for approval');
 assert(!calls.includes('submit'));await click('compose');assert.equal(await field('text').inputValue(),'Explore the new field guide 🌱');
 await submit('compose');await click('submit');await expect('Sent to the project');
 assert.equal(calls.filter(a=>a==='submit').length,1);assert(!calls.includes('publish'));
 await click('open');await expect('Withdraw');assert.equal(await room.locator('[data-studio=publish]').count(),0);
 await page.evaluate(w=>identity(w),wallet);await expect('Open queue');
 assert(!await room.locator('.xsPost').count());await click('desk');await click('open');await expect('Publish as @CoveScouts');
 assert.equal(await room.locator('.xsPost img').getAttribute('alt'),'Our scouts at sea');assert(!calls.includes('publish'));
 await fits('review');await resize(390);await fits('mobile-review');await resize(320);await fits('');
 await click('publish');await expect('Published on X');assert.equal(calls.filter(a=>a==='publish').length,1);
 drafts[0].status='pending';drafts[0].image=true;uncertain=true;
 await click('desk');await click('open');await click('publish');await expect('Check X before');
 assert.equal(calls.filter(a=>a==='publish').length,2);
 await click('settings');await click('disable-review');assert(!calls.includes('disable'));await click('disable');await expect('Submissions are off');
 state.enabled=false;state.selfServe=false;await page.evaluate(()=>identity(''));await expect('Publishing is offline');
 await fits('');
 // A manager of two projects must never land in the first project by accident.
 redirect=true;
 Object.assign(state,{shared:true,enabled:true,apps:[],accounts:[]});
 state.projects.push({...project,id:'reef',name:'Reef team',managed:true,symbol:'REEF'});
 await page.goto(origin+'/?raidTab=studio&communityId=reef');
 await click('verify');await expect('Publishing settings · Reef team');await fits('project-publishing');
 assert.equal(await field('project').inputValue(),'reef');
 await click('add-publisher');await expect('Connect X for Reef team');
 assert.equal(await field('label').inputValue(),'Reef team');
 assert(await room.locator('[name=scope][value=publish]').isChecked());
 await field('userId').fill('ReefTeam');await fits('project-connection');
 await submit('add');
 await page.waitForURL(u=>u.origin===origin&&u.searchParams.get('room')==='raid'&&u.searchParams.get('communityId')==='reef');
 await page.waitForLoadState();await click('verify');await expect('Publishing settings · Reef team');
 assert.equal(await field('key').inputValue(),'apeforge');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('axo-studio-return')),null);
 await field('project').selectOption('cove');await expect('Publishing settings · Cove Scouts');
 assert.equal(new URL(page.url()).searchParams.get('communityId'),'cove');
 await field('project').selectOption('reef');await expect('Publishing settings · Reef team');
 await click('projects');await expect('Returned to reef');
 assert.equal(new URL(page.url()).searchParams.get('projectRaid'),'reef');
 await page.goto(origin+'/?raidTab=studio&communityId=missing');
 await click('verify');await expect('Project unavailable');await fits('');
 assert.equal(await room.locator('[name=project],[data-studio-form=configure]').count(),0);
 assert.deepEqual(errors,[]);
 console.log('X Studio Chrome passed • wallet changes, app intake, OAuth round trip, project selection and return, threshold, image preview, manager approval, uncertain delivery, mobile and offline views.');
}finally{await browser.close();}
