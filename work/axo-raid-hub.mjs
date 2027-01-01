// Public summaries contain counts only. Activity details and pseudonymous
// ranks stay inside the room. Never return the Telegram or wallet digests.
import {createHash} from 'node:crypto';
import {parseUnits,formatUnits} from 'ethers';
import {check,line} from './axo-community-store.mjs';

const day=86400000;
const inWeek=(r,t)=>r.at<=t&&t-r.at<7*day;
function active(p,t){
 return (p.activities||[]).filter(a=>!a.closed&&a.when>t).sort((a,b)=>a.when-b.when);
}
export function activity(p,t){
 const posts=p.posts.filter(r=>inWeek(r,t)&&r.status==='posted');
 const people=new Set(posts.map(r=>r.member).filter(Boolean));
 const items=active(p,t);
 return {posts:posts.length,contributors:people.size,events:items.filter(i=>i.kind==='event').length,
  polls:items.filter(i=>i.kind==='poll').length,lastPost:posts[0]?.at||null};
}
export function totals(projects,t){
 let locked=0n,activeRooms=0,posts=0,contributors=0,firstCheck=null;
 for(const p of projects){
  if(p.lock.unlockAt<=t)continue;
  locked+=parseUnits(p.lock.amount,18);
  if(!p.paused)activeRooms++;
  const a=activity(p,t);
  posts+=a.posts;contributors+=a.contributors;
  firstCheck=Math.min(firstCheck??t,p.lock.checkedAt||0);
 }
 return {active:activeRooms,locked:formatUnits(locked,18).replace(/\.0$/,''),posts,contributors,asOf:t,oldestCheck:firstCheck};
}
export function recordCheck(p,member,eligible,t){
 // Retain only the most recent result per room member, with a bounded lifetime.
 p.checks=(p.checks||[]).filter(r=>r.member!==member&&inWeek(r,t)).slice(0,4999);
 p.checks.unshift({member,at:t,eligible});
}
export function roomStats(p,t,viewer){
 const posts=p.posts.filter(r=>inWeek(r,t));
 const daily=Array(7).fill(0),leaders=new Map();
 for(const r of posts){
  if(r.status!=='posted')continue;
  daily[6-Math.floor((t-r.at)/day)]++;
  if(!r.member)continue;
  leaders.set(r.member,(leaders.get(r.member)||0)+1);
 }
 const checks=(p.checks||[]).filter(r=>inWeek(r,t));
 const upcoming=active(p,t).map(({id,when,title,kind,responses})=>({id,when,title,kind,count:responses.length}));
 const ranks=Array.from(leaders,([key,count])=>({
  alias:'Scout '+createHash('sha256').update(p.id+':room:'+key).digest('hex').slice(0,6).toUpperCase(),
  count,me:key===viewer
 })).sort((a,b)=>b.count-a.count||a.alias.localeCompare(b.alias));
 const campaigns=posts.filter(r=>r.status==='posted'&&r.campaignUntil>t&&!p.paused&&p.lock.unlockAt>t)
  .map(r=>({link:r.link,until:Math.min(r.campaignUntil,p.lock.unlockAt)}));
 return {asOf:t,daily,upcoming,campaigns,leaders:ranks.slice(0,5),mine:ranks.findIndex(r=>r.me)+1,
  reviewed:checks.length,eligible:checks.filter(r=>r.eligible).length,
  uncertain:posts.filter(r=>r.status==='unconfirmed').length,
  today:posts.filter(r=>t-r.at<day).length,
  summary:activity(p,t)};
}
export function brandView(p){
 const b=p.brand;
 if(!b)return null;
 return {tagline:b.tagline,logo:!!b.logo,banner:!!b.banner,updatedAt:b.updatedAt};
}
// Images are rendered into fixed-size JPEGs by the browser. Serve as images
// only from a local route. Reject arbitrary links, SVG and oversized files.
function jpeg(value,logo){
 if(value===null)return null;
 const max=logo?32768:131072;
 const m=typeof value==='string'&&/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 check(m,'Choose a JPEG, PNG or WebP image.');
 const bytes=Buffer.from(m[1],'base64');
 check(bytes.length>=32&&bytes.length<=max&&bytes.toString('base64')===m[1]&&bytes.readUIntBE(0,3)===0xffd8ff&&
  bytes.readUInt16BE(bytes.length-2)===0xffd9,'Use a smaller JPEG image.');
 let size=false,scan=false;
 for(let i=2;i+4<bytes.length;){
  check(bytes[i]===255,'Invalid image marker.');
  const marker=bytes[i+1],len=bytes.readUInt16BE(i+2);
  check(len>=2&&i+2+len<bytes.length,'Invalid image length.');
  if(marker===0xda){scan=true;break;}
  if(marker===0xc0||marker===0xc2){
   check(!size&&len>=8&&bytes.readUInt16BE(i+5)===(logo?192:320)&&bytes.readUInt16BE(i+7)===(logo?192:960),'Check your image dimensions.');
   size=true;
  }else check([0xe0,0xdb,0xc4,0xdd].includes(marker),'Use an image without embedded metadata.');
  i+=2+len;
 }
 check(size&&scan,'Invalid JPEG.');
 return m[1];
}
export function updateBrand(p,d,t){
 const tagline=d.tagline?line(d.tagline,96,1):'';
 const previous=p.brand||{};
 const art=k=>d[k]===undefined?previous[k]||null:jpeg(d[k],k==='logo');
 p.brand={tagline,logo:art('logo'),banner:art('banner'),updatedAt:t};
}
export function sendArt(res,project,key){
 const bytes=project?.brand?.[key];
 check(bytes,'Room image unavailable.',404);
 res.writeHead(200,{'content-type':'image/jpeg','x-content-type-options':'nosniff',
  'cache-control':'private, max-age=300','content-security-policy':"default-src 'none'; sandbox",'cross-origin-resource-policy':'same-origin'});
 res.end(Buffer.from(bytes,'base64'));
 return true;
}
