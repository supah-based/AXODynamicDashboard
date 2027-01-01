import {hatchRoll} from './axo-pet-genetics.mjs';
// Real Streams HTTP bridge and private store. All wallets, cookies, keys and
// native responses are disposable fixtures. No request goes to AXO.pet.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {Wallet,verifyMessage} from 'ethers';
import {SiweMessage} from 'siwe';
import {id,store} from './axo-community-store.mjs';
import {createHatcheryHeat} from './axo-hatchery-heat.mjs';
import {createRushAwards} from './axo-pet-rush-awards.mjs';

// AXO_PET_SOURCE optionally supplies an adjacent trusted checkout of the
// companion issuer for an interoperability run using the real host adapter.
const require=createRequire(import.meta.url),source=process.env.AXO_PET_SOURCE;
function loadIssuer(root){
 const {createScoutRush}=require(path.resolve(root,'packages/pet-domain/src/scout-rush.cjs'));
 const {handleScoutRush}=require(path.resolve(root,'apps/pet-api/src/hatchery-scout-rush.cjs'));
 const state={players:{},ledger:[]};
 for(const wallet of [owner,other])state.players[wallet]={id:wallet,ownerAddress:wallet,walletVerified:true,pet:{genesisId:'pet-test-'+wallet,xp:50}};
 const native=createScoutRush({
  secret,now,requirePlayer:wallet=>({state,owner:wallet,player:state.players[wallet]}),
  requireXpParticipation:()=>({complete:true}),epochWindow:t=>({id:t<windowInfo.startsAt?windowInfo.previousEpochId:epochId,startMs:windowInfo.startsAt,endMs:windowInfo.endsAt}),
  rewardEntries:s=>s.ledger,
  queueEpochLedgerReward:(s,{player,...row})=>s.ledger.push({...row,playerId:player.id,displayEpochId:epochId}),
  saveState(){},recordEvent(){}
 });
 return {
  state,submit:(wallet,d)=>handleScoutRush({submitScoutRush:native.submit},wallet,d),
  capability:wallet=>native.capability(state,wallet)
 };
}

const now=()=>Date.parse('2026-12-29T13:00:00Z'),epochId='AXO-2026-W53';
const windowInfo={startsAt:now()-86400000,endsAt:now()+6*86400000,previousEpochId:'AXO-2026-W52'};
const secret=randomBytes(32).toString('hex'),posts=[],seenMacs=[];
const one=Wallet.createRandom(),two=Wallet.createRandom();
const owner=one.address.toLowerCase(),other=two.address.toLowerCase();
const sessions=new Map(),challenges=new Map(),cookies=new Map(),boards=new Map();
const game=(age=5000)=>({gameId:id(),finishedAt:now()-age,correct:3,rivalCorrect:1,answered:3,rivalAnswered:3});
const success=game(),lost=game(6000),unconfirmed=game(7000),stale=game(86400001),foreign=game();
const games=[success,lost,unconfirmed,stale];
const issuer=source?loadIssuer(source):null;
const dir=await mkdtemp(path.join(os.tmpdir(),'axo-rush-xp-'));
const file=path.join(dir,'private.json');
const db=store(file,()=>({version:1,players:{},rushAwards:{[owner]:games,[other]:[foreign]}}));
let mode='',reads=0,api,hold;
function resetBridge(database=db,key=secret){
 const rushAwards=createRushAwards({db:database,secret:key,now});
 api=createHatcheryHeat({rushAwards,now,session:req=>{
  const session=sessions.get(req.headers['x-test-session']);
  if(!session)throw Object.assign(Error('No wallet'),{status:401});
  return session;
 },fetchImpl:upstream});
}
function board(wallet){
 const genesisId='AXO-012345ABCD';
 return {hatched:true,projectQuests:[],player:{ownerAddress:wallet,participation:{complete:true}},
  dailyPromotionQuest:{prerequisites:{xConnected:true,telegramConnected:true}},
  pet:{name:'Scout',level:2,xp:50,lineageId:'emerald_sprout',lineage:{label:'Emerald Protocol Builder'},
   genesisId,nft:{status:'OFFCHAIN_WALLET_BOUND',ownerAddress:wallet,chainId:4663},
   arena:{...hatchRoll(genesisId),genesisId,selection:'random',locked:true,canChoose:false,identityVerified:true}},
  ledger:{currentEpochId:epochId,currentEpochXp:11},
  scoutRush:issuer?.capability(wallet)??{version:1,eligible:true,epochId,...windowInfo,receipts:[]}};
}
const errors=[];
async function upstream(url,options){
 try{
  const path=new URL(url).pathname;
  assert.equal(new URL(url).origin,'https://axo.pet');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.origin,'https://axo.pet');
  assert.ok(!options.headers.cookie.includes('streams-cookie'));
  const d=options.body?JSON.parse(options.body):null;
  if(path==='/api/wallet/challenge'){
   const address=[one,two].find(w=>w.address.toLowerCase()===d.address.toLowerCase()).address;
   const message=new SiweMessage({domain:'axo.pet',address,uri:'https://axo.pet',version:'1',
    statement:'Sign in to AXO. This does not submit a transaction or grant token approval.',
    chainId:4663,nonce:randomBytes(8).toString('hex'),issuedAt:new Date(now()).toISOString(),
    expirationTime:new Date(now()+300000).toISOString()}).prepareMessage();
   challenges.set(address.toLowerCase(),message);
   return Response.json({message,chainId:4663});
  }
  if(path==='/api/wallet/verify'){
   const address=d.address.toLowerCase(),key=id();
   assert.equal(verifyMessage(challenges.get(address),d.signature).toLowerCase(),address);
   cookies.set(key,address);
   if(!boards.has(address))boards.set(address,board(address));
   return Response.json({connected:true,address},{headers:{'set-cookie':'native='+key+'; Secure; HttpOnly; Path=/; Max-Age=3600'}});
  }
  const wallet=cookies.get(options.headers.cookie.slice('native='.length));
  const b=boards.get(wallet);
  assert.ok(b,'No native session');
  if(path==='/api/wallet/session')return Response.json({connected:true,address:mode==='wrong-wallet'?other:wallet});
  if(path==='/api/hatchery'){
   reads++;
   if(mode==='drop-readback')return Response.json({error:'offline'},{status:503});
   if(mode==='unsupported')return Response.json({...b,scoutRush:undefined});
   if(mode==='ineligible')return Response.json({...b,scoutRush:{...b.scoutRush,eligible:false}});
   return Response.json(b);
  }
  assert.equal(path,'/api/hatchery/scout-rush');
  assert.equal(options.method,'POST');
  assert.deepEqual(Object.keys(d).sort(),['mac','proof']);
  const {proof,mac}=d;
  const entry=games.find(x=>x.gameId===proof.gameId);
  assert.ok(entry);
  assert.equal(wallet,owner);
  assert.deepEqual(proof,{version:1,owner,...entry,issuedAt:now()});
  const body=['axo-scout-rush/v1',entry.gameId,owner,entry.finishedAt,entry.correct,
   entry.rivalCorrect,entry.answered,entry.rivalAnswered,now()];
  const expected=createHmac('sha256',Buffer.from(secret,'hex')).update(JSON.stringify(body)).digest('hex');
  assert.ok(mac===expected,'Bad issuer proof');
  seenMacs.push(mac);posts.push(entry.gameId);
  const {gameId,finishedAt,correct,rivalCorrect}=entry;
  if(hold){
   const gate=hold;hold=null;gate.entered.resolve();
   await gate.release.promise;
  }
  const receiptId=createHash('sha256').update(JSON.stringify(['axo-scout-rush/v1',owner,gameId])).digest('hex');
  let receipt={version:1,id:receiptId,gameId,owner,epochId,finishedAt,correct,rivalCorrect,petXp:8,epochXp:8};
  if(mode==='receipt-only')return Response.json({receipt});
  if(issuer){
   ({receipt}=await issuer.submit(wallet,d));
   b.scoutRush=issuer.capability(wallet);
   b.pet.xp=issuer.state.players[wallet].pet.xp;
   b.ledger.currentEpochXp=11+issuer.state.ledger.filter(item=>item.playerId===wallet).reduce((sum,item)=>sum+item.amount,0);
  }else{
   b.scoutRush.receipts.push(receipt);
   b.pet.xp+=8;b.ledger.currentEpochXp+=8;
  }
  if(mode==='lost-response'){mode='drop-readback';throw lostResponse;}
  return Response.json({receipt});
 }catch(e){if(e!==lostResponse)errors.push(e);throw e;}
}
const lostResponse=Error('Simulated network loss after issuer commit');
const server=http.createServer(async(req,res)=>{
 if(!await api.handle(req,res,new URL(req.url,'http://localhost'))){res.writeHead(404);res.end();}
});
async function call(route,body,session='one',headers={}){
 const answer=await new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:server.address().port,path:'/api/hatchery-heat'+route,
   method:body?'POST':'GET',headers:{host:'127.0.0.1:43187',origin:'http://127.0.0.1:43187',
    'content-type':'application/json','x-axo-request':'1','x-test-session':session,cookie:'streams-cookie=private',...headers}},res=>{
   let raw='';res.on('data',chunk=>raw+=chunk);
   res.on('end',()=>resolve({raw,status:res.statusCode,cache:res.headers['cache-control']}));
  });
  req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
 });
 if(errors.length)throw errors[0];
 assert.equal(answer.cache,'private, no-store');
 for(const value of [secret,...seenMacs,...cookies.keys()])assert.ok(!answer.raw.includes(value),'Secret leaked into browser response');
 return {status:answer.status,data:JSON.parse(answer.raw)};
}
async function login(session='one',wallet=one){
 sessions.set(session,{id:id(),address:wallet.address,expiresAt:now()+3600000});
 const challenge=await call('/challenge',{},session);
 assert.equal(challenge.status,200);
 const signed=await call('/verify',{signature:await wallet.signMessage(challenge.data.message)},session);
 assert.equal(signed.status,200);
 assert.equal(signed.data.wallet,wallet.address.toLowerCase());
}
const claim=(g,extra={},session='one',headers={})=>call('/scout-rush',{owner,gameId:g.gameId,...extra},session,headers);
async function refused(result,expected){
 const {status,data}=await result;
 assert.ok(status>=400,'Unexpectedly accepted a rejected claim');
 if(expected)assert.equal(status,expected);
 assert.notEqual(status,429,'Rate limiter masked an assertion');
 assert.equal(data.receipt,undefined);
}
try{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 resetBridge(db,'');
 await login();await refused(claim(success),503);
 resetBridge();sessions.clear();
 await refused(claim(success),401);
 await login();await login('two',two);
 await refused(claim(success,{},'one',{'x-axo-request':'0'}));
 await refused(claim(success,{},'one',{origin:'https://example.com'}));
 await refused(claim(success,{owner:other}));
 await refused(claim(success,{owner:other},'two'));
 await refused(claim(success,{petXp:1000,epochXp:1000,correct:3}));
 await refused(claim(foreign));await refused(claim(game()));await refused(claim(stale));
 for(mode of ['unsupported','ineligible','wrong-wallet'])await refused(claim(success));
 mode='';
 assert.deepEqual(posts,[]);
 await login();
 // Submitting from another signed browser must not double-credit this wallet.
 await login('another');
 const prior=reads,gate={entered:Promise.withResolvers(),release:Promise.withResolvers()};
 hold=gate;
 const first=claim(success);
 try{
  await Promise.race([gate.entered.promise,first.then(r=>assert.fail('Issuer bypassed: '+r.status))]);
  await refused(claim(success,{},'another'),409);
 }finally{gate.release.resolve();}
 const ok=await first;
 assert.equal(ok.status,200);
 assert.ok(reads>=prior+2,'Require a fresh board before and after submission');
 assert.equal(ok.data.receipt.gameId,success.gameId);
 assert.equal(ok.data.receipt.petXp,8);assert.equal(ok.data.receipt.epochXp,8);
 assert.equal(ok.data.pet.xp,58);assert.equal(ok.data.pet.epochXp,19);
 const theirs=await call('?refresh=1',undefined,'two');
 assert.equal(theirs.data.wallet,other);
 assert.ok(!JSON.stringify(theirs.data).includes(owner));
 assert.ok(!JSON.stringify(theirs.data).includes(success.gameId));
 assert.equal(theirs.data.pet.xp,50);
 assert.equal((await claim(success)).data.receipt.id,ok.data.receipt.id);
 assert.deepEqual(posts,[success.gameId]);

 // A response without a matching private board entry is never proof of payment.
 mode='receipt-only';await refused(claim(unconfirmed));
 assert.deepEqual(posts,[success.gameId,unconfirmed.gameId]);

 // Simulate issuer commit followed by a connection drop. A new process and
 // fresh login must recover the same receipt without a second POST.
 mode='lost-response';await refused(claim(lost));
 mode='';resetBridge(store(file,()=>assert.fail('Private store missing')));
 await login();
 // Resolve only exact receipts when the previous POST outcome is unknown.
 const receipts=boards.get(owner).scoutRush.receipts;
 const savedReceipt=receipts.find(r=>r.gameId===lost.gameId);
 const pristine={...savedReceipt};
 for(const patch of [
  {id:ok.data.receipt.id}, // Valid digest for another duel
  {owner:other},{epochId:'AXO-2026-W52'},{correct:2},
  {petXp:10,epochXp:10},{petXp:3,epochXp:3},{epochXp:2}
 ]){
  Object.assign(savedReceipt,patch);
  await refused(claim(lost),502);
  Object.assign(savedReceipt,pristine);
 }
 // A lost response immediately before weekly rollover can still be recovered.
 const boardNow=boards.get(owner);
 Object.assign(boardNow.scoutRush,{epochId:'AXO-2027-W01',previousEpochId:epochId,startsAt:now()-1000,endsAt:now()+604799000});
 boardNow.ledger.currentEpochId='AXO-2027-W01';
 boardNow.ledger.currentEpochXp=0;
 await refused(claim(unconfirmed),409);
 const recovered=await claim(lost);
 assert.equal(recovered.status,200);
 assert.deepEqual(recovered.data.receipt,pristine);
 assert.equal(recovered.data.pet.xp,66);assert.equal(recovered.data.pet.epochXp,0);
 assert.deepEqual(posts,[success.gameId,unconfirmed.gameId,lost.gameId]);
 if(issuer){
  assert.equal(issuer.state.players[owner].pet.xp,66);
  assert.equal(issuer.state.players[other].pet.xp,50);
  assert.deepEqual(issuer.state.ledger.map(row=>row.amount),[8,8]);
  console.log('Companion issuer passed • actual AXO.pet domain and host adapter, isolated wallet and persistence fixtures.');
 }
 const saved=await readFile(file,'utf8');
 for(const value of [secret,...seenMacs,...cookies.keys()])assert.ok(!saved.includes(value),'Secret persisted to disk');
 console.log('Scout Rush bridge passed • signed wallets, private receipts, exact proof, unsupported and forged claims, native readback and retry after restart.');
}finally{
 server.close();await rm(dir,{recursive:true,force:true});
}
