import {discovery} from './axo-pet-league.mjs';
// A scout names a token. Only the server can attach a market, RPC observation
// or native reward. Neither the arcade XP counter nor public predictions are used.
import Networks from './axo-hatchery-networks.cjs';
import Stream from './axo-stream-schema.cjs';
import {day,createPet} from './axo-pet-battle.mjs';
import {id} from './axo-community-store.mjs';

const chains=['robinhood','base','bsc','arc','solana'];
const same=(a,b)=>a.chain===b.chain&&a.address===b.address;
const exact=(p,chain)=>Networks.exact(Networks.resolve(p,chain),p?.address);
const error=(code,message,status=409)=>Object.assign(Error(message),{code,status});
const epoch=v=>typeof v==='string'&&/^AXO-\d{4}-W\d{2}$/.test(v);
const amount=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const uncertain=()=>error('scout_uncertain','Check AXO.pet before trying again. The exact receipt could not be confirmed.',502);

export function solanaScout(d){
 const c=d?.solanaScout;
 if(c?.version!==1||c.caipNetworkId!==Networks.solanaNetwork||c.dailyLimit!==3||
    !Number.isInteger(c.remainingToday)||c.remainingToday<0||c.remainingToday>c.dailyLimit)return null;
 return {remainingToday:c.remainingToday,dailyLimit:c.dailyLimit};
}

export function scoutGate(d,now,solana=false){
 const q=solana?null:d?.dailyContractQuest,canonical=d?.canonicalAxoCorroboration;
 const next=Date.parse(q?.nextAvailableAt),active=d?.player?.accountStatus?.suspended!==true;
 const complete=q?.completedToday===true;
 let reason='';
 if(!d?.hatched)reason='Hatch your AXO first.';
 else if(!active)reason='Hatchery account paused.';
 else if(d.player?.participation?.complete!==true&&d.dailyPromotionQuest?.prerequisitesMet!==true)reason='Complete your Crew Passport first.';
 else if(canonical?.complete!==true&&canonical?.questAccessComplete!==true)reason='Make your current AXO heat call first.';
 else if(solana){
  const support=solanaScout(d);
  if(!support)reason='Solana XP is unavailable on this Hatchery.';
  else if(!support.remainingToday)reason='Cross-chain scout limit reached. Resets at 00:00 UTC.';
 }
 else if(!q||!complete&&q.available!==true&&!(q.coolingDown===true&&next<=now))reason='The Hatchery scout is not ready.';
 if(!reason&&!complete&&next>now)reason='The Hatchery scout is cooling down.';
 return {available:!reason,reason,completed:complete,next:Number.isFinite(next)?next:null};
}

// The signed daily board reuses this check for historical nominations.
export function finalizedSolanaNomination(item,address){
 return item?.chain==='solana'&&item.address===address&&item.caipNetworkId===Networks.solanaNetwork&&
   item.subjectKey===Networks.solanaNetwork+':'+address&&item.status==='VERIFIED_CHAIN_RESEARCH_NOMINATION'&&
   item.proof?.strength==='FINALIZED_INITIALIZED_MINT'&&
   item.proof.source==='SOLANA_MAINNET_RPC'&&Number.isSafeInteger(item.proof.slot)&&item.proof.slot>0&&
   ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'].includes(item.proof.program);
}

// EVM receipts may report Pet and Epoch XP independently. A missing award
// remains unknown, even when the wallet's overall balance changed in the meantime.
export function readScoutReceipt(target,before,response,after){
 const result=response?.result,n=result?.nomination;
 if(!result||result.duplicate===true||!after?.hatched||!after?.pet||before.pet?.lineage?.label!==after.pet.lineage?.label)throw uncertain();
 const sol=target.chain==='solana',robin=target.chain==='robinhood';
 if(!robin&&!n||robin&&n)throw uncertain();
 const declared=[n,result.project,result.contract,result.receipt,result].filter(v=>v&&typeof v==='object');
 let matched=false;
 for(const v of declared){
  const chain=Networks.resolve(v,robin?'robinhood':null);
  if((v.chainId!=null||v.chain!=null)&&chain!==target.chain)throw uncertain();
  const address=v.address??v.contractAddress??v.tokenAddress;
  if(address!=null){
   if(Networks.exact(target.chain,address)?.address!==target.address)throw uncertain();
   if(chain===target.chain)matched=true;
  }
 }
 if(!robin&&Networks.resolve(n)!==target.chain)throw uncertain();
 // Some first-scout responses only include XP. Require the exact new entry
 // in the signed refreshed board before associating those XP with a token.
 const list=d=>robin?d?.projectQuests:d?.crossChainNominations;
 const present=d=>Array.isArray(list(d))&&list(d).some(p=>same(exact(p,robin?'robinhood':null)||{},target));
 if(!matched&&(!present(after)||present(before)))throw uncertain();
 const petXP=result.petXpAwarded??result.xpAwarded??n?.xpAwarded;
 const epochXP=result.epochXpAwarded??n?.epochXpAwarded??null;
 const source=result.epochId??n?.epochId??null;
 if(!amount(petXP)||epochXP!==null&&!amount(epochXP)||source!==null&&!epoch(source))throw uncertain();
 if(sol){
  const valid=item=>finalizedSolanaNomination(item,target.address)&&item.petXpAwarded===petXP&&item.epochXpAwarded===epochXP;
  if(!valid(n)||!epoch(source)||epochXP==null||!n.id||typeof n.id!=='string'||n.id.length>120||present(before)||
    !Array.isArray(list(after))||!list(after).some(i=>i.id===n.id&&valid(i)&&i.proof.slot===n.proof.slot&&i.proof.program===n.proof.program))throw uncertain();
 }
 const current=after.ledger?.currentEpochId;
 if(source&&current&&source!==current&&source!==before.ledger?.currentEpochId)throw uncertain();
 return {petXP,epochXP,...(robin&&typeof result.firstScout==='boolean'?{firstScout:result.firstScout}:{}),...(sol?{slot:n.proof.slot,nominationId:n.id}:{}),epoch:source||(epoch(current)&&before.ledger?.currentEpochId===current?current:null)};
}

export function sharedScouts(data,now){
 const found=new Map();
 for(const p of Object.values(data.players))for(const r of p.scouts||[]){
  if(!r.share||r.status!=='confirmed'||r.at>now||now-r.at>=86400000)continue;
  const key=r.chain+':'+r.address;
  const old=found.get(key);
  if(!old||old.at<r.at)found.set(key,r);
 }
 return [...found.values()].sort((a,b)=>b.at-a.at).slice(0,20).map(({chain,address,pool,symbol,source})=>({chain,address,pool,symbol,source}));
}

// Resolve a fresh exact pool before entering the two existing Streams pipelines.
// Deliberately pass no user, receipt, award or prediction information downstream.
export function createScoutResearch({snapshot,fetchMarket,ingest,enqueue,now=Date.now}){
 const identity=p=>{try{return Stream.exact(p,true);}catch{return null;}};
 const recent=(p,maxAge)=>Number.isFinite(p?.seenAt)&&p.seenAt<=now()&&now()-p.seenAt<=maxAge;
 return async function research({chain,address,pool}){
  const target={chain,address};
  const rows=snapshot()?.rows||[];
  const known=rows.filter(({project:p})=>p?.chain===chain&&same(identity(p)||{},target)&&recent(p,600000));
  if(known.some(r=>r.risk?.excluded))return null;
  const cached=pool&&known.find(r=>identity(r.project).pool===pool&&r.project.observationStatus==='available');
  const p=cached?.project||await fetchMarket({chain,address,pool});
  const ref=identity(p);
  if(!ref||!same(ref,target)||pool&&ref.pool!==pool||!recent(p,900000)||p.observationStatus==='stale')return null;
  // Discovery applies its own risk policy. Even excluded suggestions never
  // become a positive signal through this evidence request.
  await ingest([{...p,address:ref.address,pair:ref.pool}]);
  const task=enqueue(ref,'candidate');
  return {queued:task.queued,pool:ref.pool,symbol:typeof p.symbol==='string'?p.symbol.slice(0,20):null};
 };
}

export function createScoutLedger({db,now,pools,token,research}){
 const seen=(p,target)=>p?.scouts?.some(r=>same(r,target)&&day(r.at)===day(now())&&
   !(target.chain==='solana'&&target.source==='hatchery'&&r.source==='solana'));
 const exists=()=>error('already_scouted','This token already has a scout or a pending receipt today. See Scout log.');
 function market(target){
  const rows=[...pools().values()].filter(c=>c.chain===target.chain);
  if(rows.some(c=>c.pool===target.address))throw error('pool_address','Enter the token address rather than a pool address.');
  const candidates=rows.filter(c=>same(c,target));
  if(candidates.some(c=>c.excluded))throw error('excluded','Streams has excluded this project.');
  const row=target.pool?candidates.find(c=>c.pool===target.pool):candidates.sort((a,b)=>(b.liquidity||0)-(a.liquidity||0))[0];
  if(target.pool&&!row)throw error('changed','This pool is no longer current. Refresh before feeding.');
  return row;
 }
 async function prepare(owner,input){
  let target;
  try{
   target=Networks.reference(input.reference,input.chain);
   if(!chains.includes(target.chain))throw Error();
   if(input.pool)target=Stream.exact({...target,pool:input.pool},true);
  }catch{throw error('bad_identity','Check the token address and network. Use a valid Solana mint or an exact EVM token.',400);}
  target.source=target.chain==='solana'&&input.hatchery!==true?'solana':'hatchery';
  if(seen((await db.read()).players[owner],target))throw exists();
  const row=market(target),sol=target.chain==='solana';
  let check;
  if(sol||!row)check=await token?.(target);
  if(sol&&!(check?.status==='available'&&check.kind==='mint'&&Number.isSafeInteger(check.height)&&check.height>0&&
   Number.isFinite(check.observedAt)&&check.observedAt<=now()&&now()-check.observedAt<=300000)){
   throw error('mint_unverified','Could not verify an initialized Solana mint at a finalized slot. Check the mint and retry.');
  }
  if(!sol&&check?.status==='unconfirmed')throw error('no_code','No deployed contract was found on this chain.');
  return {id:id(),chain:target.chain,address:target.address,pool:row?.pool||null,symbol:row?.symbol||null,
   source:target.source,slot:sol?check.height:null,expires:now()+120000};
 }
 async function reserve(owner,target,share,radar=false){
  market(target);
  await db.update(data=>{
   const p=data.players[owner]??=createPet();
   if(seen(p,target))throw exists();
   p.scouts??=[];
   if(p.scouts.filter(r=>now()-r.at<60000).length>=6)throw error('slow_down','Wait a minute before submitting another project.',429);
   const {id,chain,address,pool,symbol,slot,source}=target;
   if(p.scouts.filter(r=>day(r.at)===day(now())).length>=100)throw error('slow_down','Daily scout storage is full.',429);
   p.scouts.unshift({id,chain,address,pool,symbol,slot,source,share:share===true,radar:share===true&&radar===true,at:now(),status:'pending'});
   p.scouts=p.scouts.slice(0,100);
  });
 }
 async function discard(owner,id){
  await db.update(data=>{const p=data.players[owner];p.scouts=p.scouts.filter(r=>r.id!==id);});
 }
 const working=new Set();
 async function run(owner,entry){
  if(working.has(entry.id)||!research)return;
  working.add(entry.id);
  try{
   const {chain,address,pool}=entry;
   let result;
   try{result=await research({chain,address,pool});}catch{ /* retry only the market lookup */ }
   await db.update(data=>{
    const row=data.players[owner]?.scouts?.find(r=>r.id===entry.id);
    if(!row||row.status!=='confirmed')return false;
    if(result?.queued&&result.pool){
     row.pool=result.pool;row.symbol=result.symbol||row.symbol;row.queued=true;
     delete row.next;return;
    }
    row.attempts=(row.attempts||0)+1;
    row.next=now()+Math.min(3600000,60000*2**row.attempts);
   });
  }finally{working.delete(entry.id);}
 }
 async function complete(owner,target,award={}){
  const receipt=await db.update(data=>{
   const r=data.players[owner]?.scouts?.find(v=>v.id===target.id);
   if(!r||r.status!=='pending')throw uncertain();
   Object.assign(r,award,{status:'confirmed',queued:false,next:now()});
   discovery(data,owner,r,pools(),now());
   return r;
  });
  // Recovery is durable. An evidence provider outage must never resubmit a feed.
  if(working.size<2)void run(owner,receipt).catch(()=>{});
  return receipt;
 }
 async function retry(){
  if(!research)return;
  const data=await db.read();
  for(const [owner,p] of Object.entries(data.players))for(const r of p.scouts||[]){
   if(working.size>=2)return;
   if(r.status==='confirmed'&&!r.queued&&r.next<=now()&&now()-r.at<86400000)void run(owner,r).catch(()=>{});
  }
 }
 return {prepare,reserve,discard,complete,retry};
}
