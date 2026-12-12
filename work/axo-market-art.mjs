import {mediaUrl} from './axo-media.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';

// Only the public pool sample is looked up. Never send private positions or follows.
export function createMarketArt(source,now=Date.now){
 const cache=new Map();
 let busy=false;
 function get(p){
  const hit=cache.get(Desk.tokenKey(p));
  return hit&&hit.until>now()?hit:{};
 }
 async function collect(rows){
  if(busy)return;
  busy=true;
  try{
   for(const [key,value] of cache)if(value.until<=now())cache.delete(key);
   for(const chain of Desk.CHAIN_IDS){
    const tokens=new Map();
    for(const {project:p} of rows){
     if(p.chain!==chain||p.bannerUrl&&p.imageUrl||cache.has(Desk.tokenKey(p)))continue;
     try{const id=Stream.exact(p,true);tokens.set(Desk.tokenKey(id),id.address);}catch{}
     if(tokens.size===30)break;
    }
    if(!tokens.size)continue;
    try{
     const response=await source.get('https://api.dexscreener.com/tokens/v1/'+chain+'/'+[...tokens.values()].join(','),{ttl:900000});
     if(!Array.isArray(response.data))continue;
     const found=new Map();
     for(const pair of response.data){
      if(pair?.chainId!==chain||!pair.baseToken?.address)continue;
      const key=Desk.tokenKey({chain,address:pair.baseToken.address});
      if(!tokens.has(key))continue;
      const prior=found.get(key)||{};
      found.set(key,{imageUrl:prior.imageUrl||mediaUrl(pair.info?.imageUrl),bannerUrl:prior.bannerUrl||mediaUrl(pair.info?.header)});
     }
     for(const key of tokens.keys()){
      const art=found.get(key);
      cache.set(key,{...art,until:now()+(art?.imageUrl||art?.bannerUrl?14400000:1200000)});
     }
    }catch{/* Leave the original provider artwork intact. */}
   }
   while(cache.size>2400)cache.delete(cache.keys().next().value);
  }finally{busy=false;}
 }
 return {get,collect};
}
