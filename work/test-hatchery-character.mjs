import assert from 'node:assert/strict';
import test from 'node:test';
import {getBytes} from 'ethers';
import {characterView,chooseCharacter,enrollment} from './axo-hatchery-character.mjs';
import {createHatcheryClient} from './axo-hatchery-client.js';
import {hatchRoll,hatchRollFor} from './axo-pet-genetics.mjs';
import {fetchImpl,wallet,owner,other,board,writes} from './test-hatchery-fixture.mjs';

const genesisId=board.pet.genesisId;
const identity={genesisId,lineageId:board.pet.lineageId,nft:{status:'unminted'}};
const passport={x:true,telegram:true};
const original=hatchRoll(genesisId);
const legacy={...original,genesisId,selection:'legacy',canChoose:true,locked:false,identityVerified:true};
const form=(original.form+1)%10;
const verified=(arena,links=passport)=>characterView(identity,{pet:{arena}},links);

test('Missing proofs, forged tickets and an arbitrary new hatch cannot choose a fighter',()=>{
 for(const key of ['x','telegram']){
  assert.equal(enrollment({hatched:false,enrollment:{version:2,...passport,[key]:false,canHatch:true}}).canHatch,false);
  assert.equal(verified(legacy,{...passport,[key]:false}).canChoose,false);
 }
 for(const change of [{form},{genesisId:'AXO-EEEEEEEEEE'},{version:1},{locked:true},{selection:'random'},
   {identityVerified:false},{trait:11},{styleRoll:-1},{passive:42},{canChoose:'true'}]){
  assert.equal(verified({...legacy,...change}),null);
 }
 const born={...legacy,locked:true,canChoose:false,selection:'random'};
 assert.equal(verified({...born,form}),null);
 assert.deepEqual(hatchRollFor({...identity,character:verified(born)}),original);
});

test('Interrupted writes require a matching pet, NFT and immutable trait roll',async()=>{
 const before={...identity,xp:40,character:verified(legacy)};
 const pet={...before,character:verified({...legacy,form,locked:true,canChoose:false})};
 for(const [delta,confirmed] of [[{},true],[{xp:39},false],[{character:before.character},false],
  [{nft:{status:'minted',tokenId:'99'}},false],[{lineageId:'swapped'},false]]){
  let reads=0,calls=0;
  const action=chooseCharacter({owner,form,genesisId},async()=>++reads===1?before:{...pet,...delta},async fields=>{
   calls++;assert.deepEqual(fields,{form});throw Object.assign(Error('lost receipt'),{status:502});
  });
  if(confirmed)await action;else await assert.rejects(action,{code:'character_unconfirmed'});
  assert.equal(calls,1);
 }
});

test('Streams verifies signed owner, permits only one form choice and never forwards traits',async()=>{
 const provider={request:async({method,params})=>method==='eth_accounts'?[owner]:wallet.signMessage(getBytes(params[0]))};
 const client=createHatcheryClient({owner,provider,fetchImpl});
 await assert.rejects(client.chooseCharacter(genesisId,form),{status:401});
 await client.connect();await client.hatch('Moon');
 await assert.rejects(client.chooseCharacter(genesisId,form),{status:409});
 board.pet.arena=legacy;
 for(const [payload,status] of [[{owner:other},401],[{form:'1'},400],[{form:10},400],[{trait:1},400],[{genesisId:'AXO-EEEEEEEEEE'},409]]){
  const res=await fetchImpl('/api/hatchery-heat/character',{credentials:'same-origin',redirect:'error',headers:{'x-axo-request':'1','content-type':'application/json'},method:'POST',body:JSON.stringify({owner,form,genesisId,...payload})});
  assert.equal(res.status,status);
 }
 const changes=()=>writes.filter(path=>path.endsWith('/form')).length;
 assert.equal(changes(),0);
 const result=await client.chooseCharacter(genesisId,form);
 assert.deepEqual(hatchRollFor(result.pet),{...original,form});
 assert.equal(result.pet.character.canChoose,false);
 assert.equal(result.pet.xp,board.pet.xp);
 await assert.rejects(client.chooseCharacter(genesisId,original.form),{status:409});
 assert.equal(changes(),1);
});
