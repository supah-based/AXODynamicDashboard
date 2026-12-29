// Discovery scores are game points. Only native contract-scout receipts can
// supply Pet or Epoch XP. Never turn votes or game scores into trade signals.
import {randomBytes,randomInt} from 'node:crypto';
import {day,formOf} from './axo-pet-battle.mjs';
import {check,id} from './axo-community-store.mjs';

const hour=3600000,week=168*hour;
const monday=t=>Math.floor((t+72*hour)/week)*week-72*hour;
const names=['Reef','Aurora','Cove','Neon','Orca','Moon','Reed','Comet'];
const numeric=n=>Number.isFinite(n)&&n>0;
const good=p=>p&&!p.excluded&&!p.blocked&&numeric(p.price)&&numeric(p.liquidity)&&numeric(p.volume1);
const same=(a,b)=>a.chain===b.chain&&a.address===b.address;
const snapshot=p=>({seenAt:p.seenAt,price:p.price,volume1:p.volume1,liquidity:p.liquidity});
const delta=(a,b)=>numeric(b)&&Number.isFinite(a/b)?(a/b-1)*100:null;

function season(data,owner,t){
 const records=data.league??={};
 const team=records[owner]??={alias:names[randomInt(names.length)]+' '+randomBytes(4).toString('hex').toUpperCase()};
 if(team.start!==monday(t)){
  // Carry only earned totals into reputation. Weekly ranks and private
  // discovery records always reset, even after several weeks away.
  if(team.start!=null)team.prior=leagueTotals(team);
  Object.assign(team,{start:monday(t),discoveries:[],hunts:{},calls:[],hunt:null});
 }
 return team;
}
export function leagueTotals(team){
 const scores={finds:0,sustained:0,forecasts:0,hunts:0};
 if(!team)return scores;
 const {finds,held,calls,trails}=summary(team,team.start);
 for(const [key,value] of Object.entries({finds,sustained:held,forecasts:calls,hunts:trails})){
  scores[key]=value+(team.prior?.[key]||0);
 }
 return scores;
}
export function discovery(data,owner,r,pools,t){
 if(r.source!=='hatchery'||r.status!=='confirmed'||!Number.isSafeInteger(r.petXP)||r.petXP<=0||r.firstScout===false||t<r.at||monday(r.at)!==monday(t))return;
 // The league's daily cap doesn't limit public research coverage.
 if(r.share&&r.radar&&r.pool&&!r.initial)bind({chain:r.chain,address:r.address,at:r.at},r,pools,t);
 const team=season(data,owner,t);
 if(team.discoveries.some(x=>x.id===r.id||same(x,r))||team.discoveries.filter(x=>day(x.at)===day(r.at)).length>=3)return;
 const item={id:r.id,at:r.at,chain:r.chain,address:r.address,pool:r.pool,symbol:r.symbol,petXP:r.petXP,epochXP:r.epochXP,epoch:r.epoch};
 team.discoveries.unshift(item);
 bind(item,r,pools,t);
}
function bind(item,r,pools,t){
 // A newly nominated contract sometimes gets its first market from the
 // research queue. Bind to that exact pool once. Never switch venues later.
 if(!r?.pool||item.base||item.closed||!same(item,r)||item.pool&&r.pool!==item.pool)return false;
 const p=[...pools.values()].find(x=>same(x,item)&&x.pool===r.pool);
 if(!good(p)||p.seenAt<item.at-600000||p.seenAt>t||t-item.at>hour)return false;
 item.base=snapshot(p);if(r.radar)r.initial=item.base;item.pool=p.pool;item.symbol=p.symbol;return true;
}
export function recordForecast(data,owner,h,t){
 if(monday(t)!==monday(h.at)||h.result!=='matched'||!h.marked||monday(h.at)!==monday(h.marked))return;
 const team=season(data,owner,h.marked);
 if(!team.calls.some(x=>x.at===h.at&&same(x,h))&&team.calls.filter(x=>day(x.at)===day(h.at)).length<3)
  team.calls.push({chain:h.chain,address:h.address,at:h.at});
}
export function reviewLeague(data,pools,t){
 let changed=false;
 const lookup=new Map([...pools.values()].map(p=>[[p.chain,p.address,p.pool].join(':'),p]));
 for(const [owner,team] of Object.entries(data.league||{})){
  if(team.start!==monday(t))continue;
  for(const item of team.discoveries){
   if(item.closed)continue;
   if(!item.base){
    const row=data.players[owner]?.scouts?.find(r=>r.id===item.id);
    if(bind(item,row,pools,t))changed=true;
    else if(t>item.at+hour){item.closed='missing';changed=true;}
    continue;
   }
   const due=Math.max(item.at,item.base.seenAt)+hour;
   if(t<due)continue;
   const p=lookup.get([item.chain,item.address,item.pool].join(':'));
   if(p?.blocked||p?.excluded){item.closed='excluded';changed=true;continue;}
   if(good(p)&&p.seenAt>=due&&p.seenAt<=due+600000){
    item.after=snapshot(p);
    item.closed=p.liquidity>=Math.max(10000,item.base.liquidity*.9)&&p.volume1>=item.base.volume1*1.25?'sustained':'reviewed';
    changed=true;
   }else if(t>due+600000){item.closed='missing';changed=true;}
  }
 }
 return changed;
}

const clues=[
 {metric:'liquidity',label:'Shallow water',question:'Which pool has the least liquidity?',low:true},
 {metric:'volume1',label:'Follow the noise',question:'Which pool traded the most in one hour?'},
 {metric:'turnover',label:'Find the fox',question:'Which pool traded the most relative to its liquidity?'}
];
function shuffle(list){
 for(let i=list.length-1;i>0;i--){const j=randomInt(i+1);[list[i],list[j]]=[list[j],list[i]];}
 return list;
}
const measure=(p,m)=>m==='turnover'?p.volume1/p.liquidity:p[m];
function deal(pools,t){
 const groups=new Map();
 for(const p of pools.values()){
  if(!good(p)||p.seenAt<t-420000||p.seenAt>t||!numeric(p.volume1/p.liquidity))continue;
  const list=groups.get(p.chain)||[];
  if(!list.some(q=>same(q,p)))list.push(p);
  groups.set(p.chain,list);
 }
 for(const rows of shuffle([...groups.values()].filter(g=>g.length>=3))){
  const options=[];
  for(const p of shuffle(rows)){
   if(options.some(q=>Math.abs(p.seenAt-q.seenAt)>120000||clues.some(({metric})=>Math.abs(measure(p,metric)/measure(q,metric)-1)<.04)))continue;
   options.push({chain:p.chain,address:p.address,pool:p.pool,symbol:p.symbol,provider:p.provider,...snapshot(p)});
   if(options.length===3)return options;
  }
 }
 return null;
}
function clueAt(h){
 const clue=clues[h.moves.length];
 const scores=h.pools.map(p=>measure(p,clue.metric));
 const best=(clue.low?Math.min:Math.max)(...scores);
 return {clue,best:scores.indexOf(best)};
}
function huntView(h,t){
 if(!h||day(t)!==day(h.at))return null;
 const done=h.moves.length===3,expired=!done&&t>=h.expires;
 return {...h,done,expired,clue:done||expired?null:clueAt(h).clue};
}
export function playHunt(data,owner,d,pools,t){
 const team=season(data,owner,t),today=day(t);
 const active=huntView(team.hunt,t);
 if(d.action==='huntStart'){
  check(!Object.hasOwn(team.hunts,today),'Today’s trail is complete. A new hunt opens at 00:00 UTC.',409);
  if(active&&!active.expired)return;
  const picks=deal(pools,t);
  check(picks,'Waiting for three distinct fresh pools on the same chain. Try again after the next scan.',409);
  team.hunt={id:id(),at:t,expires:t+180000,moves:[],pools:picks};
  return;
 }
 check(active&&!active.expired&&!active.done&&active.id===d.id&&d.step===active.moves.length,'This clue is closed. Refresh your trail.',409);
 check(Number.isInteger(d.pick)&&d.pick>=0&&d.pick<3,'Pick one trail.');
 const h=team.hunt,{best}=clueAt(h);
 h.moves.push({pick:d.pick,best});
 if(h.moves.length===3)team.hunts[today]=h.moves.filter(x=>x.pick===x.best).length;
}
function summary(team,t){
 const finds=team.discoveries.length,held=team.discoveries.filter(d=>d.closed==='sustained').length;
 const trails=Object.values(team.hunts).reduce((a,b)=>a+b,0),calls=team.calls.length;
 const points=2*finds+3*held+calls+trails;
 return {alias:team.alias,finds,held,calls,trails,points,today:team.discoveries.filter(d=>day(d.at)===day(t)).length};
}
export function leagueView(data,owner,t){
 const start=monday(t),rows=[];
 let mine=null;
 for(const [key,team] of Object.entries(data.league||{})){
  if(team.start!==start)continue;
  const stats=summary(team,t),me=owner===key;
  const {today,...pub}=stats;
  const row={...pub,form:formOf(data.players[key]?.gear||{}),me};
  if(stats.points)rows.push(row);
  if(me)mine={row,today,discoveries:team.discoveries,hunt:huntView(team.hunt,t),
   forecast:team.calls.filter(c=>day(c.at)===day(t)).length};
 }
 const order=(a,b)=>b.points-a.points||b.held-a.held||b.finds-a.finds;
 rows.sort((a,b)=>order(a,b)||a.alias.localeCompare(b.alias));
 rows.forEach((row,i)=>row.rank=i&&order(row,rows[i-1])===0?rows[i-1].rank:i+1);
 return {start,end:start+week,total:rows.length,leaders:rows.slice(0,25),mine};
}

// Public Radar is built from opt-in receipts and current market data only.
// A nomination never changes the AXO score or creates a trading recommendation.
export function alphaRadar(data,pools,t){
 const rows=new Map(),demand=new Map();
 for(const [key,p] of pools){
  if(!good(p)||p.seenAt>t||t-p.seenAt>600000||p.liquidity<10000)continue;
  rows.set(key,p);
 }
 for(const player of Object.values(data.players)){
  const seen=new Set();
  for(const r of player.scouts||[]){
   if(!r.radar||!r.share||r.source!=='hatchery'||r.status!=='confirmed'||!(r.petXP>0)||r.firstScout===false||!r.pool||r.at>t||t-r.at>=24*hour)continue;
   const key=[r.chain,r.address,r.pool].join(':');
   if(seen.has(key)||!rows.has(key))continue;
   seen.add(key);
   const item=demand.get(key)||{scouts:0};
   item.scouts++;
   if(r.initial&&r.initial.seenAt<=rows.get(key).seenAt&&(!item.base||r.initial.seenAt<item.base.seenAt))item.base=r.initial;
   demand.set(key,item);
  }
 }
 const list=[];
 for(const [key,p] of rows){
  const found=demand.get(key),base=found?.base;
  const growth=base&&p.seenAt-base.seenAt>=300000?{volume:delta(p.volume1,base.volume1),depth:delta(p.liquidity,base.liquidity),price:delta(p.price,base.price)}:null;
  const turnover=p.volume1/p.liquidity;
  if(!numeric(turnover))continue;
  const share=Number.isSafeInteger(p.buys)&&Number.isSafeInteger(p.sells)&&p.buys>=0&&p.sells>=0&&p.buys+p.sells>=10?p.buys*100/(p.buys+p.sells):null;
  const buy=share==null?null:Math.round(share);
  const building=growth&&p.volume1>=1.25*base.volume1&&p.liquidity>=.9*base.liquidity&&share>=55&&p.screened;
  const thin=growth&&p.liquidity<.9*base.liquidity;
  if(!found&&!(turnover>=.25&&share>=55))continue;
  list.push({chain:p.chain,address:p.address,pool:p.pool,symbol:p.symbol,provider:p.provider,...snapshot(p),
   imageUrl:p.imageUrl||null,scouts:found?.scouts||0,signal:thin?'losing depth':building?'building':found?'watching':'market scan',screened:!!p.screened,
   from:growth?base.seenAt:null,growth,buy,turnover});
 }
 const order={'building':0,'watching':1,'losing depth':2,'market scan':3};
 list.sort((a,b)=>order[a.signal]-order[b.signal]||b.volume1-a.volume1);
 const result=[],counts={};
 for(const p of list){
  if((counts[p.chain]||0)>=12||result.some(r=>same(p,r)))continue;
  counts[p.chain]=(counts[p.chain]||0)+1;result.push(p);
 }
 return {now:t,rows:result};
}
