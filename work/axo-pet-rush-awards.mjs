// Only a server-settled duel can enter this queue. Native XP belongs to the
// Hatchery, so this service stores confirmations and never adjusts those totals.
import {createHmac,createHash} from 'node:crypto';

const ttl=86400000;
const match=id=>typeof id==='string'&&/^[\w-]{24}$/.test(id);
const epoch=id=>typeof id==='string'&&/^AXO-\d{4}-W\d{2}$/.test(id);
const possible=g=>2*g.correct+2*Number(g.correct>g.rivalCorrect);
const valid=(g,t)=>match(g.gameId)&&Number.isSafeInteger(g.finishedAt)&&g.finishedAt<=t&&t-g.finishedAt<ttl&&
 [g.correct,g.rivalCorrect,g.answered,g.rivalAnswered].every(Number.isSafeInteger)&&
 g.answered>=2&&g.answered<=3&&g.rivalAnswered>=2&&g.rivalAnswered<=3&&
 g.correct>0&&g.correct<=g.answered&&g.rivalCorrect>=0&&g.rivalCorrect<=g.rivalAnswered;
const reject=(code,message,status=409)=>{throw Object.assign(Error(message),{code,status});};
const unconfirmed=()=>reject('rush_unconfirmed','XP is unconfirmed. Check the same duel again to recover the receipt.',502);
const publicReceipt=r=>({version:1,id:r.id,gameId:r.gameId,owner:r.owner,epochId:r.epochId,finishedAt:r.finishedAt,
 correct:r.correct,rivalCorrect:r.rivalCorrect,petXp:r.petXp,epochXp:r.epochXp});
function receipt(r,owner,g,epochId){
 const expected=createHash('sha256').update(JSON.stringify(['axo-scout-rush/v1',owner,g.gameId])).digest('hex');
 if(!r||r.version!==1||r.id!==expected||r.gameId!==g.gameId||
  r.owner!==owner||!epoch(epochId)||r.epochId!==epochId||r.finishedAt!==g.finishedAt||
  r.correct!==g.correct||r.rivalCorrect!==g.rivalCorrect||!Number.isSafeInteger(r.petXp)||
  r.petXp<2||r.petXp%2!==0||r.petXp>possible(g)||r.epochXp!==r.petXp)unconfirmed();
 return publicReceipt(r);
}
export function rushCapability(board){
 const b=board?.scoutRush;
 if(b?.version!==1||typeof b.eligible!=='boolean'||!epoch(b.epochId)||board.ledger?.currentEpochId!==b.epochId||!Array.isArray(b.receipts))return null;
 const {startsAt,endsAt,previousEpochId}=b;
 if(!Number.isSafeInteger(startsAt)||!Number.isSafeInteger(endsAt)||startsAt>=endsAt)return null;
 return {version:1,eligible:b.eligible,epochId:b.epochId,startsAt,endsAt,previousEpochId:epoch(previousEpochId)?previousEpochId:null};
}
function verifiedBoard(d,owner,g){
 const cap=rushCapability(d);
 if(!cap)reject('rush_unavailable','This Hatchery has not enabled Scout Rush rewards.',503);
 const list=d.scoutRush.receipts.filter(r=>r?.gameId===g.gameId);
 if(list.length>1)unconfirmed();
 // An already-written credit can be recovered after rollover, but no
 // new proof may be issued for a game played in the closed epoch.
 const closed=g.finishedAt<cap.startsAt;
 const prior=list.length?receipt(list[0],owner,g,closed?cap.previousEpochId:cap.epochId):null;
 if(g.finishedAt>=cap.endsAt||closed&&!prior)reject('rush_epoch','The Hatchery epoch for this duel is closed.');
 if(!prior&&(!d.hatched||!cap.eligible))reject('rush_ineligible','Hatch your pet and complete its AXO.pet passport before claiming.',403);
 return {prior,epochId:cap.epochId};
}
export function createRushAwards({db,now=Date.now,secret}){
 const enabled=typeof secret==='string'&&/^[0-9a-f]{64}$/.test(secret);
 const key=enabled?Buffer.from(secret,'hex'):null;
 const pending=new Set();
 function record(data,owner,g){
  if(!enabled||!valid(g,g.finishedAt))return;
  data.rushAwards??={};
  const existing=(data.rushAwards[owner]||[]).filter(row=>valid(row,g.finishedAt));
  if(existing.some(row=>row.gameId===g.gameId))return;
  // Positive awards consume at least two play XP from a 24 XP daily budget.
  data.rushAwards[owner]=[g,...existing].slice(0,24);
 }
 function view(data,owner,t){
  if(!owner)return null;
  const games=(data.rushAwards?.[owner]||[]).filter(g=>valid(g,t)).map(g=>({
   gameId:g.gameId,finishedAt:g.finishedAt,correct:g.correct,rivalCorrect:g.rivalCorrect,
   expiresAt:g.finishedAt+ttl,receipt:g.receipt?publicReceipt(g.receipt):null
  }));
  return {enabled,games};
 }
 async function claim({owner,gameId,board,submit,live}){
  if(!key)reject('rush_disabled','Hatchery rewards are unavailable on this Streams host.',503);
  if(!match(gameId))reject('rush_game','Choose a completed Scout Rush duel.',400);
  if(pending.has(owner))reject('rush_busy','A Scout Rush claim is in progress.');
  pending.add(owner);
  try{
   const data=await db.read();live();
   const g=data.rushAwards?.[owner]?.find(row=>row.gameId===gameId);
   if(!g||!valid(g,now()))reject('rush_expired','This duel is unavailable or its claim window has ended.');
   const current=await board();live();
   const {prior,epochId}=verifiedBoard(current,owner,g);
   if(g.receipt){
    if(!prior||JSON.stringify(publicReceipt(g.receipt))!==JSON.stringify(prior))unconfirmed();
    return prior;
   }
   let award=prior;
   if(!award){
    const {finishedAt,correct,rivalCorrect,answered,rivalAnswered}=g;
    const issuedAt=now();
    if(!valid(g,issuedAt))reject('rush_expired','This duel has expired.');
    const proof={version:1,gameId,owner,finishedAt,correct,rivalCorrect,answered,rivalAnswered,issuedAt};
    const payload=JSON.stringify(['axo-scout-rush/v1',gameId,owner,finishedAt,correct,rivalCorrect,answered,rivalAnswered,issuedAt]);
    const mac=createHmac('sha256',key).update(payload).digest('hex');
    live();
    let result;
    try{result=await submit({proof,mac});}
    catch(e){
     if(e.code==='scout_rush_daily_limit')reject('scout_rush_daily_limit','Your Hatchery Scout Rush XP limit has been reached.');
     if(e.code==='scout_rush_epoch_closed'||e.code==='scout_rush_epoch')reject('rush_epoch','The Hatchery epoch for this duel is closed.');
     if(e.status===401||e.status===403)throw e;
     unconfirmed();
    }
    live();
    const issued=receipt(result?.receipt,owner,g,epochId);
    const after=await board();live();
    const saved=verifiedBoard(after,owner,g).prior;
    if(!saved||JSON.stringify(saved)!==JSON.stringify(issued))unconfirmed();
    award=saved;
   }
   await db.update(next=>{
    live();
    const row=next.rushAwards?.[owner]?.find(row=>row.gameId===gameId);
    if(!row||row.finishedAt!==g.finishedAt)unconfirmed();
    if(row.receipt&&row.receipt.id!==award.id)unconfirmed();
    row.receipt=award;
   });
   live();return award;
  }finally{pending.delete(owner);}
 }
 return {enabled,record,view,claim};
}
