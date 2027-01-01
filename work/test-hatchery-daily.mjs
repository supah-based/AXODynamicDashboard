import {dailyBoard} from './axo-hatchery-daily.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {dailyQuests} from './axo-hatchery-daily.mjs';
import {socialMissions} from './axo-hatchery-missions.mjs';
import {scoutGate} from './axo-pet-scout.mjs';
import Crew from './axo-hatchery-networks.cjs';

const day='2026-02-02',now=Date.parse(day+'T14:00:00Z'),reset=Date.parse('2026-02-03T00:00:00Z');
const at=day+'T10:00:00Z',later=day+'T10:01:00Z',yesterday='2026-02-01T22:00:00Z',epochId='AXO-2026-W06';
const token='0x'+'b'.repeat(40),other='0x'+'a'.repeat(40);
function setup(){
 const actions={play:{available:true},rest:{available:true},train:{available:true},cuddle:{available:true}};
 const d={
  hatched:true,pet:{happy:false},player:{participation:{complete:true},care:{streakShields:1,
   dailyRitual:{day,reward:{xpPerStep:2},steps:[]}}},
  dailyContractQuest:{completedToday:false,available:true,day},
  canonicalAxoCorroboration:{complete:true,address:other},
  policies:{contractDiscoveryXp:8,contractDiscoveryCorroboratedXp:8,contractJudgmentXp:4,contractJudgmentCorroboratedXp:6},
  socialFeedings:['x','telegram'].map(platform=>({platform,xp:5,available:true})),
  dailyPromotionQuest:{prerequisites:{xConnected:true,telegramConnected:true,axoTelegramMember:true}},
  projectQuests:[],crossChainNominations:[],ledger:{currentEpochId:epochId,pet:[],epoch:[]}
 };
 const s={connected:true,checkedAt:now,pet:{actions},passportReady:true,
  passport:{canonicalAddress:other,questAccess:true},projects:[{canVote:true}]};
 const board=()=>dailyQuests(d,{...s,scout:scoutGate(d,now),missions:socialMissions(s,d,now)},now);
 const quest=id=>board()?.quests.find(q=>q.id===id);
 return {d,s,actions,board,quest};
}

test('Only fresh, signed pets receive today’s board. No XP comes from a click or displayed opportunity.',()=>{
 const {board,quest,s,d}=setup();
 assert.equal(board().day,day);assert.equal(board().resetAt,reset);
 assert.equal(board().shields,1);assert.equal(board().happy,false);
 assert.equal(board().quests.length,7);
 assert.deepEqual(board().quests.map(q=>q.baseXp),[2,2,2,8,4,5,5]);
 assert(board().quests.every(q=>q.state==='ready'&&q.petXp===null&&q.epochXp===null));
 assert.equal(quest('review').bonusXp,6);
 delete d.policies;assert.equal(quest('review').baseXp,null);
 s.connected=false;assert.equal(board(),null);
 s.connected=true;s.checkedAt=Date.parse(yesterday);assert.equal(board(),null);
 s.checkedAt=now;s.pet=null;assert.equal(board(),null);
});

test('Daily care only earns a confirmed matching action. Cuddles are outside the three-step daily ritual.',()=>{
 const {d,actions,quest}=setup();
 assert.equal(quest('cuddle'),undefined);
 actions.play={done:true};
 d.player.care.dailyRitual.steps.push({action:'play',completed:true,completedAt:at});
 d.ledger.pet.push({reasonCode:'CARE_ACTION',delta:2,at:later});
 assert.equal(quest('play').petXp,null);
 d.ledger.pet.push({reasonCode:'CARE_ACTION',delta:2,at});
 assert.equal(quest('play').state,'done');assert.equal(quest('play').petXp,2);
 assert.equal(quest('play').epochXp,null);assert.equal(quest('play').nextAt,reset);
 d.player.care.dailyRitual.steps.push({action:'train',completed:true,completedAt:at});
 assert.equal(quest('play').petXp,null);
 actions.train={uncertain:true};assert.equal(quest('train').state,'uncertain');
 d.player.care.dailyRitual.day='2026-02-01';assert.equal(quest('play').state,'unavailable');
});

test('Only a native daily discovery or verified nomination counts. Reject duplicate, wrong-chain and stale nominations.',()=>{
 const {d,quest}=setup();
 Object.assign(d.dailyContractQuest,{completedToday:true,address:other,contributionId:'r'});
 assert.equal(quest('feed').state,'uncertain');
 d.dailyContractQuest.address=token;
 d.ledger.epoch.push({reasonCode:'CONTRACT_DISCOVERY',at,epochId,delta:8,settlementEligible:true,id:'contract-base:r'});
 d.ledger.pet.push({reasonCode:'PROJECT_QUEST_PUBLISHED',delta:8,at});
 assert.equal(quest('feed').state,'done');assert.equal(quest('feed').count,1);
 assert.equal(quest('feed').epochXp,8);assert.equal(quest('feed').petXp,8);
 d.dailyContractQuest.completedToday=false;
 const n={submittedAt:at,chainId:8453,address:token,id:'nomination',caipNetworkId:'eip155:8453',
  status:'VERIFIED_CHAIN_RESEARCH_NOMINATION',proof:{codeObserved:true},petXpAwarded:4,epochXpAwarded:0};
 d.crossChainNominations.push({...n,submittedAt:yesterday},{...n,chainId:56},{...n,proof:{}},{...n,status:'PENDING'});
 assert.equal(quest('feed').state,'ready');
 d.crossChainNominations.push(n,n,{...n,id:'other'});
 assert.equal(quest('feed').count,1);assert.equal(quest('feed').petXp,4);assert.equal(quest('feed').epochXp,0);
 delete n.epochXpAwarded;assert.equal(quest('feed').epochXp,null);
});

test('Only exact finalized Solana nominations with both native awards qualify',()=>{
 const {d,s,quest}=setup();
 d.dailyContractQuest.available=false;
 s.solanaScout={gate:{available:true}};
 assert.equal(quest('feed').state,'ready');
 assert.equal(quest('feed').baseXp,null);
 assert.equal(quest('feed').bonusXp,null);
 const address='So11111111111111111111111111111111111111112';
 const n={submittedAt:at,id:'sol-receipt',chain:'solana',address,caipNetworkId:Crew.solanaNetwork,
  subjectKey:Crew.solanaNetwork+':'+address,epochId,status:'VERIFIED_CHAIN_RESEARCH_NOMINATION',
  proof:{source:'SOLANA_MAINNET_RPC',strength:'FINALIZED_INITIALIZED_MINT',slot:1,program:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'},
  petXpAwarded:8,epochXpAwarded:8};
 d.crossChainNominations.push(n);
 assert.equal(quest('feed').petXp,8);
 n.proof.slot=0;assert.equal(quest('feed').state,'ready');
 n.proof.slot=1;delete n.epochXpAwarded;assert.equal(quest('feed').state,'ready');
});

test('A weekly heat call does not repeat every day. Multiple projects share one daily completion with independent XP.',()=>{
 const {d,quest,s}=setup();
 const reviewed=(address,recordedAt,meta={})=>({address,completedByPlayer:true,completion:{
  status:'DONE_THIS_EPOCH',epochId,recordedAt,heatScore:0,...meta}});
 d.projectQuests.push(reviewed(token,yesterday),reviewed(token,at,{epochId:'AXO-2026-W05'}),
  reviewed(token,'2026-02-02T18:00:00Z'),reviewed(token,at,{heatScore:null}));
 assert.equal(quest('review').state,'ready');
 s.passport.questAccess=false;s.projects[0].canonical=true;
 assert.equal(quest('review').baseXp,null);
 s.passport.questAccess=true;
 d.projectQuests.push(reviewed(token,at),reviewed(other,later),reviewed(other,later));
 for(const time of [at,later]){
  d.ledger.pet.push({reasonCode:'PROJECT_QUEST_CORROBORATED',delta:4,at:time});
  d.ledger.epoch.push({reasonCode:'CONTRACT_JUDGMENT',delta:4,epochId,at:time,settlementEligible:true});
 }
 assert.equal(quest('review').state,'done');assert.equal(quest('review').count,2);
 assert.equal(quest('review').petXp,8);assert.equal(quest('review').epochXp,8);
 d.ledger.epoch[0].settlementEligible=false;assert.equal(quest('review').epochXp,null);
});

test('X and Telegram proofs cool down independently across UTC midnight. Public or private identifiers are redacted.',()=>{
 const {d,board,quest}=setup(),[x,tg]=d.socialFeedings;
 Object.assign(x,{completedToday:true,coolingDown:true,nextAvailableAt:'2026-02-02T22:00:00Z',
  claimedAt:yesterday,verification:'PLATFORM_VERIFIED_POST',postUrl:'https://x.com/secret/status/12345678',
  historicalXpAwarded:5,historicalEpochXpAwarded:5});
 assert.equal(quest('x').state,'cooldown');assert.equal(quest('x').petXp,null);assert.equal(quest('telegram').state,'ready');
 Object.assign(tg,{completedToday:true,coolingDown:true,nextAvailableAt:'2026-02-03T10:00:00Z',
  claimedAt:at,verification:'TELEGRAM_PUBLIC_EMBED_EXACT_MESSAGE_LINKED_AUTHOR',
  postUrl:'https://t.me/secret/12',historicalXpAwarded:5,historicalEpochXpAwarded:0});
 assert.equal(quest('telegram').state,'done');assert.equal(quest('telegram').petXp,5);assert.equal(quest('telegram').epochXp,0);
 assert.equal(quest('telegram').nextAt,Date.parse(tg.nextAvailableAt));assert.equal(quest('x').nextAt,Date.parse(x.nextAvailableAt));
 assert.doesNotMatch(JSON.stringify(board()),/secret|postUrl|claimedAt|identity/);
 delete tg.verification;assert.equal(quest('telegram').state,'cooldown');
 tg.active=false;assert.equal(quest('telegram').state,'unavailable');
});

test('Aura counts distinct quests, expires at UTC midnight, and never requires posting',()=>{
 const quests=['play','rest','train'].map(id=>({id,state:'done'}));
 const s={connected:true,pet:{},daily:{day,resetAt:reset,quests}};
 assert.equal(dailyBoard(s,now).aura.active,true);
 assert.equal(dailyBoard(s,reset).earned,0);
 assert.equal(dailyBoard({...s,connected:false},now).earned,0);
 quests[2]=quests[0];
 assert.equal(dailyBoard(s,now).earned,2);
 assert.equal(dailyBoard(s,now).aura.active,false);
 s.referrals={available:true,link:'https://axo.pet/join/ABCD12345678',qualifiedToday:0};
 assert.equal(dailyBoard(s,now).earned,2);
 s.referrals.qualifiedToday=1;
 assert.equal(dailyBoard(s,now).aura.active,true);
});
