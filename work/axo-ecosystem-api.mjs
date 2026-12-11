import Crew from './axo-hatchery-networks.cjs';
import {publicSources} from './axo-source-cache.mjs';
import fs from 'node:fs/promises';
import {normalizePair,numberOrNull as num} from './axo-project-model.mjs';
import {AXO} from './axo-identity.mjs';
import Market from './axo-market-intel.cjs';
export {AXO} from './axo-identity.mjs';
import {BASED_URLS,basedRequest,normalizeBased} from './axo-based-market.mjs';
import {geckoPublic} from './axo-public-json.mjs';
import {axoGeckoHolders,reconcileAxoHeader,selectedCatalogFallback} from './axo-header-sources.mjs';
import {createRewardSelectionReader,currentRewardCatalog} from './axo-reward-selection.mjs';
export const AXO_URLS={...BASED_URLS,config:'https://www.axo.vision/api/app-config',status:'https://www.axo.vision/api/rewards/status',overview:'https://www.axo.vision/api/rewards/overview',catalog:'https://www.axo.vision/api/rewards/catalog',epochs:'https://www.axo.vision/api/hatchery/epoch-index?limit=24',pet:'https://www.axo.vision/api/axo-pet/overview',community:'https://axo.pet/api/hatchery/dashboard?epochs=8',rpc:'https://rpc.mainnet.chain.robinhood.com',dex:'https://api.dexscreener.com/token-pairs/v1/robinhood/'+AXO.address,holders:AXO.explorer+'/api/v2/tokens/'+AXO.address};
const eq=(a,b)=>typeof a==='string'&&a.toLowerCase()===b.toLowerCase(),address=a=>typeof a==='string'&&/^0x[a-fA-F0-9]{40}$/.test(a),pool=a=>typeof a==='string'&&/^0x(?:[a-fA-F0-9]{40}|[a-fA-F0-9]{64})$/.test(a),txt=(s,max=100)=>typeof s==='string'?s.slice(0,max):null,time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
const count=v=>Number.isSafeInteger(num(v))&&num(v)>=0?num(v):null,bounded=(v,min=0,max=100)=>{const n=num(v);return n!==null&&n>=min&&n<=max?n:null};
export function rawUnits(raw,decimals){if(typeof raw!=='string'||!/^\d{1,90}$/.test(raw)||!Number.isInteger(decimals)||decimals<0||decimals>36)return null;const value=raw.padStart(decimals+1,'0');return decimals?(value.slice(0,-decimals)+'.'+value.slice(-decimals)).replace(/\.?0+$/,''):value}
export function verifyAxoConfig(d){return d?.chain?.id===4663&&eq(d.token?.address,AXO.address)&&eq(d.token?.poolId,AXO.pool)&&d.token?.decimals===18}
export function normalizeCommunity(board){
 const result=new Map(),seen=new Set();let rejected=0;const receipts=Array.isArray(board?.intel?.receipts)?board.intel.receipts.slice(0,200):[];
 for(const r of receipts){
  const e=r?.evidence||{},ids=[r?.chainId,r?.token?.chainId,e.chainId].filter(v=>v!=null);
  const chain=Crew.resolve({chain:r?.chain??r?.token?.chain,chainId:ids[0]},e.contractAuthoritativeSource==='ROBINHOOD_RPC_ETH_GETCODE'?'robinhood':null);
  if(!r?.token||ids.some(id=>String(id)!==String(ids[0]))||r.token.chain&&r.token.chain!==chain||
   !(chain?Crew.exact(chain,r.token.address):address(r.token.address))||typeof r.contributionId!=='string'||seen.has(r.contributionId)){rejected++;continue}
  seen.add(r.contributionId);
  const addr=chain==='solana'?r.token.address:r.token.address.toLowerCase(),key=(chain||'unknown')+':'+addr,at=time(r.submittedAt),checked=time(e.checkedAt),proof=chain==='robinhood'&&e.contractStatus==='DEPLOYED_CONTRACT'&&count(e.blockNumber)!==null;
  const previous=result.get(key),latest=!previous||at!==null&&(previous.lastSubmittedAt===null||at>previous.lastSubmittedAt);
  const p=previous||{key,chain,chainId:Crew.networks[chain]?.id??null,address:addr,name:txt(r.token.name)||'Community contract',symbol:txt(r.token.symbol,40)||'Unknown',firstSubmittedAt:at,lastSubmittedAt:at,receiptCount:0,epochIds:[],proof:null,market:null,marketStatus:'Not fetched'};p.receiptCount++;
  if(at!==null){p.firstSubmittedAt=p.firstSubmittedAt===null?at:Math.min(at,p.firstSubmittedAt);p.lastSubmittedAt=p.lastSubmittedAt===null?at:Math.max(at,p.lastSubmittedAt)}
  if(latest){const heat=r.project?.heat||{},fidelity=r.project?.fidelity||{};p.status=txt(r.project?.status||r.status)||'Unknown';p.contributors=count(r.project?.contributors);p.qualifiedContributors=count(r.project?.qualifiedContributors);p.heat=bounded(heat.score);p.heatLabel=txt(heat.label,40);p.heatRecent24h=count(heat.recent24h);p.heatSupportPct=bounded(heat.supportPct);p.heatNote=txt(heat.note,220);p.fidelity=bounded(fidelity.score);p.fidelityLabel=txt(fidelity.label,40);p.fidelityAgreementPct=bounded(fidelity.agreementPct);p.fidelityQualifiedPct=bounded(fidelity.qualifiedPct);p.fidelityNote=txt(fidelity.note,220);p.ratingObservedAt=at}
  if(proof&&(!p.proof||checked>p.proof.checkedAt))p.proof={source:'Hatchery relay of Robinhood RPC bytecode',blockNumber:e.blockNumber,checkedAt:checked,status:'Provider-observed deployed contract'};
  const epoch=txt(r.epochId||r.epoch?.id,40);if(epoch&&/^AXO-\d{4}-W\d{2}$/.test(epoch)&&!p.epochIds.includes(epoch))p.epochIds.push(epoch);
  result.set(key,p);
 }
 const queue=Array.isArray(board?.intel?.projects)?board.intel.projects.slice(0,200):[];let rejectedProjects=0;
 for(const q of queue){
  const chain=Crew.resolve(q,'robinhood'),identity=Crew.exact(chain,q?.address);
  if(!identity||typeof q.id!=='string'){rejectedProjects++;continue}
  const addr=identity.address,key=chain+':'+addr,previous=result.get(key),expiresAt=time(q.expiresAt),remaining=count(q.timeRemainingMs);const p=previous||{key,chain,chainId:Crew.networks[chain].id,address:addr,name:txt(q.name)||'Community project',symbol:txt(q.symbol,40)||'PROJECT',firstSubmittedAt:null,lastSubmittedAt:null,receiptCount:0,epochIds:[],proof:null,market:null,marketStatus:'Not fetched'};
  p.currentProject=true;p.projectId=q.id;p.name=txt(q.name)||p.name;p.symbol=txt(q.symbol,40)||p.symbol;p.status=txt(q.status)||p.status||'FORMING';p.accepting=q.accepting===true;p.expiresAt=expiresAt;p.timeRemainingMs=remaining;p.contributors=count(q.contributors);p.qualifiedContributors=count(q.qualifiedContributors);p.remainingQualifiedReviewers=count(q.remainingQualifiedReviewers);p.evidenceReceipts=count(q.evidenceReceipts);p.nominations=count(q.nominations);p.consensusVerdict=txt(q.consensusVerdict,40);p.safetyLabel=txt(q.safety?.label,80);p.safetyStale=q.safety?.stale===true;p.safetyCheckedAt=time(q.safety?.checkedAt);result.set(key,p)}
 const projects=[...result.values()].sort((a,b)=>Number(b.currentProject)-Number(a.currentProject)||Number(b.accepting)-Number(a.accepting)||(b.lastSubmittedAt||0)-(a.lastSubmittedAt||0)).slice(0,80),currentProjects=projects.filter(p=>p.currentProject);
 return {projects,currentProjects,activeProjects:currentProjects.filter(p=>p.accepting).length,returnedReceipts:receipts.length,deduplicatedReceipts:seen.size,rejected,rejectedProjects,totalPublicContracts:count(board?.intel?.overall?.uniqueContracts),totalPublicReceipts:count(board?.intel?.overall?.contractReceipts),observedAt:time(board?.generatedAt),note:'Current projects come from the public Hatchery queue; receipt history is a bounded public window. Earliest returned receipt is not necessarily discovery time. Heat measures recent community attention; fidelity measures agreement and qualified participation. Neither is quality, safety or investment verification.'};
}
// Keep native eligibility, XP receipts and wallet identity out of the public desk.
export function hatcheryDeskSnapshot(board,source,now=Date.now()){
 const at=time(board?.generatedAt);
 if(board?.protocol?.chainId!==AXO.chainId||!Array.isArray(board?.intel?.projects)||!at||at>now)return null;
 const {currentProjects}=normalizeCommunity(board);
 const epoch=board.currentEpoch,vault=board.rewardVault,summary=board.intel.summary;
 const vaultVerified=eq(vault?.address,AXO.vault)&&(vault.chainId==null||vault.chainId===AXO.chainId);
 const publicEpoch=/^AXO-\d{4}-W\d{2}$/.test(epoch?.id)?{
  id:epoch.id,status:txt(epoch.status,50),endsAt:time(epoch.freezesAt),
  participants:count(epoch.participants),xp:count(epoch.verifiedXp),
  poolStatus:vaultVerified?txt(epoch.rewardPool?.status,50):null,
  claimsEnabled:vaultVerified&&typeof vault.claimsEnabled==='boolean'?vault.claimsEnabled:null
 }:null;
 const projects=currentProjects.map(p=>({
  chain:p.chain,address:p.address,name:p.name,symbol:p.symbol,status:p.status,
  officialPool:p.chain==='robinhood'&&eq(p.address,AXO.address)?AXO.pool:null,
  accepting:p.accepting,expiresAt:p.expiresAt,timeRemainingMs:p.timeRemainingMs,
  qualified:p.qualifiedContributors,remaining:p.remainingQualifiedReviewers,
  receiptCount:p.receiptCount,heat:p.heat??null,fidelity:p.fidelity??null,ratingAt:p.ratingObservedAt??null
 }));
 return {at,source:'axo.pet',status:source?.status==='available'&&now-at<=900000?'available':'dated',
  epoch:publicEpoch,calls:count(summary?.structuredAlphaCalls),scored:count(summary?.scoredAlphaCalls),projects};
}
export function normalizeEcosystem(input,now=Date.now()){
 const sources=input.sources||[],get=k=>input[k]?.data??null,config=get('config'),valid=verifyAxoConfig(config),gaps=[];
 function exact(k){const d=get(k);if(!d)return null;const ch=d.chain?.id??d.token?.chainId;if(ch!==4663||!eq(d.token?.address,AXO.address)){gaps.push(k+': rejected identity mismatch');return null}if(k==='overview'&&!eq(d.contracts?.poolId,AXO.pool)){gaps.push('Overview: rejected pool mismatch');return null}return d}
 const status=valid?exact('status'):null,overview=valid?exact('overview'):null,catalog=valid?exact('catalog'):null;
 if(!valid)gaps.push('Current official app configuration is unavailable or mismatched. Token-specific data is withheld.');
 const pet=get('pet')?.identity?.chainId===4663?get('pet'):null,board=get('community')?.protocol?.chainId===4663?get('community'):null,index=get('epochs')?.schema==='AXO_HATCHERY_EPOCH_INDEX_V1'?get('epochs'):null;
 const rpc=get('rpc'),rpcValue=id=>Array.isArray(rpc)?rpc.find(r=>r.id===id)?.result:null;let chainRead=null;try{if(rpcValue(1)==='0x1237'&&Number(BigInt(rpcValue(3)))===18)chainRead={chainId:4663,block:Number(BigInt(rpcValue(2))),decimals:18,totalSupply:rawUnits(BigInt(rpcValue(4)).toString(),18),observedAt:input.rpc?.at||null}}catch{}
 const pairs=valid&&Array.isArray(get('dex'))?get('dex'):[],match=pairs.find(p=>p.chainId==='robinhood'&&eq(p.baseToken?.address,AXO.address)&&eq(p.pairAddress,AXO.pool)),dexMarket=match?normalizePair(match,input.dex.at):null,based=normalizeBased(input,now),market=valid?(based.market||dexMarket):null;
 for(const source of sources){if(source.id==='basedPair')source.observedAt=based.market?.priceObservedAt??null;if(source.id==='basedInsights')source.observedAt=based.market?.windowObservedAt??null;if(source.id.startsWith('based')&&source.observedAt&&now-source.observedAt>900000)source.status='stale'}
 gaps.push(...based.gaps);
 if(!market)gaps.push('No verified exact AXO V4 pool market is available from Based.bid or DEXScreener. Price, volume and momentum remain unknown.');
 const holderSource=get('holders'),holderValid=valid&&eq(holderSource?.address,AXO.address)&&Number(holderSource?.decimals)===18,holders=holderValid?count(holderSource.holders_count):null;
 const history=(Array.isArray(overview?.hourly?.history)?overview.hourly.history:[]).map(h=>({at:time(h.sourceObservedAt||h.capturedAt||h.hourAt),price:num(h.priceUsd),holders:count(h.holderCount),volume24:num(h.volume24hUsd),eligible:count(h.eligibleHolderCount)})).filter(h=>h.at!==null&&h.at<=now).sort((a,b)=>a.at-b.at).filter((h,i,a)=>!i||h.at!==a[i-1].at).slice(-168);
 const holderHistory=history.filter(h=>h.holders!==null),historicalChange=holderHistory.length>1?{change:holderHistory.at(-1).holders-holderHistory[0].holders,from:holderHistory[0].at,to:holderHistory.at(-1).at}:null;
 const rewards=overview?.rewards,assets=(Array.isArray(rewards?.assets)?rewards.assets:[]).filter(a=>address(a.address)).slice(0,20).map(a=>({address:a.address.toLowerCase(),symbol:txt(a.symbol,30)||'Unknown',decimals:Number.isInteger(a.decimals)?a.decimals:null,distributed:rawUnits(a.totalDistributedRaw,a.decimals),balance:rawUnits(a.trackerBalanceRaw,a.decimals),currentMarkUsd:num(a.totalDistributedUsd),priceAt:time(a.currentPriceObservedAt)}));
 const catalogAt=time(catalog?.observedAt),catalogCurrent=catalog?.status==='LIVE'&&catalogAt!==null&&catalogAt<=now&&now-catalogAt<=900000;
 const selected=(catalogCurrent&&Array.isArray(catalog?.rewards?.assets)?catalog.rewards.assets:[]).filter(a=>address(a.address)).slice(0,10).map(a=>({address:a.address.toLowerCase(),symbol:txt(a.symbol,30),weightBps:num(a.weightBps),logo:txt(a.logoUrl||a.logo,400)}));
 const eventComplete=rewards?.eventHistoryComplete===true&&rewards?.eventHistoryStatus==='LIVE';
 // Paid totals intentionally remain unknown: tracker distribution accounting is not withdrawal receipts.
 const distribution=catalogCurrent?catalog.rewards?.distribution:status?.activation?.distribution;const prog=status?.activation?.distributionProgress;const cycle={mode:['ALL AT ONCE','ROTATING'].includes(distribution?.label)?distribution.label:null,progress:num(prog?.progressPct)!==null&&num(prog.progressPct)>=0&&num(prog.progressPct)<=100?num(prog.progressPct):null,observedAt:time(status?.observedAt)};
 const rewardData={assets,selected,cycle,catalogStatus:catalogCurrent?'available':catalog?'stale':'unavailable',eligibleHolders:count(rewards?.eligibleHolders),minimumAxo:rawUnits(rewards?.minimumBalanceRaw,18),observedAt:time(overview?.observedAt),catalogAt:time(catalog?.observedAt),selectionSource:catalogCurrent?txt(catalog.source):null,selectionEvidence:catalogCurrent&&catalog.source==='ROBINHOOD_EXACT_POOL_CONTRACT'?{blockNumber:count(catalog.evidence?.blockNumber),blockHash:txt(catalog.evidence?.blockHash,66),poolId:txt(catalog.evidence?.poolId,66),hook:txt(catalog.evidence?.hook,42),codeHash:txt(catalog.evidence?.codeHash,66)}:null,eventHistoryStatus:txt(rewards?.eventHistoryStatus)||'Unavailable',eventHistoryComplete:eventComplete,paidTotals:null,paymentCount:null,distributionCount:eventComplete?count(rewards?.distributionCount):null,markTotalUsd:assets.length&&assets.every(a=>a.currentMarkUsd!==null)?assets.reduce((n,a)=>n+a.currentMarkUsd,0):null,note:'Official relay of lifetime tracker accounting; distribution is not proof of holder withdrawal. Paid totals and payments are unverified. Current USD marks are not payout-time value or realized profit.'};
 const fee=overview?.feeEngine,feeData=fee?{status:txt(fee.status),observedAt:time(overview.observedAt),buyBps:num(fee.hookBuyBps),sellBps:num(fee.hookSellBps),rewardBps:num(fee.rewardEffectiveBuyBps),poolKeyBps:num(status?.pool?.fee)===null?null:status.pool.fee/100,routes:(Array.isArray(fee.customRoutes)?fee.customRoutes:[]).slice(0,6).map(r=>({label:txt(r.label),address:address(r.wallet)?r.wallet.toLowerCase():null,bps:num(r.effectiveBuyBps)})),pendingEth:rawUnits(fee.pendingRaw,18),thresholdEth:rawUnits(fee.thresholdRaw,18),progress:num(fee.progressPct)}:null;
 const detail=get('epochDetail'),detailValid=detail?.contract?.chainId===4663&&eq(detail.contract.address,AXO.vault);
 const epochs=(Array.isArray(index?.epochs)?index.epochs:[]).slice(0,24).map(e=>({id:txt(e.id,40),chainId:e.chainId===4663?4663:null,identityStatus:'Index denomination only; exact reward identity unverified',status:txt(e.status),startsAt:time(e.startsAt),endsAt:time(e.freezesAt),participants:count(e.participants),xp:count(e.verifiedXp),allocated:rawUnits(e.allocatedAmount,e.rewardDecimals),projected:rawUnits(e.projectedPoolAmount,e.rewardDecimals),symbol:txt(e.rewardSymbol,30),decimals:e.rewardDecimals,rewardAddress:address(e.rewardTokenAddress)?e.rewardTokenAddress.toLowerCase():null}));
 for(const e of epochs){const raw=index.epochs.find(r=>r.id===e.id),v=detailValid&&detail.epoch?.id===e.id?detail.epoch.vault:null,chain=raw.chainId??raw.chain?.id,token=raw.rewardTokenAddress??raw.rewardToken,vault=raw.vaultAddress;if(chain!=null&&chain!==4663||vault!=null&&!eq(vault,AXO.vault)){e.allocated=null;e.projected=null;e.identityStatus='Rejected chain or vault mismatch';continue}if(v&&address(v.rewardToken)&&Number.isInteger(v.rewardDecimals)){e.chainId=4663;e.rewardAddress=v.rewardToken.toLowerCase();e.decimals=v.rewardDecimals;e.symbol=eq(v.rewardToken,AXO.address)&&v.rewardDecimals===18?'AXO':'ERC20';e.allocated=rawUnits(v.allocatedAmount,v.rewardDecimals);e.projected=rawUnits(v.projectedPoolAmount,v.rewardDecimals);e.identityStatus='Official detail: exact vault, chain and reward token';e.claimsEnabled=detail.epoch.settlement?.claimsEnabled===true;e.claimable=detail.epoch.rewardPool?.claimable===true}else if(chain===4663&&address(token)&&(!vault||eq(vault,AXO.vault))){e.rewardAddress=token.toLowerCase();e.chainId=4663;e.identityStatus='Official index: exact chain and reward token';e.symbol=eq(token,AXO.address)&&e.decimals===18?'AXO':'ERC20'}else if(e.symbol==='AXO')e.symbol='AXO (index label; identity unverified)'}
 const contracts=[{role:'AXO token / tracker',address:AXO.address},{role:'Epoch reward vault',address:AXO.vault},{role:'Based.bid hook',address:status?.pool?.hookAddress},{role:'PoolManager',address:overview?.contracts?.poolManager?.address}].filter(c=>address(c.address)).map(c=>({...c,address:c.address.toLowerCase(),basis:'Official AXO configuration',sourceVerified:c.role==='AXO token / tracker'?status?.token?.sourceVerified??null:null}));
 const community=normalizeCommunity(board),epoch=pet?.epoch,currentEpoch=epochs.find(e=>e.id===index?.currentEpochId)||null;
 gaps.push('Market history is an official hourly snapshot series, not live OHLCV; gaps and stale observations remain visible.','No current holder count is inferred from reward eligibility or historical records. Raw pool custody is not locked supply.','Epoch allocations and prepared/unsigned awards are not paid rewards. Generic ERC20 denominations lack exact reward identity and are never summed as AXO.','Public participant and pet counts are source-defined ledger records, not unique humans. No private linked-account data is requested.','The site’s older descriptive pages can disagree with current APIs; dated public endpoint states take precedence and remain attributed.');
 return {version:1,asOf:now,identity:{...AXO,officialMatch:valid,onchain:chainRead,launchVenue:'Based.bid',launchOrigin:status?.pool?.platform==='BASED.BID_V4_EXACT_POOL'&&eq(status.pool.id,AXO.pool)?{platform:'based-bid',source:'https://www.axo.vision/api/rewards/status',createdAt:time(status.deployment?.createdAt),verifiedPool:AXO.pool}:null,sourceVerified:status?.token?.sourceVerified??null,reportedRuntimeTwin:status?.token?.runtimeTwinVerified??null},market,based,holders:{current:holders,observedAt:holderValid?input.holders.at:null,eligible:rewardData.eligibleHolders,poolCustody:rawUnits(overview?.supply?.poolCustodyRaw,18),poolCustodyPct:num(overview?.supply?.poolCustodyPct),historicalChange},history,rewards:rewardData,fees:feeData,contracts,epochs,currentEpoch,hatchery:{rankedPets:count(pet?.stats?.rankedPets),participants:count(index?.totals?.participants),currentParticipants:count(pet?.stats?.currentEpochParticipants),currentXp:count(pet?.stats?.currentEpochVerifiedXp),ledger:txt(pet?.identity?.gameLedger),observedAt:time(pet?.generatedAt),poolStatus:txt(epoch?.poolStatus),claimsEnabled:eq(board?.rewardVault?.address,AXO.vault)&&(board.rewardVault.chainId==null||board.rewardVault.chainId===4663)&&typeof board.rewardVault.claimsEnabled==='boolean'?board.rewardVault.claimsEnabled:null,nftStatus:txt(pet?.nft?.status),marketplaceStatus:txt(pet?.nft?.marketplaceStatus),vaultAddress:address(board?.rewardVault?.address)?board.rewardVault.address.toLowerCase():null,allTimeXp:count(board?.allTime?.verifiedXp),allTimeReceipts:count(board?.allTime?.receipts)},community,sources,gaps,status:valid?'partial':'unavailable'};
}
export function createEcosystemApi({fetchImpl=fetch,now=Date.now,publicRewards=null,holderCachePath=null}={}){
 const rewardSelection=createRewardSelectionReader({read,now});
 const cache=new Map(),pending=new Map(),cooldowns=new Map();let result=null,job=null;const budget=[];let active=0;const queue=[];
 async function read(key,url,options={}){const requestKey=JSON.stringify([url,options.method||'GET',options.body||null]),old=cache.get(requestKey),ttl=Number.isFinite(options.ttl)?Math.max(0,Math.min(300000,options.ttl)):300000,at=now(),host=new URL(url).hostname;const wrap=(item,delivery,status=(item?.data?.status==='STALE'||time(item?.data?.observedAt||item?.data?.generatedAt)!==null&&now()-time(item?.data?.observedAt||item?.data?.generatedAt)>900000)?'stale':'available',error=null,httpStatus=null)=>({...item,source:{id:key,url,provider:host,fetchedAt:item?.at||null,observedAt:time(item?.data?.observedAt||item?.data?.generatedAt),delivery,status,error,httpStatus}});if(old&&at>=old.at&&at-old.at<ttl)return wrap(old,'cached');if(pending.has(requestKey))return pending.get(requestKey);if((cooldowns.get(host)||0)>at)return old&&at-old.at<900000?wrap(old,'cached','stale','Provider cooldown'):wrap(null,'none','unavailable','Provider cooldown');
 const task=(async()=>{while(budget.length&&budget[0]<now()-60000)budget.shift();if(budget.length>=24)return wrap(null,'none','unavailable','Local public-source budget reached');budget.push(now());if(active>=3)await new Promise(resolve=>queue.push(resolve));active++;try{if(fetchImpl===fetch){const v=await publicSources.get(url,{ttl:300000,...options});const item={data:v.data,at:v.at};cache.set(requestKey,item);if(cache.size>60)cache.delete(cache.keys().next().value);return wrap(item,v.delivery)}const r=await fetchImpl(url,{...options,redirect:'error',headers:{accept:'application/json',...(options.headers||{})},signal:AbortSignal.timeout(12000)});if(r.status===429){const v=r.headers?.get('retry-after'),ms=Number(v)>0?Number(v)*1000:Date.parse(v)-now();cooldowns.set(host,now()+Math.max(60000,Number.isFinite(ms)?ms:0))}if(!r.ok)throw Object.assign(new Error('HTTP '+r.status),{status:r.status});if(Number(r.headers?.get('content-length'))>1800000)throw new Error('Response exceeds bounded size');let parts=[],size=0;if(!r.body)throw new Error('Public response body unavailable');for await(const part of r.body){size+=part.byteLength;if(size>1800000)throw new Error('Response exceeds bounded size');parts.push(Buffer.from(part))}const data=JSON.parse(Buffer.concat(parts).toString('utf8')),item={data,at:now()};cache.set(requestKey,item);if(cache.size>60)cache.delete(cache.keys().next().value);return wrap(item,'fresh')}catch(e){return old&&now()-old.at<900000?wrap(old,'cached','stale',e.message,e.status||null):wrap(null,'none','unavailable',e.message,e.status||null)}finally{active--;queue.shift()?.()}})();pending.set(requestKey,task);try{return await task}finally{pending.delete(requestKey)}}
 async function snapshot(){if(result&&now()-result.asOf<60000)return result;if(job)return job;job=(async()=>{const input={sources:[]};await Promise.all(Object.entries(AXO_URLS).map(async([key,url])=>{if(key==='rpc')return;const r=await read(key,url,key.startsWith('based')?basedRequest(key,now()):{});input[key]=r;input.sources.push(r.source)}));
 // Browser-only public responses are read through the official page, never header spoofing.
 const denied=k=>input[k]?.source?.httpStatus===403||/^(?:Public source )?HTTP 403$/.test(input[k]?.source?.error||'');
 if(publicRewards&&['status','overview','catalog'].some(denied)&&!['status','overview','catalog'].some(k=>input[k]?.source?.httpStatus===429)){const captured=await publicRewards().catch(()=>null);for(const k of ['status','overview','catalog']){const item=captured?.data?.[k];if(!denied(k)||!item||!Number.isFinite(item.at)||item.at>now()||now()-item.at>900000)continue;const observed=time(item.data?.observedAt||item.data?.generatedAt),source={id:k,url:AXO_URLS[k],provider:'Official AXO public browser page',fetchedAt:item.at,observedAt:observed,delivery:'public-browser',status:item.data?.status==='STALE'||observed!==null&&now()-observed>900000?'stale':'available',error:null,httpStatus:200};input[k]={...item,source};input.sources=input.sources.filter(s=>s.id!==k);input.sources.push(source)}}
 const head=await read('rpc',AXO_URLS.rpc,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify([{jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]},{jsonrpc:'2.0',id:2,method:'eth_blockNumber',params:[]},{jsonrpc:'2.0',id:3,method:'eth_call',params:[{to:AXO.address,data:'0x313ce567'},'latest']},{jsonrpc:'2.0',id:4,method:'eth_call',params:[{to:AXO.address,data:'0x18160ddd'},'latest']}])});input.rpc=head;input.sources.push(head.source);const epochId=input.epochs?.data?.currentEpochId;if(typeof epochId==='string'&&/^AXO-\d{4}-W\d{2}$/.test(epochId)){const detail=await read('epochDetail','https://www.axo.vision/api/hatchery/epochs/'+epochId);input.epochDetail=detail;input.sources.push(detail.source)}selectedCatalogFallback(input,now());
 if(verifyAxoConfig(input.config?.data)&&!currentRewardCatalog(input.catalog?.data,now())){
  const selected=await rewardSelection();
  const source={id:'onchain-reward-selection',url:AXO_URLS.rpc,provider:'Robinhood exact AXO pool contract',fetchedAt:now(),observedAt:selected?Date.parse(selected.observedAt):null,delivery:'public-rpc',status:selected?'available':'unavailable',error:selected?null:'Current exact-pool reward selection could not be verified'};
  input.sources.push(source);if(selected)input.catalog={data:selected,at:now(),source};
 }
 const d=normalizeEcosystem(input,now());if(fetchImpl===fetch){const url='https://api.geckoterminal.com/api/v2/networks/robinhood/tokens/'+AXO.address+'/info';try{const r=await geckoPublic.get(url,3600000),observation=axoGeckoHolders(r.data,r.at,now());if(observation&&holderCachePath)await fs.writeFile(holderCachePath,JSON.stringify({data:r.data,at:r.at})).catch(()=>{});reconcileAxoHeader(d,observation,now());input.sources.push({id:'gecko-holders',url,provider:'GeckoTerminal exact-token metadata',fetchedAt:r.at,observedAt:observation?.observedAt||null,status:observation?observation.status:'unavailable',error:observation?null:'Exact identity/date/count unavailable'})}catch(e){input.sources.push({id:'gecko-holders',url,provider:'GeckoTerminal',status:'unavailable',error:e.message})}}
 for(const p of d.community.projects.filter(p=>p.chain==='robinhood'&&p.proof).slice(0,4)){const r=await read('community-market', 'https://api.dexscreener.com/token-pairs/v1/robinhood/'+p.address);input.sources.push(r.source);const matches=(Array.isArray(r.data)?r.data:[]).filter(x=>x.chainId==='robinhood'&&eq(x.baseToken?.address,p.address)&&pool(x.pairAddress)).map(x=>normalizePair(x,r.at)).sort((a,b)=>(b.liquidity??-1)-(a.liquidity??-1));p.market=matches[0]||null;p.marketStatus=r.source.status==='unavailable'?'Provider unavailable':p.market?'Exact-token pool · highest reported liquidity':'No exact-token pool returned'}
 if(holderCachePath&&!d.holders.lastReported)try{const old=JSON.parse(await fs.readFile(holderCachePath,'utf8')),observation=axoGeckoHolders(old.data,old.at,now());if(observation){reconcileAxoHeader(d,{...observation,status:'dated'},now());input.sources.push({id:'gecko-holders-cached',url:observation.url,provider:observation.source,status:'dated',fetchedAt:observation.checkedAt,observedAt:observation.observedAt,delivery:'persisted observation',error:'Live holder check unavailable; original dates retained'})}}catch{}
 d.sources=input.sources;result=d;return d})();try{return await job}finally{job=null}}
 function summary(d,chains=[]){const {projects,currentProjects,...totals}=d.community;const value={identity:d.identity,asOf:d.asOf,status:d.status,market:d.market,based:{identityVerified:d.based.identityVerified,candleCurrency:d.based.candleCurrency,candleCount:d.based.candles.length,lastTradeBucketAt:d.based.lastTradeBucketAt,historyPending:d.based.historyPending,poolFeeBps:d.based.poolFeeBps,gaps:d.based.gaps},holders:d.holders,rewards:{...d.rewards,assets:d.rewards.assets.slice(0,8)},fees:d.fees,hatchery:d.hatchery,currentEpoch:d.currentEpoch,epochs:d.epochs.slice(0,3),community:{...totals,scope:chains,projects:projects.filter(p=>!chains.length||chains.includes(p.chain)).slice(0,3).map(({market,...p})=>p)},sources:d.sources.slice(0,11).map(({id,url,status,observedAt,fetchedAt,error})=>({id,url,status,observedAt,fetchedAt,error})),gaps:d.gaps.slice()};for(const list of [value.community.projects,value.epochs,value.sources,value.gaps])while(JSON.stringify(value).length>9000&&list.length>1)list.pop();return value}

 async function handle(req,res,url){if(url.pathname!=='/api/axo-ecosystem')return false;try{if(req.method!=='GET'||url.search)throw new Error('Only the fixed public ecosystem read is supported.');const d=await snapshot();res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(d))}catch(e){res.writeHead(502,{'content-type':'application/json'});res.end(JSON.stringify({error:e.message}))}return true}
 let publicBoard=null,crewOffset=0,refreshing=null;
 const identities=new Map(),markets=new Map();
 const id=p=>p.chain+':'+p.address;
 async function publicCrewMarket(p){
  if(p.officialPool){
   // The AXO V4 price belongs to the exact Based.bid pool. Its stored timestamp
   // is independent of the time the indexer answered our request.
   const [basedPair,basedInsights]=await Promise.all(['basedPair','basedInsights'].map(k=>read(k,BASED_URLS[k],basedRequest(k,now()))));
   const {market}=normalizeBased({basedPair,basedInsights},now());
   if(market?.liquidity>0&&market.seenAt<=now()&&now()-market.seenAt<=300000&&Market.quality(market,now()).status==='current'){
    const window=market.windowObservedAt;
    markets.set(id(p),{...market,change1:window<=now()&&now()-window<=300000?market.change1:null});
    return;
   }
  }
  const r=await read('community-market','https://api.dexscreener.com/token-pairs/v1/'+p.chain+'/'+p.address);
  if(!Array.isArray(r.data)||r.source.status!=='available')return;
  const candidates=r.data.filter(raw=>raw?.chainId===p.chain&&Crew.exact(p.chain,raw.baseToken?.address)?.address===p.address&&
   (p.chain==='solana'?Crew.exact(p.chain,raw.pairAddress):pool(raw.pairAddress))&&(!p.officialPool||eq(raw.pairAddress,p.officialPool))).map(raw=>normalizePair(raw,r.at))
   .filter(q=>q.liquidity>0&&Market.quality(q,now()).status==='current').sort((a,b)=>b.liquidity-a.liquidity);
  const market=candidates[0];
  if(market)markets.set(id(p),{...market,provider:'DEX Screener'});
 }
 async function collectHatchery(getContract){
  const {data,source}=await read('community',AXO_URLS.community);
  const next=hatcheryDeskSnapshot(data,source,now());
  if(!next||publicBoard&&next.at<publicBoard.at){
   if(publicBoard)publicBoard={...publicBoard,status:'dated'};
   return publicBoard;
  }
  // Keep the previous complete board visible while enriching a refresh.
  if(!getContract||next.status!=='available'||!next.projects.length){
   publicBoard=next;return publicBoard;
  }
  if(!publicBoard)publicBoard=next;
  for(const [a,proof] of identities)if(now()-proof.at>900000||!next.projects.some(p=>id(p)===a))identities.delete(a);
  for(const [a,q] of markets)if(now()-q.seenAt>300000||!next.projects.some(p=>id(p)===a))markets.delete(a);
  // Two rotating reads per public poll. Never look up a token from a ticker.
  const targets=Array.from({length:Math.min(2,next.projects.length)},()=>next.projects[crewOffset++%next.projects.length]);
  await Promise.allSettled(targets.map(async p=>{
   const proof=await getContract({chain:p.chain,address:p.address});
   if(proof?.status==='unconfirmed'){identities.delete(id(p));markets.delete(id(p));return;}
   if(proof?.status!=='available'||proof.kind!==(p.chain==='solana'?'mint':'contract')||!Number.isSafeInteger(proof.height)||proof.height<=0||
    proof.chain&&proof.chain!==p.chain||proof.address&&Crew.exact(p.chain,proof.address)?.address!==p.address||
    !Number.isFinite(proof.observedAt)||proof.observedAt>now()||now()-proof.observedAt>300000)return;
   identities.set(id(p),{at:proof.observedAt,block:proof.height,provider:txt(proof.provider,40),
    symbol:txt(proof.metadata?.symbol,32),name:txt(proof.metadata?.name)});
  }));
  await Promise.allSettled(targets.filter(p=>identities.has(id(p))).map(publicCrewMarket));
  publicBoard={...next,projects:next.projects.map(p=>{
   const m=markets.get(id(p));
   const market=m?{chain:m.chain,address:p.address,pair:m.pair,seenAt:m.seenAt,price:m.price,liquidity:m.liquidity,
    change1:m.change1,symbol:m.symbol,provider:m.provider}:null;
   return {...p,contract:identities.get(id(p))||null,market};
  })};
  return publicBoard;
 }
 function refreshHatchery(getContract){
  if(!refreshing)refreshing=collectHatchery(getContract).finally(()=>{refreshing=null;});
  return refreshing;
 }
 return {handle,snapshot,context:async chains=>summary(await snapshot(),chains),latest:()=>result,
  refreshHatchery,latestHatchery:()=>publicBoard};
}

