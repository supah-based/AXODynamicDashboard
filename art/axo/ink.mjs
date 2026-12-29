// Run from the repository root with the local Streams server running.
// Export hand-drawn pose thumbnails for the roster and 2D fallback.
import {chromium} from 'playwright';
import {coats} from '../../work/axo-pet-battle.mjs';
import {writeFile} from 'node:fs/promises';

const browser=await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL||'chrome',
 headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 await page.route('**/pet/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>AXO</title>'}));
 await page.goto((process.env.AXO_TEST_URL||'http://127.0.0.1:43187')+'/pet/');
 const frames=await page.evaluate(async count=>{
  const {decalPortrait}=await import('./decals.js');
  const c=document.createElement('canvas');
  c.width=c.height=480;
  const tiles=[];
  for(let form=0;form<count;form++)for(let kind=0;kind<6;kind++){
   decalPortrait(c,kind,{form});
   tiles.push(c.toDataURL('image/webp',.94));
  }
  return tiles;
 },coats.length);
 for(const [i,data] of frames.entries()){
  const form=coats[Math.floor(i/6)];
  if(process.argv.length>2&&!process.argv.slice(2).includes(form))continue;
  if(!data.startsWith('data:image/webp;base64,'))throw Error('WebP required');
  await writeFile('outputs/axo-pet/ink-'+form+'-'+i%6+'.webp',Buffer.from(data.split(',')[1],'base64'));
 }
}finally{await browser.close();}
