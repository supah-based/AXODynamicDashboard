import assert from 'node:assert/strict';
import {Interface} from 'ethers';
import {Keypair,TransactionMessage,VersionedTransaction} from '@solana/web3.js';
import bs58 from 'bs58';
import {createFillReader,validProof,evmFill,solanaFill,tradeDigest} from './axo-live-fills.mjs';
import {SOL} from './axo-solana-trade.mjs';
import {SWAP_CHAINS} from './axo-swap-api.mjs';
import {createMarketArt} from './axo-market-art.mjs';
import {createRule,evaluateRule} from './axo-sentinel-engine.mjs';
import Book from './axo-positions-model.cjs';

const at=Date.now()-120000,hex=(d,n=40)=>'0x'+d.repeat(n);
const wallet=hex('1'),other=hex('3'),token=hex('2'),native=hex('0'),pool=hex('c'),hash=hex('a',64);
const input='0x08010203',network=SWAP_CHAINS.base,router=network.router;
const digest=tradeDigest({quote:{transactionRequest:{data:input}}});
const proof={chain:'base',hash,wallet,fromToken:native,toToken:token,digest,amountRaw:'1000'};
const abi=new Interface(['event LiFiGenericSwapCompleted(bytes32 indexed transactionId,string integrator,string referrer,address receiver,address fromAssetId,address toAssetId,uint256 fromAmount,uint256 toAmount)',
 'event Transfer(address indexed from,address indexed to,uint256 amount)']);
const log=(event,args,address)=>({address,...abi.encodeEventLog(abi.getEvent(event),args)});
const swap=(from,to,paid,received)=>log('LiFiGenericSwapCompleted',[hash,'axo-local','',wallet,from,to,paid,received],router);
const tx={chainId:'0x2105',hash,input,from:wallet,to:router,value:'0x3e8',blockNumber:'0x30',blockHash:hex('b',64)};
const receipt={transactionHash:hash,from:wallet,to:router,status:'0x1',blockNumber:tx.blockNumber,blockHash:tx.blockHash,
 effectiveGasPrice:'0x2',gasUsed:'0xa',l1Fee:'0x5',logs:[swap(native,token,1000,2500),log('Transfer',[router,wallet,2500],token)]};
assert(validProof(proof,SWAP_CHAINS));
for(const invalid of [{wallet:hash},{hash:'123'},{chain:'invalid'},{chain:'constructor'},{amountRaw:'0'},{digest:'x'},{toToken:native}]){
 assert(!validProof({...proof,...invalid},SWAP_CHAINS));
}
const filled=evmFill(proof,network,tx,receipt,'0x31');
assert.deepEqual(filled,{status:'confirmed',paid:'1000',received:'2500',fee:'25',block:48});
for(const patch of [{hash:hex('c',64)},{from:other},{chainId:56},{value:'0x4'},{input:'0x0102'},{blockHash:hash},{to:other}]){
 assert.equal(evmFill(proof,network,{...tx,...patch},receipt,49).status,'unverified');
}
for(const patch of [{logs:[]},{logs:[receipt.logs[0]]},{logs:receipt.logs.concat(receipt.logs[0])},{transactionHash:hex('c',64)}]){
 assert.equal(evmFill(proof,network,tx,{...receipt,...patch},49).status,'unverified');
}
assert.equal(evmFill(proof,network,tx,receipt,48).status,'pending');
assert.equal(evmFill(proof,network,tx,null,50).status,'pending');
assert.equal(evmFill(proof,network,tx,{...receipt,status:'0x0'},50).status,'failed');
const sell={...proof,fromToken:token,toToken:native};
assert.equal(evmFill(sell,network,{...tx,value:'0x0'},{...receipt,logs:[
 swap(token,native,1000,520),log('Transfer',[wallet,router,1000],token)]},50).received,'520');

const owner=Keypair.generate(),mint=Keypair.generate().publicKey.toBase58();
const msg=new TransactionMessage({payerKey:owner.publicKey,recentBlockhash:mint,instructions:[]}).compileToV0Message();
const vtx=new VersionedTransaction(msg);
const svmDigest=tradeDigest({svm:{serialized:Buffer.from(vtx.serialize()).toString('base64')}});
vtx.sign([owner]);
const sol={chain:'solana',wallet:owner.publicKey.toBase58(),hash:bs58.encode(vtx.signatures[0]),fromToken:SOL,toToken:mint,amountRaw:'100',digest:svmDigest};
const ctx={slot:123,transaction:[Buffer.from(vtx.serialize()).toString('base64'),'base64'],meta:{err:null,
 preTokenBalances:[],postTokenBalances:[{mint,owner:sol.wallet,uiTokenAmount:{amount:'10050'}}],preBalances:[50000],postBalances:[44900],fee:5000}};
assert(validProof(sol,SWAP_CHAINS));
assert.equal(solanaFill(sol,ctx).received,'10050');
assert.equal(solanaFill({...sol,digest},ctx).status,'unverified');
assert.equal(solanaFill({...sol,hash:sol.hash+'2'},ctx).status,'unverified');
assert.equal(solanaFill({...sol,toToken:sol.wallet},ctx).status,'unverified');
assert.equal(solanaFill(sol,{...ctx,meta:{...ctx.meta,err:'failed'}}).status,'failed');

const project={chain:'base',address:token,pair:pool,symbol:'TOKEN',name:'Test',provider:'Fixture',price:1,seenAt:at,liquidity:120000};
const row={project,quality:'current'};
let calls=0;
const reader=createFillReader({networks:SWAP_CHAINS,rpc:{settlement:async()=>{calls++;return {tx,receipt,tip:50,provider:'Test RPC'};}},
 marks:()=>[row,{project:{...project,address:other}}]});
const [result]=await Promise.all([reader.check(proof),reader.check(proof)]);
assert.equal(calls,1);assert.equal(result.status,'confirmed');
assert.deepEqual(reader.prices([{chain:'base',address:token,pool}]).rows,[row]);
assert.throws(()=>reader.prices(Array(25).fill(project)));
assert.throws(()=>reader.prices([{chain:'base',address:token}]));

const q={request:{...proof,fromDecimals:18,toDecimals:6},digest,quote:{estimate:{toAmountMin:'2000'},action:{fromToken:{symbol:'ETH'},toToken:{symbol:'TOKEN'}}}};
const pending=Book.submission(project,q,hash,at),buy=Book.settle(pending,result);
assert.equal(pending.status,'pending');assert.equal(buy.status,'confirmed');
assert.equal(Book.settle(pending,{...result,paid:'1'}).status,'unverified');
assert.equal(Book.settle(pending,{...result,hash:'other'}).status,'pending');
assert.equal(Book.positions([pending,buy],other).length,0);
const exit={...buy,side:'sell',hash:hex('d',64),submitted:at+10,fromToken:token,toToken:native,fromDecimals:6,toDecimals:18,paid:'1000',received:'520'};
const [p]=Book.positions([pending,exit,buy,buy],wallet);
assert.equal(p.units,1500n);assert.equal(p.basis,600n);assert.equal(p.realized,120n);
assert(!Book.positions([exit],wallet)[0].complete);
assert(!Book.positions([buy,{...exit,toToken:other}],wallet)[0].complete);
const [closed]=Book.positions([buy,exit,{...exit,hash:'other',paid:'1500',received:'750'}],wallet);
assert.equal(closed.units,0n);assert.equal(closed.realized,270n);
const initial=Book.observe(null,p,row,at);assert.equal(initial.alerts.length,0);
const mark={...row,project:{...project,price:1.13,seenAt:at+60000,liquidity:90000,changes:{m5:12}},risk:{excluded:true}};
const alert=Book.observe(initial.state,p,mark,at+60000);
assert.deepEqual(alert.alerts.map(x=>x.type),['risk','up','depth','fast']);
assert.equal(Book.observe(alert.state,p,mark,at+60000).alerts.length,0);
for(const update of [{pair:other},{address:other},{seenAt:at+90000}]){
 assert.equal(Book.observe(initial.state,p,{...mark,project:{...mark.project,...update}},at+60000).alerts.length,0);
}
assert.equal(Book.observe(initial.state,p,{...mark,quality:'stale'},at+60000).alerts.length,0);
const rule=createRule({kind:'move',scope:'pool',identity:{chain:'base',address:token,pool}},at);
const check=(rate,seconds,provider='Fixture')=>evaluateRule(rule,[{...row,project:{...project,provider,seenAt:at+seconds*1000,price:rate}}],new Map(),at+seconds*1000);
assert.equal(check(1,0).length,0);assert.equal(check(1.05,30).length,0);assert.equal(check(1.10,60).length,1);
assert.equal(check(.80,90).length,0);assert.equal(check(.80,3900).length,0);
assert.equal(check(.5,3920,'Other').length,0);assert.equal(check(.45,3950,'Other').length,1);
const url='https://cdn.dexscreener.com/x.png';
let reads=0;
const art=createMarketArt({get:async u=>{
 assert(u.endsWith('/base/'+token));reads++;
 return {data:[{chainId:'bsc',baseToken:{address:token},info:{imageUrl:url}},
  {chainId:'base',baseToken:{address:other},info:{imageUrl:url}},
  {chainId:'base',baseToken:{address:token},info:{header:url,imageUrl:'https://example.com/image.jpg'}}]};
}});
await art.collect([row]);await art.collect([row]);assert.equal(reads,1);
assert.equal(art.get(project).bannerUrl,url);assert(!art.get(project).imageUrl);
assert(!art.get({...project,chain:'arc'}).bannerUrl);
console.log('PASS EVM and Solana settlement, route binding, receipt deduplication, exact-pool marks, partial exits, risk and move monitoring, artwork provenance.');
