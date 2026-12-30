// Read-only, size-bounded paper market evidence. No transaction payloads,
// wallets or approvals. These results never carry simulationSuccess=true.
import Stream from './axo-stream-schema.cjs';
import Desk from './axo-trading-desk-model.cjs';

export const quoteChains=['solana','robinhood','arc'];
export const quoteTTL=90000;
export const quoteKind='exact-pool-paper-v1';
const positive=n=>Number.isFinite(n)&&n>0;
const validRaw=(v,sol)=>typeof v==='string'&&/^[1-9]\d{0,77}$/.test(v)&&BigInt(v)<(1n<<(sol?64n:256n));
const fresh=(t,at,age=quoteTTL)=>Number.isSafeInteger(t)&&Desk.fresh(t,at,age);
const solMethods={'reserve-model':['PumpSwap','Raydium CPMM']};
const evmMethods=['v4-exact-quoter','v3-exact-quoter','cl-range-model'];
const decimal=(d,sol)=>Number.isInteger(d)&&d>=0&&d<=(sol?18:36);
const eq=(a,b,chain)=>typeof a==='string'&&typeof b==='string'&&(chain==='solana'?a===b:a.toLowerCase()===b.toLowerCase());
const pct=n=>Number.isFinite(n)&&n>=0&&n<=100;
function exact(p){
 try{
  if(!quoteChains.includes(p?.chain)||typeof p.address!=='string'||typeof (p.pool??p.pair)!=='string')return null;
  if(p.pool&&p.pair&&!eq(p.pool,p.pair,p.chain))return null;
  return Stream.exact(p,true);
 }catch{return null;}
}
const same=(id,r)=>r?.chain===id.chain&&eq(id.address,r.address,id.chain)&&eq(id.pool,r.pool,id.chain);

// Recheck the linkage on both sides of the desk. A token-level router
// response or a positive buy with no matching reverse cannot be promoted.
export function inspectRoundTrip(p,q,at){
 const id=exact(p);
 if(!id||!same(id,q)||!fresh(q.receivedAt,at)||!Number.isSafeInteger(q.block)||q.block<=0)return null;
 const sol=id.chain==='solana';
 if(sol?(!fresh(q.blockAt??q.blockTime,at)||!Object.hasOwn(solMethods,q.method)||!solMethods[q.method].includes(q.source)):
  (!evmMethods.includes(q.method)||q.source!=='EVM RPC'||!fresh(q.blockAt,at)))return null;
 if(!sol&&(q.method==='v4-exact-quoter')!==(id.pool.length===66))return null;
 if(typeof q.quoteToken!=='string'||eq(q.quoteToken,id.address,id.chain)||
  !(sol?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:/^0x[0-9a-f]{40}$/i).test(q.quoteToken)||
  !decimal(q.tokenDecimals,sol)||!decimal(q.quoteDecimals,sol))return null;
 if(![q.buyInRaw,q.buyOutRaw,q.sellInRaw,q.sellOutRaw].every(v=>validRaw(v,sol)))return null;
 if(q.sellInRaw!==(q.buyMinRaw??q.buyOutRaw)||BigInt(q.sellInRaw)>BigInt(q.buyOutRaw)||
  BigInt(q.sellInRaw)*100n<BigInt(q.buyOutRaw)*98n)return null;
 if([q.buyTax,q.sellTax].some(v=>v!=null&&!pct(v))||q.feeBps!=null&&
  (!Number.isFinite(q.feeBps)||q.feeBps<0||q.feeBps>=10000))return null;
 const ratio=Number(q.sellOutRaw)/Number(q.buyInRaw);
 if(!positive(ratio)||ratio>1.00001)return null;
 const lossPct=100*Math.max(0,1-ratio);
 const units=Number(q.sellInRaw)/10**q.tokenDecimals;
 const quoteIn=Number(q.buyInRaw)/10**q.quoteDecimals;
 const value=positive(q.quoteUsd)?quoteIn*q.quoteUsd:null;
 if(!positive(units)||!positive(quoteIn)||value!==null&&!positive(value))return null;
 return {lossPct,units,value,ratio};
}

function normalizeScreen(id,r,at){
 if(!same(id,r)||!fresh(r.at,at,300000)||!['restricted','unknown','measured'].includes(r.status))return null;
 const fraction=n=>Number.isFinite(n)&&n>=0&&n<=1?n:null;
 const clean=list=>Array.isArray(list)?list.filter(s=>typeof s==='string').slice(0,6).map(s=>s.slice(0,150)):[];
 return {...id,at:r.at,source:String(r.source||'RPC').slice(0,90),status:r.status,
  holderStatus:r.holderStatus,holderAt:r.holderAt??null,estimatedExPool:fraction(r.estimatedExPool),concentration:fraction(r.concentration),largestShare:fraction(r.largestShare),
  concentrationExPool:fraction(r.concentrationExPool),largestShareExPool:fraction(r.largestShareExPool),
  holderCount:Number.isSafeInteger(r.holderCount)?r.holderCount:null,
  buyTax:pct(r.buyTax)?r.buyTax:null,sellTax:pct(r.sellTax)?r.sellTax:null,
  reasons:clean(r.reasons),unknowns:clean(r.unknowns)};
}
// Pool prices and token transfers are separate evidence. Quote-mode never
// reports a passed contract audit. Keep unsupported checks explicit even
// when a limited paper experiment can value both legs.
export function paperEvidence(row,at){
 const p=row.project,e=row.execution,id=exact(p);
 const fail=(reason,status='insufficient')=>({status,reason,buyTax:null,sellTax:null});
 if(!id||e?.kind!==quoteKind||e.paperOnly!==true||e.status!=='paper-quoted'||e.exact!==true)
  return fail(e?.message||'Two-way paper pool check needed');
 const report=e.screen;
 if(report?.status==='restricted')return fail(report.reasons?.[0]||'Token or holder restriction','rejected');
 if(!fresh(e.receivedAt,at)||e.at!==e.receivedAt||e.expiresAt!==e.receivedAt+quoteTTL||at>=e.expiresAt)
  return fail('Pool quote expired','stale');
 const proof=inspectRoundTrip(p,e,at);
 if(!proof||proof.lossPct>4)return fail(proof?'Round-trip loss above 4%':'Inconsistent pool quote','warning');
 if(!same(id,report)||report.status!=='measured'||!fresh(report.at,at,300000))
  return fail('Current on-chain token checks required');
 const detail=row.risk?.sniper,external=fresh(detail?.at,at,300000)?detail:null;
 const maxKnown=(...ns)=>ns.some(Number.isFinite)?Math.max(...ns.filter(Number.isFinite)):null;
 const share=maxKnown(report.concentrationExPool,external?.share);
 const largest=maxKnown(report.largestShareExPool,external?.largest);
 if(share>=.5||largest>=.2)return fail('Concentration above paper limits','warning');
 if(report.holderStatus==='aggregate'&&report.concentration>=.5&&
  !(Number.isFinite(report.estimatedExPool)&&report.estimatedExPool<.5))
  return fail('High aggregate concentration with incomplete exclusions','warning');
 const assessed=share!==null&&largest!==null;
 const buy=maxKnown(e.buyTax,report.buyTax,external?.buyTax);
 const sell=maxKnown(e.sellTax,report.sellTax,external?.sellTax);
 if(buy>2||sell>2)return fail('Reported tax above 2%','warning');
 const known=buy!==null&&sell!==null;
 // USD stable quote amounts use a nominal $1 reference. Without that
 // reference we measure only round-trip drag and cap by quoted token units.
 const value=proof.units*p.price;
 if(!positive(value)||proof.value&&Math.abs(value/proof.value-1)>.08)
  return fail('Pool quote and observed price disagree','warning');
 const roundBps=10000*(1-Math.sqrt(Math.min(1,proof.ratio)));
 const minBps=Math.max(roundBps,e.feeBps??0);
 const buyBps=Math.ceil(Math.max(minBps,proof.value?10000*(1-value/proof.value):0));
 const sellBps=Math.ceil(Math.max(minBps,proof.value?10000*(1-proof.value*proof.ratio/value):0));
 if(Math.max(buyBps,sellBps)>205)return fail('Quote loss above 2% on a leg','warning');
 const gaps=[!assessed?'holder coverage incomplete':'',!known?'taxes unknown':''].filter(Boolean);
 const reason='Paper pool model · '+(gaps.join(' · ')||'transfer execution untested');
 const paper={kind:quoteKind,method:e.method,venue:e.venue,at:e.at,block:e.block,source:e.source,
  quoteToken:e.quoteToken,tokenDecimals:e.tokenDecimals,quoteDecimals:e.quoteDecimals,
  units:proof.units,lossPct:proof.lossPct,buyBps,sellBps,taxKnown:known,holdersMeasured:assessed,
  share,largest,screenAt:report.at,buyInRaw:e.buyInRaw,buyOutRaw:e.buyOutRaw,sellInRaw:e.sellInRaw,sellOutRaw:e.sellOutRaw};
 return {status:'modeled',reason,buyTax:buy,sellTax:sell,paper};
}
export function fitsModel(a,b){
 return !!a&&!!b&&a.kind===quoteKind&&b.kind===quoteKind&&a.source===b.source&&a.method===b.method&&
  a.quoteToken===b.quoteToken&&a.tokenDecimals===b.tokenDecimals&&a.quoteDecimals===b.quoteDecimals&&
  b.block>=a.block&&b.at>=a.at;
}
const unavailable=(id,message,status='unavailable')=>({...id,status,paperOnly:true,kind:quoteKind,message});
export function createPoolSimulator({solana,evm,screen,now=Date.now}){
 const cache=new Map(),pending=new Map(),usage=[];
 let active=0,publicActive=0;
 const key=id=>JSON.stringify([id.chain,id.address,id.pool]);
 const local=p=>{const id=exact(p);return id?cache.get(key(id))||null:null;};
 function remember(k,r){
  cache.delete(k);cache.set(k,r);
  while(cache.size>180)cache.delete(cache.keys().next().value);
  return r;
 }
 async function collect(id,p,prior){
  const adapter=id.chain==='solana'?solana:evm;
  // Only a private scheduler request can ask for more depth on a held lot.
  const input={...id};
  if(p.sniperRefresh===true&&positive(p.requiredUnits)&&prior?.buyInRaw&&prior?.capacityUnits>0){
   const multiple=Math.min(5,Math.ceil(1.05*p.requiredUnits/prior.capacityUnits));
   const needed=BigInt(prior.buyInRaw)*BigInt(multiple);
   if(prior.maxBuyInRaw)input.buyInRaw=String(needed>BigInt(prior.maxBuyInRaw)?BigInt(prior.maxBuyInRaw):needed);
  }
  const q=await adapter(input);
  const proof=q?.status==='available'&&inspectRoundTrip(id,q,now());
  if(!proof){
   const status=q?.status==='unsupported'?'unsupported':'unavailable';
   return unavailable(id,q?.status!=='available'&&typeof q?.message==='string'?q.message.slice(0,180):
    'Missing, stale or mismatched two-way pool evidence.',status);
  }
  const checked=await screen({...id,vaults:q.vaults||[],manager:q.manager});
  const report=normalizeScreen(id,checked,now());
  if(checked?.controls?.decimals!=null&&checked.controls.decimals!==q.tokenDecimals)
   return unavailable(id,'Token decimals disagree with the pool read.');
  if(!inspectRoundTrip(id,q,now()))return unavailable(id,'Pool observation expired during checks.');
  const receivedAt=Math.min(q.receivedAt,q.blockAt??q.blockTime);
  return {...id,kind:quoteKind,paperOnly:true,status:'quoted',source:q.source,method:q.method,
   venue:String(q.venue||q.source).slice(0,60),block:q.block,blockAt:q.blockAt??q.blockTime??null,
   receivedAt,expiresAt:receivedAt+quoteTTL,quoteToken:q.quoteToken,tokenDecimals:q.tokenDecimals,
   quoteDecimals:q.quoteDecimals,quoteUsd:q.quoteUsd??null,quoteUsdBasis:q.quoteUsdBasis??(q.quoteUsd===1?'assumed-parity':null),
   maxBuyInRaw:validRaw(q.maxBuyInRaw,id.chain==='solana')?q.maxBuyInRaw:null,feeBps:q.feeBps??null,
   buyInRaw:q.buyInRaw,buyOutRaw:q.buyOutRaw,buyMinRaw:q.buyMinRaw??null,sellInRaw:q.sellInRaw,sellOutRaw:q.sellOutRaw,
   capacityUnits:proof.units,lossPct:proof.lossPct,quoteInputUsd:proof.value,
   buyTax:q.buyTax??null,sellTax:q.sellTax??null,screen:report,
   message:report?.status==='restricted'?'A token control or holder restriction blocks paper entry.':
    proof.lossPct>4?'Round-trip loss exceeds the paper limit.':'Both directions measured at the same pool for paper research.',
   limitations:'Read-only pool model. Transfer restrictions, actual fees and future sellability can differ. No wallet transaction was signed or sent.'};
 }
 async function simulation(p){
  const id=exact(p);
  if(!id)return unavailable({},'An exact chain, token and pool are required.','unsupported');
  const k=key(id),hit=cache.get(k),at=now(),internal=p.sniperScan===true||p.sniperRefresh===true;
  if(pending.has(k))return pending.get(k);
  if(hit&&fresh(hit.receivedAt,at,p.sniperRefresh===true?20000:44000)&&
   !(p.sniperRefresh===true&&p.requiredUnits>hit.capacityUnits))return hit;
  while(usage.length&&at-usage[0].at>=60000)usage.shift();
  if(active>=5||usage.length>=36||!internal&&(publicActive>=2||usage.filter(x=>!x.internal).length>=6))
   return unavailable(id,'Pool check busy. Retry shortly.');
  usage.push({at,internal});active++;if(!internal)publicActive++;
  const job=collect(id,p,hit).catch(()=>unavailable(id,'Pool or token check unavailable. No paper fill.')).then(data=>{
   // Preserve an observed restriction if a less informative refresh arrives.
   if(hit?.screen?.status==='restricted'&&fresh(hit.screen.at,now(),300000)&&
    (data.screen?.status!=='measured'||data.screen.at<=hit.screen.at))
    return remember(k,{...unavailable(id,'An earlier restriction still needs a fresh review.'),screen:hit.screen});
   return remember(k,data);
  });
  pending.set(k,job);
  try{return await job;}finally{pending.delete(k);active--;if(!internal)publicActive--;}
 }
 return {simulation,local};
}
