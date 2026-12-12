/* Momentum screen for public alerts. It uses exact, dated observations and
 * never converts an evidence score to a probability of profit. */
import Desk from './axo-trading-desk-model.cjs';

const min=60000,hour=60*min,day=24*hour,finite=Number.isFinite;
const positive=x=>finite(x)&&x>0;
const trades=t=>Number.isSafeInteger(t?.buys)&&Number.isSafeInteger(t.sells)&&t.buys>=0&&t.sells>=0?t.buys+t.sells:null;
const change=(v,base)=>100*(v/base-1);

export function participation(row){
 const p=row.project,tx=p.transactions,prior=row.activity?.prior;
 const count=trades(tx?.m5),hourly=trades(tx?.h1);
 if(!count||!positive(p.volume5))return null;
 const share=tx.m5.buys/count;
 const independent=prior&&Desk.fresh(prior.at,p.seenAt,12*min)&&p.seenAt-prior.at>=5*min;
 const depth=independent&&positive(prior.liquidity)?change(p.liquidity,prior.liquidity):row.activity?.liquidityChange;
 // The current five minutes are part of the last hour. Remove them first.
 const full=positive(p.createdAt)&&p.seenAt-p.createdAt>=hour&&hourly!==null&&finite(p.volume1);
 const baseVol=full?(p.volume1-p.volume5)/11:independent?prior.volume:null;
 const baseCount=full?(hourly-count)/11:independent?prior.trades:null;
 if(!finite(baseVol)||baseVol<150||!finite(baseCount)||baseCount<3)return null;
 return {volume:p.volume5/baseVol,trades:count/baseCount,count,share,depth,
  basis:full?'prior 55m':'earlier 5m'};
}

export function holderChange(row,at){
 const h=row.holders,a=row.activity;
 if(!Number.isSafeInteger(h?.count)||h.count<1||!Desk.fresh(h.at,at))return null;
 for(const [key,low,high] of [['h1',45,75],['h24',1380,1500]]){
  const t=h.trends?.[key];
  if(t?.source!=='GoPlus'||t.status!=='available'||!Desk.fresh(t.to,at,15*min)||
     !Desk.fresh(t.from,t.to,high*min)||t.to-t.from<low*min||t.to>h.at||
     !Number.isSafeInteger(t.before)||t.before<=0||!Number.isSafeInteger(t.after)||t.after!==h.count||
     t.delta!==t.after-t.before)continue;
  return {delta:t.delta,pct:change(t.after,t.before),minutes:Math.round((t.to-t.from)/min)};
 }
 if(Number.isSafeInteger(a?.holderDelta)&&h.at===a.holderAt&&Desk.fresh(a.holderFrom,h.at,15*min)&&
    h.at-a.holderFrom>=2*min&&h.count>a.holderDelta)
  return {delta:a.holderDelta,pct:change(h.count,h.count-a.holderDelta),minutes:Math.round((h.at-a.holderFrom)/min)};
 return null;
}

// Only an exact launchpad record or the linked project's own dated announcement
// can add context. Do not copy arbitrary text or URLs from social posts.
export function catalyst(p,{launch:l,social:x},at){
 if(l?.graduated===true&&Desk.poolKey(l)===Desk.poolKey(p)&&l.originEvidence?.kind==='launchpad'&&
    Desk.tokenKey(l.originEvidence)===Desk.tokenKey(p)&&Desk.fresh(l.originEvidence.observedAt,at,hour)&&
    Desk.fresh(l.graduatedAt,l.originEvidence.observedAt,day)&&Desk.fresh(l.graduatedAt,at,day))
  return {label:'Launchpad graduation',at:l.graduatedAt};
 if(!x?.identity||x.identity.conflict!==false||Desk.tokenKey(x.identity)!==Desk.tokenKey(p)||
    x.status==='stale'||!/^https:\/\/x\.com\/[a-z0-9_]{1,15}$/i.test(x.profile)||
    x.direct?.url!==x.profile||x.direct.status!=='available'||!Desk.fresh(x.direct.checkedAt,at,hour))return null;
 for(const post of x.direct.posts||[]){
  if(post.pinned||!Desk.fresh(post.publishedAt,at,day)||post.publishedAt>x.direct.checkedAt||
     typeof post.url!=='string'||!post.url.startsWith(x.profile+'/status/')||!/^\d+$/.test(post.url.slice(x.profile.length+8)))continue;
  const text=String(post.text||'');
  if(/\b(hack(?:ed)?|not|soon|rumou?rs?|delay\w*|will|scam|exploit|giveaway|airdrop|sponsored|delist\w*|fake|testnet)\b|\?/i.test(text))continue;
  const label=/\b(now listed on|trading is (?:now )?live on)\b/i.test(text)?'Project reports listing':
   /\b(mainnet|protocol upgrade|v\d+\.\d+) (?:is (?:now )?live|launched|released)\b/i.test(text)?'Project reports launch':null;
  if(label)return {label,url:post.url,at:post.publishedAt};
 }
 return null;
}

function track(row){
 const p=row.project,points=[[p.seenAt,p.price]];
 // Keep a contiguous run of independent observations. One repeatedly served
 // quote cannot confirm a break, and a long data gap restarts the baseline.
 for(const item of [...(row.points||[])].reverse()){
  if(!Array.isArray(item))continue;
  const [t,v]=item,dt=points[0][0]-t;
  if(!positive(v)||!Desk.fresh(t,p.seenAt,45*min)||dt<min)continue;
  if(dt>12*min)break;
  points.unshift([t,v]);
 }
 if(points.length<5||p.seenAt-points[0][0]<6*min)return null;
 return points.map(x=>x[1]);
}

export function formation(row,pace,holders){
 const p=row.project,prices=track(row);
 if(!prices||!pace||!finite(pace.depth)||pace.depth< -2||
    p.changes.m5<.3||p.changes.m5>9||p.change1>25)return null;
 const previous=prices.at(-2),base=prices.slice(0,-2),high=Math.max(...base);
 const low=Math.min(...base),lowIndex=base.lastIndexOf(low);
 const localDip=-change(low,Math.max(...base.slice(0,lowIndex+1)));
 const drawdown=Math.max(-p.change24,localDip);
 const lift=change(p.price,low),extension=change(p.price,high);
 // A depressed price alone does not demonstrate a recovery. Two higher
 // readings after a low and a still nearby level to reassess are required.
 if(drawdown>=15&&lowIndex>=1&&drawdown<=65&&lift>=2&&lift<=12&&
    previous>base.at(-1)&&p.price>previous&&p.change1>=-25&&pace.share>=.58)
  return {kind:'bounce',floor:low,extension:lift,drawdown,dipBasis:localDip>=-p.change24?'local':'24h',near:lift<=6};
 if(p.change1<=0||p.change24<=-15||p.change24>80)return null;
 if(positive(high)&&previous>=high*1.001&&previous<=high*1.06&&extension>=.1&&extension<=6&&
    change(high,low)<=15&&p.price>=previous*.99)
  return {kind:'breakout',floor:high,extension,near:extension<=3};
 if(holders?.delta>=5&&holders.pct>=.15&&pace.share>=.60&&p.change1<=8&&
    lift>=.5&&lift<=5&&change(high,low)<=6&&previous<=p.price&&p.price>=high*.985)
  return {kind:'accumulation',floor:low,extension:lift,near:lift<=3};
 return null;
}

// When participation leads price, prepare missing evidence in the shared queue.
// A single crossing is research only. It can never become a post on its own.
export function developing(row,pace,holders){
 const p=row.project;
 if(!pace||pace.volume<2||pace.trades<1.5||pace.share<.6||!finite(pace.depth)||pace.depth< -2||
    p.changes.m5<.3||p.changes.m5>9||p.change1>25)return false;
 const prices=track(row);
 if(!prices||prices.at(-2)>=p.price)return false;
 const base=prices.slice(0,-1),high=Math.max(...base),low=Math.min(...base);
 const lift=change(p.price,low);
 if(p.change24<=-15)return lift>=1&&lift<=10;
 if(p.change1<=0||p.change24>80||change(high,low)>15)return false;
 return (p.price>=high&&p.price<=high*1.04)||
   (!holders&&change(high,low)<=6&&lift<=5&&p.price>=high*.985);
}

export function strength({row,pace,holders,shape,buy},event){
 if(!pace||!shape&&!buy)return null;
 // Only called after independent contract and route checks. Maximum 100.
 const parts={
  checks:22,pattern:buy||shape.kind!=='accumulation'?16:12,
  volume:pace.volume>=3?14:pace.volume>=2?11:pace.volume>=1.4?8:0,
  transactions:pace.trades>=2?12:pace.trades>=1.5?10:pace.trades>=1.2?7:0,
  demand:pace.share>=.65?8:pace.share>=.6?6:4,
  liquidity:row.project.liquidity>=250000?8:row.project.liquidity>=150000?6:4,
  proximity:(buy?row.project.price<=buy.unitPrice*1.03:shape.near)?7:4,
  holders:holders?.delta>=5&&holders.pct>=.15?8:holders?.delta>0?3:0,
  catalyst:event?3:0,persistence:row.activity?.sustained?2:0
 };
 return Object.values(parts).reduce((a,b)=>a+b,0);
}
