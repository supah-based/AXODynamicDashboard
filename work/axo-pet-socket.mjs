import {WebSocketServer} from 'ws';
import {isAxoOrigin,isAxoHost} from './axo-request-origin.mjs';
import {id} from './axo-community-store.mjs';
import {settings,startBout,stepRoom,eventState} from './axo-pet-club.mjs';
import {fighter,clamp,ticks,cheers} from './axo-pet-reef.mjs';
import {arenaProgress,hatchView,createPet,day,formOf,lineageKeys} from './axo-pet-battle.mjs';
import {createRushRooms} from './axo-pet-rush-server.mjs';

// A tap can arrive in the same server tick as its release. Preserve the edge
// for one simulation step, then return to the newest held button states.
const buttons=['jump','dash','block','pulse','pet','special','toss','smash'];
export function queueInput(seat,d,sky,at){
 const input={x:clamp(d.x),z:clamp(d.z)},pending={...input};
 for(const key of buttons){
  input[key]=d[key]===true;
  pending[key]=input[key]||seat.pending?.[key]===true;
 }
 // Preserve a flick + dodge when its release lands in the same room tick.
 // New steering still takes precedence. The next held state stays neutral.
 if(seat.pending?.dash&&!input.x&&!input.z){
  pending.x=seat.pending.x;pending.z=seat.pending.z;
 }else if(sky&&seat.pending?.z>.5&&input.z===0&&!pending.dash)pending.z=seat.pending.z;
 seat.last=at;seat.input=input;seat.pending=pending;
}
function readInput(s,at){
 const packet=s.pending||s.input;
 s.pending=null;
 return at-s.last>320?{}:packet;
}
// Only the Hatchery bridge can vouch for a signed, hatched player with both
// social links. A legacy XP number or a saved fighter is never a passport.
export function playPassport(reader,req,owner){
 if(!owner)return null;
 try{
  const p=reader?.(req,owner,'play');
  if(!Number.isSafeInteger(p?.xp)||p.xp<0||p.character?.identityVerified!==true||
     typeof p.genesisId!=='string'||!/^AXO-[0-9A-F]{10}$/.test(p.genesisId)||
     !lineageKeys.includes(p.lineageId))return null;
  return p;
 }catch{return null;}
}
export function matchesHatch(saved,original){
 return !saved?.birth||saved.birth.genesisId===original.genesisId&&saved.birth.species===lineageKeys.indexOf(original.lineageId);
}
export function attachPetArena(server,{db,identity,now=Date.now,pools,rushAwards,cachedPetXP}){
 const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
 const rooms=new Map(),connected=new Map();
 const admitted=new WeakMap();
 async function renew(seat){
  const {req,owner}=seat;
  try{
   if(cachedPetXP?.refresh&&!await cachedPetXP.refresh(req,owner,true))return false;
   return seat.req===req&&verify(req)===owner;
  }catch{return false;}
 }
 const rush=createRushRooms({db,verify,renew,now,pools,rushAwards});
 function broadcast(r){
  for(const [i,p] of r.seats.entries()){
   if(p.socket?.readyState!==1||p.socket.bufferedAmount>32000)continue;
   p.socket.send(JSON.stringify({id:r.id,mode:r.mode,arcade:r.arcade,you:r.pair?r.pair.indexOf(i):i,seat:i,series:eventState(r),style:r.style,ante:r.ante,min:r.min,max:r.max,game:r.game,players:r.game?undefined:r.seats.map(s=>s.fighter.species),
    forms:r.game?undefined:r.seats.map(s=>formOf(s.fighter.gear)),
    votes:r.game?.over?r.seats.map(s=>!!s.vote):undefined,online:r.seats.map(s=>!!s.socket),xp:p.xp}));
  }
 }
 async function reward(r,game){
  const eligible=r.seats.filter(s=>s.participation>=30);
  if(eligible.length<2)return;
  const fresh=await Promise.all(eligible.map(renew));
  const awards=await db.update(data=>{
   // The write queue can outlive a session or a rematch. Check at commit.
   if(r.game!==game||!rooms.has(r.id))return false;
   const current=eligible.filter((seat,i)=>fresh[i]&&verify(seat.req)===seat.owner);
   if(current.length<2)return false;
   const awards=[];
   for(const seat of current){
    const p=data.players[seat.owner]??=createPet();
    if(p.lastReef===day(now()))continue;
    p.lastReef=day(now());p.playXP=(p.playXP||0)+10;
    awards.push(seat.owner);
   }
   if(!awards.length)return false;
   return awards;
  });
  if(r.game!==game)return;
  for(const seat of eligible)if(awards?.includes(seat.owner))seat.xp=10;
  broadcast(r);
 }
 function endRoom(r){
  rooms.delete(r.id);
  for(const s of r.seats)s.socket?.close(1000,'Room closed');
 }
 function verify(req){
  try{
   const owner=identity(req);
   const proof=playPassport(cachedPetXP,req,owner);
   return proof&&(!admitted.has(req)||admitted.get(req)===proof.genesisId)?owner:null;
  }catch{return null;}
 }
 async function join(ws,req,owner,u){
  const reject=msg=>ws.close(4003,msg);
  ws.on('error',()=>ws.terminate());
  const previous=connected.get(owner);
  if(!owner||previous&&!rush.resume(previous,owner,u))return reject('Already connected. Close the other arena first.');
  connected.set(owner,ws);
  let r,seat;
  ws.on('close',()=>{
   if(connected.get(owner)===ws)connected.delete(owner);
   if(seat?.socket===ws){seat.socket=null;seat.vote=false;seat.input={};seat.pending=null;seat.left=now();broadcast(r);}
  });
  const saved=(await db.read()).players[owner]||createPet();
  const original=playPassport(cachedPetXP,req,owner);
  if(!original||identity(req)!==owner||!matchesHatch(saved,original))return reject('Refresh your AXO.pet Social Passport.');
  admitted.set(req,original.genesisId);
  const pet=hatchView(saved,original,now());
  if(ws.readyState!==1)return;
  // A socket may outlive a provider link. Renew native proof between ticks
  // without stalling the match clock or carrying it across wallet changes.
  if(cachedPetXP?.refresh){
   const check=setInterval(async()=>{
    try{
     const proof=await cachedPetXP.refresh(req,owner);
     if(proof?.genesisId===original.genesisId&&verify(req)===owner)return;
    }catch{}
    ws.close(4001,'Refresh your AXO.pet Social Passport.');
   },32000);
   check.unref?.();
   ws.once('close',()=>clearInterval(check));
  }
  if(u.searchParams.get('mode')==='rush'){
   if([...rooms.values()].some(room=>!room.finished&&room.seats.some(s=>s.owner===owner)))return reject('Close the open Arena match first.');
   return rush.join(ws,req,owner,u,pet);
  }
  if(rush.occupied(owner))return reject('Rejoin your Scout Rush duel or wait for it to close.');
  const code=u.searchParams.get('invite');
  if(code){
   r=rooms.get(code);
   if(!r)return reject('Invite expired. Ask the host for another.');
  }else{
   if(rooms.size>=80)return reject('All reefs are full.');
   const mode=u.searchParams.get('mode')||'classic';
   const spec=settings(mode,u.searchParams.get('format')||'match',Number(u.searchParams.get('ante')||0));
   if(!spec)return reject('Choose a supported match, format and preview amount.');
   r={id:id(),arcade:u.searchParams.get('stage')!=='plain',mode,...spec,seats:[],created:now(),game:null};rooms.set(r.id,r);
  }
  seat=r.seats.find(s=>s.owner===owner);
  if(!seat){
   if(r.game||r.seats.length>=r.max)return reject('This match is underway or full.');
   if([...rooms.values()].some(room=>room!==r&&!room.finished&&room.seats.some(s=>s.owner===owner))){
    if(!r.seats.length)rooms.delete(r.id);return reject('Rejoin your existing room or wait for it to close.');
   }
   // Freeze verified progression at room entry. Broadcast only the rank and rolled traits,
   // never the signed session, XP totals or the private player record.
   const {rank}=arenaProgress(pet,original);
   seat={owner,fighter:fighter(pet.species,pet.gear,rank,pet.birth?.trait,pet.birth?.passive,pet.birth?.styleRoll),input:{}};r.seats.push(seat);
  }
  seat.socket=ws;seat.req=req;seat.last=now();broadcast(r);
  let windowAt=now(),count=0;
  ws.on('message',(buf,binary)=>{
   if(binary||seat.socket!==ws)return;
   if(now()-windowAt>=1000){count=0;windowAt=now();}
   if(++count>45)return reject('Too many updates.');
   if(verify(req)!==owner){
    seat.input={};seat.pending=null;
    return ws.close(4001,'Refresh your AXO.pet Social Passport.');
   }
   let d;try{d=JSON.parse(buf);}catch{return;}
   if(d?.action==='leave'){
    if(!r.game){
     if(seat===r.seats[0]){endRoom(r);return;}
     r.seats.splice(r.seats.indexOf(seat),1);
    }
    ws.close();return;
   }
   if(d?.action==='start'&&seat===r.seats[0]&&!r.game&&r.seats.length>=r.min&&r.seats.every(s=>s.socket?.readyState===1&&verify(s.req)===s.owner)){
    r.created=now();startBout(r);broadcast(r);return;
   }
   if(d?.action==='cheer'&&r.game&&r.pair.includes(r.seats.indexOf(seat))){
    if(!Number.isInteger(d.index)||!cheers[d.index]||now()-(seat.cheered??-Infinity)<2500)return;
    seat.cheered=now();
    const message=JSON.stringify({action:'cheer',seat:r.pair.indexOf(r.seats.indexOf(seat)),index:d.index});
    for(const s of r.seats)if(s.socket?.readyState===1&&s.socket.bufferedAmount<32000)s.socket.send(message);
    return;
   }
   if(d?.action==='rematch'&&r.style==='match'&&r.finished&&r.game?.over&&!seat.vote){
    seat.vote=true;
    if(r.seats.every(s=>s.vote&&s.socket?.readyState===1&&verify(s.req)===s.owner)){
     for(const s of r.seats){
      s.vote=false;s.input={};s.pending=null;s.xp=0;
      s.participation=0;
     }
     r.finished=false;startBout(r);r.ended=null;r.created=now();
    }
    broadcast(r);
   }
   if(d?.action==='input'&&r.game&&!r.game.over&&r.pair.includes(r.seats.indexOf(seat))){
    queueInput(seat,d,r.game.sky,now());
   }
  });
 }
 server.on('upgrade',async(req,socket,head)=>{
  const failed=()=>socket.destroy();
  socket.on('error',failed);
  try{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname!=='/api/pet/arena'||!isAxoHost(req.headers.host)||!isAxoOrigin(req))return failed();
   const owner=identity(req);
   if(!owner)return failed();
   if(cachedPetXP?.refresh&&!await cachedPetXP.refresh(req,owner,true))return failed();
   if(socket.destroyed||verify(req)!==owner)return failed();
   socket.off('error',failed);
   wss.handleUpgrade(req,socket,head,ws=>{join(ws,req,owner,u).catch(()=>ws.close(1011));});
  }catch{failed();}
 });
 let tick=0;
 const loop=setInterval(()=>{
  tick++;
  rush.tick();
  for(const r of rooms.values()){
   if(now()-r.created>600000||r.ended&&now()-r.ended>90000||!r.game&&!r.seats[0]?.socket&&now()-r.seats[0]?.left>30000){endRoom(r);continue;}
   if(tick%ticks===0){
    for(const seat of r.seats)if(seat.socket&&verify(seat.req)!==seat.owner){
     seat.input={};seat.pending=null;
     seat.socket.close(4001,'Refresh your AXO.pet Social Passport.');
    }
    if(!r.game){
     r.seats=r.seats.filter((s,i)=>!i||s.socket||now()-s.left<15000);
     broadcast(r);
    }
   }
   if(!r.game||r.finished)continue;
   const paused=r.pause!=null;
   stepRoom(r,r.seats.map(s=>readInput(s,now())),now());
   if(r.finished){r.ended=now();void reward(r,r.game).catch(()=>console.warn('Arena participation could not be saved.'));}
   if(!paused&&(tick%2===0||r.game.over)||paused&&r.pause%ticks===0)broadcast(r);
  }
 },1000/ticks);
 loop.unref();
 return ()=>{clearInterval(loop);rush.stop();for(const r of rooms.values())endRoom(r);wss.close();};
}
