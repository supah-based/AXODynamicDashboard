import assert from 'node:assert/strict';
import {settings,startBout,stepRoom,eventState} from './axo-pet-club.mjs';
import {fighter,reef,cpu,advance} from './axo-pet-reef.mjs';
import {skyWidth} from './axo-pet-sky.mjs';
import {hostile,throwGem,finishHeist,rugTick,warning,hole,whaleLimit} from './axo-pet-heists.mjs';
import {tickTraits,traits} from './axo-pet-traits.mjs';
import {xLinker} from './axo-pet-social.mjs';

for(const spec of [['vault','cup'],['whale','challenge'],['rugfall','tiebreak'],['duel','cup',1.2],['rugfall','match',-2],['duel','match',1e12],['fake','match']])assert.equal(settings(...spec),null);
const roster=()=>[0,1,2,3].map(i=>fighter(i,{form:i+1}));
function room(style){
 const spec=settings('rugfall',style,1000);
 const seats=roster().slice(0,spec.max).map((fighter,i)=>({owner:'private'+i,fighter,socket:{token:'hidden'}}));
 const r={...spec,mode:'rugfall',arcade:true,seats};startBout(r);return r;
}
const end=(r,winner)=>{
 r.game.frame=9;r.game.players[winner===0?1:0].lives=0;
 stepRoom(r,[],20000);assert(r.game.over);
 if(!r.finished){assert.equal(eventState(r).next,8);r.pause=1;stepRoom(r,[],20100);}
};
const cup=room('cup');
assert.deepEqual(cup.pair,[0,1]);
assert.doesNotMatch(JSON.stringify(eventState(cup)),/private|hidden/);
cup.game.frame=2699;stepRoom(cup,[],20000);
assert(cup.game.over);assert.equal(cup.round,0);
cup.pause=1;stepRoom(cup,[],20010);assert.deepEqual(cup.pair,[0,1]);
end(cup,1);assert.deepEqual(cup.pair,[2,3]);end(cup,0);assert.deepEqual(cup.pair,[1,2]);end(cup,1);
assert.deepEqual(cup.history.map(h=>h.winner),[1,2,2]);assert.equal(cup.champion,2);assert(cup.finished);
const duel=room('challenge');end(duel,0);end(duel,1);assert(!duel.finished);end(duel,1);
assert.deepEqual(duel.score,[1,2]);assert.equal(duel.champion,1);
const quit=room('cup');
quit.seats[0].socket=null;quit.seats[0].left=0;quit.game.frame=15;stepRoom(quit,[],16000);
assert.equal(quit.history[0].winner,1);
const match=reef(roster(),'vault');
assert(!hostile(match.players[0],match.players[2]));assert(hostile(match.players[0],match.players[3]));
match.vault.carrier=0;match.frame=120;throwGem(match,match.players[0],1);assert.equal(match.vault.carrier,null);
assert(match.vault.vx>0);assert.equal(match.vault.pass,120);
match.vault.carrier=1;match.impacts=[{j:1,damage:18,kind:'hit',at:120}];
finishHeist(match,skyWidth);assert.equal(match.vault.carrier,null);
match.impacts=[];match.frame=127;match.vault.carrier=2;match.vault.score[0]=4;
const pad=match.sky.pads[3];Object.assign(match.players[2],{x:pad.x,deck:3,h:pad.h});
finishHeist(match,skyWidth);assert.equal(match.vault.target,4);assert.deepEqual(match.winners,[0,2]);
const rug=reef(roster(),'rugfall');
for(let i=0;i<9;i++){
 rug.frame=123+i;Object.assign(rug.players[0],{swing:13,struckAt:rug.frame,x:skyWidth*((2*i+1)/9-1)});
 rugTick(rug,skyWidth);
}
assert.equal(rug.rugs.filter(t=>!t.fall).length,2);
assert(warning(rug.rugs[0],152));assert(hole(rug.rugs[0],153));assert(!hole(rug.rugs[0],303));
const hunt=reef(roster(),'whale');hunt.frame=79;
finishHeist(hunt,skyWidth);assert.equal(hunt.hunt.wave.at,117);
hunt.frame=81;hunt.impacts=[{at:81,i:1,j:0,kind:'hit',damage:18}];
finishHeist(hunt,skyWidth);assert.equal(hunt.hunt.wave,null);assert.equal(hunt.hunt.cancelled,81);
for(let i=0;i<4;i++){hunt.frame+=whaleLimit;finishHeist(hunt,skyWidth,()=>{});}
assert(hunt.over);assert.equal(hunt.winner,1);
assert.equal(traits.length,10);
for(let form=0;form<traits.length;form++){
 const pet=fighter(0,{form:(form+3)%10},1,undefined,form),foe=fighter(1);
 const g=reef([pet,foe],'duel',false);g.frame=70;
 Object.assign(pet,{calm:59,damage:80,airUsed:1,guardHP:25,dash:4,petCool:71});
 if(form===1)Object.assign(pet,{evade:3,counter:2});
 if(form===4)Object.assign(pet,{struckAt:g.frame,swing:13});
 g.impacts=[{i:form===0?1:0,j:form===0?0:1,kind:'hit',at:g.frame,damage:18,dx:1,dz:0,move:[1,1,9,3,13,4,0,11,10,12][form]}];
 tickTraits(g);
 assert.equal(pet.traitAt,70,traits[form][0]);assert.equal(pet.traitReady,70+traits[form][2]*30);
 assert([pet.damage===68,pet.dash===0,pet.airUsed===0,pet.guardHP===50,pet.springJump,foe.vx>.1,pet.damage===72,pet.petCool===11,pet.guardHP===45,pet.dash===0][form]);
 const guard=pet.guardHP,damage=pet.damage;tickTraits(g);assert.equal(pet.guardHP,guard);assert.equal(pet.damage,damage);
}
for(const mode of ['vault','rugfall','whale']){
 for(let k=0;k<4;k++){
  const g=reef(roster(),mode,!!(k%2));
  g.players.forEach((p,i)=>{p.gear.form=(2*k+i)%10;});
  while(!g.over&&g.frame<3500)advance(g,g.players.map((_,i)=>cpu(g,i)));
  assert(g.over);assert(g.players.every(p=>Number.isFinite(p.x+p.z+p.damage+p.vx+p.vz)));
 }
}
let time=1,owner='one',reply,fetches=0;
const data={},db={update:fn=>fn(data)};
const req={headers:{origin:'http://127.0.0.1:43187'}};
const res={writeHead(){},end(s){reply=JSON.parse(s);}};
const mock=async(url,opts)=>{
 fetches++;
 if(url.endsWith('/token')){
  assert.equal(opts.body.get('code'),'testcode');
  assert(opts.body.get('code_verifier').length>42);
  return {ok:true,json:async()=>({access_token:'never-persist'})};
 }
 assert.equal(opts.headers.Authorization,'Bearer never-persist');
 return {ok:true,json:async()=>({data:{id:'126712',username:'AxoTest'}})};
};
const x=xLinker({db,now:()=>time,identity:()=>owner,config:{AXO_ARENA_X_CLIENT_ID:'test',AXO_ARENA_X_CLIENT_SECRET:'fixture'},request:mock});
const act=(action,d={})=>x.action(req,res,owner,{action,...d});
await act('start');const url=new URL(reply.url);
assert.equal(url.searchParams.get('scope'),'tweet.read users.read');
assert.equal(url.searchParams.get('redirect_uri'),req.headers.origin+'/pet/');
const args={state:url.searchParams.get('state'),code:'testcode'};
owner='two';await assert.rejects(act('finish',args));assert.equal(fetches,0);
owner='one';await act('finish',args);assert.equal(x.view(data,owner).handle,'AxoTest');
assert.equal(x.view(data,'two').handle,null);assert(!JSON.stringify(data).includes('never-persist'));
await assert.rejects(act('finish',args));
owner='two';await act('start');args.state=new URL(reply.url).searchParams.get('state');await assert.rejects(act('finish',args));
await act('start');args.state=new URL(reply.url).searchParams.get('state');time+=310000;
await assert.rejects(act('finish',args));assert.equal(fetches,4);
owner='one';await act('unlink');assert.equal(x.view(data,owner).handle,null);
console.log('Arcade passed • cup, challenge, draw, forfeit, heist, rug timings, whale rotation, 10 traits, 12 bot games and simulated X linking.');
