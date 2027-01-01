import assert from 'node:assert/strict';
import {test} from 'node:test';
import {socialMissions,socialProofUrl,submitSocialMission} from './axo-hatchery-missions.mjs';

const clock = Date.parse('2026-10-19T13:00:00Z');
const owner = '0x'+'b'.repeat(40);
const proofs = {
  x:['https://mobile.twitter.com/AxoScout/status/123456789?source=copy','https://x.com/axoscout/status/123456789','PLATFORM_VERIFIED_POST'],
  telegram:['https://t.me/s/AXO_room/12/123?single','https://t.me/axo_room/12/123','TELEGRAM_PUBLIC_EMBED_EXACT_MESSAGE_LINKED_AUTHOR'],
};
function fixture(platform = 'x') {
  const [url,postUrl,verification] = proofs[platform];
  const c = {connected:true,owner,checkedAt:clock};
  const d = {
    hatched:true,canonicalAxoCorroboration:{questAccessComplete:true},
    dailyPromotionQuest:{active:true,prerequisites:{xConnected:true,telegramConnected:true,axoTelegramMember:true}},
    socialFeedings:Object.keys(proofs).map(p=>({
      platform:p,active:true,status:'ACTIVE',available:true,completedToday:false,blockedBy:[],
      identity:{handle:'axoscout',providerUserId:'private-id'},composeUrl:'https://example.invalid/ignore-me',
    })),
  };
  const result = {
    platform,postUrl,verification,petXpAwarded:5,epochXpAwarded:5,
    telegramMembershipVerified:true,identityBundleVerified:true,authorHandle:'axoscout',
  };
  const after = structuredClone(d);
  const saved = after.socialFeedings.find(row=>row.platform===platform);
  Object.assign(saved,{
    available:false,completedToday:true,postUrl,verification,historicalXpAwarded:5,historicalEpochXpAwarded:5,
    nextAvailableAt:new Date(clock+86400000).toISOString(),
  });
  const calls = [];
  const input = {platform,owner,postUrl:url,attested:true};
  const run = (extra={}) => submitSocialMission({
    c,d,input,now:()=>clock,live:()=>{},
    native:async(client,path,payload)=>{assert.equal(client,c);calls.push({path,payload});return {result};},
    refresh:async()=>after,...extra,
  });
  return {c,d,run,calls,input,result,after,saved,mission:()=>socialMissions(c,d,clock).find(row=>row.platform===platform)};
}

test('only canonical public X and Telegram links reach the provider',()=>{
  for (const [platform,[url,postUrl]] of Object.entries(proofs)) {
    assert.equal(socialProofUrl(platform,url),postUrl);
    for (const v of [null,42,'',url.replace('https','http'),url.replace('://','://evil.invalid@'),url.replace('://','://evil.invalid/'),url.replace('://','://evil.invalid\\'),url+'a'.repeat(1024)])
      assert.equal(socialProofUrl(platform,v),null);
  }
  assert.equal(socialProofUrl('telegram','https://t.me/AXO_room/42#anchor'),'https://t.me/axo_room/42');
  for(const path of ['c/1999/123','+invite/42','share/url','myplace/123?comment=34','myplace/1/2/3','myplace/1/../../other/2'])
    assert.equal(socialProofUrl('telegram','https://t.me/'+path),null);
  for(const path of ['x.com/i/status/1','x.com/user/status/12345678/photo/1','x.com.evil.invalid/me/status/123456789','x.com/axoscout/status/123456789/../../status/12345679'])
    assert.equal(socialProofUrl('x','https://'+path),null);
});

for (const [platform,[,postUrl]] of Object.entries(proofs)) {
  test(platform+' verifies one exact post, reports native credits and leaves its sibling open',async()=>{
    const f = fixture(platform);
    const first = f.mission();
    assert.equal(first.state,'ready');
    assert.equal(first.petXp,null);
    assert.notEqual(socialMissions(f.c,f.d,clock+86400000).find(m=>m.platform===platform).brief,first.brief);
    const receipt = await f.run();
    assert.deepEqual(f.calls,[{path:'/api/hatchery/social/daily-feed',payload:{platform,postUrl,attested:true}}]);
    assert.deepEqual(receipt,{platform,petXp:5,epochXp:5});
    const list = socialMissions(f.c,f.after,clock);
    const row = list.find(m=>m.platform===platform);
    assert.equal(row.state,'cooldown');
    assert.equal(row.nextAt,clock+86400000);
    assert.equal(row.epochXp,5);
    assert.equal(list.find(m=>m.platform!==platform).state,'ready');
    assert.doesNotMatch(JSON.stringify({list,receipt}),/axoscout|private-id|example\.invalid|123456789|axo_room/);
    await assert.rejects(f.run({d:f.after}),{code:'social_unavailable'});
    assert.equal(f.calls.length,1);
  });
}

test('no submission from locked, incomplete, duplicate, unavailable or retired quests',async()=>{
  for (const mutate of [
    f=>f.c.connected=false,
    f=>f.d.hatched=false,
    f=>f.d.dailyPromotionQuest.active=false,
    f=>f.d.dailyPromotionQuest.prerequisites.axoTelegramMember=false,
    f=>f.d.dailyPromotionQuest.prerequisites.telegramConnected=false,
    f=>f.d.canonicalAxoCorroboration={required:true,complete:false},
    f=>f.d.player={accountStatus:{suspended:true}},
    f=>delete f.d.socialFeedings,
    f=>f.d.socialFeedings[0].status='RETIRED',
    f=>f.d.socialFeedings[0].active=false,
    f=>f.d.socialFeedings[0].blockedBy=['social_reward_missions_retired'],
    f=>f.d.socialFeedings[0].available=false,
    f=>f.d.socialFeedings.push(f.d.socialFeedings[0]),
  ]) {
    const f=fixture();mutate(f);
    assert.notEqual(f.mission().state,'ready');
    await assert.rejects(f.run());
    assert.equal(f.calls.length,0);
  }
});

test('no user supplied identity, XP, platform switch, mismatched author or implicit attestation',async()=>{
  for (const override of [{owner:'other'},{platform:'telegram'},{platform:'like'},{petXpAwarded:9},{attested:'yes'},{postUrl:'https://x.com/other/status/123456789'}]) {
    const f=fixture();
    await assert.rejects(f.run({input:{...f.input,...override}}));
    assert.equal(f.calls.length,0);
  }
});

test('receipts need an exact verified post and matching provider award',async()=>{
  for (const mutate of [
    f=>f.result.identityBundleVerified=false,
    f=>f.result.telegramMembershipVerified=false,
    f=>f.result.verification=f.saved.verification='SELF_ATTESTED_STATUS_URL',
    f=>f.result.platform='telegram',
    f=>f.result.postUrl+='9',
    f=>f.saved.postUrl+='9',
    f=>f.saved.completedToday=false,
    f=>f.result.petXpAwarded=-1,
    f=>f.result.epochXpAwarded='5',
    f=>f.saved.historicalEpochXpAwarded=7,
    f=>f.after.hatched=false,
  ]){
    const f=fixture();mutate(f);
    await assert.rejects(f.run(),{code:'social_unconfirmed'});
    assert.equal(f.calls.length,1);
  }
  const f=fixture();
  f.result.epochXpAwarded=f.saved.historicalEpochXpAwarded=0;
  assert.equal((await f.run()).epochXp,0);
  const missing=fixture();
  delete missing.result.epochXpAwarded;
  delete missing.saved.historicalEpochXpAwarded;
  assert.equal((await missing.run()).epochXp,null);
});

test('lost reply never causes a replay and the next signed cooldown resolves it',async()=>{
  const f=fixture('telegram');
  let writes=0;
  const native=async()=>{writes++;throw Error('offline');};
  await assert.rejects(f.run({native}),{code:'social_unconfirmed'});
  assert.equal(f.mission().state,'uncertain');
  await assert.rejects(f.run({native}),{code:'social_unavailable'});
  assert.equal(writes,1);
  assert.equal(socialMissions(f.c,f.after,clock)[1].state,'cooldown');
  assert.equal(f.c.pendingSocial.size,0);
});

test('a provider rejection keeps the form usable and a changed wallet blocks proof',async()=>{
  const f=fixture();
  await assert.rejects(f.run({native:async()=>{throw Object.assign(Error('upstream detail'),{status:409,code:'social_post_url_already_used'});}}),{message:'This link has already been claimed.'});
  assert.equal(f.mission().state,'ready');
  await assert.rejects(f.run({live:()=>{throw Error('changed');}}),/changed/);
  assert.equal(f.calls.length,0);
  await assert.rejects(f.run({refresh:async()=>{throw Object.assign(Error('changed'),{status:401,code:'wallet_changed'});}}),{code:'wallet_changed'});
});
