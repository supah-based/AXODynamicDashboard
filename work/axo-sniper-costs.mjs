/* Matched paper trials only. USD cents throughout, every cost rounded up.
   These allowances are model inputs, never a claim about a live router. */
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import {quoteKind,fitsModel} from './axo-paper-pool.mjs';
import {eligibleScreen,security} from './axo-sniper-patterns.mjs';

const fields=['fee','network','impact','slippage','tax'];
const cents=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>Number.isFinite(n)&&n>0;
const total=c=>fields.reduce((v,k)=>v+c[k],0);
export const validCosts=(c,n)=>!!c&&(c.taxKnown===true||c.taxKnown===false&&c.model===quoteKind)&&fields.every(k=>cents(c[k]))&&total(c)===n;
export function studyCosts(pos,final){
 const legs=[pos.entryCosts,...(pos.plan?.legs||[]).map(l=>l.costs),...(final?[final.costs]:[])];
 if(!legs.every(c=>c&&validCosts(c,total(c))))return null;
 const sum={taxKnown:legs.every(l=>l.taxKnown)};
 if(legs.some(l=>l.model===quoteKind))sum.model=quoteKind;
 for(const k of fields)sum[k]=legs.reduce((s,c)=>s+c[k],0);
 return sum;
}
function exact(p,q){
 try{
  return !!p.provider&&p.provider===q.provider&&
   Desk.poolKey(Stream.exact(p,true))===Desk.poolKey(Stream.exact(q,true));
 }catch{return false;}
}
// Caller checks market, contract and route timestamps against the scan clock.
// Independently reject mismatched, restricted and unusable observations here.
function leg(amount,p,setup,row,buy){
 const e=row.execution;
 if(!cents(amount)||!amount||!positive(p.price)||!positive(p.seenAt)||!positive(p.liquidity)||!positive(p.volume5)||
    p.observationStatus==='stale'||!row.project||!exact(p,row.project)||row.quality!=='current'||
    !positive(e?.at)||!(p.transactions?.m5?.sells>0)||
    buy&&!(p.transactions.m5.buys>0))return null;
 const latest=Math.max(p.seenAt,e.at,e.screen?.at||0,row.risk?.observedAt||0);
 const screen=security(row,latest);
 if(!eligibleScreen(screen)||!Desk.fresh(p.seenAt,latest,120000))return null;
 const probe=screen.paper;
 if((probe||setup?.paper)&&!fitsModel(setup?.paper,probe))return null;
 if(probe&&amount>Math.floor(probe.units*p.price*100))return null;
 // Unknown transfer taxes stay unknown in the ledger. Charge a separate
 // 50 bp stress allowance per unknown leg, never a zero-tax assumption.
 const measured=buy?screen.buyTax:screen.sellTax;
 if(!probe&&!Number.isFinite(measured))return null;
 const rate=measured??.5;
 // Buy the specified net quantity, grossing up the buy leg for transfer tax.
 // The sale withholds its own observed tax. Never apply the tax twice.
 const tax=Math.ceil(amount*rate/(buy?100-rate:100));
 const size=buy?amount+tax:amount;
 const active=Math.min(p.liquidity,p.activeLiquidity??p.liquidity/2);
 if(!positive(active)||size>active*(buy ? .1 : .5)||size>p.volume5*(buy ? .5 : 1))return null;
 // Estimate impact against one side of the active constant-product pool.
 const impactPct=100*size/(active*50+size);
 if(impactPct>2)return null;
 const model=setup?.costModel||{};
 const network=model.networkCents??5,venue=model.venueBps??30;
 if(!cents(network)||!cents(venue)||venue>=10000)return null;
 const vol=Number.isFinite(setup?.volatility)?Math.abs(setup.volatility):0;
 const move=Number.isFinite(p.changes?.m5)?Math.abs(p.changes.m5):0;
 const slipBps=30+Math.min(30,vol*3+move);
 const costs={fee:Math.ceil(size*venue/10000),network,impact:Math.ceil(size*impactPct/100),
  slippage:Math.ceil(size*slipBps/10000),tax,taxKnown:true};
 if(probe){
  const route=buy?probe.buyBps:probe.sellBps;
  // Charge the larger of measured route drag and the default venue plus
  // impact model. Slippage, network, and tax remain separate allowances.
  costs.impact=Math.max(costs.impact,Math.ceil(size*route/10000)-costs.fee);
  Object.assign(costs,{model:quoteKind,taxKnown:measured!=null,block:probe.block,observedAt:probe.at});
 }
 const fee=total(costs);
 return cents(fee)&&fee<amount?{fee,impactPct,costs,rate}:null;
}
export function studyEntry(amount,p,setup={},row={}){
 const buy=leg(amount,p,setup,row,true),exit=leg(amount,p,setup,row,false);
 if(!buy||!exit)return null;
 const debit=amount+buy.fee,units=amount/100/p.price;
 if(!positive(units)||!cents(debit))return null;
 return {...buy,amount,debit,units,buyTax:buy.rate,sellTax:exit.rate,friction:100*(buy.fee+exit.fee)/debit};
}
export function studySale(pos,p,gross,row){
 if(!exact(pos,p)||p.seenAt<Math.max(pos.entryAt,pos.lastMarkAt||0))return null;
 if(pos.setup?.paper&&pos.exit&&(!(row?.execution?.at>pos.exit.at)||row.execution.block<=pos.setup.paper.block))return null;
 return leg(gross,p,pos.setup,row,false);
}
