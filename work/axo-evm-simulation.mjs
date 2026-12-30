// Read-only evidence for paper research. Two equal-size opposing quotes use
// one pinned state. Neither leg executes a wallet transfer, proves tax status,
// or accounts for gas, MEV or the post-buy state of a real round trip.
import {AbiCoder,Interface,keccak256} from 'ethers';

const ZERO='0x'+'0'.repeat(40);
const ADDRESS=/^0x[0-9a-f]{40}$/;
const ID=/^0x[0-9a-f]{64}$/;
const ETH={decimals:18,size:20000000000000000n};
const USD={decimals:6,size:50000000n,parity:true};
// https://developers.uniswap.org/deployments.json • Arc 5042, Robinhood 4663.
// Only the deployed V4 quoter & manager are identical on these two networks.
// Slipstream factories separately pinned from on-chain pool.factory() reads.
// A matching factory claim alone is insufficient. Verify its reverse mapping.
const manager='0x8366a39cc670b4001a1121b8f6a443a643e40951';
const v4Quoter='0x8dc178efb8111bb0973dd9d722ebeff267c98f94';
const networks={
 arc:{
  positions:'0x6049c9a0e26405c0985f9e3685c87d0ae917f82b',
  factory:'0xf0db7b58379503491d857db50ac9ece64c653918',
  quoter:'0x7dfd4f31be6814d2906bde155c3e1b146eac1468',
  slipstream:'0x7f83235643181e440433400a027618cd50879751',
  quotes:{
   [ZERO]:{decimals:18,size:50000000000000000000n,parity:true}, // native USDC
   '0x3600000000000000000000000000000000000000':USD, // ERC-20 USDC
   '0x128cc466b61f542da60c70e3aa11c10e19b84edb':ETH
  }
 },
 robinhood:{
  positions:'0x58daec3116aae6d93017baaea7749052e8a04fa7',
  factory:'0x1f7d7550b1b028f7571e69a784071f0205fd2efa',
  quoter:'0x33e885ed0ec9bf04ecfb19341582aadcb4c8a9e7',
  slipstream:'0xc63d7338c178e805c544b8f897066bd3bbcbe136',
  quotes:{
   [ZERO]:ETH,
   '0x0bd7d308f8e1639fab988df18a8011f41eacad73':ETH,
   '0x5fc5360d0400a0fd4f2af552add042d716f1d168':USD // USDG
  }
 }
};
const keyTypes=['address','address','uint24','int24','address'];
const abi=new Interface([
 'function poolKeys(bytes25) view returns(address,address,uint24,int24,address)',
 'function poolManager() view returns(address)',
 'function decimals() view returns(uint8)',
 'function token0() view returns(address)',
 'function token1() view returns(address)',
 'function factory() view returns(address)',
 'function fee() view returns(uint24)',
 'function getPool(address,address,uint24) view returns(address)',
 'function getPool(address,address,int24) view returns(address)',
 'function tickSpacing() view returns(int24)',
 'function liquidity() view returns(uint128)',
 'function slot0() view returns(uint160,int24,uint16,uint16,uint16,bool)',
 'function quoteExactInputSingle(((address,address,uint24,int24,address),bool,uint128,bytes)) returns(uint256,uint256)',
 'function quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns(uint256,uint160,uint32,uint256)'
]);
const V4='quoteExactInputSingle(((address,address,uint24,int24,address),bool,uint128,bytes))';
const V3='quoteExactInputSingle((address,address,uint256,uint24,uint160))';
const lower=s=>typeof s==='string'?s.toLowerCase():'';
const failed=(message,status='unavailable')=>({status,source:'EVM RPC',paperOnly:true,message});
class NoQuote extends Error{}
function check(ok,message,status='unavailable'){
 if(!ok)throw Object.assign(new NoQuote(message),{status});
}
const quantity=v=>typeof v==='string'&&/^0x[0-9a-f]+$/i.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>0;
function blockTime(header,now){
 check(quantity(header?.number)&&quantity(header.timestamp)&&ID.test(lower(header.hash))&&BigInt(header.hash)>0n,
  'A canonical block header is required.');
 const time=Number(header.timestamp)*1000;
 check(Number.isSafeInteger(time)&&time<=now&&now-time<=90000,'The RPC block is stale or future dated.');
 return time;
}
function reader(rpc,tag){
 return async(to,fn,args=[])=>{
  const data=abi.encodeFunctionData(fn,args);
  const out=(await rpc('eth_call',[{to,data},tag],45000)).data;
  // All allowed responses have fixed-width outputs. Reject short/extra
  // answers, non-canonical ABI words and responses from a different ABI.
  const values=Array.from(abi.decodeFunctionResult(fn,out));
  check(abi.encodeFunctionResult(fn,values)===lower(out),'Unexpected contract response.');
  return values.map(v=>typeof v==='string'?lower(v):v);
 };
}
function assertTokens(a,b,token){
 check(ADDRESS.test(a)&&ADDRESS.test(b)&&a<b&&(token===a||token===b),
  'The requested token does not match this pool.');
}

async function uniswap4(call,net,{address,pool}){
 // PositionManager indexes the first 25 bytes. Recompute the full 32 bytes
 // from the exact currencies, fee, spacing and hook before any quote.
 const key=await call(net.positions,'poolKeys',[pool.slice(0,52)]);
 const [a,b,fee,spacing,hook]=key;
 assertTokens(a,b,address);
 check(spacing>0n&&spacing<=32767n&&(fee<1000000n||fee===8388608n)&&
  keccak256(AbiCoder.defaultAbiCoder().encode(keyTypes,key))===pool,'V4 pool key could not be verified.');
 check((await call(v4Quoter,'poolManager'))[0]===manager,'Unexpected V4 pool manager.');
 return {
  pair:[a,b],venue:'Uniswap v4',method:'v4-exact-quoter',manager,hook,quoter:v4Quoter,
  // This is the nominal LP tier only. Dynamic fees are only in the quote.
  feeBps:fee===8388608n?null:Number(fee)/100,
  quote:async(zeroForOne,amount)=>(await call(v4Quoter,V4,[[key,zeroForOne,amount,'0x']]))[0]
 };
}

// Slipstream single-band model using fee(), slot0() and active liquidity.
// Integer rounding follows SqrtPriceMath / SwapMath. Never extrapolate depth
// into the next band where the active liquidity or the fee may change.
function inBand(slot,L,spacing,fee){
 const [p,tick,,,,unlocked]=slot,Q=1n<<96n;
 check(unlocked&&p>0n&&L>0n&&tick>=-887272n&&tick<=887272n,'Pool has no active, unlocked liquidity.');
 const width=Number(spacing),low=Math.floor(Number(tick)/width)*width;
 const priceTick=s=>2*Math.log(Number(s)/Number(Q))/Math.log1p(0.0001);
 const current=priceTick(p);
 check(current>=Number(tick)-1e-6&&current<=Number(tick)+1+1e-6,'Pool price and tick disagree.');
 return (zeroForOne,amount)=>{
  const net=amount*(1000000n-fee)/1000000n;
  const divisor=L*Q+net*p;
  const next=zeroForOne?(L*Q*p+divisor-1n)/divisor:p+net*Q/L;
  // The float check only rejects boundary cases. All amount math is BigInt.
  const after=priceTick(next);
  check(Math.min(current,after)>low+0.001&&Math.max(current,after)<low+width-0.001&&
   after>-887272&&after<887272,'Quote would touch a tick boundary. More liquidity data required.');
  return zeroForOne?L*(p-next)/Q:L*Q*(next-p)/(next*p);
 };
}

async function addressPool(call,net,{address,pool}){
 const [factory]=await call(pool,'factory');
 const cl=factory===net.slipstream;
 check(factory===net.factory||cl,'No supported factory for this pool.','unsupported');
 const [[a],[b],[fee]]=await Promise.all(['token0','token1','fee'].map(fn=>call(pool,fn)));
 assertTokens(a,b,address);
 check(a!==ZERO&&fee<1000000n,'Pool currencies or LP fee invalid.');
 if(cl){
  const [spacing]=await call(pool,'tickSpacing');
  check(spacing>0n&&spacing<=32767n&&
   (await call(factory,'getPool(address,address,int24)',[a,b,spacing]))[0]===pool,
   'Slipstream pool did not match the factory.');
  const [slot,[liquidity]]=await Promise.all([call(pool,'slot0'),call(pool,'liquidity')]);
  return {pair:[a,b],venue:'Slipstream',method:'cl-range-model',factory,feeBps:Number(fee)/100,
   quote:inBand(slot,liquidity,spacing,fee)};
 }
 const [[registered],[origin]]=await Promise.all([
  call(factory,'getPool(address,address,uint24)',[a,b,fee]),call(net.quoter,'factory')
 ]);
 check(registered===pool&&origin===factory,'Uniswap v3 pool or quoter did not match the factory.');
 return {pair:[a,b],venue:'Uniswap v3',method:'v3-exact-quoter',factory,quoter:net.quoter,feeBps:Number(fee)/100,
  quote:async(zeroForOne,amount)=>{
   const [out,next]=await call(net.quoter,V3,[[zeroForOne?a:b,zeroForOne?b:a,amount,fee,0n]]);
   // QuoterV2 can stop at its default price limit with a partial input.
   check(next>4295128740n&&next<1461446703485210103287273052203988822378723970341n,
    'Uniswap v3 quote reached a price limit.');
   return out;
  }};
}

async function measure(rpc,id,size,now){
 const header=(await rpc('eth_getBlockByNumber',['latest',false],6000)).data;
 const blockAt=blockTime(header,now());
 const call=reader(rpc,header.number);
 const net=networks[id.chain];
 const {pair,quote,...venue}=await (ID.test(id.pool)?uniswap4:addressPool)(call,net,id);
 const buyZeroForOne=pair[1]===id.address;
 const quoteToken=pair[buyZeroForOne?0:1];
 const unit=net.quotes[quoteToken];
 check(unit,'Pool counterasset does not have a supported sizing unit.','unsupported');
 const input=size==null?unit.size:BigInt(size);
 check(input>0n&&input<=unit.size*5n,'Requested sample exceeds the paper limit.','unsupported');
 const decimals=async token=>token===ZERO?18:Number((await call(token,'decimals'))[0]);
 const [tokenDecimals,quoteDecimals]=await Promise.all([decimals(id.address),decimals(quoteToken)]);
 check(tokenDecimals<=36&&quoteDecimals===unit.decimals,'Unexpected token precision.');
 const bought=await quote(buyZeroForOne,input);
 check(bought>0n&&bought<(1n<<128n),'No positive, reversible quote at this size.');
 const sold=await quote(!buyZeroForOne,bought);
 check(sold>0n&&sold<=input,'The exact-pool reverse quote is empty or inconsistent.');
 const final=(await rpc('eth_getBlockByNumber',[header.number,false],1000)).data;
 check(blockTime(final,now())===blockAt&&Number(final.number)===Number(header.number)&&
  lower(final.hash)===lower(header.hash),'Pool observation changed during the read.');
 return {...id,...venue,status:'available',source:'EVM RPC',paperOnly:true,
  block:Number(header.number),blockHash:lower(header.hash),blockAt,receivedAt:blockAt,
  quoteToken,quoteDecimals,tokenDecimals,quoteUsd:unit.parity?1:null,quoteUsdBasis:unit.parity?'assumed-parity':null,
  maxBuyInRaw:String(unit.size*5n),buyInRaw:String(input),buyOutRaw:String(bought),sellInRaw:String(bought),sellOutRaw:String(sold),
  buyTax:null,sellTax:null,message:'Two independent paper observations at one block. Wallet transfers, token taxes and gas untested.'};
}

export function createEvmSimulation({withPaperRpc,now=Date.now}={}){
 return async function simulate(q){
  const chain=q?.chain,address=lower(q?.address),pool=lower(q?.pool),size=q?.buyInRaw;
  if(typeof chain!=='string'||!Object.hasOwn(networks,chain)||!ADDRESS.test(address)||address===ZERO||
   (!ADDRESS.test(pool)&&!ID.test(pool))||BigInt(pool)===0n||pool===address||
   (size!=null&&(typeof size!=='string'||!/^[1-9]\d{0,38}$/.test(size)))){
   return failed('An exact Arc or Robinhood token, pool and valid sample size are required.','unsupported');
  }
  try{
   const result=await withPaperRpc(chain,async rpc=>{
    try{return await measure(rpc,{chain,address,pool},size,now);}
    catch(e){if(e instanceof NoQuote)return failed(e.message,e.status);throw e;}
   });
   if(result?.message)return result;
  }catch{}
  return failed('Exact pool metadata or a quote was unavailable at one recent block.');
 };
}
