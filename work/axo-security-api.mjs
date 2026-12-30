import {publicSources} from './axo-source-cache.mjs';
import {numberOrNull} from './axo-project-model.mjs';
const ids={base:'8453',bsc:'56',ethereum:'1',arc:'5042',robinhood:'4663'};
const valid=(v,sol)=>typeof v==='string'&&(sol?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:/^0x[a-fA-F0-9]{40}$/).test(v);
const fraction=v=>{const n=numberOrNull(v);return n!==null&&n>=0&&n<=1?n:null};
const count=v=>{const n=numberOrNull(v);return Number.isSafeInteger(n)&&n>=0?n:null};
const bit=v=>v==='1'||v===1?'1':v==='0'||v===0?'0':null;
export function normalizeSecurity(token,chain,address,receivedAt){
 const sol=chain==='solana',fields=sol?{mintable:'Mint authority enabled',freezable:'Freeze authority enabled',non_transferable:'Non-transferable',balance_mutable_authority:'Balance mutable',closable:'Token closable',transfer_fee_upgradable:'Transfer fee upgradable',transfer_hook_upgradable:'Transfer hook upgradable'}:{is_honeypot:'Honeypot flag',cannot_sell_all:'Cannot sell all',is_blacklisted:'Blacklist capability',transfer_pausable:'Transfer pausable',hidden_owner:'Hidden owner',owner_change_balance:'Owner can change balances',can_take_back_ownership:'Ownership reclaimable',is_mintable:'Mint function',slippage_modifiable:'Tax modifiable',is_proxy:'Proxy contract'};
 const checks=Object.entries(fields).map(([key,label])=>({key,label,value:bit(sol&&typeof token[key]==='object'?token[key]?.status:token[key])}));
 const supply=numberOrNull(token.total_supply),seen=new Set();
 const raw=Array.isArray(token.holders)?token.holders.slice(0,10):[];
 const holders=raw.flatMap(h=>{const account=sol?h.token_account:h.address;if(!valid(account,sol)||seen.has(sol?account:account.toLowerCase()))return [];seen.add(sol?account:account.toLowerCase());let share=fraction(h.percent);
  // Solana's public docs do not specify the percent scale. Accept a fraction only
  // when its balance/total-supply ratio corroborates the units; never guess.
  if(sol){const balance=numberOrNull(h.balance),ratio=supply>0&&balance!==null?balance/supply:null;if(ratio===null||share===null||Math.abs(ratio-share)>Math.max(.00001,ratio*.01))share=null}
  return [{address:account,share,tag:typeof h.tag==='string'?h.tag.slice(0,70):null}];});
 const sum=holders.reduce((n,h)=>n+(h.share??0),0),complete=holders.length>0&&holders.length===raw.length&&holders.every(h=>h.share!==null)&&sum<=1.00001;
 const creatorAddress=!sol&&valid(token.creator_address,false)?token.creator_address:null;
 const controls=sol?{}:{
  ownerShare:fraction(token.owner_percent),creatorShare:fraction(token.creator_percent),
  cannotBuy:bit(token.cannot_buy),personalTax:bit(token.personal_slippage_modifiable),cooldown:bit(token.trading_cooldown),
  antiWhaleChanges:bit(token.anti_whale_modifiable),whitelist:bit(token.is_whitelisted),externalCall:bit(token.external_call),
  selfDestruct:bit(token.selfdestruct),creatorHoneypot:bit(token.honeypot_with_same_creator),
  pools:(Array.isArray(token.dex)?token.dex:[]).slice(0,100).filter(x=>valid(x?.pair,false)&&numberOrNull(x.liquidity)>0).map(x=>x.pair)
 };
 return {schemaVersion:2,controls,status:'available',chain,address,receivedAt,source:'GoPlus',checks,holderCount:count(token.holder_count),holders,concentration:complete?{share:Math.min(sum,1),addresses:holders.length,exclusions:'None; pool, burn, exchange and locked addresses may be included.',denominator:'Provider-reported total token supply'}:null,creator:creatorAddress?{address:creatorAddress,share:fraction(token.creator_percent),attribution:'Provider-reported creator; direct address only, not linked wallets or team holdings.'}:null,verification:sol?null:bit(token.is_open_source),buyTax:sol?null:fraction(token.buy_tax),sellTax:sol?null:fraction(token.sell_tax),message:'Automated provider observations; incomplete coverage, not a safety rating.',coverage:sol?'Solana beta; source verification and creator holdings are not inferred.':'EVM source availability is not an audit or implementation verification.'};
}
export function createSecurityApi({fetchImpl=fetch,source=publicSources,now=Date.now,observeHolders:recordHolders=async d=>d}={}){
 const cache=new Map(),pending=new Map(),calls=[];let active=0;const queue=[],batchCooldowns=new Map();
 // Keep the comparable windows on the same cached observation consumed by
 // the Trading Desk. A slow write must never enrich a different snapshot.
 async function observeHolders(d){
  const observed=await recordHolders(d);
  const key=d.chain+':'+(d.chain==='solana'?d.address:d.address.toLowerCase());
  const saved=cache.get(key)?.data;
  if(saved&&saved.receivedAt===observed?.receivedAt&&observed?.holderTrends&&saved.source===observed.source&&
     observed.chain===saved.chain&&observed.address===saved.address)saved.holderTrends=observed.holderTrends;
  return observed;
 }
 async function many(rows,{background=false}={}){
  const unique=[...new Map(rows.filter(p=>valid(p.address,p.chain==='solana')&&(p.chain==='solana'||ids[p.chain])).map(p=>[p.chain+':'+(p.chain==='solana'?p.address:p.address.toLowerCase()),p])).values()];
  if(!unique.length)return rows.map(p=>({status:'unsupported',chain:p.chain,address:p.address}));
  // The EVM endpoint documents comma-separated contracts. Solana remains single-token.
  const chain=unique[0].chain;
  if((!background&&now()<(batchCooldowns.get(chain)||0))||unique.some(p=>p.chain!==chain)||chain==='solana'||unique.length>8)return Promise.all(rows.map(p=>security(p)));
  const keys=unique.map(p=>p.chain+':'+p.address.toLowerCase());
  if(keys.some(k=>pending.has(k)||cache.has(k)&&now()-cache.get(k).at<(cache.get(k).ttl||300000)))return Promise.all(rows.map(p=>security(p)));
  while(calls.length&&now()-calls[0]>=60000)calls.shift();if(calls.length>=20)return rows.map(p=>({status:'unavailable',chain:p.chain,address:p.address,message:'Shared provider budget; queued for a later cycle.'}));calls.push(now());
  const job=(async()=>{if(active>=2)await new Promise(r=>queue.push(r));active++;try{const url='https://api.gopluslabs.io/api/v1/token_security/'+ids[unique[0].chain]+'?contract_addresses='+unique.map(p=>p.address.toLowerCase()).sort().join(',');let d,at=now();if(fetchImpl===fetch){const result=await publicSources.get(url,{ttl:300000});d=result.data;at=result.at;}else{const r=await fetchImpl(url,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Unavailable');d=await r.json();}const out=[];for(let i=0;i<unique.length;i++){const p=unique[i],token=Object.entries(d.result||{}).find(([k])=>k.toLowerCase()===p.address.toLowerCase())?.[1],data=token&&typeof token==='object'&&!Array.isArray(token)&&Object.keys(token).length?{...normalizeSecurity(token,p.chain,p.address,at),sourceUrl:url}:{status:'unavailable',chain:p.chain,address:p.address,message:'No exact-token evidence returned.'};cache.set(keys[i],{at:now(),ttl:data.status==='available'?300000:background?60000:1,data});out.push(await observeHolders(data));}while(cache.size>256)cache.delete(cache.keys().next().value);return out;}catch{return unique.map(p=>({status:'unavailable',chain:p.chain,address:p.address,source:'GoPlus',message:'Public checks unavailable; no passed check inferred.'}));}finally{active--;queue.shift()?.();}})();
  for(let i=0;i<keys.length;i++)pending.set(keys[i],job.then(out=>out[i]));let out;try{out=await job;}finally{for(const k of keys)pending.delete(k);}if(background)return rows.map(p=>out.find(d=>d.chain===p.chain&&d.address.toLowerCase()===p.address.toLowerCase())||{status:'unsupported',chain:p.chain,address:p.address});
  if(out.some(d=>d.status!=='available'))batchCooldowns.set(chain,now()+600000);return Promise.all(rows.map(p=>{const d=out.find(d=>d.chain===p.chain&&d.address.toLowerCase()===p.address.toLowerCase());if(d?.status==='available')return d;if(d)cache.delete(p.chain+':'+p.address.toLowerCase());return security(p);}));
 }
 async function security({chain,address,sniperRefresh}){
  const sol=chain==='solana';
  if(!valid(address,sol)||(!sol&&!ids[chain]))return {status:'unsupported',chain,address,message:'GoPlus coverage has not been verified for this chain. Contract and holder evidence remain unknown.'};
  const key=chain+':'+(sol?address:address.toLowerCase()),hit=cache.get(key);
  // Only an internal boolean request may start the early paper-lane renewal.
  // Expiry is tied to the source response, not the time we read our cache.
  const ttl=sniperRefresh===true?240000:300000;
  const stamp=hit?.data.receivedAt??hit?.at;
  if(hit&&stamp<=now()&&now()-stamp<Math.min(ttl,hit.ttl||300000))return observeHolders(hit.data);
  if(pending.has(key))return pending.get(key);
  while(calls.length&&now()-calls[0]>=60000)calls.shift();
  if(calls.length>=20)return {status:'unavailable',chain,address,message:'Public checks are rate limited. Retry in a minute.'};
  calls.push(now());
  const job=(async()=>{
   if(active>=2)await new Promise(r=>queue.push(r));
   active++;
   try{
    const url='https://api.gopluslabs.io/api/v1/'+(sol?'solana/token_security':'token_security/'+ids[chain])+'?contract_addresses='+encodeURIComponent(address);
    let d,at=now();
    if(fetchImpl===fetch){
     const result=await source.get(url,{ttl});
     if(result.delivery?.startsWith('stale')||!Number.isFinite(result.at)||result.at<=0||result.at>now()||now()-result.at>=ttl)throw Error('Dated source');
     d=result.data;at=result.at;
    }else{
     const r=await fetchImpl(url,{signal:AbortSignal.timeout(18000)});
     if(!r.ok)throw Error('Public contract checks are unavailable.');
     d=await r.json();
    }
    const token=Object.entries(d.result||{}).find(([k])=>sol?k===address:k.toLowerCase()===address.toLowerCase())?.[1];
    if(!token||typeof token!=='object'||Array.isArray(token)||!Object.keys(token).length)throw Error('No matching token');
    const data={...normalizeSecurity(token,chain,address,at),sourceUrl:url};
    cache.set(key,{at,data});
    if(cache.size>100)cache.delete(cache.keys().next().value);
    return observeHolders(data);
   }catch{
    const data={status:'unavailable',chain,address,source:'GoPlus',message:'Provider unavailable; prior source flags require review.'};
    // Keep the original timestamp and flags on an older report. Its caller
    // will continue to enforce expiry and the existing quarantine rules.
    if(!hit?.data.receivedAt){
     cache.set(key,{at:now(),ttl:30000,data});
     if(cache.size>100)cache.delete(cache.keys().next().value);
    }
    return data;
   }finally{active--;queue.shift()?.();}
  })();
  pending.set(key,job);
  try{return await job;}finally{pending.delete(key);}
 }
 async function handle(req,res,url){if(url.pathname!=='/api/security')return false;let data,status=200;try{if(req.method!=='GET'){status=405;throw new Error('GET required')}data=await security(Object.fromEntries(url.searchParams))}catch(e){data={status:'unavailable',message:e.message};status=status===405?405:502}res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));return true}
 return {security,many,handle,local:p=>cache.get(p.chain+':'+(p.chain==='solana'?p.address:String(p.address).toLowerCase()))?.data||null};
}
