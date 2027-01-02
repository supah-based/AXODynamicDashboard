/* One market snapshot and one action rail for every project surface. */
(function(D){
 const finite=Number.isFinite,now=Date.now,projects=new Map();
 let source=null,byPool=new Map(),art=new Map(),mode='active',query='',limit=12,order=[],scope;
 const icon=(path,fill=false)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
 const glyph={
  dex:icon('<path d="M3 4l9 4 9-4-1 12-8 5-8-5zM7 10l3 2-2 2-2-2m11-2-3 2 2 2 2-2m-7 2 1 2 1-2"/>'),
  dextools:icon('<path d="m3 6 6-4 12 7-6 4L3 6Zm0 5 12 7 6-4m-18 2 10 6M3 6v10m18-7v6"/>'),
  gmgn:icon('<path d="M4 10V7a3 3 0 0 1 6-1h4a3 3 0 0 1 6 1v3c4 5 0 10-8 10S0 15 4 10Z"/><path d="M7 8v1m10-1v1M6 14q6 4 12 0"/>'),
  matcha:icon('<path d="M3 18V8a3 3 0 0 1 6 0v7m0-7a3 3 0 0 1 6 0v7m0-7a3 3 0 0 1 6 0v10" stroke-width="3.3"/>'),
  copy:icon('<rect x="8" y="8" width="12" height="13" rx="3"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10h2"/>'),
  quick:icon('<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',true),
  star:on=>icon('<path d="m12 2.5 2.9 6.1 6.8.9-4.9 4.7 1.2 6.7-6-3.2-6 3.2 1.2-6.7-4.9-4.7 6.8-.9z"/>',on)
 };
 const tone=v=>finite(v)?v>0?'mq-up':v<0?'mq-down':'':'';
 const chainName=c=>axoChainNames[c]||c||'Unknown';
 const inWatch=p=>axoWatch.some(q=>D.tokenKey(q)===D.tokenKey(p));
 function index(){
  const rows=window.axoDeskSnapshot?.().sample?.rows;
  if(rows===source)return;
  source=rows;byPool=new Map();art=new Map();
  for(const row of rows||[]){
   const p=row.project;
   byPool.set(D.poolKey(p),row);
   if(p.imageUrl||p.bannerUrl)art.set(D.tokenKey(p),p);
  }
 }
 function facts(input,row){
  index();
  const base=axoRowModel(input),p=base.p;
  if(!row?.project||D.poolKey(row.project)!==D.poolKey(p))row=byPool.get(D.poolKey(p));
  const other=row?.project;
  const newer=other&&other.seenAt>0&&other.seenAt<=now()&&other.seenAt>=(base.seen||0);
  const a=art.get(D.tokenKey(p)),project={...p,...(newer?other:{}),id:p.id,
   imageUrl:p.imageUrl||a?.imageUrl,bannerUrl:p.bannerUrl||a?.bannerUrl};
  if(newer)project.priceObservedAt=other.seenAt;
  const risk=typeof axoRiskState==='function'?axoRiskState(project):null;
  const flagged=r=>r?.excluded||['flagged','warning','excluded','blocked'].includes(r?.status);
  const blocked=!!(flagged(row?.risk)||flagged(risk)||row?.execution?.status==='restriction');
  const h=row?.holders&&row.holders.at<=now()&&row.holders.at>(base.h.at||0)&&finite(row.holders.count)?
   {...row.holders,source:row.risk?.source||'Holder check'}:base.h;
  const state=newer&&row.risk?.fresh?row.risk:risk;
  return {p:project,h,row,blocked,riskState:risk,seen:newer?other.seenAt:base.seen,deskObservation:!!newer,
   fresh:newer?row.quality==='current'&&project.observationStatus!=='stale'&&D.fresh(other.seenAt,now(),180000):!!base.fresh,
   risk:blocked?'Risk flag':state?.fresh&&state.status==='screened'?'Screened':state?.fresh?'Partial checks':'Risk unknown',
   riskLabel:state?.label||'Risk coverage incomplete'};
 }
 function conviction({p,seen,fresh,row,blocked}){
  const at=now(),key=D.poolKey(p),book=window.axoDeskSnapshot?.().sample?.signals;
  if(!fresh||blocked||!p.address||!p.pair||!p.provider||!row||row.quality!=='current'||row.promoted||
     row.project.seenAt!==seen||row.project.provider!==p.provider||!D.fresh(seen,at,180000))return null;
  const valid=s=>s&&s.observedAt===seen&&s.provider===p.provider&&finite(s.expiresAt)&&s.expiresAt>at&&
   finite(s.conviction)&&s.conviction>=0&&s.conviction<=100;
  const live=book?.live?.find(s=>s.key===key);
  if(live){
   if(D.poolKey(live)!==key||!valid(live)||!D.fresh(book.lastScan,at,180000))return null;
   return {value:live.conviction,until:Math.min(live.expiresAt,book.lastScan+180000,seen+180000),
    label:'Live setup · '+(book.patterns?.[live.pattern]||'Current signal')};
  }
  return valid(row.entry)?{value:row.entry.conviction,until:Math.min(row.entry.expiresAt,seen+180000),label:'Entry checks · no live signal'}:null;
 }
 function remember(p,blocked){
  const k=D.poolKey(p);
  projects.delete(k);projects.set(k,{p,blocked});
  if(projects.size>3500)projects.delete(projects.keys().next().value);
  return esc(k);
 }
 function rail(p,blocked){
  const links=AxoProjectLinks.project(p),k=remember(p,blocked),sym=p.symbol||p.name||'project';
  const attr=t=>' title="'+esc(t)+'" aria-label="'+esc(t)+'"';
  const link=(name,label)=>{
   const href=links[name],base=' class="mq-icon mq-'+name+'" data-mq-service="'+name+'"';
   return href?'<a'+base+attr(label+' · '+sym+' on '+chainName(p.chain))+' href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" data-pc-external="'+name+'">'+glyph[name]+'</a>':
    '<button type="button"'+base+attr(label+' · no verified '+(name==='dextools'||name==='dex'?'pool':'token')+' link on '+chainName(p.chain))+' aria-disabled="true">'+glyph[name]+'</button>';
  };
  const supported=D.CHAIN_IDS.includes(p.chain)&&(p.chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:/^0x[0-9a-f]{40}$/i).test(p.address||'');
  const msg=blocked?'Quick Trade unavailable · risk flag':supported?'Quick Trade · buy or sell '+sym+' with wallet review':'Quick Trade · unsupported network or missing contract';
  return '<div class="mq-rail" role="group" aria-label="Project actions">'+link('dex','DEX Screener')+link('dextools','DEXTools')+link('gmgn','GMGN')+link('matcha','Matcha')+
   '<button type="button" class="mq-icon" data-mq-copy="'+k+'"'+attr('Copy contract · '+(p.address||'Unavailable'))+(p.address?'':' disabled')+'>'+glyph.copy+'</button>'+
   '<button type="button" class="mq-icon mq-quick" data-mq-trade="'+k+'"'+attr(msg)+(supported&&!blocked?'':' aria-disabled="true"')+'>'+glyph.quick+'<span>Trade</span></button></div>';
 }
 function tools(input){
  const {p,blocked}=facts(input);
  return rail(p,blocked);
 }
 function spark(p,row){
  const points=(row?.points||[]).filter(t=>t?.length===2&&finite(t[0])&&finite(t[1])&&t[1]>0&&t[0]<=now()&&now()-t[0]<=3600000);
  if(points.length<2||row.project.provider!==p.provider){
   const candles=axoListTrend(p);
   return candles.includes('<svg')?'<span class="mq-spark mq-hour">'+candles+'</span>':'';
  }
  const min=points[0][0],span=points.at(-1)[0]-min;
  if(span<=0)return '';
  const prices=points.map(t=>t[1]),lo=Math.min(...prices),hi=Math.max(...prices);
  const path=points.map(([t,v],i)=>(i&&t-points[i-1][0]<=300000?'L':'M')+
   (2+86*(t-min)/span).toFixed(1)+' '+(hi===lo?13:24-22*(v-lo)/(hi-lo)).toFixed(1)).join('');
  if(!path.includes('L'))return '';
  return '<span class="mq-spark '+tone(prices.at(-1)-prices[0])+'"><svg viewBox="0 0 90 26" role="img" aria-label="USD price · sampled over '+Math.round(span/60000)+' minutes"><path d="'+path+'" stroke="currentColor" stroke-width="1.7" fill="none"/></svg></span>';
 }
 function card(input,options={}){
  const snapshot=facts(input,options.row);
  const {p,h,row,fresh,seen,blocked,risk,riskLabel}=snapshot;
  const {head=true,open='',extra='',context=''}=options;
  const k=remember(p,blocked),sym=p.symbol||p.name||'Unknown',name=p.name||p.symbol||'Unknown token';
  const a=p.address?watchOverviewArtwork(p):{};
  const img=(url,cls)=>url?'<img class="'+cls+'" src="'+esc(url)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">':'';
  const chain=axoCommonStreams.find(s=>s.chain===p.chain);
  const mark=chain?.icon?'<i class="mq-chain" data-chain-chip="'+esc(p.chain)+'" title="'+esc(chainName(p.chain))+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+chain.icon+'</svg></i>':'';
  const ageAt=typeof p.createdAt==='string'?Date.parse(p.createdAt):p.createdAt;
  const poolAge=ageAt>0&&ageAt<=now()?age(ageAt):'—';
  const identity=esc(chainName(p.chain))+' · '+esc(options.age||'Pool '+poolAge);
  const checked=inWatch(p),price=finite(p.price)&&p.price>=0?axoCardPrice(p.price):'—';
  const label=esc(name+' · '+chainName(p.chain)+' · '+(p.address||'No contract'));
  const opener=open||'data-mq-project="'+k+'"';
  const header='<div class="mq-top">'+(head&&a.kind==='banner'?img(a.artwork,'mq-banner'):'')+
   '<button type="button" class="mq-open" '+opener+' title="'+label+'" aria-label="Open '+label+'">'+
   (head?'<span class="mq-avatar"><b>'+esc(sym.slice(0,2).toUpperCase())+'</b>'+img(a.logo,'mq-logo')+mark+'</span>':'')+
   '<span class="mq-name">'+(head?'<b>'+esc(sym)+(sym.toLowerCase()===name.toLowerCase()?'':' <small>'+esc(name)+'</small>')+'</b>':'')+'<small>'+identity+'</small></span>'+
   '<span class="mq-price"><b>'+esc(price)+'</b>'+spark(p,row)+'</span></button>'+
   (head?'<button class="mq-fav" type="button" '+(options.favorite||'data-mq-fav="'+k+'"')+' aria-pressed="'+checked+'" title="'+(checked?'Remove from Watchlist':'Add to Watchlist')+'" aria-label="'+(checked?'Unwatch ':'Watch ')+label+'">'+glyph.star(checked)+'</button>'+AxoScoreRing.render(snapshot):'')+'</div>';
  const metric=(label,value,cls='',title='')=>{
   const missing=cls==='mq-mc'?'Market cap':cls==='mq-holders'?'Holder count':label;
   return '<span class="'+cls+'" title="'+esc(title||label)+'"'+(value==='—'?' aria-label="'+esc(missing)+' unavailable"':'')+
    '><small>'+esc(label)+'</small><b>'+esc(value)+'</b></span>';
  };
  const movement=[['5m',p.changes?.m5],['1h',p.changes?.h1??p.change1],['6h',p.changes?.h6??p.change6],['24h',p.changes?.h24??p.change24]]
   .map(([label,v])=>metric(label,finite(v)?axoCardPct(v):'—',fresh?tone(v):'',label+' price change')).join('');
  const money=n=>finite(n)&&n>=0?axoCardMoney(n):'—',known=Number.isSafeInteger(h.count)&&h.count>=0;
  const dated=known&&(!h.at||now()-h.at>900000);
  const metrics=metric('Mkt cap',money(p.marketCap),'mq-mc',finite(p.marketCap)?'Circulating market cap · USD':'Market cap unavailable')+metric('Liquidity',money(p.liquidity))+
   metric('Vol 24h',money(p.volume24))+metric('Holders'+(dated?' *':''),known?axoCardCount(h.count):'—','mq-holders',(h.source||'Unknown')+' · '+(h.at?new Date(h.at).toLocaleString():'No date')+(dated?' · dated':''));
  const flow=p.transactions?.m5,valid=n=>Number.isSafeInteger(n)&&n>=0,buys=flow?.buys,sells=flow?.sells;
  const share=valid(buys)&&valid(sells)&&buys+sells>0?Math.round(buys*100/(buys+sells)):null;
  const split='<div class="mq-flow" title="Buy and sell transaction counts · 5 minutes"><small>5m</small><span class="mq-up">B '+(valid(buys)?axoCardCount(buys):'—')+'</span>'+
   '<i'+(share===null?'':' style="--mq-share:'+share+'%" class="mq-split"')+'></i><span class="mq-down">S '+(valid(sells)?axoCardCount(sells):'—')+'</span></div>';
  const stamp=seen&&seen<=now()?(fresh?'':'Dated · ')+age(seen):'Undated';
  const more=options.details===false?'':'<details class="mq-more"><summary>Holder changes &amp; source</summary>'+
   axoListEvidence({...p,holders:h.count,holdersObservedAt:h.at,holderSource:h.source},['holder1','holderDelta','holder7','volume1','trades','poolAge'])+
   '<small>'+esc(name+' · '+(p.provider||'Source unavailable')+' · '+(seen?new Date(seen).toLocaleString():'No market date'))+
   (dated?' · * Dated holders':'')+'</small><small>'+esc(p.address||'No contract')+'</small></details>';
  return '<div class="mq" data-mq-id="'+k+'" data-pc-key="market-snapshot">'+header+
   '<div class="mq-values mq-changes">'+movement+'</div><div class="mq-values">'+metrics+'</div>'+split+
   '<div class="mq-foot"><span class="'+(blocked?'mq-down':'')+'" title="'+esc(riskLabel)+'">'+esc(risk)+'</span>'+
   '<span>'+esc(context)+'</span><span class="'+(fresh?'mq-fresh':'mq-dated')+'" title="'+esc(p.provider||'No source')+'">'+esc(stamp)+'</span></div>'+
   rail(p,blocked)+more+extra+'</div>';
 }

 // Only summarize projects visible in this grid. One expiry clock retires
 // stale observations in place without moving cards or changing the selection.
 let readoutTimer;
 function readout(rows,signals,book,at,sort){
  clearTimeout(readoutTimer);
  const measured=rows.filter(({project:p})=>D.fresh(p.seenAt,at,180000)&&finite(p.changes?.h1??p.change1));
  const change=p=>p.changes?.h1??p.change1;
  const summary=rows.length+' / '+order.length+' projects';
  const scope='<div class="mq-range" title="'+esc(summary+' · '+sort+' · USD')+'"><b>'+summary+'</b><small>'+esc(sort)+' · USD</small></div>';
  if(!rows.length)return '<div class="mq-caption">'+scope+'</div>';
  const byKey=new Map(measured.map(r=>[D.poolKey(r.project),r]));
  const checked=new Map();
  function candidate(row){
   if(!row)return;
   const p=row.project;
   if(!p.address||!p.pair||!p.provider||!(p.price>0)||!(p.liquidity>=25000)||row.promoted||row.outside)return;
   if(!checked.has(row))checked.set(row,facts(p,row));
   const f=checked.get(row);
   if(f.fresh&&!f.blocked&&f.seen===p.seenAt&&f.p.provider===p.provider)return f;
  }
  // A verified, in-scope signal takes priority over a plain price move.
  let lead,signal,expires=Infinity;
  for(const s of signals){
   const f=candidate(byKey.get(s.key));
   const reading=f&&conviction(f);
   if(!reading||s.observedAt!==f.seen||s.provider!==f.p.provider||reading.until<=at)continue;
   lead=f.p;signal=s;expires=reading.until;break;
  }
  if(!lead){
   const ranked=[...measured].sort((a,b)=>Math.abs(change(b.project))-Math.abs(change(a.project)));
   for(const row of ranked){
    if(!change(row.project))break;
    const f=candidate(row);
    if(f){lead=f.p;break;}
   }
  }
  const moves=measured.map(({project:p})=>({value:change(p),until:p.seenAt+180001}));
  function breadth(time){
   let up=0,down=0,flat=0;
   for(const m of moves)if(m.until>time){
    if(m.value>0)up++;else if(m.value<0)down++;else flat++;
   }
   const missing=rows.length-up-down-flat;
   if(missing===rows.length)return '<span>1h changes unavailable</span>';
   const counts=[up+' up',down+' down',flat&&flat+' flat',missing&&missing+' missing'].filter(Boolean).join(' · ');
   return '<div title="'+esc('1h changes for visible projects · '+counts)+'"><b>1h</b><span>'+up+' up</span><span>'+down+' down</span>'+
    (flat?'<small>'+flat+' flat</small>':'')+(missing?'<small>'+missing+' n/a</small>':'')+'</div>'+
    '<i aria-hidden="true" style="--mq-up:'+100*up/rows.length+'%;--mq-down:'+100*down/rows.length+'%"></i>';
  }
  let focus='<div class="mq-standby"><b>No standout move</b><small>Needs fresh prices and $25k+ liquidity</small></div>';
  if(lead){
   const p=lead,key=D.poolKey(p),value=change(p),sym=p.symbol||p.name||'Token',chain=chainName(p.chain);
   const label=signal?book.patterns?.[signal.pattern]||'Setup':'';
   const note=Math.abs(value)>=100?'Extreme move · watch only':signal?.blockers?.[0]||
    (signal?.stage==='review'?'Check exit costs':'Check risk and liquidity');
   const detail=label?label+' · '+note:note;
   expires=Math.min(expires,p.seenAt+180001);
   focus='<button type="button" class="mq-spot" data-desk-project="'+esc(key)+'" title="'+esc('Open '+sym+' · '+chain+' · '+p.address)+'">'+
    '<span><span><b>'+esc(sym)+'</b><small>'+esc(chain)+'</small><strong class="'+tone(value)+'">'+esc(axoCardPct(value))+' 1h</strong></span>'+
    '<small title="'+esc(detail)+'">'+esc(detail)+'</small></span><b>Inspect ↗</b></button>';
  }
  function tick(time){
   const next=Math.min(expires>time?expires:Infinity,...moves.filter(m=>m.until>time).map(m=>m.until));
   if(finite(next))readoutTimer=setTimeout(()=>{
    const el=document.querySelector('.mq-market .mq-readout');
    if(!el)return;
    const t=now();
    el.querySelector('.mq-breadth').innerHTML=breadth(t);
    if(lead&&t>=expires){
     const slot=el.querySelector('.mq-spot>span');
     if(slot)slot.innerHTML='<b>'+esc(lead.symbol||lead.name||'Token')+'</b><small>Dated · refresh for current evidence</small>';
    }
    tick(t);
   },Math.max(1,next-now()+1));
  }
  tick(at);
  return '<div class="mq-caption mq-readout">'+scope+'<div class="mq-breadth">'+breadth(at)+'</div>'+focus+'</div>';
 }
 let filterOpen=false;
 function view(sample,chain){
  const at=now(),term=query.toLowerCase().trim();
  const nextScope=[chain||'',mode,term].join('|');
  if(scope!==nextScope){limit=12;order=[];scope=nextScope;}
  const signals=D.rankedSignals(sample?.signals,chain,1,at),rank=new Map(signals.map((s,i)=>[s.key,i]));
  const pool=(sample?.rows||[]).filter(r=>(!chain||r.project.chain===chain)&&!r.risk?.excluded&&
   r.execution?.status!=='restriction'&&axoSuggestedProject(r.project)&&(!term||
    [r.project.symbol,r.project.name,r.project.address,r.project.pair].some(v=>v?.toLowerCase().includes(term))));
  const rows=[...D.currentSample(pool,at).values()].filter(({project:p})=>
   mode==='following'?inWatch(p):mode==='new'?D.fresh(p.createdAt,at,86400000):mode==='movers'?finite(p.change1)&&p.change1>0:true);
  const rating=r=>mode==='new'?r.project.createdAt:mode==='movers'?r.project.change1:r.project.volume5||0;
  const recent=r=>Number(D.fresh(r.project.seenAt,at,180000));
  rows.sort((a,b)=>recent(b)-recent(a)||(mode==='active'?(rank.get(D.poolKey(a.project))??1e6)-(rank.get(D.poolKey(b.project))??1e6):0)||rating(b)-rating(a));
  // Give each network one current representative before filling the remaining slots by activity.
  if(mode==='active'&&!chain&&!term){
   const first=new Set(D.CHAIN_IDS.map(c=>rows.find(r=>r.project.chain===c&&recent(r))).filter(Boolean));
   rows.sort((a,b)=>Number(first.has(b))-Number(first.has(a)));
  }
  // Stable slots while the quote numbers update. Only explicit filters or refresh re-rank the visible set.
  const rowById=new Map(rows.map(r=>[D.poolKey(r.project),r]));
  const stayed=order.filter(k=>rowById.has(k)),keep=new Set(stayed);
  order=[...stayed,...[...rowById.keys()].filter(k=>!keep.has(k))];
  const shown=order.slice(0,limit);
  const filters=[['active','Active'],['new','New 24h'],['movers','Gainers'],['following','Watching']];
  return '<section class="mq-market" aria-label="Project markets">'+
   '<div class="mq-controls"><div class="mq-filters">'+filters.map(([id,label])=>'<button type="button" data-mq-mode="'+id+'" aria-pressed="'+(id===mode)+'">'+label+'</button>').join('')+'</div>'+
   '<button type="button" data-mq-filter-toggle aria-label="Filter this list or refresh prices" aria-expanded="'+(filterOpen||!!query)+'"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5h18M6 12h12m-9 7h6"/></svg></button>'+
   '<input type="search" data-mq-search aria-label="Filter projects in this list" placeholder="Filter this list" value="'+esc(query)+'">'+
   '<button type="button" data-signal-refresh data-mq-sort title="Refresh data and re-rank projects">Refresh ↻</button></div>'+
   readout(shown.map(k=>rowById.get(k)),signals,sample?.signals,at,mode==='new'?'Newest pools':mode==='movers'?'1h price change':mode==='active'?(!chain&&!term?'Chain leads, then activity':'Setups, then 5m volume'):'Watchlist in sample')+
   (shown.length?'<div class="mq-grid">'+shown.map(k=>{
    const row=rowById.get(k),s=signals[rank.get(k)];
    const ctx=s?sample.signals.patterns?.[s.pattern]||'Setup':row.promoted?'Promoted':row.activity?.pace>0?row.activity.pace.toFixed(1)+'× pace':'';
    return card(row.project,{row,context:ctx});
   }).join('')+'</div>':'<div class="mq-message">No matches in this view. <button type="button" data-mq-lookup>Search all projects</button> or check <button data-desk-page="pools">All pools</button>.</div>')+
   (order.length>limit?'<div class="mq-controls"><button data-mq-more>Show '+Math.min(12,order.length-limit)+' more</button></div>':'')+'</section>';
 }
 function repaint(){window.axoDeskShowPage('markets');}
 document.addEventListener('input',e=>{
  if(!e.target.matches('[data-mq-search]')||e.isComposing)return;
  query=e.target.value;
  const pos=e.target.selectionStart;
  repaint();
  const box=document.querySelector('[data-mq-search]');
  box?.focus({preventScroll:true});box?.setSelectionRange(pos,pos);
 });
 document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  const d=btn.dataset;
  if(d.mqService&&btn.getAttribute("aria-disabled")==="true"){toast(btn.title);return;}
  if('mqFilterToggle'in d){
   filterOpen=btn.getAttribute('aria-expanded')!=='true';
   if(!filterOpen)query='';
   repaint();
   document.querySelector(filterOpen?'[data-mq-search]':'[data-mq-filter-toggle]')?.focus({preventScroll:true});
   return;
  }
  if('mqLookup'in d){window.dispatchEvent(new CustomEvent('axo:find-contract',{detail:query.trim()}));return;}
  if('mqSort'in d){order=[];return;}
  if('mqMode'in d){mode=d.mqMode;repaint();return;}
  if('mqMore'in d){limit+=12;repaint();return;}
  const key=d.mqProject||d.mqCopy||d.mqTrade||d.mqFav;
  if(!key)return;
  const record=projects.get(key);
  if(!record||D.poolKey(record.p)!==key){toast('Project data expired. Refresh first.');return;}
  const {p,blocked}=facts(record.p);
  if(d.mqCopy){
   if(!navigator.clipboard)return toast('Clipboard unavailable');
   void navigator.clipboard.writeText(p.address).then(()=>toast('Contract copied'),()=>toast('Clipboard unavailable'));
  }else if(d.mqProject)axoOpenProjectStream(p);
  else if(d.mqTrade){
   if(blocked||record.blocked||btn.getAttribute('aria-disabled')==='true')return toast(btn.title);
   axoTradeModal(p,{side:'buy'});
  }else if(d.mqFav){
   const removing=inWatch(p);
   axoWatch=removing?axoWatch.filter(w=>D.tokenKey(w)!==D.tokenKey(p)):[...axoWatch,p].slice(-30);
   axoWatchSave();$('axoWatchButton').textContent='Watchlist · '+axoWatch.length;
   if(!removing)axoLoadProject(p);
   render(true);toast((p.symbol||p.name)+(removing?' removed from Watchlist':' added to Watchlist'));
   if(document.querySelector('[data-active-desk="markets"]'))repaint();
  }
 });
 // Keep source-specific navigation and secondary controls. Resolve rows by identity after filtering and sorting.
 function decorate(html,fn){
  if(!html)return html;
  const t=document.createElement('template');t.innerHTML=html;fn(t.content);return t.innerHTML;
 }
 function original(button){
  if(!button)return '';
  return [...button.attributes].filter(a=>a.name.startsWith('data-')||a.name==='disabled'||a.name==='aria-description')
   .map(a=>a.name+'="'+esc(a.value)+'"').join(' ');
 }
 function replaceRow(el,p,open,options={}){
  if(!el||!p||!open)return;
  const cue=el.querySelector('.discovery-cues')?.textContent;
  const after=[...el.querySelectorAll('[data-watch-overview-source],.apr-foot,.apr-evidence')];
  el.classList.add('mq-host');
  el.replaceChildren();
  el.insertAdjacentHTML('afterbegin',card(p,{open:original(open),context:cue||'',...options}));
  for(const node of after)el.append(node);
 }
 const watch=watchOverviewMarkup;
 watchOverviewMarkup=function(...args){
  return decorate(watch(...args),root=>{
   for(const el of root.querySelectorAll('[data-watch-overview-row]')){
    const p=axoWatch.find(w=>watchIdentity(w)===el.dataset.watchOverviewRow);
    replaceRow(el,p,el.querySelector('.watch-row-open'),{favorite:original(el.querySelector('[data-watch-stream-remove]'))});
   }
  });
 };
 const discover=axoDiscoveryRows;
 axoDiscoveryRows=function(list,...args){
  return decorate(discover(list,...args),root=>{
   for(const el of root.querySelectorAll('.discovery-token-row')){
    const p=axoProjectMap.get('project-'+el.dataset.projectRow);
    if(p&&list.some(x=>D.poolKey(x)===D.poolKey(p)))replaceRow(el,p,el.querySelector('.discovery-row-open'));
   }
  });
 };
 const compact=lpCompactRow;
 lpCompactRow=function(p,...args){
  return decorate(compact(p,...args),root=>{
   const el=root.querySelector('.lp-compact-row'),a=lpAgeEvidence(p);
   replaceRow(el,p,el?.querySelector('.lp-compact-open'),{age:a.basis+' '+a.text,favorite:original(el.querySelector('[data-lp-watch]')),context:p.phase||p.platformName});
  });
 };
 function adaptRow(renderer){
  return function(p,...args){
   return decorate(renderer(p,...args),root=>{
   const el=root.querySelector('.axo-project-row'),open=el?.querySelector('.apr-open');
   if(!el||!open)return;
   el.classList.add('mq-host');
   el.querySelectorAll(':scope > :is(.watch-row-artwork,.watch-row-shade,.apr-head,.apr-metrics,.axo-list-evidence,.axo-list-chart,.axo-list-chart-empty,.axo-momentum)').forEach(n=>n.remove());
   el.insertAdjacentHTML('afterbegin',card(p,{open:original(open)}));
   });
  };
 }
 axoProjectRow=adaptRow(axoProjectRow);
 axoResearchIntakeRow=adaptRow(axoResearchIntakeRow);
 const project=axoProjectCard;
 axoProjectCard=function(p,...args){
  const {p:current}=facts(p);
  return decorate(project({...p,imageUrl:current.imageUrl,bannerUrl:current.bannerUrl},...args),root=>{
   const el=root.querySelector('.pc-card'),top=el?.querySelector('.pc-header');
   if(!top)return;
   el.classList.add('mq-project');
   top.insertAdjacentHTML('afterend',card(p,{head:false}));
   const external=el.querySelector('.pc-external'),info=external?.querySelectorAll('[data-pc-evidence],[data-axo-evidence]');
   if(info?.length)external.replaceChildren(...info);
   else external?.remove();
  });
 };
 window.AxoMarkets={view,card,tools,facts,conviction,projectForScore:key=>projects.get(key)?.p};
 window.axoDeskShowPage('markets');
})(AxoTradingDesk);
