// Deterministic RPC fixtures. No credentials, network or wallet.
import assert from 'node:assert/strict';
import {AbiCoder,id,keccak256} from 'ethers';
import {createEvmSimulation} from './axo-evm-simulation.mjs';

const now=Date.UTC(2026,11,30),native='0x'+'0'.repeat(40);
const token='0x'+'1'.repeat(40),pair='0x'+'a'.repeat(40);
const usdc='0x3600000000000000000000000000000000000000';
const manager='0x8366a39cc670b4001a1121b8f6a443a643e40951';
const factory='0xf0db7b58379503491d857db50ac9ece64c653918';
const cl='0x7f83235643181e440433400a027618cd50879751';
const coder=AbiCoder.defaultAbiCoder(),Q=1n<<96n;
const keyTypes=['address','address','uint24','int24','address'];
const poolId=key=>keccak256(coder.encode(keyTypes,key));
const sel=s=>id(s).slice(0,10);
const v4='((address,address,uint24,int24,address),bool,uint128,bytes)';
const v3='(address,address,uint256,uint24,uint160)';
const encode=(t,v)=>coder.encode([t],[v]);

async function sample(o={}){
 const chain=o.chain??'arc',is4=!o.mode;
 const key=o.key??(chain==='arc'?[token,usdc,3000,60,native]:[native,token,10000,100,'0x'+'d'.repeat(40)]);
 const pool=o.pool??(is4?poolId(key):pair);
 const calls=[],legs=[],tags=[],blocks=[];
 const header={number:'0x123',timestamp:'0x'+((now+(o.offset??-3000))/1000).toString(16),hash:'0x'+'f'.repeat(64)};
 const answer=(to,selector,args)=>{
  const f=o.mode==='cl'?cl:factory;
  switch(selector){
   case sel('poolKeys(bytes25)'):return coder.encode(keyTypes,key);
   case sel('poolManager()'):return encode('address',o.wrongManager?pair:manager);
   case sel('decimals()'):return encode('uint8',to===usdc?o.usdcDecimals??6:18);
   case sel('factory()'):return encode('address',o.badFactory?pair:f);
   case sel('token0()'):return encode('address',token);
   case sel('token1()'):return encode('address',usdc);
   case sel('fee()'):return encode('uint24',500n);
   case sel('getPool(address,address,uint24)'):
   case sel('getPool(address,address,int24)'):return encode('address',o.wrongPool?token:pair);
   case sel('tickSpacing()'):return encode('int24',50);
   case sel('liquidity()'):return encode('uint128',o.liquidity??1000000000000n);
   case sel('slot0()'):return coder.encode(['uint160','int24','uint16','uint16','uint16','bool'],
    [Q*1001n/1000n,19,1,1,1,!o.locked]);
   case sel('quoteExactInputSingle('+v4+')'):
   case sel('quoteExactInputSingle('+v3+')'):{
    const [leg]=coder.decode([is4?v4:v3],args);
    legs.push(leg);
    const out=legs.length===1?1500000n:o.sell??49900000n;
    if(o.rpcFailure)throw Error('internal address should not leak');
    return is4?coder.encode(['uint256','uint256'],[out,90000n]):
     coder.encode(['uint256','uint160','uint32','uint256'],[out,o.limit?4295128740n:Q,3,30000n]);
   }
   default:throw Error('Unexpected selector');
  }
 };
 const rpc=async(method,params)=>{
  calls.push(method);
  if(method==='eth_getBlockByNumber'){
   blocks.push(params);
   return {data:o.reorg&&blocks.length>1?{...header,hash:'0x'+'a'.repeat(64)}:header};
  }
  const [{to,data},tag]=params;
  tags.push(tag);
  return {data:answer(to,data.slice(0,10),'0x'+data.slice(10))};
 };
 const run=createEvmSimulation({withPaperRpc:(_,fn)=>fn(rpc),now:()=>now});
 const result=await run({chain,pool,address:o.address??token,buyInRaw:o.size});
 assert(calls.every(m=>m==='eth_call'||m==='eth_getBlockByNumber'));
 assert(tags.every(tag=>tag===header.number));
 if(result.status==='available'){
  assert.deepEqual(blocks,[['latest',false],[header.number,false]]);
  assert.equal(result.blockAt,now-3000);
  assert.equal(result.receivedAt,result.blockAt);
  assert.equal(result.sellInRaw,result.buyOutRaw);
  assert.equal(result.paperOnly,true);
  assert.equal(result.sellTax,null);
  assert.equal(result.buyTax,null);
  assert.equal(result.simulationSuccess,undefined);
  assert.doesNotThrow(()=>JSON.stringify(result));
 }
 return {result,legs,calls};
}
for(const chain of ['arc','robinhood']){
 const {result:r,legs}=await sample({chain});
 assert.equal(r.status,'available',r.message);
 assert.equal(r.method,'v4-exact-quoter');
 assert.equal(r.manager,manager);
 assert.equal(r.feeBps,chain==='arc'?30:100);
 assert.equal(r.quoteToken,chain==='arc'?usdc:native);
 assert.equal(r.quoteUsd,chain==='arc'?1:null);
 assert.equal(r.buyInRaw,chain==='arc'?'50000000':'20000000000000000');
 assert.equal(legs[0][1],chain==='robinhood');
 assert.equal(legs[1][1],!legs[0][1]);
 assert.equal(String(legs[1][2]),r.buyOutRaw);
 assert.equal(poolId(legs[1][0]),r.pool);
}
const dynamic=(await sample({key:[native,token,8388608,5,pair]})).result;
assert.equal(dynamic.buyInRaw,'50000000000000000000');
assert.equal(dynamic.feeBps,null);
const v=await sample({mode:'v3',size:'130000000'});
assert.equal(v.result.method,'v3-exact-quoter');
assert.equal(v.result.buyInRaw,'130000000');
assert.equal(v.legs[0][0].toLowerCase(),usdc);
assert.equal(v.legs[1][0].toLowerCase(),token);
assert.equal(v.legs[1][2],1500000n);
assert.equal(v.legs[1][3],500n);
const slip=(await sample({mode:'cl'})).result;
assert.equal(slip.method,'cl-range-model',slip.message);
assert.equal(slip.feeBps,5);
assert(BigInt(slip.sellOutRaw)<50000000n&&BigInt(slip.sellOutRaw)>49800000n);

for(const q of [{chain:'ethereum'},{address:native},{pool:'0xabc'},{pool:token},{size:5},{size:'0'},{size:'1e2'}]){
 const r=await sample(q);
 assert.equal(r.result.status,'unsupported');
 assert.equal(r.calls.length,0);
}
const original=poolId([token,usdc,3000,60,native]);
for(const q of [
 {pool:original.slice(0,64)+'ff'},{wrongManager:true},{address:pair},{size:'250000001'},{rpcFailure:true},
 {offset:-91000},{offset:1000},{reorg:true},{sell:0n},{sell:50000001n},{usdcDecimals:18},
 {key:[token,pair,3000,60,native]},{mode:'v3',badFactory:true},{mode:'v3',limit:true},
 {mode:'v3',wrongPool:true},{mode:'cl',wrongPool:true},{mode:'cl',locked:true},
 {mode:'cl',liquidity:1000n},{mode:'cl',liquidity:0n}
]){
 const {result}=await sample(q);
 assert.notEqual(result.status,'available',String(Object.keys(q)));
 assert.equal(result.buyOutRaw,undefined);
 assert(!result.message.includes('internal address'));
}
console.log('Arc & Robinhood paper quote checks passed (v4, v3 and single-band Slipstream).');
