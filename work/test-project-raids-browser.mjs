// Isolated browser exercise. Intercept every request, including the wallet,
// bot challenge and lock service. No real wallet, Telegram or RPC access.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';

const home='http://127.0.0.1:43187';
const wallet='0x'+'b'.repeat(40);
const token='0x'+'c'.repeat(40);
const lock={enabled:true,token:'0x'+'d'.repeat(40),chainId:4663,amount:'5000000',days:0};
const name='Cove Scouts';
const data={enabled:true,signed:false,linked:false,owner:null,username:'AxoTestBot',projects:[],draft:null,chains:['base','robinhood','bsc','arc','ethereum'],lock};
const fixture=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#050a0d;margin:0}axo-raid-room{max-width:1120px;margin:auto}</style></head>
<body><axo-raid-room></axo-raid-room><script>
let axoWallet=null;const axoHolderMatches=()=>Boolean(axoWallet);
function axoDeskShowPage(){}
async function axoHolderSignIn(){axoWallet={address:'${wallet}'};await fetch('/test-wallet');window.dispatchEvent(new Event('axo:holder-access'));}
</script><script src="/raid-room.js"></script></body></html>`;
const routes={
 '/raid-room.js':'work/axo-raid-room.js','/raid-room.css':'work/axo-raid-room.css',
 '/project-raids-ui.js':'work/axo-project-raids-ui.js','/project-raids.css':'work/axo-project-raids.css',
 '/type/geist-latin-wght-normal.woff2':'outputs/assets/geist-latin-wght-normal.woff2',
 '/type/space-grotesk-latin-wght-normal.woff2':'outputs/assets/space-grotesk-latin-wght-normal.woff2',
 '/community/relay.jpg':'outputs/axo-telegram/relay.jpg','/community/compass.jpg':'outputs/axo-telegram/compass.jpg'
};
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true});
const errors=[],calls=[];
let nextPostAt=null,eligibility=false,uncertain=false,stale=false;
try{
 const page=await browser.newPage({viewport:{width:1160,height:880},serviceWorkers:'block'});
 page.setDefaultTimeout(4500);
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;
  if(u.origin!==home){errors.push('Unexpected request outside fixture');return route.abort();}
  if(p==='/')return route.fulfill({contentType:'text/html',body:fixture});
  if(routes[p])return route.fulfill({path:path.resolve(routes[p])});
  if(p==='/test-wallet'){
   data.owner=wallet;data.signed=true;
   return route.fulfill({json:{}});
  }
  if(p==='/api/raids/state')return route.fulfill({json:{enabled:false}});
  if(p==='/api/raids/projects')return route.fulfill({json:data});
  if(req.method()!=='POST'||!p.startsWith('/api/raids/projects/')){
   errors.push(p);return route.abort();
  }
  const action=p.split('/').pop(),d=req.postDataJSON();
  calls.push(action);
  assert.equal(d.owner,wallet);
  assert.equal(req.headers()['x-axo-request'],'1');
  const fail=(status,error)=>route.fulfill({status,json:{error}});
  if(action==='link')return route.fulfill({json:{url:'https://t.me/AxoTestBot?start=pr_'+'a'.repeat(24)}});
  if(action==='verify'){
   if(d.code!=='002123')return fail(401,'Check your six-digit Telegram code.');
   data.linked=true;
  }else if(action==='destination'){
   assert.ok(['@other','@covegroup','-1002456818133','-100111222'].includes(d.chatId));
   if(d.chatId!=='@covegroup'&&d.chatId!=='-100111222')return fail(403,'Check the destination.');
   return route.fulfill({json:{chatId:'-100111222',chatTitle:'Cove community'}});
  }else if(action==='settings'){
   assert.deepEqual(d,{owner:wallet,id:data.projects[0].id,threshold:'1234.56789',cooldownMinutes:'360'});
   data.projects[0].cooldownMinutes=360;
   return route.fulfill({json:{project:data.projects[0]}});
  }else if(action==='prepare'){
   assert.deepEqual(d,{name,chain:'base',chatId:'-100111222',cooldownMinutes:'15',threshold:'1234.56789',token,owner:wallet});
   data.draft={...d,cooldownMinutes:15,id:'t'.repeat(24),lock,symbol:'COVE',chatTitle:'Cove community',managed:true};
   return route.fulfill({json:{draft:data.draft}});
  }else if(action==='locks'){
   return route.fulfill({json:{locks:[{lockId:'998877665544332211',amount:'5200000',unlockAt:Date.now()+86400000}]}});
  }else if(action==='verify-lock'){
   if(d.lockId!=='998877665544332211')return fail(409,'This lock is unavailable.');
   return route.fulfill({json:{lock:{lockId:d.lockId,amount:'5200000',unlockAt:Date.now()+86400000}}});
  }else if(action==='register'){
   assert.equal(d.id,data.draft.id);
   if(d.lockId!=='998877665544332211')return fail(409,'This lock is unavailable.');
   const project={...data.draft,lock:{...lock,lockId:d.lockId,unlockAt:Date.now()+86400000}};
   data.draft=null;data.projects=[project];
   return route.fulfill({json:{project}});
  }else if(action==='renew'){
   assert.deepEqual(d,{id:data.projects[0].id,owner:wallet});
   data.projects[0].lock.unlockAt=Date.now()+86400000;
  }else if(action==='pause'){
   assert.equal(d.id,data.projects[0].id);
   data.projects[0].paused=d.paused;
  }else if(action==='eligibility'){
   assert.equal(d.id,data.projects[0].id);
   return route.fulfill({json:{nextPostAt,member:true,locked:true,chatTitle:'Cove community',balance:eligibility?'1234.567890001':'1234.56789',eligible:eligibility}});
  }else if(action==='post'){
   assert.deepEqual(d,{id:data.projects[0].id,owner:wallet,link:'https://x.com/coveteam/status/111888'});
   if(stale)return route.fulfill({status:503,json:{delivery:'not_sent',error:'The token balance is stale. Please check again.'}});
   return route.fulfill({json:{ok:true,status:uncertain?'unconfirmed':'posted'}});
  }else if(action==='logout')data.linked=false;
  else errors.push(action);
  return route.fulfill({json:{ok:true}});
 });
 const room=page.locator('axo-raid-room');
 const button=k=>room.locator('[data-project-action="'+k+'"]');
 const fill=(k,v)=>room.locator('input[name="'+k+'"]').fill(v);
 const submit=k=>room.locator('form[data-project-form="'+k+'"] [type=submit]').click();
 const expect=t=>room.getByText(t,{exact:false}).first().waitFor();
 const fits=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(185);
  const clipped=await room.evaluate(el=>[document.documentElement,el,...el.shadowRoot.querySelectorAll('.pr, .prGrid, .pr .box, .prWizard, .prReview, .prMetrics, #tabs')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.className||n.tagName));
  assert.deepEqual(clipped,[],name);
  if(name&&process.env.AXO_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.AXO_CAPTURE_DIR,'project-raids-'+name+'.png'),fullPage:true});
 };
 const resize=width=>page.setViewportSize({width,height:width<451?844:880});
 await page.goto(home+'/?room=raid&raidTab=projects');
 await room.locator('[data-a=tab][data-id=projects]').click();
 await expect('No projects listed');
 await button('setup').first().click();await expect('Verify your wallet');
 await button('sign').click();await expect('Verify your AXO lock');
 await button('preflight').click();await expect('Link your Telegram');
 await button('pick-lock').click();await expect('Verify your AXO lock');
 assert.ok(!calls.includes('link')&&!calls.includes('register')&&!calls.includes('verify-lock'));
 await fits('manager-lock');await resize(320);await fits('manager-lock-mobile');await resize(1160);
 assert.equal(await room.locator('.prManual .prBlue').last().getAttribute('href'),'https://gempad.app/create/lock');
 await room.locator('summary').filter({hasText:'I have a lock ID'}).click();
 await fill('lockId','9');await submit('verify-lock');await expect('This lock is unavailable.');
 assert.ok(!calls.includes('link')&&!calls.includes('register'));
 await button('find-locks').click();await room.locator('[data-lock="998877665544332211"]').click();
 await expect('Link your Telegram');await button('link').click();
 assert.match(await room.locator('.pr a').first().getAttribute('href'),/^https:\/\/t\.me\/AxoTestBot\?start=pr_/);
 await fill('code','001111');await submit('verify');await expect('Check your six-digit');
 await fill('code','002123');await submit('verify');await expect('Connect your community');
 await fits('channel');
 assert.match(await room.locator('.pr a').last().getAttribute('href'),/startchannel&admin=post_messages$/);
 await fill('chatId','https://t.me/+PrivateInvite');await submit('destination');await expect('Invite links cannot identify a chat');
 assert.ok(!calls.includes('destination'));await fill('chatId','https://t.me/c/2456818133/101');await submit('destination');await expect('Check the destination.');
 await fill('chatId','@other');await submit('destination');await expect('Check the destination.');
 await fill('chatId','https://t.me/covegroup/23?single');await submit('destination');await expect('Who can post a raid?');
 await room.locator('select[name=chain]').selectOption('base');
 await room.locator('[data-minutes="15"]').click();
 await fill('name',name);await fill('threshold','1234.56789');await fill('token',token);
 await button('change-chat').click();
 assert.equal(await room.locator('[name=chatId]').inputValue(),'-100111222');
 await submit('destination');
 assert.equal(await room.locator('[name=token]').inputValue(),token);
 assert.equal(await room.locator('[name=cooldownMinutes]').inputValue(),'15');
 await fits('admin');
 await resize(320);await fits('narrow');
 await resize(390);await fits('phone');
 await submit('prepare');await expect('Activate raids for');
 await button('edit').click();await expect('Who can post a raid?');
 assert.equal(await room.locator('input[name=name]').inputValue(),name);
 await button('resume').click();
 await button('pick-lock').click();await expect('Verify your AXO lock');
 await button('find-locks').click();await room.locator('[data-lock="998877665544332211"]').click();
 await expect('Activate raids for');assert.equal(calls.filter(s=>s==='register').length,0);
 await fits('phone-lock');
 await resize(1160);await fits('lock');
 await submit('register');await expect('Manage project');assert.equal(calls.filter(s=>s==='register').length,1);
 await expect('every 15 min');
 await room.locator('.prEdit summary').click();await room.locator('[data-minutes="360"]').click();
 await fits('manager');
 await submit('settings');await expect('Posting rules updated');await expect('every 6 hours');
 data.projects[0].lock.unlockAt=Date.now()-1;
 await button('refresh').click();await expect('Lock expired');await button('renew').click();
 await button('pause').click();await expect('Raids paused');await button('pause').click();
 await button('check').click();await expect('Balance below the requirement');
 assert.equal(await room.locator('input[name=link]').count(),0);
 eligibility=true;nextPostAt=Date.now()+60000;await button('check').click();await expect('Next raid available');
 assert.equal(await room.locator('input[name=link]').count(),0);
 nextPostAt=null;await button('check').click();
 await fill('link','https://x.com.example/coveteam/status/111888');await submit('review');await expect('Use a public X post link');
 await fill('link','https://x.com/coveteam/status/111888?s=1');await submit('review');
 await button('cancel').click();
 assert.equal(await room.locator('input[name=link]').inputValue(),'https://x.com/coveteam/status/111888');
 await submit('review');await expect('Post to Cove community?');await fits('review');
 await resize(390);await fits('phone-review');
 assert.ok(!calls.includes('post'),'Review must not send');
 stale=true;await button('post').click();await expect('The token balance is stale.');
 assert.equal(await room.getByText('Delivery unconfirmed').count(),0);
 stale=false;await button('check').click();await fill('link','https://x.com/coveteam/status/111888');await submit('review');
 await button('post').click();await expect('Posted to Telegram');
 uncertain=true;await button('again').click();await fill('link','https://x.com/coveteam/status/111888');await submit('review');await button('post').click();await expect('Delivery unconfirmed');
 assert.equal(calls.filter(x=>x==='post').length,3);
 await button('pause').click();await expect('Raids paused');
 await button('logout').click();await expect('Link your Telegram');
 await page.evaluate(()=>{axoWallet=null;window.dispatchEvent(new Event('axo:wallet-state'));});
 await expect('No projects listed');
 assert.equal(await room.locator('.prManage').count(),0);
 await room.locator('[data-a=tab][data-id=hunt]').click();await expect('Find real questions');
 data.projects[0]={id:data.projects[0].id,managed:false,name,token,chain:'base',threshold:'1234.56789',symbol:'COVE'};
 data.signed=false;data.owner=null;
 await page.goto(home+'/?room=raid&projectRaid='+data.projects[0].id);
 await expect('Verify your wallet');
 assert.equal(await room.locator('select[name=community]').inputValue(),data.projects[0].id);
 assert.equal(await room.locator('.prManage').count(),0);
 await fits('holder');
 data.enabled=false;data.projects=[];
 await page.goto(home+'/?room=raid&projectRaid=new');
 await expect('Telegram setup pending');
 assert.equal(await room.locator('.pr button[data-project-action=sign]').count(),0);
 await fits('offline');
 assert.deepEqual(errors,[]);
 console.log('Project raids Chrome passed • pilot tabs, DM linking, verified group and GemPad ID, manager pause, balance gate, X preview, explicit send, uncertain delivery, holder deep link and disabled state.');
}finally{await browser.close();}
