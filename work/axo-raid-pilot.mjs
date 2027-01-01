// Public AXO room health is informational. It never grants access to the
// Telegram room, waives a project lock or certifies a particular wallet.
import {AXO} from './axo-identity.mjs';
import {ACCESS_TIERS} from './axo-access.mjs';
import {checkRaidConfiguration} from './axo-raid-telegram.mjs';
import {createProjectTokenReader} from './axo-project-raids-token.mjs';
import {createProjectLock} from './axo-project-lock.mjs';
import {check} from './axo-community-store.mjs';

const offline=Object.freeze({
 enabled:false,paused:false,ready:false,checkedAt:null,telegram:'offline',
 token:'offline',blockAt:null,liveRaids:0,liveHunts:0
});
async function checkToken(options){
 // Read the canonical contract's own ERC-20 interface. No member addresses
 // are sent. The read tests RPC, supply and precision, not holder eligibility.
 const reader=createProjectTokenReader(options);
 const {blockAt,decimals}=await reader({
  chain:AXO.chain,token:AXO.address,threshold:ACCESS_TIERS.find(t=>t.id==='holder').tokens
 },AXO.address);
 check(decimals===AXO.decimals,'AXO precision did not match the canonical contract.',503);
 return blockAt;
}
async function checkTelegram(options){
 // Separate transport cache. An anonymous read must never warm the
 // authorization cache used for real round creation or change its identity.
 const result=await checkRaidConfiguration(options);
 check(result.pilot,'Enable the AXO pilot and verify the configured community.',503);
 return result;
}

export function createPilotReadiness({env,fetchImpl,now,bot,read}){
 const options={env,fetchImpl,now};
 let snapshot,pending;
 async function probe(){
  const [telegram,token]=await Promise.allSettled([checkTelegram(options),checkToken(options)]);
  return {
   checkedAt:now(),telegram:telegram.status==='fulfilled'?'verified':'unavailable',
   blockAt:token.status==='fulfilled'?token.value:null
  };
 }
 return async function pilot(){
  if(!bot.enabled)return offline;
  // Validate the configured chat's private store before reading Telegram.
  await read();
  const elapsed=now()-snapshot?.checkedAt;
  if(!snapshot||elapsed<0||elapsed>=60000){
   pending??=probe().then(result=>snapshot=result).finally(()=>{pending=null;});
   await pending;
  }
  // Inspect current rounds without expire(), flush(), writes or Telegram edits.
  const data=await read(),t=now(),paused=!!data.paused;
  const {telegram,checkedAt,blockAt}=snapshot;
  const current=Number.isSafeInteger(blockAt)&&t-blockAt<=90000&&t-blockAt>=-10000;
  const live=type=>paused?0:data.rooms.filter(r=>!r.done&&r.end>t&&r.type===type).length;
  return {enabled:true,paused,ready:!paused&&telegram==='verified'&&current,checkedAt,telegram,
   token:current?'verified':'unavailable',blockAt:current?blockAt:null,
   liveRaids:live('raid'),liveHunts:live('hunt')};
 };
}

// Run only in the VPS operator's service environment. Validate the dedicated
// bot before using a credential and do not disclose the destination or sender.
export async function inspectPilot({env=process.env,fetchImpl=fetch,now=Date.now}={}){
 check(env.AXO_RAIDS_ENABLED==='1'&&/^-\d{5,18}$/.test(String(env.AXO_RAID_CHAT_ID||'').trim()),
  'Enable the AXO pilot and configure its reserved chat first.',503);
 const options={env,fetchImpl,now,requireDedicated:true};
 const {projects}=await checkTelegram(options);
 const blockAt=await checkToken(options);
 let lockAmount=null;
 if(projects){
  const lock=createProjectLock(options);
  // Verify GemPad network, implementation and AXO decimals without
  // querying any operator's wallet or lock.
  await lock.readiness();
  lockAmount=lock.config.amount;
 }
 return {projects,blockAt,lockAmount};
}

if(import.meta.main){
 try{
  const {projects,blockAt,lockAmount}=await inspectPilot();
  console.log('AXO pilot · dedicated bot identity and admin permissions verified.');
  console.log('Robinhood · AXO token read at '+new Date(blockAt).toISOString()+'.');
  console.log(projects?'GemPad · locker lookup succeeded. Registration threshold '+lockAmount+' AXO.':'Project registration is disabled.');
  console.log('No messages, transactions or registration changes. Verify receiver forwarding and any project lock separately.');
 }catch(error){
  console.error(error.publicMessage||'AXO pilot read check failed.');
  process.exitCode=1;
 }
}
