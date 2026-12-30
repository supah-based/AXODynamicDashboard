// Deterministic market and RPC fixtures. Actual public venues are tested
// independently of this paper accounting path. No funds or chain writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createPoolSimulator,inspectRoundTrip,paperEvidence,quoteKind} from './axo-paper-pool.mjs';
import {createSimulationApi} from './axo-simulation-api.mjs';
import {createChainRpc} from './axo-chain-rpc.mjs';
import {createTraderLab} from './axo-trader-lab.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {createPreflight} from './axo-sniper-research.mjs';
import {security} from './axo-sniper-patterns.mjs';
import {studyEntry} from './axo-sniper-costs.mjs';

const start=Date.UTC(2026,11,30,1);
let clock=start;
const now=()=>clock,addr=n=>'0x'+String(n).padStart(40,'0');
const id=chain=>chain==='solana'?{chain,address:'D'.repeat(43),pool:'H'.repeat(44)}:
 {chain,address:addr(8),pool:'0x'+'a'.repeat(chain==='arc'?64:40)};
function sample(identity,price=90){
 const sol=identity.chain==='solana',out=String(Math.floor(50e6/price));
 return {...identity,status:'available',source:sol?'PumpSwap':'EVM RPC',
  method:sol?'reserve-model':identity.pool.length===66?'v4-exact-quoter':'v3-exact-quoter',
  venue:sol?'PumpSwap':'Uniswap',receivedAt:clock,block:clock/1000,blockAt:clock,
  quoteToken:sol?'g'.repeat(44):addr(9),quoteDecimals:6,tokenDecimals:6,
  buyInRaw:'50000000',buyOutRaw:out,sellInRaw:out,sellOutRaw:'49700000',quoteUsd:1,
  feeBps:30,maxBuyInRaw:'250000000',buyTax:sol?0:null,sellTax:sol?0:null};
}
const screen=p=>({...id(p.chain),at:clock,status:'measured',source:'Chain RPC',controls:{decimals:6},holderStatus:'unknown'});
const project=(c,price=90)=>({...id(c),pair:id(c).pool,price,seenAt:clock,provider:'DEX Screener',symbol:'GEM',boosts:0,
 marketCap:800000,liquidity:120000,volume1:22000,volume5:6000,createdAt:start-60*60000,changes:{m5:2,h1:4,h24:16},
 transactions:{m5:{buys:28,sells:15},h1:{buys:120,sells:85}}});
function fixture(adapter,check=screen){
 const paperPools=createPoolSimulator({solana:adapter,evm:adapter,screen:check,now});
 return createSimulationApi({paperPools,now,source:{get:async()=>{throw Error('wrong adapter')}}});
}
const paper=['solana','robinhood','arc'];
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'streams-pool-check-'));
try{
 for(const chain of paper){
  clock=start;
  const identity=id(chain),file=path.join(tmp,chain+'.json');
  const q=sample(identity);
  assert.ok(inspectRoundTrip(identity,q,clock));
  for(const patch of [{pool:'wrong'},{chain:'base'},{address:'D'.repeat(42)+'d'},{block:0},{blockAt:clock-100000},
   {receivedAt:clock+1},{buyInRaw:'1e9'},{sellInRaw:'1'},{sellOutRaw:'0'},{sellOutRaw:'60000000'},{feeBps:-1},
   {quoteToken:identity.address},{method:'li.fi'},{source:'unknown'},{tokenDecimals:-1}])
   assert.equal(inspectRoundTrip(identity,{...q,...patch},clock),null,JSON.stringify(patch));
  let price=100,mode='ok',calls=0;
  const sim=fixture(async input=>{
   calls++;
   if(mode==='missing')return {status:'unavailable'};
   const result=sample(identity,price);
   return mode==='highCost'?{...result,sellOutRaw:'12345'}:result;
  });
  const first=await Promise.all([sim.simulation(identity),sim.simulation(identity)]);
  assert.equal(calls,1);assert.equal(first[0].status,'quoted');
  assert.equal(first[0].simulationSuccess,undefined);
  assert.equal(sim.local({...identity,pool:'J'.repeat(44)}),null);
  if(chain==='solana')assert.equal(sim.local({...identity,address:identity.address.toLowerCase()}),null);
  const connect=async()=>{
   const lab=createTraderLab({now,file});await lab.load();
   const desk=createTradingDesk({now,traderLab:lab,getPools:()=>[project(chain,price)],getSimulation:sim.local});
   return {lab,desk};
  };
  let {lab,desk}=await connect();
  const lane=()=>lab.view().study.lanes.find(l=>l.style==='dip'&&l.chain===chain);
  const tick=async(i,v)=>{
   clock=start+i*60000;price=v;
   await sim.simulation({...identity,sniperRefresh:true});
   await desk.scan();
   assert.notEqual(lab.view().status,'storage error');
  };
  const pathPrices=[100,95,93,91,89,87,86,86,86,86,86,86,88,89,90];
  for(const [i,v] of pathPrices.entries()){
   await tick(i,v);
   if(i===12)assert.equal(lane().order,null);
   if(i===13)assert.ok(lane().order,chain+' needs confirmation '+JSON.stringify(lane().scan));
  }
  const pos=lane().open;assert.ok(pos,chain+' '+JSON.stringify(lane().scan));
  assert.equal(pos.checked,false);assert.equal(pos.setup.security,'modeled');
  assert.ok(pos.entryAt>pos.signalAt&&pos.setup.paper.at>pos.signalAt);
  assert.ok(pos.units<=pos.setup.paper.units);
  assert.equal(pos.entryCosts.taxKnown,chain==='solana');
  if(chain!=='solana')assert.ok(pos.entryCosts.tax>0);
  assert.ok(pos.debit<2100,'smaller lane budget with unknown holders');
  const r=desk.snapshot().rows[0];
  assert.equal(r.execution.status,'paper-quoted');assert.equal(security(r,clock).status,'modeled');
  const run=(patch,other={})=>security({...r,...other,execution:{...r.execution,...patch}},clock).status;
  assert.equal(run({screen:null}),'insufficient');
  assert.equal(run({screen:{...r.execution.screen,status:'restricted'}}),'rejected');
  assert.equal(run({screen:{...r.execution.screen,largestShareExPool:.2}}),'warning');
  assert.equal(run({screen:{...r.execution.screen,concentrationExPool:.51}}),'warning');
  assert.equal(run({screen:{...r.execution.screen,holderStatus:'aggregate',concentration:.6}}),'warning');
  assert.equal(run({exact:false}),'insufficient');assert.equal(run({sellTax:5}),'warning');
  assert.equal(run({sellOutRaw:'100'}),'warning');
  assert.equal(run({receivedAt:clock-99999}),'stale');
  assert.equal(run({},{risk:{excluded:true}}),'rejected');
  assert.equal(studyEntry(6000,r.project,pos.setup,r),null,'No extrapolation beyond opposite leg');
  assert.equal(paperEvidence({...r,execution:{...r.execution,kind:'token-route'}},clock).status,'insufficient');
  ({lab,desk}=await connect());assert.ok(lane().open);
  await tick(15,84);assert.ok(lane().open.exit);
  mode='missing';await tick(16,83);assert.equal(lane().closed,0);assert.equal(lane().open.quote,null);
  mode='highCost';await tick(17,82);assert.equal(lane().closed,0);
  mode='ok';await tick(18,81);
  assert.equal(lane().closed,1);const t=lane().recent[0];
  assert.ok(t.pnl<0);assert.equal(t.finalNet-t.debit,t.pnl);assert.equal(t.exitPrice,81);
  assert.equal(t.costBreakdown.model,quoteKind);
  ({lab,desk}=await connect());assert.equal(lane().closed,1);
  assert.equal(lab.view().study.performance.find(r=>r.style==='dip'&&!r.chain).review,'model');
  assert.ok(lab.view().study.cohorts.some(r=>r.dimension==='execution model'&&r.net===t.pnl));
  console.log('PASS',chain,'paper pool signal → confirmation → bounded fill → failed exit → later sale → reload');
 }
 // Existing strict routes remain independent from quote-mode evidence.
 for(const chain of ['base','bsc']){
  clock=start;
  const lab=createTraderLab({now});
  const lane=()=>lab.view().study.lanes.find(l=>l.chain===chain&&l.style==='dip');
  for(const [i,price] of [100,95,93,91,89,87,86,86,86,86,86,86,88,89,90,84,82].entries()){
   clock=start+i*60000;
   const p={...project(chain,price),change1:4,change24:16};
   const row={project:p,quality:'current',promotion:'clear',promotionAt:clock,promoted:false,
    risk:{status:'screened',fresh:true,observedAt:clock,sniper:{status:'passed',source:'GoPlus',at:clock,buyTax:0,sellTax:0}},
    execution:{status:'simulated',source:'Honeypot.is',at:clock,exact:true,buyTax:0,sellTax:0}};
   await lab.observe({asOf:clock,rows:[row]});
   if(i===14)assert.equal(lane().open?.checked,true);
  }
  assert.equal(lane().closed,1);
  assert.equal(lane().recent[0].setup.paper,undefined);
  console.log('PASS',chain,'original transfer simulation path kept separate');
 }
 // Public input cannot set probe amount, scheduler priority, wallet, or RPC.
 let requested;
 const facade=fixture(async input=>{requested=input;return sample(input)});
 const ref=id('arc'),url=new URL('https://local/api/simulation');
 url.search=new URLSearchParams({...ref,buyInRaw:'99999',requiredUnits:'1e8',sniperRefresh:'true',wallet:'ignored'});
 let response;
 await facade.handle({method:'GET'},{writeHead(){},end(s){response=JSON.parse(s);}},url);
 assert.deepEqual(requested,ref);assert.equal(response.status,'quoted');
 const invalid=fixture(async p=>sample(p),p=>({...screen(p),controls:{decimals:4}}));
 assert.equal((await invalid.simulation(ref)).status,'unavailable');
 const reads=[],rpc=createChainRpc({now,source:{get:async(url,o)=>{
  const {method}=JSON.parse(o.body);reads.push(method);
  return {at:clock,data:{jsonrpc:'2.0',id:1,result:method==='eth_chainId'?'0x13b2':'0x0'}};
 }}});
 for(const method of ['eth_sendRawTransaction','eth_sign','sendTransaction','personal_sign']){
  const d=await rpc.withPaperRpc('arc',async f=>f(method));
  assert.equal(d.status,'unavailable');
 }
 assert.ok(reads.length&&reads.every(m=>m==='eth_chainId'));
 const fired=[];
 const preflight=createPreflight({risk:()=>null,simulation:p=>fired.push(p.chain)});
 const targets=[...paper,'base','bsc'].map(c=>({...project(c),sniperRefresh:true}));
 await preflight(targets);assert.deepEqual(new Set(fired),new Set(['base','bsc',...paper]));
 console.log('PASS public input boundaries, method allowlist, chain coverage and screen decimals.');
}finally{
 for(const name of await fs.readdir(tmp))await fs.unlink(path.join(tmp,name));
 await fs.rmdir(tmp);
}
