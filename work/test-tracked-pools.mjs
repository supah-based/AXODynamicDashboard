// Public-source fixtures only. No account, external request or trade.
import assert from 'node:assert/strict';
import {createTrackedPoolReader} from './axo-tracked-pools.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {createTraderLab} from './axo-trader-lab.mjs';
import {normalizePair} from './axo-project-model.mjs';

let t=Date.UTC(2026,11,22),price=1;
const now=()=>t;
const addr=n=>'0x'+n.toString(16).padStart(40,'0');
const chains=['base','arc','bsc','solana','robinhood'];
const dexRefs=chains.map((chain,i)=>({chain,address:i===3?'A'.repeat(35):addr(i+1),
 pair:i===3?'P'.repeat(35):addr(i+6),provider:i===1?'DEX Screener · exact launch pool':i?'DEXScreener':'DEX Screener'}));
const geckoRefs=dexRefs.map((p,i)=>({...p,provider:i?'CoinGecko Onchain / GeckoTerminal':'GeckoTerminal'}));
const pair=(p,patch={})=>({chainId:p.chain,pairAddress:p.pair,baseToken:{address:p.address,symbol:'SCOUT'},
 quoteToken:{address:addr(31),symbol:'USDC'},dexId:'uniswap',priceUsd:String(price),liquidity:{usd:200000},
 volume:{m5:10000,h1:60000},priceChange:{m5:1,h1:5},txns:{m5:{buys:32,sells:18}},marketCap:800000,
 pairCreatedAt:t-86400000,...patch});
function gecko(p){
 const key=a=>p.chain+'_'+a,quote=p.chain==='solana'?'Q'.repeat(35):addr(31);
 return {data:[{id:key(p.pair),type:'pool',attributes:{address:p.pair,base_token_price_usd:'2',reserve_in_usd:200000,transactions:{m5:{buys:35,sells:25}}},
  relationships:{base_token:{data:{id:key(p.address)}},quote_token:{data:{id:key(quote)}}}}],
  included:[p.address,quote].map(address=>({id:key(address),attributes:{address,symbol:'SCOUT'}}))};
}
const calls=[];
const reader=createTrackedPoolReader({now,dex:{get:async url=>{
 calls.push(url);const p=dexRefs.find(p=>url.endsWith('/'+p.chain+'/'+p.pair));
 return {at:t,data:{pairs:[pair(p)]}};
}},gecko:{get:async url=>{
 calls.push(url);const p=geckoRefs.find(p=>url.includes('/'+p.chain+'/pools/multi/'+p.pair+'?'));
 return {at:t,data:gecko(p)};
}}});
const tracked=[...dexRefs,...geckoRefs,dexRefs[0],{...dexRefs[2],provider:'unknown'},{...dexRefs[3],pair:'invalid'}];
await reader.refresh(tracked);await reader.refresh(tracked);
assert.equal(calls.length,3);
for(let i=0;i<4;i++){t+=15000;await reader.refresh(tracked);}
assert.equal(reader.current(tracked).length,10);
assert.ok(reader.current(dexRefs).every(p=>p.price===1));
assert.ok(reader.current(geckoRefs).every(p=>p.price===2));
assert.deepEqual(reader.current([{...dexRefs[3],address:'a'.repeat(35)}]),[]);
assert.deepEqual(reader.current([]),[]);
t+=120001;assert.deepEqual(reader.current(tracked),[]);

const ref=dexRefs[0];
const many=Array.from({length:34},(_,i)=>({...ref,pair:addr(i+80)})),batches=[];
const rotating=createTrackedPoolReader({now,dex:{get:async url=>{
 const group=url.split('/').at(-1).split(',');
 batches.push(group);
 return {at:t,data:{pairs:group.map(pairAddress=>pair(ref,{pairAddress}))}};
}}});
await rotating.refresh(many);t+=30000;await rotating.refresh(many);
assert.deepEqual(batches.map(row=>row.length),[30,30]);
assert.equal(rotating.current(many).length,34);
assert.ok(batches.every(group=>many.slice(0,12).every(p=>group.includes(p.pair))));
for(const result of [
 {at:t,data:{pairs:[pair(ref,{chainId:'arc'}),pair(ref,{pairAddress:addr(99)}),pair(ref,{baseToken:{address:addr(33)}})]}},
 {at:t+1,data:{pairs:[pair(ref)]}},
 {at:t-120001,data:{pairs:[pair(ref)]}},
 {at:t,delivery:'stale-memory',data:{pairs:[pair(ref)]}},
 {at:t,data:{pairs:[pair(ref),pair(ref)]}},
 null
]){
 const stale=createTrackedPoolReader({now,dex:{get:async()=>{if(!result)throw Error('Source offline');return result;}}});
 await stale.refresh([ref]);
 assert.deepEqual(stale.current([ref]),[]);
}

// Research-only watches receive follow-ups but never enter the primary
// sample or trigger a held-position action.
let warmed=[],followed=[];
const watches=createTradingDesk({now,getPools:()=>[],trackedReader:{
 refresh:async targets=>{warmed=targets;},
 current:targets=>targets.map(p=>({...normalizePair(pair(p),t),provider:p.provider}))
},traderLab:{
 tracked:held=>held?[]:[ref],researchTargets:()=>[ref,dexRefs[1]],view:()=>({}),
 monitor:()=>assert.fail('No holdings'),observe:async(sample,followups)=>{
  assert.equal(sample.rows.length,0);followed=followups.map(r=>r.project.chain);
 }
}});
await watches.monitor();await watches.scan();
assert.deepEqual(warmed,[ref,dexRefs[1]]);
assert.deepEqual(followed,['base','arc']);

// Pending paper order drops out of all ranked feeds after its first tick.
// Only the exact original pool/provider may advance it. The targeted result
// must never become a promoted desk candidate or a new signal.
const quote=createTrackedPoolReader({now,dex:{get:async()=>({at:t,data:{pairs:[pair(ref)]}})}});
const lab=createTraderLab({now});await lab.load();
let shortlist=[{...normalizePair(pair(ref),t),provider:ref.provider}];
const desk=createTradingDesk({now,traderLab:lab,trackedReader:quote,getPools:()=>shortlist});
const lane=()=>lab.view().lanes.find(r=>r.chain==='base'&&r.style==='scalp');
await desk.scan();assert.ok(lane().order);
shortlist=[];
t+=15000;await desk.monitor();
assert.equal(lane().open,null);
t+=45000;await desk.scan();
assert.ok(lane().open);
assert.equal(desk.snapshot().rows.length,0);
price=1.22;t+=15000;
await desk.monitor();
assert.equal(lane().open.exit.reason,'Target');
assert.equal(lane().closed,0);
price=1.15;t+=30000;
await desk.monitor();
assert.equal(lane().closed,1);
assert.equal(lane().recent[0].exitPrice,1.15);
assert.equal(desk.snapshot().rows.length,0);
console.log('PASS tracked quotes • five chains, exact source and pool, bounded rotation, stale rejection and off-screen order/exit monitoring.');
