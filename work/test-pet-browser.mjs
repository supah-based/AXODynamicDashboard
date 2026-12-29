import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const home=process.env.AXO_TEST_URL||'http://127.0.0.1:43187';
const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
const page=await browser.newPage({viewport:{width:1340,height:940}});
page.on('pageerror',err=>errors.push(err.message));
page.on('console',message=>{
 if(/Shader Error|INVALID_OPERATION|WebGL context lost|3D presentation unavailable/.test(message.text()))errors.push(message.text().slice(0,320));
});
page.on('response',r=>{
 if(r.status()>=400&&new URL(r.url()).pathname.startsWith('/pet/'))errors.push(r.status()+' '+r.url());
});
page.setDefaultTimeout(30000);
const button=(key,value)=>page.locator('button[data-'+key+'="'+value+'"]').first();
const click=(k,v)=>button(k,v).click();
const nav=t=>click('nav',t);
const wallet='0x'+'1'.repeat(40),multi='0x'+'c'.repeat(40);
const copies=['base','arc'].map(chain=>({chain,address:multi,pool:wallet,key:chain+':'+multi+':'+wallet,symbol:'Same address',provider:'Fixture',
 liquidity:11800,price:2,volume1:110,seenAt:Date.now(),explorer:'https://example.org'}));
const screen=async tag=>{if(process.env.AXO_CAPTURE_DIR)await page.screenshot({path:process.env.AXO_CAPTURE_DIR+'/Pet-'+tag+'.png'});};
const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),await page.title());
try{
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!==home&&/^https?:/.test(u.protocol))return route.abort();
  if(u.pathname==='/api/pet/state')return route.fulfill({json:{now:Date.now(),owner:null,pet:null,calls:[],candidates:[{
   symbol:'Test pool',provider:'Fixture',chain:'base',address:wallet,pool:wallet,key:'base:'+wallet+':'+wallet,seenAt:Date.now(),
   liquidity:120000,price:.32,volume1:52000,explorer:'https://basescan.org/address/'+wallet},...copies]}});
  return route.continue();
 });
 await page.goto(home+'/pet/');
 await page.locator('#habitat canvas').waitFor();
 const idle=await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1'));
 await page.locator('#habitat canvas').click();
 await page.locator('#habitat').press('Enter');
 assert.equal(await page.evaluate(()=>localStorage.getItem('axo-pet-preview-1')),idle,'Greeting should never change XP or spend a care action');
 await click('den','quests');
 assert.equal(await page.locator('[data-quest]:disabled').count(),2);
 assert.match(await page.locator('.questboard a').first().getAttribute('href'),/room=raid&quest=hunt/);
 await click('den','back');await click('den','scout');
 await click('chain','bsc');
 await page.locator('#feedSearch input').fill('0x'+'2'.repeat(40));await page.locator('#feedSearch button').click();
 await page.locator('#feedMatches').getByText(/No fresh/).waitFor();
 assert.equal(await page.locator('#pool').count(),0);
 await page.locator('#feedSearch input').fill(multi.toUpperCase());await page.locator('#feedSearch button').click();
 assert.equal(await page.locator('#feedMatches button').count(),2);
 await page.locator('#feedMatches button').last().click();
 assert.equal(await page.locator('#pool').inputValue(),copies[1].key);
 await click('call','higher');
 await page.locator('#feedSearch input').fill(wallet);
 assert(await button('action','feed').isDisabled());await page.locator('#feedSearch input').press('Enter');
 await button('chain','base').waitFor();
 assert.equal(await button('chain','base').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#pool').inputValue(),'base:'+wallet+':'+wallet);
 await click('den','back');await click('den','styles');await click('species','3');await click('den','back');
 await click('form','6');await click('den','care');
 for(let i=0;i<4;i++)await page.locator('.denOrb:enabled').first().press('Enter');
 await page.locator('#words').getByText(/Big peace/).waitFor();
 await click('den','train');await button('strike','guard').waitFor();
 await click('den','back');await click('den','scout');await click('call','higher');await click('action','feed');
 await click('den','scout');
 // With other candidates the den advances to the next unfed token.
 assert.equal(await page.locator('#pool').inputValue(),copies[0].key);
 await page.locator('#pool').selectOption('base:'+wallet+':'+wallet);
 await page.getByText('Already fed this token',{exact:false}).waitFor();
 await click('den','back');await nav('log');await page.getByText('Practice',{exact:true}).waitFor();
 await page.reload();await page.getByText('Practice',{exact:true}).waitFor();await nav('den');await page.locator('#habitat canvas').waitFor();
 await page.locator('.denBreed').first().getByText(/Amethyst/).waitFor();
 await page.locator('.denName h1').getByText('Capy').waitFor();
 assert.equal(await button('form',6).getAttribute('aria-pressed'),'true');
 await click('action','name');await page.locator('#nickname').fill('Rio');
 await page.locator('#naming [type=submit]').click();await page.locator('.denName h1').getByText('Rio').waitFor();
 await nav('gear');await page.locator('[data-slot=head]').first().click();await page.locator('[data-slot=tool]').first().click();
 await page.locator('[data-slot=face]').last().click();await page.locator('[data-slot=companion]').first().click();
 await screen('gear');await nav('passport');assert.equal(await page.locator('.steps>div').count(),10);
 await nav('battle');await click('action','changePet');await page.locator('#duel canvas').waitFor();
 await click('action','begin');await page.locator('.moves').waitFor();
 assert.equal(await page.locator('.ability').count(),6);
 assert.equal(await page.locator('.fighter [role=meter]').count(),2);
 const original=await page.locator('#duel canvas').elementHandle();
 await screen('moon-gate');
 await page.keyboard.press('1');await click('move','skill');
 await page.getByText('Turn 3 / 12').waitFor();
 assert(await original.evaluate(canvas=>canvas===document.querySelector('#duel canvas')));
 await click('move','guard');await page.getByText('Turn 4 / 12').waitFor();
 assert(await button('move','guard').isDisabled());
 await click('action','expand');
 await page.waitForFunction(()=>!!document.fullscreenElement||document.body.classList.contains('cinema'));
 await page.setViewportSize({width:812,height:375});
 await noOverflow();await screen('landscape');
 assert(await page.locator('.moves').evaluate(node=>node.getBoundingClientRect().bottom<=innerHeight+1));
 await page.locator('.lockerTop [data-action=expand]').click();
 await page.waitForFunction(()=>!document.fullscreenElement&&!document.body.classList.contains('cinema'));
 await page.setViewportSize({width:375,height:812});
 for(const t of ['den','passport','gear','log','battle']){
  await nav(t);await noOverflow();if(t==='den')await screen('mobile');
 }
 await screen('portrait');await click('action','practice');await page.locator('#map canvas').waitFor();
 assert.equal(await page.locator('#roster span').count(),4);
 await noOverflow();await screen('tidefall');await page.locator('.liveTop [data-nav=battle]').click();
 await page.goto(home+'/?view=compact-intel&stream=home&room=pet',{waitUntil:'domcontentloaded'});
 const frame=page.frameLocator('axo-pet-host iframe');
 await frame.locator('#habitat canvas').waitFor();
 await frame.locator('nav [data-nav=battle]').click();
 await frame.locator('#champ canvas').waitFor();
 await page.waitForTimeout(500);
 const height=()=>page.locator('axo-pet-host iframe').evaluate(f=>f.clientHeight);
 const initial=await height();
 await page.waitForTimeout(400);assert.equal(initial,await height(),'Embedded lobby must not resize itself indefinitely');
 assert(initial<=812);
 await frame.locator('[data-action=practice]').click();
 await frame.locator('#map canvas').waitFor();
 assert.equal(initial,await height());
 await frame.locator('.liveTop [data-nav=battle]').click();
 await noOverflow();
 const me='0a1b2c',other='edcba9';
 const room={enabled:true,me,signed:true,mod:true,now:Date.now(),title:'Fixture group',rooms:[{id:'room',host:other,type:'raid',title:'Collect a source',brief:'Add context together.',joined:[other],end:Date.now()+900000,start:Date.now(),delivery:'Posted',items:[{title:'Verify sources',owner:null,thanks:[],help:[],out:''}]}]};
 await page.route('**/api/raids/**',route=>{
  const d=route.request().postDataJSON();
  if(d?.action==='claim'){room.rooms[0].items[0].owner=me;room.rooms[0].joined.push(me);}
  if(d?.action==='submit')room.rooms[0].items[0].out=d.work;
  if(d?.action==='close')room.rooms[0].done=true;
  return route.fulfill({json:room});
 });
 await click('desk-page','raids');
 const raid=page.locator('axo-raid-room');
 await raid.locator('[data-a=claim]').click();await raid.locator('[data-a=submit]').click();
 await raid.locator('#work').fill('Current sources checked <b>safe</b>');
 await raid.locator('button[type=submit]').click();
 await raid.getByText('Current sources checked <b>safe</b>').waitFor();
 await noOverflow();
 await raid.locator('[data-a=close]').click();await raid.locator('button[type=submit]').click();
 await raid.getByText('Community activity').waitFor();
 await raid.locator('[data-a=tab][data-id=hunt]').click();
 await raid.getByText('Find real questions').waitFor();await noOverflow();
 assert.deepEqual(errors,[]);
 console.log('Chrome passed • Three.js, care, feeds, gear, guest persistence, battle controls, responsive Pet, Streams embed and Raid Room.');
}finally{await browser.close();}
