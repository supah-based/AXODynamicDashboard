// Public lookup for the project picker. This is separate from the legacy
// saved-search widget, which describes individual pools, including other chains.
import {CHAIN_NAMES,chainAddress,deepestProjects} from './axo-chain-api.mjs';
import {normalizePair} from './axo-project-model.mjs';
import {mediaUrl} from './axo-media.mjs';

const origin='https://api.dexscreener.com';
const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/[\s$._-]/gu,'');
const metric=n=>Number.isFinite(n)?n:null;
const failure=(error,status=400)=>({status,body:{error}});
const supported=c=>typeof c==='string'&&Object.hasOwn(CHAIN_NAMES,c);
const emptyAddress=a=>/^(?:0x0+|1{32})$/i.test(a);
const tokenKey=p=>p.chain+':'+(p.chain==='solana'?p.address:p.address.toLowerCase());

function rank(p,query){
 const symbol=fold(p.symbol),name=fold(p.name);
 if(symbol===query||name===query)return 0;
 if(symbol.startsWith(query)||name.startsWith(query))return 1;
 return symbol.includes(query)||name.includes(query)?2:3;
}

// Keep the response small. A locally indexed project can also carry unrelated
// data from the dashboard, none of which belongs in public search results.
function result(p,provider,stale){
 const {chain,address,pair,seenAt}=p;
 return {id:chain+':'+pair,chain,address,pair,seenAt,provider,observationStatus:stale?'stale':'observed',
  name:text(p.name,100),symbol:text(p.symbol,40),dex:text(p.dex,50),quote:text(p.quote,40),
  imageUrl:mediaUrl(p.imageUrl),bannerUrl:mediaUrl(p.bannerUrl),price:metric(p.price),
  marketCap:metric(p.marketCap),liquidity:metric(p.liquidity),volume24:metric(p.volume24),
  change24:metric(p.change24),change1:metric(p.change1),createdAt:metric(p.createdAt)};
}

export async function searchProjects(params,{source,local=()=>[],now=Date.now,timeout=4200}){
 const chain=(params.get('chain')||'all').toLowerCase();
 if(chain!=='all'&&!supported(chain))return failure('Choose a supported chain.');
 const raw=(params.get('q')||'').trim().replace(/^\$/,'').trim();
 const query=fold(raw);
 if(!query||raw.length<2||raw.length>120||/[\u0000-\u001f\u007f]/.test(raw))
  return failure('Enter a project name, ticker or contract address.');
 const evm=/^0x[a-f\d]{40}$/i.test(raw),sol=chainAddress(raw,'solana');
 if(/^0x[\da-f]{6}/i.test(raw)&&!evm)return failure('Enter the complete token contract address.');
 const exact=evm||sol,term=evm?raw.toLowerCase():raw;
 if(exact&&emptyAddress(term))return failure('Enter a token contract or mint address.');
 if(chain!=='all'&&exact&&(chain==='solana')!==sol)return failure('This address belongs to a different network. Try all chains.');

 // A known network can use the exact token route. One global search avoids
 // fanning every address lookup out across four EVM networks.
 const network=sol?'solana':chain;
 const byToken=exact&&network!=='all';
 const url=byToken?origin+'/token-pairs/v1/'+network+'/'+term:
  origin+'/latest/dex/search?q='+encodeURIComponent(term);
 const fresh=[],stale=[];
 function consider(p,provider,delayed=false){
  if(!supported(p?.chain)||chain!=='all'&&chain!==p.chain||!chainAddress(p.address,p.chain)||
   !chainAddress(p.pair,p.chain,true)||emptyAddress(p.address)||emptyAddress(p.pair))return;
  if(exact&&(sol?p.address!==term||p.chain!=='solana':p.chain==='solana'||p.address.toLowerCase()!==term))return;
  const age=now()-p.seenAt;
  if(!Number.isFinite(p.seenAt)||p.seenAt<=0||age<0||age>86400000)return;
  const old=delayed||p.observationStatus==='stale'||age>900000;
  const row=result(p,provider,old);
  if(!exact&&rank(row,query)>2)return;
  (old?stale:fresh).push(row);
 }

 let timer,unavailable=false,partial=false;
 try{
  // The shared source cache controls rate limits, in-flight coalescing and
  // stale delivery. Don't make the picker wait through a long refresh queue.
  const response=await Promise.race([
   source.get(url,{ttl:45000}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Search timeout')),timeout);})
  ]);
  const rows=byToken?response.data:response.data?.pairs;
  if(!Array.isArray(rows)||!Number.isFinite(response.at)||response.at<=0||response.at>now())throw Error('Missing market data');
  const delayed=response.delivery?.startsWith('stale-')||now()-response.at>900000;
  partial=!!delayed;
  for(const p of rows.slice(0,200)){
   if(!p)continue;
   try{consider(normalizePair(p,response.at),'DEX Screener',delayed);}
   catch{partial=true;}
  }
 }catch{unavailable=partial=true;}
 finally{clearTimeout(timer);}

 // Supplement, never overwrite, a validated provider match. Hide duplicate
 // pools but keep separate contracts on the same chain, even for one ticker.
 const live=new Set(fresh.map(tokenKey));
 try{
  for(const p of local()){
   if(!p||!supported(p.chain)||!chainAddress(p.address,p.chain)||live.has(tokenKey(p)))continue;
   consider(p,'Streams',unavailable);
  }
 }catch{partial=true;}
 const current=deepestProjects(fresh),present=new Set(current.map(tokenKey));
 const rows=[...current,...deepestProjects(stale).filter(p=>!present.has(tokenKey(p)))];
 if(unavailable&&!rows.length)return failure('Project search is temporarily unavailable. Please try again.',503);
 const items=rows.sort((a,b)=>(exact?0:rank(a,query)-rank(b,query))||
  Number(a.observationStatus==='stale')-Number(b.observationStatus==='stale')||
  (b.liquidity??-1)-(a.liquidity??-1)||(b.volume24??-1)-(a.volume24??-1)||b.seenAt-a.seenAt).slice(0,12);
 const providers=[...new Set(items.map(item=>item.provider))];
 return {status:200,body:{items,receivedAt:now(),source:providers.join(' + ')||'DEX Screener',
  partial:partial||items.some(item=>item.observationStatus==='stale')}};
}
