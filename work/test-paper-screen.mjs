// Isolated deterministic fixtures. No network, wallet, signature or private key.
import assert from 'node:assert/strict';
import {createPaperScreen} from './axo-paper-screen.mjs';
import {AXO} from './axo-identity.mjs';

let clock=1800000000000;
const now=()=>clock,evm=i=>'0x'+i.toString(16).padStart(40,'0');
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0');
const arc={chain:'arc',address:evm(10),pool:evm(11)};
const sol=i=>'1'.repeat(31)+'23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'[i];
const spl={chain:'solana',address:sol(0),pool:sol(1)};
const program='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',v22='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const wrap=data=>({data,at:now()});
function fixture(p=arc,opt={}){
 const calls=[],requests=[];
 const withPaperRpc=async(chain,read)=>{
  assert.equal(chain,p.chain);
  if(opt.down)return {status:'unavailable'};
  const context={slot:1000};
  return read(async(method,params)=>{
   calls.push([method,params]);
   if(method==='eth_getBlockByNumber')return wrap({number:'0x42',timestamp:'0x'+(clock/1000-(opt.lag||0)).toString(16)});
   if(method==='eth_getCode')return wrap(opt.noCode?'0x':'0x60006000');
   if(method==='eth_call'){
    const [{data,to},block]=params;
    assert.equal(block,'0x42');
    if(to===p.pool)return wrap(word(data==='0x0dfe1681'&&!opt.wrongPair?p.address:evm(90)));
    assert.equal(to,p.address);
    if(data==='0x8da5cb5b')return wrap(word(99));
    if(data==='0x18160ddd')return wrap(word(1000));
    if(data==='0x313ce567')return wrap(word(18));
    if(data==='0x5c975abb')return wrap(opt.noPause?'0x':word(!!opt.pause));
    if(data.startsWith('0x70a08231'))return wrap(word(400));
   }
   if(method==='getBlockTime')return wrap(clock/1000);
   if(method==='getAccountInfo'){
    assert.equal(params[0],p.address);
    return wrap({context,value:{owner:opt.program||program,executable:false,data:{parsed:{type:'mint',info:{
     supply:'1000',decimals:6,isInitialized:true,mintAuthority:null,freezeAuthority:null,...opt.mint
    }}}}});
   }
   const amounts=opt.solAmounts||[400,80,40,30,25,20,20,10,10,5];
   if(method==='getTokenLargestAccounts'){
    if(opt.denied)throw Error('429');
    return wrap({context,value:amounts.map((v,i)=>({address:sol(i+2),amount:String(v),decimals:6}))});
   }
   if(method==='getMultipleAccounts'){
    assert.equal(params[1].minContextSlot,1000);
    return wrap({context,value:amounts.map((v,i)=>({owner:opt.program||program,executable:false,
     data:{parsed:{type:'account',info:{mint:opt.wrongMint?sol(41):p.address,state:opt.frozen?'frozen':'initialized',
       owner:opt.cluster&&[1,2].includes(i)?sol(38):sol(i+20),tokenAmount:{amount:String(v),decimals:6}}}}}))});
   }
   throw Error('Unexpected RPC method');
  });
 };
 const source={get:async(url,request)=>{
  requests.push({url,request});
  if(url.includes('geckoterminal')){
   assert.equal(request.headers.authorization,undefined);
   if(!opt.aggregate)throw Error('Not indexed');
   const address=opt.badAggregate?evm(17):p.address;
   return wrap({data:{type:'token',id:p.chain+'_'+address,attributes:{address,decimals:p.chain==='solana'?6:18,
    is_honeypot:!!opt.honeypot,holders:{count:127,last_updated:new Date(clock-(opt.old?1000000:2000)).toISOString(),
     distribution_percentage:{top_10:'60.20'}}}}});
  }
  if(opt.noExplorer)throw Object.assign(Error('Missing key'),{status:403});
  if(url.endsWith('/holders')){
   const units=opt.amounts||[400,80,40,30,25,20,20,10,10,5];
   const reserve=p.pool.length===66?AXO.poolManager:p.pool;
   return wrap({items:units.map((v,i)=>({address:{hash:i===0||opt.duplicate?reserve:evm(i+30)},value:String(v)}))});
  }
  return {...wrap({address_hash:opt.mismatch?evm(12):p.address,type:'ERC-20',decimals:'18',total_supply:opt.otherSupply?'2000':'1000',holders_count:'256'}),delivery:opt.stale?'stale-memory':'fresh'};
 }};
 return {...createPaperScreen({now,source,withPaperRpc,blockscoutKey:opt.key||null}),requests,calls};
}

const api=fixture();
for(const q of [null,{}, {...arc,chain:'base'},{...arc,chainId:4663},{...arc,pair:evm(44)},
 {...arc,pool:'0x'},{...arc,pool:arc.address},{...AXO,manager:evm(10)},{...spl,address:'1'.repeat(44)},{...spl,vaults:['malformed']}])
 assert.equal((await api.screen(q)).status,'unknown');
assert.equal(api.calls.length,0);
const [a,b]=await Promise.all([api.screen(arc),api.screen({...arc,address:'0x'+arc.address.slice(2).toUpperCase()})]);
assert.deepEqual(a,b);assert.equal(api.local(arc),a);
assert.equal(api.calls.filter(([m])=>m==='eth_getBlockByNumber').length,1);
assert.equal(a.status,'measured');assert.equal(a.holderStatus,'measured');
assert.equal(a.concentration,.64);assert.equal(a.concentrationExPool,.24);
assert.equal(a.largestShare,.4);assert.equal(a.largestShareExPool,.08);
assert.equal(a.controls.owner,evm(99));assert.equal(a.controls.paused,false);
assert.equal(a.holderCount,256);assert.equal(a.sellTax,null);assert.equal(a.buyTax,null);
assert.equal(api.local({...arc,pool:evm(88)}),null);
clock+=100000;assert.equal(api.local(arc),null);
assert.equal((await fixture(arc,{pause:true}).screen(arc)).status,'restricted');
assert.equal((await fixture(arc,{noPause:true}).screen(arc)).controls.paused,null);
for(const opt of [{down:true},{lag:140},{noCode:true}])assert.equal((await fixture(arc,opt).screen(arc)).status,'unknown');
for(const opt of [{mismatch:true},{otherSupply:true},{stale:true},{duplicate:true},{amounts:[400,350,300]}]){
 const r=await fixture(arc,opt).screen(arc);
 assert.equal(r.holderStatus,'unknown');assert.equal(r.concentration,null);
}
for(const opt of [{wrongPair:true},{amounts:[400,200,40,30,25,20,20,10,10,5]},
 {amounts:[400,100,100,100,100,20,20,20,20,20]}]){
 const r=await fixture(arc,opt).screen(arc);
 assert.equal(r.status,'restricted');assert.ok(r.reasons.some(v=>/20%|50%/.test(v)));
}
const fakeKey='fixture-only-key';
const keyed=fixture(arc,{key:fakeKey});
assert.ok(!JSON.stringify(await keyed.screen(arc)).includes(fakeKey));
assert.ok(keyed.requests.every(({url,request})=>url.startsWith('https://api.blockscout.com/5042/')&&
 !url.includes(fakeKey)&&request.headers.authorization==='Bearer '+fakeKey));
// A familiar V4 address with unexpected runtime code never receives an exclusion.
const v4=await fixture(AXO).screen(AXO);
assert.equal(v4.status,'restricted');assert.equal(v4.reserve,undefined);
const fallback={noExplorer:true,aggregate:true};
const aggregate=await fixture(arc,fallback).screen(arc);
assert.equal(aggregate.holderStatus,'aggregate');assert.equal(aggregate.concentration,.602);
assert.equal(aggregate.largestShare,null);assert.equal(aggregate.concentrationExPool,null);
assert.ok(Math.abs(aggregate.estimatedExPool-.202)<1e-10);
assert.equal((await fixture(arc,{...fallback,honeypot:true}).screen(arc)).status,'restricted');
for(const opt of [{badAggregate:true},{old:true}])assert.equal((await fixture(arc,{...fallback,...opt}).screen(arc)).holderStatus,'unknown');

const pump={...spl,vaults:[sol(2)]};
const s=fixture(spl);
const solReport=await s.screen(pump);
assert.equal(solReport.status,'measured');assert.equal(solReport.controls.mintAuthority,'disabled');
assert.equal(solReport.holderCount,null);assert.equal(solReport.largestShareExPool,.08);
assert.ok(s.calls.every(([method])=>/^get/.test(method)));
assert.equal(s.local(spl),null);assert.equal((await s.screen(spl)).status,'restricted');
for(const opt of [{mint:{mintAuthority:sol(31)}},{mint:{freezeAuthority:sol(31)}},{frozen:true},
 {cluster:true,solAmounts:[400,110,100,30,25,20,20,10,10,5]},
 {program:v22,mint:{extensions:[{extension:'transferHook'}]}}]){
 const r=await fixture(spl,opt).screen(pump);assert.equal(r.status,'restricted');assert.ok(r.reasons.length);
}
for(const opt of [{program:sol(39)},{program:v22},{mint:{mintAuthority:undefined}},{mint:{supply:'-1'}}])
 assert.equal((await fixture(spl,opt).screen(pump)).status,'unknown');
assert.equal((await fixture(spl,{wrongMint:true}).screen(pump)).holderStatus,'unknown');
assert.equal((await fixture(spl,{denied:true,aggregate:true}).screen(pump)).holderStatus,'aggregate');
console.log('Paper screen passed • exact token/pool, RPC and explorer freshness, authority and pause controls, vault exclusions, holder limits, missing coverage and no tax inference.');
