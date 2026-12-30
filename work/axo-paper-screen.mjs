// Read-only evidence for the modeled paper cohort. This adapter cannot issue
// GoPlus passes, infer transfer taxes, or establish that a sale will execute.
import {createHash} from 'node:crypto';
import {publicSources,createSourceCache} from './axo-source-cache.mjs';
import Networks from './axo-hatchery-networks.cjs';
import {AXO} from './axo-identity.mjs';

const explorers={robinhood:'robinhoodchain.blockscout.com',arc:'explorer.arc.io'};
const tokenProgram='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const token2022='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
// SHA-256 of lowercase hex (including 0x) observed at this same manager
// address on both mainnets. Re-check the deployed code before excluding it.
const managerPin='dc9622b1fc330db4b042937696cb18f2fd04f9044f19cca3a74a0ea47bf3352f';
const zero='0x'+'0'.repeat(40),dead='0x'+'0'.repeat(36)+'dead';
const solana=a=>!!Networks.exact('solana',a);
const word=s=>typeof s==='string'&&/^0x[0-9a-f]{64}$/i.test(s)?BigInt(s):null;
const amount=s=>typeof s==='string'&&/^(0|[1-9]\d{0,77})$/.test(s)?BigInt(s):null;
const fresh=(at,now,window=120000)=>Number.isSafeInteger(at)&&at>0&&at<=now&&now-at<=window;
const optional=p=>p.catch(()=>null);
const address=s=>word(s)!==null&&/^0x0{24}/i.test(s)?'0x'+s.slice(-40).toLowerCase():null;
const share=(n,d)=>Number(n*1000000000000n/d)/1e12;
const validSlot=s=>Number.isSafeInteger(s)&&s>0;
const sortBalances=(a,b)=>a.units>b.units?-1:a.units<b.units?1:0;

function identity(q){
 const chain=q?.chain,sol=chain==='solana';
 if(!sol&&!Object.hasOwn(explorers,chain))return null;
 const token=Networks.exact(chain,q.address),norm=s=>typeof s==='string'?(sol?s:s.toLowerCase()):null;
 const pool=norm(q.pool??q.pair);
 if(!token||!pool||token.address===pool||token.address===zero||Networks.resolve(q)!==chain||
    q.pair!=null&&norm(q.pair)!==pool||!(sol?solana(pool):/^0x([0-9a-f]{40}|[0-9a-f]{64})$/.test(pool)&&!/^0x0+$/.test(pool)))return null;
 if(!sol&&q.manager!=null&&(pool.length!==66||norm(q.manager)!==AXO.poolManager))return null;
 // Vaults are accepted only from the internal exact-pool reserve reader.
 const vaults=sol?(q.vaults??[]):[];
 if(!Array.isArray(vaults)||vaults.length>4||!vaults.every(solana))return null;
 return {...token,pool,vaults:[...new Set(vaults)].sort()};
}

function blank(p,at,message){
 return {chain:p?.chain??null,address:p?.address??null,pool:p?.pool??null,at,source:'On-chain paper screen',
  status:'unknown',holderStatus:'unknown',holderCount:null,holderAt:null,concentration:null,largestShare:null,
  concentrationExPool:null,largestShareExPool:null,exclusions:[],controls:{},buyTax:null,sellTax:null,
  reasons:[],unknowns:message?[message]:['Buy and sell tax unknown','Sellability unverified']};
}
function finish(r){
 if(r.reasons.length)r.status='restricted';
 if(r.holderStatus==='unknown')r.unknowns.push('Holder concentration unavailable');
 if(r.holderStatus==='aggregate')r.unknowns.push('Individual holder shares unavailable');
 return r;
}
function distribution(r,list,total,exclusions,at){
 const sums=new Map(),seen=new Set();
 let sum=0n;
 for(const {account,owner,units} of list){
  if(seen.has(account)||units==null||units<0n||(sum+=units)>total)return false;
  seen.add(account);
  const old=sums.get(owner)??{owner,units:0n,excluded:0n};
  old.units+=units;
  if(exclusions.has(account)||exclusions.has(owner))old.excluded+=units;
  sums.set(owner,old);
 }
 if(!sum||list.length<10&&sum!==total)return false;
 const ranked=[...sums.values()].sort(sortBalances).slice(0,10);
 const raw=ranked.reduce((n,h)=>n+h.units,0n);
 const adjusted=ranked.map(h=>h.units-h.excluded);
 const retained=adjusted.reduce((a,b)=>a+b,0n),largest=adjusted.reduce((a,b)=>a>b?a:b,0n);
 Object.assign(r,{holderStatus:'measured',holderAt:at,concentration:share(raw,total),largestShare:share(ranked[0].units,total),
  concentrationExPool:share(retained,total),largestShareExPool:share(largest,total),
  exclusions:ranked.filter(h=>h.excluded>0n).map(h=>({owner:h.owner,share:share(h.excluded,total)}))});
 if(largest*5n>=total)r.reasons.push('Single holder at or above 20% after exclusions');
 if(retained*2n>=total)r.reasons.push('Top ten at or above 50% after exclusions');
 return true;
}

async function solanaHolders(r,rpc,p,info,program,slot,now){
 const config={commitment:'finalized'};
 const {data,at}=await rpc('getTokenLargestAccounts',[p.address,config],30000);
 const list=data?.value,observed=data?.context?.slot;
 if(!fresh(at,now())||!Array.isArray(list)||!list.length||list.length>20||
    !validSlot(observed)||Math.abs(observed-slot)>100||
    !list.every((x,i)=>solana(x?.address)&&x.decimals===info.decimals&&amount(x.amount)!==null&&
      (!i||amount(x.amount)<=amount(list[i-1].amount))))return;
 // These are SPL token accounts. Re-read them to verify the mint, aggregate
 // common owners and separate trusted vault amounts from owner balances.
 const latest=await rpc('getMultipleAccounts',[list.map(h=>h.address),{...config,encoding:'jsonParsed',minContextSlot:observed}]);
 const rows=latest.data?.value,end=latest.data?.context?.slot;
 if(!fresh(latest.at,now())||!validSlot(end)||end<observed||end-observed>100||
    !Array.isArray(rows)||rows.length!==list.length)return;
 const balances=[];
 for(const [i,row] of rows.entries()){
  const parsed=row?.data?.parsed,a=parsed?.info,units=amount(a?.tokenAmount?.amount);
  if(row?.owner!==program||row.executable!==false||parsed?.type!=='account'||a?.mint!==p.address||
     !solana(a.owner)||!['frozen','initialized'].includes(a.state)||a.tokenAmount?.decimals!==info.decimals||
     units===null||units>18446744073709551615n)return;
  if(a.state==='frozen'&&units>0n&&!r.reasons.includes('Frozen token account observed'))r.reasons.push('Frozen token account observed');
  balances.push({owner:a.owner,account:list[i].address,units});
 }
 const exclude=new Set([...p.vaults,p.pool,'1nc1nerator11111111111111111111111111111111']);
 if(distribution(r,balances,amount(info.supply),exclude,Math.min(at,latest.at))){
  r.holderBasis='Top ten owners among sampled largest SPL accounts, grouped by owner. Vault and incinerator balances excluded from adjusted shares.';
  r.unknowns.push('Other SPL accounts and total holder count unmeasured');
 }
}

async function readMint(rpc,p,now){
 const {data,at}=await rpc('getAccountInfo',[p.address,{commitment:'finalized',encoding:'jsonParsed'}],30000);
 const value=data?.value,slot=data?.context?.slot,parsed=value?.data?.parsed,info=parsed?.info;
 if(!fresh(at,now())||!validSlot(slot)||value?.executable!==false||![tokenProgram,token2022].includes(value.owner)||
    parsed?.type!=='mint'||info?.isInitialized!==true||!Number.isInteger(info.decimals)||info.decimals<0||info.decimals>255||
    !amount(info.supply)||amount(info.supply)>18446744073709551615n)throw Error('Missing mint evidence');
 const block=await rpc('getBlockTime',[slot],30000);
 if(!fresh(block.at,now())||!fresh(block.data*1000,now()))throw Error('Dated mint slot');
 const r=blank(p,Math.min(at,block.data*1000));
 r.source='Solana RPC';r.height=slot;r.status='measured';
 r.controls={program:value.owner,decimals:info.decimals,supply:info.supply};
 for(const [field,label] of [['mintAuthority','Mint'],['freezeAuthority','Freeze']]){
  const state=info[field]===null?'disabled':solana(info[field])?'active':'unknown';
  r.controls[field]=state;
  if(state==='active')r.reasons.push(label+' authority enabled');
  if(state==='unknown'){r.status='unknown';r.unknowns.push(label+' authority unknown');}
 }
 if(value.owner===token2022){
  const extensions=info.extensions;
  if(!Array.isArray(extensions)){r.status='unknown';r.unknowns.push('Token-2022 extensions missing');}
  else for(const e of extensions){
   if(['nonTransferable','permanentDelegate','transferHook','transferFeeConfig','pausableConfig','confidentialTransferMint'].includes(e?.extension)||
      e?.extension==='defaultAccountState'&&e?.state?.state==='frozen')r.reasons.push('Restricted paper policy · '+e.extension);
   else if(!['tokenMetadata','metadataPointer','groupPointer','groupMemberPointer','tokenGroup','tokenGroupMember'].includes(e?.extension)){
    r.status='unknown';r.unknowns.push('Unassessed Token-2022 extension');
   }
  }
 }
 await optional(solanaHolders(r,rpc,p,info,value.owner,slot,now));
 return r;
}

async function readContract(rpc,p,now){
 const header=await rpc('eth_getBlockByNumber',['latest',false],12000),block=header.data?.number;
 const blockAt=Number(header.data?.timestamp)*1000;
 if(!fresh(header.at,now())||!fresh(blockAt,now())||!/^0x[0-9a-f]{1,14}$/i.test(block)||!validSlot(Number(block)))throw Error('Missing head');
 const call=(data,to=p.address)=>rpc('eth_call',[{to,data},block],90000).then(x=>x.data);
 const [code,supply,decimals,owner,paused]=await Promise.all([
  rpc('eth_getCode',[p.address,block]),call('0x18160ddd'),call('0x313ce567'),optional(call('0x8da5cb5b')),optional(call('0x5c975abb'))
 ]);
 const units=word(supply);
 if(typeof code.data!=='string'||!/^0x(?:[a-f0-9]{2})+$/i.test(code.data)||!fresh(code.at,now())||
    !units||word(decimals)===null||word(decimals)>255n)throw Error('Missing token evidence');
 const r=blank(p,Math.min(header.at,blockAt));
 r.source='EVM RPC';r.height=Number(block);r.status='measured';
 const controller=address(owner);
 r.controls={code:true,decimals:Number(word(decimals)),supply:units.toString(),owner:controller,
  ownerState:controller===zero?'zero address':controller?'active':'unknown',
  paused:word(paused)===1n?true:word(paused)===0n?false:null};
 if(!controller)r.unknowns.push('Owner getter unavailable');
 if(r.controls.paused===null)r.unknowns.push('Pause status unknown');
 if(r.controls.paused)r.reasons.push('Token reports paused transfers');
 r.unknowns.push('Mint, blacklist, proxy and other privileged controls unverified');
 // Prove reserve identity before subtracting any amount. An arbitrary pool
 // ID, address label or DEX name alone is never an exclusion.
 const exclusions=new Set([zero,dead]);
 if(p.pool.length===42){
  const pair=await Promise.all(['0x0dfe1681','0xd21220a7'].map(s=>optional(call(s,p.pool)).then(address)));
  if(pair.includes(p.address)&&pair.every(a=>a&&a!==zero)&&pair[0]!==pair[1])exclusions.add(p.pool);
 }else{
  const c=await optional(rpc('eth_getCode',[AXO.poolManager,'latest'],300000));
  if(typeof c?.data==='string'&&fresh(c.at,now(),300000)&&
     createHash('sha256').update(c.data.toLowerCase()).digest('hex')===managerPin)exclusions.add(AXO.poolManager);
 }
 const reserve=p.pool.length===42?p.pool:AXO.poolManager;
 if(exclusions.has(reserve)){
  const balance=word(await optional(call('0x70a08231'+reserve.slice(2).padStart(64,'0'))));
  if(balance!==null&&balance<=units){
   r.reserve={address:reserve,kind:reserve===AXO.poolManager?'shared manager':'pair',share:share(balance,units)};
  }
 }
 return {report:r,exclusions:[...exclusions]};
}

async function indexed(p,r,exclusions,source,key,now){
 const root=key?'https://api.blockscout.com/'+Networks.networks[p.chain].id:'https://'+explorers[p.chain];
 const url=root+'/api/v2/tokens/'+p.address;
 const options={ttl:90000,headers:key?{authorization:'Bearer '+key}:{}};
 const get=async path=>{
  const response=await source.get(url+path,options);
  if(!fresh(response.at,now())||response.delivery?.startsWith('stale'))throw Error('Dated holder list');
  return response;
 };
 const token=await get(''),a=token.data;
 if((a?.address_hash??a?.address)?.toLowerCase()!==p.address||a.type!=='ERC-20'||
    String(a.decimals)!==String(r.controls.decimals)||amount(a.total_supply)!==amount(r.controls.supply))return;
 const holders=await get('/holders'),rows=holders.data?.items;
 const count=Number(a.holders_count);
 if(!Number.isSafeInteger(count)||count<=0||!Array.isArray(rows)||rows.length<Math.min(count,10)||rows.length>count)return;
 const list=[];
 for(const h of rows.slice(0,10)){
  const account=Networks.exact(p.chain,h?.address?.hash)?.address,units=amount(h?.value);
  if(!account||!units||list.length&&units>list.at(-1).units)return;
  list.push({account,owner:account,units});
 }
 if(count<=10&&list.reduce((sum,h)=>sum+h.units,0n)!==amount(a.total_supply))return;
 if(distribution(r,list,amount(a.total_supply),new Set(exclusions),Math.min(token.at,holders.at))){
  r.holderCount=count;r.source+=' + Blockscout';
  r.holderBasis='Top ten ERC-20 balances by address. Adjusted shares exclude verified reserves and burn addresses.';
 }
}

async function aggregate(p,r,source,now){
 // Public fallback has a dated top-ten aggregate but no wallet list. Only
 // estimate the reserve adjustment if it necessarily fits in the top ten.
 const url='https://api.geckoterminal.com/api/v2/networks/'+p.chain+'/tokens/'+p.address+'/info';
 const response=await source.get(url,{ttl:120000,headers:{accept:'application/json;version=20230302'}});
 const token=response?.data?.data,a=token?.attributes,h=a?.holders,at=Date.parse(h?.last_updated);
 if(!fresh(response?.at,now())||response.delivery?.startsWith('stale')||token?.type!=='token'||
    token.id!==p.chain+'_'+p.address||Networks.exact(p.chain,a?.address)?.address!==p.address||a.decimals!==r.controls.decimals)return;
 if(a.is_honeypot===true){r.reasons.push('GeckoTerminal reports a honeypot');r.source+=' + GeckoTerminal';}
 if(!fresh(at,now(),900000)||!Number.isSafeInteger(h?.count)||h.count<1)return;
 const raw=h.distribution_percentage?.top_10;
 if(!/^\d{1,3}(\.\d+)?$/.test(String(raw))||Number(raw)<=0||Number(raw)>100)return;
 r.holderAt=at;r.holderStatus='aggregate';r.holderCount=h.count;r.concentration=Number(raw)/100;
 if(!r.source.includes('GeckoTerminal'))r.source+=' + GeckoTerminal';
 r.holderBasis='GeckoTerminal top ten. No owner list. Reserve adjustment is an estimate across different snapshots.';
 if(r.reserve?.share>.1&&r.reserve.share<=r.concentration){
  r.estimatedExPool=r.concentration-r.reserve.share;
 }
 // Aggregate snapshots cannot prove each holder or a time-aligned exclusion.
 // Never present a raw pool balance as a whale or a pass on the full screen.
 if(r.concentration>=.5&&!(r.estimatedExPool<.5))r.unknowns.push('High raw concentration, exclusions incomplete');
}

export function createPaperScreen({withPaperRpc,fetchImpl=fetch,now=Date.now,
 source=fetchImpl===fetch?publicSources:createSourceCache({fetchImpl,now}),
 blockscoutKey=process.env.AXO_BLOCKSCOUT_API_KEY||process.env.BLOCKSCOUT_API_KEY}={}){
 const key=typeof blockscoutKey==='string'&&/^[\w-]{10,180}$/.test(blockscoutKey)?blockscoutKey:null;
 const cache=new Map(),pending=new Map(),cooldown=new Map();
 async function run(p){
  const isSol=p.chain==='solana';
  const unavailable=()=>blank(p,now(),'Chain, supply or authority observations unavailable');
  const data=await withPaperRpc(p.chain,async rpc=>isSol?{report:await readMint(rpc,p,now)}:readContract(rpc,p,now));
  const r=data?.report;
  if(!r)return unavailable();
  if(!isSol){
   if(!(cooldown.get(p.chain)>now())){
    try{await indexed(p,r,data.exclusions,source,key,now);}
    catch(e){if([401,402,403,429].includes(e?.status))cooldown.set(p.chain,now()+300000);}
   }
  }
  if(!r.reasons.length&&r.holderStatus==='unknown'){
   // The shared public queue may be busy serving prices. Leave a dated
   // aggregate out of this observation rather than stall a fresh quote.
   let timer;
   const copy={...r,reasons:[...r.reasons],unknowns:[...r.unknowns]};
   const loaded=await Promise.race([optional(aggregate(p,copy,source,now).then(()=>true)),
    new Promise(resolve=>{timer=setTimeout(()=>resolve(false),4500);})]);
   clearTimeout(timer);
   if(loaded)Object.assign(r,copy);
  }
  return !fresh(r.at,now())?unavailable():finish(r);
 }
 function local(q){
  const p=identity(q),r=p&&cache.get(JSON.stringify(p));
  return r&&fresh(r.at,now(),r.status==='unknown'?30000:90000)?r:null;
 }
 async function screen(q){
  const p=identity(q);
  if(!p)return blank(null,now(),'Exact supported token and pool required');
  const id=JSON.stringify(p),current=local(q);
  if(current)return current;
  if(pending.has(id))return pending.get(id);
  if(pending.size>=8)return blank(p,now(),'Screen busy');
  const job=run(p).catch(()=>blank(p,now(),'Chain evidence unavailable')).then(r=>{
   cache.set(id,r);
   if(cache.size>240)cache.delete(cache.keys().next().value);
   return r;
  }).finally(()=>pending.delete(id));
  pending.set(id,job);
  return job;
 }
 return {screen,local};
}
