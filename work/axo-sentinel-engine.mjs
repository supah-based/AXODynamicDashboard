import {randomUUID} from 'node:crypto';
import Model from './axo-sentinel-model.cjs';
import Desk from './axo-trading-desk-model.cjs';
import Stream from './axo-stream-schema.cjs';
import Assets from './axo-stablecoins.cjs';
import {whole,sellQuote} from './axo-trader-exits.mjs';

export const hour=3600000,day=24*hour;
const {chains,config,preview,modes}=Model;
const identity=p=>Stream.exact(p,true);
const title=p=>String(p.symbol||p.name||p.address.slice(0,8)).slice(0,40);
const finite=Number.isFinite;
const positive=x=>finite(x)&&x>0;
const tradeable=p=>positive(p.liquidity)&&p.transactions?.m5?.buys>0&&p.transactions?.m5?.sells>0&&positive(p.volume5);
export const current=(row,now)=>row?.quality==='current'&&positive(row.project.price)&&chains.includes(row.project.chain)&&
 !!row.project.provider&&row.project.observationStatus!=='stale'&&Desk.fresh(row.project.seenAt,now,180000);
export const flagged=r=>r.risk?.excluded||['flagged','warning','excluded','blocked'].includes(r.risk?.status)||r.execution?.status==='restriction';
export const eligible=(r,at)=>current(r,at)&&!flagged(r)&&!r.promoted&&Assets.isSuggestedProject(r.project);
export function createPlan(row,body,now){
 if(!eligible(row,now)||!tradeable(row.project))throw Error('A current two-sided, unrestricted pool is required.');
 const p=row.project,c=config(body.config);
 if(!positive(body.reference)||body.provider!==p.provider||!Desk.fresh(body.at,now,180000)||body.at>p.seenAt||Math.abs(p.price/body.reference-1)>.02)
  throw Error('Quote changed. Reopen the plan for fresh estimates.');
 const basis=preview(c,body.reference,p.liquidity);
 if(basis.gross>p.liquidity*.5||basis.gross>p.volume5)throw Error('Exceeds 0.5% of liquidity or 1% of five-minute volume. Reduce paper size.');
 return {id:randomUUID(),identity:identity(p),symbol:title(p),provider:p.provider,createdAt:now,reference:body.reference,
  low:basis.low,high:basis.high,config:c,status:'waiting',lastAt:p.seenAt,until:now+hour*c.hours,legs:[],received:0,fees:0,remaining:whole};
}
export function stepPlan(t,r,now){
 if(!['waiting','open'].includes(t.status))return;
 if(t.status==='waiting'&&now>=t.until){t.status='expired';t.note='Entry window ended';return;}
 const p=r?.project;
 if(!current(r,now)||Desk.poolKey(p)!==Desk.poolKey(t.identity)||p.provider!==t.provider){
  t.note='Waiting for the same pool and provider';t.mark=null;return;
 }
 if(p.seenAt<=Math.max(t.lastAt,t.createdAt))return;
 t.lastAt=p.seenAt;t.mark=null;t.note='';
 if(flagged(r)||!tradeable(p)){
  if(flagged(r)&&t.status==='waiting')t.status='cancelled';
  if(flagged(r)&&t.status==='open')t.exit={at:p.seenAt,parts:t.remaining,reason:'Risk flag'};
  t.note='Risk or activity check failed. No fill.';return;
 }
 const c=t.config;
 if(t.status==='waiting'){
  if(p.price<t.low||p.price>t.high||r.promoted){t.note='Outside entry conditions';return;}
  const entry=preview(c,p.price,p.liquidity);
  if(entry.gross>p.liquidity*.5||entry.gross>p.volume5){t.note='Insufficient depth';return;}
  Object.assign(t,{entryAt:p.seenAt,status:'open',price:p.price,peak:p.price,stop:entry.stop.price,
   units:entry.gross/(100*p.price),debit:entry.debit,fees:entry.fee,until:p.seenAt+c.hours*hour});
  return;
 }
 const quote=parts=>sellQuote({debit:t.debit,units:t.units,plan:{remaining:t.remaining}},p,parts);
 if(t.exit&&p.seenAt>t.exit.at){
  const {parts,reason,at}=t.exit,fill=quote(parts);
  if(fill){
   t.received+=fill.net;t.fees+=fill.fee;t.remaining-=parts;
   t.legs.push({at:p.seenAt,signalAt:at,reason,price:p.price,parts,net:fill.net,fee:fill.fee});
   t.exit=null;
   if(!t.remaining){
    Object.assign(t,{status:'closed',closedAt:p.seenAt,pnl:t.received-t.debit});return;
   }
  }else t.note='Exit waiting for enough volume and depth';
 }
 const sale=quote(t.remaining);
 t.mark=sale?{at:p.seenAt,price:p.price,pnl:t.received+sale.net-t.debit}:null;
 t.peak=Math.max(t.peak,p.price);
 if(t.peak>=t.price*(1+c.trail/100))t.stop=Math.max(t.stop,t.peak*(1-c.trail/100));
 const reason=p.price<=t.stop?(t.stop>t.price*(1-c.stop/100)?'Trailing stop':'Stop'):now>=t.until?'Time limit':'';
 if(reason&&t.exit?.parts!==t.remaining)t.exit={at:p.seenAt,reason,parts:t.remaining};
 if(t.exit)return;
 const levels=c.targets.filter(n=>p.price/t.price+1e-10>=1+n/100);
 const parts=t.remaining-Math.round(whole*(1-levels.length/c.targets.length));
 if(parts>0)t.exit={at:p.seenAt,reason:'Target +'+levels.at(-1)+'%',parts};
}
export function createRule(body,now){
 const {kind,scope,chain='',min=75}=body;
 if(typeof kind!=='string'||!Object.hasOwn(modes,kind)||!['market','pool','watchlist','portfolio'].includes(scope)||
    typeof chain!=='string'||chain&&!chains.includes(chain)||
    !Number.isInteger(min)||min<1||min>100)throw Error('Select a rule, scope and conviction from 1 to 100.');
 const target=scope==='pool'?identity(body.identity):null;
 if(target&&(!chains.includes(target.chain)||chain&&target.chain!==chain))throw Error('Choose a pool on the selected network.');
 const tokens=[];
 if(['portfolio','watchlist'].includes(scope)){
  if(!Array.isArray(body.tokens)||body.tokens.length>100)throw Error('Choose up to 100 tokens.');
  for(const item of body.tokens){
   const id=Stream.exact({chain:item.chain,address:item.address});
   if(!chains.includes(id.chain)||chain&&id.chain!==chain)continue;
   const key=Desk.tokenKey(id);if(!tokens.includes(key))tokens.push(key);
  }
  if(!tokens.length)throw Error('Load a non-empty list for this network first.');
 }
 return {id:randomUUID(),kind,scope,chain:target?.chain||chain,min,identity:target,tokens:tokens.sort(),
  createdAt:now,until:now+7*day,baseline:{},matches:[],paused:false};
}
export function matchesScope(rule,p){
 if(rule.chain&&rule.chain!==p.chain)return false;
 return rule.identity?Desk.poolKey(rule.identity)===Desk.poolKey(p):rule.scope==='market'||rule.tokens.includes(Desk.tokenKey(p));
}
export function evaluateRule(rule,rows,signals,now){
 if(rule.paused||now>=rule.until)return [];
 const events=[];
 rule.matches=[];
 let covered=0;
 for(const r of rows){
  if(!current(r,now))continue;
  const p=r.project,k=Desk.poolKey(p);
  if(!matchesScope(rule,p))continue;
  const move=rule.kind==='move',risk=rule.kind==='risk'||move,prior=rule.baseline[k];
  const comparable=prior&&prior.provider===p.provider&&p.seenAt-prior.at<=900000;
  if(!risk&&(!eligible(r,now)||p.liquidity<25000||!tradeable(p)))continue;
  const s=signals.get(k),score=s?.conviction,pace=r.activity?.pace,liq=r.activity?.liquidityChange;
  const h=r.activity?.holderDelta,m=p.changes?.m5;
  let hit=false,why='',timing='Building';
  const anchor=comparable&&positive(prior.anchor)?prior.anchor:p.price;
  if(move){
   const change=100*(p.price/anchor-1),depth=prior?.depth;
   const dropped=positive(depth)&&finite(p.liquidity)&&p.liquidity>=0&&p.liquidity<=depth*.8;
   const flag=flagged(r)&&!prior?.flag;
   hit=!!(comparable&&(flag||dropped||Math.abs(change)+1e-8>=10));
   why=flag?'New risk flag':dropped?'USD liquidity down '+Math.round(100*(1-p.liquidity/depth))+'%':
    (change>0?'+':'')+change.toFixed(1)+'% from the price checkpoint';
   timing=flag||dropped?'Check risk':change<0?'Falling':'Rising';
  }else if(rule.kind==='return'){
   if(!finite(m)||!finite(pace)||!finite(p.change1)||!finite(r.activity.trades5))continue;
   hit=m>=1&&pace>=1.5&&p.change1>0&&r.activity.trades5>=8;
   why=m.toFixed(1)+'% in 5m · '+pace.toFixed(1)+'× volume pace';
  }else if(rule.kind==='conviction'){
   hit=!!s&&s.stage==='review'&&s.expiresAt>now&&score>=rule.min;
   why=(s?.pattern||'Setup')+' · '+score+'/100 evidence';
  }else if(rule.kind==='growth'){
   if(!finite(h)||!Desk.fresh(r.activity.holderAt,now,900000)||!finite(liq)||!Desk.fresh(p.createdAt,now,day))continue;
   hit=h>0&&liq>0;timing='Early';
   why='+'+h+' holder addresses · +'+liq.toFixed(1)+'% USD liquidity · pool under 24h';
  }else{
   if(!finite(liq)&&!finite(m)&&!flagged(r))continue;
   hit=!!flagged(r)||liq<=-15||m<=-8;timing='Weakening';
   why=flagged(r)?'Risk flag · '+(r.risk?.label||'check exit route'):liq<=-15?liq.toFixed(1)+'% USD liquidity':m.toFixed(1)+'% in 5m';
  }
  covered++;
  if(hit&&rule.matches.length<3)rule.matches.push({identity:identity(p),symbol:title(p),why,at:p.seenAt});
  if(prior&&prior.at>=p.seenAt)continue;
  const fire=comparable&&(move||!prior.hit)&&hit&&(!prior.sent||now-prior.sent>=hour);
  rule.baseline[k]={provider:p.provider,at:p.seenAt,hit,sent:fire?now:prior?.sent};
  if(move)Object.assign(rule.baseline[k],{anchor:hit?p.price:anchor,depth:p.liquidity,flag:!!flagged(r)});
  if(!fire)continue;
  events.push({id:randomUUID(),rule:rule.id,kind:rule.kind,title:modes[rule.kind],timing:!risk&&p.change1>=50?'Extended':timing,
   symbol:title(p),identity:identity(p),at:p.seenAt,provider:p.provider,why,price:p.price,conviction:score??null,
   risk:risk?'Review liquidity and exit evidence':s?.blockers?.[0]||'Recheck depth and sellability',floor:s?.floor||null});
 }
 rule.checkedAt=now;rule.covered=covered;
 rule.baseline=Object.fromEntries(Object.entries(rule.baseline)
  .filter(([,v])=>now-v.at<=900000||now-v.sent<hour)
  .sort((a,b)=>b[1].at-a[1].at).slice(0,250));
 return events;
}
