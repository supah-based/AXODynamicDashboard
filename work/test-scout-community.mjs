// Uses temporary private state, local HTTP, a synthetic signed-session adapter,
// fixture awards from the existing receipt ledger and dated pool observations.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {publicOrigin} from './axo-request-origin.mjs';
import {createPetService} from './axo-pet-service.mjs';
import {communityView,communityAction,reviewCommunity} from './axo-scout-community.mjs';
import {createPet,bindHatch,lineageKeys,coats,portraitPath} from './axo-pet-battle.mjs';
import {hero,profile as profileView} from './axo-scout-views.js';
import {discovery,leagueTotals} from './axo-pet-league.mjs';

const hour=3600000,day=24*hour,start=Date.UTC(2026,11,28,8);
const address=n=>'0x'+String(n).padStart(40,'0');
const A=address(1000),B=address(2000),C=address(3000);
const sample=(n,price=10,patch={},blocked=false)=>({project:{
 chain:'base',address:address(n),pair:address(n+100),symbol:'COIN'+n,price,seenAt:time,
 volume1:2000,liquidity:20000,observationStatus:'available',...patch
},risk:{status:blocked?'warning':'screened',fresh:true,observedAt:time}});
const profile=(name,open=true,bio='I study market depth.')=>({action:'profile',name,public:open,bio});
const thesis='Strong activity with stable depth. Checking the next hour.';
const text='Liquidity is lower on the secondary market.';
const publish=(receipt,patch={})=>({action:'publish',receipt,thesis,...patch});
const entry=(p,hours)=>p.marks.find(m=>m.hours===hours);
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-community-scout-'));
const file=path.join(dir,'private.json');
let app,time=start,rows=[1,2,3,4,5,6].map(n=>sample(n)),extra=[],requested=[];
let linked=true;
const options={file,snapshot:()=>({rows}),communityPools:ids=>{requested=ids;return extra;},now:()=>time,
 cachedPetXP:(req,owner,mode)=>linked&&mode==='play'&&req.headers['x-fixture-wallet']===owner?
  {xp:0,character:{identityVerified:true},genesisId:'AXO-'+owner.slice(-10).toUpperCase(),lineageId:'sapphire_tide'}:null,
 auth:{verifiedSession(req){
 const address=req.headers['x-fixture-wallet'];
 if(!address)throw Object.assign(Error(),{status:401});
 return {address};
}}};
const server=http.createServer((req,res)=>app.handle(req,res,new URL(req.url,'http://localhost')));
try{
 app=createPetService(options);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 async function request(owner=null,d=null,status=200,query='',origin=publicOrigin()){
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/pet/community'+query,{
   method:d?'POST':'GET',headers:{origin,'x-axo-request':'1','content-type':'application/json',...(owner?{'x-fixture-wallet':owner}:{})},
   body:d&&JSON.stringify({owner,...d})
  });
  const result=await res.json();
  assert.equal(res.headers.get('cache-control'),'private, no-store');
  assert.equal(res.status,status,JSON.stringify(result).slice(0,200));
  return result;
 }
 const act=(d,status)=>request(A,d,status);
 const scout=async(n,patch={})=>{
  const target=await app.scouts.prepare(A,{reference:address(n),chain:'base',pool:address(n+100)});
  await app.scouts.reserve(A,target,n===1,n===1);
  await app.scouts.complete(A,target,{petXP:9,epochXP:6,epoch:'AXO-2026-W53',...patch});
  return target.id;
 };
 assert.deepEqual((await request()).feed,[]);
 assert.equal((await request()).mine,null);
 await request(null,profile('Scout A'),401);
 linked=false;
 await act(profile('Scout A'),403);
 await act({action:'publish',x:true,telegram:true},403);
 linked=true;
 await act({...profile('Scout A'),owner:B},401);
 await request(A,profile('Scout A'),403,'','https://invalid.example');
 await act(profile('A-X-0 team'),400);
 await act(profile('alpha','yes'),400);
 await act(profile('Scout A',true,'See https://example.com'),400);
 await act(profile('Scout A',true,A),400);
 await act(profile('Scout A',true,'<script>run()</script>'),400);
 await act(profile('Scout A',true,'@message'),400);
 const saved=await act({...profile('Scout A',false),rep:100000,form:4,stats:{positive:9999}});
 assert.equal(saved.mine.rep,0);
 assert.equal(saved.mine.form,0);
 assert.equal(saved.pet.nextXP,40);
 assert.equal(saved.league.points,0);
 const query='?profile='+saved.mine.id;
 assert.equal((await request(null,null,200,query)).profile,null);
 await request(B,profile('Scout_A'),409);
 const receipt=await scout(1),second=await scout(2),third=await scout(3),fourth=await scout(4);
 await scout(5,{firstScout:false});await scout(6,{petXP:0});
 assert.deepEqual((await act()).eligible.map(r=>r.id),[fourth,third,second,receipt]);
 await act(publish(receipt),409);
 const open=await act(profile('Scout A'));
 assert.equal(open.mine.id,saved.mine.id);
 assert.equal(open.mine.stats.finds,3);
 assert.equal(open.mine.rep,6);
 assert.equal(open.league.points,6);
 assert.deepEqual(open.mine.badges,['Gem Hunter']);
 assert.equal((await request()).feed.length,0); // Includes a prior Radar consent.
 await request(B,profile('Scout B'));
 await request(B,publish(receipt),409);
 await act(publish(receipt,{thesis:'PUMP'}),400);
 rows=[sample(1,10,{pair:address(777)})];
 await act(publish(receipt),409);
 rows=[sample(1,10,{liquidity:9999})];
 await act(publish(receipt),409);
 rows=[sample(1,10,{},true)];
 await act(publish(receipt),409);
 rows=[{...sample(1),quality:'conflict'}];
 await act(publish(receipt),409);
 rows=[sample(1),sample(2),sample(3),sample(4)];
 const first=await act(publish(receipt,{price:1,base:{price:1},chain:'bsc',marks:[{status:'measured'}]}));
 const post=first.feed[0].id;
 assert.equal(first.feed[0].chain,'base');
 assert.equal(first.feed[0].base.price,10);
 assert.equal(first.feed[0].mine,true);
 assert.deepEqual(first.feed[0].marks.map(m=>m.status),Array(4).fill('pending'));
 assert.ok(!first.eligible.find(r=>r.id===receipt));
 await act(publish(receipt),409);
 const guest=await request(null,null,200,query);
 assert.equal(guest.profile.name,'Scout A');
 assert.equal(guest.feed[0].mine,false);
 for(const hidden of [A,B,receipt,'petXP','epochXP','AXO-2026-W53','receipt','history','scouts','alias','reports'])assert.ok(!JSON.stringify(guest).includes(hidden),hidden);
 assert.equal((await request(null,null,200,'?profile=invalid')).feed.length,0);
 const brief=await request(A,null,200,'?summary=1');
 assert.equal(brief.results.length,0);
 assert.equal(brief.feed.length,0);
 assert.equal(brief.mine.stats.posts,1);
 const note={action:'note',post,kind:'challenge',text};
 await act(note,400);
 await request(C,note,409);
 await request(B,{...note,text:'See https://example.com'},400);
 const thread=await request(B,note);
 const reply=thread.feed[0].notes[0];
 assert.equal(reply.author.name,'Scout B');
 assert.equal(reply.observation.price,10);
 assert.equal(thread.mine.stats.reviews,1);
 assert.equal(thread.mine.rep,0);
 await request(B,note,409);
 await act({action:'remove-note',post,note:reply.id},409);
 await request(B,{action:'withdraw',post},409);
 assert.equal((await request(C,{action:'report',post,note:reply.id})).feed[0].notes.length,0);
 assert.equal((await request()).feed[0].notes.length,1);
 await request(B,profile('Scout B',false));
 assert.equal((await request()).feed[0].notes.length,0);
 await request(B,profile('Scout B'));
 await request(B,{action:'remove-note',post,note:reply.id});
 assert.ok(!JSON.stringify(await request()).includes(text));
 assert.equal((await request(C,{action:'report',post})).feed.length,0);
 assert.equal((await request()).feed.length,1);
 linked=false;
 await act(profile('Scout A',false));
 await act(profile('Scout A'),403);
 linked=true;
 assert.equal((await request()).feed.length,0);
 assert.equal((await request(null,null,200,query)).profile,null);
 await act(profile('Scout A'));
 assert.equal((await request()).feed.length,1);
 await act(publish(second));await act(publish(third));
 await act(publish(fourth),429);

 // Sampled drawdown and calendar outcomes use the exact same pool and
 // publication timestamp, never a later venue or a duplicate observation.
 time+=hour/2;rows=[sample(1,20)];
 await app.review();await app.review();
 app.stop();app=createPetService(options);
 time=start+hour;
 rows=[sample(1,15,{volume1:3000}),sample(2,18,{pair:address(777)}),sample(3,14,{},true)];
 await app.review();
 const own=await act();
 const p=own.results.find(r=>r.id===post);
 assert.equal(p.drawdown,-25);
 assert.equal(p.samples,3);
 assert.equal(entry(p,1).change,50);
 assert.equal(entry(p,1).seenAt,time);
 assert.equal(entry(own.results.find(r=>r.address===address(3)),1).status,'blocked');
 assert.equal(own.mine.rep,9);
 time+=600001;rows=[sample(2,25)];
 await app.review();
 assert.equal(entry((await act()).results.find(r=>r.address===address(2)),1).status,'missing');
 time=start+6*hour;
 rows=[];extra=[sample(1,8),sample(2,50,{pair:address(777)})];await app.review();
 assert.deepEqual(requested.find(p=>p.address===address(1)),{chain:'base',address:address(1),pair:address(101)});
 extra=[];
 linked=false;
 const withdrawn=await act({action:'withdraw',post});
 linked=true;
 assert.ok(!withdrawn.feed.some(p=>p.id===post));
 assert.equal(withdrawn.mine.stats.withdrawn,1);
 assert.equal(withdrawn.results.find(p=>p.id===post).thesis,'');
 assert.ok(Math.abs(entry(withdrawn.results.find(p=>p.id===post),6).change+20)<1e-8);
 time=start+day;rows=[sample(1,5),sample(2,18),sample(3,15)];
 await app.review();
 const oneDay=await act();
 assert.equal(oneDay.mine.stats.measured,3);
 assert.equal(oneDay.mine.stats.positive,2);
 assert.equal(oneDay.eligible.length,0);
 assert.equal(entry(oneDay.results.find(p=>p.id===post),24).change,-50);
 assert.ok(oneDay.mine.badges.includes('Field Researcher'));
 const stats=(await request(null,null,200,query)).profile.stats;
 assert.equal(stats.measured,3);
 assert.equal(stats.positive,2);
 assert.equal(stats.withdrawn,1);
 time=start+7*day;rows=[sample(1,12),sample(2,20)];
 await app.review();
 assert.equal(entry((await act()).results.find(p=>p.id===post),168).price,12);
 time+=600001;rows=[];await app.review();
 assert.equal(entry((await act()).results.find(p=>p.address===address(3)),168).status,'missing');
 assert.equal((await act()).league.points,0);
 assert.equal((await act()).mine.rep,9);
 time=start+90*day;await app.review();
 assert.equal((await act()).results.length,0);
 assert.equal((await request()).feed.length,0);
 const disk=JSON.parse(await fs.readFile(file,'utf8'));
 assert.equal(disk.scoutCommunity.posts.length,0);
}finally{
 app?.stop();server.close();await fs.rm(dir,{recursive:true,force:true});
}

// Fresh hatches retain their own portrait on both sides of profile privacy.
for(const [form,coat] of coats.entries()){
 const pet=createPet(),data={players:{[A]:pet}};
 const genesisId='AXO-'+String(form).padStart(10,'0');
 bindHatch(pet,{lineageId:lineageKeys[1],xp:0,genesisId},start);
 communityAction(data,A,profile('Scout A'),null,start);
 const own=communityView(data,A,new Map(),start);
 const query={profile:own.mine.id};
 const guest=communityView(data,null,new Map(),start,query);
 const src=portraitPath(0,{form},'ink');
 assert.equal(own.pet.level,1);
 assert.equal(own.mine.form,form);
 assert.equal(guest.profile.form,form);
 assert.equal(guest.profile.avatar,src);
 if(form>=8)assert.equal(src,'/pet/arena-'+coat+'-idle.webp');
 assert.ok(hero('today',own,false).includes('src="'+src+'"'));
 assert.ok(profileView(guest,query).includes('src="'+src+'"'));
 assert.ok(!JSON.stringify(guest).includes(genesisId));
}

// Weeks without activity do not erase cumulative reputation.
const state={players:{[A]:createPet()},rushRanks:{[A]:{career:{wins:3}}}};
const recorded=t=>discovery(state,A,{id:String(t),at:t,address:address(8),chain:'base',status:'confirmed',source:'hatchery',petXP:5},new Map(),t);
recorded(start);recorded(start+21*day);recorded(start+21*day);
assert.equal(leagueTotals(state.league[A]).finds,2);
assert.equal(communityView(state,A,new Map(),start+21*day).mine.rep,7);
assert.ok(communityView(state,A,new Map(),start+21*day).mine.badges.includes('Rush Champion'));
communityAction(state,A,profile('Finder'),null,start);
state.scoutCommunity.posts=[{id:'p',at:start,owner:A,marks:[],notes:[]}];
reviewCommunity(state,new Map(),start-1);
assert.equal(state.scoutCommunity.posts.length,1);
console.log('Scout community passed • private profiles, signed publication, evidence, moderation, rank carry-over, same-pool results, drawdown, withdrawal, expiry and restart.');
