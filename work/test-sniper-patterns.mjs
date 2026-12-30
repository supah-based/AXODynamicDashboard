// Isolated research fixtures. No wallet, provider requests or execution.
import assert from 'node:assert/strict';
import {regimes,rules,evaluate,security} from './axo-sniper-patterns.mjs';
import {createPromotionReader} from './axo-sniper-promotion.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {createTraderLab} from './axo-trader-lab.mjs';
import {createSecurityApi,normalizeSecurity} from './axo-security-api.mjs';
import {createSimulationApi} from './axo-simulation-api.mjs';
import {createPreflight} from './axo-sniper-research.mjs';
import Risk from './axo-risk-policy.cjs';

const at=Date.UTC(2026,11,29,12),minute=60000,ago=n=>at-n*minute;
const addr=n=>'0x'+n.toString(16).padStart(40,'0');
const p={chain:'base',address:addr(1),pair:addr(2),price:90,seenAt:at,createdAt:ago(65),liquidity:120000,
 provider:'DEX Screener',symbol:'GEM',boosts:0,volume5:6000,volume1:22000,transactions:{m5:{buys:28,sells:15},h1:{buys:120,sells:85}},
 changes:{m5:2,h1:4,h24:16},change1:4,change24:16,marketCap:800000};
const token={is_honeypot:'0',cannot_sell_all:'0',owner_change_balance:'0',cannot_buy:'0',personal_slippage_modifiable:'0',selfdestruct:'0',
 is_blacklisted:'0',hidden_owner:'0',can_take_back_ownership:'0',is_proxy:'0',is_mintable:'0',transfer_pausable:'0',
 slippage_modifiable:'0',is_open_source:'1',buy_tax:'0',sell_tax:'0.01',owner_percent:'0',creator_percent:'0.01',
 holders:[{address:p.pair,percent:'.56'},...Array.from({length:9},(_,i)=>({address:addr(i+20),percent:'.025'}))]};
const screen=(item,overrides={},time=at)=>normalizeSecurity({...token,...overrides},item.chain,item.address,time);
const sim={chain:p.chain,address:p.address,pool:p.pair,source:'Honeypot.is',receivedAt:at,status:'available',
 simulationSuccess:true,isHoneypot:false,buyTax:.25,sellTax:.75,buyGas:'21000',sellGas:'21000'};
const fixture=(project=p,patch={},simulation=sim,promotionReader=null)=>createTradingDesk({getPools:()=>[project],
 getRisk:r=>screen(r,patch),getSimulation:()=>simulation,now:()=>at,promotionReader}).snapshot().rows[0];
const row=fixture();
assert.equal(row.risk.sniper.excludedAccounts,1);
assert.ok(Math.abs(row.risk.sniper.share-.225)<1e-8);
assert.ok(row.holders.concentration.share>.5,'Never silently change other cohorts');
assert.deepEqual([row.execution.buyTax,row.execution.sellTax],[.25,1]);
assert.equal(security(row,at).status,'passed');

const series=(prices,spacing=2)=>prices.map((price,i)=>({price,seenAt:ago(spacing*(prices.length-i)),liquidity:120000,volume5:6000,buys:28,sells:15}));
const setup=[
 [90,series([100,96,92,89,87,86,88])],
 [85,series([100,98,94,91,89,84,78,79,80,82,84])],
 [75,series([100,92,88,84,80,79,77,76,74,73,71,71,69,68,67,68,69,70,72,74],1)],
 [102,series([94,95,96,94,95,96,98,97,96,98,99,100],2.5)]
];
const broader=Array.from({length:10},(_,i)=>({...row,project:{...row.project,change1:i<6?4:-2,address:addr(100+i)}}));
const all=regimes([...broader,...broader,row,{...row,project:{...row.project,pair:addr(3)}}],at);
assert.equal(Object.keys(all).length,5);
assert.equal(all.solana.breadth,null);
assert.equal(all.base.tokens,11);
const regime=regimes(broader,at).base;
assert.equal(regime.breadth,.6);
assert.equal(regime.label,'bullish');
const test=(index,patch={},project={},h=setup[index][1],r=regime,anchor=null)=>evaluate(rules[index],
 {...row,...patch,project:{...row.project,price:setup[index][0],...project}},h,r,at,anchor);
for(let i=0;i<4;i++){
 const a=test(i);
 assert.ok(a.ok,rules[i].label+' '+a.reason);
 assert.ok(a.pattern&&a.score>=80&&a.score<=100);
 assert.ok(a.parts.discovery<=25&&a.parts.market<=45&&a.parts.safety<=30);
 assert.equal(a.security,'passed');
 assert.equal(a.resistance,100);
 assert.equal(test(i,{}, {},[...setup[i][1].slice(0,3),...setup[i][1].slice(0,3)]).ok,false);
 assert.equal(test(i,{}, {},setup[i][1].map(x=>({...x,seenAt:at+1}))).pattern,false);
 assert.equal(test(i,{}, {},setup[i][1].map(x=>({...x,provider:'Different'}))).pattern,false);
}
assert.equal(test(0,{}, {price:82}).ok,false);
assert.equal(test(1,{}, {price:95}).pattern,false);
assert.equal(test(2,{}, {change24:-25}).pattern,false);
assert.equal(test(2,{}, {liquidity:90000}).pattern,false);
assert.equal(test(3,{}, {},undefined,{tokens:7,breadth:1}).pattern,false);
assert.equal(test(3,{}, {},undefined,{tokens:8,breadth:.59}).pattern,false);
assert.equal(test(3,{}, {price:106}).pattern,false);
assert.equal(test(3,{}, {},series([94,96,97,92,90,90,99,70,90,98,99,100],3)).pattern,false);
const first=test(3),later=[...setup[3][1],{seenAt:ago(1),price:102}];
assert.equal(test(3,{}, {price:102.2},later).pattern,false);
assert.equal(test(3,{}, {price:102.2},later,regime,first).ok,true);
assert.equal(test(0,{}, {volume5:1999}).ok,false);
assert.equal(test(0,{}, {liquidity:49999}).ok,false);
assert.equal(test(0,{}, {createdAt:ago(9)}).ok,false);
assert.equal(test(0,{}, {createdAt:ago(4321)}).ok,false);
assert.equal(test(0,{}, {seenAt:ago(3)}).ok,false);
assert.equal(test(0,{}, {seenAt:at+1}).ok,false);
assert.equal(test(0,{activity:{buyers1:7}}).ok,false);
assert.equal(test(0,{}, {transactions:{m5:{buys:20,sells:0},h1:{buys:30,sells:12}}}).ok,false);
assert.equal(test(0,{}, {transactions:{m5:{buys:10,sells:10},h1:{buys:19,sells:12}}}).ok,false);
assert.equal(test(0,{}, {volume5:2000,volume1:5000,liquidity:50000,transactions:{m5:{buys:10,sells:10},h1:{buys:20,sells:12}}},undefined,all.solana).stage,'score');
const weak=regimes(broader.map(r=>({...r,project:{...r.project,change1:-10}})),at).base;
assert.equal(weak.label,'bearish');
assert.equal(test(0,{}, {liquidity:60000},undefined,weak).ok,false);
assert.equal(test(0,{promotion:'unknown'}).stage,'promotion');
assert.equal(test(0,{promotionAt:ago(7)}).ok,false);
assert.equal(test(0,{promoted:true}).ok,false);
assert.equal(test(0,{risk:{status:'warning'}}).security,'warning');
assert.equal(test(0,{risk:{...row.risk,excluded:true}}).security,'rejected');
assert.equal(test(0,{risk:{...row.risk,observedAt:ago(6)}}).security,'stale');
assert.equal(test(0,{execution:null}).security,'insufficient');
assert.equal(test(0,{execution:{status:'quoted-route-observed',source:'LI.FI',at}}).ok,false);
assert.equal(security(fixture(p,{is_honeypot:1}),at).status,'rejected');
assert.equal(security(fixture(p,{is_mintable:1}),at).status,'warning');
assert.equal(security(fixture(p,{is_open_source:0}),at).status,'warning');
assert.equal(security(fixture(p,{cannot_sell_all:null}),at).status,'insufficient');
assert.equal(security(fixture(p,{sell_tax:null}),at).status,'insufficient');
assert.equal(security(fixture(p,{holders:[]}),at).status,'insufficient');
assert.equal(security(fixture(p,{}, {...sim,pool:addr(3)}),at).status,'insufficient');
assert.equal(security(fixture(p,{}, {...sim,isHoneypot:true}),at).status,'rejected');
assert.equal(security(fixture(p,{}, {...sim,sellTax:3}),at).status,'warning');
assert.equal(security(fixture(p,{holders:[{address:addr(10),tag:'LP',percent:'.6'}]}),at).status,'warning');
assert.equal(security(fixture(p,{dex:[{pair:addr(10),liquidity:'12345'}],holders:[{address:addr(10),percent:'.6'},...token.holders.slice(1)]}),at).status,'passed');
assert.equal(security(fixture(p,{}, {...sim,receivedAt:ago(6)}),at).status,'stale');
for(const chain of ['solana','robinhood','arc']){
 const address=chain==='solana'?'A'.repeat(35):addr(1),pair=chain==='solana'?'B'.repeat(35):addr(2);
 assert.equal(test(0,{}, {chain,address,pair}).security,'insufficient');
}
const sol={chain:'solana',address:'A'.repeat(35),pair:'B'.repeat(35)};
const mint=normalizeSecurity({freezable:{status:1}},'solana',sol.address,at);
assert.equal(Risk.sniper(sol,mint,at).status,'rejected');
assert.equal(Risk.sniper({...sol,address:sol.address.toLowerCase()},mint,at).status,'insufficient');

// Actual order-response shapes. Omitted arrays, stale responses, invalid
// identity, API failures, and mere absence in a latest list do not clear.
const boost={chainId:p.chain,tokenAddress:p.address,paymentTimestamp:at-1,amount:20};
for(const [raw,want] of [[{orders:[],boosts:[]},'clear'],[{orders:[]},'unknown'],[{orders:[],boosts:[boost]},'promoted'],
 [{orders:[],boosts:[{...boost,tokenAddress:addr(12)}]},'unknown'],[null,'unknown']]){
 let t=at,requests=0;
 const provider=createPromotionReader({now:()=>t,enabled:true,source:{get:async url=>{
  requests++;assert.ok(url.endsWith('/base/'+p.address));if(!raw)throw Error('offline');return {at,data:raw};
 }}});
 await provider.refresh([p,p],[]);await provider.refresh([p],[]);
 assert.equal(requests,1);
 assert.equal(fixture({...p,boosts:null},{},sim,provider).promotion,want);
 t+=300001;assert.equal(provider.local(p),null);
}
const seen=[];
const source={get:async url=>{seen.push(url);return {at,data:{orders:[],boosts:[]}};}};
await createPromotionReader({now:()=>at,source,enabled:false}).refresh([p],broader);
assert.equal(seen.length,0);
const promo=createPromotionReader({now:()=>at,source,enabled:true});
await promo.refresh([p,{...p,pair:addr(999)}],broader);
assert.equal(seen.length,5);
assert.ok(seen[0].endsWith('/base/'+p.address));
assert.equal(new Set(seen).size,5);

// Verify the real security and simulation adapters, caches and exact-pool
// preflight, with provider HTTP calls replaced by in-memory responses.
const goplus=createSecurityApi({now:()=>at,fetchImpl:async url=>{
 assert.ok(url.endsWith('/8453?contract_addresses='+p.address));
 return {ok:true,json:async()=>({result:{[p.address]:token}})};
}});
const honeypot=createSimulationApi({now:()=>at,source:{get:async url=>{
 const q=new URL(url).searchParams;
 assert.equal(q.get('address'),p.address);assert.equal(q.get('pair'),p.pair);
 return {at,data:{chain:{id:8453},token:{address:p.address},pair:{chainId:8453,pair:{address:p.pair,token0:p.address,token1:addr(31)}},
  simulationSuccess:true,simulationResult:{buyGas:'34000',sellGas:'40000',buyTax:0,sellTax:.1},honeypotResult:{isHoneypot:false}}};
}}});
const preflight=createPreflight({risk:goplus.security,simulation:honeypot.simulation});
await preflight([p]);
const wired=createTradingDesk({now:()=>at,getPools:()=>[{...p,boosts:null}],getRisk:goplus.local,
 getSimulation:r=>honeypot.local({...r,pool:r.pair}),promotionReader:promo}).snapshot().rows[0];
assert.equal(wired.promotion,'clear');
assert.equal(wired.execution.sellTax,1);
assert.equal(evaluate(rules[0],wired,setup[0][1],regime,at).ok,true);

// Renew only internal active-lane reads after four minutes, against the
// original source observation. External string query params cannot opt in.
for(const kind of ['risk','simulation']){
 let t=at,fail=false;
 const reads=[],now=()=>t,q={...p,pool:p.pair};
 const source={get:async(url,{ttl})=>{
  reads.push(ttl);
  if(fail==='throw')throw Error('offline');
  const data=kind==='risk'?{result:{[p.address]:token}}:{
   chain:{id:8453},token:{address:p.address},pair:{chainId:8453,pair:{address:p.pair,token0:p.address,token1:addr(31)}},
   simulationSuccess:true,simulationResult:{buyGas:'34000',sellGas:'40000',buyTax:0,sellTax:.1},honeypotResult:{isHoneypot:false}
  };
  return {at:t-5000,delivery:fail?'stale-memory':'fresh',data};
 }};
 const api=kind==='risk'?createSecurityApi({source,now}):createSimulationApi({source,now});
 const read=flag=>(api.security||api.simulation)({...q,sniperRefresh:flag});
 const first=await read(false);
 assert.equal(first.receivedAt,at-5000);
 t+=235000;await read(false);await read('true');
 assert.deepEqual(reads,[300000]);
 await Promise.all([read(true),read(true)]);
 assert.deepEqual(reads,[300000,240000]);
 const stamp=t-5000;
 assert.equal(api.local(q).receivedAt,stamp);
 t+=235000;fail='stale';
 assert.equal((await read(true)).status,'unavailable');
 assert.equal(api.local(q).receivedAt,stamp);
 assert.equal((await read(false)).receivedAt,stamp);
 t+=60001;fail='throw';
 assert.equal((await read(true)).status,'unavailable');
 assert.equal(api.local(q).receivedAt,stamp);
 assert.equal((await read(false)).status,'unavailable');
}

// Full desk → paper-lab path. The market provider omits boosts entirely.
// Only an explicit independent promotion reading can clear this cohort.
async function trial(mode){
 let time=at,price=100;
 const now=()=>time,lab=createTraderLab({now});
 const reader=createPromotionReader({enabled:true,now,source:{get:async()=>({at:time,data:{
  orders:[],boosts:mode==='unknown'?undefined:mode==='paid'?[boost]:[]
 }})}});
 const desk=createTradingDesk({now,traderLab:lab,promotionReader:reader,
  getPools:()=>[{...p,seenAt:time,price,boosts:null}],
  getRisk:r=>screen(r,{sell_tax:0,...(mode==='unsafe'&&price===90?{cannot_sell_all:'1'}:{})},time),
  getSimulation:()=>({...sim,buyTax:0,sellTax:0,receivedAt:time,pool:mode==='missing'?addr(3):p.pair})
 });
 const trail=[];
 for(const observed of [100,95,93,91,89,87,86,86,86,86,86,86,88,89,90]){
  price=observed;await desk.scan();
  const trader=desk.snapshot().trader;
  assert.equal(trader.status,'running');
  trail.push(trader.study.lanes.find(l=>l.chain==='base'&&l.style==='dip'));
  time+=minute;
 }
 return {trail,control:lab.view().lanes};
}
const clean=await trial('clear');
assert.equal(clean.trail[12].order,null);
assert.ok(clean.trail[13].order);
assert.equal(clean.trail[14].open?.price,90);
for(const mode of ['paid','unknown','missing','unsafe']){
 const control=await trial(mode);
 assert.ok(!control.trail[14].open,mode);
 if(mode==='paid'||mode==='unknown')assert.deepEqual(control.control,clean.control);
}
console.log('PASS Sniper patterns, breadth, prior peak and confirmation, strict exact-pool checks, promotion coverage and mandatory evidence.');
