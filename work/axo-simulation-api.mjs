import {quoteChains} from './axo-paper-pool.mjs';
import {publicSources} from './axo-source-cache.mjs';
const chainIds={ethereum:1,bsc:56,base:8453},valid=a=>typeof a==='string'&&/^0x[a-fA-F0-9]{40}$/.test(a),eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const tax=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100?v:null;
export function normalizeSimulation(raw,{chain,address,pool},at){
 const pair=raw?.pair?.pair,id=chainIds[chain],identity=id&&Number(raw?.chain?.id)===id&&Number(raw?.pair?.chainId)===id&&eq(raw?.token?.address,address)&&eq(pair?.address,pool)&&[pair?.token0,pair?.token1].some(a=>eq(a,address))&&(!raw.pairAddress||eq(raw.pairAddress,pool));
 if(!identity)return {status:'unavailable',chain,address,pool,source:'Honeypot.is',message:'Response did not establish the requested chain, token and pool. No substitute accepted.'};
 const s=raw.simulationResult,complete=raw.simulationSuccess===true&&s&&tax(s.buyTax)!==null&&tax(s.sellTax)!==null&&/^\d+$/.test(String(s.buyGas))&&BigInt(s.buyGas)>0n&&/^\d+$/.test(String(s.sellGas))&&BigInt(s.sellGas)>0n;
 return {status:complete?'available':'inconclusive',chain,address,pool,source:'Honeypot.is',receivedAt:at,simulationSuccess:complete,isHoneypot:typeof raw.honeypotResult?.isHoneypot==='boolean'?raw.honeypotResult.isHoneypot:null,buyTax:complete?tax(s.buyTax):null,sellTax:complete?tax(s.sellTax):null,transferTax:complete?tax(s.transferTax):null,buyGas:complete?String(s.buyGas):null,sellGas:complete?String(s.sellGas):null,maxBuy:complete&&s.maxBuy?.tokenWei&&/^\d+$/.test(s.maxBuy.tokenWei)?s.maxBuy.tokenWei:null,maxSell:complete&&s.maxSell?.tokenWei&&/^\d+$/.test(s.maxSell.tokenWei)?s.maxSell.tokenWei:null,message:complete?'Provider completed a buy/sell simulation for this pool.':'No complete buy/sell simulation established for this pool.',limitations:'Provider simulation under its test conditions; no wallet transaction or user-specific size was simulated. Block, test amount, slippage, MEV and future sellability are not established. Taxes are percentages; fetched time is not an execution block timestamp.'};
}
export function createSimulationApi({source=publicSources,now=Date.now,paperPools=null}={}){
 const cache=new Map(),pending=new Map(),calls=[];let active=0;
 async function simulation(q){const {chain,address,pool}=q;
 if(paperPools&&quoteChains.includes(chain))return paperPools.simulation(q);
 if(!chainIds[chain]||!valid(address)||!valid(pool))return {status:'unsupported',chain,address,pool,source:'Honeypot.is',message:'Exact-pool simulation is supported here for Ethereum, Base and BNB Chain with a 20-byte pool address. This chain or pool is not covered.'};
 const key=chain+':'+address.toLowerCase()+':'+pool.toLowerCase(),hit=cache.get(key);
 const ttl=q.sniperRefresh===true?240000:300000;
 if(hit&&hit.at<=now()&&now()-hit.at<ttl)return hit.data;
 if(pending.has(key))return pending.get(key);
 while(calls.length&&now()-calls[0]>=60000)calls.shift();
 if(active>=2||calls.length>=12)return {status:'unavailable',chain,address,pool,message:'Simulation service is busy. Retry later.'};
 active++;calls.push(now());
 const job=(async()=>{
  try{
   const url='https://api.honeypot.is/v2/IsHoneypot?'+new URLSearchParams({address,chainID:String(chainIds[chain]),pair:pool});
   const r=await source.get(url,{ttl});
   if(r.delivery?.startsWith('stale')||!Number.isFinite(r.at)||r.at<=0||r.at>now()||now()-r.at>=ttl)throw Error('Dated simulation');
   const data={...normalizeSimulation(r.data,q,r.at),sourceUrl:url};
   // A mismatch or failed refresh cannot erase a previous warning. A
   // successful same-pool response always keeps its own observation time.
   if(data.receivedAt&&!(hit?.data.isHoneypot===true&&data.isHoneypot!==true&&!(data.isHoneypot===false&&data.simulationSuccess))){
    cache.set(key,{at:r.at,data});
    if(cache.size>100)cache.delete(cache.keys().next().value);
   }
   return data;
  }catch{return {status:'unavailable',chain,address,pool,source:'Honeypot.is',message:'Simulation provider unavailable. Tradability remains unknown.'};}
  finally{active--;}
 })();
 pending.set(key,job);
 try{return await job;}finally{pending.delete(key);}
 }
 async function handle(req,res,url){if(url.pathname!=='/api/simulation')return false;const data=req.method==='GET'?await simulation({chain:url.searchParams.get('chain'),address:url.searchParams.get('address'),pool:url.searchParams.get('pool')}):{status:'unavailable',message:'GET required'};res.writeHead(req.method==='GET'?200:405,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));return true}
 // Project filings should render while slower on-chain reads are in
 // flight. The explicit check joins the same request and waits for it.
 function preview(q){
  if(!paperPools||!quoteChains.includes(q.chain))return simulation(q);
  const old=paperPools.local(q);
  if(old?.status==='quoted'&&old.receivedAt<=now()&&old.expiresAt>now())return old;
  void simulation(q).catch(()=>{});
  return {chain:q.chain,address:q.address,pool:q.pool,status:'pending',paperOnly:true,
   message:'Paper pool quote pending. Use the read-only check for the latest result.'};
 }
 return {handle,simulation,preview,local:q=>paperPools&&quoteChains.includes(q.chain)?paperPools.local(q):cache.get(q.chain+':'+String(q.address).toLowerCase()+':'+String(q.pool).toLowerCase())?.data||null};
}
