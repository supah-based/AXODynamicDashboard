import {projectItems} from './axo-hatchery-items.mjs';
import {characterView,chooseCharacter,enrollment} from './axo-hatchery-character.mjs';
import {scoutGate,readScoutReceipt,solanaScout} from './axo-pet-scout.mjs';
import {rushCapability} from './axo-pet-rush-awards.mjs';
import {level,lineageKeys,pets} from './axo-pet-battle.mjs';
import Crew from './axo-hatchery-networks.cjs';
import {SiweMessage} from 'siwe';
import {id,verifyMessage} from 'ethers';
import {isAxoOrigin} from './axo-request-origin.mjs';
import {socialMissions,submitSocialMission} from './axo-hatchery-missions.mjs';
import {activateReferral,refreshReferrals,referralView} from './axo-hatchery-referrals.mjs';
import {dailyQuests} from './axo-hatchery-daily.mjs';
import {passportStatus,milestoneStatus,rewardHistory,reviewQueue,reviewFacts,claimMilestones} from './axo-hatchery-progress.mjs';

const upstream='https://axo.pet', prefix='/api/hatchery-heat';
const boardTTL=10000;
// A cosmetic level should survive browsing the lobby and choosing a stage.
// This longer window is only for the overhead art, never for XP or access.
const cosmeticTTL=15*60*1000,playTTL=75000;
const address=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?v.toLowerCase():null;
const fail=(code,message,status=400)=>Object.assign(Error(message),{code,status});
const labels=['Ice cold','Frozen','Very cold','Cold','Cool','Neutral','Warm','Heating','Hot','Very hot','Red hot alpha'];
export function heatJudgment(score){
 if(!Number.isInteger(score)||score<0||score>10)throw fail('invalid_heat','Choose a heat position from 0 to 10.');
 return {heatScore:score,verdict:score<5?'NOT_INTERESTING':score>5?'INTERESTING':'NEUTRAL',confidence:score===5?50:Math.abs(score-5)*20};
}
// Project the existing Hatchery ledger into the game. A missing reading is
// unknown. No browser-supplied XP, cooldown, name or meter enters this path.
const careKinds=['play','rest','train','cuddle'];
const meters=['happiness','energy','curiosity','bond'];
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0?x:null;
const timestamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?Date.parse(x):null;
const lineages=new Map(lineageKeys.map((key,i)=>[key,pets[i].name+' '+pets[i].affinity]));
const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v)&&!/^0x0+$/i.test(v);
function matchesOwner(d,owner){
 const wallet=d.wallet;
 if(wallet!==undefined&&address(typeof wallet==='string'?wallet:wallet?.address)!==owner)return false;
 if(wallet?.verified!==undefined&&wallet.verified!==true)return false;
 return [d,d.player,d.pet,d.pet?.nft].every(x=>x?.ownerAddress===undefined||address(x.ownerAddress)===owner);
}
// Only report what the signed Hatchery snapshot attests. No ownership,
// transfer, equipment or reward authority follows from this display.
function passportIdentity(c,d,now){
 const p=d.pet,n=p.nft,unknown={status:'unknown'};
 const key=p.lineageId??p.lineage?.id;
 const lineageId=lineages.has(key)&&lineages.get(key)===p.lineage?.label&&
  (p.lineage?.id===undefined||p.lineage.id===key)?key:null;
 const bound=address(d.player?.ownerAddress)===c.owner||address(n?.ownerAddress)===c.owner;
 const genesisId=bound&&typeof p.genesisId==='string'&&/^AXO-[0-9A-F]{10}$/.test(p.genesisId)?p.genesisId:null;
 const identity={genesisId,lineageId,nft:unknown};
 if(!genesisId||!lineageId||n?.chainId!==4663||address(n.ownerAddress)!==c.owner)return identity;
 if(n.status==='OFFCHAIN_WALLET_BOUND'){
  if([n.tokenId,n.contractAddress,n.transactionHash,n.mintedAt,n.blockNumber].every(v=>v==null))
   identity.nft={status:'unminted'};
  return identity;
 }
 if(n.status!=='MINTED_SOULBOUND'||n.standard!=='ERC721_ERC5192_ERC4906')return identity;
 // Match AXO.pet pet-nft.js. Token IDs are uint256 decimal strings and
 // must never pass through a JS number, even just for display.
 const genesisHash=id(genesisId),tokenId=BigInt(genesisHash).toString();
 const contractAddress=address(n.contractAddress),mintedAt=timestamp(n.mintedAt);
 if(!hash(n.genesisHash)||n.genesisHash.toLowerCase()!==genesisHash||n.tokenId!==tokenId||
    !contractAddress||/^0x0+$/.test(contractAddress)||!hash(n.transactionHash)||!hash(n.dnaHash)||!hash(n.stateHash)||
    !nonnegative(n.blockNumber)||!nonnegative(n.metadataRevision)||!nonnegative(n.level)||n.level>p.level||
    !mintedAt||mintedAt<0||mintedAt>now||new Date(mintedAt).toISOString()!==n.mintedAt.replace(/(\d\d:\d\d:\d\d)Z$/,'$1.000Z'))return identity;
 identity.nft={status:'minted',chainId:4663,contractAddress,tokenId,transactionHash:n.transactionHash.toLowerCase(),
  blockNumber:n.blockNumber,mintedAt};
 return identity;
}
function petXP(c,d){
 const p=d?.pet,xp=nonnegative(p?.xp);
 return c.connected&&d?.hatched===true&&xp!==null&&level(xp)===p.level?xp:null;
}
// A passport is proof of three linked accounts. Community membership and
// individual quest limits can still restrict an otherwise verified player.
function verifiedPet(c,d,t){
 if(!c.connected||!d?.hatched||!matchesOwner(d,c.owner)||petXP(c,d)===null||
    d.player?.accountStatus?.suspended===true||d.player?.walletVerified===false)return null;
 const identity=passportIdentity(c,d,t);
 const character=characterView(identity,d,passportStatus(d));
 if(!character?.identityVerified||identity.nft.status==='unknown')return null;
 return {genesisId:identity.genesisId,lineageId:identity.lineageId,xp:d.pet.xp,character};
}
const passportRequired=()=>fail('passport_required','Verify your wallet, X and Telegram in the Social Passport to play and earn XP.',403);
function companion(c,d,ready,now){
 const p=d?.pet,care=d?.player?.care,ritual=care?.dailyRitual;
 if(petXP(c,d)===null)return null;
 const vitals=Object.fromEntries(meters.map(k=>{
  const n=p.vitals?.[k];return [k,Number.isFinite(n)&&n>=0&&n<=100?Math.round(n):null];
 }));
 const actions=Object.fromEntries(careKinds.map(kind=>{
  const cuddle=kind==='cuddle',entry=cuddle?care?.petting:care?.actions?.[kind];
  const done=!cuddle&&entry?.completedToday===true;
  const next=timestamp(cuddle?entry?.nextHappinessAt:entry?.nextAvailableAt||ritual?.nextResetAt);
  const known=cuddle?entry?.available===true:entry?.completedToday===false&&entry?.available!==false;
  const blocked=c.pendingCare?.get(kind);
  if(done||blocked&&blocked<=now)c.pendingCare?.delete(kind);
  const uncertain=!!c.pendingCare?.has(kind);
  return [kind,{done,available:!uncertain&&known&&(cuddle||ready),uncertain,next}];
 }));
 const identity=passportIdentity(c,d,now);
 const epoch=d.ledger?.currentEpochId;
 return {name:String(p.name||'AXO').slice(0,40),level:p.level,xp:p.xp,lineage:String(p.lineage?.label||'').slice(0,60),
  ...identity,character:characterView(identity,d,passportStatus(d)),vitals,actions,streak:nonnegative(care?.streak),reset:timestamp(ritual?.nextResetAt),
  epoch:/^AXO-\d{4}-W\d{2}$/.test(epoch)?epoch:null,epochXp:nonnegative(d.ledger?.currentEpochXp)};
}
// A separate native session per signed Streams session. Cookies and signatures never
// enter public snapshots, logs, local storage or the community research database.
export function createHatcheryHeat({session,scouts,rushAwards,fetchImpl=fetch,now=Date.now}={}){
 const clients=new Map();
 function client(req){
  const s=session(req),owner=address(s.address);
  if(!owner||!s.id||!Number.isFinite(s.expiresAt)||s.expiresAt<=now())throw fail('wallet_required','Connect and verify your wallet first.',401);
  for(const [id,c]of clients)if(c.expiresAt<=now())clients.delete(id);
  let c=clients.get(s.id);
  if(c&&c.owner!==owner){clients.delete(s.id);c=null;}
  if(!c){if(clients.size>=2000)throw fail('busy','Hatchery connections are busy. Try again shortly.',503);c={owner,expiresAt:s.expiresAt,cookies:new Map(),connected:false,challenge:null,busy:false,pendingCare:new Map(),uncertain:new Set(),calls:[]};clients.set(s.id,c);}
  return c;
 }
 function live(req,c){if(client(req)!==c)throw fail('wallet_changed','Your wallet session changed. Reconnect Hatchery.',401);}
 // Keep gameplay access separate from read-only level and portrait lookups.
 function cachedPetXP(req,owner,withIdentity=false){
  let s;
  try{s=session(req);}catch{return null;}
  const t=now(),c=clients.get(s?.id),d=c?.board,play=withIdentity==='play';
  const checkedAt=play?c?.playAt:c?.checkedAt;
  if(!s?.id||!Number.isFinite(s.expiresAt)||s.expiresAt<=t||address(s.address)!==owner||
     !c||c.owner!==owner||c.expiresAt<=t||(!play&&c.busy)||!d||!checkedAt||
     t<checkedAt||t-checkedAt>=(play?playTTL:cosmeticTTL)||!matchesOwner(d,owner))return null;
  if(d.wallet===undefined&&![d,d.player,d.pet,d.pet?.nft].some(row=>address(row?.ownerAddress)===owner))return null;
  if(play)return c.playProof;
  const xp=petXP(c,d);
  if(!withIdentity||xp===null)return xp;
  const {genesisId,lineageId,nft}=passportIdentity(c,d,t);
  if(!genesisId||!lineageId||nft.status==='unknown')return null;
  const character=characterView({genesisId,lineageId,nft},d,passportStatus(d));
  return {genesisId,lineageId,xp,...(character?.locked?{character}:{})};
 }
 // A new game or signed action refreshes proof after a short cooldown.
 // The synchronous reader also serves in-progress room ticks without RPC.
 cachedPetXP.refresh=async(req,owner,force=false)=>{
  const c=client(req);
  if(!c.connected||owner!==c.owner)throw passportRequired();
  const valid=()=>cachedPetXP(req,owner,'play');
  if(!force&&now()-c.checkedAt<30000&&valid())return valid();
  if(!c.playRead){
   if(c.busy)throw fail('in_progress','Finish reconnecting your passport first.',409);
   limit(c);
   c.playRead=board(req,c).catch(e=>{c.checkedAt=c.playAt=0;throw e;}).finally(()=>{c.playRead=null;});
  }
  await c.playRead;live(req,c);
  const proof=valid();
  if(!proof)throw passportRequired();
  return proof;
 };
 async function activeBoard(req,c){
  if(!c.connected)throw fail('hatchery_sign_in_required','Sign in to AXO.pet first.',401);
  const d=await board(req,c);
  if(!verifiedPet(c,d,now()))throw passportRequired();
  return d;
 }
 function disconnect(c){
  c.playAt=0;c.playProof=null;c.sessionRev=(c.sessionRev||0)+1;
  c.cookies.clear();c.connected=false;c.board=null;c.checkedAt=0;c.offer=c.challenge=null;
  c.friendSeq=(c.friendSeq||0)+1;c.friends=null;c.friendCheckAt=0;c.friendRetryAfter=0;
 }
 function limit(c){c.calls=c.calls.filter(t=>t>now()-60000);if(c.calls.length>=30)throw fail('rate_limit','Wait a moment before checking Hatchery again.',429);c.calls.push(now());}
 function cookieHeader(c){return [...c.cookies].filter(([,v])=>v.expiresAt>now()).map(([k,v])=>k+'='+v.value).join('; ');}
 function cookies(c,headers){for(const raw of headers.getSetCookie?.()||[]){
  const parts=raw.split(';').map(v=>v.trim()),equal=parts[0].indexOf('='),name=parts[0].slice(0,equal),value=parts[0].slice(equal+1);
  if(equal<1||!/^[-\w]+$/.test(name)||/[\r\n;]/.test(value))continue;
  const domain=parts.find(v=>/^domain=/i.test(v))?.slice(7).replace(/^\./,'').toLowerCase();if(domain&&domain!=='axo.pet')continue;
  const maxAge=parts.find(v=>/^max-age=/i.test(v))?.slice(8),expires=parts.find(v=>/^expires=/i.test(v))?.slice(8);
  const expiresAt=maxAge!==undefined?now()+Number(maxAge)*1000:expires?Date.parse(expires):c.expiresAt;
  if(Number.isFinite(expiresAt)&&expiresAt>now()&&value)c.cookies.set(name,{value,expiresAt:Math.min(c.expiresAt,expiresAt)});else c.cookies.delete(name);
 }}
 async function native(c,path,body,timeout=15000){
  let r;try{r=await fetchImpl(upstream+path,{method:body===undefined?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(timeout),headers:{accept:'application/json','content-type':'application/json',origin:upstream,cookie:cookieHeader(c)},...(body===undefined?{}:{body:JSON.stringify(body)})});}catch{throw fail('upstream_unavailable','Hatchery did not respond. No receipt is confirmed.',502);}
  cookies(c,r.headers);
  if(Number(r.headers.get('content-length'))>1048576)throw fail('upstream_response','Hatchery returned an unexpected response.',502);
  let raw='';try{for await(const chunk of r.body){raw+=Buffer.from(chunk).toString('utf8');if(Buffer.byteLength(raw)>1048576){await r.body.cancel?.().catch(()=>{});throw Error();}}}catch{throw fail('upstream_response','Hatchery returned an incomplete response. No receipt is confirmed.',502);}
  let d;try{d=JSON.parse(raw);}catch{throw fail('upstream_response','Hatchery returned an incomplete response. No receipt is confirmed.',502);}
  if(!r.ok){const code=typeof d.error==='string'&&/^[a-z_]{1,80}$/.test(d.error)?d.error:'hatchery_rejected';if(r.status===401)disconnect(c);throw fail(code,'Hatchery could not accept this request. Refresh your connection or check your passport.',r.status>=500?502:r.status);}
  return d;
 }
 async function board(req,c){
  const sessionRev=c.sessionRev;
  const s=await native(c,'/api/wallet/session');live(req,c);
  if(s.connected!==true||address(s.address)!==c.owner){disconnect(c);throw fail('hatchery_sign_in_required','Connect this wallet to Hatchery to make a heat call.',401);}
  const d=await native(c,'/api/hatchery');live(req,c);
  if(d&&!matchesOwner(d,c.owner)){
   disconnect(c);
   throw fail('wallet_mismatch','Hatchery returned a different wallet. Reconnect this wallet to Hatchery.',401);
  }
  if(!d||typeof d.hatched!=='boolean'||d.hatched&&!Array.isArray(d.projectQuests))throw fail('upstream_response','Hatchery project state is unavailable. No vote was sent.',502);
  if(!d.hatched)d.projectQuests=[];
  if(sessionRev!==c.sessionRev)throw fail('wallet_changed','Reconnect your wallet to AXO.pet.',401);
  c.connected=true;c.board=d;c.checkedAt=c.playAt=now();
  c.playProof=verifiedPet(c,d,c.checkedAt);return d;
 }
 function view(c,d=c.board){
  const access=!!verifiedPet(c,d,now());
  const passport=access&&(d?.player?.participation?.complete===true||d?.dailyPromotionQuest?.prerequisitesMet===true),canonical=d?.canonicalAxoCorroboration;
  const summary={version:1,connected:c.connected,wallet:c.owner,checkedAt:c.checkedAt||null,hatched:d?.hatched===true,passportReady:passport,petAccess:access,
   referrals:referralView(c,d,now()),enrollment:enrollment(d),
   pet:companion(c,d,passport,now()),
   passport:passportStatus(d),missions:socialMissions(c,d,now()),
   milestones:milestoneStatus(d,now()),rewards:rewardHistory(d),
   scoutRush:c.connected&&rushAwards?.enabled?rushCapability(d):null,
   scout:c.connected&&d?scoutGate(d,now()):null,
   solanaScout:c.connected&&solanaScout(d)?{...solanaScout(d),gate:scoutGate(d,now(),true)}:null,
   nominations:c.connected&&Array.isArray(d?.crossChainNominations)?d.crossChainNominations.slice(0,40).flatMap(n=>{
    const chain=Crew.resolve(n),p=Crew.exact(chain,n?.address);
    if(!p||chain==='solana'&&n.caipNetworkId!==Crew.solanaNetwork)return [];
    return [{...p,xp:Number.isSafeInteger(n.xpAwarded)&&n.xpAwarded>=0?n.xpAwarded:null}];
   }):[],
   projects:c.connected?reviewQueue(d).map(p=>{
    const a=address(p.address),done=p.completedByPlayer===true,uncertain=c.uncertain.has(a)&&!done;
    const facts=reviewFacts(d,p);
    const gate=canonical?.required===true&&canonical.complete!==true&&canonical.questAccessComplete!==true&&!facts.canonical;
    const validTask=p.task?.type==='contract_scout'&&typeof p.task.id==='string'&&p.task.id.length>0&&p.task.id.length<=160&&
     (p.task.fixedEntity==null||address(p.task.fixedEntity)===a);
    const reason=done?'Heat call already saved':uncertain?'Receipt unconfirmed. Check Hatchery before trying again.':
     !d.hatched?'Hatch your Axo in Hatchery first':!passport?'Complete your Hatchery passport first':
     gate?'Make your current AXO heat call first':p.accepting!==true?'Review window closed':!validTask?'Current review task unavailable':'';
    const score=p.userJudgment?.heatScore;
    return {address:a,...facts,accepting:p.accepting===true,completed:done,
     heatScore:done&&Number.isInteger(score)&&score>=0&&score<=10?score:null,
     uncertain,canVote:!reason,reason:reason||'Choose your heat position'};
   }):[]};
  if(!access){
   for(const action of Object.values(summary.pet?.actions||{}))action.available=false;
   for(const gate of [summary.scout,summary.solanaScout?.gate,summary.scoutRush]){
    if(gate){gate.available=false;gate.eligible=false;gate.reason=passportRequired().message;}
   }
   if(summary.milestones)summary.milestones.canClaim=false;
   if(summary.referrals)summary.referrals.canActivate=false;
  }
  return {...summary,items:projectItems(d,summary),daily:access?dailyQuests(d,summary,now()):null};
 }
 async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>8192)throw fail('body_too_large','Request is too large.',413);}try{const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();return v;}catch{throw fail('invalid_body','Use a valid heat request.');}}
 const send=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
 async function handle(req,res,u){
  if(!u.pathname.startsWith(prefix))return false;
  try{
   const route=u.pathname.slice(prefix.length);
   if(!['','/challenge','/verify','/character','/hatch','/vote','/care','/scout-preview','/scout','/scout-rush','/disconnect','/social','/claim','/membership','/referrals/activate'].includes(route))throw fail('not_found','Unknown Hatchery operation.',404);
   if(req.method!==(route?'POST':'GET'))throw fail('method','Unsupported Hatchery operation.',405);
   if(route&&(!isAxoOrigin(req)||req.headers['x-axo-request']!=='1'||!(req.headers['content-type']||'').startsWith('application/json')))throw fail('origin','Use the dashboard to make a heat call.',403);
   const c=client(req);limit(c);
   const friends=u.searchParams.get('referrals')==='1',force=u.searchParams.get('refresh')==='1';
   if(!route){
    if(!c.connected)return send(res,200,view(c)),true;
    if(!c.checkedAt||now()-c.checkedAt>=boardTTL||force)await board(req,c);
    if(friends&&!c.busy)await refreshReferrals(c,native,now,force);
    live(req,c);send(res,200,view(c));return true;
   }
   const input=await body(req);live(req,c);
   if(Object.hasOwn(input,'owner')&&address(input.owner)!==c.owner)throw fail('wallet_changed','Reconnect the same Hatchery wallet first.',401);
   if(c.busy||c.playRead)throw fail('in_progress','A Hatchery request is already running. Please wait.',409);
   c.busy=true;
   try{
    if(route==='/disconnect'){disconnect(c);send(res,200,view(c));return true;}
    if(route==='/challenge'){
     c.challenge=null;
     const d=await native(c,'/api/wallet/challenge',{address:c.owner});live(req,c);
     let m;try{m=new SiweMessage(d.message);}catch{throw fail('invalid_challenge','Hatchery sign-in could not be verified.',502);}
     const expiry=Date.parse(m.expirationTime),issued=Date.parse(m.issuedAt);
     if(m.domain!=='axo.pet'||m.uri!==upstream||m.version!=='1'||Number(m.chainId)!==4663||address(m.address)!==c.owner||!Number.isFinite(expiry)||expiry<=now()||expiry>now()+310000||!Number.isFinite(issued)||issued>now()+30000||now()-issued>60000||!m.nonce||m.resources?.length||m.statement!=='Sign in to AXO. This does not submit a transaction or grant token approval.')throw fail('invalid_challenge','Hatchery sign-in could not be verified.',502);
     c.challenge={message:d.message,expiresAt:expiry};send(res,200,{message:d.message,expiresAt:expiry,chainId:4663,origin:upstream});return true;
    }
    if(route==='/verify'){
     const challenge=c.challenge;c.challenge=null;
     if(!challenge||challenge.expiresAt<=now()||typeof input.signature!=='string'||input.signature.length>1024)throw fail('challenge_expired','Request a new Hatchery sign-in.',401);
     let signer;try{signer=address(verifyMessage(challenge.message,input.signature));}catch{}
     if(signer!==c.owner)throw fail('signature_mismatch','The signature does not match this wallet.',401);
     const d=await native(c,'/api/wallet/verify',{address:c.owner,signature:input.signature});live(req,c);
     if(d.connected!==true||address(d.address)!==c.owner){disconnect(c);throw fail('wallet_mismatch','Hatchery returned a different wallet. No vote was sent.',401);}
     await board(req,c);
     if(friends)await refreshReferrals(c,native,now,true);
     live(req,c);send(res,200,view(c));return true;
    }
    if(route==='/character'){
     if(!c.connected||address(input.owner)!==c.owner)throw fail('wallet_changed','Connect the same wallet to AXO.pet first.',401);
     await chooseCharacter(input,async()=>view(c,await activeBoard(req,c)).pet,fields=>{
      live(req,c);c.checkedAt=0;
      return native(c,'/api/hatchery/arena/form',fields);
     });
     live(req,c);send(res,200,view(c));return true;
    }
    if(route==='/hatch'){
     if(!c.connected||address(input.owner)!==c.owner)throw fail('wallet_changed','Connect the same wallet to AXO.pet first.',401);
     const name=typeof input.name==='string'?input.name.trim():'';
     if(Object.keys(input).some(k=>!['owner','name'].includes(k))||!/^[\p{L}\d][\p{L}\p{M}\d '’-]{1,19}$/u.test(name))
      throw fail('invalid_request','Choose 2–20 letters, numbers, spaces or hyphens.',400);
     const prior=await board(req,c);
     // A retry can only resume the existing passport. Never retry a write on timeout.
     if(!prior.hatched){
      if(!enrollment(prior)?.canHatch)throw fail('passport_required','Verify a unique X and Telegram account on AXO.pet before hatching.',409);
      c.checkedAt=0;
      try{await native(c,'/api/hatchery/hatch',{name});}
      catch(e){
       if(!c.connected||e.status<500&&e.status!==409)throw e;
      }
      live(req,c);
      const after=await board(req,c);
      if(!after.hatched)throw fail('hatch_unknown','Hatch unconfirmed. Refresh the passport to check AXO.pet.',502);
     }
     if(friends)await refreshReferrals(c,native,now,true);
     live(req,c);send(res,200,view(c));return true;
    }
    if(route==='/social'||route==='/claim'||route==='/membership'||route==='/referrals/activate'){
     if(!c.connected||address(input.owner)!==c.owner)throw fail('wallet_changed','Reconnect the same Hatchery wallet first.',401);
     if(route!=='/social'&&Object.keys(input).some(k=>k!=='owner'))throw fail('invalid_request','Only the current wallet is needed.');
     const refresh=()=>route==='/membership'?board(req,c):activeBoard(req,c),d=await refresh();
     if(!d.hatched)throw fail('hatch_required','Hatch your pet first.',409);
     let receipt;
     if(route==='/referrals/activate'){
      receipt=await activateReferral({c,d,native,now,live:()=>live(req,c),refresh});
     }else if(route==='/social'){
      receipt=await submitSocialMission({c,d,input,now,native,live:()=>live(req,c),refresh});
     }else if(route==='/claim'){
      receipt=await claimMilestones({d,now,refresh,submit:async()=>{
       c.checkedAt=0;
       const result=await native(c,'/api/hatchery/milestones/claim',{});
       live(req,c);return result;
      }});
     }else{
      if(!passportStatus(d).telegram)throw fail('telegram_required','Connect Telegram on AXO.pet first.',409);
      c.checkedAt=0;
      await native(c,'/api/hatchery/social/telegram/membership',{});live(req,c);
      if(!passportStatus(await refresh()).member)throw fail('membership_unconfirmed','Join the AXO Telegram and check membership again.',409);
      receipt={member:true};
     }
     live(req,c);send(res,200,{...view(c),receipt});return true;
    }
    if(route==='/scout-rush'){
     if(!rushAwards?.enabled)throw fail('rush_disabled','This host has not enabled Hatchery duel awards.',503);
     if(address(input.owner)!==c.owner)throw fail('wallet_changed','Reconnect the same wallet.',401);
     if(!c.connected)throw fail('hatchery_sign_in_required','Sign in to AXO.pet before claiming.',401);
     if(Object.keys(input).some(k=>k!=='owner'&&k!=='gameId'))throw fail('invalid_request','Only a duel ID can be submitted.',400);
     const receipt=await rushAwards.claim({owner:c.owner,gameId:input.gameId,live:()=>live(req,c),
      board:()=>activeBoard(req,c),submit:proof=>native(c,'/api/hatchery/scout-rush',proof)});
     live(req,c);send(res,200,{...view(c),receipt});return true;
    }
    if(route==='/scout-preview'||route==='/scout'){
     if(!scouts)throw fail('scout_offline','Scouting is unavailable.',503);
     if(address(input.owner)!==c.owner)throw fail('wallet_changed','Reconnect the same wallet.',401);
     const preview=route==='/scout-preview',saved=c.offer;
     c.offer=null;
     if(!preview&&(!saved||saved.expires<=now()||input.id!==saved.id||Object.keys(input).some(k=>!['owner','id','share','radar'].includes(k))))
      throw fail('expired_preview','Check the contract again before feeding.',409);
     const authorized=await activeBoard(req,c);
     const offer=preview?await scouts.prepare(c.owner,input):saved;
     live(req,c);
     const solana=offer.chain==='solana',nativeFeed=offer.source==='hatchery';
     let before,gate;
     if(nativeFeed){
      if(!c.connected)throw fail('hatchery_sign_in_required','Sign in to AXO.pet first.',401);
      before=authorized;
      const current=view(c,before);gate=solana?scoutGate(before,now(),true):current.scout;
      if(!current.pet||!gate?.available)throw fail('quest_unavailable',gate?.reason||'Verify your Hatchery pet first.',409);
      if(current.nominations.some(p=>p.chain===offer.chain&&p.address===offer.address)||
       offer.chain==='robinhood'&&current.projects.some(p=>p.address===offer.address))
       throw fail('known_scout','Already listed in your Hatchery. Open AXO.pet for the existing receipt or Crew review.',409);
     }
     if(preview){
      c.offer=offer;send(res,200,{wallet:c.owner,offer,gate});return true;
     }
     if(offer.expires<=now())throw fail('expired_preview','Check the contract again before feeding.',409);
     await scouts.reserve(c.owner,offer,input.share,input.radar);
     let award,attempted=false,received=false;
     try{
      live(req,c);
      if(nativeFeed){
       const data=(solana?Crew.solanaNetwork:'eip155:'+Crew.networks[offer.chain].id)+':'+offer.address;
       attempted=true;
       const result=await native(c,'/api/hatchery/feed',{type:'contract_scout',taskId:'auto_chain_project',data});
       received=true;live(req,c);c.checkedAt=0;
       const after=await board(req,c);
       award=readScoutReceipt(offer,before,result,after);
      }
     }catch(e){
      if(!attempted||!received&&e.status>=400&&e.status<500&&e.status!==408){
       await scouts.discard(c.owner,offer.id);
       throw e;
      }
      c.checkedAt=0;
      throw fail('scout_uncertain','Receipt unconfirmed. Check AXO.pet before trying again. Scout log has the exact address.',502);
     }
     const receipt=await scouts.complete(c.owner,offer,award);
     live(req,c);send(res,200,{...view(c),receipt});return true;
    }
    if(route==='/care'){
     const kind=input.action;
     if(!c.connected||address(input.owner)!==c.owner)throw fail('wallet_changed','Reconnect the same Hatchery wallet first.',401);
     if(!careKinds.includes(kind))throw fail('invalid_care','Choose a Hatchery care activity.');
     const before=view(c,await activeBoard(req,c)).pet;
     if(!before?.actions[kind].available)throw fail('care_locked','This activity is unavailable. Check your passport or reset time.',409);
     const cuddle=kind==='cuddle';
     // Block blind retries across a timeout, even if the request lost its response.
     c.pendingCare.set(kind,cuddle?now()+60000:before.reset>now()?before.reset:now()+86400000);
     try{
      await native(c,cuddle?'/api/hatchery/pet':'/api/hatchery/care',cuddle?{durationMs:120,interaction:'QUICK_CUDDLE'}:{action:kind});
     }catch(e){if(e.status<500)c.pendingCare.delete(kind);else c.checkedAt=0;throw e;}
     live(req,c);c.checkedAt=0;
     const after=view(c,await board(req,c)).pet;
     const confirmed=after&&before.lineage===after.lineage&&(cuddle?
      after.actions.cuddle.next>now()||meters.some(k=>before.vitals[k]!=null&&after.vitals[k]>before.vitals[k]):
      after.actions[kind].done);
     if(!confirmed)throw fail('care_unconfirmed','Check your AXO.pet progress. This action could not be confirmed.',502);
     c.pendingCare.delete(kind);
     send(res,200,{...view(c),careReceipt:{action:kind,checkedAt:c.checkedAt}});return true;
    }
    const a=address(input.address),judgment=heatJudgment(input.heatScore);if(!a||Crew.resolve(input,'robinhood')!=='robinhood')throw fail('invalid_project','Choose an exact Robinhood project.');
    if(!c.connected)throw fail('hatchery_sign_in_required','Connect Hatchery before making a heat call.',401);
    const d=await activeBoard(req,c),project=reviewQueue(d).find(p=>address(p.address)===a),v=view(c,d).projects.find(p=>p.address===a);
    if(!project||!v?.canVote)throw fail('vote_unavailable',v?.reason||'This project is not open for your current Hatchery review.',409);
    if(project.task.type!=='contract_scout'||typeof project.task.id!=='string'||project.task.id.length>160)throw fail('task_unavailable','Current Hatchery review task unavailable.',409);
    let result;try{result=await native(c,'/api/hatchery/feed',{taskId:project.task.id,type:'contract_scout',data:a,...judgment});}catch(e){if(e.status>=500)c.uncertain.add(a);throw e;}live(req,c);
    const receipt=result?.result;
    const uncertain=()=>{c.uncertain.add(a);return fail('receipt_unconfirmed','Hatchery has not returned a verifiable receipt. Check before trying again.',502);};
    c.checkedAt=0;
    if(!receipt||!matchesOwner(result,c.owner)||receipt.duplicate===true||receipt.judgmentRecorded===false||
       receipt.heatScore!==judgment.heatScore||receipt.address!=null&&address(receipt.address)!==a||
       receipt.projectQuestId!=null&&project.id!=null&&receipt.projectQuestId!==project.id||
       typeof receipt.epochId!=='string'||!/^AXO-\d{4}-W\d{2}$/.test(receipt.epochId)||
       !Number.isSafeInteger(receipt.xpAwarded)||receipt.xpAwarded<0||receipt.xpAwarded>1000000)throw uncertain();
    let after;
    try{after=await board(req,c);}catch(e){if(e.status===401)throw e;throw uncertain();}
    const saved=reviewQueue(after).find(p=>address(p.address)===a);
    // The very first canonical call can publish a new project. That call
    // satisfies onboarding while the weekly Crew ballot stays open.
    const onboarding=v.canonical&&d.canonicalAxoCorroboration?.complete!==true&&receipt.judgmentRecorded===true&&
     after.canonicalAxoCorroboration?.complete===true&&saved&&reviewFacts(after,saved).canonical;
    if(!saved||!saved.completedByPlayer&&!onboarding||saved.userJudgment?.heatScore!=null&&saved.userJudgment.heatScore!==receipt.heatScore||
       saved.completion?.epochId!=null&&saved.completion.epochId!==receipt.epochId||
       after.ledger?.currentEpochId!=null&&after.ledger.currentEpochId!==receipt.epochId)throw uncertain();
    live(req,c);send(res,200,{...view(c),receipt:{address:a,heatScore:receipt.heatScore,label:labels[receipt.heatScore],epochId:receipt.epochId,xpAwarded:receipt.xpAwarded}});return true;
   }finally{c.busy=false;}
  }catch(e){send(res,e.status||502,{version:1,code:e.code||'hatchery_unavailable',error:e.status?e.message:'Hatchery is unavailable. No receipt is confirmed.'});return true;}
 }
 return {handle,cachedPetXP};
}
