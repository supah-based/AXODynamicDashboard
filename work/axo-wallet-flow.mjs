/* Wallet activity is a bounded sample. A sender can be a router, bot or shared wallet. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {GECKO_NETWORKS,geckoPublic} from './axo-public-json.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {current,day,hour} from './axo-sentinel-engine.mjs';
const minute=60000;
export const LARGE_BUY_USD=25000;
const positive=x=>Number.isFinite(x)&&x>0;
const unique=t=>t.chain+':'+t.tx;
const account=t=>t.chain+':'+t.wallet;
const total=(rows,side)=>rows.reduce((n,t)=>n+(t.side===side?t.usd:0),0);
export function poolTrades(data,project,now){
 const id=Stream.exact(project,true),sol=id.chain==='solana';
 const addr=s=>typeof s!=='string'?'':sol?s:s.toLowerCase();
 const found=new Map(),skip=new Set();
 for(const trade of (Array.isArray(data?.data)?data.data:[]).slice(0,300)){
  const a=trade?.attributes;
  if(!a||a.is_anomalous===true||a.is_anomalous==='true')continue;
  const at=Date.parse(a.block_timestamp),tx=addr(a.tx_hash),wallet=addr(a.tx_from_address);
  if(!Desk.fresh(at,now,day)||!Number.isSafeInteger(a.block_number)||a.block_number<=0||
     !(sol?/^[1-9A-HJ-NP-Za-km-z]{64,90}$/:/^0x[0-9a-f]{64}$/).test(tx)||
     !(sol?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:/^0x[0-9a-f]{40}$/).test(wallet)||
     wallet===id.pool||wallet===id.address||/^0x0{36}/.test(wallet))continue;
  const buy=addr(a.to_token_address)===id.address,sell=addr(a.from_token_address)===id.address;
  const usd=Number(a.volume_in_usd),amount=Number(buy?a.to_token_amount:a.from_token_amount);
  if(buy===sell||!positive(usd)||!positive(amount)||!positive(usd/amount)||usd>1e9)continue;
  if(found.has(tx)){skip.add(tx);continue;}
  found.set(tx,{...id,tx,wallet,side:buy?'buy':'sell',usd,amount,at,block:a.block_number,
   symbol:String(project.symbol||project.name||'').slice(0,32),early:positive(project.createdAt)&&at>=project.createdAt&&at-project.createdAt<=6*hour});
 }
 return [...found.values()].filter(t=>!skip.has(t.tx));
}
// Only public pool trades enter this summary. A sender can be a router.
// The provider estimates USD size. RPC checks direction and pool involvement.
// Never pass a sender, transaction identifier or private workspace to the publisher.
export function largeBuyEvidence(trades,now){
 const recent=trades.filter(t=>Desk.fresh(t.at,now,10*minute)&&positive(t.usd)&&t.tx&&t.wallet);
 const results=[];
 for(const t of recent){
  if(t.side!=='buy'||t.verified!==true||t.poolObserved!==true||t.amountMatched!==true||t.usd<LARGE_BUY_USD||!positive(t.amount))continue;
  const token=Desk.tokenKey(t),pool=Desk.poolKey(t);
  if(recent.some(x=>x.wallet===t.wallet&&x.side==='sell'&&Desk.tokenKey(x)===token))continue;
  const peers=recent.filter(x=>x.at>t.at&&x.wallet!==t.wallet&&Desk.poolKey(x)===pool);
  const sellers=new Set(peers.filter(x=>x.side==='sell').map(x=>x.wallet));
  const buys=peers.filter(x=>x.side==='buy'&&x.usd>=250&&!sellers.has(x.wallet));
  const buyers=new Set(buys.map(x=>x.wallet)).size;
  const latest=Math.max(...buys.map(x=>x.at));
  const followThroughUsd=total(buys,'buy')-total(peers,'sell');
  if(buyers<3||latest<t.at+minute||!Desk.fresh(latest,now,3*minute)||followThroughUsd<t.usd*.10)continue;
  results.push({...Stream.exact(t,true),verified:true,poolObserved:true,amountMatched:true,at:t.at,usd:t.usd,
   unitPrice:t.usd/t.amount,buyers,latest,followThroughUsd});
 }
 return results.sort((a,b)=>b.usd-a.usd);
}
function walletStats(trades){
 const byWallet=new Map(),lots=new Map();
 for(const t of trades.filter(t=>t.verified).sort((a,b)=>a.at-b.at)){
  const k=account(t),pool=k+':'+Desk.poolKey(t),prior=lots.get(pool);
  if(!byWallet.has(k))byWallet.set(k,{chain:t.chain,wallet:t.wallet,trades:0,early:0,wins:0,closed:0,rapid:0,
   tokens:new Set(),unmatched:0,cost:0,pnl:0,latest:null,history:[]});
  const w=byWallet.get(k);w.trades++;w.latest=t;
  w.history.unshift(t);
  if(w.history.length>6)w.history.pop();
  if(t.side==='buy'){
   if(t.early)w.early++;
   lots.set(pool,{qty:(prior?.qty||0)+t.amount,cost:(prior?.cost||0)+t.usd,at:t.at});continue;
  }
  if(!prior||prior.qty<t.amount*.999999||prior.at>=t.at){w.unmatched++;lots.delete(pool);continue;}
  if(t.at-prior.at<60000)w.rapid++;
  const cost=prior.cost*Math.min(1,t.amount/prior.qty);
  prior.qty-=t.amount;prior.cost-=cost;
  if(prior.qty<=t.amount*.000001)lots.delete(pool);
  w.tokens.add(t.address);w.closed++;w.cost+=cost;w.pnl+=t.usd-cost;
  if(t.usd>cost)w.wins++;
 }
 return [...byWallet.values()].map(w=>({...w,tokens:w.tokens.size,roi:w.cost?100*w.pnl/w.cost:null,
  qualified:w.closed>=5&&w.tokens.size>=3&&w.pnl>0&&w.wins>w.closed/2&&w.rapid===0&&w.unmatched===0,
  caution:w.rapid?'Rapid round trips':w.unmatched?'Missing entry history':w.closed<5||w.tokens.size<3?'Small sample':'Partial history'}))
  .sort((a,b)=>Number(b.qualified)-Number(a.qualified)||b.closed-a.closed||b.trades-a.trades||b.latest.at-a.latest.at);
}
export function flowSummary(trades,now,status={}){
 const valid=trades.filter(t=>Desk.fresh(t.at,now,7*day));
 const recent=valid.filter(t=>now-t.at<hour),wallets=walletStats(valid);
 const grouped=new Map();
 for(const t of recent){
  const k=Desk.poolKey(t);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(t);
 }
 const pools=[...grouped.values()].map(rows=>{
  const latest=rows.reduce((a,b)=>a.at>b.at?a:b),buyers=new Set(),sellers=new Set();
  for(const t of rows)(t.side==='buy'?buyers:sellers).add(t.wallet);
  const low=rows.filter(t=>t.at>now-15*minute&&t.verified);
  const walletsFor=side=>new Set(low.filter(t=>t.side===side).map(t=>t.wallet)).size;
  const up=walletsFor('buy'),down=walletsFor('sell'),buys=total(rows,'buy'),sells=total(rows,'sell');
  const focus=rows.reduce((best,t)=>!best||best.usd<t.usd?t:best,null);
  const repeated=[...buyers].filter(a=>sellers.has(a)).length;
  return {identity:Stream.exact(latest,true),symbol:latest.symbol,at:latest.at,tx:latest.tx,count:rows.length,
   buyers:buyers.size,sellers:sellers.size,buys,sells,verified:rows.filter(t=>t.verified).length,large:focus,
   label:up>=3&&up>down?'Cluster of buys':down>=3&&down>up?'Cluster of sells':buys>sells?'Buy pressure':buys<sells?'Sell pressure':'Balanced',
   caution:focus.usd>(buys+sells)*.5?'One trade dominates':repeated>=2?'Repeated two-way senders':null,
   early:rows.filter(t=>t.early&&t.side==='buy').length};
 }).sort((a,b)=>(b.buys+b.sells)-(a.buys+a.sells));
 const networks=Desk.CHAIN_IDS.map(chain=>{
  const rows=recent.filter(t=>t.chain===chain);
  const net=rs=>rs.length?total(rs,'buy')-total(rs,'sell'):null;
  return {chain,buys:total(rows,'buy'),sells:total(rows,'sell'),count:rows.length,checked:rows.filter(t=>t.verified).length,
   last:net(rows.filter(t=>now-t.at<30*minute)),prior:net(rows.filter(t=>now-t.at>=30*minute)),...status[chain]};
 });
 return {at:now,networks,pools:pools.slice(0,30),wallets:wallets.slice(0,30),observations:valid.length};
}
export function createWalletFlow({file,checkTrade,now=Date.now,source=geckoPublic,enabled=true,confirmLargeBuys=false}){
 let trades=[],loaded=false,busy=false,cursor=0,status={},fault=false;
 async function load(){
  if(loaded)return;
  loaded=true;
  if(file)try{
   const d=JSON.parse(await fs.readFile(file,'utf8'));
   if(d.version!==1||!Array.isArray(d.trades))throw Error();
   trades=d.trades.filter(t=>Desk.fresh(t.at,now(),7*day)).slice(-6000);
   status=d.status||{};cursor=d.cursor||0;
  }catch(e){if(e.code!=='ENOENT')fault=true;}
 }
 async function scan(rows){
  if(!enabled||busy||fault)return;
  busy=true;
  try{
   await load();if(fault)return;
   const at=now(),seen=new Set(trades.map(unique));
   const candidates=Desk.CHAIN_IDS.flatMap(chain=>{
    const pools=rows.filter(r=>r.project.chain===chain&&current(r,at)&&r.project.volume5>0&&!r.risk?.excluded)
     .sort((a,b)=>b.project.volume5-a.project.volume5).slice(0,4);
    if(!pools.length)return [];
    return [pools[cursor%2===0?0:Math.floor(cursor/2)%pools.length].project];
   });
   cursor++;
   for(const p of candidates){
    const chain=p.chain;
    try{
     const endpoint='https://api.geckoterminal.com/api/v2/networks/'+GECKO_NETWORKS[chain]+'/pools/'+encodeURIComponent(p.pair)+'/trades';
     const d=await source.get(endpoint,90000);
     if(!Desk.fresh(d.at,now(),180000)||String(d.delivery).startsWith('stale')||!Array.isArray(d.data?.data))throw Error();
     const newTrades=poolTrades(d.data,p,now()).filter(t=>!seen.has(unique(t))).sort((a,b)=>b.at-a.at);
     const high=t=>confirmLargeBuys&&t.side==='buy'&&t.usd>=LARGE_BUY_USD&&at-t.at<=10*minute;
     const additions=newTrades.slice(0,80);
     // Keep the entire following sample for an older large print, including
     // offsetting sales. Never look beyond the provider's 300 returned swaps.
     if(newTrades.slice(80).some(high))additions.push(...newTrades.slice(80).filter(t=>at-t.at<=10*minute));
     // Keep the five-receipt budget. Check exceptional buys and previously
     // sampled buyers' exits before ordinary turnover.
     const buyers=new Set(trades.filter(t=>t.verified&&t.side==='buy'&&Desk.poolKey(t)===Desk.poolKey(p)).map(account));
     const priority=t=>high(t)?2:Number(t.side==='sell'&&buyers.has(account(t)));
     const checks=[...additions].sort((a,b)=>priority(b)-priority(a)||b.usd-a.usd).slice(0,5);
     for(const t of checks){
      const v=await checkTrade(t,{verifyAmount:priority(t)===2}).catch(()=>null);
      if(v?.verified){
       t.verified=true;t.provider=v.provider;t.poolObserved=v.poolObserved===true;t.amountMatched=v.amountMatched===true;
      }
     }
     status[chain]={sampledAt:d.at,source:'GeckoTerminal',available:true};
     trades.push(...additions);for(const t of additions)seen.add(unique(t));
    }catch{status[chain]={available:false,sampledAt:status[chain]?.sampledAt||null};}
   }
   trades=trades.filter(t=>Desk.fresh(t.at,now(),7*day)).sort((a,b)=>a.at-b.at).slice(-6000);
   if(file){
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file+'.tmp',JSON.stringify({version:1,trades,cursor,status}),{mode:0o600});
    await fs.rename(file+'.tmp',file);
   }
  }finally{busy=false;}
 }
 return {load,scan,largeBuys:()=>enabled&&confirmLargeBuys&&!fault&&!busy?largeBuyEvidence(trades,now()):[],
  view:()=>({...flowSummary(trades,now(),status),enabled,fault})};
}
