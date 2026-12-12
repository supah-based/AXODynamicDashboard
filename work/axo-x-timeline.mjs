/* Optional, server-only X API reader. Use only after the operator enables usage.
 * An unauthenticated public page is the default when no API connection is selected. */
export function createXTimeline({env=process.env,request=fetch,now=Date.now}={}){
 const enabled=env.AXO_X_API_ENABLED==='1',token=env.AXO_X_BEARER_TOKEN;
 const configured=enabled&&!!token;
 const limit=Math.min(60,Math.max(1,Math.trunc(Number(env.AXO_X_PROFILES_PER_HOUR)||6)));
 const reads=[];
 let cooldown=0;
 const unavailable=(url,status,reason)=>({url,status,reason,posts:[],source:'X API'});
 async function get(path){
  const res=await request('https://api.x.com/2/'+path,{headers:{authorization:'Bearer '+token},
   redirect:'error',signal:AbortSignal.timeout(8000)});
  if(res.status===429){
   const reset=Number(res.headers?.get?.('x-rate-limit-reset'))*1000;
   cooldown=Number.isFinite(reset)&&reset>now()?reset:now()+900000;
  }
  if(!res.ok)throw Object.assign(Error('X unavailable'),{status:res.status});
  return (await res.json()).data;
 }
 async function read(url){
  const match=/^https:\/\/x\.com\/([a-z0-9_]{1,15})$/i.exec(url);
  if(!match||!configured)return unavailable(url,'not_configured','The X API connection is unavailable.');
  while(reads.length&&reads[0]<=now()-3600000)reads.shift();
  if(reads.length>=limit||cooldown>now())return unavailable(url,'rate_limited','X API collection is cooling down.');
  reads.push(now());
  const handle=match[1];
  try{
   const user=await get('users/by/username/'+handle+'?user.fields=public_metrics,protected');
   if(!user?.id||!/^\d+$/.test(user.id)||user.username?.toLowerCase()!==handle.toLowerCase())
    return unavailable(url,'identity_mismatch','The X account could not be matched.');
   if(user.protected!==false)return unavailable(url,'protected','This account could not be confirmed as public.');
   const rows=await get('users/'+user.id+'/tweets?max_results=10&exclude=retweets,replies&tweet.fields=author_id,created_at,public_metrics');
   const posts=(Array.isArray(rows)?rows:[]).filter(p=>p.author_id===user.id&&/^\d+$/.test(p.id)).slice(0,10).map(p=>{
    const m=p.public_metrics||{};
    return {url:url+'/status/'+p.id,text:p.text,publishedAt:p.created_at,
     metrics:{likes:m.like_count,reposts:m.retweet_count,replies:m.reply_count,quotes:m.quote_count,views:m.impression_count}};
   });
   return {url,source:'X API',status:posts.length?'available':'no_public_posts',followers:user.public_metrics?.followers_count,posts};
  }catch(e){
   if(e.status===429)return unavailable(url,'rate_limited','X limited the request rate.');
   if([401,402,403].includes(e.status))return unavailable(url,'access_denied','X API access or credits are unavailable.');
   return unavailable(url,'unavailable','The X API did not return this timeline.');
  }
 }
 return {enabled,configured,read};
}
