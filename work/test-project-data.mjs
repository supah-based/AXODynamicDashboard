import assert from 'node:assert/strict';
import {createProjectData} from './axo-project-data.mjs';

const now=1791990000000,chain='base',address='0x'+'1'.repeat(40),pair='0x'+'2'.repeat(40),quote='0x'+'3'.repeat(40);
const geckoRaw={data:[{id:'base_'+pair,type:'pool',attributes:{address:pair,name:'TEST / WETH',pool_created_at:'2026-10-01T00:00:00Z',base_token_price_usd:'1.2',reserve_in_usd:'200000',volume_usd:{m5:'10',h1:'100',h6:'400',h24:'1000'},price_change_percentage:{m5:'1',h1:'2',h6:'3',h24:'4'},transactions:{m5:{buys:1,sells:2},h1:{buys:3,sells:4},h6:{buys:5,sells:6},h24:{buys:7,sells:8}},market_cap_usd:null,fdv_usd:'1200000'},relationships:{base_token:{data:{id:'base_'+address}},quote_token:{data:{id:'base_'+quote}},dex:{data:{id:'fixture-dex'}}}}],included:[{id:'base_'+address,type:'token',attributes:{address,name:'Fixture Token',symbol:'TEST',coingecko_coin_id:'fixture-token'}},{id:'base_'+quote,type:'token',attributes:{address:quote,name:'Wrapped Ether',symbol:'WETH'}}]};
const dexRaw=[{chainId:chain,pairAddress:pair,dexId:'fixture-dex',baseToken:{address,name:'Fixture Token',symbol:'TEST'},quoteToken:{address:quote,symbol:'WETH'},priceUsd:'1.1',liquidity:{usd:190000},volume:{m5:9,h1:90,h6:390,h24:990},priceChange:{m5:.5,h1:1.5,h6:2.5,h24:3.5},txns:{m5:{buys:1,sells:1},h1:{buys:2,sells:3},h6:{buys:4,sells:5},h24:{buys:6,sells:7}},fdv:1100000,pairCreatedAt:Date.parse('2026-10-01T00:00:00Z'),url:'https://dexscreener.com/base/'+pair}];
let remembered=0;
const api=createProjectData({now:()=>now,gecko:{get:async()=>({data:geckoRaw,at:now,delivery:'fresh'})},dex:{get:async()=>({data:dexRaw,at:now-1000,delivery:'fresh'})},profiles:{profile:async()=>({chain,address,asOf:now,status:'available',name:'Fixture Token',symbol:'TEST',coinGeckoId:'fixture-token',description:'Fixture only',descriptionSource:'Fixture',logo:null,websites:[{url:'https://example.com/',label:'Website'}],socials:[],articles:[],gaps:[],sourceUrl:'https://www.geckoterminal.com/base/tokens/'+address})},security:{security:async()=>({status:'available',chain,address,source:'Fixture security',receivedAt:now,holderCount:123,checks:[]})},simulation:{simulation:async q=>({status:'available',...q,source:'Fixture simulation',receivedAt:now,buyTax:0,sellTax:1})},getLocal:()=>[],remember:async()=>{remembered++;return true}});
const d=await api.snapshot({chain,address,pool:pair});
assert.equal(d.schemaVersion,2);assert.equal(d.project.pool,pair);assert.equal(d.pools.length,1);assert.equal(d.market.primary.provider,'CoinGecko Onchain / GeckoTerminal');assert.equal(d.market.primary.price,1.2);assert.deepEqual(d.market.primary.evidenceProviders,['CoinGecko Onchain / GeckoTerminal','DEX Screener']);assert.equal(d.market.comparisons.length,1);assert.equal(d.onchain.contract.holderCount,123);assert.equal(d.onchain.simulation.sellTax,1);assert.equal(d.identity.coinGeckoId,'fixture-token');assert.equal(d.assessment.status,'incomplete');assert.equal(remembered,1);
const again=await api.snapshot({chain,address:address.toUpperCase().replace('0X','0x'),pool:pair.toUpperCase().replace('0X','0x')});assert.deepEqual(again,d);assert.notEqual(again,d);assert.equal(remembered,1);
const absent=await api.snapshot({chain,address,pool:'0x'+'4'.repeat(40)});assert.equal(absent.market.status,'unavailable');assert.equal(absent.market.primary,null);assert.ok(absent.gaps.some(x=>x.includes('requested exact pool')));
let metadataRequests=0,current=now;
const metadata={status:'available',source:'Alchemy Token API',chain,address,name:'On-chain fixture name',symbol:'ALC',observedAt:now};
let returnedMetadata=metadata;
const withAlchemy=createProjectData({
 now:()=>current,gecko:{get:async()=>{throw Error('fixture outage');}},
 dex:{get:async()=>({data:[{...dexRaw[0],baseToken:{address}}],at:current,delivery:'fresh'})},
 getTokenMetadata:async exact=>{assert.deepEqual(exact,{chain,address});metadataRequests++;return returnedMetadata;}
});
const enriched=await withAlchemy.snapshot({chain,address,pool:pair});
assert.equal(enriched.identity.name,metadata.name);
assert.deepEqual(enriched.onchain.tokenMetadata,metadata);
assert.equal(enriched.market.primary.provider,'DEX Screener');
assert.equal(enriched.evidence.find(s=>s.id==='alchemy-token-identity').fetchedAt,now);
await withAlchemy.snapshot({chain,address,pool:pair});
await withAlchemy.snapshot({chain,address,pool:quote});
assert.equal(metadataRequests,1,'Missing and cached pools do not query Alchemy again');
current+=120001;returnedMetadata={...metadata,address:quote};
assert.equal((await withAlchemy.snapshot({chain,address,pool:pair})).onchain.tokenMetadata,null);
current+=120001;returnedMetadata={...metadata,observedAt:current+1000};
assert.equal((await withAlchemy.snapshot({chain,address,pool:pair})).onchain.tokenMetadata,null);
const minimal=createProjectData({now:()=>now,gecko:{get:async()=>{throw Error('fixture outage')}},dex:{get:async()=>{throw Error('fixture outage')}},getLocal:()=>[]});
const missing=await minimal.snapshot({chain:'arc',address});assert.equal(missing.market.status,'unavailable');assert.equal(missing.onchain.metadata.status,'unavailable');assert.equal(missing.onchain.contract.status,'unavailable');assert.equal(missing.onchain.simulation.status,'unavailable');
await minimal.snapshot({chain:'robinhood',address,pool:'0x'+'a'.repeat(64)});
await minimal.snapshot({chain:'ethereum',address});
await minimal.snapshot({chain:'solana',address:'So11111111111111111111111111111111111111112',pool:'So11111111111111111111111111111111111111112'});
await assert.rejects(()=>api.snapshot({chain,address:'bad'}),/invalid exact project/i);
console.log('PASS: integrated CoinGecko Onchain, DEX Screener, metadata, contract checks and exact-pool simulation; source-preserving merge, exact-pool gaps, cache normalization and supported identity edges.');
