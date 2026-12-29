import Crew from './axo-hatchery-networks.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import Desk from './axo-trading-desk-model.cjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {AXO,createEcosystemApi,hatcheryDeskSnapshot} from './axo-ecosystem-api.mjs';

const H=3600000,DAY=24*H,start=Date.UTC(2026,10,1,9);
let at=start,raw=[];
const now=()=>at;
const hex=(n,size=40)=>'0x'+n.toString(16).padStart(size,'0');
function pool(i,fields={}){
 return {chain:'base',address:hex(i),pair:hex(i+300),symbol:'Test'+i,name:'Test token '+i,provider:'GeckoTerminal',
  price:1,seenAt:at,createdAt:start-DAY,liquidity:120000,marketCap:800000,volume1:10000,volume5:2500,volume6:27000,
  volume24:90000,change1:8,change24:16,changes:{m5:2,h1:8,h24:16},
  transactions:{m5:{buys:14,sells:7},h1:{buys:88,sells:66}},...fields};
}
const identity=p=>({chain:p.chain,address:p.address,pool:p.pair});
const checks=(p,bad='')=>({...identity(p),status:'available',receivedAt:at,source:'GoPlus',
 checks:['is_honeypot','cannot_sell_all','owner_change_balance'].map(key=>({key,value:key===bad?'1':'0'}))});
const setup=p=>({identity:identity(p),at,entry:{status:'aligned'},eligible:true,
 technical:{...identity(p),at:at-H,receivedAt:at,rsi14:55,atrPct:4,trend:'rising',status:'available'},
 execution:{status:'simulated-route-observed',at,source:'Example'}});
const btc=price=>({status:'live',source:'Example BTC',receivedAt:at,data:[{symbol:'btc',price,sourceTime:new Date(at).toISOString()}]});
function desk(book,opts={}){return createTradingDesk({now,signalBook:book,getPools:()=>raw,...opts});}
async function scan(d,pools){raw=pools;await d.scan();return d.snapshot().signals;}
const stats=(book,h=1,chain=null)=>book.breakdown.find(b=>b.chain===chain).stats[h];
const recent=book=>book.breakdown[0].recent;

// Compact cards should expose entry evidence without publishing new signals.
{
 const reader=createSignalBook({now}),cards=desk(reader);
 const pools=[pool(1,{changes:{m5:-2,h1:-5,h24:-12}}),pool(2,{boosts:1}),
  pool(3,{transactions:{m5:{buys:8,sells:0}}}),pool(4,{seenAt:at-300001})];
 const snapshot=await scan(cards,pools);
 const row=cards.snapshot().rows.find(r=>r.project.address===hex(1));
 assert.equal(snapshot.live.length,0);
 assert.equal(recent(snapshot).length,0);
 assert.equal(row.entry.conviction,reader.assessEntry(row).conviction);
 assert.ok(row.entry.conviction>0&&row.entry.conviction<=59);
 assert.equal(row.entry.observedAt,at);
 assert.equal(row.entry.expiresAt,at+Desk.MARKET_MAX_AGE);
 assert.equal(row.entry.provider,row.project.provider);
 assert(cards.snapshot().rows.filter(r=>r!==row).every(r=>!r.entry));
 for(const change of [{quality:'stale'},{risk:{excluded:true}},{risk:{status:'warning'}},
  {execution:{status:'restriction'}},{project:{...row.project,change1:null}},
  {project:{...row.project,seenAt:at+1}},{project:{...row.project,transactions:{}}}]){
  assert.equal(reader.cardConviction({...row,...change}),null);
 }
 raw=[];
}

const ids=[],queued=[];
const stable=desk(createSignalBook({now,getSetup:setup,enqueue:id=>queued.push(id),getContract:async p=>{
 ids.push(p);return {...p,status:'available',kind:'contract',provider:'Alchemy',observedAt:at,height:42};
}}),{getRisk:p=>checks(p),getProgression:p=>({identity:{...identity(p),provider:p.provider},status:'available',
 observedAt:p.seenAt,from:at-120000,sustained:true,liquidityPct:1})});
assert.equal(stable.snapshot().signals.lastScan,null);
const allChains=Desk.CHAIN_IDS.map((chain,i)=>pool(i+1,{chain,...(chain==='solana'?{address:'3'.repeat(31)+'2',pair:'4'.repeat(31)+'3'}:
 chain==='arc'?{pair:hex(i+400,64)}:{})}));
let b=await scan(stable,allChains);
assert.equal(b.live.length,5);
assert(stable.snapshot().rows.every(row=>row.entry?.conviction>0&&row.entry.observedAt===row.project.seenAt));
assert.equal(ids.length,1);
assert.deepEqual(ids,queued);
await scan(stable,allChains);stable.snapshot();stable.rotationContext();
assert.equal(ids.length,1,'No repeated lookups from visitors or concurrent refresh');
at+=61000;
b=await scan(stable,allChains.map(p=>({...p,seenAt:at})));
assert.equal(ids.length,2);
assert.notEqual(ids[0].chain,ids[1].chain);
const lead=b.live.find(s=>s.chain==='base');
assert.equal(lead.stage,'review');
assert.equal(lead.rpc.provider,'Alchemy');
assert.equal(lead.conviction,97);
assert.equal(lead.technical.rsi,55);
assert.equal(lead.route.kind,'simulation');
assert.equal(b.costBps,60);
assert(Math.abs(lead.netNow-(9940/10060-1)*100)<1e-10);
assert(Math.abs(lead.breakEven-10060/9940)<1e-10);
assert.equal(Desk.rankedSignals(b,null,1,at+181000).length,0);
assert.equal(stable.rotationContext('base').data.watches[0].conviction,lead.conviction);
assert.equal(stats(b).pending,5);
assert.equal(stats(b,6,'base').pending,1);
const unsafe=desk(createSignalBook({now}),{getRisk:p=>checks(p,p.address===hex(1)?'is_honeypot':p.address===hex(2)?'cannot_sell_all':''),
 getSimulation:p=>p.address===hex(3)?{...identity(p),isHoneypot:true,receivedAt:at}:null});
b=await scan(unsafe,[pool(1),pool(2),pool(3),pool(4,{seenAt:at-300001}),pool(5,{boosts:5}),pool(6,{liquidity:12000}),
 pool(7,{volume5:15000}),pool(8,{transactions:{m5:{buys:40,sells:0}}}),
 pool(9,{providerObservations:[{provider:'A',seenAt:at,price:1},{provider:'B',seenAt:at,price:2}]}),
 pool(10,{seenAt:at+10}),pool(11,{price:0}),pool(12,{createdAt:at-50000})]);
assert.equal(b.live.length,0);
assert.equal(recent(b).length,0);
const missing=desk(createSignalBook({now,getContract:async()=>({address:hex(2222),status:'available',height:21,kind:'contract',observedAt:at}),
 getSetup:p=>({...setup(p),identity:{...identity(p),pool:hex(222)}})}));
b=await scan(missing,[pool(1),pool(2,{changes:{m5:1,h1:5,h24:-20}}),pool(3,{volume5:850}),pool(4,{createdAt:at-1200000})]);
assert.deepEqual(b.live.map(s=>s.pattern).sort(),['early','momentum','reclaim','strength']);
assert(b.live.every(s=>s.stage==='watch'&&s.conviction<=59&&!s.rpc&&!s.route&&!s.technical&&s.stats[1].rate===null));
assert.equal(stats(b).resolved,0);

const drained=desk(createSignalBook({now}));
await scan(drained,[pool(48)]);
at+=H;
b=await scan(drained,[pool(48,{price:1.9,liquidity:0})]);
assert.equal(stats(b).resolved,0);
assert.equal(recent(b)[0].brokenAt,at);
at+=11*60000;
b=await scan(drained,[pool(48)]);
assert.equal(stats(b).missing,1);
assert.equal(b.live.length,0);

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-signals-')),file=path.join(dir,'ledger.json');
try{
 let btcPrice=100,base=at;
 let d=desk(createSignalBook({file,now}),{getMarkets:()=>btc(btcPrice)});
 b=await scan(d,[pool(30),pool(31),pool(32),pool(33)]);
 assert.equal(b.storage,'local');
 at+=60000;await scan(d,[pool(30,{price:.90}),pool(31,{liquidity:75000})]);
 at+=60000;b=await scan(d,[pool(30),pool(31),pool(32)]);
 assert.equal(b.live.length,1,'Broken watches stay in history, including after recovery');
 assert.equal(recent(b).filter(c=>c.brokenAt).length,2);
 const saved=createSignalBook({file,now});await saved.load();
 d=desk(saved,{getMarkets:()=>btc(btcPrice)});
 at=base+H;btcPrice=103;
 b=await scan(d,[pool(30,{price:1.04}),pool(31,{price:1.01}),pool(32,{pair:hex(456)}),pool(33,{provider:'DEX Screener'})]);
 assert.equal(stats(b).wins,1);assert.equal(stats(b).losses,1);
 assert.equal(stats(b).pending,2);
 assert.equal(stats(b).rate,null);
 assert.equal(stats(b).benchmarked,2);
 assert(Math.abs(stats(b).btcExcess+.5)<1e-9);
 at+=11*60000;b=await scan(d,[pool(30,{price:8}),pool(32),pool(33)]);
 assert.equal(stats(b).missing,2);
 assert.equal(recent(b).find(c=>c.address===hex(30)).results[1].price,1.04);
 at=base+6*H;b=await scan(d,[pool(30),pool(31),pool(32),pool(33)]);
 assert.equal(stats(b,6).resolved,4);
 assert.equal(stats(b,6).losses,4);
 assert.equal(b.live.length,0);
 at+=11*60000;b=await scan(d,[pool(30)]);
 assert.equal(stats(b).pending,1);
 assert.equal(recent(b).length,5);
 await fs.writeFile(file,'invalid');
 b=await scan(desk(createSignalBook({file,now})),[pool(1)]);
 assert.equal(b.storage,'unavailable');
 assert.equal(await fs.readFile(file,'utf8'),'invalid');
}finally{await fs.unlink(file).catch(()=>{});await fs.rmdir(dir);}

// Time-forward cohorts. Late and missing prices never silently improve the observed rate.
for(const leaveOut of [0,4]){
 const book=createSignalBook({now}),d=desk(book);
 const count=8+leaveOut;
 for(let block=0;block<4;block++){
  at+=3*DAY;
  await scan(d,Array.from({length:count},(_,i)=>pool(i+60)));
  at+=H;
  b=await scan(d,Array.from({length:8},(_,i)=>pool(i+60,{price:.99})));
  if(block<3)assert.equal(stats(b).rate,null);
 }
 at+=12*60000;b=await scan(d,[pool(60,{price:.99}),pool(90,{price:1,changes:{h1:6,m5:2,h24:-25}})]);
 const live=b.live.find(s=>s.address===hex(60)),group=live.stats[1];
 assert.equal(group.resolved,32);
 assert.equal(group.missing,4*leaveOut);
 assert.equal(group.rate,leaveOut?null:0);
 if(!leaveOut)assert(group.interval[0]===0&&group.interval[1]>.10&&group.interval[1]<.11);
 assert.equal(group.penalty,leaveOut?8:12);
 assert.equal(live.stats[6].rate,null);
 assert.equal(Desk.rankedSignals(b,'base',1,at)[0].pattern,'reclaim');
 assert.equal(b.adjustments[0].penalty,group.penalty);
 const lab=book.lab().groups.find(g=>g.chain==='base');
 const pattern=lab.patterns.find(p=>p.pattern===live.pattern).results[1];
 assert.equal(pattern.rate,group.rate);
 assert.equal(pattern.resolved,32);
 assert.equal(pattern.missing,group.missing);
 assert.equal(lab.rows.reduce((n,r)=>n+r.issued,0),lab.issued);
 assert.equal(lab.rows.reduce((n,r)=>n+r.results[1].resolved,0),32);
}

const project={address:hex(99),id:'qa',accepting:true,expiresAt:new Date(at+H).toISOString(),qualifiedContributors:0,remainingQualifiedReviewers:3};
const board={protocol:{chainId:4663},generatedAt:new Date(at).toISOString(),intel:{projects:[project,{...project,id:'foreign',address:hex(98),chainId:137}],
 summary:{scoredAlphaCalls:0,structuredAlphaCalls:2},receipts:[{token:{address:hex(99)},contributionId:'secret-key',chainId:4663,submittedAt:new Date(at-H).toISOString(),
 pet:{name:'private-name'},project:{heat:{score:8},fidelity:{score:0}}}]},
 currentEpoch:{id:'AXO-2026-W48',status:'OPEN',verifiedXp:0,rewardPool:{status:'PRIZE_POOL_NOT_SET'}},
 rewardVault:{address:AXO.vault,claimsEnabled:false}};
const source={status:'available'};
assert.equal(hatcheryDeskSnapshot({...board,protocol:{chainId:1}},source,at),null);
assert.equal(hatcheryDeskSnapshot(board,source,at-1),null);
assert.equal(hatcheryDeskSnapshot(board,source,at+H).status,'dated');
assert.equal(hatcheryDeskSnapshot({...board,rewardVault:{address:hex(777),claimsEnabled:true}},source,at).epoch.claimsEnabled,null);
const mint='So11111111111111111111111111111111111111112';
const scopes=Crew.keys.map((chain,n)=>({chain,chainId:Crew.networks[chain].id,address:chain==='solana'?mint:hex(99),id:'scope'+n}));
const globalQueue={...board,intel:{...board.intel,projects:[...scopes,{...project,chainId:56,chain:'base'}]}};
const multi=hatcheryDeskSnapshot(globalQueue,source,at);
assert.equal(multi.projects.length,6);
assert.deepEqual(multi.projects.filter(p=>p.heat===8).map(p=>p.chain),['robinhood']);
for(const {chain,chainId,address} of scopes){
 const p={chain,address};
 assert.deepEqual(Crew.reference(Crew.explorer(p)),p);
 assert.deepEqual(Crew.reference(address,chain),p);
 if(chain==='solana'){
  assert.deepEqual(Crew.reference(mint),p);
  assert.equal(Crew.handoff(p),null);
  const solUrl=new URL(Crew.handoff(p,true)),bound=solUrl.searchParams.get('contract');
  assert.equal(bound,Crew.solanaNetwork+':'+mint);
  assert.deepEqual(Crew.reference(bound),p);
  assert.throws(()=>Crew.reference(bound,'arc'));
  assert.throws(()=>Crew.reference('https://solscan.io/token/'+mint+'?cluster=devnet'));
 }else{
  const url=new URL(Crew.handoff(p));
  assert.equal(url.searchParams.get('contract'),'eip155:'+chainId+':'+address);
  assert.deepEqual(Crew.reference(url.searchParams.get('contract')),p);
 }
}
assert.throws(()=>Crew.reference(hex(99)));
assert.throws(()=>Crew.reference('eip155:8453:'+hex(99),'arc'));
assert.throws(()=>Crew.reference('https://basescan.org.invalid/address/'+hex(99)));
assert.throws(()=>Crew.reference('1'.repeat(33),'solana'));
const many=createEcosystemApi({now,fetchImpl:async url=>{
 if(!url.includes('dexscreener.com'))return Response.json(globalQueue);
 const [chain,address]=url.split('/').slice(-2);
 const pair={chainId:chain,baseToken:{address,symbol:chain},pairAddress:chain==='solana'?'1'.repeat(31)+'2':hex(123),priceUsd:String(Crew.keys.indexOf(chain)+1),liquidity:{usd:12000}};
 return Response.json([{...pair,chainId:'polygon',priceUsd:'999',liquidity:{usd:90000}},pair]);
}});
for(let i=0;i<3;i++)await many.refreshHatchery(async p=>({...p,kind:p.chain==='solana'?'mint':'contract',status:'available',height:Crew.keys.indexOf(p.chain)+1,observedAt:at}));
for(const p of many.latestHatchery().projects){
 assert.equal(p.contract?.block,Crew.keys.indexOf(p.chain)+1);
 assert.equal(p.market?.price,Crew.keys.indexOf(p.chain)+1,p.chain);
 assert.equal(p.market?.address,p.address);
}
let reads=0;
const eco=createEcosystemApi({now,fetchImpl:async url=>{
 if(url.includes('dexscreener.com')){
  assert(url.endsWith('/robinhood/'+hex(99)));
  const pair={chainId:'robinhood',baseToken:{address:hex(99),symbol:'CREW'},pairAddress:hex(156),priceUsd:'1.25',liquidity:{usd:10000}};
  return Response.json([{...pair,chainId:'base',liquidity:{usd:90000}},{...pair,baseToken:{address:hex(100)},liquidity:{usd:90000}},
   {...pair,pairAddress:hex(157),liquidity:{usd:400}},pair]);
 }
 reads++;return Response.json(board);
}});
await Promise.all([eco.refreshHatchery(),eco.refreshHatchery()]);
assert.equal(reads,1);
const crew=eco.latestHatchery();
assert.equal(crew.projects.length,1);
assert.equal(crew.projects[0].heat,8);
assert.equal(crew.projects[0].fidelity,0);
assert.equal(crew.epoch.claimsEnabled,false);
assert.equal(crew.epoch.xp,0);
assert.doesNotMatch(JSON.stringify(crew),/private-name|secret-key/);
const enriched=await eco.refreshHatchery(async id=>{
 assert.deepEqual(id,{chain:'robinhood',address:hex(99)});
 return {...id,kind:'contract',provider:'Alchemy',observedAt:at,status:'available',height:234,metadata:{symbol:'CREW'}};
});
assert.equal(enriched.projects[0].contract.symbol,'CREW');
assert.equal(enriched.projects[0].contract.block,234);
assert.equal(enriched.projects[0].market.pair,hex(156));
assert.equal(enriched.projects[0].market.price,1.25);
assert.equal(reads,1);
const rejected=createEcosystemApi({now,fetchImpl:async()=>Response.json(board)});
assert.equal((await rejected.refreshHatchery(async()=>({chain:'base',kind:'contract',height:100,observedAt:at,status:'available'}))).projects[0].contract,null);
const withCrew=desk(createSignalBook({now}),{getHatchery:eco.latestHatchery});
const withoutCrew=desk(createSignalBook({now}));
assert.deepEqual((await scan(withCrew,[pool(99)])).live,(await scan(withoutCrew,[pool(99)])).live);
assert.deepEqual(withCrew.snapshot().hatchery,enriched);
assert.equal(withCrew.rotationContext('robinhood').data.crew.projects[0].address,hex(99));
assert.equal(withCrew.rotationContext('base').data.crew,undefined);
console.log('Five-chain signals, on-chain evidence, dated outcomes, history persistence, penalties and Hatchery separation passed.');
