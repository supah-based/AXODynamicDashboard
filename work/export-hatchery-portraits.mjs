// Offline art handoff. No wallet, chain, API, mint or upload operation.
import { createHash } from 'node:crypto';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { communityAsset } from './axo-community-store.mjs';
import { ageNames, forms, petAge } from './axo-pet-battle.mjs';

const usage = `node work/export-hatchery-portraits.mjs --out <empty-directory>
Writes 40 opaque 1024 × 1024 PNGs and a SHA-256 manifest.json.
Uses local Chrome (override with AXO_CHROME_CHANNEL). No network required.
Match manifest.portraits by form (0–9) and stageIndex (0–3).
Each row includes name, stage, first rank, filename (file), bytes and
sha256 (lowercase hexadecimal digest of the complete PNG file).
Use the manifest from this exact export. Chrome versions can differ.
Artwork only. This command never mints, uploads or updates metadata.`;
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
 console.log(usage);
 process.exit(0);
}
if (args.length !== 2 || args[0] !== '--out' || !args[1].trim() || args[1].startsWith('-')) {
 console.error(usage);
 process.exit(2);
}
const output = resolve(args[1]);
await mkdir(output, { recursive:true });
if ((await readdir(output)).length) throw Error('Choose an empty output directory. Existing exports are never overwritten.');

const size = 1024, root = fileURLToPath(new URL('../', import.meta.url));
const ranks = Array.from({length:20}, (_,i)=>i+1).filter(n=>n===1 || petAge(n)!==petAge(n-1));
if (forms.length !== 10 || ranks.length !== 4 || ageNames.length !== 4) throw Error('Review the Arena roster or growth schedule before exporting.');
const portraits = [];
const html = `<!doctype html><meta charset="utf-8"><style>
 body{margin:0;height:100vh;display:grid;place-items:center;overflow:hidden;
  background:radial-gradient(ellipse at 50% 49%,var(--tone) 0%,transparent 62%),
   radial-gradient(ellipse at 50% 35%,#10576b 0%,transparent 62%),
   radial-gradient(ellipse at 50% 108%,#33204c 0%,transparent 65%),
   linear-gradient(140deg,#060d17,#0e1629 48%,#080712)}
 main{width:93%}svg{display:block}
 main[data-age="0"]{width:105%;transform:translateY(-10%)}
</style><main></main>`;

const browser = await chromium.launch({channel:process.env.AXO_CHROME_CHANNEL || 'chrome',
 headless:true,args:['--disable-background-networking','--force-color-profile=srgb']});
try {
 const page = await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1,
  reducedMotion:'reduce',serviceWorkers:'block',offline:true});
 // Fulfil the actual game modules and sprite sheets through the existing
 // asset map in memory. All other requests fail, even on a connected host.
 const origin = 'https://portrait.invalid';
 await page.route('**/*',async route=>{
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname === '/') return route.fulfill({contentType:'text/html',body:html});
  if (!url.pathname.startsWith('/pet/')) return route.abort();
  const response = {
   writeHead(status,headers){ this.status=status;this.contentType=headers['content-type']; },
   end(body){ this.body=body; }
  };
  if (!await communityAsset(root,{method:'GET',headers:{}},response,url)) return route.abort();
  return route.fulfill({status:response.status,contentType:response.contentType,body:response.body});
 });
 await page.goto(origin);
 for (const [form,name] of forms.entries()) for (const [stageIndex,rank] of ranks.entries()) {
  const stage = ageNames[stageIndex];
  await page.evaluate(async ({form,rank,name,stageIndex,stage})=>{
   const {stageMarkup,stageInfo} = await import('/pet/stages.js');
   const info = stageInfo({form,rank}), main = document.querySelector('main');
   if (info.name!==name || info.age!==stageIndex || info.label!==stage) throw Error('Arena identity mismatch.');
   main.dataset.age = String(stageIndex);
   document.body.style.setProperty('--tone',info.color+'45');
   main.innerHTML = stageMarkup({form,rank},false);
   const sources = [...new Set([...main.querySelectorAll('image')].map(img=>img.getAttribute('href')))];
   if (!sources.includes(info.src)) throw Error('Missing Arena portrait.');
   await Promise.all(sources.map(async src=>{
    const image = new Image();
    image.src=src;
    await image.decode();
   }));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  },{form,rank,name,stageIndex,stage});
  const png = await page.screenshot({type:'png',animations:'disabled'});
  const sha256 = createHash('sha256').update(png).digest('hex');
  if (png.readUInt32BE(16)!==size || png.readUInt32BE(20)!==size || portraits.some(p=>p.sha256===sha256))
   throw Error('Incorrect size or duplicate portrait for '+name+' '+stage);
  const file = String(form).padStart(2,'0')+'-'+name.toLowerCase()+'-'+stage.toLowerCase()+'.png';
  await writeFile(join(output,file),png,{flag:'wx'});
  portraits.push({form,name,stageIndex,stage,rank,file,bytes:png.length,sha256});
 }
} finally {
 await browser.close();
}
// Publish the manifest last. An interrupted export never looks complete.
const manifest = {schema:'axo-hatchery-portraits/v1',width:size,height:size,mimeType:'image/png',portraits};
await writeFile(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log('Exported '+portraits.length+' portraits and manifest.json to '+output);
