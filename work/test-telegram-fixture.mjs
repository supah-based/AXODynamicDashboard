import D from './axo-trading-desk-model.cjs';
import {PAPER_ROUTE_KIND} from './axo-paper-execution-policy.mjs';

export const hex=n=>'0x'+String(n).padStart(40,'0');
export function fixture(at,n=1,chain='base'){
 const sol=chain==='solana',quoted=!['base','bsc'].includes(chain);
 const address=sol?'A'.repeat(44):hex(n),pool=sol?'B'.repeat(44):hex(100+n);
 const identity={chain,address,pool};
 const project={chain,address,pair:pool,symbol:'TEST'+n,provider:'GeckoTerminal',
  seenAt:at,price:2,liquidity:750000,volume5:50000,volume1:200000,volume24:1500000,marketCap:13000000,
  change1:6,change24:15,changes:{m5:2,h1:6},createdAt:at-172800000,transactions:{m5:{buys:45,sells:15},h1:{buys:150,sells:90}}};
 const row={project,quality:'current',activity:{sustained:true,pace:11/3,liquidityChange:1,trades5:60},
  risk:{status:'screened',fresh:true,observedAt:at}};
 const execution=quoted?{status:'quoted-route-observed',kind:PAPER_ROUTE_KIND,
  buyTax:null,sellTax:null,taxesKnown:false,poolBinding:'not-established',identity,at,expiresAt:at+30000,side:'buy',
  modelCosts:{buyHaircutPct:2,sellHaircutPct:2,taxSource:null,maxNotionalCents:10000}}:
  {status:'simulated-route-observed',at,buyTax:0,sellTax:0};
 const research={identity,at,riskStatus:'screened',entry:{status:'aligned'},eligible:true,execution};
 const signal={...identity,key:D.poolKey(project),stage:'review',blockers:[],conviction:96,observedAt:at,
  issuedAt:at-180000,expiresAt:at+60000,reference:1.98,floor:1.90,liquidityFloor:550000,provider:project.provider,
  pattern:'momentum',rpc:{at},technical:{at:at-3600000},route:{kind:quoted?'token quote':'simulation',at},
  stats:{1:{penalty:0,rate:null},6:{penalty:0,rate:null}}};
 const buy={...identity,verified:true,poolObserved:true,amountMatched:true,followThroughUsd:8100,at:at-120000,latest:at-15000,usd:35000,unitPrice:1.97,buyers:5};
 const sample={rows:[row],signals:{lastScan:at,live:[signal]}};
 return {sample,signal,identity,buy,project,row,research,readSetup:()=>research};
}
