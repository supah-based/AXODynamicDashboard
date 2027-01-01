import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import WebSocket from 'ws';
import {createScoutResearch} from './axo-pet-scout.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {publicOrigin} from './axo-request-origin.mjs';
import {drill} from './axo-pet-friends.mjs';
import {day,createPet,level,play,begin,previewXP,moves,step,exercise} from './axo-pet-battle.mjs';
import {fighter,reef,advance,techniques,recovery,bagGoal,modeOf,cpu,holdGoal,capacity} from './axo-pet-reef.mjs';
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-pet-'));
const addr=n=>'0x'+String(n).padStart(40,'0');
let time=Date.now();
let sample={rows:[{project:{chain:'base',address:addr(10),pair:addr(12),seenAt:time,price:2,liquidity:12000,volume1:7800,observationStatus:'available',symbol:'TEST'}}]};
const file=path.join(dir,'state.json'),auth={verifiedSession(req){
 const n=Number(req.headers.cookie);
 if(![1,2,3,4,5].includes(n))throw Object.assign(Error(),{status:401});
 return {address:addr(n)};
}};
const config={auth,file,now:()=>time,snapshot:()=>sample,communityQuest:async(req,type)=>{
 if(req.headers.cookie==='5')cached.delete(addr(5)); // expires during asynchronous evidence lookup
 return req.headers.cookie==='4'?null:(type==='raid'?'a':'b').repeat(64);
}};
const app=createPetService(config);
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
const cached=new Map([[addr(1),1392],[addr(2),1199],[addr(3),40],[addr(5),0]]);
const characters=new Map();
let originId='AXO-00008A40FC';
const reader=(req,owner,mode)=>{
 assert.equal(owner,addr(req.headers.cookie));
 if(mode!=='play')return 123; // an older cosmetic XP read is insufficient
 const genesisId=owner===addr(1)?originId:owner===addr(2)?'AXO-0000000008':'AXO-'+owner.slice(-10);
 return cached.has(owner)?{genesisId,lineageId:'sapphire_tide',xp:cached.get(owner),character:{identityVerified:true,...characters.get(owner)}}:null;
};
let refreshDenied;
reader.refresh=async(req,owner)=>{
 assert.equal(owner,addr(req.headers.cookie));
 if(refreshDenied===owner)throw Error('Native verification unavailable');
 return reader(req,owner,'play');
};
const stop=app.attach(server,reader);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='127.0.0.1:'+server.address().port+'/api/pet/';
async function api(who,d,status=200,extra={},path=d?'action':'state'){
 const r=await fetch('http://'+base+path,{method:d?'POST':'GET',headers:{origin:publicOrigin(),cookie:String(who),'x-axo-request':'1','content-type':'application/json',...extra},body:d&&JSON.stringify({owner:addr(who),...d})});
 const data=await r.json();assert.equal(r.status,status,JSON.stringify(data).slice(0,200));return data;
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,max=250){
 for(let i=0;i<max;i++){if(fn())return;await pause(30);}assert.fail('Timeout waiting for Arena update');
}
const sockets=[];
function connect(n,code='',origin=publicOrigin(),mode='classic',plain=false){
 const socket=new WebSocket('ws://'+base+'arena'+'?mode='+mode+(plain?'&stage=plain':'')+(code?'&invite='+code:''),{origin,headers:{cookie:String(n),host:new URL(publicOrigin()).host}});
 sockets.push(socket);const p={socket};socket.on('error',()=>{p.refused=true;});socket.on('close',code=>p.closed=code);
 socket.on('message',buf=>{const d=JSON.parse(buf);if(d.action==='cheer')(p.cheers??=[]).push(d);else p.state=d;});p.send=d=>socket.send(JSON.stringify(d));return p;
}
try{
 assert.equal(modeOf('__proto__'),'classic');
 for(const [input,expected] of [[undefined,1],[0,1],[10,10],[21,20],['20',1],[NaN,1],[1.5,1]])
  assert.equal(fighter(0,{},input).level,expected);
 for(let i=0;i<6;i++){
  const h=reef([fighter(i),fighter(0)]);
  const [a,b]=h.players;
  h.frame=0;a.inv=b.inv=0;a.x=0;b.x=2;a.damage=25;
  advance(h,[{special:true}]);
  assert.equal(a.cool,recovery);
  assert.equal(a.charge,techniques[i].windup);
  for(let f=0;f<techniques[i].windup;f++)advance(h,[{special:true}]);
  assert.equal(b.damage,techniques[i].hit);
  assert.equal(a.damage,25-(techniques[i].heal||0));
  assert.equal(a.charge,0);assert(a.burst>0);
  assert.equal(a.cool,recovery-techniques[i].windup);
  if(i===2)assert(b.h>0);
  if(i===5)assert.equal(b.stun,13);
 }
 for(const dodge of ['none','jump','dash']){
  const h=reef([fighter(3),fighter(5)],'rug');
  h.frame=29;advance(h,[]);
  assert.equal(h.event.at,78);
  while(h.frame<78)advance(h,[h.frame===74?{[dodge]:true,x:1}:{}]);
  assert(!h.event);assert.equal(h.players[0].damage,dodge==='none'?16:0);
 }
 const hunt=reef([fighter(0),fighter(1)],'bags');hunt.frame=-1;
 hunt.players[0].x=0;hunt.players[0].bags=bagGoal-1;
 advance(hunt,[]);assert(hunt.over);assert.equal(hunt.winner,0);
 const tie=reef([fighter(0),fighter(1)],'bags');tie.frame=2699;
 advance(tie,[]);assert(tie.over);assert.equal(tie.winner,null);
 assert.throws(()=>reef([fighter(0),fighter(1),fighter(2)],'duel'),/capacity/);
 const hill=reef([fighter(0),fighter(1)],'diamond');hill.frame=-1;
 hill.players[0].x=0;advance(hill,[]);
 assert.equal(hill.event.owner,0);assert.equal(hill.players[0].held,1);
 hill.players[1].x=1.65;advance(hill,[]);
 assert(hill.event.contested);assert.equal(hill.players[0].held,1);
 hill.players[1].x=4;hill.players[0].held=holdGoal-1;
 advance(hill,[]);assert(hill.over);assert.equal(hill.winner,0);
 const bell=reef([fighter(0),fighter(1)],'diamond');bell.frame=2699;
 bell.players[1].held=30;advance(bell,[]);assert.equal(bell.winner,1);
 for(const mode of ['classic','rug','bags','diamond','duel']){
  const simulation=reef([0,2,4,5].slice(0,capacity(mode)).map(i=>fighter(i)),mode);
  const replay=structuredClone(simulation);
  for(let i=0;i<2800&&!simulation.over;i++){
   for(const g of [simulation,replay])advance(g,g.players.map((_,n)=>cpu(g,n)));
  }
  assert(simulation.over);assert.deepEqual(simulation,replay);
 }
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
 assert.equal((await api(4)).pet,null);
 await api(4,{action:'start'},403,{},'social');
 characters.set(addr(5),{identityVerified:false});
 await api(5,{action:'bind'},403);
 characters.delete(addr(5));
 assert.equal((await api(5,{action:'unlink'},200,{},'social')).ok,true);
 for(const action of ['begin','move','feed','quest','huntStart','gear','bond','bind']){
  const denied=await api(4,{action,passport:{x:true,telegram:true},xp:5000},403);
  assert.match(denied.error,/Social Passport/);
 }
 refreshDenied=addr(5);
 await api(5,{action:'begin'},403);
 const stale=connect(5);await wait(()=>stale.refused);
 refreshDenied=null;
 await api(5,{action:'quest',kind:'hunt'},403);
 cached.set(addr(5),0);
 assert.equal((await api(5)).pet.playXP,undefined);
 const ingested=[],queued=[];
 let lookups=0,market=sample.rows[0].project;
 const investigate=createScoutResearch({snapshot:()=>sample,now:()=>time,fetchMarket:async()=>{lookups++;return market;},
  ingest:rows=>ingested.push(...rows),enqueue:(ref,priority)=>{queued.push({ref,priority});return {queued:true};}});
 const exact={chain:'base',address:addr(10),pool:addr(12)};
 assert.equal((await investigate({...exact,owner:addr(1),petXP:9})).queued,true);
 assert.deepEqual(queued,[{ref:exact,priority:'candidate'}]);assert.equal(lookups,0);
 assert.equal(ingested[0].owner,undefined);assert.equal(ingested[0].petXP,undefined);
 assert.equal(await investigate({...exact,pool:addr(13)}),null);
 assert.equal(await investigate({...exact,chain:'bsc'}),null);
 market={...market,seenAt:time-900001};assert.equal(await investigate({...exact,pool:null}),null);
 assert.equal(lookups,3);assert.equal(ingested.length,1);assert.equal(queued.length,1);
 // Persist a confirmed submission through the real private player store.
 const prepared=await app.scouts.prepare(addr(1),{chain:'base',reference:addr(10),pool:addr(12)});
 await app.scouts.reserve(addr(1),prepared,true);
 const publicScouts=async()=> (await (await fetch('http://'+base+'calls')).json()).scouts;
 assert.deepEqual(await publicScouts(),[]);
 await app.scouts.complete(addr(1),prepared,{petXP:9,epochXP:3});
 assert.deepEqual(await publicScouts(),[{chain:'base',address:addr(10),pool:addr(12),symbol:'TEST',source:'hatchery'}]);
 assert.equal((await api(2)).pet.scouts,undefined);
 const privateRecord=(await api(1)).pet;
 assert.equal(privateRecord.scouts[0].epochXP,3);assert.equal(previewXP(privateRecord),0);
 await assert.rejects(createPetService(config).scouts.prepare(addr(1),{chain:'base',reference:addr(10)}),{code:'already_scouted'});
 await api(2,{action:'hideScout',id:prepared.id},409);
 await api(1,{action:'hideScout',id:prepared.id});assert.deepEqual(await publicScouts(),[]);
 const d={action:'feed',metric:'price',call:'higher',key:candidate.key,seenAt:time,share:true,price:999,xp:50000};
 await api(0,d,401);await api(1,d,403,{origin:'https://example.org'});
 await api(1,{...d,owner:addr(2)},401);await api(1,{...d,seenAt:time-2},409);
 await api(1,{...d,key:d.key+'0'},409);
 const h=(await api(1,d)).pet.history[0];assert.equal(h.value,2);await api(1,d,409);
 await api(2,{...d,share:false,call:'lower'});
 assert.equal((await api(0)).calls[0].higher,1);assert.equal((await api(0)).calls[0].lower,0);
 assert(!(JSON.stringify((await api(0)).calls)).includes(addr(1)+'"'));assert.equal((await api(0)).pet,null);
 for(const choice of [5,6,7,4])await api(1,{action:'gear',slot:'form',choice});
 for(const choice of [10,-1,'3',null])await api(1,{action:'gear',slot:'form',choice},409);
 const drillData={action:'bond',form:4,day:day(time),kind:'train',combo:drill(4),answer:exercise(time).answer};
 await api(1,{...drillData,form:1},409);
 await api(1,{...drillData,combo:['guard']},409);
 const trained=(await api(1,drillData)).pet;
 assert.equal(trained.friends[4].hearts,1);assert.equal(previewXP(trained),25);
 assert.equal((await api(1,drillData)).pet.friends[4].hearts,1);
 assert.equal((await api(2)).pet.friends,undefined);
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
 const one=connect(1,'',publicOrigin(),'duel');await wait(()=>one.state);
 const unlinked=connect(4,one.state.id);await wait(()=>unlinked.refused);
 assert.equal(one.state.players.length,1);
 const two=connect(2,one.state.id,publicOrigin(),'classic',true);await wait(()=>two.state);
 assert.equal(two.state.mode,'duel');assert.equal(two.state.arcade,true);
 const third=connect(3,one.state.id);await wait(()=>third.closed);assert.equal(third.closed,4003);
 one.send({action:'leave'});await wait(()=>one.closed&&two.closed);
 const clean=connect(5,'',publicOrigin(),'diamond',true);await wait(()=>clean.state);
 assert.equal(clean.state.arcade,false);clean.send({action:'leave'});await wait(()=>clean.closed);
 const bad=connect(0),alien=connect(4,'','https://example.org');await wait(()=>bad.refused&&alien.refused);
 time+=86400000;row.seenAt=time;
 await api(3,{...d,seenAt:time,share:false});
 await api(1,{action:'bind',trait:2},409);
 await api(4,{action:'bind'},403);cached.set(addr(4),0);
 await api(1,{action:'bind'},409);
 let duel=(await api(1)).pet.battle;
 while(!duel.result)duel=(await api(1,{action:'move',move:'pulse',turn:duel.turn,number:duel.number})).pet.battle;
 const hatched=(await api(1,{action:'bind'})).pet;
 assert.equal(hatched.gear.form,4);assert.equal(hatched.birth.trait,5);
 assert.equal(hatched.birth.passive,5);assert.equal(hatched.birth.styleRoll,8);
 assert.deepEqual((await api(1,{action:'bind'})).pet.birth,hatched.birth);
 originId='AXO-11234567AC';await api(1,{action:'bind'},409);originId=hatched.birth.genesisId;
 await api(1,{action:'gear',slot:'form',choice:3},409);
 await api(1,{action:'gear',slot:'float',choice:4});
 await api(1,{action:'gear',slot:'tool',choice:2});
 await api(2,{action:'bind'});await api(2,{action:'gear',slot:'form',choice:8});
 await api(2,{action:'gear',slot:'form',choice:9},409);
 const choice={source:'legacy',form:0,genesisId:'AXO-0000000008',locked:true};
 await api(2,{action:'bind',character:choice},409);
 await api(2,{action:'gear',slot:'form',choice:0,character:choice},409);
 const beforeSync=await api(2);
 assert.equal(beforeSync.pet.birth.form,8);
 characters.set(addr(2),choice);
 const updated=await api(2);
 assert.equal(updated.hatchSyncPending,true);
 assert.equal(updated.pet.birth.form,0);
 assert.equal(updated.pet.gear.form,0);
 assert.equal(updated.pet.birth.trait,beforeSync.pet.birth.trait);
 assert.equal((await api(1)).pet.gear.form,4);
 const host=connect(1,'',publicOrigin(),'bags&level=20&trait=2');await wait(()=>host.state);
 assert.equal(host.state.mode,'bags');
 const code=host.state.id;
 const dup=connect(1,code);await wait(()=>dup.closed);assert.equal(dup.closed,4003);
 const others=[2,3,4].map(n=>connect(n,code));await wait(()=>host.state.players?.length===4&&others.every(p=>p.state));
 const fifth=connect(5,code);await wait(()=>fifth.closed);assert.equal(fifth.closed,4003);
 others[0].send({action:'start'});await pause(100);assert(!host.state.game);
 host.send({action:'start'});await wait(()=>others.every(p=>p.state.game));
 assert(!JSON.stringify(host.state).includes('0x'));assert.equal(host.state.game.players[0].gear.face,1);
 const ranks=side=>side.state.game.players.map(f=>f.level);
 assert.deepEqual(ranks(host),[11,9,2,1],'Only signed Hatchery and server-owned Arcade XP set rank.');
 assert.doesNotMatch(JSON.stringify(host.state.game.players),/"(?:xp|owner|history|playXP|scouts|feeds|nickname)"/);
 assert(!JSON.stringify(host.state).includes(originId));
 assert.equal(host.state.game.players[0].trait,5);
 assert.equal(host.state.game.players[0].passive,5);assert.equal(host.state.game.players[0].styleRoll,8);assert.equal(host.state.game.players[0].gear.float,4);
 assert.equal(host.state.game.players[1].gear.form,0);
 const persisted=await api(2,{action:'bind'});
 assert.equal(persisted.hatchSyncPending,false);
 assert.deepEqual(persisted.pet.birth,updated.pet.birth);
 characters.set(addr(1),{...choice,genesisId:originId,form:7});
 assert.equal((await api(1,{action:'bind'})).pet.gear.form,7);
 assert.equal(host.state.game.players[0].gear.form,4,'The in-progress multiplayer match stays frozen.');
 cached.delete(addr(2));
 assert.equal((await api(2)).pet,null);
 await api(2,{action:'gear',slot:'form',choice:8},403);
 others[0].send({action:'input',pet:true});
 await wait(()=>others[0].closed===4001&&host.state.online.includes(false));
 const revoked=connect(2,code);await wait(()=>revoked.refused);
 cached.set(addr(2),0);
 assert.equal((await api(2)).pet.gear.form,0);
 await api(2,{action:'gear',slot:'form',choice:8},409);
 others[0]=connect(2,code);await wait(()=>others[0].state?.game&&host.state.online.every(Boolean));
 assert.deepEqual(ranks(others[0]),ranks(host));
 assert(others.every(p=>p.state.game.mode==='bags'));
 assert.equal(host.state.game.players[0].gear.form,4);
 const all=[host,...others];await wait(()=>host.state.game.frame>0);
 assert(host.state.game.players.every(p=>p.lives===4));assert.equal(host.state.game.field.props.length,10);
 assert.equal(host.state.game.field.props.filter(p=>p.kind==='rail').length,4);
 host.send({action:'cheer',index:'GM!'});host.send({action:'cheer',index:-1});
 host.send({action:'cheer',index:0,seat:3,message:'ignored'});host.send({action:'cheer',index:2});
 await wait(()=>all.every(p=>p.cheers?.length));
 assert.deepEqual(others[0].cheers,[{action:'cheer',seat:0,index:0}]);
 // A press and release in the same room tick still cast the server-selected pet skill.
 host.send({action:'input',pet:true,move:5,cast:999,gear:{form:2,float:1},trait:0,passive:0,styleRoll:0,level:20,xp:50000});
 host.send({action:'input',pet:false});
 await wait(()=>all.every(s=>s.state.game.players[0].petCool>0));
 assert(all.every(s=>s.state.game.players[0].gear.form===4&&s.state.game.players[0].cool===0));
 for(const side of all)assert.deepEqual(ranks(side),[11,9,2,1]);
 // Advance the mock clock with the 10 Hz input stream so rate limits reset, too.
 const inputs=setInterval(()=>{
  time+=100;
  all.forEach((s,i)=>s.send({action:'input',x:i?1e20:0,pulse:true,jump:i!==0,lives:999,damage:0,buff:'pump',field:{props:[]}}));
 },100);
 try{await wait(()=>host.state.game.over,560);}finally{clearInterval(inputs);}
 await wait(()=>host.state.xp===10);
 assert(others.every(p=>p.state.game.winner===host.state.game.winner));assert.equal((await api(1)).pet.playXP,10);
 assert.equal((await api(5)).pet.playXP,undefined);
 host.send({action:'rematch'});host.send({action:'rematch'});
 await wait(()=>host.state.votes?.[0]);assert(host.state.game.over);
 assert.equal(host.state.votes.filter(Boolean).length,1);
 for(const who of others)who.send({action:'rematch'});
 await wait(()=>all.every(s=>!s.state.game.over));assert(host.state.game.frame<0);
 assert(host.state.game.players.every(p=>p.damage===0&&p.lives===4&&p.active===0));
 for(const side of all)assert.deepEqual(ranks(side),[11,9,2,1]);
 assert.equal(host.state.game.players[0].trait,5);
 assert.equal(host.state.game.players[0].passive,5);assert.equal(host.state.game.players[0].styleRoll,8);assert.equal(host.state.game.players[0].gear.float,4);
 assert.equal(host.state.xp,0);assert.equal((await api(1)).pet.playXP,10);
 const quest={action:'quest',kind:'raid'};
 await api(0,quest,401);await api(4,quest,409);await api(1,{...quest,kind:'fake'},400);
 const claims=await Promise.all([api(1,quest),api(1,{...quest,kind:'hunt'})]);
 assert(!JSON.stringify(claims).includes('a'.repeat(64)));
 assert.equal((await api(1)).pet.playXP,20);
 await api(1,quest,409);await api(3,quest,409);
 time+=86400000;assert.equal((await api(1,quest)).pet.playXP,25);
 console.log('Pet • growth, exact pool feeds, private calls, one-hour reviews and a full four-client WebSocket match with reconnect and play XP passed.');
}finally{for(const socket of sockets)socket.terminate();stop();server.close();await fs.rm(dir,{recursive:true,force:true});}
