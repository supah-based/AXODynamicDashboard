// Forward research only. Percentage points throughout. A high score is not
// a probability and never waives a market, security or execution check.
import {quoteChains,paperEvidence} from './axo-paper-pool.mjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Stable from './axo-stablecoins.cjs';

export const rules=Object.freeze([
 {key:'dip',label:'Dip Scalp',target:8,stop:3.5,minutes:30,description:'Controlled dip, rising price near the short average.'},
 {key:'reclaim',label:'Scalp Reclaim',target:12,stop:4,minutes:45,description:'A stronger recovery after a double-digit correction.'},
 {key:'absorb',label:'Dip Absorption',target:15,stop:5,minutes:60,description:'Deep correction with stable depth and returning buys.'},
 {key:'confirm',label:'Confirmed Breakout',target:18,stop:4,minutes:75,description:'A small break above resistance with broad chain participation.'}
].map(Object.freeze));
const minute=60000,positive=n=>Number.isFinite(n)&&n>0,count=n=>Number.isSafeInteger(n)&&n>=0;
const between=(n,a,b)=>Number.isFinite(n)&&n>=a-1e-8&&n<=b+1e-8;
const fresh=(t,at,limit=5*minute)=>Desk.fresh(t,at,limit);
const move=(a,b)=>100*(a/b-1);
const average=values=>values.reduce((sum,n)=>sum+n,0)/values.length;
const median=values=>{
 if(!values.length)return null;
 const ordered=values.sort((a,b)=>a-b),mid=Math.floor(ordered.length/2);
 return (ordered[mid]+ordered[ordered.length-1-mid])/2;
};
function exact(p){
 try{return Desk.CHAIN_IDS.includes(p.chain)&&typeof p.provider==='string'&&p.provider.trim().length>0&&!!Stream.exact(p,true);}
 catch{return false;}
}
const current=(r,t)=>r.quality==='current'&&r.project.observationStatus!=='stale'&&fresh(r.project.seenAt,t,2*minute)&&positive(r.project.price);

export function regimes(rows,at){
 const out={};
 for(const chain of Desk.CHAIN_IDS){
  const unique=new Map();
  for(const row of rows){
   const p=row?.project;
   if(p?.chain!==chain||!exact(p)||!current(row,at)||row.promoted||row.promotion==='promoted'||row.risk?.excluded||
      !Stable.isSuggestedProject(p)||!positive(p.liquidity)||!Number.isFinite(p.change1))continue;
   const key=Desk.tokenKey(p),old=unique.get(key);
   if(!old||p.liquidity>old.liquidity)unique.set(key,p);
  }
  const sample=[...unique.values()],tokens=sample.length;
  const breadth=tokens?sample.filter(p=>p.change1>0).length/tokens:null;
  const depth=median(sample.map(p=>p.liquidity)),motion=median(sample.map(p=>Math.abs(p.change1)));
  const label=tokens<8?'unknown':depth<25000?'thin':breadth<.3?'bearish':motion>=12?'volatile':breadth>=.6?'bullish':'sideways';
  // Raise floors in adverse conditions. Never loosen the common cohort.
  const minLiquidity=label==='thin'||label==='bearish'?75000:label==='volatile'?65000:50000;
  out[chain]={tokens,breadth,label,depth,motion,minLiquidity};
 }
 return out;
}

export const eligibleScreen=screen=>screen?.status==='passed'||screen?.status==='modeled'&&!!screen.paper;
export function security(row,at){
 const risk=row?.risk,detail=risk?.sniper,e=row?.execution,p=row?.project;
 const result=(status,reason,buyTax=null,sellTax=null)=>({status,reason,buyTax,sellTax});
 if(risk?.excluded||risk?.status==='excluded'||detail?.status==='rejected'||e?.status==='restriction')
  return result('rejected',detail?.status==='rejected'?detail.reason:'Token or sell restriction reported');
 if(risk?.status==='warning'||detail?.status==='warning')return result('warning',detail?.reason||'Contract control warning');
 if(quoteChains.includes(p?.chain))return paperEvidence(row,at);
 if(detail?.status==='stale'||risk?.observedAt&&!fresh(risk.observedAt,at))return result('stale','Security report expired');
 if(!exact(p)||risk?.status!=='screened'||!risk.fresh||detail?.status!=='passed'||detail.source!=='GoPlus'||
    !fresh(detail.at,at)||detail.at!==risk.observedAt)return result('insufficient',detail?.status==='insufficient'?detail.reason:'Current contract and holder checks needed');
 // The current LI.FI adapter establishes a token route only. Observed
 // market sells, aggregate quotes and 32-byte pool IDs cannot stand in for
 // an exact-pool Honeypot.is simulation.
 if(!['base','bsc'].includes(p.chain)||!/^0x[0-9a-f]{40}$/i.test(p.pair||p.pool))
  return result('insufficient','No exact buy and sell simulation for this chain or pool type');
 if((e?.at||detail.simulationAt)&&!fresh(e?.at??detail.simulationAt,at))return result('stale','Pool simulation expired');
 if(e?.source!=='Honeypot.is'||e.status!=='simulated'||e.exact!==true||!fresh(e.at,at))
  return result('insufficient','Fresh exact-pool buy and sell simulation required');
 if(![e.buyTax,e.sellTax,detail.buyTax,detail.sellTax].every(n=>between(n,0,100)))
  return result('insufficient','Both tax readings required');
 const buy=Math.max(e.buyTax,detail.buyTax),sell=Math.max(e.sellTax,detail.sellTax);
 if(Math.max(buy,sell)>2)return result('warning','Buy or sell tax exceeds 2%');
 return result('passed','Core screens and exact-pool simulation observed',buy,sell);
}

function historyBefore(history,p){
 const rows=[];
 let last=p.seenAt;
 for(let i=history.length-1;i>=0;i--){
  const h=history[i];
  if(!positive(h?.price)||!fresh(h.seenAt,p.seenAt,90*minute)||last-h.seenAt<30000)continue;
  if(h.provider!=null&&h.provider!==p.provider||h.chain!=null&&h.chain!==p.chain||
    h.address!=null&&Desk.tokenKey(h)!==Desk.tokenKey(p)||(h.pool||h.pair)&&Desk.poolKey(h)!==Desk.poolKey(p))continue;
  if(last-h.seenAt>8*minute)break;
  rows.push(h);last=h.seenAt;
 }
 return rows.reverse();
}

function shape(key,h,p,regime,anchor){
 const ratio=p.transactions?.m5?.buys/p.transactions?.m5?.sells;
 const prior=h.map(v=>v.price),latest=prior.at(-1),prices=[...prior,p.price];
 const resistance=positive(anchor?.resistance)?anchor.resistance:prior.length?Math.max(...prior):null;
 const high=prior.lastIndexOf(resistance);
 // A low preceding the peak is not evidence of recovery from that peak.
 const trough=prior.slice(high<0?0:high+1);
 const support=positive(anchor?.support)?anchor.support:trough.length?Math.min(...trough):prior.length?Math.min(...prior):null;
 const steps=prices.slice(-9).map((v,i,a)=>i?move(v,a[i-1]):0).slice(1);
 const volatility=steps.length?Math.sqrt(average(steps.map(v=>v*v))):0;
 const drop=positive(resistance)?-move(p.price,resistance):null,bounce=positive(support)?move(p.price,support):null;
 const ratioOK=Number.isFinite(ratio)&&ratio>0;
 const stats={ratio:ratioOK?ratio:null,volatility,support,resistance,observations:prices.length,
   spanMinutes:h.length?(p.seenAt-h[0].seenAt)/minute:0,drop,bounce};
 const fail=reason=>({...stats,pattern:false,reason});
 const [minimum,span]={dip:[8,12],reclaim:[10,8],absorb:[20,18],confirm:[12,25]}[key];
 if(prices.length<minimum||stats.spanMinutes<span)return fail('Need '+minimum+' observations over '+span+' minutes');
 if(!ratioOK)return fail('No two-sided five-minute activity');
 const d=p.changes?.m5,hour=p.change1,day=p.change24;
 if(key==='confirm'){
  if(!between(-drop,.4,5))return fail('Need 0.4–5% above prior resistance');
  if(!between(d,0,4.5)||!between(hour,2,25)||!between(day,-10,250))return fail('Breakout price windows outside limits');
  if(!between(ratio,1.2,3.5)||volatility>8)return fail('Breakout pressure or volatility outside limits');
  if(!(regime?.tokens>=8&&between(regime.breadth,.6,1)))return fail('Need 8 distinct tokens and 60% positive breadth');
 }else{
  if(!trough.length&&!anchor||!(p.price>latest))return fail('No rising observation after correction');
  if(key==='dip'){
   if(!between(drop,5,32)||!between(bounce,1.5,15))return fail('Need a 5–32% dip and 1.5–15% recovery');
   if(!between(d,-3,5)||!between(hour,-20,15)||!between(ratio,.85,3))return fail('Dip pressure or return outside limits');
   if(p.price<average(prior.slice(-5))*.995)return fail('Price below short average');
  }
  if(key==='reclaim'){
   if(!between(drop,10,35)||!(bounce>=6-1e-8)||!between(d,-3,4)||ratio<1)
    return fail('Need a 10–35% correction and 6% reclaim with buyers returning');
  }
  if(key==='absorb'){
   if(!between(drop,18,50)||!(bounce>=8-1e-8)||!between(d,-4,4)||!between(hour,-20,12)||!Number.isFinite(day)||day<=-25||ratio<.95)
    return fail('Need an 18–50% dip, 8% recovery and sustained pressure');
   const depth=h.slice(-4).map(v=>v.liquidity);
   if(!depth.every(positive)||p.liquidity<Math.max(...depth)*.9)return fail('Depth weakened or unobserved during absorption');
  }
 }
 return {...stats,pattern:true,reason:null};
}

export function evaluate(rule,row,history,regime,at,anchor=null){
 const p=row?.project||{},risk=security(row,at),h=historyBefore(history||[],p);
 const form=shape(rule.key,h,p,regime,anchor);
 const age=fresh(p.createdAt,p.seenAt,3650*86400000)?(p.seenAt-p.createdAt)/minute:null;
 const a=p.transactions?.m5,b=p.transactions?.h1,u=row?.activity?.buyers1;
 const clear=row?.promotion==='clear'&&!row.promoted&&fresh(row.promotionAt,at);
 const active=count(a?.buys)&&count(a?.sells)&&a.buys>0&&a.sells>0&&a.buys+a.sells>=20;
 const hour=count(b?.buys)&&count(b?.sells)&&b.buys>=20&&b.sells>=5;
 const depth=Math.max(50000,regime?.minLiquidity||0);
 const parts={
  discovery:(clear?8:0)+(between(age,10,4320)?7:0)+(p.liquidity>=2*depth?10:p.liquidity>=depth?5:0),
  market:(form.pattern?12:0)+(active&&hour?(a.buys+a.sells>=35?8:3):0)+
   (p.volume5>=5000&&p.volume1>=15000?7:p.volume5>=2000&&p.volume1>=5000?2:0)+
   (form.observations>=8&&form.volatility<=8?(form.volatility<=4?6:4):0)+
   (regime?.tokens>=8?(regime.breadth>=.6?6:regime.breadth>=.4?3:0):0)+
   (count(u)&&u>=10?6:u==null&&hour?2:0),
  safety:risk.status==='passed'?30:risk.paper?(risk.paper.holdersMeasured?25:20):0
 };
 const score=parts.discovery+parts.market+parts.safety;
 const result=(stage,reason)=>({...form,observation:p.seenAt,ageMinutes:age,score,parts,
  security:risk.status,...(risk.paper?{paper:risk.paper}:{}),buyTax:risk.buyTax,sellTax:risk.sellTax,stage,reason,ok:stage==='qualified'});
 if(risk.status==='rejected')return result('security',risk.reason);
 if(!exact(p)||!current(row,at))return result('market','Need a fresh, coherent exact-pool observation');
 if(!Stable.isSuggestedProject(p))return result('market','Stable assets excluded');
 if(!clear)return result('promotion',row.promoted||row.promotion==='promoted'?'Paid promotion detected':'Current promotion evidence unavailable');
 if(!between(age,10,4320))return result('market','Pool age must be 10 minutes to 72 hours');
 if(!positive(p.liquidity)||p.liquidity<depth)return result('market','Need at least $'+depth+' pool liquidity');
 if(!positive(p.volume1)||!positive(p.volume5)||p.volume1<5000||p.volume5<2000||p.volume5>p.volume1)
  return result('market','Need coherent $2K five-minute and $5K hourly volume');
 if(!active||!hour||a.buys>b.buys||a.sells>b.sells)return result('market','Need 20 two-sided trades in 5m, 20 buys and 5 sells in 1h');
 if(u!=null&&(!count(u)||u<10||u>b.buys))return result('market','Need ten distinct hourly buyers when reported');
 if(!between(p.change1,-20,50))return result('market','Hourly change outside −20% to +50%');
 if(p.volume1>10*p.liquidity||row.activity?.liquidityChange<=-20)return result('market','Extreme turnover or deteriorating liquidity');
 if(!eligibleScreen(risk))return result('security',risk.reason);
 if(!form.pattern)return result('pattern',form.reason);
 if(score<80)return result('score','Research score below 80');
 return result('qualified',rule.label+' evidence matched');
}
