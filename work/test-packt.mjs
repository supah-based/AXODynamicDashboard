// Standalone service tests. No network, posts, sign-ins or funds.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import {createPackt} from './axo-packt.mjs';
import {check,fail} from './axo-community-store.mjs';
import {publicOrigin} from './axo-request-origin.mjs';

const dir=await fs.mkdtemp(path.join(os.tmpdir(),'axo-packt-'));
const file=path.join(dir,'packt.json'),hour=3600000;
const wallet=n=>'0x'+String(n).padStart(40,'0');
let t=Date.now(),revoked='',expired=false,switched=false;
const keys={1:['ape','reef'],2:['cove'],3:['test']};
const x={enabled:true,
 accounts:async owner=>keys[Number(owner)].map(key=>({key,userId:key+'-id',username:key+'HQ'})),
 async verify({owner,key,userId}){
  const a=(await this.accounts(owner)).find(r=>r.key===key&&r.userId===userId&&r.key!==revoked);
  check(a,'Account disconnected.',403);return a;
 }
};
const fixture={
 0:[1,5000000],1:[2,1000000],2:[1,1000000],3:[3,1000000],
 4:[1,4999999],5:[2,999999],6:[1,5000000],7:[2,1000000],8:[1,1000000]
};
const ends=t+hour;
const lock=minimum=>({config:{enabled:true,token:'AXO'},async verify({owner,lockId}){
 const [holder,n]=fixture[lockId]||[0,0];
 check(owner===wallet(holder)&&n>=minimum,'Lock rejected',403);
 return {unlockAt:expired&&lockId==='0'?t:+lockId>=6?ends+hour:ends,checkedAt:t,lockId};
}});
const config={x,now:()=>t,limit(){},file,locks:{host:lock(5000000),member:lock(1000000)}};
let api=createPackt(config);
async function call(n,route='',d={},status=200,origin=publicOrigin()){
 const s=n?{id:'sess'+n,owner:wallet(n),expiresAt:t+100000}:null;
 const req=Readable.from([Buffer.from(JSON.stringify({owner:s?.owner,...d}))]);
 req.method=route?'POST':'GET';
 req.headers={origin,'content-type':'application/json','x-axo-request':'1'};
 let got,out;
 const res={writeHead(v){got=v;},end(v){out=JSON.parse(v);}};
 try{await api.handle(req,res,route,{s,live(){check(!switched,'Wallet changed',401);}});}
 catch(e){if(!e.publicMessage)throw e;fail(res,e);}
 assert.equal(got,status,route+' — '+JSON.stringify(out));
 return out;
}
try{
 const start={name:'Apeforge',about:'Indie games and community events',key:'ape',lockId:'0'};
 const state=await call(0);
 assert.deepEqual(state.tier,{host:'5000000',member:'1000000'});
 assert.deepEqual(state.accounts,[]);
 await call(0,'/create',start,401);
 await call(1,'/create',start,403,'https://other.invalid');
 await call(1,'/create',{...start,owner:wallet(2)},401);
 for(const lockId of ['4','1'])await call(1,'/create',{...start,lockId},403);
 await call(1,'/create',{...start,key:'cove'},403);
 switched=true;await call(1,'/create',start,401);switched=false;
 const host=await call(1,'/create',start);
 const group=host.group;
 await call(1,'/create',{...start,name:'Other'},409);
 const post={group,key:'cove',message:'Run a launch demo',lockId:'1'};
 await call(2,'/apply',{...post,lockId:'5'},403);
 await call(2,'/apply',{...post,lockId:'0'},403);
 await call(1,'/apply',{...post,key:'ape',lockId:'2'},409);
 const member=await call(2,'/apply',post);
 await call(2,'/open',member,403);
 await call(3,'/open',host,403);
 const guest=JSON.stringify(await call(0));
 for(const hidden of ['Run a launch demo',wallet(1),member.seat,'ape-id','lockId'])assert(!guest.includes(hidden));
 const request=(await call(1,'/open',host)).board.requests[0];
 assert.equal(request.message,post.message);
 revoked='cove';await call(1,'/accept',{...host,target:member.seat},403);revoked='';
 const accept=await Promise.allSettled(Array.from({length:2},()=>call(1,'/accept',{...host,target:member.seat})));
 assert.equal(accept.filter(r=>r.status==='fulfilled').length,1);
 assert.match(accept.find(r=>r.status==='rejected').reason.message,/409/);
 const second=await call(1,'/apply',{...post,key:'reef',lockId:'2'});
 await call(2,'/accept',{...member,target:second.seat},403);
 await call(1,'/accept',{...host,target:second.seat});
 const next=(await call(2,'/open',member)).board;
 assert.equal(next.team.length,3);assert.deepEqual(next.requests,[]);
 assert(!JSON.stringify(next).includes(wallet(1)));
 const event={...host,kind:'event',text:'Pair up for a developer demo',when:t+hour,link:'https://x.com/apeHQ/status/112?foo=test'};
 await call(1,'/write',{...event,link:'https://x.com/other/status/11'},400);
 await call(1,'/write',{...event,when:t},400);
 const saved=(await call(1,'/write',event)).board.notes[0];
 assert.equal(saved.link,'https://x.com/apeHQ/status/112');
 await call(1,'/write',event,429);
 await call(2,'/hide',{...member,note:saved.id},403);
 const reply={...member,note:saved.id,text:'We can host a live prototype.'};
 await call(2,'/offer',reply);
 api=createPackt(config);
 const board=(await call(1,'/open',host)).board;
 assert.equal(board.notes[0].offers[0].text,reply.text);
 assert(!JSON.stringify(await call(0)).includes(reply.text));
 await call(1,'/close',{...host,note:saved.id});
 await call(2,'/offer',reply,409);
 expired=true;await call(2,'/open',member,403);expired=false;
 revoked='ape';await call(2,'/open',member,403);revoked='';
 revoked='cove';await call(2,'/write',{...member,kind:'update',text:'Launch date is fixed'},403);revoked='';
 const third=await call(3,'/apply',{...post,key:'test',lockId:'3'});
 await call(1,'/decline',{...host,target:third.seat});
 await call(3,'/open',third,403);
 const withdrawing=await call(3,'/apply',{...post,key:'test',lockId:'3'});
 await call(3,'/leave',withdrawing);
 await call(1,'/remove',{...host,target:second.seat});
 await call(1,'/open',second,403);
 await call(1,'/apply',{...post,key:'reef',lockId:'2'},409);
 t=ends+1;
 assert.equal((await call(0)).groups.length,0);
 await call(1,'/open',host,403);
 await call(1,'/renew',{...host,lockId:'6'});
 await call(2,'/open',member,403);
 await call(2,'/renew',{...member,lockId:'7'});
 assert.equal((await call(2,'/open',member)).board.team.length,2);
 await call(2,'/leave',member);
 await call(2,'/open',member,403);
 api=createPackt({...config,x:{enabled:false}});
 assert.equal((await call(1)).enabled,false);
 await call(1,'/create',start,503);
 console.log('PACKT passed • exact tiers, X and wallet binding, approvals, privacy, distinct projects, events, co-host offers, membership rollback, expiry, renewal and restart.');
}finally{await fs.rm(dir,{recursive:true,force:true});}
