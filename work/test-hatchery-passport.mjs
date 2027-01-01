// A disposable wallet signs only the in-memory Hatchery fixture below.
// No RPC, token interaction, real account or write to Hatchery is involved.
import assert from 'node:assert/strict';
import {Wallet,id} from 'ethers';
import {SiweMessage} from 'siwe';
import {createHatcheryHeat} from './axo-hatchery-heat.mjs';

const signer=Wallet.createRandom(),owner=signer.address,wrong=Wallet.createRandom().address;
let clock=Date.parse('2026-12-29T04:05:06.000Z');
const genesisId='AXO-012345ABCD',lineageId='sapphire_tide';
const genesisHash=id(genesisId),tokenId=BigInt(genesisHash).toString();
const minted={
 status:'MINTED_SOULBOUND',standard:'ERC721_ERC5192_ERC4906',ownerAddress:owner,
 chainId:4663,contractAddress:'0x'+'b'.repeat(40),blockNumber:572,mintedAt:'2026-12-24T11:00:00.000Z',
 tokenId,genesisHash,transactionHash:id('mint'),dnaHash:id('dna'),stateHash:id('state'),
 metadataRevision:1,level:6,metadataUri:'ipfs://private',explorerUrl:'https://private.invalid'
};
const linked={
 status:'OFFCHAIN_WALLET_BOUND',ownerAddress:owner.toLowerCase(),chainId:4663,contractAddress:null,tokenId:null
};
const pet={genesisId,lineageId,name:'Pip',lineage:{id:lineageId,label:'Sapphire Chain Courier'},
 level:10,xp:1392,private:true,inventory:{secret:true},nft:minted};
const board={hatched:true,projectQuests:[],player:{ownerAddress:owner,participation:{complete:true}},
 ledger:{currentEpochId:'AXO-2026-W53',currentEpochXp:0},pet};
let source=board,requests=0,hatches=0;
const api=createHatcheryHeat({
 now:()=>clock,session:req=>({id:'local',address:owner,expiresAt:clock+3600000,...req.session}),
 fetchImpl:async (url,options)=>{
  requests++;
  if(url.endsWith('/wallet/challenge')){
   const message=new SiweMessage({
    domain:'axo.pet',address:owner,uri:'https://axo.pet',version:'1',chainId:4663,nonce:'abc12345',
    statement:'Sign in to AXO. This does not submit a transaction or grant token approval.',
    issuedAt:new Date(clock).toISOString(),expirationTime:new Date(clock+300000).toISOString()
   }).prepareMessage();
   return Response.json({message});
  }
  if(url.endsWith('/wallet/verify')||url.endsWith('/wallet/session'))return Response.json({connected:true,address:owner});
  if(url.endsWith('/hatchery'))return Response.json(source);
  if(url.endsWith('/hatchery/hatch')){
   assert.deepEqual(JSON.parse(options.body),{name:'Pip'});
   hatches++;source={...board,pet:{...pet,nft:linked}};
   return Response.json(source);
  }
  throw Error('Unexpected Hatchery write');
 }
});
async function call(route='?refresh=1',payload,status=200){
 clock+=5000;
 const req={method:payload?'POST':'GET',headers:{host:'127.0.0.1:43187',origin:'http://127.0.0.1:43187',
  'x-axo-request':'1','content-type':'application/json'},async *[Symbol.asyncIterator](){yield JSON.stringify(payload);}};
 let code,cache,response;
 const res={writeHead(c,h){code=c;cache=h['cache-control'];},end(body){response=body;}};
 await api.handle(req,res,new URL('/api/hatchery-heat'+route,'http://127.0.0.1:43187'));
 assert.equal(code,status,response);
 assert.equal(cache,'private, no-store');
 assert.doesNotMatch(response,/private|secret|inventory|dnaHash|genesisHash|metadataUri|explorerUrl/);
 return JSON.parse(response);
}
async function login(){
 const c=await call('/challenge',{});
 return call('/verify',{signature:await signer.signMessage(c.message)});
}
assert.equal((await call()).pet,null);
const earned=(session={},address=owner.toLowerCase())=>api.cachedPetXP({session},address);
assert.equal(earned(),null);
const first=(await login()).pet;
const beforeReads=requests;
assert.equal(earned(),1392);
assert.equal(earned({id:'second-browser'}),null);
assert.equal(earned({address:wrong}),null);
assert.equal(earned({expiresAt:clock}),null);
assert.equal(earned({},wrong.toLowerCase()),null);
clock+=10001;assert.equal(earned(),1392,'A normal lobby visit preserves the growth mark.');
clock+=15*60000-10002;assert.equal(earned(),1392);
clock++;assert.equal(earned(),null);
assert.equal(requests,beforeReads,'Room entry may only read signed cached progress.');
assert.equal(first.genesisId,genesisId);assert.equal(first.lineageId,lineageId);
assert.equal(first.level,10);assert.equal(first.xp,1392);assert.equal(first.epochXp,0);
assert.deepEqual(first.nft,{status:'minted',chainId:4663,contractAddress:minted.contractAddress,tokenId,
 transactionHash:minted.transactionHash,blockNumber:572,mintedAt:Date.parse(minted.mintedAt)});
async function check(p,nft){
 source={...board,pet:p};
 const result=(await call()).pet;
 assert.deepEqual(result.nft,{status:nft});
 return result;
}
const old=await check({name:'Pip',xp:55,level:2,lineage:{label:'Sapphire Chain Courier'}},'unknown');
assert.equal(old.genesisId,null);assert.equal(old.level,2);
assert.equal(earned(),55);
source={...source,player:{}};
await call();assert.equal(earned(),null,'Unbound legacy XP must stay out of public rooms.');
await check({...pet,nft:linked},'unminted');
await check({...pet,nft:{...linked,tokenId}},'unknown');
for(const change of [
 {status:'MINTED'},{chainId:1},{tokenId:'0'},{tokenId:Number(tokenId)},{genesisHash:id('different')},
 {standard:'ERC721'},{contractAddress:'0x'+'0'.repeat(40)},{transactionHash:'0xab'},
 {blockNumber:0},{blockNumber:1.75},{blockNumber:'572'},{mintedAt:'bad'},{mintedAt:'2099-01-01T00:00:00Z'},
 {ownerAddress:undefined},{metadataRevision:0},{level:11},{dnaHash:null},{stateHash:null}
])await check({...pet,nft:{...minted,...change}},'unknown');
assert.equal((await check({...pet,genesisId:'bad'},'unknown')).genesisId,null);
assert.equal((await check({...pet,lineageId:'rose_bloom'},'unknown')).lineageId,null);
source={...board,pet:{...pet,xp:100}};
assert.equal((await call()).pet,null,'The original XP gate still applies.');
assert.equal(earned(),null);
for(const changed of [
 {wallet:{address:wrong}},{player:{...board.player,ownerAddress:wrong}},
 {pet:{...pet,ownerAddress:wrong}},{pet:{...pet,nft:{...minted,ownerAddress:wrong}}},
 {pet:{...pet,nft:{...minted,ownerAddress:[owner]}}}
]){
 source={...board,...changed};
 const conflict=await call('?refresh=1',undefined,401);
 assert.equal(conflict.code,'wallet_mismatch');
 assert.equal(earned(),null);
 const cleared=await call('');
 assert(!cleared.connected&&!cleared.pet&&!cleared.passportReady);
 source=board;await login();
}
const fresh={owner:owner.toLowerCase(),name:'Pip'};
source={hatched:false};
await call('/hatch',{...fresh,owner:wrong},401);
await call('/hatch',{...fresh,trait:1},400);
await call('/hatch',{...fresh,name:''},400);
assert.equal(hatches,0);
await call('/hatch',fresh,409);
source.enrollment={version:2,x:true,telegram:false,canHatch:true};
await call('/hatch',fresh,409);
source.enrollment.telegram=true;assert.equal(hatches,0);
const born=await call('/hatch',fresh);
assert.equal(born.pet.nft.status,'unminted');
assert.equal((await call('/hatch',fresh)).pet.genesisId,genesisId);
assert.equal(hatches,1);
const cached=()=>api.cachedPetXP({},fresh.owner,true);
assert.deepEqual(cached(),{genesisId,lineageId,xp:1392});
source=board;await call();assert.equal(cached().genesisId,genesisId);
source={...board,pet:{...pet,nft:{...minted,tokenId:'2'}}};await call();
assert.equal(cached(),null);
console.log('PASS Private Hatchery passport, legacy pets, verified receipt shape, token binding, owner mismatches and unchanged XP.');
