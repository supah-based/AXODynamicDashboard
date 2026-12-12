import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fixture,hex} from './test-telegram-fixture.mjs';
import {createTelegramReporter,majorEvents} from './axo-telegram.mjs';
import {largeBuyEvidence,createWalletFlow} from './axo-wallet-flow.mjs';
import {createChainRpc} from './axo-chain-rpc.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import {createTradingDesk} from './axo-trading-desk.mjs';
import {markReports,performance,quietUntil} from './axo-telegram-policy.mjs';

const hour=3600000,minute=60000,day=24*hour,start=Date.UTC(2026,11,10,8);
const baseline=fixture(start);
const publicTrade={...baseline.identity,side:'buy',tx:'t0',wallet:hex(100000),amount:17500,usd:35000,
 verified:true,poolObserved:true,amountMatched:true,at:start-2*minute};
const tape=[publicTrade,...[1,2,3].map(i=>({...publicTrade,tx:'t'+i,wallet:hex(100000+i),
 amount:1000,usd:2000,at:publicTrade.at+30000*i}))];
const [evidence]=largeBuyEvidence(tape,start);
assert.equal(evidence.buyers,3);
assert.equal(evidence.followThroughUsd,6000);
assert(!JSON.stringify(evidence).includes(publicTrade.wallet));
assert.equal(evidence.tx,undefined);
for(const edits of [{verified:false},{side:'sell'},{poolObserved:false},{amountMatched:false},{amount:null},
 {usd:24999},{at:start-11*minute},{pool:hex(44)},{chain:'arc'},{address:hex(90)}]){
 assert.equal(largeBuyEvidence([{...publicTrade,...edits},...tape.slice(1)],start).length,0);
}
assert.equal(largeBuyEvidence(tape.slice(0,3),start).length,0);
assert.equal(largeBuyEvidence(tape.map(t=>({...t,wallet:hex(42)})),start).length,0);
assert.equal(largeBuyEvidence(tape.map((t,i)=>i?{...t,usd:300}:t),start).length,0);
assert.equal(largeBuyEvidence([...tape,{...publicTrade,tx:'t4',side:'sell',pool:hex(55),at:start}],start).length,0);
assert.equal(largeBuyEvidence([...tape,{...publicTrade,tx:'t5',wallet:hex(77),side:'sell',at:start}],start).length,0);
assert.equal(largeBuyEvidence(tape,start+3*minute).length,0);

// End-to-end public collector, including amount verification at the receipt block.
const hash=n=>'0x'+n.toString(16).padStart(64,'0');
const trades=tape.map((t,i)=>({attributes:{tx_hash:hash(i+1),tx_from_address:t.wallet,block_timestamp:new Date(t.at).toISOString(),
 block_number:300+i,volume_in_usd:String(t.usd),from_token_address:hex(99),to_token_amount:String(t.amount),to_token_address:t.address}}));
let amount=17500,decimalsCalls=0;
const rpc=createChainRpc({now:()=>start,source:{get:async(url,{body})=>{
 const {method,params}=JSON.parse(body);
 let result;
 if(method==='eth_chainId')result='0x2105';
 else if(method==='eth_call'){
  assert.deepEqual(params,[{to:publicTrade.address,data:'0x313ce567'},'0x12c']);decimalsCalls++;result=hash(6);
 }else{
  assert.equal(method,'eth_getTransactionReceipt');
  const i=Number(BigInt(params[0]))-1,t=tape[i];
  result={status:'0x1',transactionHash:params[0],from:t.wallet,blockNumber:'0x'+(300+i).toString(16),logs:[
   {address:t.pool,topics:[hash(1)]},
   {address:t.address,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',hash(8),hash(BigInt(t.wallet))],
    data:hash((i?t.amount:amount)*1000000)}]};
 }
 return {at:start,data:{id:1,jsonrpc:'2.0',result}};
}}});
async function collect(){
 const flow=createWalletFlow({checkTrade:rpc.checkTrade,confirmLargeBuys:true,now:()=>start,source:{get:async()=>({at:start,data:{data:trades}})}});
 await flow.scan([baseline.row]);return flow.largeBuys();
}
assert.deepEqual(await collect(),[evidence]);assert.equal(decimalsCalls,1);
amount=20;assert.deepEqual(await collect(),[],'a tiny residual cannot stand in for the headline purchase');
assert.equal(majorEvents({rows:[baseline.row]},[evidence],start,baseline.readSetup).length,1);

const route=f=>majorEvents(f.sample,[],start,f.readSetup);
const size=f=>majorEvents({rows:[f.row]},[f.buy],start,f.readSetup);
for(const edit of [
 f=>f.row.quality='stale',f=>f.row.promoted=true,f=>f.row.risk.status='unknown',f=>f.row.risk.fresh=false,
 f=>f.row.risk.observedAt=start-6*minute,f=>f.row.risk.excluded=true,f=>f.row.execution={status:'restriction'},
 f=>f.row.holders={concentration:{share:.60}},f=>f.project.volume24=50000,
 f=>{for(const t of [f.project,f.identity,f.signal,f.buy])t.address='0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';},
 f=>f.project.changes.m5=20,f=>f.project.change1=-1,f=>f.project.change24=260,f=>f.project.seenAt=start+1,
 f=>f.project.transactions.m5.sells=0,f=>f.project.transactions.m5.buys=8,f=>f.row.activity.liquidityChange=-5,
 f=>f.research.execution.at=start-6*minute,f=>f.research.execution.status='unknown',f=>f.research.execution.sellTax=5,
 f=>f.research.identity.pool=hex(40),f=>f.research.riskStatus='warning',f=>f.project.liquidity=74999
]){
 const f=fixture(start);edit(f);
 assert.equal(route(f).length,0,String(edit));assert.equal(size(f).length,0,String(edit));
}
for(const edit of [{usd:24999},{usd:100000},{pool:hex(45)},{verified:false},{unitPrice:1},{latest:start+1},{buyers:2},{amountMatched:false}]){
 const f=fixture(start);Object.assign(f.buy,edit);assert.equal(size(f).length,0,JSON.stringify(edit));
}
for(const edit of [
 f=>f.signal.stage='watch',f=>f.signal.conviction=79,f=>f.signal.conviction=101,f=>f.signal.floor=2.2,
 f=>f.signal.pattern='early',f=>f.signal.provider='other',f=>f.signal.reference=1.5,f=>f.signal.issuedAt=start-16*minute,
 f=>f.signal.blockers.push('investigate'),f=>f.signal.rpc=null,f=>f.row.activity.sustained=false,
 f=>f.signal.stats[6].penalty=8,f=>f.signal.stats[1]={rate:.6,median:-1,penalty:0},
 f=>f.signal.stats[6]={rate:null,median:-1.3,penalty:0,resolved:10},
 f=>f.project.volume24=4000000,f=>f.project.volume5=6000,f=>f.research.eligible=false,f=>f.signal.expiresAt=start
]){
 const f=fixture(start);edit(f);
 assert.equal(route(f).length,0,String(edit));
}
const mature=fixture(start);mature.signal.conviction=80;
for(const h of [1,6])mature.signal.stats[h]={rate:.58,median:2,penalty:0};
assert.equal(route(mature).length,1);
mature.research.execution.sellTax=3;assert.equal(route(mature).length,0,'median must clear observed extra costs');
mature.research.execution.sellTax=0;mature.signal.conviction=79;assert.equal(route(mature).length,0);
const sol=fixture(start,1,'solana');sol.research.execution.expiresAt=start;
assert.equal(route(sol).length,0);assert.equal(size(sol).length,0);

// Real desk and signal scoring, with public provider boundaries stubbed.
const project=baseline.project,now=()=>start;
const research={...baseline.research,technical:{...baseline.identity,status:'available',rsi14:55,atrPct:4,trend:'rising',
 at:start-hour,receivedAt:start}};
const book=createSignalBook({now,getSetup:()=>research,
 getContract:async p=>({...p,observedAt:start,height:200,kind:'contract',status:'available',provider:'Test RPC'})});
const desk=createTradingDesk({now,getPools:()=>[project],signalBook:book,getRisk:()=>({...baseline.identity,
 status:'available',receivedAt:start,source:'GoPlus',checks:['is_honeypot','cannot_sell_all','owner_change_balance'].map(key=>({key,value:'0'}))}),
 getProgression:()=>({identity:{...baseline.identity,provider:project.provider},status:'available',observedAt:start,
 from:start-3*minute,sustained:true,liquidityPct:1})});
await desk.scan();
assert.equal(majorEvents(desk.snapshot({refresh:true}),[],start,()=>research).length,1);

// A full day of unusually strong events every twenty minutes, including
// service restarts, must respect the rolling ceiling. No live network calls.
let at=start,posts=0,f=fixture(at);
const directory=await mkdtemp(path.join(tmpdir(),'axo-selective-'));
try{
 const file=path.join(directory,'log.json');
 const env={AXO_TELEGRAM_BOT_TOKEN:'123456789:'+'x'.repeat(26),AXO_TELEGRAM_ENABLED:'1',AXO_TELEGRAM_CHAT_ID:'@fixture',AXO_TELEGRAM_COMMUNITY:'1'};
 const request=async(url,spec)=>{
  const method=url.split('/').at(-1);
  if(method==='sendPhoto'){
   assert(!spec.body.get('caption').includes(publicTrade.wallet));
   assert(spec.body.get('caption').length<1024);posts++;
  }
  return {ok:true,json:async()=>({ok:true,result:{getMe:{is_bot:true,id:99},
   getChat:{id:-100123456,type:'channel',username:'fixture'},getChatMember:{user:{id:99},status:'administrator',can_post_messages:true},
   sendPhoto:{message_id:7,chat:{id:-100123456}}}[method]})};
 };
 const create=(options={})=>createTelegramReporter({env,file,now:()=>at,request,readSetup:()=>f.research,...options});
 let sender=create();
 const send=async(t,n,asBuy=false)=>{
  at=t;f=fixture(at,n);
  await sender.tick(f.sample,asBuy?[f.buy]:[]);
  assert.equal(sender.status().state,'ready');
 };
 for(let i=0;i<72;i++){
  if(i%7===0)sender=create();
  await send(start+i*20*minute,i+1,i%2===0);
  assert.equal(posts,Math.min(i+1,40));
 }
 assert.equal(posts,40);
 assert.equal(sender.status().quietUntil,start+day);
 assert.equal(sender.status().community,false);
 await send(start+day,3);
 assert.equal(posts,40,'same contract across lanes');
 f=fixture(at,9);f.project.address=hex(3);f.buy.address=hex(3);
 await sender.tick({rows:[f.row]},[f.buy]);assert.equal(posts,40,'same contract, different pool');
 await send(start+day,99);
 assert.equal(posts,41);
 await send(start+3*day,1);
 assert.equal(posts,42);
 assert.equal(sender.status().paper30d[1].missing,41);
 assert(!JSON.stringify(sender.status()).includes(f.identity.address));
 const saved=JSON.parse(await readFile(file,'utf8'));
 assert.equal(saved.records.length,42);
 // Deployment over the previous reporter retains the rolling budget.
 const previous=saved.records.at(-1);
 delete previous.entry;delete previous.results;previous.key='old-per-metric-hash';
 saved.records=[previous,{time:at-minute,key:'other',id:'older'}];
 await writeFile(file,JSON.stringify(saved));
 sender=create();await send(at+14*minute,8);assert.equal(posts,42);
 await send(at+hour,1);assert.equal(posts,42);
 // Cold candidate can get research, but a new restriction during prefetch cancels it.
 let researched=0;
 sender=create({research:async()=>{researched++;f.row.risk.status='screened';},
  prepare:async()=>{f.row.execution={status:'restriction'};},recheck:()=>({sample:f.sample,buys:[]})});
 f=fixture(at,52);f.row.risk.status='unknown';
 await sender.tick(f.sample);assert.equal(researched,1);assert.equal(posts,42);
 assert.equal(sender.status().decision,'withdrawn');
 sender=create({readSetup:()=>({...f.research,at:++at}),recheck:()=>({sample:f.sample,buys:[]})});
 await send(at,65);assert.equal(posts,43);
 // Three qualifying observations ease the target. A fourth at 82 stays
 // in the paper sample even after a restart. Stronger evidence can still pass.
 at+=2*day;
 for(let i=0;i<5;i++){
  at+=20*minute;f=fixture(at,110+i);f.signal.conviction=i===4?85:82;
  sender=create();
  await sender.tick(f.sample);
  assert.equal(posts,43+Math.min(i+1,3)+(i===4?1:0));
  assert.equal(sender.status().threshold,i<2?80:85);
  if(i===3)assert.equal(sender.status().decision,'below-threshold');
 }
 assert.equal(sender.status().sampled30d.byScore[80].last24h,5);
 assert.equal(sender.status().posted,4);
 at+=20*minute;f=fixture(at,110);f.signal.conviction=95;
 await sender.tick(f.sample);
 assert.equal(sender.status().decision,'repeat');
 assert.equal(sender.status().sampled30d.byScore[80].last24h,5);
 assert.equal(sender.status().sampled30d.byScore[90].last24h,1);
 assert.equal(posts,47);
 // Trial results veto publication even for a strong score. The veto must
 // survive a restart and continue allowing fresh paper observations.
 const state=JSON.parse(await readFile(file,'utf8'));
 state.trials=Array.from({length:12},(_,i)=>({key:String(i),time:at-(i+1)*8*hour,
  entry:{...state.records.at(-1).entry,kind:'momentum'},report:previous.report,
  results:{1:{net:i===1?-55:3},6:{missing:true}}}));
 await writeFile(file,JSON.stringify(state));sender=create();
 await send(at+20*minute,175);
 assert.equal(sender.status().decision,'weak-history');
 assert.equal(posts,47);
 assert.equal(sender.status().sampled30d.byKind.momentum.count,13);
}finally{await rm(directory,{force:true,recursive:true});}

const records=[{time:start,report:{project:baseline.identity},entry:route(baseline)[0].entry,results:{}}];
const wrong=fixture(start+hour,2);
assert.equal(markReports(records,wrong.sample,start+hour),false);
const exit=fixture(start+hour);exit.project.price=2.2;
assert.equal(markReports(records,exit.sample,start+hour),true);
assert.equal(performance(records,start+hour)[1].positive,1);
assert(performance(records,start+hour)[1].medianNetPct<10);
assert.equal(markReports(records,fixture(start+hour+minute).sample,start+hour+minute),false);
assert(markReports(records,fixture(start+7*hour).sample,start+7*hour));
assert.equal(performance(records,start+7*hour)[6].missing,1);
assert.equal(quietUntil([],start),0);
console.log('PASS public receipt and amount, follow-through, five-chain checks, real desk scoring, history vetoes, preflight, 72 strong events → 40 alerts, restart, migration and paper outcomes.');
