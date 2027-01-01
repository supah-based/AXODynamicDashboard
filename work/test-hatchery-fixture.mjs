import {hatchRoll} from './axo-pet-genetics.mjs';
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
const at=new Date(now).toISOString(),day=at.slice(0,10),nextResetAt=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString();
const enrollment={version:2,x:true,telegram:true,canHatch:true};
const board={
 wallet:{address:owner,verified:true},hatched:true,
 player:{ownerAddress:owner,participation:{complete:false},care:{actions:{rest:{completedToday:false}},
  dailyRitual:{day,nextResetAt,reward:{xpPerStep:2,totalXp:6,bonusXp:0},steps:[{action:'rest',completed:false}]}}},
 pet:{name:'Moon',vitals:{happiness:72,energy:50,curiosity:84,bond:47},level:2,xp:50,lineageId:'sapphire_tide',lineage:{id:'sapphire_tide',label:'Sapphire Chain Courier'},
  genesisId:'AXO-012345ABCD',nft:{status:'OFFCHAIN_WALLET_BOUND',ownerAddress:owner,chainId:4663}},
 dailyPromotionQuest:{prerequisites:{xConnected:true,telegramConnected:true,axoTelegramMember:false}},
 policies:{contractDiscoveryXp:8,contractDiscoveryCorroboratedXp:8,contractJudgmentXp:4,contractJudgmentCorroboratedXp:6},
 dailyContractQuest:{available:true,day,completedToday:false},crossChainNominations:[],
 socialFeedings:[{platform:'x',identity:{handle:'axo_scout'},available:true,completedToday:false,xp:5}],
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
function credit(reasonCode,delta,epochCode,epochDelta){
 board.pet.xp+=delta;
 board.ledger.pet.unshift({reasonCode,label:reasonCode,delta,at});
 if(epochCode){
  board.ledger.currentEpochXp+=epochDelta;
  board.ledger.epoch.unshift({reasonCode:epochCode,epochId:epoch,delta:epochDelta,label:epochCode,at,settlementEligible:true});
 }
}
const db={players:{}},writes=[];
board.pet.arena={...hatchRoll(board.pet.genesisId),genesisId:board.pet.genesisId,selection:'random',canChoose:false,locked:true,identityVerified:true};
let hatched=false;
export const invites={
 wallet:owner,own:{code:'ABCD12345678',path:'/join/ABCD12345678',activated:0,rewarded:0,weeklyRewardCap:5,
  communityOnboarded:0,achievedReferrals:0,directReferrals:[]},inbound:null,
 rewards:{welcomePetXp:5,welcomeEpochXp:5,scoutPetXp:8,scoutEpochXp:8}
};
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
 if(pathname==='/api/hatchery')return Response.json(hatched?board:{hatched:false,wallet:board.wallet,enrollment});
 if(pathname==='/api/hatchery/referrals')return Response.json({...invites,hatched});
 writes.push(pathname);
 switch(pathname){
 case '/api/hatchery/referrals/activate': {
  assert.deepEqual(body,{});
  assert.equal(invites.inbound.status,'PENDING_ACTIVATION');
  const at=new Date(now).toISOString();
  Object.assign(invites.inbound,{status:'ACTIVATED',activatedAt:at,claim:{claimantPetXp:'RELEASED',claimantEpochXp:'RELEASED'}});
  board.pet.xp+=5;
  board.ledger.currentEpochXp+=5;
  board.ledger.epoch.unshift({at,epochId:epoch,delta:5,settlementEligible:true,reasonCode:'WEB_REFERRAL_WELCOME',label:'Welcome XP'});
  return Response.json({referral:{...invites,hatched},settlement:{activated:true,sourceChannel:'WEB',claimantXpAwarded:5,claimantEpochXpAwarded:5}});
 }
 case '/api/hatchery/arena/form':{
  assert.deepEqual(Object.keys(body),['form']);
  assert.equal(board.pet.arena.canChoose,true);
  Object.assign(board.pet.arena,{canChoose:false,form:body.form,locked:true});
  return Response.json({updated:true});
 }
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
  Object.assign(board.player.care.dailyRitual.steps[0],{completed:true,completedAt:at});
  board.pet.vitals.energy+=18;
  credit('CARE_ACTION',2);
  return Response.json({});
 case '/api/hatchery/feed':
  if(body.taskId==='auto_chain_project'){
   assert.deepEqual(body,{taskId:'auto_chain_project',type:'contract_scout',data:'eip155:8453:'+token});
   const nomination={chainId:8453,address:token,id:'base-nomination',status:'VERIFIED_CHAIN_RESEARCH_NOMINATION',
    caipNetworkId:'eip155:8453',subjectKey:'eip155:8453:'+token,submittedAt:at,proof:{codeObserved:true},
    petXpAwarded:4,epochXpAwarded:0,xpAwarded:4};
   board.crossChainNominations.push(nomination);
   credit('MULTICHAIN_PROJECT_NOMINATED',4);
   return Response.json({result:{nomination,petXpAwarded:4,epochXpAwarded:0,epochId:epoch}});
  }
  assert.equal(body.taskId,body.data===canonical?'onboarding-task':'real-task');
  if(body.data===canonical){
   board.canonicalAxoCorroboration.complete=true;
   board.projectQuests.push({address:canonical,accepting:true,completedByPlayer:false,task:{type:'contract_scout',id:'weekly'}});
   credit('PROJECT_QUEST_PUBLISHED',4);
  }else{
   Object.assign(board.projectQuests[0],{completedByPlayer:true,userJudgment:{heatScore:body.heatScore},
    completion:{status:'DONE_THIS_EPOCH',epochId:epoch,recordedAt:at,heatScore:body.heatScore}});
   credit('PROJECT_QUEST_CORROBORATED',4,'CONTRACT_JUDGMENT',4);
  }
  return Response.json({result:{heatScore:body.heatScore,xpAwarded:4,epochId:epoch,judgmentRecorded:true}});
 case '/api/hatchery/milestones/claim':
  assert.deepEqual(body,{});
  Object.assign(board.crewMilestones.tiers[0],{claimed:true,claimable:false});
  board.crewMilestones.claimableXp=0;
  credit('CREW_MILESTONE_CLAIMED',7,'CREW_MILESTONE',7);
  return Response.json({result:{epochId:epoch,claimedThresholds:[3],petXpAwarded:7,epochXpAwarded:7}});
 case '/api/hatchery/social/daily-feed': {
  assert.deepEqual(body,{platform:'x',postUrl,attested:true});
  const proof={platform:'x',postUrl,verification:'PLATFORM_VERIFIED_POST'};
  Object.assign(board.socialFeedings[0],proof,{completedToday:true,available:false,coolingDown:true,claimedAt:at,nextAvailableAt:new Date(now+86400000).toISOString(),
   historicalXpAwarded:5,historicalEpochXpAwarded:5});
  credit('DAILY_SOCIAL_FEEDING_CLAIMED',5,'DAILY_X_SOCIAL_FEEDING',5);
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
export {enrollment,fetchImpl,wallet,owner,other,board,writes,epoch,token,canonical,postUrl,later,now};
