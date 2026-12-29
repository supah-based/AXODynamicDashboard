/* AXO Today reads the desk already in memory. Personalization only changes order. */
(function(D,M){
 const maxAge=180000,retention=30*86400000;
 const positive=n=>Number.isFinite(n)&&n>0;
 function pool(p){
  try{
   const key=D.poolKey(AxoStreamSchema.exact(p,true));
   return key===D.poolKey(p)?key:null;
  }catch{return null;}
 }
 function setups(sample,chain,watch,now,personal){
  if(!sample||!window.AxoMarkets||!M)return [];
  const book=sample.signals,signals=new Map((book?.live||[]).map(s=>[s.key,s]));
  const following=new Set(watch.map(D.tokenKey)),details=new Map(),rows=[];
  for(const row of sample.rows){
   const p=row.project,r=row.risk,a=row.activity,tx=p.transactions?.m5;
   if(chain&&chain!==p.chain||row.outside||row.promoted||r?.status!=='screened'||!r.fresh||!D.fresh(r.observedAt,now)||
      row.execution?.status==='restriction'||!D.fresh(p.seenAt,now,maxAge)||!D.qualifies(row,'active',now)||
      !p.provider||!positive(p.price)||!(p.liquidity>=25000&&p.volume1>=5000&&a?.trades5>=8&&tx?.buys>=1&&tx.sells>=1)||
      a.liquidityChange<=-25||p.change24>=300||p.volume1>10*p.liquidity||row.holders?.concentration?.share>=.5||
      !axoSuggestedProject(p)||!pool(p))continue;
   const key=D.poolKey(p),signal=signals.get(key);
   const facts=AxoMarkets.facts(p,row);
   if(facts.blocked||!facts.fresh||facts.seen!==p.seenAt||facts.p.provider!==p.provider)continue;
   const conviction=AxoMarkets.conviction(facts)?.value??null;
   // A dated signal cannot fall back to a newly derived opportunity.
   if((signal||row.entry)&&conviction==null)continue;
   const pattern=signal?.pattern||(D.qualifies(row,'rebound',now)?'reclaim':D.qualifies(row,'momentum',now)?'momentum':null);
   if(!pattern)continue;
   const title=book?.patterns?.[pattern]||(pattern==='reclaim'?'Dip recovery':'Momentum');
   const reason=pattern==='reclaim'?p.change24.toFixed(1)+'% in 24h · +'+p.change1.toFixed(1)+'% in 1h':
    pattern==='early'?a.trades5+' trades in 5m · '+tx.buys+' buys':
    Number.isFinite(a.pace)?a.pace.toFixed(1)+'× volume pace · '+a.trades5+' trades in 5m':a.trades5+' trades in 5m';
   const score=axoScoreData(facts.p,facts).score;
   if(!Number.isFinite(score))continue;
   details.set(row,{title,reason,conviction,score,watched:following.has(D.tokenKey(p))});
   rows.push(row);
  }
  const prefs=personal?window.AxoForYou?.settings():null;
  const events=personal&&window.AxoForYou?.active()?memoryRecord().events:[];
  const picks=M.picks(rows,{watch,prefs,events,feedback:personal?axoFeedback:{},chain,at:now,limit:3,
   rating:row=>({value:details.get(row).score,conviction:details.get(row).conviction})});
  return picks.result.map(({row,key,reason})=>({key,project:row.project,...details.get(row),personal:reason}));
 }

 // Freeze the previous visit for this page's lifetime. Keep a single compact
 // bookmark per watched pool on this device for the next page load.
 let visit=null;
 window.addEventListener('axo:private-cleared',()=>{visit=null;});
 window.addEventListener('storage',e=>{if(e.key===null||e.key===visit?.key&&e.newValue===null)visit=null;});
 function baseline(key,now){
  let base=null;
  try{base=JSON.parse(localStorage.getItem(key));}catch{}
  const valid=D.fresh(base?.at,now,retention)&&Array.isArray(base?.rows);
  return {key,since:valid?base.at:null,rows:new Map(valid?base.rows.slice(0,100).filter(Array.isArray):[]),last:null};
 }
 function delta(value,old){
  if(!positive(old)||!positive(value))return null;
  const pct=(value/old-1)*100;
  return Number.isFinite(pct)?pct:null;
 }
 function watchChanges(sample,watch,key,now){
  if(!key)return {since:null,changes:[]};
  if(visit?.key!==key)visit=baseline(key,now);
  const changes=[],rows=new Map();
  const current=new Map((sample?.rows||[]).filter(r=>r.quality==='current').map(r=>[D.poolKey(r.project),r.project]));
  for(const saved of watch.slice(0,100)){
   const id=pool(saved);
   if(!id||rows.has(id))continue;
   const candidate=current.get(id);
   const valid=p=>p&&p.provider&&p.observationStatus!=='stale'&&D.fresh(p.seenAt,now,maxAge)&&positive(p.price);
   let p=valid(candidate)?candidate:null;
   if(valid(saved)&&(!p||saved.seenAt>p.seenAt)&&watchOverviewState(saved).fresh)p=saved;
   if(!p)continue;
   const source=[p.provider,p.quote||''].join('|');
   const old=visit.rows.get(id);
   rows.set(id,[p.seenAt,source,p.price,p.liquidity]);
   if(!Array.isArray(old)||old[1]!==source||!D.fresh(old[0],visit.since,maxAge)||p.seenAt<=visit.since)continue;
   const pricePct=delta(p.price,old[2]),liquidityPct=delta(p.liquidity,old[3]);
   if(Math.max(Math.abs(pricePct),Math.abs(liquidityPct))<.1)continue;
   changes.push({key:id,project:p,watched:true,pricePct,liquidityPct,from:old[0]});
  }
  if(rows.size||!watch.length){
   const next=JSON.stringify([...rows]);
   if(next!==visit.last){
    try{
     if(rows.size)localStorage.setItem(key,JSON.stringify({at:now,rows:[...rows]}));
     else localStorage.removeItem(key);
     visit.last=next;
    }catch{}
   }
  }
  const size=r=>Math.max(Math.abs(r.pricePct),Math.abs(r.liquidityPct));
  changes.sort((a,b)=>size(b)-size(a));
  return {since:visit.since,changes:changes.slice(0,3)};
 }
 function read(chain=null){
  const sample=window.axoDeskSnapshot?.()?.sample,now=Date.now();
  const owner=axoPersonal.owner,authenticated=axoHolderMatches();
  const personal=owner?axoPersonal.ready&&authenticated&&axoHolderAccess.wallet===owner:!authenticated;
  const watch=personal?axoWatch:[];
  const key=personal?window.AxoPrivateStorage?.todayKey?.(owner):null;
  return {ready:!!sample,watched:watch.length,...watchChanges(sample,watch,key,now),
   setups:setups(sample,chain,watch,now,personal)};
 }
 function open(item){
  if(!item?.key||item.key!==pool(item.project))return false;
  axoOpenProjectStream({...item.project,pair:item.project.pair||item.project.pool});
  return true;
 }
 window.AxoTodayData={read,open};
})(window.AxoTradingDesk,window.AxoForYouModel);
