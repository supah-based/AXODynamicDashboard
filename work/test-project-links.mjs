import assert from 'node:assert/strict';
import Links from './axo-project-links.cjs';
const token='0x'+'1'.repeat(40),pool='0x'+'2'.repeat(64);
const sol='So11111111111111111111111111111111111111112',solPool='A'.repeat(44);
for(const chain of ['ethereum','base','bsc','solana','robinhood','arc']){
 const address=chain==='solana'?sol:token,pair=chain==='solana'?solPool:pool.slice(0,42);
 const links=Links.project({chain,address,pair,url:'https://evil.example/home'});
 assert.equal(links.dex,'https://dexscreener.com/'+chain+'/'+pair);
 if(['arc','robinhood'].includes(chain)){
  assert.equal(links.gmgn,'https://gmgn.ai/'+chain+'/token/'+address);assert.equal(links.matcha,null);assert.equal(links.dextools,null);continue;
 }
 assert.equal(links.matcha,'https://matcha.xyz/tokens/'+(chain==='bsc'?'bnb':chain)+'/'+address);
 assert.equal(links.gmgn,'https://gmgn.ai/'+({ethereum:'eth',solana:'sol'}[chain]||chain)+'/token/'+address);
 assert.equal(links.dextools,'https://www.dextools.io/app/'+({ethereum:'ether',bsc:'bnb'}[chain]||chain)+'/pair-explorer/'+pair);
 assert.equal(new URL(links.matcha).search,'','No amount, approval or trade execution parameters');
}
assert.equal(Links.project({chain:'base',address:token,pool}).dextools,null,'32-byte pool ID cannot be assumed to be a pair address');
assert.equal(Links.project({chain:'base',address:token,pool}).dex,'https://dexscreener.com/base/'+pool);
assert.equal(Links.project({chain:'base',address:token,pair:'bad'}).dex,null);
for(const p of [{chain:'unknown',address:token,pool},{chain:'base',address:token+'?recipient=other',pair:pool},{chain:'solana',address:'0'.repeat(44),pair:solPool}]){
 assert.deepEqual(Links.project(p),{gmgn:null,dextools:null,dex:null,dexExact:false,matcha:null,matchaExact:false});
}
console.log('PASS direct external routes, BNB slug, Solana case, invalid and unsupported identities, no generic homepages or execution parameters.');
