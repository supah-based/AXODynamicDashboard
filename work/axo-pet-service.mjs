import {alphaRadar,leagueView,reviewLeague,recordForecast,playHunt} from './axo-pet-league.mjs';
import {communityAction,communityPending,communityView,reviewCommunity} from './axo-scout-community.mjs';
import {createScoutLedger,sharedScouts} from './axo-pet-scout.mjs';
import {createRushAwards} from './axo-pet-rush-awards.mjs';
import {prepareRushRanks,rushRanks} from './axo-pet-ranks.mjs';
import {xLinker} from './axo-pet-social.mjs';
import {attachPetArena,playPassport,matchesHatch} from './axo-pet-socket.mjs';
import Stream from './axo-stream-schema.cjs';
import {mediaUrl} from './axo-media.mjs';
import Networks from './axo-hatchery-networks.cjs';
import {body,check,fail,send,store} from './axo-community-store.mjs';
import {createPet,feed,play,day,bindHatch,withBirthRolls,hatchView} from './axo-pet-battle.mjs';

const hour=3600000,chains=['robinhood','base','bsc','arc','solana'];
const valid=v=>Number.isFinite(v)&&v>0?v:null;
export function petPools(sample,t){
 const pools=new Map();
 for(const row of sample?.rows||[]){
  const p=row?.project;
  if(!p||!chains.includes(p.chain)||!Number.isFinite(p.seenAt)||t<p.seenAt||t-p.seenAt>600000||!valid(p.price)||
     p.observationStatus!=='available')continue;
  let ref;
  try{ref=Stream.exact(p,true);}catch{continue;}
  if(!Networks.exact(ref.chain,ref.address))continue;
  const key=Stream.key(ref);
  if(pools.has(key)&&pools.get(key).seenAt>=p.seenAt)continue;
  pools.set(key,{...ref,key,provider:p.provider||'Streams',symbol:(p.symbol||p.name||'Token').slice(0,20),
   seenAt:p.seenAt,price:p.price,volume1:valid(p.volume1),liquidity:valid(p.liquidity),
   excluded:!!row.risk?.excluded,blocked:row.risk?.status==='warning'||row.execution?.status==='restriction'||!!row.promoted,
   screened:row.risk?.status==='screened'&&row.risk.fresh===true&&Number.isFinite(row.risk.observedAt)&&row.risk.observedAt<=t&&t-row.risk.observedAt<=600000,
   imageUrl:mediaUrl(p.imageUrl),buys:p.transactions?.h1?.buys??null,sells:p.transactions?.h1?.sells??null,explorer:Networks.explorer(ref),hatchery:Networks.handoff(ref)});
 }
 return pools;
}
// Publishing a price baseline is stricter than displaying a game candidate.
// Inconsistent windows or a provider conflict cannot be recorded as outcomes.
function communityMarkets(sample,t){
 return petPools({rows:(sample?.rows||[]).filter(row=>!row?.quality||row.quality==='current')},t);
}
function outcome(h,pools,t){
 if(h.result||t<h.at+hour)return;
 const s=pools.get(Stream.key(h));
 if(!s||s.seenAt<h.at+hour||s.seenAt>h.at+hour+600000||!valid(s[h.metric])){
  if(t>h.at+hour+600000)return {result:'missing'};
  return;
 }
 const mark=s[h.metric],change=(mark/h.value-1)*100;
 return {mark,change,marked:s.seenAt,result:mark===h.value?'flat':(mark>h.value)===(h.call==='higher')?'matched':'missed'};
}
// Never publish addresses of players, individual timestamps, free text or unshared calls.
export function publicCalls(db,t){
 const groups=new Map();
 for(const p of Object.values(db.players)){
  for(const h of p.history){
   if(!h.share||t-h.at>24*hour)continue;
   const k=[Stream.key(h),h.metric,Math.floor(h.at/hour)].join(':');
   if(!groups.has(k))groups.set(k,{chain:h.chain,address:h.address,pool:h.pool,symbol:h.symbol,metric:h.metric,
    hour:Math.floor(h.at/hour)*hour,higher:0,lower:0,matched:0,missed:0,flat:0,missing:0});
   const g=groups.get(k);g[h.call]++;if(h.result)g[h.result]++;
  }
 }
 return [...groups.values()].sort((a,b)=>b.hour-a.hour||(b.higher+b.lower)-(a.higher+a.lower)).slice(0,24);
}
export function createPetService({file,auth,snapshot,communityPools,communityQuest,token,research,now=Date.now,rushSecret=process.env.AXO_SCOUT_RUSH_SECRET,cachedPetXP}){
 const db=store(file,()=>({version:1,players:{}})),rates=new Map();
 let timer,readOriginal=cachedPetXP;
 function identity(req){
  let s;
  try{s=auth.verifiedSession(req);}catch(e){if(e.status===401)return null;throw e;}
  check(/^0x[\da-f]{40}$/i.test(s?.address),'Wallet verification failed.',401);
  return s.address.toLowerCase();
 }
 const rushAwards=createRushAwards({db,now,secret:rushSecret});
 const scouts=createScoutLedger({db,now,pools:()=>petPools(snapshot(),now()),token,research});
 const passportMessage='Sign in to AXO.pet, hatch your pet and link X and Telegram in your Social Passport.';
 function requirePlayer(req,owner){
  check(owner&&identity(req)===owner,'Wallet session expired.',401);
  const original=playPassport(readOriginal,req,owner);
  check(original,passportMessage,403);
  return original;
 }
 // The optional Arena X profile link never serves as passport evidence.
 const social=xLinker({db,identity(req,record){
  const owner=identity(req);
  if(record!==null)requirePlayer(req,owner);
  return owner;
 },now});
 function currentCommunityMarkets(t){
  // Keep profile privacy and withdrawal usable during market-feed outages.
  try{return communityMarkets(snapshot(),t);}catch{return new Map();}
 }
 async function review(){
  await scouts.retry();
  const time=now(),state=await db.read();
  const queued=Object.values(state.league||{}).some(s=>s.discoveries.some(r=>!r.closed&&time-r.at<8*24*hour));
  if(!queued&&!communityPending(state,time)&&!Object.values(state.players).some(p=>p.history.some(h=>!h.result&&time>=h.at+hour)))return;
  const sample=snapshot(),pools=petPools(sample,time);
  // A published pool may fall outside the 36-row per-chain desk sample.
  // Ask the local market cache for just the missing identities. Keep the
  // original League, Fox Hunt and forecast samples unchanged.
  const missing=new Map();
  if(communityPools)for(const p of state.scoutCommunity?.posts||[]){
   if(!p.marks.some(m=>m.status==='pending'))continue;
   const key=Stream.key(p);
   if(!pools.has(key))missing.set(key,{chain:p.chain,address:p.address,pair:p.pool});
  }
  const reviewPools=communityPending(state,time)?communityMarkets(sample,time):pools;
  if(missing.size){
   const extra=communityPools([...missing.values()]);
   for(const [key,p] of communityMarkets({rows:extra},time))if(missing.has(key))reviewPools.set(key,p);
  }
  await db.update(s=>{
   let changed=reviewLeague(s,pools,time);
   if(reviewCommunity(s,reviewPools,time))changed=true;
   for(const [owner,p] of Object.entries(s.players))for(const h of p.history){
    const patch=outcome(h,pools,time);
    if(patch){Object.assign(h,patch);recordForecast(s,owner,h,time);changed=true;}
   }
   return changed;
  });
 }
 function start(){
  if(!timer){
   void prepareRushRanks(db).catch(()=>console.warn('Scout rankings unavailable.'));
   timer=setInterval(()=>review().catch(()=>console.warn('Pet review unavailable.')),60000);timer.unref();}
 }
 function stop(){clearInterval(timer);timer=null;}
 async function view(owner,req){
  const time=now(),data=await db.read();
  check(identity(req)===owner,'Wallet session changed. Refresh first.',401);
  const candidates=[...petPools(snapshot(),time).values()].filter(p=>!p.excluded);
  const original=playPassport(readOriginal,req,owner);
  const saved=original&&matchesHatch(data.players[owner],original)?withBirthRolls(data.players[owner]||createPet()):null;
  const pet=saved?.birth?hatchView(saved,original,time):saved;
  return {now:time,owner,league:leagueView(data,owner,time),rushAwards:rushAwards.view(data,owner,time),x:social.view(data,owner),questsEnabled:!!communityQuest,
   pet,hatchSyncPending:pet!==saved,candidates,calls:publicCalls(data,time)};
 }
 async function handle(req,res,u){
  if(!u.pathname.startsWith('/api/pet/'))return false;
  try{
   if(req.method==='GET'&&u.pathname==='/api/pet/calls'){
    const data=await db.read();
    return send(res,{calls:publicCalls(data,now()),scouts:sharedScouts(data,now())});
   }
   const owner=identity(req);
   const community=u.pathname==='/api/pet/community';
   async function researchView(){
    const data=await db.read(),t=now();
    check(identity(req)===owner,'Wallet session changed. Refresh first.',401);
    return send(res,communityView(data,owner,owner?currentCommunityMarkets(t):null,t,{
     profile:u.searchParams.get('profile'),summary:u.searchParams.get('summary')==='1'
    }));
   }
   if(community&&req.method==='GET')return await researchView();
   if(u.pathname==='/api/pet/radar'&&req.method==='GET'){
    const data=await db.read(),t=now();
    return send(res,alphaRadar(data,petPools(snapshot(),t),t));
   }
   if(u.pathname==='/api/pet/ranks'&&req.method==='GET')return send(res,rushRanks(await db.read(),owner,now()));
   if(u.pathname==='/api/pet/state'&&req.method==='GET')return send(res,await view(owner,req));
   check(community||['/api/pet/action','/api/pet/social'].includes(u.pathname),'Not found.',404);
   const d=await body(req);
   check(owner&&d.owner===owner,'Your wallet session changed. Refresh first.',401);
   const time=now();
   for(const [k,v] of rates)if(v.until<=time)rates.delete(k);
   const a=rates.get(owner)||{count:0,until:time+60000};rates.set(owner,a);
   check(++a.count<=48,'Take a short break and try again.',429);
   // Removing public content or an optional profile link must survive
   // loss of a passport. These operations never create activity or XP.
   if(u.pathname==='/api/pet/social'&&d.action==='unlink')return await social.action(req,res,owner,d);
   if(community&&(['withdraw','remove-note'].includes(d.action)||d.action==='profile'&&d.public===false)){
    await db.update(data=>{
     check(identity(req)===owner,'Wallet session expired.',401);
     if(d.action==='profile'&&!data.scoutCommunity?.profiles?.[owner])requirePlayer(req,owner);
     communityAction(data,owner,d,null,now());
    });
    return await researchView();
   }
   // Revalidate the native passport at entry, and check its session again
   // inside each queued write, including after an asynchronous quest lookup.
   if(readOriginal?.refresh){
    let refreshed;
    try{refreshed=await readOriginal.refresh(req,owner);}catch{}
    check(refreshed,passportMessage,403);
   }
   requirePlayer(req,owner);
   if(community){
    await db.update(data=>{
     requirePlayer(req,owner);
     const t=now();
     communityAction(data,owner,d,['publish','note'].includes(d.action)?currentCommunityMarkets(t):null,t);
    });
    return await researchView();
   }
   if(u.pathname==='/api/pet/social')return await social.action(req,res,owner,d);
   let receipt;
   if(d.action==='quest'){
    check(communityQuest,'Community quests are offline.',503);
    check(d.kind==='hunt'||d.kind==='raid','Unknown quest.');
    receipt=await communityQuest(req,d.kind,day(time));
    check(typeof receipt==='string'&&/^[a-f0-9]{64}$/.test(receipt),'No verified contribution.',409);
   }
   await db.update(data=>{
    const original=requirePlayer(req,owner);
    const p=data.players[owner]=withBirthRolls(data.players[owner]||createPet());
    check(matchesHatch(p,original),'This wallet already has a different hatch. Check your passport.',409);
    const betweenDuels=!p.battle||p.battle.result;
    if(d.action==='bind'||p.birth&&betweenDuels&&['gear','begin','select','bond','name'].includes(d.action)){
     if(d.action==='bind'){
      check(Object.keys(d).every(k=>k==='owner'||k==='action'),'Refresh your verified AXO.pet passport to reveal your fighter.',409);
     }
     try{bindHatch(p,original,time);}catch(e){check(false,e.message,409);}
     if(d.action==='bind')return;
    }
    if(d.action==='quest'){
     const date=day(time);
     check(day(now())===date,'A new day just started. Refresh first.',409);
     if(data.redemptions?.date!==date)data.redemptions={date,used:{}};
     p.quests??={};
     check(!data.redemptions.used[receipt]&&p.quests[d.kind]!==date,'Already claimed today.',409);
     data.redemptions.used[receipt]=true;
     p.quests[d.kind]=date;p.playXP=(p.playXP||0)+5;
    }else if(d.action==='huntStart'||d.action==='huntPick'){
     const at=now();playHunt(data,owner,d,petPools(snapshot(),at),at);
    }else if(d.action==='feed'){
     const s=petPools(snapshot(),now()).get(d.key);
     check(s&&!s.excluded&&s.seenAt===d.seenAt,'This pool has changed. Refresh and check the new reading.',409);
     try{feed(p,s,d,now());}catch(e){check(false,e.message,409);}
    }else if(d.action==='hideScout'){
     const entry=p.scouts?.find(r=>r.id===d.id);check(entry,'Scout record unavailable.',409);
     entry.share=false;
    }else if(d.action==='unshare'){
     const h=p.history.find(x=>x.at===d.at&&Stream.key(x)===d.key);
     check(h,'Entry unavailable.',404);h.share=false;
    }else{
     try{play(p,d,now());}catch(e){check(false,e.message,409);}
    }
   });
   return send(res,await view(owner,req));
  }catch(e){return fail(res,e);}
 }
 const pools=()=>petPools(snapshot(),now());
 return {handle,review,start,stop,scouts,rushAwards,attach(server,reader=readOriginal){readOriginal=reader;return attachPetArena(server,{db,identity,now,pools,rushAwards,cachedPetXP:reader});}};
}
