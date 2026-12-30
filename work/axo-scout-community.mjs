// Community research is a separate, explicit publication. Nothing here changes
// risk screens, trading scores, Hatchery awards, or the 24-hour Radar opt-in.
import {check,id,line} from './axo-community-store.mjs';
import {createPet,day,formOf,level,levels,portraitPath,previewXP} from './axo-pet-battle.mjs';
import {leagueTotals,leagueView} from './axo-pet-league.mjs';
import Stream from './axo-stream-schema.cjs';

const hour=3600000,windowMs=90*24*hour,grace=600000;
const windows=[1,6,24,168];
const sample=p=>({seenAt:p.seenAt,price:p.price,volume1:p.volume1,liquidity:p.liquidity});
const blocked=p=>p?.excluded||p?.blocked;
const fresh=(p,t)=>p&&p.seenAt<=t&&t-p.seenAt<=grace&&Number.isFinite(p.price)&&p.price>0;
const verified=r=>r.status==='confirmed'&&r.source==='hatchery'&&r.firstScout!==false&&Number.isSafeInteger(r.petXP)&&r.petXP>0;
// A queued review can carry an earlier timestamp than a concurrent commit.
// Never prune a newer publication just because this snapshot predates it.
const retained=(post,t)=>t-post.at<windowMs;
const same=(a,b)=>a.address===b.address&&a.chain===b.chain;
const visible=(item,owner)=>!item.withdrawn&&!item.moderated&&!item.reports?.some(r=>r.owner===owner);
const hiddenText='Leave out links, contacts, addresses, promotional guarantees and markup.';

function plain(value,min,max){
 check(typeof value==='string','Use plain text.');
 const text=line(value.normalize('NFKC'),max,min);
 check(!/[<>@]|(?:https?:|www\.|\b[a-z0-9-]+(?:\.[a-z][a-z0-9-]*)+\b)|(?:0x[a-f0-9]{20,}|[A-HJ-NP-Za-km-z1-9]{32,64})|(?:guaranteed? (?:profit|returns?)|risk[- ]?free)/i.test(text),hiddenText);
 return text;
}
const fold=name=>name.toLowerCase().replace(/[\s_-]/g,'').replace(/[013457]/g,d=>({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t'})[d]);
function saveProfile(space,owner,d){
 const name=plain(d.name,3,24),bio=plain(d.bio,0,140);
 check(/^[A-Za-z][A-Za-z0-9 _-]*$/.test(name),'Start with a letter. Use English letters, digits, spaces, underscores or hyphens.');
 const handle=fold(name);
 check(handle.length>=3&&!/(axo|admin|staff|moderator|support|official|verified|helpdesk|streams|hatchery)/.test(handle),
  'Choose a personal name without reserved team or support terms.');
 check(!Object.entries(space.profiles).some(([key,p])=>key!==owner&&fold(p.name)===handle),'That scout name is taken.',409);
 check(typeof d.public==='boolean','Choose whether to publish your profile.');
 const old=space.profiles[owner];
 space.profiles[owner]={id:old?.id||id(),name,bio,public:d.public};
}

function options(data,owner,pools,posts,t){
 return (data.players[owner]?.scouts||[]).filter(r=>verified(r)&&r.at<=t&&t-r.at<24*hour)
  .filter(r=>!posts.some(p=>p.owner===owner&&(p.receipt===r.id||same(p,r))))
  .map(r=>{
   const market=r.pool&&pools.get(Stream.key(r));
   const reason=!market||!fresh(market,t)?'Waiting for a fresh reading from the original pool.':
    blocked(market)?'Excluded by current market checks.':
    !(market.liquidity>=10000)?'The pool needs at least $10,000 in observed liquidity.':null;
   return {id:r.id,chain:r.chain,address:r.address,pool:r.pool,symbol:market?.symbol||r.symbol||'Token',at:r.at,reason};
  });
}
function publish(data,space,owner,d,pools,t){
 const eligible=options(data,owner,pools,space.posts,t).find(o=>o.id===d.receipt);
 check(eligible,'Select an unpublished verified Hatchery discovery from the past 24 hours.',409);
 check(!eligible.reason,eligible.reason,409);
 check(space.posts.filter(p=>p.owner===owner&&day(p.at)===day(t)).length<3,'Three discoveries per UTC day. Try again tomorrow.',429);
 const p=pools.get(Stream.key(eligible));
 const thesis=plain(d.thesis,12,280);
 space.posts.unshift({
  id:id(),owner,receipt:eligible.id,at:t,chain:p.chain,address:p.address,pool:p.pool,symbol:p.symbol,
  imageUrl:p.imageUrl||null,thesis,base:sample(p),peak:p.price,drawdown:0,samples:1,last:p.seenAt,
  marks:windows.map(hours=>({hours,status:'pending',seenAt:null,change:null,price:null})),notes:[]
 });
}

function memberPost(space,owner,id){
 return space.posts.find(p=>p.id===id&&space.profiles[p.owner]?.public&&visible(p,owner));
}
function addNote(space,owner,d,pools,t){
 const post=memberPost(space,owner,d.post);
 check(post,'This discovery is no longer available.',404);
 check(d.kind==='evidence'||d.kind==='challenge','Choose evidence or a challenge.');
 check(post.owner!==owner||d.kind==='evidence','You can add evidence to your own discovery.');
 const text=plain(d.text,12,280);
 check(post.notes.length<20&&post.notes.filter(n=>n.owner===owner).length<2,'This discussion has reached its limit.',429);
 check(!post.notes.some(n=>n.text?.toLowerCase()===text.toLowerCase()),'That note is already here.',409);
 let count=0;
 for(const p of space.posts)for(const n of p.notes)if(n.owner===owner&&day(n.at)===day(t))count++;
 check(count<10,'Ten notes per UTC day. Try again tomorrow.',429);
 const m=pools.get(Stream.key(post));
 post.notes.push({id:id(),owner,kind:d.kind,text,at:t,observation:fresh(m,t)&&!blocked(m)?sample(m):null});
}
function report(data,space,owner,d,t){
 const post=memberPost(space,owner,d.post);
 const target=d.note===undefined?post:post?.notes.find(n=>n.id===d.note&&space.profiles[n.owner]?.public&&visible(n,owner));
 check(target&&target.owner!==owner,'That item cannot be reported.',409);
 const today=day(t);
 if(space.reports?.day!==today)space.reports={day:today,counts:{}};
 const counts=space.reports.counts;
 check((counts[owner]||0)<20,'Daily report limit reached.',429);
 counts[owner]=(counts[owner]||0)+1;
 const flags=target.reports??=[];
 check(flags.length<100,'This item is already under review.',409);
 flags.push({owner,at:t,scout:leagueTotals(data.league?.[owner]).finds>0});
 // Always mute for the reporter. Only distinct scouts with verified finds
 // can collectively quarantine an item for moderator review.
 if(flags.filter(f=>f.scout).length>=3)target.moderated=true;
}

export function communityAction(data,owner,d,pools,t){
 const space=data.scoutCommunity??={profiles:{},posts:[]};
 space.posts=space.posts.filter(p=>retained(p,t));
 if(d.action==='profile')return saveProfile(space,owner,d);
 if(d.action==='publish'||d.action==='note'){
  check(space.profiles[owner]?.public,'Make your scout profile public before posting.',409);
  return d.action==='publish'?publish(data,space,owner,d,pools,t):addNote(space,owner,d,pools,t);
 }
 if(d.action==='report')return report(data,space,owner,d,t);
 check(d.action==='withdraw'||d.action==='remove-note','Unknown community action.');
 const post=space.posts.find(p=>p.id===d.post);
 const target=d.action==='withdraw'?post:post?.notes.find(n=>n.id===d.note);
 check(target?.owner===owner&&!target.withdrawn,'This item is no longer yours to withdraw.',409);
 // Remove the text permanently. Price history still counts in the author's
 // aggregate and remains accessible on their private results page.
 target.withdrawn=true;
 delete target.text;delete target.thesis;
}

export function communityPending(data,t){
 return data.scoutCommunity?.posts.some(p=>!retained(p,t)||p.at<=t&&p.marks.some(m=>m.status==='pending'));
}
export function reviewCommunity(data,pools,t){
 const space=data.scoutCommunity;
 if(!space?.posts.length)return false;
 const kept=space.posts.filter(p=>retained(p,t));
 let changed=kept.length!==space.posts.length;
 space.posts=kept;
 for(const post of kept){
  const pending=post.marks.filter(m=>m.status==='pending');
  if(!pending.length)continue;
  const p=pools.get(Stream.key(post));
  const usable=fresh(p,t)&&p.seenAt>post.at&&p.seenAt<=post.at+168*hour+grace&&Number.isFinite(100*(p.price/post.base.price-1));
  if(usable&&!blocked(p)&&p.seenAt>post.last){
   post.last=p.seenAt;post.samples++;
   post.peak=Math.max(post.peak,p.price);
   post.drawdown=Math.min(post.drawdown,100*(p.price/post.peak-1));
   changed=true;
  }
  for(const mark of pending){
   const due=post.at+mark.hours*hour;
   if(t<due)continue;
   if(usable&&p.seenAt>=due&&p.seenAt<=due+grace){
    mark.seenAt=p.seenAt;
    if(blocked(p))mark.status='blocked';
    else Object.assign(mark,{status:'measured',price:p.price,change:100*(p.price/post.base.price-1)});
   }else if(t>due+grace)mark.status='missing';
   else continue;
   changed=true;
  }
 }
 return changed;
}

function publicStats(data,posts){
 const totals=new Map();
 function stats(key){
  if(!totals.has(key)){
   totals.set(key,{...leagueTotals(data.league?.[key]),wins:data.rushRanks?.[key]?.career?.wins||0,
    posts:0,withdrawn:0,reviews:0,measured:0,positive:0,missing:0});
  }
  return totals.get(key);
 }
 for(const p of posts){
  const s=stats(p.owner);
  s.posts++;
  if(p.withdrawn)s.withdrawn++;
  const mark=p.marks.find(m=>m.hours===24);
  if(mark.status==='measured'){
   s.measured++;
   if(mark.change>0)s.positive++;
  }else if(mark.status!=='pending')s.missing++;
  for(const n of p.notes)if(!n.withdrawn&&!n.moderated)stats(n.owner).reviews++;
 }
 return stats;
}
function identity(data,owner,stats){
 const p=data.scoutCommunity?.profiles[owner];
 const {finds,sustained,forecasts,hunts,wins,measured}=stats;
 const rep=2*finds+3*sustained+forecasts+hunts+wins;
 const badges=[];
 if(finds>=1)badges.push('Gem Hunter');
 if(sustained>=3)badges.push('Alpha Scout');
 if(forecasts>=5)badges.push('Forecast Ace');
 if(hunts>=3)badges.push('Fox Tracker');
 if(wins>=3)badges.push('Rush Champion');
 if(measured>=3)badges.push('Field Researcher');
 // Use the Arena portrait selector without exposing private loadout or lineage.
 const gear=data.players[owner]?.gear;
 return {id:p?.id||null,name:p?.name||'',bio:p?.bio||'',public:p?.public===true,
  form:formOf(gear),avatar:portraitPath(0,gear,'ink'),badges,rep,stats};
}

export function communityView(data,owner,pools,t,{profile=null,summary=false}={}){
 const space=data.scoutCommunity||{profiles:{},posts:[]};
 const posts=space.posts.filter(p=>retained(p,t)&&p.at<=t);
 const stats=publicStats(data,posts),profiles=new Map();
 function author(key){
  if(!profiles.has(key))profiles.set(key,identity(data,key,stats(key)));
  return profiles.get(key);
 }
 function project(p){
  const {id,at,chain,address,pool,symbol,imageUrl,base,marks,drawdown,samples}=p;
  const withheld=!visible(p,owner);
  const notes=withheld?[]:p.notes.filter(n=>visible(n,owner)&&space.profiles[n.owner]?.public)
   .map(n=>({id:n.id,at:n.at,kind:n.kind,text:n.text,observation:n.observation,mine:n.owner===owner,author:author(n.owner)}));
  return {id,at,chain,address,pool,symbol,imageUrl,base,marks,drawdown,samples,last:p.last,notes,
   author:author(p.owner),mine:p.owner===owner,withdrawn:!!p.withdrawn,moderated:!!p.moderated,thesis:withheld?'':p.thesis};
 }
 const key=profile&&Object.keys(space.profiles).find(k=>space.profiles[k].public&&space.profiles[k].id===profile);
 const feed=summary?[]:posts.filter(p=>(profile===null||p.owner===key)&&visible(p,owner)&&space.profiles[p.owner]?.public).slice(0,60).map(project);
 const view={now:t,owner,mine:null,profile:key?author(key):null,feed,eligible:[],results:[],pet:null,league:null};
 if(owner){
  const pet=data.players[owner],xp=previewXP(pet||createPet());
  const mine=leagueView(data,owner,t).mine;
  view.mine=author(owner);
  view.pet={form:view.mine.form,xp,level:level(xp),nextXP:levels[level(xp)]??null};
  view.league={rank:mine?.row.rank??null,points:mine?.row.points||0,today:mine?.today||0};
  view.eligible=options(data,owner,pools,posts,t);
  view.results=summary?[]:posts.filter(p=>p.owner===owner).slice(0,30).map(project);
 }
 return view;
}
