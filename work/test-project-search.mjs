// Isolated project finder. Never opens a wallet, contacts a provider or writes to saved streams.
import assert from 'node:assert/strict';
import {searchProjects} from './axo-project-search.mjs';

const now=1800000000000;
const address='0x'+'ab'.repeat(20),other='0x'+'cd'.repeat(20),pool='0x'+'ef'.repeat(32);
const mint='So11111111111111111111111111111111111111112',solPool='B'.repeat(44);
const sample=(chain='base',token=address,pair=pool,liquidity=100,symbol='AXO',name='Axo Project')=>({
 chainId:chain,pairAddress:pair,baseToken:{address:token,symbol,name},quoteToken:{symbol:'ETH',address:other},
 priceUsd:'1.001',priceChange:{h24:0},liquidity:{usd:liquidity},volume:{h24:234},marketCap:0,
 info:{imageUrl:'https://cdn.dexscreener.com/axo.jpg',header:'https://unknown.example/asset.png'}
});
const local={chain:'base',address:other,pair:address,symbol:'AXO',name:'Axo Beta',seenAt:now-600,price:22,liquidity:420,secret:'unrelated private data'};
let calls=[];
async function lookup(q,rows=[],options={}){
 const {chain,available=true,cached=[],at=now-20,delivery='cached',timeout=2000}=options;
 const source={get:async(url,settings)=>{
  calls.push(url);
  assert.equal(settings.ttl,45000);
  if(!available)throw Error('not available');
  if(options.delayed)return new Promise(()=>{});
  return {at,delivery,data:url.includes('/token-pairs/')?rows:{pairs:rows}};
 }};
 const params=new URLSearchParams({q});if(chain!==undefined)params.set('chain',chain);
 return searchProjects(params,{source,local:()=>cached,now:()=>now,timeout});
}

for(const q of ['', ' ', 'a', '$x', 'a'.repeat(121), '\u0000hello', '0x1234567',pool,'0x'+'0'.repeat(40),'1'.repeat(32)]){
 assert.equal((await lookup(q)).status,400,q);
}
assert.equal((await lookup('AXO',[],{chain:'fake'})).status,400);
assert.equal((await lookup(mint,[],{chain:'base'})).status,400);
assert.equal((await lookup(address,[],{chain:'solana'})).status,400);
assert.equal(calls.length,0);

const rows=[sample('other'),sample('ethereum'),sample('arc',address,'bad'),null,sample('base','0x'+'0'.repeat(40)),sample('arc',other,'0x'+'0'.repeat(64)),
 sample('arc','bad'),sample('bsc',other,pool,9999,'WETH','Wrapped Ether'),sample('base',address,other,50),
 sample('base',address.toUpperCase().replace('0X','0x')),sample('base',other,address,80),
 sample('robinhood',address,pool,40),sample('solana',mint,solPool,90),
 sample('arc',address,pool,888,'AXON','Axon Prime'),sample('arc',other,pool,900,'PEAXO','PEAXO')];
const first=await lookup(' $Axo ',rows);
assert.equal(calls.pop(),'https://api.dexscreener.com/latest/dex/search?q=Axo');
assert.equal(first.status,200);
assert.equal(first.body.partial,false);
assert.equal(first.body.receivedAt,now);
assert.equal(first.body.source,'DEX Screener');
const items=first.body.items;
assert.deepEqual(items.map(i=>i.chain),['base','solana','base','robinhood','arc','arc']);
assert.deepEqual(items.map(i=>i.liquidity),[100,90,80,40,888,900]);
assert.equal(items[0].pair,pool);
assert.equal(items[0].seenAt,now-20);
assert.equal(items[0].imageUrl,'https://cdn.dexscreener.com/axo.jpg');
assert.equal(items[0].bannerUrl,null);
assert.equal(items[0].price,1.001);
assert.equal(items[0].marketCap,0);
assert.equal(items[0].change24,0);
assert.equal(items[0].change1,null);
assert.deepEqual((await lookup('AXO',rows,{chain:'base'})).body.items.map(x=>x.chain),['base','base']);
assert.equal((await lookup('Axo-ProJect',rows,{chain:'all'})).body.items.length,4);
assert.deepEqual((await lookup('nonexistent',rows)).body.items,[]);
assert.equal((await lookup('C++ & me')).status,200);
assert.equal(calls.pop(),'https://api.dexscreener.com/latest/dex/search?q=C%2B%2B%20%26%20me');

// Keep exact matches on different chains. Never use a matching quote token, ticker,
// pool address, invalid pool or non-matching Solana case as the project identity.
const evm=await lookup(address.toUpperCase(),rows);
assert.deepEqual(evm.body.items.map(p=>p.chain),['arc','base','robinhood']);
assert.equal(calls.pop(),'https://api.dexscreener.com/latest/dex/search?q='+address);
const specific=await lookup(address,rows,{chain:'robinhood'});
assert.equal(specific.body.items.length,1);
assert.equal(specific.body.items[0].chain,'robinhood');
assert.equal(calls.pop(),'https://api.dexscreener.com/token-pairs/v1/robinhood/'+address);
const sol=await lookup(mint,[...rows,sample('solana',mint.toLowerCase(),solPool,9999)]);
assert.equal(sol.body.items.length,1);
assert.equal(sol.body.items[0].address,mint);
assert.equal(calls.pop(),'https://api.dexscreener.com/token-pairs/v1/solana/'+mint);
assert.equal((await lookup(other,[sample('base',address,other,100,other,other)])).body.items.length,0);

const old=await lookup('AXO',[sample()],{delivery:'stale-memory',at:now-600000});
assert.equal(old.body.partial,true);
assert.equal(old.body.items[0].seenAt,now-600000);
assert.equal(old.body.items[0].observationStatus,'stale');
const fallback=await lookup('AXO',[],{available:false,cached:[local,{...local,seenAt:now+5},{...local,seenAt:now-86400001}]});
assert.equal(fallback.body.source,'Streams');
assert.equal(fallback.body.partial,true);
assert.equal(fallback.body.items[0].seenAt,local.seenAt);
assert.equal(fallback.body.items[0].price,22);
assert.equal(fallback.body.items[0].observationStatus,'stale');
assert(!JSON.stringify(fallback.body).includes('unrelated private data'));
const combined=await lookup('AXO',[sample()],{cached:[local,{...local,address}]});
assert.equal(combined.body.items.length,2);
assert.equal(combined.body.items.find(p=>p.address===address).price,1.001);
assert.equal((await lookup('AXO',[],{available:false})).status,503);
assert.equal((await lookup('AXO',[],{delayed:true,timeout:10})).status,503);
assert.equal((await lookup('AXO',[],{at:now+100})).status,503);
assert.equal((await lookup('AXO',Array.from({length:24},(_,i)=>sample('base','0x'+i.toString(16).padStart(40,'0'))))).body.items.length,12);
console.log('Project search passed · exact addresses, five chains, ranking, distinct identities, cached fallback and freshness.');
