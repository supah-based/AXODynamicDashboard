import {isAxoOrigin} from './axo-request-origin.mjs';
import {walletKey,serverMemory} from './axo-personal-model.mjs';
export function createPersonalApi({repository,session,authorize,onRead=async()=>{},onSave=async()=>{},forget=async()=>{}}){
 const owner=req=>{const s=session(req);return {wallet:s.address,key:walletKey(s.address)};};
 async function memory(req){const o=owner(req),r=await repository.read(o.key);return serverMemory(r.value,o.key);}
 async function handle(req,res,u){if(u.pathname!=='/api/personal-workspace')return false;const send=(status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};try{const o=owner(req);if(req.method==='GET'){const workspace=await repository.read(o.key);await onRead(req,o.wallet,workspace.value);send(200,{...workspace,wallet:o.wallet,ownerKey:o.key,scope:'Signed wallet private workspace'});return true;}if(!isAxoOrigin(req)||req.headers['x-axo-request']!=='1')throw Object.assign(Error('Use your signed dashboard workspace.'),{status:403});if(req.method==='DELETE'){await forget(o.wallet);send(200,await repository.remove(o.key));return true;}if(req.method!=='POST')throw Object.assign(Error('Method not supported'),{status:405});if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw Error('JSON required');let raw='',bytes=0;for await(const part of req){bytes+=part.length;if(bytes>262144)throw Object.assign(Error('Workspace too large'),{status:413});raw+=part;}const b=JSON.parse(raw);if(Object.keys(b).some(k=>!['revision','value','op'].includes(k)))throw Error('Unsupported workspace update');const before=await repository.read(o.key);let value=b.value;if(b.op==='revoke-memory'){value={...before.value,memory:{...before.value.memory,enabled:false,events:[],name:'',wishes:[],summaryOverride:''}};}else if(b.op==='revoke-telegram'||b.op==='enable-telegram'){
   if(b.op==='enable-telegram'){
    await authorize(req,'ask');
    if(!before.value.preferences.communitySharing)throw Object.assign(Error('Enable community sharing first.'),{status:400});
   }
   value={...before.value,preferences:{...before.value.preferences,telegramSince:b.op==='enable-telegram'?Date.now():0}};
  }else if(b.op==='revoke-community'){value={...before.value,preferences:{...before.value.preferences,communitySharing:false}};}else{if(b.op!==undefined)throw Error('Unsupported workspace operation');if(!authorize)throw Object.assign(Error('Holder access unavailable'),{status:503});await authorize(req,'ask');}
  // Only an explicit consent operation can set the start time. A stale browser cannot backdate it.
  if(value?.preferences&&!['enable-telegram','revoke-telegram'].includes(b.op)){
   value={...value,preferences:{...value.preferences}};
   delete value.preferences.telegramSince;
   if(before.value.preferences.telegramSince&&value.preferences.communitySharing===true)value.preferences.telegramSince=before.value.preferences.telegramSince;
  }
  const r=await repository.save(o.key,b.revision,value);owner(req);if(!r.conflict)await onSave(o.wallet,before.value,r.value);send(r.conflict?409:200,r);}catch(e){send(e.status||(/database|relation|connect|storage/i.test(e.message)?503:400),{error:e.status?e.message:'Private workspace unavailable or invalid. Your browser records are retained.',code:e.code||'workspace_unavailable'});}return true;}
 return {owner,memory,handle};
}
