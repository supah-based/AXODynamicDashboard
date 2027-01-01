// Daily status comes solely from the same signed native snapshot as the
// actions. This projection neither awards XP nor gates submissions.
import Crew from './axo-hatchery-networks.cjs';
import {finalizedSolanaNomination} from './axo-pet-scout.mjs';
import {socialProofUrl} from './axo-hatchery-missions.mjs';

const list=v=>Array.isArray(v)?v:[];
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000?n:null;
const time=v=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
const sum=(values,key)=>values.length&&values.every(v=>amount(v[key])!==null)?values.reduce((n,v)=>n+v[key],0):null;
const row=(id,state,options={})=>({id,state,count:state==='done'?1:0,baseXp:null,bonusXp:null,
 petXp:null,epochXp:null,nextAt:null,reason:'',...options});

function credits(ledger,reason,at,epoch=false){
 // Never infer an award from a budget, XP balance delta or another
 // contribution. A missing, ambiguous or ineligible entry stays unknown.
 if(!at)return null;
 const matches=list(epoch?ledger?.epoch:ledger?.pet).filter(r=>r?.reasonCode===reason&&time(r.at)===at);
 if(matches.length!==1)return null;
 const entry=matches[0];
 if(epoch&&(!ledger.currentEpochId||entry.epochId!==ledger.currentEpochId||entry.settlementEligible!==true))return null;
 return amount(entry.delta);
}

function careQuest(id,{d,summary,day,today,resetAt}){
 const action=summary.pet.actions?.[id],ritual=d.player?.care?.dailyRitual;
 if(!action||(ritual?.day&&ritual.day!==day))return row(id,'unavailable');
 const step=list(ritual?.steps).find(s=>s?.action===id);
 const baseXp=amount(ritual?.reward?.xpPerStep);
 if(action.done){
  const at=time(step?.completedAt);
  if(step?.completed===false||(step?.completedAt!=null&&!today(at)))return row(id,'uncertain');
  const unique=at&&list(ritual?.steps).filter(s=>time(s?.completedAt)===at).length===1;
  return row(id,'done',{nextAt:resetAt,baseXp,petXp:unique?credits(d.ledger,'CARE_ACTION',at):null});
 }
 if(action.uncertain||step?.completed)return row(id,'uncertain');
 return row(id,action.available?'ready':'locked',{baseXp});
}

function feedQuest({d,summary,day,today,now,resetAt}){
 const task=d.dailyContractQuest,gate=summary.scout,results=[],seen=new Set();
 const token=Crew.exact('robinhood',task?.address);
 // AXO onboarding can create a project too. The native daily contract
 // receipt explicitly excludes that call and all weekly judgments.
 if(task?.day===day&&task.completedToday===true&&token&&token.address!==summary.passport?.canonicalAddress){
  const entry=list(d.ledger?.epoch).find(r=>r?.reasonCode==='CONTRACT_DISCOVERY'&&task.contributionId&&
   r.id==='contract-base:'+task.contributionId&&today(time(r.at)));
  const at=time(entry?.at);
  results.push({petXp:credits(d.ledger,'PROJECT_QUEST_PUBLISHED',at),
   epochXp:credits(d.ledger,'CONTRACT_DISCOVERY',at,true)});
 }
 for(const n of list(d.crossChainNominations)){
  const chain=Crew.resolve(n),p=Crew.exact(chain,n?.address);
  if(!p||chain==='robinhood'||!today(time(n.submittedAt))||n.status!=='VERIFIED_CHAIN_RESEARCH_NOMINATION'||
     typeof n.id!=='string'||!n.id||seen.has(n.id)||seen.has(chain+':'+p.address)||
     (n.epochId&&n.epochId!==d.ledger?.currentEpochId))continue;
  if(chain==='solana'){
   if(!finalizedSolanaNomination(n,p.address)||!n.epochId||
      amount(n.petXpAwarded)===null||amount(n.epochXpAwarded)===null)continue;
  }else{
   const network='eip155:'+Crew.networks[chain].id;
   if(n.caipNetworkId!==network||n.proof?.codeObserved!==true)continue;
  }
  seen.add(n.id);seen.add(chain+':'+p.address);
  results.push({petXp:amount(n.petXpAwarded),epochXp:amount(n.epochXpAwarded)});
 }
 if(results.length)return row('feed','done',{count:results.length,nextAt:resetAt,
  petXp:sum(results,'petXp'),epochXp:sum(results,'epochXp')});
 const ready=gate?.available||summary.solanaScout?.gate?.available;
 if((task?.day&&task.day!==day)||gate?.completed)return row('feed','uncertain');
 const nextAt=gate?.next>now?gate.next:null;
 return row('feed',ready?'ready':nextAt?'cooldown':gate?'locked':'unavailable',{
  reason:ready?'':gate?.reason||'',nextAt:ready?null:nextAt,
  // The discovery policy describes the Robinhood task. A Solana-only
  // opportunity uses its own quota and reports XP on the mint receipt.
  baseXp:gate?.available?amount(d.policies?.contractDiscoveryXp):null,
  bonusXp:gate?.available?amount(d.policies?.contractDiscoveryCorroboratedXp):null});
}

function reviewQuest({d,summary,today,resetAt}){
 const calls=[],addresses=new Set(),available=list(summary.projects).filter(p=>p.canVote);
 for(const p of list(d.projectQuests)){
  const receipt=p?.completion,at=time(receipt?.recordedAt),project=Crew.exact(Crew.resolve(p,'robinhood'),p?.address);
  if(!project||project.chain!=='robinhood'||addresses.has(project.address)||p.completedByPlayer!==true||
     receipt?.status!=='DONE_THIS_EPOCH'||!today(at)||!receipt.epochId||receipt.epochId!==d.ledger?.currentEpochId||
     !Number.isInteger(receipt.heatScore)||receipt.heatScore<0||receipt.heatScore>10)continue;
  addresses.add(project.address);
  calls.push({at,petXp:credits(d.ledger,'PROJECT_QUEST_CORROBORATED',at),epochXp:credits(d.ledger,'CONTRACT_JUDGMENT',at,true)});
 }
 const state=calls.length?'done':available.length?'ready':!summary.passportReady?'locked':
  list(summary.projects).some(p=>p.uncertain)?'uncertain':'unavailable';
 const unique=new Set(calls.map(r=>r.at)).size===calls.length;
 const onboarding=available.some(p=>p.canonical)&&!summary.passport?.questAccess;
 return row('review',state,{count:calls.length,nextAt:calls.length?resetAt:null,
  petXp:unique?sum(calls,'petXp'):null,epochXp:unique?sum(calls,'epochXp'):null,
  // The initial AXO call can publish a project instead of rating one.
  baseXp:onboarding?null:amount(d.policies?.contractJudgmentXp),
  bonusXp:onboarding?null:amount(d.policies?.contractJudgmentCorroboratedXp)});
}

function socialQuest(id,{d,summary,today}){
 const mission=list(summary.missions).find(m=>m.platform===id);
 if(!mission)return row(id,'unavailable');
 const entry=list(d.socialFeedings).find(m=>m?.platform===id);
 // AXO.pet exposes completedToday for a rolling 24-hour cooldown.
 // Only claimedAt can place that verified receipt on today's board.
 const done=mission.state==='cooldown'&&today(time(entry?.claimedAt))&&
  (mission.petXp!=null||mission.epochXp!=null)&&socialProofUrl(id,entry?.postUrl);
 return row(id,done?'done':mission.state,{
  reason:mission.reason,nextAt:mission.nextAt,baseXp:mission.state==='ready'?amount(entry?.xp):null,
  petXp:done?amount(mission.petXp):null,epochXp:done?amount(mission.epochXp):null});
}

export function dailyQuests(d,summary,now){
 if(!d?.hatched||!summary?.connected||!summary.pet)return null;
 const day=new Date(now).toISOString().slice(0,10),start=Date.parse(day+'T00:00:00Z'),resetAt=start+86400000;
 const today=t=>Number.isFinite(t)&&t>=start&&t<=now;
 if(!today(summary.checkedAt))return null;
 const ctx={d,summary,day,now,resetAt,today};
 return {day,resetAt,happy:typeof d.pet?.happy==='boolean'?d.pet.happy:null,
  shields:amount(d.player?.care?.streakShields),quests:[
   ...['play','rest','train'].map(k=>careQuest(k,ctx)),feedQuest(ctx),reviewQuest(ctx),
   socialQuest('x',ctx),socialQuest('telegram',ctx)]};
}
