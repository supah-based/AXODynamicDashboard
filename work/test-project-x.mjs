// Fake OAuth grants, disposable keys and a strict in-process X transport.
// No network or host credentials are used.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createProjectX} from './axo-project-x.mjs';

const root=await mkdtemp(join(tmpdir(),'axo-x-'));
try{
 const file=join(root,'grants.json'),config=join(root,'apps.json');
 const owner='0x'+'b'.repeat(40),other='0x'+'c'.repeat(40),session='session-1',key='forge',userId='1634567890123456789';
 const app={label:'Forge team',owner,userId,clientId:'client-1',clientSecret:'project-secret'};
 const partner={...app,owner:other,label:'PACKT partner',userId:'55',clientId:'client-2',clientSecret:'other-secret',readOnly:true};
 const slots={forge:app,partner};
 const env={AXO_PROJECT_X_APPS_FILE:config,AXO_PROJECT_X_KEY:randomBytes(32).toString('base64'),AXO_PUBLIC_ORIGIN:'https://test.example'};
 const callback=env.AXO_PUBLIC_ORIGIN+'/api/raids/projects/x/callback';
 const selected={owner,key,userId};
 let clock=Date.UTC(2026,1,1),mode='',expected,serial=0;
 const calls=[];
 const mock=async(url,init)=>{
  const path=url.slice('https://api.x.com/2/'.length);
  assert.equal(url,'https://api.x.com/2/'+path);
  assert.equal(init.redirect,'error');
  assert(init.signal instanceof AbortSignal);
  const authorization=init.headers.authorization;
  const body=init.body instanceof URLSearchParams?Object.fromEntries(init.body):init.body&&JSON.parse(init.body);
  calls.push({path,authorization,body});
  const response=(json,status=200)=>Response.json(json,{status});
  if(path==='oauth2/token'){
   const account=slots[expected.key];
   assert.equal(init.method,'POST');
   assert.equal(authorization,'Basic '+Buffer.from(account.clientId+':'+account.clientSecret).toString('base64'));
   if(body.grant_type==='authorization_code'){
    assert.equal(body.code,'approved');
    assert.equal(body.redirect_uri,callback);
    assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),expected.challenge);
   }else{
    assert.equal(body.grant_type,'refresh_token');
    assert.equal(body.refresh_token,'private-refresh-'+serial);
   }
   if(mode==='denied')return response({error_description:app.clientSecret},400);
   ++serial;
   return response({access_token:'private-access-'+serial,refresh_token:'private-refresh-'+serial,token_type:'bearer',
    expires_in:7200,scope:mode==='missing'?'users.read':expected.scope});
  }
  if(path==='oauth2/revoke'){
   if(mode==='offline')throw Error('private-refresh');
   return response({revoked:true});
  }
  assert.equal(authorization,'Bearer private-access-'+serial);
  if(path==='users/me'){
   if(mode==='offline')throw Error(authorization);
   if(mode==='limit')return response({detail:app.clientSecret},429);
   const id=mode==='wrong'?'999':slots[expected.key].userId;
   return response({data:{id,username:mode==='rename'?'new_forge':'forge'}});
  }
  assert.equal(init.method,'POST');
  assert.equal(init.headers['content-type'],'application/json');
  if(path==='media/upload')return response({data:{id:'777',...(mode==='processing'?{processing_info:{state:'pending'}}:{})}});
  if(path==='media/metadata')return response({data:{id:mode==='wrongMeta'?'888':'777'}});
  assert.equal(path,'tweets');
  if(mode==='drop')throw Error('request dropped '+authorization);
  if(mode==='reject')return response({detail:app.clientSecret},403);
  if(mode==='server')return response({error:'server'},503);
  if(mode==='invalid')return response({data:{id:32}});
  return response({data:{id:'303'}},201);
 };
 const make=(settings=env)=>createProjectX({env:settings,file,now:()=>clock,fetchImpl:mock});
 const reject=(task,status,delivery)=>assert.rejects(async()=>task(),e=>{
  assert.equal(e.status,status);
  if(delivery)assert.equal(e.delivery,delivery);
  assert.equal(e.message,e.publicMessage);
  assert.doesNotMatch(e.message,/private-|secret|Bearer|approved/);
  return true;
 });
 assert.equal(make({}).enabled,false);
 assert.equal(make().enabled,false);
 await writeFile(config,JSON.stringify({forge:app,partner:{...partner,userId}}));
 assert.equal(make().enabled,false);
 await writeFile(config,JSON.stringify(slots));
 assert.equal(make({...env,AXO_PUBLIC_ORIGIN:'http://example.test'}).enabled,false);
 assert.equal(make({...env,AXO_PROJECT_X_KEY:'not-a-key'}).enabled,false);
 let x=make();
 assert(x.enabled);
 assert.deepEqual(await x.apps(owner),[{key,label:app.label,readOnly:false,selfServe:false,shared:false}]);
 assert.deepEqual(await x.accounts(owner),[]);
 assert.deepEqual(await x.accounts('anonymous'),[]);
 await reject(()=>x.begin({owner:other,session,key}),403);
 await reject(()=>x.begin({owner,session:'',key}),401);
 const begin=async(who=owner,slug=key)=>{
  const url=new URL((await x.begin({owner:who,key:slug,session})).url);
  const get=k=>url.searchParams.get(k);
  assert.equal(url.origin+url.pathname,'https://x.com/i/oauth2/authorize');
  assert.equal(get('client_id'),slots[slug].clientId);
  assert.equal(get('redirect_uri'),callback);
  assert.equal(get('response_type'),'code');
  assert.equal(get('code_challenge_method'),'S256');
  assert.equal(get('scope'),'tweet.read users.read offline.access'+(slots[slug].readOnly?'':' tweet.write media'));
  assert.doesNotMatch(url.href,/secret|session-1|code_verifier|0xbbbbbb/);
  expected={key:slug,scope:get('scope'),challenge:get('code_challenge')};
  return {owner:who,session,state:get('state'),code:'approved'};
 };
 const first=await begin();
 assert.match(first.state,/^[\w-]{43}$/);
 await reject(()=>x.finish({...first,owner:other}),403);
 await reject(()=>x.finish({...first,session:'other'}),403);
 clock+=300001;
 await reject(()=>x.finish(first),403);
 const previous=await begin(),newer=await begin();
 assert.notEqual(newer.state,previous.state);
 await reject(()=>x.finish(previous),403);
 assert.equal(calls.length,0);
 mode='wrong';
 await reject(()=>x.finish(newer),403);
 await reject(()=>x.finish(newer),403);
 assert.equal(calls.filter(c=>c.path==='oauth2/revoke').length,2);
 assert.deepEqual(await x.accounts(owner),[]);
 for(const m of ['denied','missing']){
  mode=m;await reject(async()=>x.finish(await begin()),502);
 }
 mode='';
 const account={key,userId,username:'forge',readOnly:false};
 assert.deepEqual(await x.finish(await begin()),account);
 const raw=await readFile(file,'utf8');
 assert.doesNotMatch(raw,/private-|secret|access_token|refresh_token|0xbbbb|session-1/);
 assert.equal(raw.includes(userId),false);
 x=make();
 assert.deepEqual(await x.accounts(owner),[account]);
 assert.deepEqual(await x.accounts(other),[]);
 assert.deepEqual(await make({...env,AXO_PROJECT_X_KEY:randomBytes(32).toString('base64')}).accounts(owner),[]);
 await writeFile(config,JSON.stringify({forge:{...app,owner:other}}));
 assert.deepEqual(await make().accounts(other),[]);
 await writeFile(config,JSON.stringify(slots));
 const sealed=JSON.parse(raw);
 sealed.grants.forge=Buffer.from(sealed.grants.forge,'base64').subarray(1).toString('base64');
 await writeFile(file,JSON.stringify(sealed));
 await reject(()=>make().verify(selected),409);
 await writeFile(file,raw);
 await reject(()=>x.disconnect({...selected,owner:other}),403);
 const post={...selected,text:'Build log\nNew test suite is ready ✨'};
 const postCount=()=>calls.filter(c=>c.path==='tweets').length;
 await reject(()=>x.publish({...post,owner:other}),403,'not_sent');
 await reject(()=>x.publish({...post,userId:'111'}),409,'not_sent');
 for(const bad of [{text:' '},{text:'b'.repeat(281)},{image:'https://evil.example/track.jpg'},{alt:'hello'},
  {image:'data:image/png;base64,AB=='},{image:'data:image/jpeg;base64,'+'A'.repeat(1398110)}]){
  await reject(()=>x.publish({...post,...bad}),400,'not_sent');
 }
 mode='wrong';await reject(()=>x.publish(post),403,'not_sent');
 mode='offline';await reject(()=>x.publish(post),503,'not_sent');
 mode='limit';await reject(()=>x.publish(post),429,'not_sent');
 assert.equal(postCount(),0);
 mode='rename';
 clock+=7200000;
 const verified=await x.verify(selected);
 assert.equal(verified.username,'new_forge');
 assert.equal(calls.at(-2).body.grant_type,'refresh_token');
 x=make();
 assert.deepEqual(await x.accounts(owner),[verified]);
 const result=await x.publish({...post,reply:{in_reply_to_tweet_id:'33'},quote_tweet_id:'33'});
 assert.deepEqual(result,{postId:'303',url:'https://x.com/new_forge/status/303'});
 assert.deepEqual(calls.at(-1).body,{text:post.text});
 mode='';
 const img='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBAp8FqHAAAAAASUVORK5CYII=';
 const photo={...post,image:'data:image/png;base64,'+img,alt:'Sample token'};
 for(const m of ['processing','wrongMeta']){
  mode=m;await reject(()=>x.publish(photo),502,'not_sent');
 }
 assert.equal(postCount(),1);
 mode='';
 await x.publish(photo);
 assert.deepEqual(calls.slice(-4).map(r=>r.path),['users/me','media/upload','media/metadata','tweets']);
 assert.deepEqual(calls.at(-3).body,{media:img,media_category:'tweet_image'});
 assert.deepEqual(calls.at(-2).body,{id:'777',metadata:{alt_text:{text:'Sample token'}}});
 assert.deepEqual(calls.at(-1).body,{text:post.text,media:{media_ids:['777']}});
 for(const m of ['drop','server','invalid','reject']){
  mode=m;
  const count=postCount();
  await reject(()=>x.publish(post),502,m==='reject'?'not_sent':'unconfirmed');
  assert.equal(postCount(),count+1);
 }
 mode='';
 const both=await Promise.allSettled([x.publish(post),x.publish(post)]);
 assert.equal(both.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(both.filter(r=>r.reason?.status===409).length,1);
 clock+=7200000;
 await x.verify(selected);
 const pending=await begin();
 mode='offline';
 assert.deepEqual(await x.disconnect(selected),{revoked:false});
 await reject(()=>x.finish(pending),403);
 assert.deepEqual(await make().accounts(owner),[]);
 mode='';
 const readonly={owner:other,key:'partner',userId:partner.userId};
 assert.equal((await x.finish(await begin(other,'partner'))).readOnly,true);
 assert.equal((await x.verify(readonly)).readOnly,true);
 await reject(()=>x.publish({...post,...readonly}),403,'not_sent');
 assert.deepEqual(await x.disconnect(readonly),{revoked:true});
 assert.deepEqual(await make().accounts(other),[]);
 const registration={owner,label:'Personal Forge',userId:'67891',clientId:'client-3',clientSecret:'new-private-secret',readOnly:true};
 await reject(()=>x.addApp(registration),403);
 const self={...env,AXO_PROJECT_X_SELF_SERVE:'1'};
 x=make(self);
 assert(x.enabled&&x.selfServe);
 assert(make({...self,AXO_PROJECT_X_APPS_FILE:undefined}).enabled);
 for(const bad of [{label:'	'},{clientId:'abc'},{userId:1},{owner:'anon'},{readOnly:'1'},{clientSecret:'s: x'}]){
  await reject(()=>x.addApp({...registration,...bad}),400);
 }
 await reject(()=>x.removeApp(selected),403);
 const {key:newKey}=await x.addApp(registration);
 slots[newKey]=registration;
 assert.match(newKey,/^self-[a-f0-9]{32}$/);
 const token=await readFile(file,'utf8');
 assert.doesNotMatch(token,/client-3|new-private-secret|Personal Forge|0xbbbbbb|"67891"/);
 x=make(self);
 assert.deepEqual((await x.apps(owner)).at(-1),{key:newKey,label:registration.label,readOnly:true,selfServe:true,shared:false});
 await reject(()=>x.addApp(registration),409);
 assert.equal((await x.apps(other)).length,1);
 assert.equal((await make().apps(owner)).length,1);
 await reject(()=>x.begin({owner:other,key:newKey,session}),403);
 await reject(()=>x.removeApp({owner:other,key:newKey}),403);
 const connected={owner,key:newKey,userId:registration.userId};
 const duplicate={...registration,owner:other,clientId:'client-4'};
 const {key:duplicateKey}=await x.addApp(duplicate);
 slots[duplicateKey]=duplicate;
 assert.equal((await x.finish(await begin(owner,newKey))).userId,registration.userId);
 await reject(()=>x.removeApp(connected),409);
 await reject(async()=>x.finish(await begin(other,duplicateKey)),409);
 assert.equal((await x.accounts(owner))[0].userId,registration.userId);
 await x.removeApp({owner:other,key:duplicateKey});
 await x.disconnect(connected);
 const expired=await begin(owner,newKey);
 await x.removeApp(connected);
 await reject(()=>x.finish(expired),403);
 assert.equal((await make(self).apps(owner)).length,1);
 // Operator-owned app. Users supply only an account ID and display label.
 const hosted={...self,AXO_PROJECT_X_CLIENT_ID:'shared-client',AXO_PROJECT_X_CLIENT_SECRET:'shared-secret'};
 assert.equal(make({...hosted,AXO_PROJECT_X_CLIENT_SECRET:undefined}).enabled,false);
 const project={owner,userId:'99876',label:'Cove community',readOnly:false};
 x=make(hosted);
 assert(x.enabled&&x.shared&&x.selfServe);
 await reject(()=>x.addApp(registration),400);
 const {key:sharedKey}=await x.addApp(project);
 slots[sharedKey]={...project,clientId:hosted.AXO_PROJECT_X_CLIENT_ID,clientSecret:hosted.AXO_PROJECT_X_CLIENT_SECRET};
 x=make({...hosted,AXO_PROJECT_X_SELF_SERVE:undefined,AXO_PROJECT_X_APPS_FILE:undefined});
 assert.deepEqual(await x.apps(owner),[{key:sharedKey,label:project.label,readOnly:false,selfServe:true,shared:true}]);
 assert.deepEqual(await x.apps(other),[]);
 assert.equal((await x.finish(await begin(owner,sharedKey))).userId,project.userId);
 await x.publish({...post,key:sharedKey,userId:project.userId});
 assert.deepEqual(calls.at(-1).body,{text:post.text});
 assert.doesNotMatch(await readFile(file,'utf8'),/shared-secret|shared-client|Cove community/);
 const rotated=make({...hosted,AXO_PROJECT_X_CLIENT_ID:'different-client'});
 assert.deepEqual(await rotated.accounts(owner),[]);
 await x.disconnect({owner,key:sharedKey});
 await x.removeApp({owner,key:sharedKey});
 const named=(await x.addApp({...project,userId:'@Forge'})).key;
 slots[named]={...slots[sharedKey]};
 mode='rename';await reject(async()=>x.finish(await begin(owner,named)),403);
 mode='';
 await reject(async()=>x.finish({...await begin(owner,named),checkLive:()=>{throw Object.assign(Error('Expired'),{status:401,publicMessage:'Expired'});}}),401);
 assert.equal((await x.accounts(owner)).length,0);
 assert.equal((await x.finish(await begin(owner,named))).userId,project.userId);
 x=make(hosted);mode='rename';
 assert.equal((await x.verify({owner,key:named,userId:project.userId})).username,'new_forge');
 const sentCount=postCount();
 await reject(()=>x.publish({...photo,key:named,userId:project.userId,beforeSend:()=>{throw Object.assign(Error('Paused'),{status:409,publicMessage:'Paused'});}}),409,'not_sent');
 assert.equal(postCount(),sentCount);
 mode='wrong';await reject(()=>x.verify({owner,key:named,userId:project.userId}),403);
 mode='';await x.disconnect({owner,key:named});await x.removeApp({owner,key:named});
 x=make(self);
 const attempted=await Promise.allSettled(Array.from({length:9},(_,i)=>x.addApp({...registration,userId:String(200+i)})));
 assert.equal(attempted.filter(a=>a.status==='fulfilled').length,8);
 assert.equal(attempted.filter(a=>a.reason?.status===429).length,1);
 console.log('Project X passed • confidential PKCE, wallet and session binding, shared OAuth, self-serve encrypted registration, app isolation, encrypted rotation, exact X identity, read-only PACKT, disconnect, one text/image post, alt text and uncertain delivery without retries.');
}finally{
 await rm(root,{force:true,recursive:true});
}
