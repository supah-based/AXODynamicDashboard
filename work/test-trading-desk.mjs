import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import Desk from './axo-trading-desk-model.cjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {createChainApi,normalizeGecko} from './axo-chain-api.mjs';
import {createSecurityApi} from './axo-security-api.mjs';
import {createHistoryApi} from './axo-history-api.mjs';
import {createChainRpc} from './axo-chain-rpc.mjs';
import {createAlchemyPoolDiscovery} from './axo-alchemy-pool-discovery.mjs';
import Assets from './axo-stablecoins.cjs';

let now=Date.now();
const evm=(i,width=40)=>'0x'+i.toString(16).padStart(width,'0');
const clone=structuredClone;
function pool(chain,i,change={}){
 const address=chain==='solana'?'3'.repeat(31)+String(i):evm(i);
 const pair=chain==='solana'?'2'.repeat(31)+String(i):evm(i+100,chain==='arc'?64:40);
 return {
  id:chain+':'+pair,chain,address,pair,name:'Token '+chain+i,symbol:'TK'+i,provider:'GeckoTerminal',price:.05,
  seenAt:now-30000,createdAt:now-5400000,liquidity:37000,marketCap:350000,fdv:800000,
  volume5:2200,volume1:9000,volume6:27000,volume24:100000,change1:8,change24:12,changes:{m5:2,h1:8,h24:12},
  transactions:{m5:{buys:12,sells:5},h1:{buys:78,sells:44}},participants:{m5:{buyers:8,sellers:4,unique:10},h1:{unique:70}},
  ...change
 };
}
const all=Desk.CHAIN_IDS.map(chain=>pool(chain,1));
const dip=pool('arc',2,{change24:-25,changes:{m5:0,h1:8,h24:-25}});
const severe=pool('base',2),mismatch=pool('bsc',2),unknownCap=pool('base',3,{marketCap:null}),late=pool('robinhood',2,{seenAt:now-320000});
const holder=p=>({chain:p.chain,address:p.address,source:'GoPlus',status:'available',receivedAt:now-40000,
 checks:['is_honeypot','cannot_sell_all','owner_change_balance'].map(key=>({key,value:'0'})),
 holderCount:1000,concentration:{share:.3,addresses:10}});
const otherPool=pool('arc',3).pair;
const market=createTradingDesk({
 now:()=>now,getPools:()=>[...all,dip,severe,mismatch,unknownCap,late,pool('arc',4,{name:'USD Coin',symbol:'USDC',address:Assets.canonical.arc.stable[0]}),pool('arc',5,{curve:true}),pool('base',4,{seenAt:now+1000}),pool('arc',6,{volume5:10000})],
 getRisk:p=>p.address===severe.address&&p.chain==='base'?{...holder(p),checks:[{key:'is_honeypot',label:'Honeypot',value:'1'}]}:
  p.address===mismatch.address&&p.chain==='bsc'?{...holder(p),address:evm(98)}:p.chain==='solana'?null:holder(p),
 getSimulation:p=>p.chain==='arc'?{chain:p.chain,address:p.address,pool:otherPool,receivedAt:now-30000,isHoneypot:true}:null,
 getChain:()=>({status:'available',sources:[{id:'top',provider:'GeckoTerminal',status:'available',fetchedAt:now-30000}],dex:{status:'live',receivedAt:now-60000,data:{volume:1000000,change:5},source:'DefiLlama'}}),
 getMarkets:()=>({status:'live',receivedAt:now-20000,data:[{symbol:'btc',price:62000,change:1,sourceTime:new Date(now-90000).toISOString()}]}),
 getChanges:()=>[{...dip,pool:dip.pair,kind:'project',metric:'liquidity',change:-20,toAt:now-60000}]
});
const d=market.snapshot();
assert.equal(d.chains.length,5);
assert.equal(d.bitcoin.price,62000);
assert.equal(d.changes[0].pool,dip.pair);
assert.equal(d.rows.find(r=>r.project.address===mismatch.address&&r.project.chain==='bsc').holders,null);
assert.equal(d.rows.find(r=>r.project.address===dip.address&&r.project.chain==='arc').risk.excluded,false,'Mismatched pool may not supply execution evidence');
const active=Desk.select(d.rows,{},now);
assert.deepEqual(new Set(active.slice(0,5).map(r=>r.project.chain)),new Set(Desk.CHAIN_IDS));
assert(active.every(r=>r.project.marketCap!==null&&r.risk.excluded===false&&Desk.fresh(r.project.seenAt,now)));
assert(!active.some(r=>r.project.address===evm(6)),'Inconsistent short windows cannot qualify');
assert(!d.rows.some(r=>r.project.symbol==='USDC'||r.project.address===evm(5)),'Stablecoins and launch-curve reserves stay out of DEX screens');
assert.equal(Desk.select(d.rows,{chain:'arc',mode:'rebound'},now)[0].project.address,dip.address);
assert(Desk.select(d.rows,{mode:'momentum'},now).every(r=>r.activity.pace>=1.5));
assert.equal(Desk.select(d.rows,{chain:'base',query:unknownCap.address,maxCap:null},now).length,1);
assert.equal(Desk.select(d.rows,{chain:'base',query:unknownCap.address},now).length,0,'FDV is never substituted for missing circulating cap');
assert.equal(Desk.select(d.rows,{mode:'following'},now,new Set([Desk.tokenKey(severe)]))[0].risk.excluded,true);
assert.equal(Desk.select(d.rows,{screened:true,chain:'solana'},now).length,0);
assert.equal(Desk.select(d.rows,{},now+300000).length,0,'A previously painted response cannot keep an expired market on the active screen');
assert.deepEqual(Desk.select(d.rows,{query:all[0].address.replace(/1$/,'2')},now).map(r=>r.project.address),[],'Exact Solana case and bytes are preserved');
assert.equal(Desk.select(d.rows,{query:dip.pair},now)[0].project.address,dip.address,'A pool address resolves the same exact token and pool');

const signalRow=(project,fields={})=>({project,quality:'current',risk:{excluded:false},...fields});
const strong=pool('base',7,{change1:22,transactions:{h1:{buys:20,sells:10}}});
const weak=pool('arc',7,{change1:-29,volume24:null,transactions:{h1:{buys:15,sells:null}}});
const quiet=pool('solana',7,{change1:0,volume24:0,transactions:{m5:{buys:0,sells:0},h1:{buys:0,sells:0}}});
const unchecked=[
 signalRow({...strong,pair:evm(777),seenAt:strong.seenAt-1000,transactions:{h1:{buys:200,sells:0}}}),
 signalRow(pool('robinhood',7,{change1:300}),{risk:{excluded:true}}),
 signalRow(pool('robinhood',8,{change1:360,seenAt:now-Desk.MARKET_MAX_AGE-1})),
 signalRow(pool('bsc',7,{change1:-500}),{quality:'conflict'}),
 signalRow(pool('bsc',8,{change1:-600,seenAt:now+1})),
 signalRow(pool('arc',8,{change1:-650}),{outside:true})
];
const signalRows=[signalRow(strong),signalRow(weak),signalRow(quiet),...unchecked];
const signals=Desk.signals(signalRows,now,'h1');
assert.equal(signals.sampleSize,signalRows.length);
assert.equal(signals.pools,3,'One current pool per token; conflict, severe, stale, future and unsampled rows are omitted');
assert.deepEqual(signals.trades,{window:'h1',pools:2,buys:20,sells:10,buyShare:2/3});
assert.deepEqual(signals.liquidity,{pools:2,usd:74000,volume24:100000});
assert.deepEqual([signals.gainers,signals.losers,signals.withChange],[1,1,3]);
assert.deepEqual(signals.movers.map(p=>Desk.poolKey(p)),[Desk.poolKey(weak),Desk.poolKey(strong)]);
assert.deepEqual(Desk.signals(signalRows,now,'m5').trades,{window:'m5',pools:1,buys:0,sells:0,buyShare:null},'A complete zero window stays distinct from missing counts');
assert.equal(Desk.signals(signalRows,now,'h24').trades.pools,0);
assert.equal(Desk.signals(signalRows,now+Desk.MARKET_MAX_AGE+2,'h1').newestAt,null);
const unsorted=[signalRow(strong),signalRow(weak),signalRow({...quiet,change1:null})];
assert.deepEqual(Desk.select(unsorted,{sort:'change1',direction:'asc'},now).map(r=>r.project.change1),[-29,22,null]);
assert.deepEqual(Desk.select(unsorted,{sort:'change1',direction:'desc'},now).map(r=>r.project.change1),[22,-29,null]);

const mature=now-30*3600000;
const runner=(chain,i,extra={})=>pool(chain,i,{
 createdAt:mature,volume5:2400,volume1:15600,volume6:60000,volume24:195000,changes:{m5:2,h1:3},...extra
});
const expanding=Array.from({length:5},(_,i)=>signalRow(runner('base',10+i)));
const concentrated=Array.from({length:5},(_,i)=>signalRow(runner('arc',10+i,i===0?{volume5:32000,volume1:50000}:{})));
const cooling=Array.from({length:5},(_,i)=>signalRow(runner('bsc',10+i,{volume5:i===0?0:500,volume1:11500,volume24:160000,changes:{m5:-2,h1:3}})));
const partial=Array.from({length:11},(_,i)=>signalRow(runner('robinhood',10+i,i<5?{}:{createdAt:i===5?null:now-15*60000})));
const partialRows=[
 signalRow({...expanding[0].project,pair:evm(777),seenAt:now-41000,volume5:9500}),
 signalRow(runner('base',21,{volume1:2400})),
 signalRow(runner('base',22,{changes:{m5:null,h1:3}})),
 signalRow(runner('base',23,{liquidity:9999})),
 signalRow(runner('base',24,{volume5:200,volume1:800})),
 signalRow(runner('base',25,{volume5:40000,volume1:30000})),
 signalRow(runner('solana',1),{risk:{excluded:true}}),
 signalRow(runner('solana',2,{seenAt:now-Desk.MARKET_MAX_AGE-1})),
 signalRow(runner('solana',3,{seenAt:now+1})),
 signalRow(runner('solana',4,{observationStatus:'stale'})),
 signalRow(runner('solana',5),{quality:'conflict'}),
 signalRow(runner('solana',6),{outside:true})
];
const rotationRows=[...expanding,...concentrated,...cooling,...partial,...partialRows];
const fast=Desk.rotation(rotationRows,now,'m5');
const byChain=Object.fromEntries(fast.chains.map(row=>[row.chain,row]));
assert.deepEqual(fast.chains.map(x=>x.state),['empty','broadening','cooling','limited','concentrated']);
assert.deepEqual([byChain.base.pools,byChain.base.comparable,byChain.base.pace,byChain.base.breadth],[9,5,2,1]);
assert.deepEqual([byChain.robinhood.comparable,byChain.robinhood.pools],[5,11],'Five comparable pools need at least half the screened sample');
assert.equal(byChain.base.drivers[0].delta,1200);
assert.equal(byChain.base.newestAt,now-30000);
assert.equal(byChain.base.drivers[0].project.pair,expanding[0].project.pair,'Older alternate pools cannot skew the token sample');
assert.equal(byChain.arc.drivers[0].project.pair,concentrated[0].project.pair);
assert(byChain.arc.concentration>.5);
assert.equal(byChain.bsc.drivers[0].pace,0);
assert.equal(Desk.rotation(expanding,now,'h1').chains[1].pace,2,'Hour pace uses the preceding 23 hours');
assert.equal(Desk.rotation(expanding,now+Desk.MARKET_MAX_AGE).chains[1].pools,0);
const followed=Desk.followThrough({...expanding[0],activity:{sustained:true}},now);
assert.deepEqual([followed.state,followed.sustained,followed.m5.baseline,followed.h1.baseline],['building',true,1200,7800]);
assert.equal(Desk.followThrough(cooling[1],now).state,'fading');
assert.equal(Desk.followThrough(signalRow(runner('base',19,{changes:{m5:2,h1:-1}})),now).state,'burst');
assert.equal(Desk.followThrough(signalRow(runner('base',20,{createdAt:now-2*3600000})),now).h1,null);
assert.equal(Desk.followThrough(signalRow(runner('base',26,{createdAt:now-2*3600000})),now).state,'incomplete');
assert.equal(Desk.followThrough(partialRows.at(-1),now).state,'unavailable');
assert.equal(Desk.followThrough(partialRows[1],now).m5,null,'A zero prior interval yields no ratio');
assert.equal(Desk.followThrough(partialRows[5],now).m5,null,'Impossible overlapping volumes yield no ratio');
const publishedRotation=createTradingDesk({getPools:()=>expanding.map(r=>r.project),now:()=>now}).rotationContext('base');
assert.deepEqual(publishedRotation.data.windows.map(w=>[w.label,w.prior,w.chains.length]),[['5m','55m',1],['1h','23h',1]]);
assert.equal(publishedRotation.data.windows[0].chains[0].drivers[0].pool,expanding[0].project.pair);
assert.equal(publishedRotation.data.windows[0].chains[0].drivers[0].provider,'GeckoTerminal');

const raw=JSON.parse((await fs.readFile('work/chain-probe-base.json','utf8')).replaceAll('"base_0x','"arc_0x'));
const tx=raw.data[0].attributes.transactions.m5;
Object.assign(tx,{buys:9,sells:3,buyers:7,sellers:2,unique_traders:8});
const arc=normalizeGecko(raw,'arc',now);
assert.equal(arc.length,20);
assert.deepEqual(arc[0].participants.m5,{buyers:7,sellers:2,unique:8});
const malformed=clone(raw);malformed.data[0].attributes.transactions.m5.unique_traders=50;
assert.equal(normalizeGecko(malformed,'arc',now)[0].participants.m5.unique,null);
let primary=0,fallback=0,native=0;
const marketSea=pool('arc',3),nativeRow=pool('arc',4);
const toDs=p=>({
 chainId:p.chain,pairAddress:p.pair,baseToken:{address:p.address,symbol:p.symbol,name:p.name},
 priceUsd:String(p.price),liquidity:{usd:p.liquidity},volume:{h1:p.volume1},txns:p.transactions
});
const chain=createChainApi({
 now:()=>now,getState:()=>({feeds:{}}),getSeeds:()=>[marketSea],getNativeSeeds:async()=>{native++;return {projects:[nativeRow],sources:[]}},
 gecko:{get:async url=>{primary++;assert.match(url,/\/networks\/arc\/(?:pools|new_pools)/);throw Error('provider cooldown')}},
 dex:{get:async url=>{
  fallback++;
  if(new URL(url).searchParams.get('q')==='Arc')return {at:now-12000,data:{pairs:[toDs(nativeRow)]}};
  assert.match(url,/tokens\/v1\/arc/);
  return {at:now-10000,data:[toDs(marketSea),toDs({...marketSea,chain:'base'}),toDs(pool('arc',7))]};
 }}
});
const [a,b]=await Promise.all([chain.snapshot('arc'),chain.snapshot('arc')]);
assert.deepEqual(a,b);assert.equal(primary,2);assert.equal(fallback,2);assert.equal(native,1);
assert.equal(a.status,'partial');assert(a.pools.every(p=>p.address===marketSea.address||p.address===nativeRow.address));
assert.equal(a.pools.find(p=>p.address===marketSea.address).seenAt,now-10000,'The newest exact DEX observation keeps its own fetch time');

const previewKey='fixture-alchemy-trading-credential',newArc=pool('arc',8),previewRequests=[];
const unconfigured=createAlchemyPoolDiscovery({fetchImpl:()=>{throw Error('Missing configuration should never request the preview');}});
assert.equal((await unconfigured.discover('base')).source.status,'not_configured');
let previewNow=now,previewDenied=false;
const preview=createAlchemyPoolDiscovery({
 apiKey:previewKey,now:()=>previewNow,fetchImpl:async (url,options)=>{
  const u=new URL(url);
  assert.equal(u.hostname,'api.g.alchemy.com');
  assert.equal(u.pathname,'/trading/v1/'+previewKey+'/pools/new');
  assert.equal(u.searchParams.get('pageSize'),'10');
  assert.equal(options.redirect,'error');
  const network=u.searchParams.get('network');
  previewRequests.push(network);
  if(previewDenied)return new Response(JSON.stringify({error:previewKey}),{status:401});
  const row={network:'arc-mainnet',tokenAddress:newArc.address,poolAddress:newArc.pair,createdAt:new Date(newArc.createdAt).toISOString(),
   priceUsd:'1000',liquidityUsd:'500000',volumeUsd:'200000',buys:12,sells:14};
  return new Response(JSON.stringify({pageKey:null,data:[
   row,row,{...row,network:'base-mainnet'}, {...row,poolAddress:'0x1'},{...row,createdAt:new Date(previewNow+60000).toISOString()}
  ]}));
 }
});
const previewDiscovery=await preview.discover('arc');
assert.equal(previewDiscovery.source.returned,1);
assert.equal(previewDiscovery.seeds[0].pair,newArc.pair);
assert.equal(Object.hasOwn(previewDiscovery.seeds[0],'price'),false);
assert(!JSON.stringify(previewDiscovery).includes(previewKey));

const previewChain=createChainApi({
 now:()=>previewNow,getState:()=>({feeds:{}}),getPreviewSeeds:preview.discover,
 gecko:{get:async()=>{throw Error('provider cooldown');}},
 dex:{get:async url=>{
  if(new URL(url).searchParams.has('q'))return {at:previewNow,data:{pairs:[]}};
  assert.equal(new URL(url).pathname,'/tokens/v1/arc/'+newArc.address);
  return {at:previewNow,data:[toDs({...newArc,pair:dip.pair}),toDs({...newArc,chain:'base'}),toDs(newArc)]};
 }}
});
const previewSnapshot=await previewChain.snapshot('arc');
assert.equal(previewSnapshot.pools.length,1);
assert.equal(previewSnapshot.pools[0].pair,newArc.pair);
assert.equal(previewSnapshot.pools[0].price,newArc.price,'Market values belong to the exact DEX observation');
assert.match(previewSnapshot.pools[0].sourceSample,/Alchemy discovery/);
assert.equal(previewSnapshot.pools[0].createdAt,newArc.createdAt);
assert.equal(previewSnapshot.pools[0].createdAtSource,'Alchemy Trading API');
assert.deepEqual(previewRequests,['arc-mainnet']);
assert(!JSON.stringify(previewSnapshot).includes(previewKey));
const oldGecko=clone(raw);
oldGecko.data=Array.from({length:14},(_,i)=>{
 const quote=clone(raw.data[0]),address=evm(240+i),pair=evm(430+i,64),id='arc_'+address;
 oldGecko.included.push({id,type:'token',attributes:{address,name:'Fixture '+i,symbol:'FIX'+i}});
 quote.id='arc_'+pair;quote.attributes.address=pair;quote.attributes.reserve_in_usd='50000';
 quote.attributes.pool_created_at=new Date(now-2*86400000).toISOString();
 quote.relationships.base_token.data.id=id;
 return quote;
});
let missingRecentReads=0;
const missingRecent=createChainApi({now:()=>now,getState:()=>({feeds:{}}),getPreviewSeeds:preview.discover,
 gecko:{get:async()=>({at:now,data:oldGecko})},
 dex:{get:async url=>{
  missingRecentReads++;
  assert.equal(new URL(url).pathname,'/tokens/v1/arc/'+newArc.address,'Only the new exact lead needs a follow-up when existing samples are current');
  return {at:now,data:[toDs(newArc)]};
 }}
});
const recentFilled=await missingRecent.snapshot('arc');
assert.equal(missingRecentReads,1);
assert.equal(recentFilled.pools.find(p=>p.pair===newArc.pair).createdAtSource,'Alchemy Trading API');
assert.deepEqual(previewRequests,['arc-mainnet'],'The cached discovery result is reusable by the collector');

previewNow+=1000;
previewDenied=true;
const denied=await preview.discover('base');
assert.equal(denied.source.httpStatus,401);
assert(!JSON.stringify(denied).includes(previewKey));

const bnbSeed=pool('bsc',8);
let bnbSeedReads=0,bnbPoolReads=0;
const coldChain=createChainApi({
 now:()=>now,getState:()=>({feeds:{}}),getPreviewSeeds:preview.discover,
 getCandidateSeeds:async chain=>{assert.equal(chain,'bsc');bnbSeedReads++;return [bnbSeed,{...marketSea,seenAt:now}];},
 gecko:{get:async()=>{throw Error('provider cooldown');}},
 dex:{get:async url=>{
  if(new URL(url).searchParams.get('q')==='PancakeSwap')return {at:now,data:{pairs:[toDs({...marketSea,seenAt:now})]}};
  bnbPoolReads++;
  assert.equal(new URL(url).pathname,'/tokens/v1/bsc/'+bnbSeed.address);
  return {at:now,data:[toDs(bnbSeed)]};
 }}
});
const bnbSnapshot=await coldChain.snapshot('bsc');
assert.equal(bnbSeedReads,1);
assert.equal(bnbPoolReads,1);
assert.deepEqual(bnbSnapshot.pools.map(p=>p.address),[bnbSeed.address]);
assert.equal(bnbSnapshot.status,'partial');
assert.equal(bnbSnapshot.sources.find(s=>s.id==='alchemy-new').status,'unavailable');
assert.deepEqual(previewRequests,['arc-mainnet','base-mainnet'],'A rejected preview key backs off across chains');
previewNow+=1800001;
previewDenied=false;
assert.equal((await preview.discover('arc')).source.status,'available','A later grant of preview access is detected after the cooldown');

const key='fixture-credentials-for-test';
const rpcCalls=[];
let rpcNow=now,bnbDenied=true,metadataAvailable=true;
const rpc=createChainRpc({apiKey:key,now:()=>rpcNow,source:{get:async (url,options)=>{
 const host=new URL(url).hostname,request=JSON.parse(options.body);
 assert(!url.includes(key));
 const authenticated=host.endsWith('.g.alchemy.com');
 assert.equal(options.headers.authorization,authenticated?'Bearer '+key:undefined);
 rpcCalls.push({host,method:request.method,params:request.params});
 if(bnbDenied&&host==='bnb-mainnet.g.alchemy.com')throw Object.assign(Error('Rejected'),{status:403});
 if(!metadataAvailable&&request.method==='alchemy_getTokenMetadata')throw Error('Token API unavailable');
 const values={
  eth_chainId:host==='eth-mainnet.g.alchemy.com'?'0x1':['bnb-mainnet.g.alchemy.com','bsc-dataseed.bnbchain.org'].includes(host)?'0x38':'0x2105',eth_blockNumber:'0x1234',eth_getCode:'0x1234',
  eth_call:request.params[0]?.data==='0x313ce567'?'0x'+(18).toString(16).padStart(64,'0'):'0x'+(9007199254740993180000000000000001n).toString(16).padStart(64,'0'),
  alchemy_getTokenMetadata:{name:' Fixture ',symbol:'FIX',decimals:6},
  getGenesisHash:'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
  getSlot:123456,
  getAccountInfo:{context:{slot:123456},value:{owner:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',data:{parsed:{type:'mint',info:{isInitialized:true,decimals:6,supply:'100000001',mintAuthority:null,freezeAuthority:'1'.repeat(32)}}}}}
 };
 return {at:rpcNow,data:{jsonrpc:'2.0',id:1,result:values[request.method]}};
}}});
assert.equal((await rpc.head('bsc')).provider,'Public RPC');
assert.equal(rpc.localHead('bsc').height,4660);
assert.equal(rpc.localHead('bsc').alchemyStatus,'access_denied');
assert.equal((await rpc.token({chain:'bsc',address:pool('bsc',1).address})).metadata,null);
assert.equal(rpcCalls.filter(c=>c.host==='bnb-mainnet.g.alchemy.com').length,1);
assert.equal((await rpc.head('arc')).status,'unavailable','Wrong-chain fallback cannot provide a block');
assert.equal((await rpc.head('ethereum')).provider,'Alchemy');
assert.equal((await rpc.token({chain:'ethereum',address:pool('base',1).address})).kind,'contract');
const contract=await rpc.token({chain:'base',address:pool('base',1).address});
assert.equal(contract.provider,'Alchemy');
assert.equal(contract.amount,'9007199254740993.180000000000000001');
assert.deepEqual(contract.metadata,{name:'Fixture',symbol:'FIX',observedAt:now});
assert.equal(contract.decimals,18);
assert(rpcCalls.some(c=>c.method==='alchemy_getTokenMetadata'&&c.params[0]===pool('base',1).address));
assert(rpcCalls.some(c=>c.method==='eth_call'&&c.params[0].data==='0x18160ddd'&&c.params[1]==='0x1234'));
const standardMetadata=await rpc.metadata({chain:'base',address:pool('base',1).address});
assert.deepEqual(standardMetadata,{status:'available',source:'Alchemy Token API',chain:'base',address:pool('base',1).address,name:'Fixture',symbol:'FIX',observedAt:now});
assert.equal(await rpc.metadata({chain:'arc',address:pool('arc',1).address}),null,'Metadata from a wrong chain is rejected');
assert.equal(await rpc.metadata({chain:'solana',address:pool('solana',1).address}),null,'The ERC-20 metadata method is not used for Solana');
metadataAvailable=false;
const rpcOnly=await rpc.token({chain:'base',address:pool('base',2).address});
assert.deepEqual([rpcOnly.provider,rpcOnly.amount,rpcOnly.metadata],['Alchemy',contract.amount,null]);
rpcNow+=1800001;
bnbDenied=false;
assert.equal((await rpc.head('bsc')).provider,'Alchemy');
const mint=await rpc.token({chain:'solana',address:pool('solana',1).address});
assert.deepEqual([mint.amount,mint.mintAuthority,mint.freezeAuthority],['100.000001','disabled','active']);

let contractCalls=0;
const deskApi=createTradingDesk({getPools:()=>[marketSea],getContract:()=>{contractCalls++;return contract;},now:()=>now});
async function callDesk(path,method='GET'){
 let status,body;
 assert.equal(await deskApi.handle({method},{writeHead(v){status=v;},end(v){body=JSON.parse(v);}},new URL(path,'https://axo.test')),true);
 return {status,body};
}
const route='/api/trading-desk/contract?';
assert.equal((await callDesk(route+'chain=arc&address='+marketSea.address)).status,400);
assert.equal((await callDesk(route+new URLSearchParams({chain:'base',address:marketSea.address,pool:marketSea.pair}))).status,404);
assert.equal(contractCalls,0);
const exactFact=await callDesk(route+new URLSearchParams({chain:'arc',address:marketSea.address,pool:marketSea.pair}));
assert.equal(exactFact.status,200);
assert.equal(exactFact.body.evidence.amount,contract.amount);
assert.equal(contractCalls,1);
assert(!JSON.stringify(exactFact).includes(key));

const historyCalls=[];
const history=createHistoryApi({now:()=>now,fetchImpl:async url=>{
 historyCalls.push(url);
 const tokenId='arc_'+dip.address;
 const data=url.includes('/ohlcv/')?{attributes:{ohlcv_list:[[Math.floor(now/1000)-3600,1,1.2,.8,1,100]]}}:
  {attributes:{address:dip.pair},relationships:{base_token:{data:{id:tokenId}}}};
 return {ok:true,json:async()=>({data,included:[{id:tokenId,attributes:{address:dip.address}}]})};
}});
assert.equal((await history.history({chain:'arc',address:dip.address,pool:dip.pair})).candles.length,1);
assert(historyCalls.every(url=>url.includes('/networks/arc/pools/'+dip.pair)),'Arc v4 history must use the exact 32-byte pool ID');
let requests=0;
const security=createSecurityApi({now:()=>now,fetchImpl:async url=>{
 requests++;
 const contract=new URL(url).searchParams.get('contract_addresses').split(',')[0];
 return {ok:true,json:async()=>({result:{[contract]:{is_honeypot:0}}})};
}});
const background=await security.many([all[1],severe],{background:true});
assert.equal(requests,1,'Missing batch entries may not trigger per-token background retries');
assert.deepEqual(background.map(r=>r.status),['available','unavailable']);
console.log('PASS five-chain fair screening, provenance and age gates, filters, exact pool and holder checks, and bounded public fallback collection.');
