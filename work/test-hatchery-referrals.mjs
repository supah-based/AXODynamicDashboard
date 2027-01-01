// Isolated native invitation fixtures. Never send an invite, post or live claim.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getBytes} from 'ethers';
import {createHatcheryClient} from './axo-hatchery-client.js';
import {projectReferrals,referralView,refreshReferrals,activateReferral} from './axo-hatchery-referrals.mjs';
import {wallet,owner,other,canonical,fetchImpl,invites,writes,epoch,now} from './test-hatchery-fixture.mjs';

const at=new Date(now).toISOString();
const pending={
 status:'PENDING_ACTIVATION',firstTouchLocked:true,path:'/join/OTHERAXOS123',
 startedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()
};
const snapshot=()=>({...structuredClone(invites),hatched:true,inbound:structuredClone(pending)});
const post={socialQualified:true,petCreated:true,referredWallet:other,socialQualifiedAt:at};
const board={hatched:true,pet:{genesisId:'AXO-0000000002',xp:55},
 player:{participation:{complete:true}},canonicalAxoCorroboration:{complete:true}};

test('Only native, dated social qualifications count. No invitee, contract or wallet data leaks.',()=>{
 const raw=snapshot();
 raw.own.directReferrals=[{...post,socialQualified:false,petCreated:false}];
 assert.equal(projectReferrals(raw,owner,now).qualifiedToday,0);
 raw.own.directReferrals=[{...post,rewardAmountRaw:'private',pet:{name:'private'}}];
 raw.own.achievedReferrals=1;
 const stats=projectReferrals(raw,owner,now);
 assert.equal(stats.qualifiedToday,1);
 assert.equal(stats.rewarded,0);
 assert.equal(stats.link,'https://axo.pet/join/ABCD12345678');
 assert.doesNotMatch(JSON.stringify(stats),/private|0x[0-9a-f]{40}|OTHERAXOS123/i);
 assert.equal(projectReferrals(raw,other,now),null);
 assert.equal(projectReferrals(raw,owner,now+86400000).qualifiedToday,0);
 for(const rows of [[post,post],[{...post,referredWallet:owner}],[{...post,socialQualifiedAt:null}],
  [{...post,petCreated:false}],Array(100).fill(post),null]){
  raw.own.directReferrals=rows;
  assert.equal(projectReferrals(raw,owner,now).qualifiedToday,null);
 }
 for(const link of ['https://axo.pet.example/join/ABCD12345678','https://axo.pet/join/OTHERAXOS123',
  '//axo.pet/join/ABCD12345678','/join/ABCD12345678?private','javascript:alert(0)']){
  raw.own.link=link;assert.equal(projectReferrals(raw,owner,now).link,null);
 }
});

test('Optional cache respects the signed session, UTC rollover, timeout and explicit refresh',async()=>{
 const c={owner,cookies:new Map(),connected:true,board};
 let reads=0;
 const read=async(probe,path,body,timeout)=>{
  assert.notEqual(probe.cookies,c.cookies);assert.equal(timeout,2200);reads++;return snapshot();
 };
 const clock=()=>now;
 await refreshReferrals(c,read,clock);
 assert.equal(referralView(c,board,now).canActivate,true);
 await refreshReferrals(c,read,clock);assert.equal(reads,1);
 await refreshReferrals(c,read,clock,true);assert.equal(reads,2);
 assert.equal(referralView(c,board,now+60000).canActivate,false);
 assert.equal(referralView(c,board,now+86400000).qualifiedToday,null);
 await refreshReferrals(c,async()=>{throw Error('offline');},clock,true);
 assert.equal(referralView(c,board,now).available,false);
 let resume;
 const stale=refreshReferrals(c,()=>new Promise(r=>resume=r),clock,true);
 await refreshReferrals(c,async()=>({...snapshot(),wallet:other}),clock,true);
 resume(snapshot());await stale;
 assert.equal(referralView(c,board,now).available,false);
});

test('Signed welcome activation needs the linked passport, current AXO review and matching XP receipts',async()=>{
 const provider={request:async({method,params})=>method==='eth_accounts'?[owner]:wallet.signMessage(getBytes(params[0]))};
 const client=createHatcheryClient({owner,provider,fetchImpl});
 await client.connect();
 invites.inbound=structuredClone(pending);
 const first=await client.hatch('Moon');
 assert.equal(first.referrals.link,'https://axo.pet/join/ABCD12345678');
 assert.equal(first.referrals.canActivate,false);
 await assert.rejects(client.activateReferral(),{code:'referral_locked'});
 await client.membership();
 await assert.rejects(client.activateReferral(),{code:'referral_locked'});
 assert.equal((await client.review(canonical,5)).referrals.canActivate,true);
 const result=await client.activateReferral();
 assert.deepEqual(result.receipt,{petXP:5,epochXP:5,epoch,epochEligible:true});
 assert.equal(result.referrals.inbound.released,true);
 assert.equal(result.referrals.canActivate,false);
 assert.equal(result.pet.epochXp,5);
 assert.equal((await client.load(true)).referrals.inbound.status,'released');
 await assert.rejects(client.activateReferral(),{code:'referral_locked'});
 assert.equal(writes.filter(p=>p.endsWith('/activate')).length,1);
 assert.equal((await client.disconnect()).referrals.link,null);
});

test('Uncertain responses and wrong account, XP or ledger leave no confirmed award and no automatic replay',async()=>{
 for(const mode of ['unavailable','wrongOwner','wrongXp','wrongPet','noEpoch','absentSettlement']){
  const c={owner,cookies:new Map(),connected:true,board};
  const before=snapshot(),after=snapshot();
  Object.assign(after.inbound,{activatedAt:at,status:'ACTIVATED',claim:{claimantPetXp:'RELEASED',claimantEpochXp:'RELEASED'}});
  const result={referral:structuredClone(after),settlement:{activated:true,sourceChannel:'WEB',claimantXpAwarded:5,claimantEpochXpAwarded:5}};
  const refreshed={...board,pet:{...board.pet,xp:60},ledger:{epoch:[{delta:5,at,reasonCode:'WEB_REFERRAL_WELCOME',epochId:epoch}]}};
  if(mode==='wrongOwner')result.referral.wallet=other;
  if(mode==='wrongXp')result.settlement.claimantXpAwarded=9;
  if(mode==='wrongPet')refreshed.pet.genesisId='AXO-0000000001';
  if(mode==='noEpoch')refreshed.ledger.epoch=[];
  if(mode==='absentSettlement')delete result.settlement;
  let attempts=0;
  const native=async(_,path)=>{
   if(!path.endsWith('/activate'))return attempts?after:before;
   attempts++;
   if(mode==='unavailable')throw Error('lost');
   return result;
  };
  const submit=()=>activateReferral({c,d:board,native,now:()=>now,live:()=>{},refresh:async()=>refreshed});
  await assert.rejects(submit(),{code:'referral_unconfirmed'});
  await assert.rejects(submit(),{code:'referral_locked'});
  assert.equal(attempts,1);
 }
});
