/* Telegram alerts are dated context only. Only exact live project data can feed the cards. */
(function(){
 const query=new URLSearchParams(location.search),id=query.get('report'),chain=query.get('chain');
 const type=query.get('stream'),address=query.get('address'),pool=query.get('pool');
 if(!/^[a-f0-9]{64}$/.test(id)||!['solana','base','bsc','robinhood','arc'].includes(chain)||!['project','chain'].includes(type))return;
 const valid=(v,pair)=>typeof v==='string'&&(chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:
  pair?/^0x(?:[\da-f]{40}|[\da-f]{64})$/i:/^0x[\da-f]{40}$/i).test(v);
 if(type==='project'&&(!valid(address,false)||!valid(pool,true)))return;
 const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&(chain==='solana'?a===b:a.toLowerCase()===b.toLowerCase());
 const exact=p=>p?.chain===chain&&same(p.address,address)&&same(p.pool||p.pair,pool);
 const current=s=>s?.type===type&&s.chain===chain&&(type==='chain'||exact(s.project));
 const start=Date.now();
 let warm,view,report,dismissed=false;
 if(type==='project'&&document.readyState==='loading'){
  warm=fetch('/api/project?'+new URLSearchParams({chain,address,pool,detail:'1'}),{signal:AbortSignal.timeout(18000)})
   .then(r=>r.ok?r:null).catch(()=>null);
  setTimeout(()=>{warm=null;},30000);
 }
 const take=p=>{
  if(!warm||!exact(p)||Date.now()-start>30000)return null;
  return warm.then(response=>response?.clone()||null);
 };
 function show(s,url){
  view=s;
  const slot=document.getElementById('axo-report-context');
  const matches=current(s)&&url.searchParams.get('report')===id;
  if(!matches)url.searchParams.delete('report');
  if(!slot)return;
  slot.hidden=!matches||!report||dismissed;
  if(slot.hidden||slot.childElementCount)return;
  const style=document.createElement('style');
  style.textContent='#axo-report-context{position:relative;margin:0 0 14px;padding:12px 40px 13px 15px;border:1px solid var(--ax-divider);border-left:3px solid var(--ax-strong);background:var(--ax-inset);color:var(--ax-text);border-radius:12px;line-height:1.45;font-size:13px;overflow-wrap:anywhere}#axo-report-context small{color:var(--ax-muted)}#axo-report-context strong{display:block;font-size:16px;margin:3px 0}#axo-report-context button{position:absolute;right:4px;top:3px;color:inherit;cursor:pointer;background:none;border:0;width:36px;height:36px;font-size:20px}#axo-report-context p{margin:4px 0}';
  document.head.append(style);
  const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;slot.append(el);return el;};
  add('small','AXO Telegram · At alert time · '+new Date(report.at).toLocaleString());
  add('strong',report.title);
  add('div',report.values.join('  ·  '));
  add('p',report.why);
  const close=add('button','×');
  close.setAttribute('aria-label','Dismiss Telegram snapshot');
  close.onclick=()=>{slot.hidden=true;dismissed=true;};
 }
 const sync=()=>{if(typeof axoStream!=='undefined')show(axoStream,new URL(location.href));};
 window.AxoReportLanding={take,show};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sync,{once:true});
 else sync();
 fetch('/api/telegram/report?id='+id,{signal:AbortSignal.timeout(7000)})
  .then(r=>r.ok?r.json():null).then(d=>{
   if(d?.id!==id||d.chain!==chain||!Number.isSafeInteger(d.at)||!Array.isArray(d.values)||
     (type==='project'?!exact(d.project):!!d.project))return;
   report=d;
   if(view)show(view,new URL(location.href));
  }).catch(()=>{});
})();
