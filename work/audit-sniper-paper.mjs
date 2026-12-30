// Read-only AXO Trader audit. No app startup, credentials, wallet or ledger writes.
// node work/audit-sniper-paper.mjs <desk URL | desk.json | axo-forward-lab-v2.json | -> [--json]
import {createReadStream} from 'node:fs';
import {pathToFileURL} from 'node:url';

const controls={scalp:2,flip:4,break:5};
const research={dip:3.5,reclaim:4,absorb:5,confirm:4};
const chains=['solana','base','bsc','robinhood','arc'];
const whole=1000000,localSeed=50000;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const timestamp=t=>count(t)&&t<=8640000000000000;
const ratio=(a,b)=>b?100*a/b:null;
const total=(list,fn)=>list.reduce((s,x)=>s+fn(x),0);
const formatDate=t=>t?new Date(t).toISOString():null;
function valid(ok){if(!ok)throw Error('Missing or inconsistent AXO paper ledger data.');}
function median(values){
 if(!values.length)return null;
 const n=values.length>>1;
 return values.length%2?values[n]:(values[n]+values[n-1])/2;
}
function position(p){
 if(!p)return {basis:0,partial:0,fees:0};
 const left=p.plan?.remaining??whole,received=p.plan?.received??p.received??0;
 const fees=p.fees??(p.fee??0)+(p.plan?.fees??0);
 valid(count(p.debit)&&p.debit>0&&count(left)&&left>0&&left<=whole&&count(received)&&count(fees));
 const derived=Math.round(p.debit*left/whole),basis=p.basis??derived;
 valid(count(basis)&&basis<=p.debit&&(p.plan?.remaining==null||derived===basis));
 // A trim credits cash and removes some cost basis before a trade closes.
 return {basis,partial:received-(p.debit-basis),fees};
}

function lane(l,book,rules,seed){
 const {chain,style,closed,wins,flags,missed,costs,cash,open}=l;
 valid(chains.includes(chain)&&Object.hasOwn(rules,style)&&[closed,wins,flags,missed,costs,cash].every(count)&&wins<=closed);
 const retained=l.recent??l.results;
 valid(Array.isArray(retained)&&retained.length<=closed&&Array.isArray(l.reserved??[]));
 const reserved=(l.reserved??[]).map(position),active=position(open);
 const reserve=total(reserved,r=>r.basis),partial=active.partial+total(reserved,r=>r.partial);
 const net=cash+active.basis-seed; // Public realized already includes the full reserve markdown.
 valid((l.realized==null||l.realized===net)&&(l.reserve==null||l.reserve===reserve));
 const closedNet=net+reserve-partial;
 const q=open?.quote;
 const marked=q&&count(q.net)&&timestamp(q.markAt)&&q.markAt>0&&q.markAt<=book.asOf&&book.asOf-q.markAt<=120000;
 const unpriced=Boolean(open&&!marked);
 const stop=book.styles?.find(s=>s.key===style)?.stop??rules[style];
 valid(Number.isFinite(stop)&&stop>0&&stop<=100);
 const totals={closed,wins,flags,missed,costs,closedNet,net,partial,
  unsettledCosts:active.fees+total(reserved,r=>r.fees),
  reserved:reserved.length,reserve,open:Number(!!open),unpriced:Number(unpriced),
  unresolvedBasis:reserve+(unpriced?active.basis:0),
  unresolvedZeroNet:net-(unpriced?active.basis:0),markedZeroNet:cash-seed+(marked?q.net:0),
  pastDue:Number(unpriced&&timestamp(open.until)&&open.until<=book.asOf)};
 const hoursLate=totals.pastDue?(book.asOf-open.until)/3600000:null;
 const sample=retained.map(t=>{
  valid(Number.isFinite(t?.returnPct));
  return {checked:typeof t.checked==='boolean'?t.checked:null,
   stop:t.exitReason==='Stop'?t.returnPct:null,overshot:t.exitReason==='Stop'&&t.returnPct < -stop-1e-8};
 });
 const s=l.stats;
 const proof=s?{proven:typeof s.proven==='boolean'?s.proven:null,
  n:count(s.n)?s.n:null,days:count(s.days)?s.days:null,tokens:count(s.tokens)?s.tokens:null,
  train:Number.isFinite(s.train)?s.train:null,test:Number.isFinite(s.test)?s.test:null}:null;
 return {chain,style,stop,totals,sample,proof,hoursLate};
}

function summarize(lanes){
 const totals={};
 for(const k of Object.keys(lanes[0].totals))totals[k]=total(lanes,l=>l.totals[k]);
 const recent=lanes.flatMap(l=>l.sample),stops=recent.filter(t=>t.stop!==null);
 const returns=stops.map(t=>t.stop).sort((a,b)=>a-b);
 const overdue=lanes.flatMap(l=>l.hoursLate===null?[]:[l.hoursLate]);
 const checked=recent.filter(t=>t.checked===true).length,unchecked=recent.filter(t=>t.checked===false).length;
 return {...totals,winPct:ratio(totals.wins,totals.closed),missPct:ratio(totals.missed,totals.flags),
  minHoursLate:overdue.length?Math.min(...overdue):null,maxHoursLate:overdue.length?Math.max(...overdue):null,
  sample:{n:recent.length,missing:totals.closed-recent.length,checked,unchecked,unknown:recent.length-checked-unchecked,
   stops:stops.length,overshoots:stops.filter(t=>t.overshot).length,medianStopPct:median(returns),worstStopPct:returns[0]??null}};
}
function report(book,isStudy=false){
 const rules=isStudy?research:controls;
 valid(book&&Array.isArray(book.lanes)&&book.lanes.length>0&&timestamp(book.asOf)&&
  (book.mode==null||book.mode==='paper-only')&&(book.styles==null||Array.isArray(book.styles)));
 const seed=book.seed??localSeed;
 valid(count(seed)&&seed>0);
 const lanes=book.lanes.map(l=>lane(l,book,rules,seed));
 valid(new Set(lanes.map(l=>l.chain+'/'+l.style)).size===lanes.length);
 const totals=summarize(lanes);
 const strategies=Object.keys(rules).flatMap(style=>{
  const group=lanes.filter(l=>l.style===style);
  if(!group.length)return [];
  const metrics=summarize(group);
  const top=group.filter(l=>l.totals.closed>0).sort((a,b)=>b.totals.closedNet-a.totals.closedNet)[0];
  return [{style,stop:group[0].stop,...metrics,bestChain:top?.chain??null,
   bestChainClosedNet:top?.totals.closedNet??null,withoutBestChainClosedNet:top?metrics.closedNet-top.totals.closedNet:null}];
 });
 return {book:isStudy?'study':'controls',asOf:formatDate(book.asOf),startedAt:timestamp(book.startedAt)?formatDate(book.startedAt):null,
  seedPerLane:seed,lanesReviewed:lanes.filter(l=>l.proof?.proven!=null).length,proven:lanes.filter(l=>l.proof?.proven).length,
  ...totals,strategies,lanes:lanes.map(l=>({chain:l.chain,style:l.style,proof:l.proof,...summarize([l])})),
  limits:[
   'Only '+totals.sample.n+' of '+totals.closed+' closes are available for stop and checked metrics. The retained per-lane sample can be uneven.',
   'Only Stop exits count toward overshoots. A trigger does not guarantee its fill. Checked reflects the recorded entry flag.',
   'Closed net already deducts closed costs. Book net includes partial gains or losses and reserve markdowns. Zeroing unpriced lots models a loss, not an exit.',
   'Proof flags are reported by the desk where available. Overlapping positions, missing quotes and small samples limit inference. No real fills are verified.'
  ]};
}

// Accept a public desk envelope, public trader object or raw local ledger.
// Strict output selection omits addresses, symbols, messages, file paths and URLs.
export function auditPaper(data){
 const book=data?.trader??data;
 const studyOnly=book?.version==='sniper-1';
 const books=[report(book,studyOnly)];
 if(!studyOnly&&book.study!=null)books.push(report(book.study,true));
 return {currency:'USD cents',books};
}
const usd=n=>n==null?'—':(n<0?'−':'')+'$'+(Math.abs(n)/100).toFixed(2);
const pct=n=>n==null?'—':n.toFixed(2)+'%';
export function printAudit(audit){
 return audit.books.map(b=>{
  const s=b.sample;
  return [
   'AXO paper '+b.book+' · '+(b.asOf||'waiting for first scan'),
   b.closed+' closed · '+b.wins+' wins ('+pct(b.winPct)+') · '+b.flags+' flags · '+b.missed+' misses ('+pct(b.missPct)+')',
   'Closed net '+usd(b.closedNet)+' after '+usd(b.costs)+' costs · partial P&L '+usd(b.partial)+' · book net '+usd(b.net),
   b.open+' open · '+b.unpriced+' unpriced · '+b.reserved+' reserved ('+usd(b.reserve)+') · unresolved basis '+usd(b.unresolvedBasis),
   'Zero unresolved '+usd(b.unresolvedZeroNet)+' · including fresh marks '+usd(b.markedZeroNet)+' · '+b.pastDue+' overdue unpriced'+
    (b.pastDue?' ('+Math.floor(b.minHoursLate)+'–'+Math.ceil(b.maxHoursLate)+'h)':''),
   'Sample · '+s.checked+' checked · '+s.unchecked+' unchecked · '+s.unknown+' unknown · '+s.overshoots+'/'+s.stops+' stop overshoots',
   'Strategy | closed | closed net | costs | book net | zero unresolved | best chain | closed net without it | overshoots | median stop',
   ...b.strategies.map(g=>[g.style,g.closed,usd(g.closedNet),usd(g.costs),usd(g.net),usd(g.unresolvedZeroNet),g.bestChain??'—',
    usd(g.withoutBestChainClosedNet),g.sample.overshoots+'/'+g.sample.stops,pct(g.sample.medianStopPct)].join(' | ')),
   'Chain / strategy | closed | flags | missed | closed net | book net | zero unresolved',
   ...b.lanes.map(l=>[l.chain+' / '+l.style,l.closed,l.flags,l.missed,usd(l.closedNet),usd(l.net),usd(l.unresolvedZeroNet)].join(' | ')),
   'Desk validation · '+b.proven+' positive of '+b.lanesReviewed+' reported lanes',
   ...b.limits
  ].join('\n');
 }).join('\n\n');
}

const usage='Usage: node work/audit-sniper-paper.mjs [--json] <https://host/api/trading-desk | local.json | ->';
async function readSource(source){
 let stream;
 if(source==='-')stream=process.stdin;
 else if(/^[a-z][a-z0-9+.-]*:\/\//i.test(source)){
  const url=new URL(source);
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  valid((url.protocol==='https:'||local&&url.protocol==='http:')&&!url.username&&!url.password&&!url.search&&!url.hash);
  const res=await fetch(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000),headers:{accept:'application/json'}});
  valid(res.ok&&res.body);
  stream=res.body;
 }else stream=createReadStream(source);
 const buffers=[];
 let bytes=0;
 for await(const b of stream){
  bytes+=b.length;
  valid(bytes<=32*1024*1024);
  buffers.push(b);
 }
 return JSON.parse(Buffer.concat(buffers).toString('utf8').replace(/^\uFEFF/,''));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);
 if(args.includes('--help'))console.log(usage);
 else try{
  const sources=args.filter(v=>v!=='--json');
  valid(sources.length===1&&(!sources[0].startsWith('-')||sources[0]==='-'));
  const result=auditPaper(await readSource(sources[0]));
  console.log(args.includes('--json')?JSON.stringify(result,null,2):printAudit(result));
 }catch{
  console.error('Cannot audit this snapshot. Supply valid AXO paper JSON or a public HTTPS URL without credentials or query parameters.\n'+usage);
  process.exitCode=1;
 }
}
