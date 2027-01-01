// Two independent authenticated WebSocket clients on an isolated loopback
// server. A controllable clock makes timeouts and the UTC cap deterministic.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import WebSocket from 'ws';
import {publicOrigin} from './axo-request-origin.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {previewXP} from './axo-pet-battle.mjs';

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'axo-scout-rush-'));
const file=path.join(temp,'state.json'),addr=n=>'0x'+String(n).padStart(40,'0');
let clock=Date.UTC(2026,0,1,13),sample;
function refresh(age=0){
 sample={rows:[0,1,2].map(i=>({project:{chain:'base',address:addr(30+i),pair:addr(50+i),
  seenAt:clock-age,price:1,liquidity:[10000,5000,90000][i],volume1:[200,150,3000][i],
  observationStatus:'available',symbol:'POOL'+i},risk:{excluded:i===2}}))};
}
const signed=new Set(['1','2','3','4','5','6','7','8']);
const api=createPetService({auth:{verifiedSession(req){
 if(signed.has(req.headers.cookie))return {address:addr(req.headers.cookie)};
 throw Object.assign(Error(),{status:401});
}},file,now:()=>clock,snapshot:()=>sample});
const server=http.createServer((req,res)=>api.handle(req,res,new URL(req.url,'http://localhost')));
const linked=new Set(signed);
let rejectedAtSettlement;
const readPassport=(req,owner,mode)=>mode==='play'&&owner===addr(req.headers.cookie)&&linked.has(req.headers.cookie)?
 {xp:0,character:{identityVerified:true},genesisId:'AXO-'+owner.slice(-10),lineageId:'sapphire_tide'}:null;
readPassport.refresh=async(req,owner,force)=>{
 if(force&&req.headers.cookie===rejectedAtSettlement)return null;
 return readPassport(req,owner,'play');
};
const stop=api.attach(server,readPassport);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const host='127.0.0.1:'+server.address().port+'/api/pet/',sockets=[];
const pet=async user=>(await (await fetch('http://'+host+'state',{headers:{cookie:String(user)}})).json()).pet;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,label='socket'){
 for(let i=0;i<350;i++){if(fn())return;await pause(10);}
 assert.fail('Timed out waiting for '+label);
}
function connect(user,invite='',chain='base',origin=publicOrigin(),seat){
 const suffix=(invite?'&invite='+invite:'')+(seat==null?'':'&seat='+seat);
 const socket=new WebSocket('ws://'+host+'arena?mode=rush&chain='+chain+suffix,{origin,
  headers:{cookie:String(user),host:new URL(publicOrigin()).host}});
 sockets.push(socket);
 const client={send:d=>socket.send(JSON.stringify(d)),socket,states:[]};
 socket.on('error',()=>{client.error=true;});
 socket.on('close',code=>{client.closed=code;});
 socket.on('message',buf=>{
  const msg=JSON.parse(buf);
  if(msg.error)client.message=msg.error;
  else {client.states.push(msg);client.state=msg;}
 });
 return client;
}
let a,b;
const phase=async(name,index=0)=>wait(()=>[a,b].every(c=>c.state?.phase===name&&c.state.index===index),name+' '+index);
const pick=(c,choice,extra={})=>c.send({action:'pick',gameId:c.state.gameId,index:c.state.index,pick:choice,...extra});
const answer=c=>c.state.pair.findIndex(p=>p.symbol===(c.state.index===2?'POOL1':'POOL0'));
async function join(x,y){
 a=connect(x);await wait(()=>a.state);
 assert.equal(a.state.phase,'lobby');assert.equal(a.state.players.length,1);
 b=connect(y,a.state.id,'arc');
 await wait(()=>a.state.players.length===2&&b.state);
 assert.equal(b.state.chain,'base');
 assert.equal(a.state.you,0);assert.equal(b.state.you,1);
 assert.equal(JSON.stringify(a.state).includes(addr(x)),false);
}
async function start(rematch=false){
 const previous=a.state.gameId;
 refresh();
 if(rematch){
  a.send({action:'rematch'});
  await wait(()=>b.state.players[0].vote);
  b.send({action:'rematch'});
 }else a.send({action:'start'});
 await phase('countdown');
 assert.notEqual(a.state.gameId,previous);
 assert.equal(a.state.pair,undefined);assert.equal(a.state.history.length,0);
 clock=a.state.until;
}
async function complete(aCorrect=3,bCorrect=2){
 for(let i=0;i<3;i++){
  await phase('question',i);
  const win=answer(a);
  for(const [client,count] of [[a,aCorrect],[b,bCorrect]])pick(client,i<count?win:1-win);
  await phase('reveal',i);
  assert.equal(a.state.winner,win);
  assert.equal(a.state.history.length,i+1);
  clock=a.state.until;
 }
 await phase('result',2);
 assert.deepEqual(a.state.players.map(p=>p.score),[aCorrect,bCorrect]);
}
try{
 const unsigned=connect(0),foreign=connect(8,'','base','https://example.com'),bad=connect(8,'','bogus');
 await wait(()=>unsigned.error&&foreign.error&&bad.closed===4003,'access rejections');
 await join(1,2);
 linked.delete('3');
 const unlinked=connect(3,a.state.id);await wait(()=>unlinked.error,'unlinked guest');
 linked.add('3');
 const other=connect(3,a.state.id),duplicate=connect(1,a.state.id);
 await wait(()=>other.closed===4003&&duplicate.closed===4003,'full and duplicate');
 refresh(540000);b.send({action:'start'});a.send({action:'start'});
 await wait(()=>a.message&&b.message,'unavailable deck');
 assert.equal(a.state.phase,'lobby');
 await start();await phase('question');
 const win=answer(a);
 assert.deepEqual(b.state.pair,a.state.pair);
 assert.equal(a.state.pair.some(p=>p.symbol==='POOL2'),false);
 assert.equal(a.state.until-clock,18000);
 // A later market change must not alter this question, any future one, or grading.
 sample.rows[0].project.volume1=45;sample.rows[1].project.liquidity=100000;
 pick(a,1-win,{index:2});pick(a,1-win,{gameId:'stale'});pick(a,'0');pick(a,win);pick(a,1-win);
 await wait(()=>b.state.players[0].locked,'first answer');
 assert.deepEqual(a.state.answers,[win,null]);assert.deepEqual(b.state.answers,[null,null]);
 assert.equal(b.state.winner,undefined);assert.equal(b.state.players[0].score,0);
 a.socket.close();await wait(()=>!b.state.players[0].online,'disconnect');
 linked.delete('1');
 const revoked=connect(1,b.state.id,'base',publicOrigin(),0);
 await wait(()=>revoked.error,'revoked passport on rejoin');
 linked.add('1');
 const impostor=connect(3,b.state.id,'base',publicOrigin(),0);
 await wait(()=>impostor.closed===4003,'wrong wallet during match');
 a=connect(1,b.state.id,'base',publicOrigin(),0);await phase('question');
 assert.equal(a.state.answers[0],win);
 const old=a;
 a=connect(1,b.state.id,'base',publicOrigin(),0);await phase('question');
 await wait(()=>old.closed===4003,'replaced stale socket');
 assert.equal(a.state.answers[0],win);
 pick(b,1-win);await phase('reveal');
 assert.deepEqual(a.state.answers,[win,1-win]);
 for(const index of [1,2]){
  clock=a.state.until;await phase('question',index);
  assert.equal(a.state.pair.find(p=>p.symbol==='POOL0').volume1,200);
  assert.equal(b.state.pair.find(p=>p.symbol==='POOL1').liquidity,5000);
  pick(a,answer(a));pick(b,answer(b));await phase('reveal',index);
 }
 const first=a.state.gameId;
 clock=a.state.until;await phase('result',2);
 assert.equal(a.state.xp,8);assert.equal(b.state.xp,4);
 assert.equal(previewXP(await pet(1)),8);
 assert.equal((await pet(2)).rush.correct,2);
 for(let i=0;i<2;i++){
  await start(true);await phase('question');
  pick(a,1-answer(a),{gameId:first});await complete();
  assert.equal(a.state.xp,8);
 }
 await start(true);await complete(3,3);
 assert.equal(a.state.daily,24);assert.equal(a.state.xp,0);assert.equal(a.state.reason,'cap');
 assert.equal(b.state.xp,6);
 assert.equal((await pet(1)).rush.games,4);
 clock+=86400000;
 await wait(()=>a.closed&&b.closed,'result expiry');
 await join(1,2);assert.equal(a.state.daily,0);
 await start();await complete(1,1);
 assert.equal(a.state.daily,2);assert.equal(b.state.xp,2);
 const saved=JSON.parse(await fs.readFile(file,'utf8')).players[addr(1)];
 assert.equal(saved.playXP,26);assert.equal(saved.rush.games,5);assert.equal(saved.rush.wins,3);
 assert.equal(saved.rush.correct,13);
 await join(3,4);await start();
 for(let i=0;i<3;i++){
  await phase('question',i);
  pick(a,answer(a));
  await wait(()=>b.state.players[0].locked);
  clock=a.state.until;
  pick(b,answer(b));await phase('reveal',i);
  assert.equal(a.state.answers[1],null);
  clock=a.state.until;
 }
 await phase('result',2);
 assert.equal(a.state.reason,'participation');assert.equal(previewXP(await pet(3)),0);
 await start(true);await phase('question');
 a.send({action:'leave'});await wait(()=>b.closed===1000);
 assert.equal((await pet(4)).rush,undefined);
 await join(5,6);await start();await phase('question');
 for(let i=0;i<2;i++){
  await phase('question',i);
  for(const client of [a,b])pick(client,answer(client));
  await phase('reveal',i);clock=a.state.until;
 }
 await phase('question',2);
 signed.delete('6');pick(b,answer(b));
 await wait(()=>b.closed===4001,'session expiry');
 clock=a.state.until+4000;await wait(()=>a.closed===4001,'invalidated settlement');
 assert.equal((await pet(5)).rush,undefined);
 signed.add('6');assert.equal((await pet(6)).rush,undefined);
 await join(5,6);
 b.send({action:'leave'});await wait(()=>a.state.players.length===1&&b.closed);
 const switched=connect(7,a.state.id,'base',publicOrigin(),0);
 await wait(()=>switched.closed===4003,'wrong wallet in lobby');
 assert.equal(a.state.players.length,1);
 b=connect(6,a.state.id);await wait(()=>a.state.players.length===2);
 await start();await complete(3,2);
 await start(true);await complete(3,2);
 await start(true);await complete(2,2);
 await start(true);await complete(3,2);
 assert.equal(a.state.daily,24);assert.equal(a.state.xp,4);assert.equal(a.state.reason,'cap');
 assert.equal((await pet(5)).playXP,24);assert.equal((await pet(6)).playXP,16);
 await join(7,8);await start();
 for(let i=0;i<3;i++){
  await phase('question',i);
  pick(a,answer(a));pick(b,answer(b));await phase('reveal',i);
  if(i===2)rejectedAtSettlement='8';
  clock=a.state.until;
 }
 await wait(()=>a.closed===4001&&b.closed===4001,'passport revoked before XP settlement');
 rejectedAtSettlement=null;assert.equal((await pet(7)).rush,undefined);assert.equal((await pet(8)).rush,undefined);
 await join(7,8);clock=a.state.until;await wait(()=>b.closed===1000,'lobby expiry');
 const expired=connect(7,b.state.id);await wait(()=>expired.closed===4003);
 console.log('Scout Rush server passed • two-player identity, frozen decks, hidden picks, stale packets, rejoin, expiry, rematches, ties, atomic pet XP, cap and UTC rollover.');
}finally{
 for(const s of sockets)s.terminate();
 stop();await new Promise(r=>server.close(r));
 await fs.rm(temp,{recursive:true,force:true});
}
