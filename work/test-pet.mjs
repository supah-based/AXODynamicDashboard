import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import WebSocket from 'ws';
import {createPetService} from './axo-pet-service.mjs';
import {publicOrigin} from './axo-request-origin.mjs';
import {createPet,level,play,begin,previewXP,moves,step,exercise} from './axo-pet-battle.mjs';
import {fighter,reef,advance} from './axo-pet-reef.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-pet-'));
const addr=n=>'0x'+String(n).padStart(40,'0');
let time=Date.now();
let sample={rows:[{project:{chain:'base',address:addr(10),pair:addr(12),seenAt:time,price:2,liquidity:12000,volume1:7800,observationStatus:'available',symbol:'TEST'}}]};
const file=path.join(dir,'state.json'),auth={verifiedSession(req){
 const n=Number(req.headers.cookie);
 if(![1,2,3,4,5].includes(n))throw Object.assign(Error(),{status:401});
 return {address:addr(n)};
}};
const config={auth,file,now:()=>time,snapshot:()=>sample};
const app=createPetService(config);
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
const stop=app.attach(server);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='127.0.0.1:'+server.address().port+'/api/pet/';
async function api(who,d,status=200,extra={}){
 const r=await fetch('http://'+base+(d?'action':'state'),{method:d?'POST':'GET',headers:{origin:publicOrigin(),cookie:String(who),'x-axo-request':'1','content-type':'application/json',...extra},body:d&&JSON.stringify({owner:addr(who),...d})});
 const data=await r.json();assert.equal(r.status,status,JSON.stringify(data).slice(0,200));return data;
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,max=250){
 for(let i=0;i<max;i++){if(fn())return;await pause(30);}assert.fail('Timeout waiting for Arena update');
}
const sockets=[];
function connect(n,code='',origin=publicOrigin()){
 const socket=new WebSocket('ws://'+base+'arena'+(code?'?invite='+code:''),{origin,headers:{cookie:String(n),host:new URL(publicOrigin()).host}});
 sockets.push(socket);const p={socket};socket.on('error',()=>{p.refused=true;});socket.on('close',code=>p.closed=code);
 socket.on('message',buf=>p.state=JSON.parse(buf));p.send=d=>socket.send(JSON.stringify(d));return p;
}
try{
 assert.equal(level(1199),9);assert.equal(level(1200),10);
 const pet=createPet();
 play(pet,{action:'train',answer:exercise(time).answer},time);assert.equal(previewXP(pet),5);
 assert.throws(()=>play(pet,{action:'train'},time));
 for(let kind=0;kind<6;kind++){
  const b=begin({...pet,species:kind},time);
  while(!b.result)step(b,moves(b).filter(m=>m[3]).at(-1)[0]);
  assert(b.turn<=13);assert.throws(()=>step(b,'pulse'));
 }
 const g=reef([fighter(0),fighter(1)]);g.frame=0;g.players[0].x=0;g.players[1].x=1;
 for(let i=0;i<40;i++)advance(g,[{},{}]);advance(g,[{pulse:true},{}]);
 assert.equal(g.players[1].damage,18);assert(g.players[1].vx>0);
 const candidate=(await api(0)).candidates[0];
 const d={action:'feed',metric:'price',call:'higher',key:candidate.key,seenAt:time,share:true,price:999,xp:50000};
 await api(0,d,401);await api(1,d,403,{origin:'https://example.org'});
 await api(1,{...d,owner:addr(2)},401);await api(1,{...d,seenAt:time-2},409);
 await api(1,{...d,key:d.key+'0'},409);
 const h=(await api(1,d)).pet.history[0];assert.equal(h.value,2);await api(1,d,409);
 await api(2,{...d,share:false,call:'lower'});
 assert.equal((await api(0)).calls[0].higher,1);assert.equal((await api(0)).calls[0].lower,0);
 assert(!(JSON.stringify((await api(0)).calls)).includes(addr(1)+'"'));assert.equal((await api(0)).pet,null);
 await api(1,{action:'gear',slot:'face',choice:1});
 await api(1,{action:'gear',slot:'__proto__',choice:1},409);
 await api(1,{action:'begin'});await api(1,{action:'move',move:'burst',turn:1,number:1},409);
 await api(1,{action:'move',move:'pulse',turn:1,number:1});
 await api(1,{action:'move',move:'pulse',turn:1,number:1},409);
 time+=3600000;
 const row=sample.rows[0].project;row.price=3;row.seenAt=time;row.pair=addr(13);
 await app.review();assert.equal((await api(1)).pet.history[0].result,undefined);
 row.pair=addr(12);await app.review();
 assert.equal((await api(1)).pet.history[0].result,'matched');assert.equal((await api(2)).pet.history[0].result,'missed');
 await api(1,{action:'unshare',at:h.at,key:candidate.key});assert.equal((await api(0)).calls.length,0);
 await api(3,{...d,seenAt:time});time+=4500000;await app.review();assert.equal((await api(3)).pet.history[0].result,'missing');
 const bad=connect(0),alien=connect(4,'','https://example.org');await wait(()=>bad.refused&&alien.refused);
 const host=connect(1);await wait(()=>host.state);
 const code=host.state.id;
 const dup=connect(1,code);await wait(()=>dup.closed);assert.equal(dup.closed,4003);
 const others=[2,3,4].map(n=>connect(n,code));await wait(()=>host.state.players?.length===4&&others.every(p=>p.state));
 const fifth=connect(5,code);await wait(()=>fifth.closed);assert.equal(fifth.closed,4003);
 others[0].send({action:'start'});await pause(100);assert(!host.state.game);
 host.send({action:'start'});await wait(()=>others.every(p=>p.state.game));
 assert(!JSON.stringify(host.state).includes('0x'));assert.equal(host.state.game.players[0].gear.face,1);
 others[0].socket.terminate();await wait(()=>host.state.online.includes(false));
 others[0]=connect(2,code);await wait(()=>others[0].state?.game&&host.state.online.every(Boolean));
 const all=[host,...others];await wait(()=>host.state.game.frame>0);
 const inputs=setInterval(()=>all.forEach((s,i)=>s.send({action:'input',x:i?1e20:0,pulse:true,lives:999,damage:0})),100);
 try{await wait(()=>host.state.game.over,400);}finally{clearInterval(inputs);}
 await wait(()=>host.state.xp===10);
 assert(others.every(p=>p.state.game.winner===host.state.game.winner));assert.equal((await api(1)).pet.playXP,10);
 assert.equal((await api(5)).pet.playXP,undefined);
 console.log('Pet • growth, exact pool feeds, private calls, one-hour reviews and a full four-client WebSocket match with reconnect and play XP passed.');
}finally{for(const socket of sockets)socket.terminate();stop();server.close();await fs.rm(dir,{recursive:true,force:true});}
