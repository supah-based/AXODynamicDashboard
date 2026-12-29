// Each X app is pinned to one manager and an immutable X user ID.
// This module knows nothing about holders. The caller must authorize a single
// reviewed original post and reserve its delivery before invoking publish.
import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {check,store} from './axo-community-store.mjs';

const decimalId=v=>typeof v==='string'&&/^[1-9]\d{0,18}$/.test(v);
const opaque=v=>typeof v==='string'&&/^[!-~]{1,4096}$/.test(v);
const scopes=app=>['tweet.read','users.read','offline.access',...(app.readOnly?[]:['tweet.write','media'])];
const handle=/^[a-zA-Z0-9_]{1,15}$/;
const reconnect='Reconnect the project’s X account and try again.';
const uncertain='X delivery is unconfirmed. Check the project’s profile before posting again.';
function unconfirmed(){
 throw Object.assign(Error(uncertain),{status:502,publicMessage:uncertain,delivery:'unconfirmed'});
}
const wallet=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)&&!/^0x0{40}$/i.test(v);
const credentials=(id,secret)=>opaque(id)&&id.length<=512&&id.length>=8&&!id.includes(':')&&opaque(secret)&&secret.length>=8;
const validSlot=v=>v&&wallet(v.owner)&&decimalId(v.userId)&&
 typeof v.label==='string'&&/^[^<>\p{Cc}\p{Cf}]{1,60}$/u.test(v.label)&&v.label.trim()&&
 credentials(v.clientId,v.clientSecret)&&
 (v.readOnly===undefined||typeof v.readOnly==='boolean');

function configuration(env){
 const path=env.AXO_PROJECT_X_APPS_FILE,origin=env.AXO_PUBLIC_ORIGIN;
 const url=new URL(origin);
 if(url.protocol!=='https:'||url.origin!==origin)return;
 const key=Buffer.from(env.AXO_PROJECT_X_KEY,'base64');
 if(key.length!==32||key.toString('base64')!==env.AXO_PROJECT_X_KEY)return;
 const clientId=env.AXO_PROJECT_X_CLIENT_ID,clientSecret=env.AXO_PROJECT_X_CLIENT_SECRET;
 const shared=clientId!==undefined||clientSecret!==undefined;
 if(shared&&!credentials(clientId,clientSecret))return;
 const selfServe=shared||env.AXO_PROJECT_X_SELF_SERVE==='1';
 let slots={};
 if(path){
  if(!isAbsolute(path))return;
  const meta=statSync(path);
  if(!meta.isFile()||meta.size>256*1024)return;
  slots=JSON.parse(readFileSync(path,'utf8'));
 }
 if(!slots||typeof slots!=='object'||Array.isArray(slots))return;
 const apps=new Map(),ids=new Set();
 for(const [key,v] of Object.entries(slots)){
  if(!/^[a-z][a-z0-9-]{0,47}$/.test(key)||key==='constructor'||key.startsWith('self-')||
   !validSlot(v)||ids.has(v.userId))return;
  ids.add(v.userId);
  apps.set(key,{key,label:v.label.trim(),owner:v.owner.toLowerCase(),userId:v.userId,
   clientId:v.clientId,clientSecret:v.clientSecret,readOnly:v.readOnly===true,selfServe:false});
 }
 if(apps.size||selfServe)return {apps,selfServe,shared,clientId,clientSecret,key,redirect:origin+'/api/raids/projects/x/callback'};
}

// Rebinding a slug to another app, owner, X ID or permission level invalidates
// the previous encrypted grant. Reconnecting establishes a fresh grant.
function cryptContext(a){
 return Buffer.from(JSON.stringify(['axo-x-v1',a.key,a.owner,a.userId,a.clientId,a.readOnly]));
}
function seal(key,context,grant){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(context);
 const raw=Buffer.concat([cipher.update(JSON.stringify(grant),'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),raw]).toString('base64');
}
function open(key,context,record){
 if(!record)return null;
 try{
  const raw=Buffer.from(record,'base64');
  const decipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));
  decipher.setAAD(context);
  decipher.setAuthTag(raw.subarray(12,28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString('utf8'));
 }catch{return null;}
}

function content({text,image,alt}){
 const valid=(s,max)=>typeof s==='string'&&s.isWellFormed()&&s.length<=2*max&&[...s].length<=max&&
  !/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/.test(s);
 check(valid(text,280)&&text.trim(),'Enter up to 280 characters of original post text.');
 check(alt==null||valid(alt,1000),'Use up to 1,000 characters for image description.');
 if(!image){
  check(!alt,'Attach an image before adding a description.');
  return {};
 }
 check(typeof image==='string'&&image.length<=1398127,'Upload a JPEG or PNG of at most 1 MiB.');
 const match=/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
 check(match,'Use a JPEG or PNG image.');
 const bytes=Buffer.from(match[2],'base64');
 check(bytes.length<=1048576&&bytes.toString('base64')===match[2],'Upload a JPEG or PNG of at most 1 MiB.');
 const signature=match[1]==='jpeg'
  ?bytes.subarray(0,3).toString('hex')==='ffd8ff'&&bytes.subarray(-2).toString('hex')==='ffd9'
  :bytes.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452'&&bytes.subarray(-8).toString('hex')==='49454e44ae426082';
 check(signature,'The image does not match its format.');
 return {media:match[2],description:alt};
}

export function createProjectX({env=process.env,file,now=Date.now,fetchImpl=fetch}={}){
 let config;
 if(file){
  try{config=configuration(env);}catch{/* Missing or malformed operator settings disable this feature. */}
 }
 const enabled=!!config,selfServe=!!config?.selfServe,shared=!!config?.shared;
 const db=store(file,()=>({version:1,grants:{}}));
 const pending=new Map(),busy=new Set();
 const tag=(role,value)=>createHmac('sha256',config.key).update(role+':'+value).digest('hex');
 const slotContext=(key,owner)=>Buffer.from(JSON.stringify(['axo-x-slot-v1',key,owner]));
 async function allowed(owner){
  if(!enabled||!wallet(owner))return [];
  const rows=[...config.apps.values()].filter(a=>a.owner===owner);
  if(selfServe){
   const who=tag('owner',owner);
   for(const [key,record] of Object.entries((await db.read()).slots||{})){
    if(record.owner!==who)continue;
    const slot=open(config.key,slotContext(key,owner),record.box);
    if(slot?.owner!==owner||slot.key!==key||slot.shared!==shared)continue;
    if(shared){
     if(slot.clientId!==config.clientId)continue;
     slot.clientSecret=config.clientSecret;
    }
    rows.push(slot);
   }
  }
  return rows;
 }
 async function apps(owner){
  return (await allowed(owner)).map(({key,label,readOnly,selfServe,shared})=>({key,label,readOnly,selfServe,shared:!!shared}));
 }
 async function app(owner,key){
  check(enabled,'Project X access is unavailable.',503);
  const a=(await allowed(owner)).find(r=>r.key===key);
  check(a&&a.owner===owner,'This wallet cannot manage that X account.',403);
  return a;
 }
 async function addApp({owner,label,userId,clientId,clientSecret,readOnly}){
  check(selfServe,'X app setup is disabled.',403);
  if(shared){
   check(clientId===undefined&&clientSecret===undefined,'Authorize the shared X app without entering developer credentials.');
   clientId=config.clientId;clientSecret=config.clientSecret;
  }
  const expected=shared&&typeof userId==='string'&&userId.startsWith('@')&&handle.test(userId.slice(1))?userId.slice(1).toLowerCase():null;
  check(validSlot({owner,label,userId:expected?'1':userId,clientId,clientSecret,readOnly})&&typeof readOnly==='boolean'&&
   owner===owner.toLowerCase(),shared?'Enter the project label and @handle or numeric X account ID.':
    'Enter the app label, numeric X account ID and confidential OAuth 2.0 credentials.');
  const key='self-'+randomBytes(16).toString('hex'),who=tag('owner',owner);
  const a={key,label:label.trim(),owner,userId:expected?null:userId,clientId,readOnly,selfServe:true,shared,...(expected?{expected}:{})};
  if(!shared)a.clientSecret=clientSecret;
  await db.update(data=>{
   const slots=data.slots??={};
   for(const [id,r] of Object.entries(slots)){
    if(!data.grants[id]&&!busy.has(id)&&now()-r.createdAt>=86400000)delete slots[id];
   }
   const rows=Object.values(slots);
   check(rows.length<256&&rows.filter(r=>r.owner===who).length<8,
    'No X app slots available. Remove an unused app or contact the operator.',429);
   for(const [id,r] of Object.entries(slots)){
    if(r.owner!==who)continue;
    const prior=open(config.key,slotContext(id,owner),r.box);
    check(expected?prior?.expected!==expected:prior?.userId!==userId,'You already added this X account. Check your connections.',409);
   }
   check(!slots[key]&&!data.grants[key],'Choose a new slot.',409);
   slots[key]={createdAt:now(),owner:who,box:seal(config.key,slotContext(key,owner),a)};
  });
  return {key};
 }
 async function removeApp({owner,key}){
  const a=await app(owner,key);
  check(a.selfServe,'Only self-serve apps can be removed here.',403);
  return exclusive(a,async()=>{
   clearPending(key);
   await db.update(data=>{
    check(data.slots?.[key]?.owner===tag('owner',owner),'App not found.',404);
    check(!data.grants[key],'Disconnect the X account before removing this app.',409);
    delete data.slots[key];
   });
   return {ok:true};
  });
 }
 function view(a,g){return {key:a.key,username:g.username,userId:a.userId,readOnly:a.readOnly};}
 const load=async a=>open(config.key,cryptContext(a),(await db.read()).grants[a.key]);
 const save=(a,g,checkLive)=>db.update(data=>{
  checkLive?.();
  if(a.selfServe)check(data.slots?.[a.key]&&![...config.apps.values()].some(p=>p.userId===a.userId),
   'This account cannot be linked to this app.',409);
  if(a.expected){
   // Replace a human-readable hint with the verified immutable X user ID.
   // Preserve only the public client ID in a hosted slot.
   const record=data.slots[a.key],ctx=slotContext(a.key,a.owner);
   const slot=open(config.key,ctx,record.box);
   check(slot?.shared&&slot.expected===a.expected&&!slot.userId&&decimalId(a.userId),'Start a new X connection.',409);
   slot.userId=a.userId;delete slot.expected;
   record.box=seal(config.key,ctx,slot);
  }
  // Only a completed OAuth proof can claim an account. A claimed numeric
  // ID in a pending setup form must never reserve somebody else's account.
  const claims=data.claims??={},who=tag('account',a.userId);
  check(!claims[who]||claims[who]===a.key,'This account is already linked. Disconnect it first.',409);
  claims[who]=a.key;
  data.grants[a.key]=seal(config.key,cryptContext(a),g);
 });
 async function accounts(owner){
  const list=[];
  for(const a of await allowed(owner)){
   const g=await load(a);
   if(g)list.push(view(a,g));
  }
  return list;
 }
 // Reject simultaneous mutations rather than queue a post behind another
 // approval or issue a second refresh with a single-use token.
 async function exclusive(a,fn){
  check(!busy.has(a.key),'This X account is busy. Check it again shortly.',409);
  busy.add(a.key);
  try{return await fn();}
  finally{busy.delete(a.key);}
 }
 function clearPending(key){
  for(const [state,p] of pending)if(p.key===key||p.until<=now())pending.delete(state);
 }
 async function begin({owner,session,key}){
  const a=await app(owner,key);
  check(typeof session==='string'&&session,'Sign in to your wallet again.',401);
  clearPending(key);
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(48).toString('base64url');
  pending.set(state,{owner,session,key,verifier,until:now()+300000});
  const url=new URL('https://x.com/i/oauth2/authorize');
  url.search=new URLSearchParams({response_type:'code',client_id:a.clientId,redirect_uri:config.redirect,
   scope:scopes(a).join(' '),state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
  return {url:url.href};
 }
 async function request(path,init,posting=false){
  let res;
  try{
   res=await fetchImpl('https://api.x.com/2/'+path,{...init,signal:AbortSignal.timeout(12000),redirect:'error'});
  }catch{
   if(posting)unconfirmed();
   check(false,'X is unavailable. Try again shortly.',503);
  }
  if(posting&&!res.ok&&!(res.status>=400&&res.status<500&&res.status!==408))unconfirmed();
  if(!res.ok){
   const msg=res.status===429?'X request limit reached. Try later.':
    res.status===401||path==='oauth2/token'?reconnect:
    posting?'X rejected the post. Check the account, text length and publishing permissions.':
    path.startsWith('media/')?'X rejected the image or its description. Check media access.':
    'Could not verify access with X. Check app permissions.';
   check(false,msg,res.status===429?429:502);
  }
  if(path==='oauth2/revoke')return;
  let json;
  try{json=await res.json();}catch{}
  if(!json||typeof json!=='object'||json.errors?.length){
   if(posting)unconfirmed();
   check(false,'X returned an incomplete response.',502);
  }
  return json;
 }
 function oauth(a,path,data){
  const auth=Buffer.from(a.clientId+':'+a.clientSecret).toString('base64');
  return request('oauth2/'+path,{method:'POST',headers:{authorization:'Basic '+auth,
   'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data)});
 }
 async function token(a,params,previous){
  const start=now(),v=await oauth(a,'token',params);
  const rights=new Set(typeof v.scope==='string'?v.scope.split(/\s+/):[]);
  if(rights.has('media.write'))rights.add('media');
  const refresh=v.refresh_token??previous?.refresh;
  check(/^bearer$/i.test(v.token_type)&&opaque(v.access_token)&&opaque(refresh)&&
   Number.isSafeInteger(v.expires_in)&&v.expires_in>60&&v.expires_in<=31536000&&
   (v.scope===undefined&&previous||scopes(a).every(s=>rights.has(s)))&&
   !(a.readOnly&&['media','tweet.write'].some(s=>rights.has(s))),reconnect,502);
  return {access:v.access_token,refresh,expires:start+v.expires_in*1000};
 }
 async function revoke(a,g){
  let ok=true;
  for(const token of [g.refresh,g.access]){
   try{await oauth(a,'revoke',{token});}catch{ok=false;}
  }
  return ok;
 }
 async function profile(a,g){
  const {data}=await request('users/me',{headers:{authorization:'Bearer '+g.access}});
  if(a.shared&&a.expected&&!a.userId&&decimalId(data?.id)&&typeof data.username==='string'&&data.username.toLowerCase()===a.expected)a.userId=data.id;
  check(decimalId(a.userId)&&data?.id===a.userId&&typeof data.username==='string'&&handle.test(data.username),
   'Sign in with the X account configured for this project.',403);
  return data.username;
 }
 async function finish({owner,session,state,code,checkLive}){
  const p=pending.get(state);
  check(p&&p.owner===owner&&p.session===session&&p.until>now(),'This link expired. Connect X again from the same signed wallet.',403);
  pending.delete(state);
  check(opaque(code),'X authorization was cancelled. No account was connected.');
  const a=await app(owner,p.key);
  return exclusive(a,async()=>{
   const g=await token(a,{grant_type:'authorization_code',code,code_verifier:p.verifier,redirect_uri:config.redirect});
   try{
    g.username=await profile(a,g);
    await save(a,g,checkLive);
    return view(a,g);
   }catch(e){await revoke(a,g);throw e;}
  });
 }
 async function disconnect({owner,key}){
  const a=await app(owner,key);
  return exclusive(a,async()=>{
   clearPending(key);
   const grant=await load(a);
   await db.update(data=>{
    delete data.grants[key];
    if(a.selfServe&&data.slots?.[key])data.slots[key].createdAt=now();
    for(const [who,slot] of Object.entries(data.claims||{}))if(slot===key)delete data.claims[who];
   });
   return {revoked:!!grant&&await revoke(a,grant)};
  });
 }
 async function current(a,userId){
  check(userId===a.userId,'The selected X account changed. Review the project again.',409);
  let g=await load(a);
  check(g,reconnect,409);
  if(g.expires<=now()+60000){
   g={username:g.username,...await token(a,{grant_type:'refresh_token',refresh_token:g.refresh},g)};
   // Persist the rotated grant before any subsequent API request.
   await save(a,g);
  }
  const name=await profile(a,g);
  if(name!==g.username){g.username=name;await save(a,g);}
  return g;
 }
 async function verify({owner,key,userId}){
  const a=await app(owner,key);
  return exclusive(a,async()=>view(a,await current(a,userId)));
 }
 async function publish({owner,key,userId,text,image,alt,beforeSend}){
  try{
   const a=await app(owner,key);
   check(!a.readOnly,'This X connection is read-only.',403);
   const {media,description}=content({text,image,alt});
   return await exclusive(a,async()=>{
    const g=await current(a,userId);
    const post=(route,payload)=>request(route,{method:'POST',headers:{authorization:'Bearer '+g.access,
     'content-type':'application/json'},body:JSON.stringify(payload)},route==='tweets');
    const payload={text};
    if(media){
     const {data}=await post('media/upload',{media,media_category:'tweet_image'});
     check(decimalId(data?.id)&&(!data.processing_info||data.processing_info.state==='succeeded'),
      'X has not finished processing the image. No post was sent.',502);
     if(description){
      const meta=await post('media/metadata',{id:data.id,metadata:{alt_text:{text:description}}});
      check(meta.data?.id===data.id,'Could not verify the image description. No post was sent.',502);
     }
     payload.media={media_ids:[data.id]};
    }
    if(beforeSend)await beforeSend(g.username);
    const {data}=await post('tweets',payload);
    if(!decimalId(data?.id))unconfirmed();
    return {postId:data.id,url:'https://x.com/'+g.username+'/status/'+data.id};
   });
  }catch(e){
   if(e.publicMessage){e.delivery??='not_sent';throw e;}
   unconfirmed();
  }
 }
 return {enabled,selfServe,shared,addApp,removeApp,apps,accounts,begin,finish,disconnect,verify,publish};
}
