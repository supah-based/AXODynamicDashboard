import {WebSocketServer} from 'ws';
import {isAxoOrigin,isAxoHost} from './axo-request-origin.mjs';
import {id} from './axo-community-store.mjs';
import {fighter,reef,advance,clamp,ticks} from './axo-pet-reef.mjs';
import {createPet,day} from './axo-pet-battle.mjs';

export function attachPetArena(server,{db,identity,now=Date.now}){
 const wss=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
 const rooms=new Map(),connected=new Map();
 function broadcast(r){
  for(const [i,p] of r.seats.entries()){
   if(p.socket?.readyState!==1||p.socket.bufferedAmount>32000)continue;
   p.socket.send(JSON.stringify({id:r.id,you:i,game:r.game,players:r.game?undefined:r.seats.map(s=>s.fighter.species),
    online:r.seats.map(s=>!!s.socket),xp:p.xp}));
  }
 }
 async function reward(r){
  const eligible=r.seats.filter(s=>s.fighter.active>=30);
  if(eligible.length<2)return;
  const awards=await db.update(data=>{
   const awards=[];
   for(const seat of eligible){
    const p=data.players[seat.owner]??=createPet();
    if(p.lastReef===day(now()))continue;
    p.lastReef=day(now());p.playXP=(p.playXP||0)+10;
    awards.push(seat.owner);
   }
   if(!awards.length)return false;
   return awards;
  });
  for(const seat of eligible)if(awards?.includes(seat.owner))seat.xp=10;
  broadcast(r);
 }
 function endRoom(r){
  rooms.delete(r.id);
  for(const s of r.seats)s.socket?.close(1000,'Room closed');
 }
 function verify(req){try{return identity(req);}catch{return null;}}
 async function join(ws,req,owner,u){
  const reject=msg=>ws.close(4003,msg);
  ws.on('error',()=>ws.terminate());
  if(!owner||connected.has(owner))return reject('Already connected. Close the other arena first.');
  connected.set(owner,ws);
  let r,seat;
  ws.on('close',()=>{
   if(connected.get(owner)===ws)connected.delete(owner);
   if(seat?.socket===ws){seat.socket=null;seat.input={};seat.left=now();broadcast(r);}
  });
  const pet=(await db.read()).players[owner]||createPet();
  if(ws.readyState!==1)return;
  const code=u.searchParams.get('invite');
  if(code){
   r=rooms.get(code);
   if(!r)return reject('Invite expired. Ask the host for another.');
  }else{
   if(rooms.size>=80)return reject('All reefs are full.');
   r={id:id(),seats:[],created:now(),game:null};rooms.set(r.id,r);
  }
  seat=r.seats.find(s=>s.owner===owner);
  if(!seat){
   if(r.game||r.seats.length>=4)return reject('This match is underway or full.');
   if([...rooms.values()].some(room=>room!==r&&!room.game?.over&&room.seats.some(s=>s.owner===owner))){
    if(!r.seats.length)rooms.delete(r.id);return reject('Rejoin your existing room or wait for it to close.');
   }
   seat={owner,fighter:fighter(pet.species,pet.gear),input:{}};r.seats.push(seat);
  }
  seat.socket=ws;seat.req=req;seat.last=now();broadcast(r);
  let windowAt=now(),count=0;
  ws.on('message',(buf,binary)=>{
   if(binary||seat.socket!==ws)return;
   if(now()-windowAt>=1000){count=0;windowAt=now();}
   if(++count>45)return reject('Too many updates.');
   let d;try{d=JSON.parse(buf);}catch{return;}
   if(d?.action==='leave'){
    if(!r.game){
     if(seat===r.seats[0]){endRoom(r);return;}
     r.seats.splice(r.seats.indexOf(seat),1);
    }
    ws.close();return;
   }
   if(d?.action==='start'&&seat===r.seats[0]&&!r.game&&r.seats.length>=2&&r.seats.every(s=>s.socket)){
    r.game=reef(r.seats.map(s=>s.fighter));broadcast(r);
   }
   if(d?.action==='input'&&r.game&&!r.game.over){
    seat.last=now();seat.input={x:clamp(d.x),z:clamp(d.z),jump:d.jump===true,dash:d.dash===true,pulse:d.pulse===true};
   }
  });
 }
 server.on('upgrade',(req,socket,head)=>{
  let u;
  try{u=new URL(req.url,'http://localhost');}catch{return socket.destroy();}
  const owner=verify(req);
  if(u.pathname!=='/api/pet/arena'||!owner||!isAxoHost(req.headers.host)||!isAxoOrigin(req))return socket.destroy();
  wss.handleUpgrade(req,socket,head,ws=>{join(ws,req,owner,u).catch(()=>ws.close(1011));});
 });
 let tick=0;
 const loop=setInterval(()=>{
  tick++;
  for(const r of rooms.values()){
   if(now()-r.created>600000||r.ended&&now()-r.ended>90000||!r.game&&!r.seats[0]?.socket&&now()-r.seats[0]?.left>30000){endRoom(r);continue;}
   if(tick%ticks===0){
    for(const seat of r.seats)if(seat.socket&&verify(seat.req)!==seat.owner)seat.socket.close(4001,'Verify wallet again.');
    if(!r.game){
     r.seats=r.seats.filter((s,i)=>!i||s.socket||now()-s.left<15000);
     broadcast(r);
    }
   }
   if(!r.game||r.game.over)continue;
   for(const s of r.seats)if(!s.socket&&now()-s.left>15000)s.fighter.lives=0;
   advance(r.game,r.seats.map(s=>now()-s.last>320?{}:s.input));
   if(r.game.over){r.ended=now();void reward(r).catch(()=>console.warn('Arena participation could not be saved.'));}
   if(tick%2===0||r.game.over)broadcast(r);
  }
 },1000/ticks);
 loop.unref();
 return ()=>{clearInterval(loop);for(const r of rooms.values())endRoom(r);wss.close();};
}
