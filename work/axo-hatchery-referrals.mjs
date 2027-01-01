// AXO.pet attributes invites and issues XP. Never store or expose its native
// graph, referred wallets, social handles, pending identity or purchase data.
const endpoint='/api/hatchery/referrals';
const ttl=120000;
const day=t=>Math.floor(t/86400000);
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const time=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s))?Date.parse(s):null;
const address=s=>typeof s==='string'&&/^0x[0-9a-f]{40}$/i.test(s)?s.toLowerCase():null;
const fail=(code,message,status=409)=>Object.assign(Error(message),{code,status});
const uncertain=()=>fail('referral_unconfirmed','Check AXO.pet and refresh your rewards. The invite receipt could not be confirmed.',502);
const matches=(data,owner)=>data?.hatched===true&&address(data.wallet)===owner;
function inviteLink(own){
 // Rebuild using a single allowed origin and reject inconsistent sources.
 const raw=[own?.link,own?.path].filter(s=>s!=null);
 if(!raw.length)return null;
 const codes=raw.map(s=>typeof s==='string'&&/^(?:https:\/\/axo\.pet)?\/join\/([A-Z0-9]{10,16})\/?$/.exec(s)?.[1]);
 if(own?.code!=null)codes.push(own.code);
 return codes.length&&codes.every(s=>typeof s==='string'&&/^[A-Z0-9]{10,16}$/.test(s)&&s===codes[0])?
  'https://axo.pet/join/'+codes[0]:null;
}
function qualifiedToday(own,owner,now){
 // AXO.pet limits its most recently updated paths to 100. A partial set
 // cannot prove an exact daily total, including zero.
 const rows=own?.directReferrals;
 if(!Array.isArray(rows)||rows.length>=100)return null;
 const seen=new Set();
 let total=0,today=0;
 for(const entry of rows){
  if(typeof entry?.socialQualified!=='boolean')return null;
  if(!entry.socialQualified)continue;
  const at=time(entry.socialQualifiedAt),who=address(entry.referredWallet);
  if(!who||who===owner||seen.has(who)||at==null||at>now||entry.petCreated!==true)return null;
  seen.add(who);total++;
  if(day(at)===day(now))today++;
 }
 return own.achievedReferrals===total?today:null;
}
export function projectReferrals(data,owner,now){
 if(!matches(data,owner)||!data.own&&!data.inbound)return null;
 const {own,inbound:i,rewards:r}=data;
 const released=i?.claim?.claimantPetXp==='RELEASED'&&i.claim.claimantEpochXp==='RELEASED';
 const expiresAt=time(i?.expiresAt);
 const pending=i?.status==='PENDING_ACTIVATION'&&i.firstTouchLocked===true&&i.claim==null&&
  typeof i.path==='string'&&/^\/join\/[A-Z0-9]{10,16}$/.test(i.path)&&
  time(i.startedAt)!=null&&time(i.startedAt)<=now&&expiresAt>now;
 return {
  checkedAt:now, link:inviteLink(own),activated:count(own?.activated),rewarded:count(own?.rewarded),
  weeklyRewardCap:count(own?.weeklyRewardCap),qualified:count(own?.communityOnboarded),
  qualifiedToday:qualifiedToday(own,owner,now),
  rewards:{welcomePetXp:count(r?.welcomePetXp),welcomeEpochXp:count(r?.welcomeEpochXp),
   scoutPetXp:count(r?.scoutPetXp),scoutEpochXp:count(r?.scoutEpochXp)},
  inbound:i?{status:released?'released':expiresAt!=null&&expiresAt<=now?'expired':pending?'pending':'unavailable',released,expiresAt}:null
 };
}
export function referralView(c,d,now){
 const p=c.connected&&d?.hatched?c.friends:null;
 if(!p||now-p.checkedAt>5*ttl||p.checkedAt>now)return {
  available:false,reason:!d?.hatched?'Hatch your pet to invite friends.':'Refresh to check AXO.pet invites.',
  link:null,activated:null,rewarded:null,qualified:null,qualifiedToday:null,weeklyRewardCap:null,
  canActivate:false,inbound:null,rewards:null
 };
 const inbound=p.inbound?.status==='pending'&&p.inbound.expiresAt<=now?{...p.inbound,status:'expired'}:p.inbound;
 const reason=!inbound?'':inbound.released?'Your welcome XP has already been released.':
  inbound.status==='expired'?'This invitation expired.':
  inbound.status!=='pending'||c.friendRetryAfter>now?'Check this invitation in AXO.pet before trying again.':
  d.player?.accountStatus?.suspended===true?'Hatchery account paused.':
  d.player?.participation?.complete!==true&&d.dailyPromotionQuest?.prerequisitesMet!==true?'Finish your social passport.':
  d.canonicalAxoCorroboration?.complete!==true?'Complete your current AXO review.':'';
 return {...p,inbound,available:true,reason,canActivate:!!inbound&&!reason,
  qualifiedToday:day(now)===day(p.checkedAt)?p.qualifiedToday:null};
}
async function inspect(c,native){
 // Independent read so an optional endpoint outage or rotated header cannot
 // log the player out of an otherwise valid Hatchery session.
 return native({cookies:new Map(c.cookies)},endpoint,undefined,2200);
}
export async function refreshReferrals(c,native,now,force){
 if(!c.connected||!c.board?.hatched)return;
 if(!force&&c.friendCheckAt&&now()-c.friendCheckAt<ttl&&day(now())===day(c.friendCheckAt))return;
 const seq=c.friendSeq=(c.friendSeq||0)+1;
 const data=await inspect(c,native).catch(()=>null);
 if(seq!==c.friendSeq||!c.connected)return;
 c.friends=projectReferrals(data,c.owner,now());
 c.friendCheckAt=now();
}

const errors=new Map([
 ['axo_holder_required','AXO.pet requires verified AXO holdings for activation.'],
 ['crew_referrer_canonical_axo_required','Your inviter must finish their AXO review.'],
 ['crew_referral_expired','This invitation expired.'],
 ['crew_referral_self_or_cycle','Self-invites and referral loops are ineligible.'],
 ['hatchery_crew_passport_required','Both players must complete their social passports.']
]);
export async function activateReferral({c,d,native,now,live,refresh}){
 c.friendSeq=(c.friendSeq||0)+1;
 const before=await inspect(c,native);
 live();
 c.friends=projectReferrals(before,c.owner,now());c.friendCheckAt=now();
 const v=referralView(c,d,now());
 if(!v.canActivate)throw fail('referral_locked',v.reason||'No pending AXO.pet invitation.');
 const start=before.inbound;
 c.friendRetryAfter=now()+ttl;c.checkedAt=0;
 let reply;
 try{reply=await native(c,endpoint+'/activate',{});}
 catch(err){
  if(err.status>=400&&err.status<500&&err.status!==408){
   c.friendRetryAfter=0;
   if(errors.has(err.code))throw fail(err.code,errors.get(err.code),err.status);
   throw err;
  }
  throw uncertain();
 }
 live();
 const after=await refresh();
 const data=await inspect(c,native).catch(()=>null);
 live();
 c.friends=projectReferrals(data,c.owner,now());c.friendCheckAt=now();
 const s=reply?.settlement;
 const petXP=count(s?.claimantXpAwarded),epochXP=count(s?.claimantEpochXpAwarded);
 const same=data=>matches(data,c.owner)&&data.inbound?.startedAt===start.startedAt&&
  data.inbound?.expiresAt===start.expiresAt&&data.inbound?.path===start.path&&
  data.inbound?.claim?.claimantPetXp==='RELEASED'&&data.inbound?.claim?.claimantEpochXp==='RELEASED';
 const at=time(data?.inbound?.activatedAt);
 if(!same(reply?.referral)||!same(data)||at==null||at!==time(reply.referral.inbound.activatedAt)||
    at<time(start.startedAt)||at>=v.inbound.expiresAt||at>now()+30000||s?.activated!==true||s.sourceChannel!=='WEB'||
    !petXP||!epochXP||petXP!==v.rewards.welcomePetXp||epochXP!==v.rewards.welcomeEpochXp||
    !d.pet?.genesisId||d.pet.genesisId!==after.pet?.genesisId||count(d.pet.xp)==null||
    count(after.pet.xp)==null||after.pet.xp<d.pet.xp+petXP)throw uncertain();
 const row=Array.isArray(after.ledger?.epoch)&&after.ledger.epoch.find(r=>r?.reasonCode==='WEB_REFERRAL_WELCOME'&&
  time(r.at)===at&&r.delta===epochXP);
 if(!row||!/^AXO-\d{4}-W\d{2}$/.test(row.epochId))throw uncertain();
 c.friendRetryAfter=0;
 return {petXP,epochXP,epoch:row.epochId,epochEligible:row.settlementEligible===true};
}
