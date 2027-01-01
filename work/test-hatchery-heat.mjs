import {hatchRoll} from './axo-pet-genetics.mjs';
import assert from 'node:assert/strict';
import http from 'node:http';
import {Wallet} from 'ethers';
import {SiweMessage} from 'siwe';
import {createHatcheryHeat,heatJudgment} from './axo-hatchery-heat.mjs';

import Networks from './axo-hatchery-networks.cjs';
import {createScoutLedger,sharedScouts,readScoutReceipt,scoutGate} from './axo-pet-scout.mjs';
let clock=Date.now(),mode='',posts=0,delay=null,observed=[];
const owner=Wallet.createRandom(),other=Wallet.createRandom(),token='0x'+'a'.repeat(40);
const sessions=new Map([['one',{id:'one',address:owner.address,expiresAt:clock+3600000}],['two',{id:'two',address:other.address,expiresAt:clock+3600000}]]);
const cookie='__Host-axo_holder_session=private-upstream-secret; Secure; HttpOnly; Path=/; Max-Age=3600';
const boards=new Map();
const genesisId='AXO-012345ABCD';
const makeBoard=()=>({hatched:true,player:{ownerAddress:owner.address,participation:{complete:true}},
 dailyPromotionQuest:{prerequisites:{xConnected:true,telegramConnected:true}},
 pet:{level:2,xp:50,genesisId,lineageId:'emerald_sprout',lineage:{label:'Emerald Protocol Builder'},
 nft:{status:'OFFCHAIN_WALLET_BOUND',ownerAddress:owner.address,chainId:4663},
 arena:{...hatchRoll(genesisId),genesisId,selection:'random',locked:true,canChoose:false,identityVerified:true}},canonicalAxoCorroboration:{required:true,complete:true},crossChainNominations:[{chainId:8453,address:token,xpAwarded:0,private:'omit'},{chainId:999,address:token}],projectQuests:[{address:token,accepting:true,completedByPlayer:false,task:{id:'server-chosen-current-task',type:'contract_scout'}}]});
function nativeOwner(options){return options.headers.cookie.includes('private-upstream-secret-two')?other.address:owner.address;}
const upstream=async(url,options)=>{
 assert.ok(url.startsWith('https://axo.pet/api/'));assert.equal(options.redirect,'error');assert.equal(options.headers.origin,'https://axo.pet');
 assert.ok(!options.headers.cookie.includes('dashboard-private-cookie'));
 const route=new URL(url).pathname,b=options.body?JSON.parse(options.body):null;observed.push(route);
 if(route==='/api/wallet/challenge'){
  const message=new SiweMessage({domain:mode==='wrong_domain'?'bad.example':'axo.pet',address:mode==='wrong_address'?other.address:owner.address,statement:'Sign in to AXO. This does not submit a transaction or grant token approval.',uri:'https://axo.pet',version:'1',chainId:mode==='wrong_chain'?1:4663,nonce:'abc12345',issuedAt:new Date(clock).toISOString(),expirationTime:new Date(clock+300000).toISOString()}).prepareMessage();
  return Response.json({message,chainId:4663});
 }
 if(route==='/api/wallet/verify')return Response.json({connected:true,address:mode==='wrong_verified_wallet'?other.address:owner.address},{headers:{'set-cookie':cookie}});
 if(route==='/api/wallet/session')return Response.json({connected:mode!=='expired',address:mode==='wrong_session'?other.address:nativeOwner(options)});
 const address=nativeOwner(options);if(!boards.has(address))boards.set(address,makeBoard());const d=boards.get(address);
 if(route==='/api/hatchery'){
  if(mode==='unhatched')return Response.json({hatched:false,wallet:address});
  if(mode==='ineligible')return Response.json({...d,player:{...d.player,participation:{complete:false}}});
  if(mode==='passport')return Response.json({...d,player:{participation:{complete:false}}});
  if(mode==='canonical')return Response.json({...d,canonicalAxoCorroboration:{required:true,complete:false,address:'0x'+'b'.repeat(40)}});
  return Response.json(d);
 }
 if(route==='/api/hatchery/care'||route==='/api/hatchery/pet'){
  if(mode==='drop_care')throw Error('offline');
  if(mode==='no_receipt')return Response.json({ok:true});
  if(route==='/api/hatchery/pet'){
   assert.deepEqual(b,{durationMs:120,interaction:'QUICK_CUDDLE'});
   d.player.care.petting={available:false,nextHappinessAt:new Date(clock+120000).toISOString()};
   d.pet.vitals.happiness++;
  }else{
   assert.deepEqual(Object.keys(b),['action']);
   d.player.care.actions[b.action].completedToday=true;d.pet.xp+=4;
  }
  return Response.json(d);
 }
 if(route==='/api/hatchery/feed'&&b.taskId==='auto_chain_project'){
  assert.deepEqual(Object.keys(b).sort(),['data','taskId','type']);
  if(b.data.startsWith('solana:')){
   assert.equal(b.type,'contract_scout');
   const mint=b.data.slice(Networks.solanaNetwork.length+1);
   scoutPosts.push(b.data);
   const nomination={id:'fixture-sol',chain:'solana',caipNetworkId:Networks.solanaNetwork,address:mint,subjectKey:b.data,
    status:'VERIFIED_CHAIN_RESEARCH_NOMINATION',petXpAwarded:8,epochXpAwarded:8,xpAwarded:8,
    proof:{slot:303,program:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',strength:'FINALIZED_INITIALIZED_MINT',source:'SOLANA_MAINNET_RPC'}};
   d.crossChainNominations.push(nomination);d.solanaScout.remainingToday--;
   d.pet.xp+=8;d.ledger.currentEpochXp+=8;
   return Response.json({result:{nomination,petXpAwarded:8,epochXpAwarded:8,epochId:d.ledger.currentEpochId}});
  }
  assert.equal(b.type,'contract_scout');assert.match(b.data,/^eip155:(4663|8453|56|5042):0x[0-9a-f]{40}$/);
  const [,id,address]=b.data.split(':');scoutPosts.push(b.data);
  if(mode==='drop_feed')throw Error('response lost');
  if(mode==='reject_feed')return Response.json({error:'not_accepted'},{status:409});
  if(id==='4663'){
   d.projectQuests.push({address,accepting:true});return Response.json({result:{xpAwarded:4}});
  }
  const nomination={chainId:Number(id),address:mode==='wrong_token'?token:address};
  d.crossChainNominations.push(nomination);
  return Response.json({result:{nomination,petXpAwarded:4,epochXpAwarded:mode==='zero'?0:2,epochId:d.ledger.currentEpochId}});
 }
 if(route==='/api/hatchery/feed'){
  posts++;assert.equal(b.taskId,'server-chosen-current-task');assert.equal(b.data,token);assert.equal(b.type,'contract_scout');assert.deepEqual({...b,taskId:undefined,type:undefined,data:undefined},{...heatJudgment(b.heatScore),taskId:undefined,type:undefined,data:undefined});
  if(delay)await delay;if(mode==='timeout')throw Error('network reset');if(mode==='empty')return new Response('');if(mode==='rejected')return Response.json({error:'hatchery_crew_passport_required'},{status:403});
  if(mode==='bad_receipt')return Response.json({result:{heatScore:1,epochId:'AXO-2026-W42',xpAwarded:4}});
  d.projectQuests[0].completedByPlayer=true;d.projectQuests[0].userJudgment={heatScore:b.heatScore};return Response.json({result:{heatScore:b.heatScore,epochId:'AXO-2026-W42',xpAwarded:4}});
 }
 throw Error('unexpected route');
};
const scoutPosts=[],research=[],data={players:{}},pools=new Map();
const scouts=createScoutLedger({now:()=>clock,db:{read:async()=>data,update:async fn=>fn(data)},pools:()=>pools,
 token:async ({chain})=>({kind:chain==='solana'?'mint':'contract',status:mode==='no_code'?'unconfirmed':'available',height:111,observedAt:mode==='stale'?clock-500000:clock}),
 research:async p=>{research.push(p);return {queued:mode!=='no_market',pool:p.pool||token,symbol:'Test'};}});
const api=createHatcheryHeat({scouts,now:()=>clock,session:req=>{const s=sessions.get(req.headers['x-test-owner']||'one');if(!s)throw Object.assign(Error('Sign in'),{status:401});return s;},fetchImpl:upstream});
const server=http.createServer(async(req,res)=>{if(!await api.handle(req,res,new URL(req.url,'http://localhost'))){res.writeHead(404);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
async function call(route='',body,headers={}){return new Promise((resolve,reject)=>{const q=http.request(base+'/api/hatchery-heat'+route,{method:body===undefined?'GET':'POST',headers:{host:'127.0.0.1:43187',origin:'http://127.0.0.1:43187','content-type':'application/json','x-axo-request':'1',cookie:'dashboard-private-cookie=never-forward',...headers}},r=>{let raw='';r.on('data',x=>raw+=x);r.on('end',()=>{try{const data=JSON.parse(raw);assert.equal(r.headers['cache-control'],'private, no-store');assert.ok(!JSON.stringify(data).includes('private-upstream-secret'));resolve({status:r.statusCode,data});}catch(e){reject(e);}});});q.on('error',reject);q.end(body===undefined?undefined:JSON.stringify(body));});}
async function login(){clock+=60001;mode='';const c=await call('/challenge',{});assert.equal(c.status,200);return call('/verify',{signature:await owner.signMessage(c.data.message)});}
try{
 assert.deepEqual(heatJudgment(0),{heatScore:0,verdict:'NOT_INTERESTING',confidence:100});assert.deepEqual(heatJudgment(5),{heatScore:5,verdict:'NEUTRAL',confidence:50});assert.deepEqual(heatJudgment(10),{heatScore:10,verdict:'INTERESTING',confidence:100});for(const n of [-1,11,null,'5',1.1])assert.throws(()=>heatJudgment(n));
 assert.equal((await call()).data.connected,false);assert.equal(observed.length,0);
 assert.equal((await call('',undefined,{'x-test-owner':'missing'})).status,401);
 assert.equal((await call('/vote',{address:token,heatScore:8},{origin:'https://bad.example'})).status,403);
 assert.equal((await call('/vote',{address:token,heatScore:8},{'x-axo-request':''})).status,403);
 for(const m of ['wrong_domain','wrong_address','wrong_chain']){mode=m;assert.equal((await call('/challenge',{})).status,502);}
 mode='';let c=await call('/challenge',{});assert.equal((await call('/verify',{signature:await other.signMessage(c.data.message)})).status,401);
 c=await call('/challenge',{});clock+=300001;assert.equal((await call('/verify',{signature:await owner.signMessage(c.data.message)})).status,401);
 c=await call('/challenge',{});mode='wrong_verified_wallet';assert.equal((await call('/verify',{signature:await owner.signMessage(c.data.message)})).status,401);
 const member=(await login()).data;
 assert.equal(member.projects[0].canVote,true);
 assert.deepEqual(member.nominations,[{chain:'base',address:token.toLowerCase(),xp:0}]);
 assert.equal((await call('/vote',{chain:'base',address:token,heatScore:8})).status,400);
 boards.get(owner.address).projectQuests[0].chainId=8453;
 assert.equal((await call('/vote',{address:token,heatScore:8})).status,409);
 delete boards.get(owner.address).projectQuests[0].chainId;
 assert.equal((await call('/verify',{signature:'0x00'})).status,401);
 const before=posts;for(const m of ['passport','canonical']){mode=m;assert.equal((await call('/vote',{address:token,heatScore:8})).status,409);}assert.equal(posts,before);
 mode='';assert.equal((await call('/vote',{address:other.address,heatScore:8,taskId:'forged'})).status,409);
 boards.get(owner.address).projectQuests[0].accepting=false;assert.equal((await call('/vote',{address:token,heatScore:8})).status,409);boards.get(owner.address).projectQuests[0].accepting=true;
 let release;delay=new Promise(r=>release=r);const pending=call('/vote',{address:token,heatScore:8,taskId:'forged'});await new Promise(r=>setTimeout(r,30));assert.equal((await call('/vote',{address:token,heatScore:2})).status,409);release();const saved=await pending;delay=null;assert.equal(saved.status,200);assert.equal(saved.data.receipt.heatScore,8);assert.equal(saved.data.receipt.xpAwarded,4);assert.equal(saved.data.projects[0].canVote,false);assert.equal((await call('/vote',{address:token,heatScore:2})).status,409);
 assert.equal((await call('',undefined,{'x-test-owner':'two'})).data.connected,false);
 for(const m of ['timeout','empty','bad_receipt']){sessions.set('one',{id:'session-'+m,address:owner.address,expiresAt:clock+3600000});boards.set(owner.address,makeBoard());await call('/disconnect',{});await login();mode=m;const r=await call('/vote',{address:token,heatScore:9});assert.equal(r.status,502);mode='';assert.equal((await call('?refresh=1')).data.projects[0].uncertain,true);const p=posts;assert.equal((await call('/vote',{address:token,heatScore:9})).status,409);assert.equal(posts,p);clock+=60001;}
 // A new signed Streams session gets a separate native connection and uncertainty ledger.
 sessions.set('one',{id:'new-session',address:owner.address,expiresAt:clock+3600000});boards.set(owner.address,makeBoard());await login();mode='unhatched';const unhatched=await call('?refresh=1');assert.equal(unhatched.status,200);assert.equal(unhatched.data.hatched,false);assert.deepEqual(unhatched.data.projects,[]);
 mode='wrong_session';assert.equal((await call('?refresh=1')).status,401);assert.equal((await call()).data.connected,false);
 sessions.set('one',{id:'care-session',address:owner.address,expiresAt:clock+3600000});
 const source=makeBoard();
 source.pet={...source.pet,level:2,xp:50,name:'Pip',lineage:{label:'Emerald Protocol Builder'},vitals:{happiness:72,energy:0,curiosity:101,bond:45},secret:'private'};
 source.ledger={currentEpochId:'AXO-2026-W53',currentEpochXp:24};
 source.player.care={petting:{available:true},streak:3,actions:{play:{completedToday:false},train:{completedToday:false},rest:{completedToday:false}}};
 boards.set(owner.address,source);
 const linked=(await login()).data.pet;
 assert.equal(linked.name,'Pip');assert.equal(linked.streak,3);assert.equal(linked.epochXp,24);
 assert.deepEqual(linked.vitals,{happiness:72,energy:0,curiosity:null,bond:45});
 assert(!Object.hasOwn(linked,'secret'));
 // A valid wallet, a cached XP value or membership alone cannot grant play.
 const req={headers:{'x-test-owner':'one'}},addr=owner.address.toLowerCase();
 const proof=()=>api.cachedPetXP(req,addr,'play');
 assert.equal(proof()?.character.identityVerified,true);
 for(const key of ['xConnected','telegramConnected']){
  source.dailyPromotionQuest.prerequisites[key]=false;
  // Match settlement bypasses a recent positive cache entry.
  const settlement=key==='xConnected';
  if(!settlement)clock+=32000;
  await assert.rejects(api.cachedPetXP.refresh(req,addr,settlement),{code:'passport_required'});
  assert.equal(proof(),null);
  const closed=(await call('?refresh=1')).data;
  assert.equal(closed.petAccess,false);assert.equal(closed.pet.xp,50);
  assert(!closed.pet.actions.cuddle.available&&!closed.projects[0].canVote);
  assert.equal(closed.daily,null);
  for(const [route,fields] of [['care',{action:'cuddle'}],['claim',{}],['social',{}],['referrals/activate',{}],
    ['scout-preview',{chain:'solana',reference:'So11111111111111111111111111111111111111112'}]]){
   const blocked=await call('/'+route,{owner:addr,...fields});
   assert.equal(blocked.status,403,route);assert.equal(blocked.data.code,'passport_required');
  }
  source.dailyPromotionQuest.prerequisites[key]=true;
  assert((await call('?refresh=1')).data.petAccess);
  clock+=61000;
 }
 source.pet.arena.identityVerified=false;
 assert.equal((await call('?refresh=1')).data.petAccess,false);
 assert.equal(proof(),null);
 source.pet.arena.identityVerified=true;
 assert.equal((await api.cachedPetXP.refresh(req,addr)).genesisId,genesisId);
 clock+=76000;
 assert.equal(proof(),null);
 assert.equal(api.cachedPetXP(req,addr),50);
 assert.equal((await api.cachedPetXP.refresh(req,addr)).genesisId,genesisId);
 const care={owner:owner.address,action:'play',xp:4000,taskId:'forged'};
 assert.equal((await call('/care',care,{origin:'https://example.com'})).status,403);
 assert.equal((await call('/care',{...care,action:'transfer'})).status,400);
 assert.equal((await call('/care',{...care,owner:other.address})).status,401);
 mode='ineligible';assert.equal((await call('/care',care)).status,409);
 const cuddled=await call('/care',{...care,action:'cuddle'});
 assert.equal(cuddled.data.pet.vitals.happiness,73);assert.equal(cuddled.data.pet.xp,50);
 mode='';const played=await call('/care',care);
 assert.equal(played.data.careReceipt.action,'play');assert.equal(played.data.pet.xp,54);
 assert.equal((await call('/care',care)).status,409);
 mode='drop_care';assert.equal((await call('/care',{...care,action:'train'})).status,502);
 mode='';assert.equal((await call('/care',{...care,action:'train'})).status,409);
 mode='no_receipt';assert.equal((await call('/care',{...care,action:'rest'})).status,502);
 mode='';assert.equal((await call('/care',{...care,action:'rest'})).status,409);
 assert.equal((await call('',undefined,{'x-test-owner':'two'})).data.pet,null);
 sessions.set('one',{id:'scout-session',address:owner.address,expiresAt:clock+3600000});
 const wallet=owner.address.toLowerCase(),sample='0x'+'b'.repeat(40),pair='0x'+'e'.repeat(40),mint='So11111111111111111111111111111111111111112';
 const preview=(chain,reference=sample,extra={})=>call('/scout-preview',{chain,reference,owner:wallet,...extra});
 const confirm=(r,extra={})=>call('/scout',{owner:wallet,id:r.data.offer.id,...extra});
 const seen=observed.length;
 // A local nomination does not earn native XP, but still needs a passport.
 assert.equal((await preview('arc')).status,401);
 assert.equal((await preview('solana',mint)).status,401);
 assert.equal(observed.length,seen);await login();
 mode='no_code';assert.equal((await preview('solana',mint)).data.code,'mint_unverified');
 mode='stale';assert.equal((await preview('solana',mint)).status,409);
 mode='no_market';const sol=await preview('solana',mint);
 assert.equal(sol.status,200);assert.equal(sol.data.offer.slot,111);
 const committed=await confirm(sol,{share:true});assert.equal(committed.status,200);
 assert.equal(committed.data.receipt.address,mint);
 assert.equal('petXP' in committed.data.receipt,false);assert(observed.length>seen);
 assert.equal(research.length,1);assert.deepEqual(research[0],{chain:'solana',address:mint,pool:null});
 assert.equal((await confirm(sol)).status,409);
 assert.equal((await preview('solana',mint)).data.code,'already_scouted');
 mode='';clock+=121000;await scouts.retry();await new Promise(r=>setImmediate(r));
 assert.equal(research.length,2);assert.equal(data.players[wallet].scouts[0].queued,true);
 assert.equal((await preview('base','eip155:56:'+sample)).status,400);
 assert.equal((await preview('base',sample,{owner:other.address})).status,401);
 source.dailyContractQuest={available:true};assert.equal((await login()).data.scout.available,true);
 assert.equal((await preview('base',token)).data.code,'known_scout');
 mode='no_code';assert.equal((await preview('arc')).data.code,'no_code');mode='';
 pools.set('b',{chain:'base',address:sample,pool:pair,symbol:'Sample'});
 assert.equal((await preview('base',pair)).data.code,'pool_address');
 const old=await preview('base',sample,{pool:pair});clock+=120001;
 assert.equal((await confirm(old)).status,409);
 const clean=await preview('base');assert.equal((await confirm(clean,{petXP:900})).status,409);
 const stale=await preview('base');pools.clear();assert.equal((await confirm(stale)).data.code,'changed');
 const valid=await preview('base');mode='canonical';assert.equal((await confirm(valid)).status,409);
 assert.equal(scoutPosts.length,0);
 assert.equal(scoutGate({...source,player:{...source.player,accountStatus:{suspended:true}}},clock).available,false);
 assert.equal(scoutGate({...source,dailyContractQuest:{completedToday:true,available:false}},clock).available,true);
 for(const [chain,id] of Object.entries({base:8453,arc:5042,bsc:56,robinhood:4663})){
  mode=chain==='arc'?'zero':'';
  const review=await preview(chain,'eip155:'+id+':'+sample);
  assert.equal(review.status,200);assert.equal(review.data.offer.chain,chain);
  const r=await confirm(review,{share:chain==='arc'});
  assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(scoutPosts.at(-1),'eip155:'+id+':'+sample);
  const a=r.data.receipt;
  assert.equal(a.petXP,4);assert.equal(a.epochXP,chain==='arc'?0:chain==='robinhood'?null:2);
  assert.equal(a.epoch,'AXO-2026-W53');assert.equal(a.address,sample);
  assert.equal((await confirm(review)).status,409);
  assert.deepEqual(research.at(-1),{address:sample,chain,pool:null});
 }
 assert.equal(scoutPosts.length,4);assert.equal(data.players[wallet].history.length,0);
 assert.equal(sharedScouts(data,clock).length,2);
 for(const r of sharedScouts(data,clock))assert.deepEqual(Object.keys(r).sort(),['address','chain','pool','source','symbol']);
 assert.equal(sharedScouts(data,clock+86400000).length,0);
 assert.throws(()=>readScoutReceipt({chain:'base',address:sample},source,{result:{nomination:{chainId:56,address:sample},xpAwarded:3}},source));
 clock+=60001;
 for(const [i,m] of ['drop_feed','wrong_token','reject_feed'].entries()){
  const a='0x'+String(i+1).repeat(40);
  mode=m;const r=await preview('arc',a);const outcome=await confirm(r,{share:true});
  assert.equal(outcome.status,m==='reject_feed'?409:502);
  assert.equal((await preview('arc',a)).status,m==='reject_feed'?200:409);
 }
 assert.equal(research.length,6);assert.equal(sharedScouts(data,clock).length,2);
 assert.equal(data.players[wallet].scouts.filter(r=>r.status==='pending').length,2);
 clock+=60001;mode='';
 const solXP=()=>preview('solana',mint,{hatchery:true});
 const baseline=scoutPosts.length;
 assert.equal((await solXP()).data.code,'quest_unavailable');
 source.solanaScout={version:1,caipNetworkId:Networks.solanaNetwork,remainingToday:2,dailyLimit:3};
 const guard=await solXP();assert.equal(guard.data.offer.source,'hatchery');
 source.solanaScout.remainingToday=0;
 assert.equal((await confirm(guard)).status,409);
 source.solanaScout.remainingToday=2;
 assert.equal(scoutPosts.length,baseline);
 const pre=structuredClone(source),rated=await solXP();
 const savedMint=await confirm(rated);
 assert.equal(savedMint.status,200,JSON.stringify(savedMint.data));
 assert.equal(scoutPosts.at(-1),Networks.solanaNetwork+':'+mint);
 assert.equal(savedMint.data.receipt.slot,303);
 assert.equal(savedMint.data.receipt.petXP,8);assert.equal(savedMint.data.receipt.epochXP,8);
 assert.equal(savedMint.data.solanaScout.remainingToday,1);
 assert.equal(savedMint.data.pet.xp,pre.pet.xp+8);assert.equal(savedMint.data.pet.epochXp,pre.ledger.currentEpochXp+8);
 assert.ok(savedMint.data.nominations.some(n=>n.chain==='solana'&&n.address===mint));
 assert.equal((await solXP()).data.code,'already_scouted');
 const response={result:{nomination:source.crossChainNominations.at(-1),petXpAwarded:8,epochXpAwarded:8,epochId:source.ledger.currentEpochId}};
 for(const change of [{address:mint.toLowerCase()},{subjectKey:'wrong'},{caipNetworkId:'solana:devnet'},{epochXpAwarded:0},{proof:{slot:0}}]){
  const altered=structuredClone(response);Object.assign(altered.result.nomination,change);
  assert.throws(()=>readScoutReceipt(rated.data.offer,pre,altered,source));
 }
 assert.throws(()=>readScoutReceipt(rated.data.offer,pre,response,pre));
 console.log('Native Solana XP passed • signed capability, no silent fallback, prior research, exact finalized receipt and both awards.');
 console.log('Contract scouts passed • four signed EVM chains, RPC mint gating, zero vs missing XP, exact receipts, privacy and market retries.');
 console.log('Private AXO.pet vitals, care locks, owner binding, confirmed receipts and uncertain retries passed.');
 console.log('PASS: native Hatchery challenge/signature/session binding, owner isolation, cold/hot judgments, passport/current AXO/task/window gates, serial votes, exact receipts, duplicate prevention, ambiguous-response lock and unhatched state.');
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
