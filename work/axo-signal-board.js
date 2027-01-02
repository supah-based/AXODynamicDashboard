/* Render the same timestamped research and outcome summaries on home and pool review. */
function axoSignalBoard({rowFor,money,pct,tone,share,stamp,asOf,chainMark,watchLabel}){
 const Desk=AxoTradingDesk;
 const factors={trend:['Price & trend',15],pace:['Turnover pace',15],participation:['Trade activity',10],depth:['Liquidity',15],
  confirmation:['Persistence',10],screening:['Core checks',15],onchain:['On-chain identity',10],exit:['Exit evidence',10]};
 const name=p=>esc(p.symbol||p.name||'Token');
 const rateText=s=>s.rate===null?'Gathering data':(s.rate*100).toFixed(1)+'%';
 const expires=(book,s)=>' data-signal-until="'+Math.min(book.lastScan+180000,s.expiresAt)+'"';
 const volumePace=a=>Number.isFinite(a.pace)?a.pace.toFixed(1)+'×':'—';
 const price=p=>esc(axoCardPrice(p));
 const ref=p=>' data-desk-ref="'+esc(p.chain)+'" data-desk-address="'+esc(p.address)+'" data-desk-pool="'+esc(p.pair)+'"';
 const moment=t=>'<time datetime="'+new Date(t).toISOString()+'" title="'+esc(asOf(t))+'">'+esc(stamp(t))+'</time>';
 const label=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
 const formatChange=v=>'<span class="'+tone(v)+'">'+pct(v)+'</span>';
 function coin(p){
  const initials=esc([...String(p.symbol||p.name||'?')].slice(0,2).join(''));
  const icon=initials+(p.imageUrl?'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(p.imageUrl)+'" alt="">':'');
  return '<span class="sb-coin" aria-hidden="true" data-scope-chain="'+esc(p.chain)+'">'+icon+'<i>'+chainMark(p.chain)+'</i></span>';
 }
 function tabs(page){
  const main=[...(window.AxoMarkets?[['markets','Markets']]:[]),['setups','Setups'],
   ...(window.AxoMarkets?[['positions','Positions'],...(window.AxoForYou?[['personal','For you']]:[])]:[])];
  const extra=[['pools','All pools'],['results','Paper results'],['today','AXO Today'],['alpha','Community Alpha'],
   ['radar','Alpha Radar'],...(page==='scout'?[['scout','Scout profile']]:[]),['hatchery','Hatchery'],['pet','AXO Pet'],['arena','Arena'],['raids','AXO Raids']];
  const tab=([key,title],secondary)=>'<button type="button" data-desk-page="'+key+'"'+(secondary?' data-extra-tab':'')+
   ' aria-pressed="'+(page===key)+'">'+title+(key==='positions'?window.AxoPositions?.badge()||'':'')+'</button>';
  const selected=extra.find(([key])=>key===page);
  return '<div class="sb-tabs" role="group" aria-label="Trading Desk view">'+
   main.map(item=>tab(item,false)).join('')+(selected?tab(selected,false):'')+
   '<button type="button" data-more-views aria-label="More Trading Desk views" aria-expanded="false">More <span aria-hidden="true">⌄</span></button>'+
   extra.filter(item=>item!==selected).map(item=>tab(item,true)).join('')+'</div>';
 }
 function pager(ranked,current){
  if(ranked.length<2)return '';
  const index=ranked.indexOf(current);
  const arrow=(step,title,d)=>'<button type="button" data-cycle-signal="'+step+'" aria-label="'+title+'" title="'+title+'">'+
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg></button>';
  return '<div class="sb-pager" role="group" aria-label="Ranked setups">'+arrow(-1,'Previous setup','M15 5l-7 7 7 7')+
   '<span aria-live="polite">'+(index+1)+' / '+ranked.length+'</span>'+arrow(1,'Next setup','M9 5l7 7-7 7')+'</div>';
 }
 function toolbar(book,hours,title,controls=''){
  const timing=book.lastScan?'Scanned '+moment(book.lastScan):'First scan pending';
  return '<div class="sb-toolbar"><strong>'+title+'</strong>'+controls+'<small>'+timing+'</small><div class="sb-tabs" aria-label="Outcome window" role="group">'+
   book.horizons.map(h=>'<button type="button" data-outcome-window="'+h+'" aria-pressed="'+(hours===h)+'">'+h+'h</button>').join('')+
   '</div><button type="button" class="btn" data-signal-refresh>Refresh</button></div>';
 }
 function scorePair(book,s,hours){
  const stats=s.stats[hours],collecting=stats.rate===null;
  const history=collecting?'<small>'+stats.resolved+' measured · '+stats.pending+' pending</small>':
   '<small>'+stats.wins+'/'+stats.resolved+' positive · '+stats.missing+' missing</small>';
  const range=collecting?(stats.resolved<book.minimum.resolved?'Minimum '+book.minimum.resolved+' results':stats.assets<book.minimum.assets?'Need more tokens':stats.days<book.minimum.days?'Need a longer history':'Low outcome coverage'):'95% interval '+stats.interval.map(share).join(' – ');
  return '<div class="sb-scores"><div class="sb-conviction"><div class="sb-ring" style="--score:'+s.conviction+'%"><b>'+s.conviction+'</b></div>'+
   '<div><strong>Conviction</strong><small>Evidence / 100</small></div></div>'+
   '<div class="sb-profit"><strong>'+hours+'h profit rate</strong><b class="'+(collecting?'sb-building':'')+'">'+rateText(stats)+'</b>'+history+
   '<small>'+range+'</small>'+(collecting&&stats.resolved<book.minimum.resolved?
    '<progress aria-label="Measured outcomes toward minimum" value="'+stats.resolved+'" max="'+book.minimum.resolved+'"></progress>':'')+'</div></div>';
 }
 // Use discrete, zero-centred returns when we do not have a continuous price series.
 function changes(p){
  const entries=[['5m',p.changes?.m5],['1h',p.change1],['24h',p.change24]];
  const scale=Math.max(...entries.map(([,v])=>Number.isFinite(v)?Math.abs(v):0))||1;
  return '<div class="sb-moves" role="group" aria-label="Price change by window">'+entries.map(([key,v])=>{
   const valid=Number.isFinite(v),width=valid?Math.abs(v)/scale*50:0;
   return '<div><span>'+key+'</span><i aria-hidden="true"><b class="'+tone(v)+'" style="'+(v<0?'right':'left')+':50%;width:'+width+'%"></b></i>'+
    (valid?formatChange(v):'<span>—</span>')+'</div>';
  }).join('')+'</div>';
 }
 function chart(points){
  if(points.length<3)return '';
  const values=points.map(point=>point[1]),low=Math.min(...values),high=Math.max(...values);
  const from=points[0][0],to=points.at(-1)[0],minutes=Math.round((to-from)/60000);
  if(!minutes||points.some(([at],i)=>i&&at-points[i-1][0]>600000))return '';
  const line=points.map(([t,v])=>(3+234*(t-from)/(to-from)).toFixed(1)+','+(high===low?27:50-46*(v-low)/(high-low)).toFixed(1)).join(' ');
  return '<figure class="sb-chart '+tone(values.at(-1)-values[0])+'"><svg viewBox="0 0 240 54" preserveAspectRatio="none" role="img" aria-label="Sampled price from '+price(values[0])+' to '+price(values.at(-1))+'">'+
   '<polygon points="3,54 '+line+' 237,54" fill="currentColor" opacity=".09"/><polyline points="'+line+'" stroke="currentColor" stroke-width="2" fill="none" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>'+
   '<figcaption>'+minutes+'m · '+points.length+' pool readings</figcaption></figure>';
 }
 function evidence(book,s,hours){
  const stats=s.stats[hours],minimum=book.minimum;
  const checklist=Object.entries(factors).map(([key,[title,max]])=>'<li><span>'+title+'</span><meter min="0" max="'+max+'" value="'+s.factors[key]+'"></meter><b>'+s.factors[key]+'/'+max+'</b></li>').join('');
  const cap=s.ceiling<100?' The current checks cap conviction at '+s.ceiling+'.':'';
  const model='The profit rate uses '+esc(axoChainNames[s.chain])+' '+esc(book.patterns[s.pattern])+' signals scored '+s.band+' at issue. '+
   stats.resolved+' measured, '+stats.assets+' tokens, '+stats.days+' days between first and last call. '+
   'Requires '+minimum.resolved+' outcomes, '+minimum.assets+' tokens, '+minimum.days+' days and '+share(minimum.coverage)+' coverage.';
  const proof=s.rpc?esc(s.rpc.provider)+' · '+esc(s.rpc.kind==='mint'?'slot':'block')+' '+s.rpc.height.toLocaleString()+' · '+moment(s.rpc.at):'Awaiting an on-chain reading';
  const tech=s.technical?'Hourly trend '+esc(s.technical.trend)+' · RSI '+s.technical.rsi.toFixed(1)+' · ATR '+pct(s.technical.atrPct)+' · '+moment(s.technical.at):'Hourly trend unconfirmed';
  const route=s.route?esc(s.route.source||'Provider')+' · '+esc(s.route.kind)+' · '+moment(s.route.at):'Entry and exit unconfirmed';
  return '<details class="sb-method" data-signal-detail><summary>Score breakdown &amp; sources</summary><ul>'+checklist+'</ul>'+
   '<p>Conviction measures evidence strength.'+cap+' '+(stats.penalty?'Ranking reduced by '+stats.penalty+' points for '+(stats.penalty===8?'missing outcomes.':'weak results.'):'')+'</p>'+
   '<p>At issue '+moment(s.issuedAt)+' · '+s.initialConviction+'/100 · '+price(s.reference)+'. '+model+'</p><p>'+proof+'<br>'+tech+'<br>'+route+'</p>'+
   (s.blockers.length?'<p><b>Before review</b> · '+s.blockers.map(esc).join(' · ')+'</p>':'')+'</details>';
 }
 function compareButton(key){
  return '<button type="button" class="btn ax-add" data-ax-pick="'+esc(key)+'" aria-label="Add to comparison" aria-pressed="false">'+
   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h8v14H3zM15 5h6v5M15 17h6m-3-3v6"/></svg><span>Compare</span></button>';
 }
 function address(p,key){
  return '<button type="button" class="ax-copy" data-ax-copy="'+esc(key)+'" aria-label="Copy '+esc(axoChainNames[p.chain])+' contract" title="'+esc(p.address)+'">'+
   '<span>'+esc(p.address.slice(0,5)+'…'+p.address.slice(-4))+'</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'+
   '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4q-1 0-1-2V5q0-2 2-2h10q1 0 1 2"/></svg></button>';
 }
 function checks(s){
  const marks=[['Core checks',s.factors.screening?'Screened':'Pending'],['On-chain ID',s.factors.onchain?'Observed':'Pending'],
   ['Exit',s.factors.exit?(s.route?.kind==='simulation'?'Simulated':'Quoted'):'Unconfirmed']];
  return '<div class="ax-proof">'+marks.map(([label,status])=>
   '<span class="'+(['Pending','Unconfirmed'].includes(status)?'unknown':'seen')+'">'+label+' <b>'+status+'</b></span>').join('')+'</div>';
 }
 function setup(book,s,hours){
  const row=rowFor(s.key),p=row.project,a=row.activity;
  const projectId='desk:'+s.key;
  axoProjectMap.set('project-'+projectId,{...p,id:projectId});
  const lead=s.pattern==='early'?money(p.volume5)+' volume in 5m':volumePace(a)+' the previous 55m pace';
  const extreme=p.change1>=100;
  const next=extreme?'Extreme 1h move · verify pool history':s.blockers[0]||'Review route costs at your size';
  return '<section class="sb-lead" data-signal-lead="'+esc(s.key)+'" data-stage="'+s.stage+'"'+expires(book,s)+ref(p)+'>'+
   '<div class="sb-profile"><div class="sb-kicker"><span>'+esc(book.patterns[s.pattern])+'</span><b>'+(extreme?'Outlier · watch only':s.stage==='review'?'Ready for review':'Watch only')+'</b>'+
    '<small>'+esc(s.provider)+' · '+moment(s.observedAt)+'</small></div>'+
   '<div class="sb-title">'+coin(p)+'<div><h3>'+name(p)+'</h3><small>'+esc(axoChainNames[p.chain])+' · '+esc(p.dex||p.name)+'</small></div>'+address(p,s.key)+
    '<div class="sb-quote"><b>'+price(p.price)+'</b><small>'+formatChange(p.change1)+' 1h · '+money(p.liquidity)+' liq.</small></div></div>'+
   '<div class="sb-data"><div class="sb-flow"><strong>'+esc(lead)+'</strong><div class="sb-split" aria-hidden="true"><i style="width:'+share(s.buyShare)+'"></i></div>'+
    '<div><span>'+share(s.buyShare)+' buys</span><span>'+a.trades5.toLocaleString()+' trades · 5m</span></div></div>'+(chart(s.points)||changes(p))+'</div></div>'+
   checks(s)+
   '<div class="sb-grade">'+scorePair(book,s,hours)+'<small>Past '+esc(axoChainNames[p.chain])+' setups · '+s.band+' at issue · modeled costs</small></div>'+
   '<dl class="sb-plan">'+label('Paper P&amp;L · '+moment(s.issuedAt),formatChange(s.netNow)+' <small>from '+price(s.reference)+'</small>')+
    label('Break-even',price(s.breakEven)+' <small>· '+book.costBps+' bps / side</small>')+
    label('Breaks below',price(s.floor)+' <small>or '+money(s.liquidityFloor)+' liquidity</small>')+
    label('Next check',esc(next))+'</dl>'+
   '<div class="sb-actions"><button type="button" class="btn sb-primary" data-desk-inspect="'+esc(s.key)+'">Review evidence</button>'+
    '<button type="button" class="btn" data-desk-project="'+esc(s.key)+'">Chart ↗</button>'+
    '<button type="button" class="btn" data-watch="'+esc(projectId)+'">'+watchLabel(p)+'</button>'+
    '<button type="button" class="btn" data-pc-alert="'+esc(projectId)+'">Set alert</button>'+compareButton(s.key)+'</div>'+
   '<div class="sx-inline"><button type="button" data-sx-watch="'+esc(s.key)+'">Monitor setup</button><button type="button" data-sx-plan="'+esc(s.key)+'">Build paper plan ↗</button></div>'+
   (window.AxoMarkets?.tools(p)||'')+evidence(book,s,hours)+'</section>';
 }
 function option(book,s,hours,active){
  const row=rowFor(s.key),p=row.project,stats=s.stats[hours];
  return '<button class="sb-pick" type="button" data-select-signal="'+esc(s.key)+'" aria-pressed="'+(s.key===active)+'"'+expires(book,s)+ref(p)+'>'+
   '<span>'+coin(p)+'<span><b>'+name(p)+'</b><small>'+esc(axoChainNames[p.chain])+'</small></span></span>'+
   '<span>'+esc(book.patterns[s.pattern])+'<small>'+(s.stage==='review'?'Review':'Watch only')+'</small></span>'+
   '<span>'+formatChange(p.change1)+'<small>1h</small></span>'+
   '<span>'+volumePace(row.activity)+'<small>5m pace</small></span>'+
   '<span>'+money(p.liquidity)+'<small>Liquidity</small></span>'+
   '<span class="sb-points"><b>'+s.conviction+'</b><small>Conviction</small></span>'+
   '<span><b>'+(stats.rate===null?'—':rateText(stats))+'</b><small>'+hours+'h profit rate</small></span></button>';
 }
 function method(book){
  return '<details class="sb-method" data-signal-rules><summary>How AXO tracks setups</summary>'+
   '<p>Up to '+book.capacity.toLocaleString()+' watches from 30 days. Each token gets one starting price per six hours plus a '+book.graceMinutes+'m window. The scan requires a fresh price rise over 5m and 1h, both trade directions, at least 8 trades in 5m, $5k hourly volume and $25k liquidity. Flagged or promoted pools are excluded.</p>'+
   '<p>Momentum needs 1.5× the previous 55m volume rate. Dip recovery requires a 15% daily drop, a 1% hourly bounce and at least 1× pace. Steady climb requires a 1% hourly rise, $10k hourly volume, 55% buys and 0.8× pace. Opening activity uses 5–60 minute pools with $50k liquidity, $2k 5m volume, 20 trades, 5 sells and 55% buys.</p>'+
   '<p>A watch drops from the shortlist below its starting hourly open (5m for opening activity), after a 25% liquidity drop or when its conditions fade. The record stays. The first comparable price from the same pool and source within '+book.graceMinutes+'m after the chosen horizon measures the outcome, even after a broken setup. Missing readings count separately.</p>'+
   '<p>Paper returns model '+book.costBps+' basis points per side for fees and slippage. Gas, token taxes, actual fills and sellability can change results. BTC comparisons use gross price moves. The 95% Wilson interval describes past positive outcomes. Market events may be correlated. Conviction measures evidence, and future returns remain uncertain.</p>'+
   '<p>A group with at least '+book.minimum.resolved+' outcomes across '+book.minimum.assets+' tokens spanning '+book.minimum.days+' days loses 8 ranking points below '+share(book.minimum.coverage)+' coverage, or 12 when fewer than half finished positive and the median was negative. The displayed evidence score stays independent of that ranking.</p></details>';
 }
 function results(book,chain,hours){
  const group=book.breakdown.find(row=>row.chain===chain),stats=group.stats[hours];
  const penalties=book.adjustments.filter(r=>r.hours===hours&&(!chain||r.chain===chain));
  const size=stats.resolved+stats.pending+stats.missing;
  const entries=group.recent.map(c=>{
   const outcome=c.results[hours],result=outcome?(outcome.missing?'Missing':formatChange(outcome.net)):'Pending';
   return '<button type="button" class="sb-log" data-signal-history="'+esc(Desk.poolKey(c))+'">'+
    '<span><b>'+name(c)+'</b><small>'+esc(axoChainNames[c.chain])+' · '+moment(c.issuedAt)+'</small></span>'+
    '<span>'+esc(book.patterns[c.pattern])+'<small>'+c.conviction+'/100 at issue'+(c.brokenAt?' · broke level':'')+'</small></span>'+
    '<span>'+price(c.price)+'<small>First price</small></span><span><b>'+result+'</b><small>'+(outcome?.price?price(outcome.price):hours+'h')+'</small></span></button>';
  }).join('');
  const distribution=size?'<div class="sb-outcomes" aria-hidden="true">'+['wins','losses','flat','pending','missing'].map(k=>'<i data-outcome="'+k+'" style="width:'+(100*stats[k]/size)+'%"></i>').join('')+'</div>':'';
  const summary=rateText(stats);
  return '<div class="sb-history"><dl class="sb-plan">'+label('Positive after costs',summary)+label('Median paper return',formatChange(stats.median))+
   label('Median vs BTC · '+stats.benchmarked+' pairs',Number.isFinite(stats.btcExcess)?stats.btcExcess.toFixed(1)+' pp':'—')+
   label('Measured / total',stats.resolved+' / '+size)+'</dl>'+distribution+
   '<div class="sb-legend"><span class="gain">'+stats.wins+' positive</span><span class="loss">'+stats.losses+' negative</span><span>'+stats.flat+' flat</span><span>'+stats.pending+' pending</span><span>'+stats.missing+' missing</span></div>'+
   '<p>'+esc(stats.interval?'95% interval '+stats.interval.map(share).join(' – '):'Rate needs '+book.minimum.resolved+' outcomes, '+book.minimum.assets+' tokens, '+book.minimum.days+' days and '+share(book.minimum.coverage)+' coverage.')+
   ' · '+book.costBps+' bps assumed cost per side</p></div>'+
   (penalties.length?'<section class="sb-adjustments"><h3>Ranking adjustments</h3>'+penalties.map(r=>'<p>'+esc(axoChainNames[r.chain]+' · '+book.patterns[r.pattern]+' · '+r.band)+' · −'+r.penalty+' points · '+(r.penalty===8?share(r.coverage)+' coverage':pct(r.median)+' median return')+'</p>').join('')+'</section>':'')+
   (entries?'<h3 class="sb-list-heading">Latest watches <small>30-day history · open a chart to investigate</small></h3>'+entries:
    '<p class="sb-quiet">The record begins with the first qualifying setup in this scope.</p>');
 }
 function crewProject(feed,p,now){
  return feed?.projects?.find(q=>q.chain===p.chain&&Desk.tokenKey(q)===Desk.tokenKey(p)
   &&feed.status==='available'&&Desk.fresh(feed.at,now,900000));
 }
 function hatchery(sample,now){
  const feed=sample.hatchery,epoch=feed?.epoch;
  const fresh=feed?.status==='available'&&Desk.fresh(feed.at,now,900000);
  const scope=AxoHatcheryScout.scope,crew=(feed?.projects||[]).filter(p=>!scope||p.chain===scope);
  const rush='/pet/'+(scope?'?chain='+encodeURIComponent(scope):'')+'#log';
  const live=Desk.rankedSignals(sample.signals,scope,1,now);
  const amount=v=>Number.isSafeInteger(v)?v.toLocaleString():'—';
  const brief=v=>esc((v||'Unknown').replaceAll('_',' ').toLowerCase());
  const date=t=>t?esc(new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})):'—';
  const projects=crew.map(p=>{
   const network=AxoHatcheryNetworks.networks[p.chain]?.name||p.chain;
   const row=sample.rows.find(r=>Desk.tokenKey(r.project)===Desk.tokenKey(p)&&
    (!p.officialPool||r.project.pair.toLowerCase()===p.officialPool.toLowerCase()));
   const alternate=p.market&&Desk.tokenKey(p.market)===Desk.tokenKey(p)&&Desk.fresh(p.market.seenAt,now)&&
    (!p.officialPool||p.market.pair.toLowerCase()===p.officialPool.toLowerCase())?p.market:null;
   const enrolled=row?.quality==='current'&&Desk.fresh(row.project.seenAt,now);
   const pool=enrolled?row.project:alternate||row?.project,key=pool&&Desk.poolKey(pool);
   const matching=live.find(s=>s.key===key);
   const open=fresh&&p.accepting&&p.expiresAt>now&&p.timeRemainingMs!==0;
   const state=!fresh?'Dated snapshot':!p.accepting?'Closed':open?'Until '+date(p.expiresAt):'Confirm window';
   const covered=enrolled||!!alternate;
   const contract=Desk.fresh(p.contract?.at,now,900000)?p.contract:null;
   const symbol=/^(PROJECT|unknown)$/i.test(p.symbol)?contract?.symbol||pool?.symbol||p.symbol:p.symbol;
   const proof=contract?'<small>'+esc(contract.provider||'RPC')+(p.chain==='solana'?' · mint at slot ':' · bytecode at block ')+contract.block.toLocaleString()+' · '+moment(contract.at)+'</small>':'';
   const market=covered?price(pool.price)+' '+formatChange(pool.change1)+' 1h':'No current pool';
   const action=matching?'<button class="btn" type="button" data-crew-setup="'+esc(key)+'">View setup</button>':
    pool&&pool===alternate?'<button class="btn" type="button" data-crew-market="'+esc(key)+'">Open chart</button>':
    pool?'<button class="btn" type="button" data-desk-inspect="'+esc(key)+'">Inspect pool</button>':
    p.officialPool?'<button class="btn" type="button" data-crew-official>Open AXO chart</button>':'';
   const rating=v=>Number.isFinite(v)?v+'/100':'—';
   const heat=fresh&&p.accepting&&p.chain==='robinhood'?'<details data-crew-heat="'+esc(p.address)+'"><summary>Make a heat call</summary>'+
    (window.AxoHatcheryHeat?.markup(p)||'<p>Open the Hatchery stream for heat calls.</p>')+'</details>':'';
   return '<article class="sb-crew-row"'+(pool?ref(pool):'')+'><div class="sb-crew-grid">'+
    '<div class="sb-crew-name">'+coin(pool||{...p,symbol})+'<div><b>'+esc(symbol)+' · '+esc(network)+'</b><small title="'+esc(p.address)+'">'+esc(p.address.slice(0,7)+'…'+p.address.slice(-5))+'</small></div></div>'+
    '<div><small>Crew reviews</small><b>'+amount(p.qualified)+' qualified</b><small>'+(p.remaining==null?'':amount(p.remaining)+' needed · ')+
    '<span '+(open?'data-crew-until="'+Math.min(feed.at+900000,p.expiresAt)+'"':'')+'>'+state+'</span></small></div>'+
    '<div><small>Heat / fidelity</small><b>'+rating(p.heat)+' · '+rating(p.fidelity)+'</b><small>'+(p.ratingAt?'Receipt '+date(p.ratingAt):'No dated rating')+'</small></div>'+
    '<div><small>'+(covered?esc(pool.provider)+' · '+moment(pool.seenAt):esc(network)+' pool')+'</small><b>'+market+'</b><small>'+(covered?(row?.risk.excluded?'Risk flag':money(pool.liquidity)+' liquidity'):'Coverage pending')+'</small></div>'+
    '</div><div class="sb-crew-actions">'+action+'<button type="button" class="btn" data-crew-chain="'+esc(p.chain)+'" data-crew-focus="'+esc(p.address)+'">Project research</button>'+proof+
    (p.accepting&&!open&&fresh?'<small>Hatchery lists this project as accepting. Check eligibility there.</small>':'')+'</div>'+heat+'</article>';
  }).join('');
  const current=fresh&&epoch&&epoch.endsAt>now;
  const status=fresh?'Public queue':feed?'Dated · verify in Hatchery':'Awaiting public feed';
  return '<section class="sb-crew"><div class="sb-toolbar"><strong>Hatchery</strong><small>'+status+(feed?' · '+moment(feed.at):'')+'</small>'+
   '<button class="btn" type="button" data-crew-focus="">Full stream ↗</button><button type="button" class="btn" data-signal-refresh>Refresh</button></div>'+
   '<div class="sb-nest"><div class="sb-nest-art" aria-hidden="true"></div><div class="sb-history"><dl class="sb-plan">'+label('Epoch',esc(epoch?.id||'—')+' <small>'+(current?brief(epoch.status):'check status')+'</small>')+
   label('Crew / verified XP',amount(epoch?.participants)+' / '+amount(epoch?.xp))+
   label('Prize pool',brief(epoch?.poolStatus))+label('Calls scored / filed',amount(feed?.scored)+' / '+amount(feed?.calls))+'</dl>'+
   '<p>Robinhood · '+(feed?'Snapshot '+esc(asOf(feed.at)):'Public queue unavailable')+' · '+(current&&epoch.claimsEnabled===false?'Claims disabled':'Check claims in Hatchery')+'</p>'+
   '<div class="sb-crew-actions"><button class="btn" type="button" data-desk-page="arena">Play AXO Arena</button><a href="'+esc(rush)+'" title="Compare fresh pools in three short rounds" target="_blank" rel="noopener noreferrer">Play Scout Rush ↗</a><button class="btn" type="button" data-desk-page="raids">AXO Raids</button><button type="button" class="btn" data-desk-page="radar">Alpha Radar</button><a href="/pet/#league" target="_blank" rel="noopener">Scout League ↗</a><a href="/hatchery/">Hatchery</a>'+
   '<a href="/hatchery/#feed">Feed a project</a></div></div></div>'+
   '<axo-scout-calls></axo-scout-calls>'+(window.AxoHatcheryHeat?.passport?.()||'')+
   AxoHatcheryScout.form(sample,now)+
   '<h3 class="sb-list-heading">Crew research <small>Heat measures attention. Votes never increase conviction.</small></h3>'+
   (projects||'<p class="sb-quiet">'+(fresh?'No projects in this queue.':'Check again after the next public refresh. You can still visit the full stream.')+'</p>')+'</section>';
 }
 // Descriptive only. When the signal book is quiet, show real trading activity
 // without relaxing its ranking rules or assigning an invented score.
 function turnover(rows,now){
  const ordered=rows.filter(({project:p,risk,execution,promoted})=>{
   const tx=p.transactions?.m5;
   return !promoted&&risk?.status!=='warning'&&execution?.status!=='restriction'&&
    Number.isFinite(p.liquidity)&&p.liquidity>=25000&&Number.isFinite(p.volume5)&&p.volume5>0&&p.price>0&&
    Number.isSafeInteger(tx?.buys)&&tx.buys>0&&Number.isSafeInteger(tx.sells)&&tx.sells>0;
  }).sort((a,b)=>b.project.volume5-a.project.volume5);
  const tiles=[];
  for(const {project:p,risk} of ordered){
   const key=Desk.poolKey(p);
   const {buys,sells}=p.transactions.m5,buy=share(buys/(buys+sells));
   const checked=risk?.status==='screened'&&risk.fresh&&Desk.fresh(risk.observedAt,now);
   tiles.push('<article data-ax-reading="'+p.seenAt+'"'+ref(p)+'><button type="button" class="ax-volume-row" data-desk-inspect="'+esc(key)+'">'+
    '<span class="ax-asset">'+coin(p)+'<span><b>'+name(p)+'</b><small>'+esc(axoChainNames[p.chain])+' · '+moment(p.seenAt)+'</small></span></span>'+
    '<span><b>'+money(p.volume5)+'</b><small>5m vol</small></span>'+
    '<span class="ax-volume-flow"><span>'+buy+' buys</span><span class="sb-split" aria-hidden="true"><i style="width:'+buy+'"></i></span><small>'+(buys+sells).toLocaleString()+' trades</small></span>'+
    '<span>'+formatChange(p.changes?.m5)+'<small>5m</small></span><span>'+formatChange(p.change1)+'<small>1h</small></span>'+
    '<span><b>'+money(p.liquidity)+'</b><small>Liquidity</small></span>'+
    '<span class="ax-review'+(checked?' observed':'')+'">'+(checked?'Screened':'Checks due')+' ↗</span></button>'+compareButton(key)+'</article>');
   if(tiles.length===3)break;
  }
  return tiles.length?'<div class="ax-turnover"><h3>5m volume leaders <small>Activity only · $25k+ liquidity · both sides trading</small></h3>'+tiles.join('')+'</div>':'';
 }
 function render(sample,page,chain,hours,selected,now,marketContext){
  const book=sample.signals;
  if(page==='hatchery')return hatchery(sample,now);
  const status=['write_error','unavailable'].includes(book.storage)?'<p role="status" class="axo-desk-error">History storage unavailable. Recent results may be incomplete.</p>':'';
  if(page==='results')return toolbar(book,hours,'Paper outcomes')+status+results(book,chain,hours)+method(book);
  const ranked=Desk.rankedSignals(book,chain,hours,now);
  const winner=ranked.find(s=>s.key===selected)||ranked[0];
  const stale=!Desk.fresh(book.lastScan,now,180000);
  const header=toolbar(book,hours,ranked.length+' active '+(ranked.length===1?'setup':'setups'),pager(ranked,winner));
  if(!winner){
   const rows=[...Desk.currentSample(sample.rows,now).values()].filter(row=>!chain||row.project.chain===chain);
   const checked=rows.filter(r=>r.risk?.status==='screened'&&r.risk.fresh&&Desk.fresh(r.risk.observedAt,now)).length;
   return header+status+'<section class="sb-empty"><div><h3>'+(stale?'Waiting for a fresh scan':'No setup clears the screen yet')+'</h3>'+
    '<p>'+rows.length+' current pools · '+checked+' with core checks. Watching for price strength and sustained activity.</p></div>'+
    '<button type="button" class="btn sb-primary" data-desk-page="pools">Explore all pools</button></section>'+turnover(rows,now)+
    (rows.length?'<h3 class="sb-list-heading">Market pulse <small>All current pools in this scope</small></h3>'+marketContext(rows):'')+method(book);
  }
  const picks=ranked.length>1?'<section class="ax-ranked"><h3 class="sb-list-heading">Ranked setups <small><kbd>J</kbd> <kbd>K</kbd> to cycle</small></h3>'+
   '<div class="sb-picks">'+ranked.map(s=>option(book,s,hours,winner.key)).join('')+'</div></section>':'';
  const crew=crewProject(sample.hatchery,winner,now);
  return header+status+'<div class="ax-setups">'+setup(book,winner,hours)+picks+'</div>'+
   (crew?'<button type="button" class="sb-chain-link" data-crew-chain="'+esc(crew.chain)+'" data-crew-focus="'+esc(crew.address)+'"><b>In the Hatchery queue</b><span>Review crew evidence ↗</span></button>':'')+method(book);
 }
 function detail(sample,row,hours){
  const book=sample?.signals;
  const active=Desk.rankedSignals(book,row.project.chain,hours,Date.now()).find(s=>s.key===Desk.poolKey(row.project));
  let context='';
  if(AxoHatcheryNetworks.exact(row.project.chain,row.project.address)){
   const p=crewProject(sample?.hatchery,row.project,Date.now());
   context='<div class="sb-crew-ref">'+(p?
    '<span>Hatchery · '+(p.qualified??'—')+' qualified reviews</span><button type="button" class="btn" data-crew-chain="'+esc(p.chain)+'" data-crew-focus="'+esc(p.address)+'">Crew research ↗</button>':
    AxoHatcheryScout.actions(row.project))+'</div>';
  }
  return context+(active?'<section class="sb-inspect"'+expires(book,active)+'>'+scorePair(book,active,hours)+evidence(book,active,hours)+'</section>':'');
 }
 // A user can pause the layout or keep the inspector open past the evidence lifetime.
 // Retire the visible score in place without moving the card or stealing focus.
 function expire(now){
  for(const node of document.querySelectorAll('[data-ax-reading]:not(.ax-dated)')){
   if(!Desk.fresh(Number(node.dataset.axReading),now)){
    node.classList.add('ax-dated');
    node.querySelector('.ax-review').textContent='Dated ↗';
    node.querySelector('time').textContent='Dated';
   }
  }
  for(const node of document.querySelectorAll('[data-crew-until]')){
   if(now>=Number(node.dataset.crewUntil)){node.textContent='Confirm window';node.removeAttribute('data-crew-until');}
  }
  for(const node of document.querySelectorAll('[data-signal-until]:not(.sb-stale)')){
   if(now<Number(node.dataset.signalUntil))continue;
   node.classList.add('sb-stale');
   const replace=(selector,text)=>{const target=node.querySelector(selector);if(target)target.textContent=text;};
   replace('.sb-kicker b','Dated · refresh');
   for(const check of node.querySelectorAll('.ax-proof b'))check.textContent='Dated';
   replace('.sb-ring b','—');
   replace('.sb-conviction strong','Dated');
   replace('.sb-profit b','Refresh');
   replace('.sb-points b','—');
   replace('.sb-plan > div:last-child dd','Refresh evidence');
   if(node.matches('[data-select-signal]')){replace(':scope > span:last-child > b','—');node.disabled=true;}
   if(node.matches('[data-signal-chain]'))replace('span','Check for updates ↗');
  }
 }
 return {tabs,render,detail,expire};
}
