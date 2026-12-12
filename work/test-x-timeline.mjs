import assert from 'node:assert/strict';
import {createXTimeline} from './axo-x-timeline.mjs';
import {createSocialApi,resolveXProfile,normalizeDirect,normalizeSearch} from './axo-social.mjs';

let at=Date.now(),active=false;
const address='0x'+'1'.repeat(40),scope={chain:'base',address},profile='https://x.com/axo_test';
const profiles={profile:async()=>({...scope,socials:[{url:profile}]})};
const missing={profile:async()=>({...scope,socials:[]})};
const pair={chainId:'base',pairAddress:'0x'+'2'.repeat(40),baseToken:{address},info:{socials:[{url:profile}]}};
const resolve=(rows)=>resolveXProfile(scope,missing,async()=>({at,data:rows}),at);
assert.equal((await resolve([pair])).profile,profile);
assert.equal((await resolve([{...pair,chainId:'bsc'},{...pair,baseToken:{address:pair.pairAddress}}])).profile,null);
assert.equal((await resolve([pair,{...pair,info:{socials:[{url:'https://x.com/conflict'}]}}])).identity.conflict,true);

let n=0,mode='active';
const env={AXO_X_API_ENABLED:'1',AXO_X_BEARER_TOKEN:'fixture-secret',AXO_X_PROFILES_PER_HOUR:'4'};
const request=async (url,options)=>{
 assert.equal(options.headers.authorization,'Bearer fixture-secret');
 assert.equal(options.redirect,'error');
 n++;
 if(mode==='blocked')return {ok:false,status:429};
 const data=url.includes('/by/username/')?{id:'12',username:mode==='wrong'?'another':'AXO_Test',public_metrics:{followers_count:120},protected:mode==='private'}:
  [0,1,2,3].map(i=>({id:String(321+i),author_id:i===3?'22':'12',text:'Research '+i,
    created_at:new Date(at-i*5000).toISOString(),public_metrics:{like_count:0,reply_count:1,quote_count:0,retweet_count:1,impression_count:50}}));
 return {ok:true,json:async()=>({data})};
};
const t=createXTimeline({env,request,now:()=>at});
const disabled=createXTimeline({env:{AXO_X_BEARER_TOKEN:'unused'},request});
assert.equal((await disabled.read(profile)).status,'not_configured');assert.equal(n,0);
const direct=normalizeDirect(await t.read(profile),profile,at);
assert.equal(direct.posts.length,3);assert.equal(direct.followers.value,120);
assert.equal(direct.posts[0].proxy.value,.04);assert.equal(direct.posts[0].metrics.likes.value,0);
assert(!JSON.stringify(direct).includes('fixture-secret'));
const v={sentiment:'bullish',observations:[{text:'Released',sources:[direct.posts[0].url]}],leads:[]};
assert.equal(normalizeSearch(v,scope,profile,at,direct).sentiment,'bullish');
assert.equal(normalizeSearch(v,scope,profile,at+8*86400000,direct).sentiment,'insufficient evidence');
mode='private';assert.equal((await t.read(profile)).status,'protected');
mode='wrong';assert.equal((await t.read(profile)).status,'identity_mismatch');
mode='blocked';assert.equal((await t.read(profile)).status,'rate_limited');
const calls=n;await t.read(profile);assert.equal(n,calls);
let browser=0,model=0;
const api=createSocialApi({profiles,canReadPublic:()=>true,reserveModel:async()=>active,now:()=>at,
 read:async url=>{browser++;return {url,posts:[{url:url+'/status/11',text:'Direct public post',publishedAt:at}]};},
 model:async()=>{model++;return {model:'gpt-6-luna',webCalls:1,value:{summary:'Indexed release',leads:[{url:profile+'/status/22',text:'Announcement'}],observations:[]}};}});
try{
 await api.snapshot(scope);await api.tick();
 assert.equal(api.local(scope).direct.posts.length,1);assert.equal(browser,1);assert.equal(model,0);
 assert.equal(api.local(scope).model,null);
 active=true;await api.tick();assert.equal(model,1);assert.equal(browser,1);
 assert.equal(api.local(scope).leads.length,1);
 assert.equal(api.local(scope).model,'gpt-6-luna');
 await api.snapshot(scope,true);await api.tick();assert.equal(model,1);
}finally{api.stop();}
const skipped=createSocialApi({profiles,now:()=>at,reserveModel:async()=>true,
 read:async url=>({url,status:'access_denied',posts:[]}),
 model:async()=>({model:'gpt-6-luna',webCalls:0,value:{leads:[{url:profile+'/status/41',text:'Unverified'}]}})});
try{
 await skipped.snapshot(scope);await skipped.tick();
 assert.equal(skipped.local(scope).leads.length,0);
 assert.equal(skipped.local(scope).lastAttempt.state,'search_skipped');
}finally{skipped.stop();}
console.log('PASS exact linked X handle, fallback and conflicts, X API ownership, cooldown, dated sentiment, direct reads without model access and Luna resumption.');
