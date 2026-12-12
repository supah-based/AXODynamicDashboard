import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {illustrations,pickArt,makePhoto,changePost,keyboard,setupPost,communityPost} from './axo-telegram-post.mjs';
import {majorEvents} from './axo-telegram.mjs';
import {fixture} from './test-telegram-fixture.mjs';
const at=Date.now(),hex=n=>'0x'+String(n).padStart(40,'0');
const row=(chain='base')=>({quality:'current',risk:{status:'screened',fresh:true},project:{chain,
 address:chain==='solana'?'A'.repeat(44):hex(42),pair:chain==='solana'?'B'.repeat(44):hex(7),symbol:'AXOTEST',
 price:0.00000001234,marketCap:1500000,liquidity:120000,volume24:90000,provider:'DEX Screener',seenAt:at}});
const event=(p,metric='price',from=p[metric]*.5)=>({chain:p.chain,kind:'project',metric,address:p.address,pool:p.pair,from,to:p[metric],
 fromAt:at-15*60000,toAt:at,source:p.provider});
assert.equal(majorEvents({rows:[row()]},[event(row().project)],at).length,0);
const testPost=changePost(event(row().project),row(),100);
assert.match(testPost.caption,/\+100\.0% in 15m/);
assert.match(testPost.caption,/\$0\.00000001234/);
assert.match(testPost.caption,/Why it matters/);
assert.equal(illustrations.length,20);
const photos=new Set();
for(const art of illustrations){
 const data=await makePhoto(testPost,art,-100123456);
 const bytes=Buffer.from(await data.get('photo').arrayBuffer());
 assert(bytes.length>10000&&bytes.length<1e7);
 assert.equal(bytes.readUInt16BE(0),0xffd8);
 photos.add(createHash('sha256').update(bytes).digest('hex'));
}
assert.equal(photos.size,20);
const used=new Set();
for(const theme of ['discovery','rally','turnover','depth','drain','caution','chain','community']){
 const recent=[];
 const count=['discovery','rally'].includes(theme)?10:4;
 for(let i=0;i<count;i++){const k=pickArt(theme,recent);assert(!recent.includes(k));recent.push(k);used.add(k);}
 if(theme==='rally')assert.equal(used.size,20,'both selective alert paths rotate the full image set');
 assert.equal(pickArt(theme,recent),recent[0]);
}
assert.equal(used.size,20);
for(const chain of ['solana','base','bsc','robinhood','arc']){
 const r=row(chain),p=r.project;
 assert.equal(majorEvents({rows:[r]},[event(p),event(p,'liquidity',200000),event(p,'volume24')],at).length,0);
 const f=fixture(at,1,chain);
 const posts=[...majorEvents(f.sample,[],at,f.readSetup),...majorEvents({rows:[f.row]},[f.buy],at,f.readSetup)];
 assert.equal(posts.length,2);assert.equal(posts[0].theme,'discovery');assert.equal(posts[1].theme,'rally');
 assert.match(posts[0].caption,/96\/100/);assert.match(posts[1].caption,/\$35K buy/);
 assert.match(posts[0].caption,/volume rate.*trade rate/);assert.match(posts[0].caption,/Holder trend unavailable/);
 for(const item of posts){
  const p=f.project;
  const [first,others]=keyboard(item).inline_keyboard;
  assert.equal(new URL(first[0].url).searchParams.get('pool'),p.pair);
  assert.equal(others[0].url,'https://dexscreener.com/'+chain+'/'+p.pair);
  if(['base','bsc','solana'].includes(chain))assert(others[1].url.endsWith('/'+p.address));
  else assert.equal(others.length,1);
  assert(item.caption.length<1024&&item.caption.includes(p.address));
  assert.equal(item.caption.includes('undefined'),false);
 }
}
const bad=row();bad.project.symbol='<b>SCAM</b>';
assert.doesNotMatch(changePost(event(bad.project),bad,100).caption,/SCAM/);
assert.equal(setupPost({conviction:80,expiresAt:at+20000,observedAt:at},row()).theme,'discovery');
assert.equal(communityPost(['8 accounts liked research'],at).theme,'community');
console.log('PASS 20 distinct photos, event-specific rotation, captions, exact token/pool routes on five chains and unsupported route suppression.');
