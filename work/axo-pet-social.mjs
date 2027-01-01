// X is an optional profile link. Arena admission uses the verified Hatchery passport.
// No social token, handle or wallet address is copied into arena packets.
import {createHash,randomBytes} from 'node:crypto';
import {publicOrigin} from './axo-request-origin.mjs';
import {check,send,id} from './axo-community-store.mjs';

export function xLinker({db,identity,now,config=process.env,request=fetch}){
 const client=config.AXO_ARENA_X_CLIENT_ID,secret=config.AXO_ARENA_X_CLIENT_SECRET;
 const pending=new Map(),enabled=!!(client&&secret);
 const view=(data,owner)=>({enabled,handle:owner&&data.social?.[owner]?.handle||null});
 async function action(req,res,owner,d){
  const origin=req.headers.origin;
  const redirect=origin+'/pet/';
  const update=record=>db.update(data=>{
   check(identity(req,record)===owner,'Verify the same wallet again.',401);
   data.social??={};
   if(!record){delete data.social[owner];return;}
   check(!Object.entries(data.social).some(([address,row])=>address!==owner&&row.id===record.id),'That X account is already linked to another wallet.',409);
   data.social[owner]=record;
  });
  const clean=()=>{for(const [state,p] of pending)if(now()>=p.until||p.owner===owner)pending.delete(state);};
  if(d.action==='unlink'){clean();await update(null);return send(res,{ok:true});}
  check(enabled,'X linking has not been configured on this server.',503);
  check(origin===publicOrigin()||origin==='http://127.0.0.1:43187','Use the public site or the loopback address.',403);
  if(d.action==='start'){
   clean();check(pending.size<512,'Too many requests. Try again later.',429);
   const state=id(),verifier=randomBytes(48).toString('base64url');
   pending.set(state,{owner,origin,verifier,until:now()+300000});
   const params=new URLSearchParams({response_type:'code',client_id:client,redirect_uri:redirect,
    scope:'tweet.read users.read',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
   return send(res,{url:'https://x.com/i/oauth2/authorize?'+params});
  }
  const p=pending.get(d.state);
  check(d.action==='finish'&&p?.owner===owner&&p.origin===origin&&now()<p.until,'Link expired. Start a new connection from your wallet.',409);
  pending.delete(d.state);
  check(typeof d.code==='string'&&d.code.length>0&&d.code.length<2048,'X did not return a valid sign-in code.');
  const opts={redirect:'error',signal:AbortSignal.timeout(10500)};
  const auth=Buffer.from(client+':'+secret).toString('base64');
  const access=await request('https://api.x.com/2/oauth2/token',{...opts,method:'POST',
   headers:{Authorization:'Basic '+auth,'content-type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({code:d.code,grant_type:'authorization_code',redirect_uri:redirect,code_verifier:p.verifier,client_id:client})});
  check(access.ok,'X declined sign-in. Please reconnect.',502);
  const token=(await access.json()).access_token;
  check(typeof token==='string'&&token,'X did not issue a user token.',502);
  const response=await request('https://api.x.com/2/users/me',{...opts,headers:{Authorization:'Bearer '+token}});
  check(response.ok,'X profile access is unavailable.',502);
  const user=(await response.json()).data;
  check(typeof user?.id==='string'&&/^[1-9]\d{0,24}$/.test(user.id)&&/^[A-Za-z0-9_]{1,15}$/.test(user.username||''),'X account could not be verified.',502);
  await update({id:user.id,handle:user.username,at:now()});
  return send(res,{ok:true});
 }
 return {action,view};
}
