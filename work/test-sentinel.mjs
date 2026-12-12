import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import {createSentinel} from './axo-sentinel.mjs';
import {createRule,evaluateRule,createPlan,stepPlan,day,hour} from './axo-sentinel-engine.mjs';
import {createSentinelPush,pushEndpoint} from './axo-sentinel-push.mjs';
import {createWalletFlow,poolTrades,flowSummary} from './axo-wallet-flow.mjs';
import {createChainRpc} from './axo-chain-rpc.mjs';
import {createSignalBook} from './axo-signal-book.mjs';
import M from './axo-sentinel-model.cjs';
import D from './axo-trading-desk-model.cjs';

const start=Date.UTC(2026,11,1),addr=n=>'0x'+String(n).repeat(40),wallet=addr(1),other=addr(2);
const id={chain:'base',address:addr(3),pool:addr(4)},hash=n=>'0x'+String(n).repeat(64);
const row=(at,price=1,m=0)=>({quality:'current',project:{...id,pair:id.pool,provider:'GeckoTerminal',
 symbol:'TEST',name:'Test asset',seenAt:at,createdAt:start-600000,price,changes:{m5:m},change1:3,liquidity:120000,
 volume5:20000,transactions:{m5:{buys:10,sells:10}}},activity:{trades5:20,pace:2,holderAt:at,holderDelta:5,liquidityChange:0}});
const planBody={identity:id,config:M.presets.runner,reference:1,provider:'GeckoTerminal',at:start,action:'plan'};
const watch={action:'watch',kind:'return',scope:'pool',identity:id};
const test=(kind,scope='market')=>createRule({...watch,kind,scope},start);
const evaluate=(rule,r,signals=new Map(),at=r.project.seenAt)=>evaluateRule(rule,[r],signals,at);
const {intent}=M;
assert.equal(intent('Watch this project and tell me when momentum returns').scope,'pool');
assert.equal(intent('Find early Base projects gaining holders with increasing liquidity').kind,'growth');
assert.equal(intent('Monitor my portfolio for signs of weakening momentum').scope,'portfolio');
assert.equal(intent('Alert me when a high-conviction setup develops on any chain').chain,'');
assert.equal(intent('Alert me at conviction above 83 on BNB').min,83);
assert.equal(intent('Sell now and make a paper plan'),null);
assert.equal(intent('Add this project to my watchlist'),null);
assert.equal(intent('What did I miss?').page,'today');
assert.equal(intent('Show me Solana smart money').chain,'solana');
assert.equal(intent('Show the intelligence lab').page,'lab');
assert.throws(()=>createRule({...watch,scope:'portfolio',tokens:[]},start));
assert.throws(()=>createRule({...watch,kind:'not-a-monitor'},start));
assert.throws(()=>createRule({...watch,scope:'market',chain:'ethereum'},start));
assert.throws(()=>M.config({...M.presets.runner,targets:[50,20]}));
const projection=M.preview(M.presets.runner,.01,120000);
assert.equal(M.scenario(M.presets.runner,.01,120000,200).net,projection.upside);
assert.equal(M.scenario(M.presets.runner,.01,120000,-10).net,projection.loss);
assert.equal(M.scenario(M.presets.runner,.01,120000,50).hit,2);
for(const chain of M.chains){
 const r=row(start),sol=chain==='solana';
 Object.assign(r.project,{chain,address:sol?'A'.repeat(44):id.address,pair:sol?'B'.repeat(44):id.pool,pool:sol?'B'.repeat(44):id.pool});
 const rule=createRule({...watch,identity:r.project},start);
 assert.equal(evaluate(rule,r).length,0);
 r.project.seenAt+=60000;r.project.changes.m5=2;
 assert.equal(evaluate(rule,r).length,1);
 assert.equal(evaluate(rule,r).length,0);
 assert.equal(createPlan(r,{...planBody,identity:r.project},start+60000).status,'waiting');
}
const baseline=test('return');
assert.equal(evaluate(baseline,row(start,1,2)).length,0,'first observation only');
assert.equal(baseline.matches[0].identity.pool,id.pool);
assert.equal(evaluate(baseline,row(start+60000,1,2)).length,0);
evaluate(baseline,row(start+120000));
assert.equal(evaluate(baseline,row(start+180000,1,3)).length,1);
evaluate(baseline,row(start+240000));
assert.equal(evaluate(baseline,row(start+300000,1,3)).length,0,'cooldown');
evaluate(baseline,row(start+30*60000));
assert.equal(evaluate(baseline,row(start+31*60000,1,3)).length,0,'cooldown survives an observation gap');
for(const change of [r=>r.promoted=true,r=>r.quality='stale',r=>r.risk={excluded:true},r=>r.execution={status:'restriction'},
 r=>r.project.provider='different',r=>r.project.credibleListing={...id,coinId:'usd-coin'},r=>r.project.pair=addr(8),r=>r.project.seenAt+=hour]){
 const rule=test('return','pool');evaluate(rule,row(start));const next=row(start+60000,1,3);change(next);
 assert.equal(evaluate(rule,next).length,0,String(change));
}
const risk=createRule({kind:'risk',scope:'portfolio',tokens:[id,id]},start);
assert.equal(risk.tokens.length,1);evaluate(risk,row(start));assert.equal(evaluate(risk,row(start+60000,1,-9)).length,1);
const growth=test('growth');evaluate(growth,row(start));const rising=row(start+60000);
rising.activity.liquidityChange=8;rising.activity.holderAt=start-hour;
assert.equal(evaluate(growth,rising).length,0);rising.activity.holderAt=start;
assert.equal(evaluate(growth,rising).length,1);
const conviction=test('conviction');evaluate(conviction,row(start));
const high=new Map([[D.poolKey(id),{conviction:86,pattern:'Momentum',stage:'review',expiresAt:start+120000}]]);
assert.equal(evaluate(conviction,row(start+60000),high)[0].conviction,86);
assert.equal(evaluate(conviction,row(start+7*day),high).length,0);

const plan=createPlan(row(start),planBody,start);
assert.throws(()=>createPlan(row(start),{...planBody,reference:2},start));
assert.throws(()=>createPlan(row(start),{...planBody,config:{...M.presets.runner,amount:300}},start));
const run=(t,minutes,price,alter)=>{const r=row(start+minutes*60000,price);alter?.(r);stepPlan(t,r,r.project.seenAt);};
run(plan,0,1);run(plan,1,1.3);run(plan,2,1,r=>r.project.provider='other');run(plan,3,1,r=>r.project.pair=addr(5));
assert.equal(plan.status,'waiting');
run(plan,4,1);assert.equal(plan.status,'open');assert.equal(plan.legs.length,0);
run(plan,5,1.2);assert.equal(plan.exit.parts,200000);assert.equal(plan.legs.length,0);
run(plan,6,1.23);assert.equal(plan.remaining,800000);assert.equal(plan.legs[0].price,1.23);
run(plan,7,2);assert.equal(plan.exit.parts,400000);run(plan,8,2.1);
assert.equal(plan.remaining,400000);assert.equal(plan.stop,2.1*.88);
run(plan,9,1.72);assert.equal(plan.exit.reason,'Trailing stop');
run(plan,10,1.61,r=>r.project.volume5=1);assert.equal(plan.status,'open');
run(plan,11,1.55);assert.equal(plan.status,'closed');assert.equal(plan.remaining,0);
assert.equal(plan.pnl,plan.legs.reduce((s,l)=>s+l.net,-plan.debit));assert(plan.fees>0);
const dropped=createPlan(row(start),planBody,start);
run(dropped,1,1);run(dropped,2,.87);run(dropped,3,.75);assert(dropped.pnl<0);assert.equal(dropped.legs[0].reason,'Stop');
const expired=createPlan(row(start),planBody,start);
stepPlan(expired,null,start+day);assert.equal(expired.status,'expired');
const full=createPlan(row(start),planBody,start);
run(full,1,1);run(full,2,3);run(full,3,3);assert.equal(full.remaining,0);assert.equal(full.status,'closed');

const attributes={block_timestamp:new Date(start).toISOString(),tx_hash:hash(1),tx_from_address:wallet,block_number:19,
 volume_in_usd:'500',to_token_address:id.address,from_token_address:other,to_token_amount:'50'};
const tradeSource=(...attrs)=>({data:attrs.map(attributes=>({attributes}))});
const [trade]=poolTrades(tradeSource(attributes),row(start).project,start);
assert.equal(trade.side,'buy');assert.equal(trade.early,true);
assert.equal(poolTrades(tradeSource(attributes,attributes),row(start).project,start).length,0);
assert.equal(poolTrades(tradeSource({...attributes,to_token_address:other}),row(start).project,start).length,0);
assert.equal(poolTrades(tradeSource({...attributes,is_anomalous:true}),row(start).project,start).length,0);
const buys=[wallet,other,addr(5)].map((wallet,i)=>({...trade,wallet,tx:hash(i+1),verified:true}));
const sale={...buys[0],tx:hash(6),side:'sell',usd:550,at:start+60000};
const activity=flowSummary([...buys,sale],start+90000);
assert.equal(activity.pools[0].label,'Cluster of buys');assert.equal(activity.wallets[0].pnl,50);
assert(!activity.wallets[0].qualified);assert.equal(activity.networks.length,5);
assert.equal(flowSummary([trade],start).wallets.length,0);
assert.equal(flowSummary([sale],start+90000).wallets[0].unmatched,1);
assert.equal(flowSummary([...buys,{...sale,at:start+5000}],start+90000).wallets[0].rapid,1);
const supported=['base','bsc','robinhood','arc','solana'],seen=[];
const collector=createWalletFlow({source:{get:async url=>{seen.push(url);return {at:start,data:tradeSource(attributes)};}},
 checkTrade:async()=>({verified:true,provider:'Sample RPC'}),now:()=>start});
await collector.scan(supported.map(chain=>{const r=row(start);Object.assign(r.project,{chain},chain==='solana'?{address:'C'.repeat(44),pair:'D'.repeat(44),pool:'D'.repeat(44)}:{});return r;}));
for(const c of supported)assert(seen.some(s=>s.includes('/networks/'+c+'/pools/')));
assert.equal(collector.view().wallets.length,4);

const topic=a=>'0x'+a.slice(2).padStart(64,'0');
const receipt={transactionHash:trade.tx,status:'0x1',blockNumber:'0x13',from:wallet,
 logs:[{address:id.address,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',topic(other),topic(wallet)],data:hash(1)}]};
const rpc=createChainRpc({now:()=>start,source:{get:async(url,{body})=>({at:start,data:{jsonrpc:'2.0',id:1,
 result:JSON.parse(body).method==='eth_chainId'?'0x2105':receipt}})}});
assert((await rpc.checkTrade(trade)).verified);
assert.equal((await rpc.checkTrade(trade)).poolObserved,false);
receipt.logs.push({address:trade.pool,topics:[hash(3)]});
assert.equal((await rpc.checkTrade(trade)).poolObserved,true);
receipt.logs.at(-1).removed=true;
assert.equal((await rpc.checkTrade(trade)).poolObserved,false);
receipt.logs.push({address:other,topics:[hash(3),hash(7)]});
assert.equal((await rpc.checkTrade({...trade,pool:hash(7)})).poolObserved,true);
assert(!(await rpc.checkTrade({...trade,wallet:other})).verified);
assert(!(await rpc.checkTrade({...trade,side:'sell'})).verified);
assert(!(await rpc.checkTrade({...trade,block:80})).verified);
const sol={...trade,chain:'solana',tx:'A'.repeat(88),address:'B'.repeat(44),pool:'C'.repeat(44),wallet:'D'.repeat(44)};
const data={blockTime:start/1000,slot:sol.block,transaction:{signatures:[sol.tx],message:{accountKeys:[
 {signer:true,pubkey:sol.wallet},{signer:false,pubkey:sol.pool}]}},meta:{err:null,preTokenBalances:[],
 postTokenBalances:[{owner:sol.wallet,mint:sol.address,uiTokenAmount:{amount:'1000'}}]}};
const solRpc=createChainRpc({now:()=>start,source:{get:async(url,{body})=>({at:start,data:{jsonrpc:'2.0',id:1,
 result:JSON.parse(body).method==='getGenesisHash'?'5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d':data}})}});
assert((await solRpc.checkTrade(sol)).verified);
assert.equal((await solRpc.checkTrade(sol)).poolObserved,true);
assert.equal((await solRpc.checkTrade({...sol,block:sol.block+1})).poolObserved,false);
assert(!(await solRpc.checkTrade({...sol,pool:'E'.repeat(44)})).verified);
assert(!(await solRpc.checkTrade({...sol,side:'sell'})).verified);

const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'axo-sentinel-'));
try{
 let at=start,market=[row(at)],allowed=true,sent=0;
 const source={snapshot:()=>({rows:market}),sentinelRows:()=>market};
 const endpoint='https://fcm.googleapis.com/fcm/send/'+'A'.repeat(90);
 assert.throws(()=>pushEndpoint('http://127.0.0.1/x'));assert.throws(()=>pushEndpoint(endpoint+'?redirect'));
 const push=await createSentinelPush(path.join(tmp,'push.pem'),async(url,params)=>{
  assert.equal(url,endpoint);assert.equal(params.redirect,'error');assert.equal(params.body,undefined);
  assert.match(params.headers.Authorization,/^vapid t=/);sent++;return {status:201};
 });
 const auth={checkWalletFeature:async()=>allowed,verifiedSession:()=>({address:wallet}),checkFeature:async()=>{
  if(!allowed)throw Object.assign(Error(),{status:403});
 }};
 const book=createSignalBook({now:()=>at});
 const make=()=>createSentinel({file:path.join(tmp,'private','monitors.json'),desk:source,auth,now:()=>at,push,book});
 let svc=make();
 async function handle(body,headers={},method='POST',url='?private=1'){
  let status,out;
  const req=Object.assign(Readable.from([JSON.stringify(body)]),{method,headers:{'x-axo-owner':wallet,'x-axo-request':'1',
    'content-type':'application/json',host:'127.0.0.1:43187',origin:'http://127.0.0.1:43187',...headers}});
  const res={writeHead:s=>status=s,end:v=>out=JSON.parse(v)};
  assert(await svc.handle(req,res,new URL('http://127.0.0.1:43187/api/sentinel'+url)));
  return {status,out};
 }
 assert.equal((await handle(watch,{origin:'https://example.com'})).status,400);
 assert.equal((await handle(watch,{'x-axo-owner':other})).status,401);
 assert.equal((await handle({}, {'x-axo-owner':other},'GET')).status,401);
 allowed=false;assert.equal((await handle(watch)).status,403);assert.equal((await handle(planBody)).status,403);
 allowed=true;
 const {out:w}=await handle(watch);assert.equal(w.rules.length,1);assert(!('baseline' in w.rules[0]));
 assert.equal((await handle(watch)).status,400);assert.equal((await handle(planBody)).status,200);
 await svc.change(wallet,{action:'push',endpoint});
 await assert.rejects(svc.change(other,{action:'push',endpoint}));
 const stranger=await svc.change(wallet,{action:'unpush',endpoint:endpoint+'x'});
 assert(!stranger.onDevice);
 await svc.change(wallet,{action:'push',endpoint});
 assert((await svc.change(wallet,{action:'unpush',endpoint})).onDevice);
 await svc.change(wallet,{action:'push',endpoint});
 at+=60000;market=[row(at,1,2)];await svc.tick();
 assert.equal(sent,1);assert.equal((await svc.view(wallet)).alerts.length,2);
 assert.equal((await svc.view(other)).rules.length,0);
 assert.equal((await svc.view(wallet)).plans[0].status,'open');
 svc=make();
 assert.equal((await svc.view(wallet)).delivery,'accepted');
 const pub=(await handle({}, {},'GET','')).out;
 assert(!JSON.stringify(pub).includes(wallet));assert(!('alerts' in pub));assert.equal(pub.lab.groups.length,6);
 assert.equal(pub.lab.groups[0].rows[0].results[1].rate,null);
 await svc.change(wallet,{action:'read'});assert((await svc.view(wallet)).alerts.every(a=>a.read));
 await svc.change(wallet,{action:'pause',id:w.rules[0].id});
 at+=60000;market=[row(at,1.3,1)];allowed=false;await svc.tick();
 assert((await svc.view(wallet)).suspended);assert(!(await svc.view(wallet)).plans[0].exit);
 allowed=true;at+=60000;market=[row(at,1.4,1)];await svc.tick();
 assert.equal((await svc.view(wallet)).suspended,false);
 await svc.change(wallet,{action:'resume',id:w.rules[0].id});
 await svc.change(wallet,{action:'remove',id:w.rules[0].id});
 await svc.forgetOwner(wallet);svc=make();
 assert.equal((await svc.view(wallet)).plans.length,0);assert(!(await svc.view(wallet)).notifications);
 const reserved=row(at);
 const scoped=createSentinel({now:()=>at,auth,book,desk:{snapshot:()=>({rows:[]}),sentinelRows:ids=>ids.length?[reserved]:[]}});
 await scoped.change(other,{...watch,scope:'market'});
 await scoped.change(wallet,watch);
 at+=60000;await scoped.tick();
 assert.equal((await scoped.view(other)).rules[0].covered,0);
 reserved.project.seenAt=at+=60000;reserved.project.changes.m5=2;
 await scoped.tick();
 assert.equal((await scoped.view(other)).alerts.length,0);
 assert.equal((await scoped.view(wallet)).alerts.length,1);
 console.log('PASS five-chain rules, scope, staleness, costs, partial fills, trailing stops, RPC evidence, push, holder revocation, wallet isolation, cold restart and deletion');
}finally{await fs.rm(tmp,{recursive:true,force:true});}
