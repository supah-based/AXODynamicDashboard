/* Preference fit only orders a separate view. It never writes to the desk, score or signal book. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./axo-trading-desk-model.cjs'));
 else root.AxoForYouModel=factory(root.AxoTradingDesk);
})(globalThis,function(D){
 const styles={balanced:'Balanced',scalp:'Scalps',launch:'Launches',rebound:'Rebounds',swing:'Swing'};
 const tools={positions:'Positions',setups:'Setups',discovery:'Discovery',watchlist:'Watchlist',inbox:'Sentinel',hatchery:'Hatchery',results:'Results',changes:'Changes'};
 const day=86400000;
 function preferences(input){
  const v=input||{};
  return {style:Object.hasOwn(styles,v.style)?v.style:'balanced',
   chains:D.CHAIN_IDS.filter(c=>Array.isArray(v.chains)&&v.chains.includes(c)),
   explore:[0,1,2].includes(v.explore)?v.explore:1,start:v.start===true,adapt:v.adapt!==false};
 }
 function habits(events,at){
  const chains={},shortcuts={};
  for(const e of (events||[]).slice(-80)){
   if(e.kind!=='inferred'||!D.fresh(e.at,at,30*day)||typeof e.text!=='string')continue;
   const strength=Math.pow(.5,(at-e.at)/(7*day));
   const [source,id]=e.text.split(' ');
   if(source==='Chain'&&D.CHAIN_IDS.includes(id))chains[id]=(chains[id]||0)+strength;
   if(source==='Tool'&&Object.hasOwn(tools,id))shortcuts[id]=(shortcuts[id]||0)+strength;
  }
  return {chains,tools:Object.keys(tools).sort((a,b)=>(shortcuts[b]||0)-(shortcuts[a]||0)).slice(0,3)};
 }
 function matchStyle(r,id,now){
  const p=r.project;
  if(id==='scalp'&&D.qualifies(r,'momentum',now))return '5m momentum';
  if(id==='launch'&&D.qualifies(r,'new',now))return 'Pool under 24h';
  if(id==='rebound'&&D.qualifies(r,'rebound',now))return '1h recovery';
  if(id==='swing'&&p.liquidity>=100000&&p.change1>0&&p.change24>0&&p.change24<=30&&r.activity?.sustained)return 'Sustained rise';
  return '';
 }
 function picks(rows,{prefs,events,watch=[],feedback={},chain,at=Date.now(),rating,limit=10}){
  const profile=preferences(prefs),usage=habits(profile.adapt?events:[],at);
  const preferred=new Set(profile.chains.length?profile.chains:Object.keys(usage.chains).filter(c=>usage.chains[c]>=1.5));
  const tokens=list=>new Set(list.filter(Boolean).map(D.tokenKey));
  const following=tokens(watch),liked=tokens([...(feedback.likes||[]),...(feedback.favorites||[])].map(item=>item.project));
  const blocked=tokens((feedback.dislikes||[]).map(item=>item.project));
  const seen=new Set(),candidates=[];
  for(const r of rows){
   const p=r.project,k=D.tokenKey(p);
   if(chain&&p.chain!==chain||blocked.has(k)||seen.has(k)||r.promoted||r.execution?.status==='restriction'||
      r.risk?.excluded||['warning','flagged','blocked','excluded'].includes(r.risk?.status)||!p.provider||
      !(p.price>0&&p.liquidity>0)||!D.fresh(p.seenAt,at,180000)||!D.qualifies(r,'active',at))continue;
   const score=rating(r);
   if(!score||score.blocked||!Number.isFinite(score.value))continue;
   seen.add(k);
   const fit=matchStyle(r,profile.style,at);
   const affinity=following.has(k)?'Watchlist':liked.has(k)?'Favorite':'';
   const direct=profile.chains.includes(p.chain),visits=Math.min(8,(usage.chains[p.chain]||0)*2);
   const familiar=!!(affinity||fit||preferred.has(p.chain));
   const reason=fit||affinity||(direct?'Preferred chain':visits>=3?'Often visited':'Market evidence');
   const generic=score.value+(Number.isFinite(score.conviction)?score.conviction*.2:0);
   const rank=generic+(fit?28:0)+(affinity?15:0)+(direct?12:0)+visits;
   candidates.push({row:r,key:D.poolKey(p),reason,rank,generic,familiar});
  }
  candidates.sort((a,b)=>b.rank-a.rank||a.key.localeCompare(b.key));
  const canExplore=profile.explore>0&&candidates.some(c=>c.familiar);
  const outside=canExplore?candidates.filter(c=>!c.familiar).sort((a,b)=>b.generic-a.generic):[];
  const result=[],used=new Set();
  for(let i=0;i<Math.min(candidates.length,limit);i++){
   const surprise=i%5>=5-profile.explore&&outside.find(c=>!used.has(c.key));
   const item=surprise||candidates.find(c=>!used.has(c.key));
   result.push(surprise?{...item,reason:'Explore',explore:true}:item);
   used.add(item.key);
  }
  return {result,tools:usage.tools,total:candidates.length,preferred:[...preferred]};
 }
 function briefing(sample,{since,chain,watch=[],prefs,at}){
  const duration=D.fresh(since,at,30*day)?Math.min(day,at-since):day;
  const watched=new Set(watch.map(D.tokenKey)),liked=new Set(prefs.chains);
  const current=new Map(sample.rows.map(r=>[D.poolKey(r.project),r]));
  const seen=new Set(),rows=[];
  for(const event of sample.changes||[]){
   if(!D.fresh(event.toAt,at,duration)||event.toAt<=at-duration||!Number.isFinite(event.change)||
      chain&&chain!==event.chain||!['price','liquidity','volume24','holders'].includes(event.metric))continue;
   const key=D.poolKey(event),row=current.get(key),follow=watched.has(D.tokenKey(event));
   if(!row||seen.has(key))continue;
   seen.add(key);
   rows.push({event,key,row,follow,priority:(follow?4:0)+(liked.has(event.chain)?2:0)+(event.metric==='liquidity'&&event.change<0?1:0)});
  }
  rows.sort((a,b)=>b.priority-a.priority||b.event.toAt-a.event.toAt);
  return {rows:rows.slice(0,3),total:rows.length,since:at-duration};
 }
 // Feedback changes inbox order only. All unmuted records remain accessible.
 const category=r=>r.type==='material-change'?r.type+'-'+r.metric:r.type==='evidence-change'?r.type+'-'+r.kind:r.type;
 function alerts(rows,adaptive,at=Date.now()){
  const weights=new Map();
  if(adaptive)for(const r of rows){
   if(!r.muted&&D.fresh(r.at,at,30*day)&&['useful','noise'].includes(r.feedback)){
    const k=category(r);
    weights.set(k,(weights.get(k)||0)+(r.feedback==='useful'?1:-1)*Math.pow(.5,(at-r.at)/(7*day)));
   }
  }
  const score=r=>{
   const high=r.type==='alarm'||r.kind==='contract'||/risk|contract|restriction|position/.test(r.type)||r.metric==='liquidity'&&r.change<0;
   return (r.readAt?0:4)+(high?4:0)+Math.max(-2,Math.min(2,weights.get(category(r))||0))-(r.feedback==='noise'?1:0);
  };
  return rows.filter(r=>!r.muted).sort((a,b)=>adaptive?score(b)-score(a)||b.at-a.at:b.at-a.at);
 }
 return {styles,tools,preferences,habits,matchStyle,picks,briefing,alerts};
});
