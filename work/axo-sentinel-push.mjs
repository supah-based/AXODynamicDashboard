// RFC 8292. Empty push messages avoid sending wallet identity or research to push providers.
import {createPrivateKey,generateKeyPairSync,sign} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
export function pushEndpoint(value){
 if(typeof value!=='string'||value.length>2048||!/^https:\/\/(?:fcm\.googleapis\.com\/fcm\/send|updates\.push\.services\.mozilla\.com\/wpush\/v[12]|web\.push\.apple\.com)\/[a-zA-Z0-9_:=-]{18,}$/.test(value))throw Error('Unsupported push provider.');
 return value;
}
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
export async function createSentinelPush(file,transport=fetch){
 let key;
 try{
  if(file)try{key=createPrivateKey(await fs.readFile(file));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(!key){
   key=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey;
   if(file){
    await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
    await fs.writeFile(file,key.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'});
   }
  }
  const {x,y,crv}=key.export({format:'jwk'});
  if(crv!=='P-256')return null;
  const publicKey=Buffer.concat([Buffer.of(4),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url');
  async function send(endpoint){
   const aud=new URL(pushEndpoint(endpoint)).origin;
   const body=encode({typ:'JWT',alg:'ES256'})+'.'+encode({aud,exp:Math.floor(Date.now()/1000)+3600,sub:'https://www.axo.vision'});
   const jwt=body+'.'+sign('sha256',Buffer.from(body),{key,dsaEncoding:'ieee-p1363'}).toString('base64url');
   const res=await transport(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
    headers:{TTL:'300',Urgency:'normal',Authorization:'vapid t='+jwt+', k='+publicKey}});
   await res.body?.cancel();
   return res.status;
  }
  return {publicKey,send};
 }catch{return null;}
}
