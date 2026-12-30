import {quoteKind} from './axo-paper-pool.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Market from './axo-market-intel.cjs';
import Risk from './axo-risk-policy.cjs';
import Assets from './axo-stablecoins.cjs';
import {CHAIN_NAMES,isLaunchCurveDex} from './axo-chain-api.mjs';
import {mediaUrl} from './axo-media.mjs';

const SAMPLE_PER_CHAIN=36;
const finite=value=>Number.isFinite(value)?value:null;
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const text=(value,length)=>typeof value==='string'?value.slice(0,length):null;
const validQuote=(p,at)=>p.observationStatus!=='stale'&&Desk.fresh(p.seenAt,at)&&p.price>0;
const sameToken=(p,d)=>p.chain===d?.chain&&Risk.eq(p.address,d.address,p.chain);
const samePool=(p,d)=>sameToken(p,d)&&Risk.eq(p.pair,d.pool||d.pair,p.chain);
const windows=['m5','h1','h6','h24'];

function projectRow(p){
 const id=Stream.exact({chain:p.chain,address:p.address,pool:p.pair||p.pool},true);
 const {chain,address,pool}=id;
 const provider=text(p.provider,60);
 const url=provider==='GeckoTerminal'
  ?'https://www.geckoterminal.com/'+chain+'/pools/'+pool
  :'https://dexscreener.com/'+chain+'/'+pool;
 return {
  id:chain+':'+pool,chain,address,pair:pool,name:text(p.name,100)||'Unknown token',symbol:text(p.symbol,40)||'',
  imageUrl:mediaUrl(p.imageUrl),bannerUrl:mediaUrl(p.bannerUrl),provider,url,dex:text(p.dex,45),quote:text(p.quote,24),
  seenAt:finite(p.seenAt),createdAt:finite(p.createdAt),observationStatus:p.observationStatus==='stale'?'stale':'available',
  price:finite(p.price),liquidity:finite(p.liquidity),activeLiquidity:finite(p.activeLiquidity),marketCap:finite(p.marketCap),fdv:finite(p.fdv),
  volume5:finite(p.volume5),volume1:finite(p.volume1),volume6:finite(p.volume6),volume24:finite(p.volume24),
  change1:finite(p.changes?.h1??p.change1),change24:finite(p.changes?.h24??p.change24),
  changes:Object.fromEntries(windows.map(window=>[window,finite(p.changes?.[window]??(window==='h1'?p.change1:window==='h24'?p.change24:null))])),
  transactions:Object.fromEntries(windows.map(window=>[window,{buys:count(p.transactions?.[window]?.buys),sells:count(p.transactions?.[window]?.sells)}]))
 };
}

function evidenceRow(raw,project,{getRisk,getSimulation,getProgression,promotionReader},at){
 const check=getRisk(project);
 const simulation=getSimulation(project);
 let risk=Risk.evaluate(project,check,at);
 const sniper=Risk.sniper(project,check,at);
 const promo=promotionReader?.local(project);
 const promotion=raw.boosts>0||raw.promoted===true||promo?.status==='promoted'?'promoted':
  promo?.status==='clear'||raw.boosts===0?'clear':'unknown';
 const currentSimulation=samePool(project,simulation)&&Desk.fresh(simulation.receivedAt,at);
 if(samePool(project,simulation))sniper.simulationAt=finite(simulation.receivedAt);
 if(currentSimulation&&simulation.isHoneypot===true){
  risk={...risk,excluded:true,status:'excluded',label:'Sell restriction reported',observedAt:simulation.receivedAt,source:simulation.source};
 }
 const progression=getProgression(raw);
 const brief=Market.brief({...raw,...project,progression},{risk,now:at});
 const marketFresh=brief.quality.status==='current';
 const holderAt=sameToken(project,check)&&check.source==='GoPlus'&&check.status==='available'&&Desk.fresh(check.receivedAt,at)?check.receivedAt:null;
 const top=holderAt?check.concentration:null;
 const concentration=top&&Number.isFinite(top.share)&&top.share>=0&&top.share<=1&&count(top.addresses)>0
  ?{share:top.share,addresses:top.addresses}:null;
 const ageKnown=Desk.fresh(project.createdAt,at,3650*86400000);
 const pace=marketFresh&&ageKnown&&project.seenAt-project.createdAt>=3600000?brief.metrics.pace5toPrior55:null;
 const progress=brief.progression;
 const origin=raw.originEvidence;
 const knownOrigin=sameToken(project,origin)&&origin.kind==='launchpad'&&Desk.fresh(origin.observedAt,at,3650*86400000);
 return {
  project,quality:brief.quality.status,promoted:raw.boosts>0,promotion,
  promotionAt:promo?.at??(promotion==='unknown'?null:project.seenAt),promotionSource:promo?.source??(promotion==='unknown'?null:project.provider),
  risk:{status:risk.status,excluded:risk.excluded,fresh:risk.fresh,label:risk.label,observedAt:risk.observedAt,source:risk.source,
   reasons:risk.reasons.slice(0,5).map(r=>r.label),sniper},
  execution:simulation?.kind===quoteKind&&simulation.paperOnly===true?
   (samePool(project,simulation)&&simulation.status==='quoted'
    ?{...simulation,status:'paper-quoted',exact:true,at:simulation.receivedAt}
    :{kind:quoteKind,status:'unavailable',message:simulation.message,paperOnly:true}):currentSimulation
   ?{status:simulation.isHoneypot===true?'restriction':simulation.simulationSuccess===true&&simulation.isHoneypot===false?'simulated':'inconclusive',at:simulation.receivedAt,source:simulation.source,
     exact:simulation.status==='available'&&simulation.source==='Honeypot.is'&&simulation.simulationSuccess===true&&simulation.isHoneypot===false,
     buyTax:Number.isFinite(simulation.buyTax)?Math.max(simulation.buyTax,sniper.buyTax??0):null,
     sellTax:Number.isFinite(simulation.sellTax)?Math.max(simulation.sellTax,sniper.sellTax??0):null,
     buyGas:simulation.buyGas??null,sellGas:simulation.sellGas??null}
   :null,
  activity:{
   pace:finite(pace),trades5:marketFresh?count(brief.metrics.transactions5):null,
   unique5:marketFresh?count(raw.participants?.m5?.unique):null,
   unique1:marketFresh?count(raw.participants?.h1?.unique):null,
   buyers5:marketFresh?count(raw.participants?.m5?.buyers):null,
   buyers1:marketFresh?count(raw.participants?.h1?.buyers):null,
   sellers5:marketFresh?count(raw.participants?.m5?.sellers):null,
   liquidityChange:finite(progress?.liquidityPct),baselineAt:progress?.from??null,
   sustained:progress?.sustained===true,
   holderDelta:finite(progress?.holderDelta),holderFrom:finite(progress?.holderFrom),holderAt:finite(progress?.holderTo)
  },
  holders:holderAt?{count:count(check.holderCount),concentration,at:holderAt,
   trends:{h1:check.holderTrends?.h1??null,h24:check.holderTrends?.h24??null}}:null,
  origin:knownOrigin?text(origin.name,60):null,
  cautions:brief.cautions.slice(0,4)
 };
}

function representative(rows,at){
 const tokens=new Map();
 for(const raw of rows){
  if(!raw||!Desk.CHAIN_IDS.includes(raw.chain)||raw.curve||isLaunchCurveDex(raw.dex)||!Assets.isSuggestedProject(raw)||!Desk.fresh(raw.seenAt,at,900000))continue;
  if(!(raw.liquidity>0))continue;
  let project;
  try{project=projectRow(raw);}catch{continue;}
  const key=Desk.tokenKey(project),old=tokens.get(key);
  const usable=validQuote(project,at)&&Market.quality(raw,at).status==='current';
  if(!old||(usable&&!old.usable)||(usable===old.usable&&(
   project.liquidity>old.project.liquidity||project.liquidity===old.project.liquidity&&project.seenAt>old.project.seenAt
  ))){
   tokens.set(key,{raw,project,usable});
  }
 }
 return [...tokens.values()];
}

function clippedSample(rows,at){
 const rankedModes=['momentum','new','rebound','active'];
 const groups=rankedModes.map(mode=>Desk.order(rows.filter(row=>Desk.qualifies(row,mode,at)),mode));
 groups.push([...rows].sort((a,b)=>b.project.seenAt-a.project.seenAt));
 const included=new Map();
 while(included.size<SAMPLE_PER_CHAIN&&groups.some(g=>g.length)){
  for(const group of groups){
   const row=group.shift();
   if(row&&included.size<SAMPLE_PER_CHAIN)included.set(Desk.poolKey(row.project),row);
  }
 }
 return [...included.values()];
}

function coverage(chain,rows,getChain,getHead,at){
 const d=getChain(chain)||{};
 const current=rows.filter(r=>r.quality==='current'&&Desk.fresh(r.project.seenAt,at));
 const sources=(d.sources||[]).slice(0,8).map(s=>({
  id:text(s.id,35),provider:text(s.provider,70),at:finite(s.fetchedAt),returned:count(s.returned),
  status:s.status==='available'&&!Desk.fresh(s.fetchedAt,at)?'stale':s.status,
  ...(s.id==='alchemy-new'&&Number.isInteger(s.httpStatus)?{httpStatus:s.httpStatus}:{})
 }));
 const time=finite(d.dex?.receivedAt);
 const volumeFresh=['live','available'].includes(d.dex?.status)&&Desk.fresh(time,at,900000);
 const head=getHead(chain);
 return {
  chain,name:CHAIN_NAMES[chain],current:current.length,
  withActivity:current.filter(r=>r.activity.trades5!==null).length,
  withUnique:current.filter(r=>r.activity.unique5!==null).length,
  screened:current.filter(r=>r.risk.status==='screened').length,
  observedAt:current.length?Math.max(...current.map(r=>r.project.seenAt)):null,
  state:!current.length?'no-current-sample':d.status==='available'&&sources.every(s=>s.status==='available'||s.status==='not_configured')?'current':'partial',
  volume:volumeFresh?{usd:finite(d.dex.data?.volume),change24:finite(d.dex.data?.change),at:time,source:text(d.dex.source,60)}:null,
  head:head?.status==='available'&&Desk.fresh(head.observedAt,at,600000)?head:null,
  alchemyRpc:head?.alchemyStatus??null,
  sources
 };
}

export function createTradingDesk({
 getPools,getChain=()=>null,getRisk=()=>null,getSimulation=()=>null,getProgression=()=>null,promotionReader=null,
 getMarkets=()=>null,getChanges=()=>[],getHead=()=>null,getContract=null,signalBook=null,traderLab=null,trackedReader=null,getHatchery=null,getArt=()=>({}),now=Date.now
}){
 let cached,scored;
 function marketSample(){
  const at=now();
  if(cached&&Desk.fresh(cached.asOf,at,15000))return cached;
  const rows=representative(getPools(),at).map(({raw,project})=>{
   const art=getArt(project);
   project.imageUrl||=mediaUrl(art.imageUrl);
   project.bannerUrl||=mediaUrl(art.bannerUrl);
   const row=evidenceRow(raw,project,{getRisk,getSimulation,getProgression,promotionReader},at);
   row.points=signalBook?.trend?.(project)||[];
   row.activity.prior=signalBook?.priorActivity?.(project)??null;
   return row;
  });
  const networkRows=Desk.CHAIN_IDS.map(chain=>rows.filter(row=>row.project.chain===chain));
  const market=getMarkets(),btc=market?.data?.find(p=>p.id==='bitcoin'||p.symbol==='btc');
  const btcAt=Date.parse(btc?.sourceTime);
  const cutoff=900000;
  const todaysChanges=getChanges().filter(e=>e?.kind==='project'&&Desk.CHAIN_IDS.includes(e.chain)&&Desk.fresh(e.toAt,at,86400000))
   .slice(0,30).flatMap(e=>{
    try{
     const identity=Stream.exact({chain:e.chain,address:e.address,pool:e.pool},true);
     return [{...identity,metric:text(e.metric,20),symbol:text(e.symbol,40),change:finite(e.change),toAt:e.toAt}];
    }catch{return [];}
   });
  const sampleRows=networkRows.flatMap(group=>clippedSample(group,at));
  for(const row of sampleRows)row.entry=signalBook?.cardConviction?.(row)??null;
  cached={
   asOf:at,rows:sampleRows,
   chains:Desk.CHAIN_IDS.map((chain,i)=>coverage(chain,networkRows[i],getChain,getHead,at)),
   bitcoin:Desk.fresh(market?.receivedAt,at,cutoff)&&Desk.fresh(btcAt,at,cutoff)&&['live','available'].includes(market.status)
    ?{price:finite(btc.price),change24:finite(btc.change),at:btcAt,source:text(market.source,60)}:null,
   changes:todaysChanges,
   limits:{rowsPerChain:SAMPLE_PER_CHAIN,marketMaxAge:Desk.MARKET_MAX_AGE}
  };
  return cached;
 }
 function snapshot({refresh=false}={}){
  if(refresh)cached=null;
  const sample=marketSample();
  if(!signalBook)return traderLab?{...sample,trader:traderLab.view()}:sample;
  const at=now();
  if(scored?.sample!==sample||!Desk.fresh(scored.book.asOf,at,5000)||scored.book.live.some(s=>s.expiresAt<=at)){
   scored={sample,book:signalBook.view(sample)};
  }
  return {...sample,signals:scored.book,...(traderLab?{trader:traderLab.view()}:{}),...(getHatchery?{hatchery:getHatchery()}: {})};
 }
 function followPools(pools,tracked,at){
  const followups=[];
  if(tracked.size)for(const raw of pools){
   if(!raw||!tracked.has(Desk.poolKey(raw))||raw.curve||isLaunchCurveDex(raw.dex))continue;
   let project;
   try{project=projectRow(raw);}catch{continue;}
   followups.push(evidenceRow(raw,project,{getRisk,getSimulation,getProgression,promotionReader},at));
  }
  return followups;
 }
 function trackedMarkets(){
  const active=traderLab?.tracked()||[],study=traderLab?.researchTargets?.()||[];
  const markets=new Map();
  for(const p of [...active,...study]){
   const k=Desk.poolKey(p)+'|'+p.provider;
   if(!markets.has(k))markets.set(k,p);
  }
  return [...markets.values()];
 }
 async function monitor(){
  if(!traderLab)return;
  const active=trackedMarkets();
  // Warm pending orders too. This runs on the monitor clock, never on a
  // page request, and the broad signal scan never waits for a network read.
  if(trackedReader&&active.length)await trackedReader.refresh(active);
  const held=traderLab.tracked(true);
  if(held.length)await traderLab.monitor(followPools([...getPools(),...(trackedReader?.current(held)||[])],new Set(held.map(Desk.poolKey)),now()));
 }
 async function scan(){
  if(!signalBook&&!traderLab)return;
  cached=null;
  const sample=marketSample();
  // Follow exact pools even after they roll out of the public, bounded shortlist.
  const pools=getPools(),tracked=trackedMarkets();
  const followups=followPools([...pools,...(trackedReader?.current(tracked)||[])],new Set(tracked.map(Desk.poolKey)),sample.asOf);
  await Promise.all([signalBook?.observe(sample,pools),traderLab?.observe(sample,followups)]);
  if(promotionReader&&traderLab)void promotionReader.refresh(traderLab.researchTargets?.()||traderLab.tracked(),sample.rows).catch(()=>{});
  scored=null;
 }
 function rotationContext(chain=null){
  if(chain&&!Desk.CHAIN_IDS.includes(chain))return null;
  const {rows,signals,hatchery}=snapshot(),at=now();
  const windows=Object.entries(Desk.ROTATION_WINDOWS).map(([window,{label,prior}])=>{
   const sample=Desk.rotation(rows,at,window).chains.filter(row=>!chain||row.chain===chain);
   return {label,prior,chains:sample.map(({drivers,...reading})=>({...reading,drivers:drivers.map(({project:p,delta,recent,pace})=>({
    symbol:p.symbol,address:p.address,pool:p.pair,provider:p.provider,observedAt:p.seenAt,volumeUsd:recent,volumeVsPrecedingRateUsd:delta,pace
   }))}))};
  });
  const last=Math.max(0,...windows.flatMap(window=>window.chains.map(c=>c.newestAt??0)));
  return {id:'chain-rotation',source:'Trading Desk exact-pool observations',receivedAt:last||null,
   status:last?'Current bounded sample':'No comparable current pools',
   limitations:'One representative pool per token. Pace is the median of comparable pool turnover rates. Broadening needs both faster pace and more pools with rising prices. Concentrated means one pool accounts for at least half the recent turnover. Use comparable and pools as the coverage counts. Volume measures trading activity. Do not infer net flows or claim that the sample covers the chain.',
   data:{asOf:at,rules:Desk.ROTATION_RULES,windows,...(hatchery&&(!chain||hatchery.projects.some(p=>p.chain===chain))?{
    crew:{source:hatchery.source,at:hatchery.at,status:Desk.fresh(hatchery.at,at,900000)?hatchery.status:'dated',
     epoch:hatchery.epoch,projects:hatchery.projects.filter(p=>!chain||p.chain===chain).slice(0,5).map(p=>({chain:p.chain,address:p.address,
      qualified:p.qualified,remaining:p.remaining,heat:p.heat,ratingAt:p.ratingAt,expiresAt:p.expiresAt})),
     scope:'Community attention only. Verify review eligibility in Hatchery. Never infer safety or returns from votes.'}
   }:{}),...(signals?{
    watchMethod:'Public research watches. Conviction measures current evidence out of 100. Profit rates measure matching chain, pattern and score-band outcomes after modeled costs. Missing rates mean insufficient observations. Never give these as probabilities or guaranteed returns.',
    watches:Desk.rankedSignals(signals,chain,1,at).slice(0,3).map(s=>({
     chain:s.chain,address:s.address,pool:s.pool,pattern:s.pattern,stage:s.stage,conviction:s.conviction,
     observedAt:s.observedAt,source:s.provider,firstPrice:s.reference,invalidationBelow:s.floor,
     nextChecks:s.blockers.slice(0,2),oneHourHistory:s.stats[1],sixHourHistory:s.stats[6],costBpsEachSide:signals.costBps,
     paperReturnNowPct:s.netNow,breakEven:s.breakEven,issuedAt:s.issuedAt,expiresAt:s.expiresAt
    }))
   }:{})}};
 }
 async function handle(req,res,url){
  const contract=url.pathname==='/api/trading-desk/contract';
  if(!contract&&url.pathname!=='/api/trading-desk')return false;
  let status=200,value;
  if(req.method!=='GET'){status=405;value={error:'GET required'};}
  else if(!contract)value=snapshot();
  else{
   let identity;
   try{identity=Stream.exact(Object.fromEntries(url.searchParams),true);}catch{}
   if(!identity){status=400;value={error:'Exact chain, token and pool required.'};}
   else if(!snapshot().rows.some(row=>Desk.poolKey(row.project)===Desk.poolKey(identity))){
    status=404;value={error:'This pool is outside the current Desk sample.'};
   }else{
    const evidence=await Promise.resolve().then(()=>getContract?.(identity)).catch(()=>null);
    value={identity,evidence:evidence||{status:'unavailable'}};
   }
  }
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff',...(status===405?{Allow:'GET'}:{})});
  res.end(JSON.stringify(value));
  return true;
 }
 function sentinelRows(tracked=[],tokens=[]){
  const sample=snapshot(),byKey=new Map(sample.rows.map(row=>[Desk.poolKey(row.project),row]));
  const missing=new Set(tokens);
  for(const r of sample.rows)missing.delete(Desk.tokenKey(r.project));
  if(missing.size){
   const candidates=getPools().filter(p=>p&&missing.has(Desk.tokenKey(p)));
   for(const {raw,project} of representative(candidates,now())){
    byKey.set(Desk.poolKey(project),evidenceRow(raw,project,{getRisk,getSimulation,getProgression,promotionReader},now()));
   }
  }
  const extra=new Set(tracked.map(Desk.poolKey).filter(key=>!byKey.has(key)));
  if(extra.size)for(const r of followPools(getPools(),extra,now())){
   const k=Desk.poolKey(r.project);
   if(!byKey.has(k)||byKey.get(k).project.seenAt<r.project.seenAt)byKey.set(k,r);
  }
  return [...byKey.values()];
 }
 return {snapshot,rotationContext,scan,monitor,handle,sentinelRows};
}
