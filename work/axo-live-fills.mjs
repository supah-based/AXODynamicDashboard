/* Read-only settlement checks. A wallet signature alone never becomes a fill. */
import {createHash} from 'node:crypto';
import {Interface,id} from 'ethers';
import {VersionedTransaction} from '@solana/web3.js';
import bs58 from 'bs58';
import {SOL} from './axo-solana-trade.mjs';
import {isAxoOrigin} from './axo-request-origin.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
const zero='0x'+'0'.repeat(40);
const lower=s=>typeof s==='string'?s.toLowerCase():'';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const isHex=s=>typeof s==='string'&&/^0x(?:[a-f0-9]{2})+$/i.test(s);
const evmAddress=s=>/^0x[a-f0-9]{40}$/.test(s||'');
const solAddress=s=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s||'');
const transfer=id('Transfer(address,address,uint256)');
const swaps=new Interface(['event LiFiGenericSwapCompleted(bytes32 indexed transactionId,string integrator,string referrer,address receiver,address fromAssetId,address toAssetId,uint256 fromAmount,uint256 toAmount)']);
const unknown={status:'unverified'},pending={status:'pending'},failed={status:'failed'};
export function tradeDigest(quote){
 if(quote.svm)return sha(VersionedTransaction.deserialize(Buffer.from(quote.svm.serialized,'base64')).message.serialize());
 const data=quote.quote.transactionRequest.data;
 if(!isHex(data))throw Error('Missing transaction bytes.');
 return sha(Buffer.from(data.slice(2),'hex'));
}
function delta(logs,token,wallet){
 let net=0n;
 for(const l of logs){
  if(lower(l.address)!==token||l.topics?.length!==3||l.topics[0]!==transfer||!/^0x[a-f0-9]{64}$/i.test(l.data))continue;
  const target=wallet.slice(2).padStart(64,'0');
  if(lower(l.topics[1])==='0x'+target)net-=BigInt(l.data);
  if(lower(l.topics[2])==='0x'+target)net+=BigInt(l.data);
 }
 return net;
}
export function evmFill(r,network,tx,receipt,tip){
 if(!receipt||!tx)return pending;
 if(!network||lower(tx.hash)!==r.hash||lower(receipt.transactionHash)!==r.hash||Number(tx.chainId)!==network.id||
   lower(tx.from)!==r.wallet||lower(receipt.from)!==r.wallet||lower(tx.to)!==network.router||lower(receipt.to)!==network.router||
   !isHex(tx.input)||sha(Buffer.from(tx.input.slice(2),'hex'))!==r.digest||
   !/^0x[a-f0-9]{64}$/i.test(tx.blockHash)||tx.blockHash!==receipt.blockHash||
   !Number.isSafeInteger(Number(receipt.blockNumber))||Number(receipt.blockNumber)<1||tx.blockNumber!==receipt.blockNumber)return unknown;
 if(!Number.isSafeInteger(Number(tip))||Number(tip)<=Number(receipt.blockNumber))return pending;
 if(receipt.status==='0x0')return failed;
 if(receipt.status!=='0x1'||!Array.isArray(receipt.logs)||receipt.logs.some(l=>l.removed))return unknown;
 const events=[];
 for(const l of receipt.logs)if(lower(l.address)===network.router){
  try{const parsed=swaps.parseLog(l);if(parsed)events.push(parsed.args);}catch{}
 }
 const e=events[0];
 if(events.length!==1||lower(e.receiver)!==r.wallet||lower(e.fromAssetId)!==r.fromToken||lower(e.toAssetId)!==r.toToken||
    String(e.fromAmount)!==r.amountRaw||BigInt(tx.value)!==(r.fromToken===zero?e.fromAmount:0n))return unknown;
 const paid=r.fromToken===zero?e.fromAmount:-delta(receipt.logs,r.fromToken,r.wallet);
 const received=r.toToken===zero?e.toAmount:delta(receipt.logs,r.toToken,r.wallet);
 if(paid!==e.fromAmount||paid<=0n||received<=0n||e.toAmount<=0n||received>e.toAmount)return unknown;
 const fee=isHexQuantity(receipt.effectiveGasPrice)&&isHexQuantity(receipt.gasUsed)?
  String(BigInt(receipt.effectiveGasPrice)*BigInt(receipt.gasUsed)+(isHexQuantity(receipt.l1Fee)?BigInt(receipt.l1Fee):0n)):null;
 return {status:'confirmed',paid:String(paid),received:String(received),fee,block:Number(receipt.blockNumber)};
}
const isHexQuantity=x=>typeof x==='string'&&/^0x[a-f0-9]+$/i.test(x);
export function solanaFill(r,tx){
 if(!tx)return pending;
 if(!tx.meta||tx.transaction?.[1]!=='base64'||!Number.isSafeInteger(tx.slot))return unknown;
 const signed=VersionedTransaction.deserialize(Buffer.from(tx.transaction[0],'base64'));
 if(bs58.encode(signed.signatures[0])!==r.hash||signed.message.staticAccountKeys[0].toBase58()!==r.wallet||
    sha(signed.message.serialize())!==r.digest)return unknown;
 if(tx.meta.err!==null)return failed;
 const {preTokenBalances:before,postTokenBalances:after,preBalances,postBalances,fee}=tx.meta;
 if(!Array.isArray(before)||!Array.isArray(after)||!Number.isSafeInteger(fee))return unknown;
 const qty=(list,mint)=>list.filter(t=>t.owner===r.wallet&&t.mint===mint).reduce((s,t)=>s+BigInt(t.uiTokenAmount.amount),0n);
 const balanceDelta=mint=>qty(after,mint)-qty(before,mint);
 const pre=preBalances?.[0],post=postBalances?.[0];
 if(!Number.isSafeInteger(pre)||!Number.isSafeInteger(post))return unknown;
 const native=BigInt(post)-BigInt(pre)+BigInt(fee);
 const paid=r.fromToken===SOL?BigInt(r.amountRaw):-balanceDelta(r.fromToken);
 const received=r.toToken===SOL?native:balanceDelta(r.toToken);
 if(r.fromToken===SOL&&-native<paid||String(paid)!==r.amountRaw||received<=0n)return unknown;
 return {status:'confirmed',paid:String(paid),received:String(received),fee:String(fee),block:tx.slot,nativeNet:r.toToken===SOL};
}
export function validProof(r,networks){
 if(!r||typeof r.chain!=='string'||r.chain!=='solana'&&!Object.hasOwn(networks,r.chain))return false;
 const sol=r.chain==='solana';
 return [r.wallet,r.toToken,r.fromToken].every(x=>typeof x==='string'&&(sol?solAddress(x):evmAddress(x)))&&
  r.fromToken!==r.toToken&&typeof r.digest==='string'&&/^[a-f0-9]{64}$/.test(r.digest)&&
  typeof r.amountRaw==='string'&&/^[1-9]\d{0,77}$/.test(r.amountRaw)&&typeof r.hash==='string'&&
  (sol?/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(r.hash):/^0x[a-f0-9]{64}$/.test(r.hash));
}
export function createFillReader({rpc,networks,marks=()=>[],now=Date.now}){
 const requests=new Map(),times=[];
 function check(r){
  if(!validProof(r,networks))throw Error('Invalid trade reference.');
  const key=JSON.stringify([r.chain,r.wallet,r.hash,r.digest,r.fromToken,r.toToken,r.amountRaw]);
  if(requests.has(key))return requests.get(key);
  while(times.length&&now()-times[0]>=60000)times.shift();
  if(requests.size>=12||times.length>=120)throw Error('Receipt checks busy.');
  times.push(now());
  const job=rpc.settlement(r.chain,r.hash).then(x=>{
   if(x?.status==='unavailable')return pending;
   const result=r.chain==='solana'?solanaFill(r,x.tx):evmFill(r,networks[r.chain],x.tx,x.receipt,x.tip);
   return {...result,hash:r.hash,chain:r.chain,provider:x.provider,checkedAt:now()};
  }).finally(()=>requests.delete(key));
  requests.set(key,job);return job;
 }
 function prices(ids){
  if(!Array.isArray(ids)||ids.length===0||ids.length>24)throw Error('Invalid pool list.');
  const wanted=ids.map(p=>Stream.exact(p,true)),keys=new Set(wanted.map(Desk.poolKey));
  // Only serve the requested pools from shared observations. No wallet address or private quantities.
  return {rows:marks(wanted).filter(r=>keys.has(Desk.poolKey(r.project))).slice(0,24)};
 }
 async function handle(req,res,u){
  const mark=u.pathname==='/api/trade/marks';
  if(!mark&&u.pathname!=='/api/trade/receipt')return false;
  const send=(code,v)=>{res.writeHead(code,{'content-type':'application/json','cache-control':'private, no-store'});res.end(JSON.stringify(v));};
  if(req.method!=='POST'||!isAxoOrigin(req)||req.headers['x-axo-request']!=='1'||!req.headers['content-type']?.startsWith('application/json')){
   send(403,{error:'Use the dashboard.'});return true;
  }
  try{
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>(mark?6000:1500))throw Error();}
   send(200,mark?prices(JSON.parse(raw)):await check(JSON.parse(raw)));
  }catch{send(400,{error:mark?'Invalid pool request.':'Receipt unavailable. Check wallet activity before retrying.'});}
  return true;
 }
 return {handle,check,prices};
}
