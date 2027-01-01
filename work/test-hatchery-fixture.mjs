// The client and signed session bridge run together. Both sides of HTTP and
// the wallet are disposable fixtures. No network or chain access.
import assert from 'node:assert/strict';
import {Wallet} from 'ethers';
import {SiweMessage} from 'siwe';
import {createHatcheryHeat} from './axo-hatchery-heat.mjs';
import {createScoutLedger} from './axo-pet-scout.mjs';

const wallet=Wallet.createRandom(),owner=wallet.address.toLowerCase(),other=Wallet.createRandom().address;
const canonical='0x'+'a'.repeat(40),token='0x'+'b'.repeat(40),epoch='AXO-2026-W53';
const postUrl='https://x.com/axo_scout/status/12345678';
const now=Date.now(),later=new Date(now+600000).toISOString();
const board={
 wallet:{address:owner,verified:true},hatched:true,
 player:{ownerAddress:owner,participation:{complete:false},care:{actions:{rest:{completedToday:false}}}},
 pet:{name:'Moon',vitals:{happiness:72,energy:50,curiosity:84,bond:47},level:2,xp:50,lineageId:'sapphire_tide',lineage:{id:'sapphire_tide',label:'Sapphire Chain Courier'},
  genesisId:'AXO-012345ABCD',nft:{status:'OFFCHAIN_WALLET_BOUND',ownerAddress:owner,chainId:4663}},
 dailyPromotionQuest:{prerequisites:{xConnected:true,telegramConnected:true,axoTelegramMember:false}},
 dailyContractQuest:{available:true},crossChainNominations:[],
 socialFeedings:[{platform:'x',identity:{handle:'axo_scout'},available:true,completedToday:false}],
 canonicalAxoCorroboration:{required:true,address:canonical,complete:false,available:true},
 projectQuests:[{address:token,accepting:true,symbol:'MOON',feedCount:0,task:{type:'contract_scout',id:'real-task',fixedEntity:token}}],
 tasks:[{type:'contract_scout',id:'onboarding-task',projectQuest:false}],
 crewMilestones:{goal:6,progress:3,claimableXp:7,epochId:epoch,resetsAt:later,
  tiers:[{label:'Crew One',threshold:3,claimed:false,claimable:true,bonusXp:7,unlocked:true}]},
 rewardHolding:{active:true,status:'VERIFIED_PREVIEW',epochId:epoch,multiplierPct:0,balanceRaw:'private'},
 ledger:{currentEpochId:epoch,currentEpochXp:0,
  pet:[{label:'Hatched',delta:1,at:new Date(now).toISOString(),evidenceHash:'private'}],
  epoch:[{epochId:epoch,label:'Reviewed',delta:0,at:new Date(now).toISOString(),settlementEligible:false}]}
};
const db={players:{}},writes=[];
let hatched=false;
const native=async(url,opts)=>{
 const {pathname,origin}=new URL(url);
 assert.equal(origin,'https://axo.pet');
 const body=opts.body?JSON.parse(opts.body):null;
 if(pathname==='/api/wallet/challenge'){
  const message=new SiweMessage({
   domain:'axo.pet',address:wallet.address,uri:'https://axo.pet',version:'1',chainId:4663,nonce:'abc12345',
   statement:'Sign in to AXO. This does not submit a transaction or grant token approval.',
   issuedAt:new Date(now).toISOString(),expirationTime:new Date(now+300000).toISOString()
  }).prepareMessage();
  return Response.json({message});
 }
 if(pathname==='/api/wallet/verify'||pathname==='/api/wallet/session')return Response.json({connected:true,address:owner});
 if(pathname==='/api/hatchery')return Response.json(hatched?board:{hatched:false,wallet:board.wallet});
 writes.push(pathname);
 switch(pathname){
 case '/api/hatchery/hatch':
  assert.deepEqual(body,{name:'Moon'});
  hatched=true;
  return Response.json(board);
 case '/api/hatchery/social/telegram/membership':
  assert.deepEqual(body,{});
  board.player.participation.complete=board.dailyPromotionQuest.prerequisites.axoTelegramMember=true;
  return Response.json({});
 case '/api/hatchery/care':
  assert.deepEqual(body,{action:'rest'});
  board.player.care.actions.rest.completedToday=true;
  return Response.json({});
 case '/api/hatchery/feed':
  if(body.taskId==='auto_chain_project'){
   assert.deepEqual(body,{taskId:'auto_chain_project',type:'contract_scout',data:'eip155:8453:'+token});
   const nomination={chainId:8453,address:token};
   board.crossChainNominations.push(nomination);
   return Response.json({result:{nomination,petXpAwarded:4,epochXpAwarded:0,epochId:epoch}});
  }
  assert.equal(body.taskId,body.data===canonical?'onboarding-task':'real-task');
  if(body.data===canonical){
   board.canonicalAxoCorroboration.complete=true;
   board.projectQuests.push({address:canonical,accepting:true,completedByPlayer:false,task:{type:'contract_scout',id:'weekly'}});
  }
  else board.projectQuests[0].completedByPlayer=true;
  return Response.json({result:{heatScore:body.heatScore,xpAwarded:4,epochId:epoch,judgmentRecorded:true}});
 case '/api/hatchery/milestones/claim':
  assert.deepEqual(body,{});
  Object.assign(board.crewMilestones.tiers[0],{claimed:true,claimable:false});
  board.crewMilestones.claimableXp=0;
  board.pet.xp+=7;
  board.ledger.currentEpochXp+=7;
  return Response.json({result:{epochId:epoch,claimedThresholds:[3],petXpAwarded:7,epochXpAwarded:7}});
 case '/api/hatchery/social/daily-feed': {
  assert.deepEqual(body,{platform:'x',postUrl,attested:true});
  const proof={platform:'x',postUrl,verification:'PLATFORM_VERIFIED_POST'};
  Object.assign(board.socialFeedings[0],proof,{completedToday:true,available:false,nextAvailableAt:later,
   historicalXpAwarded:5,historicalEpochXpAwarded:5});
  return Response.json({result:{...proof,identityBundleVerified:true,telegramMembershipVerified:true,petXpAwarded:5,epochXpAwarded:5}});
 }
 default:throw Error('Unexpected request');
 }
};
const api=createHatcheryHeat({
 now:()=>now,fetchImpl:native,session:()=>({id:'this-browser',address:owner,expiresAt:now+3600000}),
 scouts:createScoutLedger({db:{read:async()=>db,update:async fn=>fn(db)},now:()=>now,pools:()=>new Map()})
});
const fetchImpl=async(url,opts)=>{
 assert.equal(opts.credentials,'same-origin');
 assert.equal(opts.redirect,'error');
 const headers={origin:'http://127.0.0.1:43187',host:'127.0.0.1:43187',...Object.fromEntries(new Headers(opts.headers))};
 const req={method:opts.method||'GET',headers,async *[Symbol.asyncIterator](){yield opts.body;}};
 let status,raw;
 const res={
  writeHead(code,h){status=code;assert.equal(h['cache-control'],'private, no-store');},
  end(data){raw=data;}
 };
 await api.handle(req,res,new URL(url,headers.origin));
 assert.doesNotMatch(raw,/private|evidenceHash|balanceRaw|axo_scout|real-task|onboarding-task/);
 return new Response(raw,{status});
};
export {fetchImpl,wallet,owner,other,board,writes,epoch,token,canonical,postUrl,later,now};
