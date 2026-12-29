import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const expectedVersion=process.env.AXO_TEST_VERSION||JSON.parse(await fs.readFile(new URL('../package.json',import.meta.url),'utf8')).version;
const base=process.env.AXO_TEST_URL||'http://127.0.0.1:43187',origin=new URL(base).origin;
const html=await (await fetch(base)).text(),scripts=[...new Set([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m=>m[1]))];
const sheet=await fetch(origin+'/terminal.css');
const sentinel=await fetch(origin+'/api/sentinel');
assert.equal(sentinel.status,200);
const brief=await sentinel.json();
assert.equal(brief.lab.groups.length,6);
assert.equal(brief.flow.networks.length,5);
assert(!('alerts' in brief||'plans' in brief||'rules' in brief));
assert.equal((await fetch(origin+'/api/sentinel?private=1')).status,401);
assert.equal((await fetch(origin+'/sentinel-sw.js')).status,200);
assert.match((await fetch(origin+'/sentinel.css')).headers.get('content-type'),/text\/css/);
assert.equal(sheet.status,200);assert.match(sheet.headers.get('content-type'),/text\/css/);
const typefaces=[...(await sheet.text()).matchAll(/url\('(\/type\/[a-z-]+\.woff2)'\)/g)].map(m=>m[1]);
assert.equal(new Set(typefaces).size,3);
for(const url of typefaces){
 const res=await fetch(origin+url);
 assert.equal(res.status,200,url);assert.equal(res.headers.get('content-type'),'font/woff2');
 assert.equal(Buffer.from(await res.arrayBuffer()).toString('ascii',0,4),'wOF2');
}
for(let i=0;i<scripts.length;i+=6)await Promise.all(scripts.slice(i,i+6).map(async url=>{assert(url.startsWith('/'));const r=await fetch(origin+url);assert.equal(r.status,200,url);assert.match(r.headers.get('content-type'),/javascript/);assert((await r.text()).length>10,url);}));
const release=await (await fetch(origin+'/api/release')).json();assert.equal(release.version,expectedVersion,'Running server must match the requested release; restart after updating assets');assert(['startup-git','unknown','deployment-environment','build-manifest'].some(s=>release.source.startsWith(s)));assert(!JSON.stringify(release).includes('C:\\Users'));
const quality=await (await fetch(origin+'/api/intelligence-quality')).json();assert.equal(quality.streamSchema,2);assert(quality.capabilities.manage_inbox);assert(quality.capabilities.investigate);assert(quality.capabilities.add_card);
for(const route of ['/api/personal-workspace','/api/signal-inbox','/api/accounting','/api/community/own','/api/community-lab/own','/api/hatchery-heat'])assert.equal((await fetch(origin+route)).status,401,route+' requires signed ownership');
for(const route of ['/api/personal-workspace','/api/signal-inbox','/api/accounting','/api/community','/api/community-lab','/api/project-evidence','/api/hatchery-heat/vote','/api/hatchery-heat/scout-preview','/api/hatchery-heat/scout']){const r=await fetch(origin+route,{method:'POST',headers:{origin,'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({action:'interest',project:{chain:'base',address:'0x'+'a'.repeat(40)}})});assert.equal(r.status,401,route+' refuses unsigned mutation before source work');}
console.log('PASS all '+scripts.length+' dashboard script routes, build/capability metadata, private read isolation and unsigned mutation gates. No wallet signatures, model calls or trades executed.');
