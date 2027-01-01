// Private two-player Scout Rush. Only the server draws a deck, locks an
// answer or updates a pet. No wallet address is sent to the other player.
import {id} from './axo-community-store.mjs';
import {createPet,day,formOf} from './axo-pet-battle.mjs';
import {recordRushRank} from './axo-pet-ranks.mjs';
import {drawRound} from './axo-pet-rush.js';

const metrics=['liquidity','volume1','turnover'];
const countdown=3000,question=18000,reveal=4000;
const duration=countdown+metrics.length*(question+reveal);
const dailyLimit=24,roomLimit=80,lobbyTime=300000,resultsTime=120000;
const online=s=>s.socket?.readyState===1;
const earned=(stats,t)=>stats?.day===day(t)?stats.earned:0;
function send(ws,data){
 if(ws?.readyState===1&&ws.bufferedAmount<32000)ws.send(JSON.stringify(data));
}

// Include only fields used to play or to open the corresponding pool. Filter
// before drawing so one aging observation can't invalidate an otherwise good deck.
function deck(pools,at,chain){
 const rows=[];
 for(const p of pools.values()){
  if(p.excluded||p.seenAt+600000<=at+duration)continue;
  const {key,address,chain,symbol,pool,provider,seenAt,liquidity,volume1,price}=p;
  rows.push({key,address,chain,symbol,pool,provider,seenAt,liquidity,volume1,price});
 }
 const used=new Set(),rounds=[];
 for(const metric of metrics){
  const round=drawRound(rows,at,metric,chain,used);
  if(!round)return null;
  for(const p of round.pair)used.add(p.key);
  rounds.push(round);
 }
 return rounds;
}

export function createRushRooms({db,verify,renew,now,pools,rushAwards}){
 const rooms=new Map();
 function occupied(owner,except){
  for(const room of rooms.values()){
   if(room!==except&&room.phase!=='result'&&room.seats.some(s=>s.owner===owner))return true;
  }
  return false;
 }
 // A phone can reconnect before its old TCP connection has timed out.
 // Only the verified occupant of that exact room and seat may replace it.
 function resume(previous,owner,u){
  const params=u.searchParams,pinned=params.get('seat');
  if(params.get('mode')!=='rush'||!['0','1'].includes(pinned))return false;
  const s=rooms.get(params.get('invite'))?.seats[+pinned];
  if(s?.owner!==owner||s.socket!==previous)return false;
  previous.close(4003,'Duel resumed in another window.');
  return true;
 }
 function close(r,message,code=1000){
  if(!rooms.delete(r.id))return;
  for(const s of r.seats)s.socket?.close(code,message);
 }
 function authorized(s){return verify(s.req)===s.owner;}
 function publish(r){
  if(!rooms.has(r.id))return;
  const time=now(),{id,gameId,phase,chain,until,index,history}=r;
  const visible=['question','reveal','settling','result'].includes(phase);
  const round=visible?r.rounds[index]:null;
  const shown=round&&phase!=='question';
  const players=r.seats.map(s=>({form:s.form,species:s.species,online:online(s),score:s.score,locked:s.pick!==null,vote:s.vote}));
  for(const [you,s] of r.seats.entries()){
   if(!online(s))continue;
   const answers=r.seats.map((p,i)=>shown||you===i?p.pick:null);
   send(s.socket,{id,gameId,phase,chain,until,index,history,players,you,now:time,
    metric:round?.metric,pair:round?.pair,answers,winner:shown?round.winner:undefined,
    xp:s.xp,daily:earned(s.stats,time),reason:s.reason});
  }
 }
 function start(r){
  const time=now();
  for(const s of r.seats)s.vote=false;
  if(r.seats.length!==2||!r.seats.every(s=>online(s)&&authorized(s)&&!occupied(s.owner,r)))return;
  let rounds;
  try{rounds=deck(pools(),time,r.chain);}catch{}
  if(!rounds){
   publish(r);
   for(const s of r.seats)send(s.socket,{error:'Too few fresh pools for all three rounds. Retry soon or host on all chains.'});
   return;
  }
  for(const s of r.seats)Object.assign(s,{score:0,pick:null,xp:0,reason:''});
  Object.assign(r,{gameId:id(),rounds,phase:'countdown',until:time+countdown,index:0,history:[]});
  publish(r);
 }
 function show(r,time){
  const {metric,pair,winner}=r.rounds[r.index];
  const answers=r.seats.map(s=>s.pick);
  for(const s of r.seats)if(s.pick===winner)s.score++;
  r.history.push({metric,pair,winner,answers});
  r.phase='reveal';r.until=time+reveal;
  publish(r);
 }
 // The transition to settling is synchronous, even when a write has to
 // wait for another action. No pick or rematch may race that write.
 async function settle(r){
  r.phase='settling';r.until=0;
  publish(r);
  const answered=r.seats.map((_,i)=>r.history.filter(h=>h.answers[i]!==null).length);
  const eligible=answered.every(n=>n>=2);
  if(!eligible){
   for(const s of r.seats)s.reason='participation';
  }else{
   try{
    if(renew&&!(await Promise.all(r.seats.map(renew))).every(Boolean))return close(r,'Refresh your AXO.pet Social Passport.',4001);
    const stats=await db.update(data=>{
     if(!rooms.has(r.id)||!r.seats.every(authorized))return false;
     const time=now();
     return r.seats.map((s,i)=>{
      const p=data.players[s.owner]??=createPet(),prior=p.rush;
      if(prior?.last===r.gameId)return prior;
      const won=s.score>r.seats[1-i].score;
      const before=earned(prior,time),points=2*s.score+(won?2:0);
      const award=Math.min(points,Math.max(0,dailyLimit-before));
      p.playXP=(p.playXP||0)+award;
      p.rush={day:day(time),earned:before+award,games:(prior?.games||0)+1,
       wins:(prior?.wins||0)+Number(won),correct:(prior?.correct||0)+s.score,
       last:r.gameId,award,capped:award<points||before>=dailyLimit};
      const rival=r.seats[1-i];
      recordRushRank(data,s.owner,rival.owner,p,{now:time,correct:s.score,won,draw:s.score===rival.score,award,gameId:r.gameId});
      if(award>0)rushAwards?.record(data,s.owner,{gameId:r.gameId,finishedAt:time,correct:s.score,
       rivalCorrect:rival.score,answered:answered[i],rivalAnswered:answered[1-i]});
      return p.rush;
     });
    });
    if(!stats)return close(r,'Wallet session expired.',4001);
    for(const [i,s] of r.seats.entries()){
     s.stats=stats[i];s.xp=s.stats.award;s.reason=s.stats.capped?'cap':'';
    }
   }catch{for(const s of r.seats)s.reason='save';}
  }
  r.phase='result';r.until=now()+resultsTime;
  publish(r);
 }
 function advance(r,time){
  if(r.phase==='settling')return;
  while(time>=r.until){
   if(r.phase==='lobby'||r.phase==='result')return close(r,'Scout Rush room expired.');
   if(r.phase==='question'){show(r,r.until);continue;}
   if(r.phase==='reveal'&&r.index===metrics.length-1){void settle(r);return;}
   if(r.phase==='reveal')r.index++;
   for(const s of r.seats)s.pick=null;
   r.phase='question';r.until+=question;
   publish(r);
  }
 }
 function join(ws,req,owner,u,pet){
  const invite=u.searchParams.get('invite'),time=now();
  const reject=msg=>ws.close(4003,msg);
  let r;
  if(invite!==null){
   r=rooms.get(invite);
   if(r)advance(r,time);
   if(!rooms.has(invite))return reject('Duel expired. Ask the host for another link.');
  }
  // A reconnect is never a request to join an empty seat. In particular,
  // switching wallets while waiting must not turn the host into a rival.
  const pinned=u.searchParams.get('seat');
  if(pinned!==null&&(!['0','1'].includes(pinned)||r?.seats[+pinned]?.owner!==owner)){
   return reject('Return with the wallet that joined this seat.');
  }
  if(occupied(owner,r))return reject('Rejoin your existing Scout Rush room first.');
  if(!r){
   const chain=u.searchParams.get('chain')||'';
   if(!['','base','arc','robinhood','bsc','solana'].includes(chain))return reject('Unknown chain.');
   if(rooms.size>=roomLimit)return reject('All Scout Rush rooms are full.');
   r={id:id(),gameId:'',chain,phase:'lobby',until:time+lobbyTime,index:0,seats:[],history:[],checkAt:time};
   rooms.set(r.id,r);
  }
  let seat=r.seats.find(s=>s.owner===owner);
  if(!seat){
   if(r.phase!=='lobby'||r.seats.length===2)return reject('This duel is full or underway.');
   seat={owner,form:formOf(pet.gear),species:pet.species,score:0,pick:null,vote:false,xp:0,reason:'',stats:pet.rush};
   r.seats.push(seat);
  }
  seat.req=req;seat.socket=ws;seat.pingAt=time+15000;seat.awaiting=false;
  // Browsers answer these without script. Keep the invite alive on idle
  // proxies and release a half-open connection so its owner can come back.
  ws.on('pong',()=>{if(seat.socket===ws)seat.awaiting=false;});
  publish(r);
  ws.on('close',()=>{
   if(seat.socket!==ws)return;
   seat.socket=null;seat.vote=false;seat.left=now();publish(r);
  });
  let count=0,since=time;
  ws.on('message',(buf,binary)=>{
   if(binary||seat.socket!==ws||!online(seat)||!rooms.has(r.id))return;
   const stamp=now();
   if(stamp-since>=1000){count=0;since=stamp;}
   if(++count>15)return reject('Too many updates.');
   if(!authorized(seat))return ws.close(4001,'Verify wallet again.');
   advance(r,stamp);
   if(!rooms.has(r.id))return;
   let d;
   try{d=JSON.parse(buf);}catch{return;}
   if(d?.action==='leave'){
    if(r.phase==='lobby'&&seat!==r.seats[0]){r.seats.pop();ws.close(1000,'Left lobby.');publish(r);}
    else if(r.phase==='result'||r.phase==='settling')ws.close(1000,'Left results.');
    else close(r,'Duel cancelled. No XP awarded.');
   }else if(d?.action==='start'&&seat===r.seats[0]&&r.phase==='lobby'){
    start(r);
   }else if(d?.action==='pick'&&r.phase==='question'&&d.gameId===r.gameId&&d.index===r.index&&seat.pick===null&&[0,1].includes(d.pick)){
    seat.pick=d.pick;
    if(r.seats.every(s=>s.pick!==null))show(r,stamp);
    else publish(r);
   }else if(d?.action==='rematch'&&r.phase==='result'&&!seat.vote){
    seat.vote=true;
    if(r.seats.every(s=>s.vote&&online(s)))start(r);
    else publish(r);
   }
  });
 }
 function tick(){
  const time=now();
  for(const r of rooms.values()){
   if(time>=r.checkAt){
    r.checkAt=time+1000;
    for(const s of r.seats){
     if(!online(s))continue;
     if(!authorized(s)){s.socket.close(4001,'Verify wallet again.');continue;}
     if(time<s.pingAt)continue;
     if(s.awaiting){s.socket.terminate();continue;}
     s.awaiting=true;s.pingAt=time+15000;s.socket.ping();
    }
    if(r.phase==='lobby'){
     const [a,b]=r.seats;
     if(!a.socket&&time-a.left>=45000){close(r,'Host disconnected.');continue;}
     if(b&&!b.socket&&time-b.left>=45000){r.seats.pop();publish(r);}
    }
   }
   advance(r,time);
  }
 }
 return {join,tick,occupied,resume,stop(){for(const r of rooms.values())close(r,'Scout Rush closed.');}};
}
