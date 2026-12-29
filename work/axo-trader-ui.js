/* Public paper experiment. Selecting a project opens the exact pool for research. */
(()=>{
 const Desk=AxoTradingDesk,cardId='stream-data-paper-trader';
 let tab='open',chain='',strategy='',limit=12;
 const book=()=>window.axoDeskSnapshot?.().sample?.trader;
 const cash=v=>Number.isFinite(v)?(v<0?'−':'')+'$'+(Math.abs(v)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 const pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
 const when=t=>t?new Date(t).toISOString().slice(5,16).replace('T',' ')+' UTC':'—';
 const price=v=>Number.isFinite(v)?esc(axoCardPrice(v)):'—';
 const tone=v=>!v?'':v>0?'gain':'loss';
 const sum=(rows,f)=>rows.reduce((s,r)=>s+f(r),0);
 const option=(v,label,active)=>'<option value="'+esc(v)+'"'+(active===v?' selected':'')+'>'+esc(label)+'</option>';
 const button=(key,value,label,selected)=>'<button type="button" class="btn" data-trader-'+key+'="'+esc(value)+'" aria-pressed="'+(value===selected)+'">'+esc(label)+'</button>';
 const stat=(label,value,note,color='')=>'<div><dt>'+esc(label)+'</dt><dd class="'+color+'">'+esc(value)+'</dd><small>'+esc(note)+'</small></div>';
 const laneName=(b,l)=>b.styles.find(s=>s.key===l.style)?.label||l.style;
 const stale=b=>b?.status==='running'&&!Desk.fresh(b.asOf,Date.now(),180000);
 const hasQuote=(b,l)=>!stale(b)&&b.status==='running'&&l.open?.quote&&Desk.fresh(l.open.quote.markAt,Date.now(),120000);
 const statuses={running:'Scanning',dated:'Scan dated',paused:'Paused',waiting:'Awaiting first scan','storage error':'Storage error'};
 const pages={open:'Positions',closed:'Closed trades',reserve:'Reserves',strategies:'Strategies',method:'Rules',operator:'Operator book'};
 const rate=n=>Number.isFinite(n)?(100*n).toFixed(1)+'%':'—';
 const reserveCount=lanes=>sum(lanes,l=>l.reserved?.length||0);
 const scanFor=(b,c)=>strategy?b.lanes.find(l=>l.chain===c&&l.style===strategy)?.scan:b.diagnostics?.[c];
 function sniper(b){
  const ready=b.status==='running'&&!stale(b),keys=Desk.CHAIN_IDS;
  const rows=keys.map(c=>scanFor(b,c));
  const aggregate=rows.every(Boolean)?Object.fromEntries(['seen','fresh','qualified'].map(k=>[k,sum(rows,r=>r[k])])):null;
  const tile=c=>{
   const row=c?scanFor(b,c):aggregate,label=c?axoChainNames[c]:'All chains',icon=c&&axoCommonStreams.find(s=>s.chain===c)?.icon;
   const verdict=!row?'Awaiting scan':!ready?'Last scan':!row.seen?'No coverage':!row.fresh?'No fresh pool':row.qualified?'Screen passed':'Waiting';
   return `<button type="button" class="btn" aria-pressed="${c===chain}" data-trader-chain="${esc(c)}">
    <span>${icon?'<svg viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg>':''}${esc(label)}</span>
    <span><b class="${row?.qualified&&ready?'gain':''}">${row?esc(row.qualified):'—'}</b><small>${row?'/ '+esc(row.fresh):''}</small></span>
    <small>${verdict}</small></button>`;
  };
  const row=chain&&scanFor(b,chain);
  const reasons=Object.entries(row?.rejections||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  return `<section class="tr-sniper"><div class="tr-label"><h3>Sniper scan</h3><span>${ready?'':'Last scan · '}Qualified / fresh pools · ${esc(strategy?b.styles.find(x=>x.key===strategy)?.label:'All strategies')}</span></div>
   <div class="tr-chain" role="group" aria-label="Paper chain">${['',...keys].map(tile).join('')}</div>
   ${row?`<div class="tr-scan-note"><strong>${esc(axoChainNames[chain])} · ${esc(row.seen)} seen</strong> ${esc(row.reason||'')}${reasons.length?`<details><summary>Skipped pools</summary>${reasons.map(([s,n])=>`<span>${esc(s)} · ${esc(n)}</span>`).join('')}</details>`:''}</div>`:'<p>Select a chain to see why pools were skipped. Entries require a later quote and risk checks.</p>'}
  </section>`;
 }
 function controls(b){
  return '<div class="tr-top"><div><b>Paper only</b> <span>'+esc(stale(b)?statuses.dated:statuses[b.status]||'Unavailable')+' · '+when(b.asOf)+'</span></div>'+
   '<label>Strategy <select data-trader-style>'+option('','All strategies',strategy)+b.styles.map(s=>option(s.key,s.label,strategy)).join('')+'</select></label></div>'+
   (tab==='open'&&b.diagnostics?sniper(b):'<div class="tr-chain" role="group" aria-label="Paper chain">'+button('chain','','All chains',chain)+Desk.CHAIN_IDS.map(c=>button('chain',c,axoChainNames[c],chain)).join('')+'</div>');
 }
 function totals(b,lanes){
  const closed=sum(lanes,l=>l.closed),wins=sum(lanes,l=>l.wins),realized=sum(lanes,l=>l.realized),start=lanes.length*b.seed;
  const open=lanes.filter(l=>l.open),missing=open.filter(l=>!hasQuote(b,l)).length;
  const floating=missing?null:sum(open,l=>l.open.quote.pnl);
  const reserve=sum(lanes,l=>l.reserve||0),n=reserveCount(lanes),recovered=sum(lanes,l=>l.recovered||0);
  const costs=sum(lanes,l=>l.costs+(l.open?.fee||0)+(l.open?.plan?.fees||0)+sum(l.reserved||[],r=>r.fees||0));
  const exits=realized+reserve;
  return '<dl class="tr-totals">'+stat('Paper equity',cash(missing?null:start+realized+floating),'Started at '+cash(start)+(n?' · Reserves at $0':''))+
   stat(n?'After write-downs':'Realized P&L',cash(realized),closed+' closed · '+cash(costs)+' costs',tone(realized))+
   stat('Open P&L',cash(floating),open.length+' open · '+(missing?missing+' unpriced':lanes.filter(l=>l.order).length+' queued'),tone(floating))+
   stat('Win rate',closed?rate(wins/closed):'—',closed?wins+' profitable / '+closed+' closed':'No exits yet')+'</dl>'+
   (n||recovered?`<div class="tr-reserve-summary">
    <span>Realized P&amp;L <b class="${tone(exits)}">${cash(exits)}</b> · Excludes open marks</span>
    <span>${n} unsold at zero · ${cash(reserve)} basis</span>
    ${recovered?`<span>${recovered} recovered · ${cash(sum(lanes,l=>l.recoveryNet||0))} proceeds included</span>`:''}
   </div>`:'');
 }
 const partsPct=n=>(n/10000).toFixed(2)+'%';
 const levelName={extended:'Extended runner',runner:'Runner',standard:'Standard'};
 const running=a=>a&&a.level!=='standard';
 function ladder(a,exit,entry){
  const steps=[20,50,100,150,200];
  if(a?.legs.some(x=>x.step===10)||exit?.step===10)steps.unshift(10);
  if(a?.through>=200||exit?.step>200)steps.push(Math.max(250,a.through+50,exit?.step||0));
  return '<ol class="tr-ladder" aria-label="Price milestones from entry">'+steps.map(n=>{
   const state=exit?.step===n?'Queued':a?.legs.some(x=>x.step===n)?'Sold':a?.through>n?'Crossed':'';
   const next=a&&!exit&&n===steps.find(s=>s>a.through);
   const caption=state||(entry?price(entry*(1+n/100)):(1+n/100)+'×');
   return '<li class="'+(state==='Sold'?'filled':state==='Queued'||next?'pending':'')+'"><b>+'+n+'%</b><small>'+caption+'</small></li>';
  }).join('')+'</ol>';
 }
 function runnerBar(t){
  const a=t.plan;
  if(!a)return '';
  if(!running(a))return a.stop?'<div class="tr-standard">Trailing stop '+price(a.stop)+' · Peak '+price(a.peak)+'</div>':'';
  const realized=sum(a.legs,x=>x.pnl);
  return '<section class="tr-runner"><div class="tr-runner-head"><b>'+levelName[a.level]+' · '+a.conviction+'/100</b>'+
   '<span>'+partsPct(a.remaining)+' left · '+(a.fast?'Fast move':'Peak '+price(a.peak))+'</span></div>'+
   ladder(a,t.exit,t.price)+'<div class="tr-recovery"><div><small>'+(a.received>=t.debit?'Entry recovered':'Net cash back')+'</small><b>'+
   cash(a.received)+' / '+cash(t.debit)+'</b><progress aria-label="Entry cash recovered" max="'+t.debit+'" value="'+Math.min(a.received,t.debit)+'"></progress></div>'+
   '<div><small>Realized on trims</small><b class="'+tone(realized)+'">'+cash(realized)+'</b></div>'+
   '<div><small>Trailing stop</small><b>'+(a.stop?price(a.stop):'Arms at +10%')+'</b></div></div></section>';
 }
 function fills(t,closed){
  const a=t.plan;
  if(!a)return '';
  const rows=a.legs.map(x=>['+'+x.step+'%'+(x.fast?' · fast':''),x.at,x.parts,x.price,x.net,x.fee]);
  if(closed)rows.push(['Final',t.closedAt,a.remaining,t.exitPrice,t.finalNet,t.finalFee]);
  const paired=closed&&a.baseline?.closedAt;
  return '<p>'+levelName[a.level]+' · Entry conviction '+a.conviction+'/100 · Peak '+price(a.peak)+
   (a.recoveredAt?' · Entry recovered '+when(a.recoveredAt):'')+(paired?' · Change vs full exit '+cash(t.pnl-a.baseline.pnl):'')+'</p>'+
   (rows.length?'<div class="tr-fills">'+rows.map(([label,at,size,mark,net,fee])=>'<div><b>'+label+'</b><small>'+when(at)+'</small><span>'+partsPct(size)+' at '+price(mark)+'</span><span>'+cash(net)+' net · '+cash(fee)+' costs</span></div>').join('')+'</div>':'');
 }
 function tradeRow(b,l,t,kind){
  const open=kind==='open',closed=kind==='closed',rule=b.styles.find(x=>x.key===l.style);
  const mark=hasQuote(b,l)?l.open.quote:null;
  const value=closed?t.pnl:open?mark?.pnl:null;
  const state=closed?(t.recoveredAt?'Recovered · ':'')+t.exitReason:open?(!mark?'Exit unpriced':t.exit?.parts?'Trim queued · +'+t.exit.step+'%':t.exit?'Exit queued · '+t.exit.reason:'Open'):'Entry queued';
  const date=closed?t.closedAt:open?t.entryAt:t.signalAt;
  const target=closed?'Entry → exit':open?'Entry → mark':'Signal price';
  const identity=encodeURIComponent(JSON.stringify([t.chain,t.address,t.pair]));
  return '<div class="tr-line"><button type="button" data-trader-project="'+esc(identity)+'" title="'+esc(t.address+' · '+t.pair)+'"><b>'+esc(t.symbol)+' ↗</b><small>'+esc(axoChainNames[t.chain])+' · '+esc(rule.label)+'</small></button>'+
   '<div><b>'+esc(state)+'</b><small>'+when(date)+'</small>'+(t.debit&&!t.checked?'<small class="tr-caution">Checks incomplete</small>':'')+'</div><div><small>'+target+'</small><strong>'+price(t.price)+(closed?' → '+price(t.exitPrice):open?' → '+price(mark?.mark):'')+'</strong></div>'+
   '<div><small>'+(closed?'Net P&L':open?'Open P&L':'Size limit')+'</small><b class="'+tone(value)+'">'+cash(open||closed?value:t.limit)+'</b></div>'+
   '<details><summary>Trade details</summary><p>'+esc(t.reason)+' · Signal '+when(t.signalAt)+(t.entryAt?' · Entry '+when(t.entryAt):'')+
    (closed?' · Exit signal '+when(t.exitSignalAt)+' · Net return '+pct(t.returnPct)+' · Total costs '+cash(t.costs):open?' · Time limit '+when(t.until)+' · Last mark '+when(mark?.markAt):' · Waiting for a later quote')+
    (t.debit?' · Entry cost '+cash(t.debit)+' · '+(t.checked?'Core checks observed at entry':'Incomplete checks at entry'):'')+
    (running(t.plan)?' · Scaled exits':t.debit?' · Target +'+rule.target+'%':' · Exit plan set at fill')+' · Initial stop −'+rule.stop+'%</p>'+
    (t.recoveredAt?'<p>Reserved '+when(t.reservedAt)+' · Sellable quote returned '+when(t.recoveredAt)+' · Recovery proceeds '+cash(t.finalNet)+' included in P&L</p>':'')+
    (open&&!mark?'<p>Unpriced basis '+cash(t.basis)+' · '+(t.missingSince?'Quote missing since '+when(t.missingSince):'Waiting for current market data')+'</p>':'')+
    fills(t,closed)+'<p>'+esc(t.provider||'Source unavailable')+' · '+esc(t.address)+' · Pool '+esc(t.pair)+'</p></details>'+
    (open?runnerBar(t):closed&&running(t.plan)?'<div class="tr-standard">'+levelName[t.plan.level]+' · '+t.plan.legs.length+' trims · Peak '+(t.plan.peak/t.price).toFixed(2)+'×</div>':'')+'</div>';
 }
 function activity(b,lanes){
  const chains=[...new Set(lanes.map(l=>l.chain))];
  const pools=chains.reduce((n,c)=>n+(scanFor(b,c)?.fresh??b.coverage?.[c]??0),0);
  const last=lanes.filter(l=>l.lastMiss).sort((a,b)=>b.lastMiss.at-a.lastMiss.at)[0];
  const miss=last?.lastMiss;
  const signals=sum(lanes,l=>l.flags);
  return '<div class="tr-scans"><b>'+(b.asOf?pools+(pools===1?' pool':' pools')+' fresh at last scan':'Awaiting data')+'</b>'+
   '<span>'+signals+(signals===1?' signal':' signals')+' · '+sum(lanes,l=>l.missed)+' unfilled</span>'+
   (miss?'<small>Last skip · '+esc(miss.symbol+' on '+axoChainNames[miss.chain]+' · '+laneName(b,last)+' · '+miss.reason)+' · '+when(miss.at)+'</small>':'')+'</div>';
 }
 function transactions(b,lanes){
  const all=lanes.flatMap(l=>tab==='closed'?l.recent.map(t=>({t,l,kind:'closed',at:t.closedAt})):l.open?[{l,t:l.open,kind:'open',at:l.open.entryAt}]:l.order?[{l,t:l.order,kind:'queued',at:l.order.signalAt}]:[]).sort((a,b)=>b.at-a.at);
  const heading=tab==='closed'?'Recent exits':'Open & queued';
  return (tab==='open'?activity(b,lanes):'')+'<div class="tr-label"><h3>'+heading+'</h3><span>'+(tab==='closed'?'Latest 10 per chain and strategy · totals cover all trades':'Paper orders wait for a later observation')+'</span></div>'+
   (all.length?'<div class="tr-lines">'+all.slice(0,limit).map(({t,l,kind})=>tradeRow(b,l,t,kind)).join('')+'</div>'+
    (all.length>limit?'<button class="btn" type="button" data-trader-more>Show more trades</button>':''):
    '<div class="tr-empty"><b>'+(tab==='closed'?'No trades closed in this view':'No open positions in this view')+'</b><p>'+
     (tab==='closed'?'Exits appear here after a later two-sided pool observation.':'Watching for liquid, two-sided activity. A signal needs a second qualifying observation before a fill.')+
     '</p>'+button('tab','strategies','Compare strategies',tab)+'</div>'+
     (tab==='open'?'<div class="tr-runner"><div class="tr-runner-head"><b>Runner exit plan</b>'+button('tab','method','See rules',tab)+'</div>'+ladder()+'<small>Price milestones for qualifying entries. Fast moves can trigger a first trim at +10%.</small></div>':''));
 }
 function reserves(b,lanes){
  const entries=lanes.flatMap(l=>(l.reserved||[]).map(t=>({t,l}))).sort((a,b)=>b.t.reservedAt-a.t.reservedAt);
  const unpriced=lanes.filter(l=>l.open&&!hasQuote(b,l));
  const lines=entries.map(({t,l})=>{
   const identity=encodeURIComponent(JSON.stringify([t.chain,t.address,t.pair]));
   return `<div class="tr-line">
    <button type="button" data-trader-project="${esc(identity)}"><b>${esc(t.symbol)} ↗</b><small>${esc(axoChainNames[t.chain])} · ${esc(laneName(b,l))}</small></button>
    <div><b>Unsold</b><small>${when(t.reservedAt)}</small></div>
    <div><small>Remaining basis</small><strong>${cash(t.basis)}</strong></div>
    <div><small>Marked at</small><b>${cash(0)}</b></div>
    <details><summary>Details</summary>
     <p>${esc(t.reason)} · Entry ${when(t.entryAt)} · Original cost ${cash(t.debit)} · Prior proceeds ${cash(t.received)} · Missing since ${when(t.missingSince)}</p>
     <p>${esc(t.provider||'Source unavailable')} · ${esc(t.address)} · Pool ${esc(t.pair)}</p>
    </details></div>`;
  }).join('');
  return `<div class="tr-label"><h3>Unpriced exposure</h3><span>${unpriced.length} open without a quote · ${entries.length} in reserve</span></div>
    ${unpriced.length?`<div class="tr-lines">${unpriced.map(l=>tradeRow(b,l,l.open,'open')).join('')}</div>`:''}
    <p>When an overdue exit lacks a sellable quote for ${esc(b.reserveHours??6)}h, its remaining basis is written down to zero. No sale, cash refund or win is recorded. A later fill from the original pool appears under Closed trades.</p>
    ${lines?`<div class="tr-lines">${lines}</div>`:'<p>No written-down positions in this view.</p>'}`;
 }
 function comparison(b,lanes){
  const ranked=lanes.filter(l=>l.stats.proven&&!l.paused&&!l.reserve&&(!l.open||hasQuote(b,l))).sort((a,b)=>b.stats.test-a.stats.test);
  const leader=ranked[0];
  return '<div class="tr-label"><h3>Strategy comparison</h3><span>'+(leader&&b.status==='running'&&!stale(b)?'Strongest validated paper sample · '+esc(axoChainNames[leader.chain]+' / '+laneName(b,leader)):'No validated leader yet')+'</span></div>'+
   '<div class="tr-comparison">'+lanes.map(l=>{
    const v=l.stats;
    return '<div><strong>'+esc(axoChainNames[l.chain])+' · '+esc(laneName(b,l))+'</strong><b class="'+tone(l.realized)+'">'+cash(l.realized)+'</b>'+
     '<small>'+l.closed+' closed · '+l.wins+' wins · '+l.missed+' unfilled</small><progress max="30" value="'+Math.min(v.n,30)+'" aria-label="Closed sample toward 30 trades"></progress>'+
     '<span>Earlier '+pct(v.train)+' · Later '+pct(v.test)+'</span><small>'+v.days+' days · '+v.tokens+' tokens · '+l.maxDrawdown.toFixed(1)+'% drawdown</small>'+
     (v.runners?'<small>Runners vs full exit · <strong class="'+tone(v.lift)+'">'+(v.paired?cash(v.lift):'—')+'</strong> · '+v.paired+'/'+v.runners+' paired</small>':'')+
     (Number.isFinite(v.net)?'<small>Sample net '+cash(v.net)+' · Wins '+rate(v.hitRate)+' · Fill rate '+rate(v.fillRate)+'</small>':'')+
     (l.reserve?'<small>'+cash(l.reserve)+' written down · Included in account P&L</small>':'')+
     '<em>'+esc(l.paused?'Risk limit reached':v.sizingReason||(v.proven?'Validated in paper':v.risk===.5?'Size reduced':'Collecting evidence'))+' · '+(l.paused?0:Math.round(v.risk*100))+'% size</em></div>';
   }).join('')+'</div>';
 }
 function method(b){
  return '<section class="tr-runner"><div class="tr-runner-head"><b>Runner exits</b><span>Price change from entry</span></div>'+ladder()+
   '<p>A fresh contract screen and at least 65/100 conviction at entry unlock up to 6h for dip flips, new breakouts and tokens up to $2M market cap. A score of 75+ with all review checks allows up to 12h. Other entries keep their standard target and time limit.</p>'+
   '<table class="tr-goals"><caption>Target cash recovered after costs</caption><thead><tr><th>Plan</th><th>+20%</th><th>+50%</th><th>+100%</th><th>Later trim</th></tr></thead><tbody>'+
   '<tr><th>Runner</th><td>25%</td><td>65%</td><td>100%</td><td>18%</td></tr>'+
   '<tr><th>Extended</th><td>15%</td><td>45%</td><td>100%</td><td>12%</td></tr>'+
   '<tr><th>Fast move</th><td>35%</td><td>80%</td><td>100%</td><td>25%</td></tr></tbody></table>'+
   '<p>A 10% rise within 2 minutes or a 15% five-minute rise accelerates trims, starting at +10% for 12% cash recovery. Above 2×, every additional 50 percentage points sells the indicated fraction of remaining units. Gaps combine levels in one order. Actual cash recovery depends on the fill.</p>'+
   '<p>The runner trail arms at +10% and only moves up. The gap adapts to recent price swings, usually 11–24% and 8% on a surge. Held pools are checked every 15 seconds for new data. Every exit waits for a later quote. A stop cannot guarantee a profit.</p></section>'+
   '<div class="tr-rules">'+b.styles.map(s=>'<section><h3>'+esc(s.label)+'</h3><p>'+esc(s.description)+'</p><b>Standard +'+s.target+'% target · −'+s.stop+'% stop · '+s.minutes+'m timeout</b></section>').join('')+
   '<p>Each chain tests three independent $500 accounts. The screen requires $50k liquidity, $2k volume and 20 trades in 5m, a reported market cap up to $25M and a 5m rise of 0.5–20%. It skips paid boosts, reported restrictions and extreme moves of +100% or more in 1h. Contract and route evidence can be incomplete.</p>'+
   '<p>Each order waits for a new pool observation. Entry expires after 3m or a move above +3%. Each side models 0.30% fees, 0.30% slippage, liquidity impact and a $0.05 network allowance. Actual gas, taxes, routing, MEV and failed transactions may differ. Stops can slip.</p>'+
   '<p>Estimated round-trip costs must stay below both the stop and half the target. Filters reject liquidity losses of 25% or more, holder concentration of 50% or more and 24h gains of 300% or more when reported. Losses trigger a 6h token cooldown, rising to 72h after two losses in three days.</p>'+
   '<p>Trade size is capped at $50, 10% of available cash, 0.1% of liquidity and 0.5% of 5m volume. Starting size is 75% of the cash limit. Poor returns over the last 10 exits, a fill rate below 25% after 20 attempts or an outstanding reserve reduce it to 50%. Reduced entries require contract checks, 60% buys and 25 trades. A 5% daily or 20% overall account loss halts entries.</p>'+
   '<p>Earlier and later averages split the last 60 trades closed under these rules. Runner comparisons sum the net difference against a simulated full exit at the original target, stop or timeout. Only cases with both exit prices count. A trim realizes P&L on the units sold. A win is counted only after the final exit.</p>'+
   '<p>Full paper size requires 30 exits, 10 tokens, 7 active days, positive earlier returns, later and overall averages above 1%, realized drawdown under 10% and profitability without the best trade. A positive recent average is also required. This is exploratory evidence. Live trading stays disabled.</p></div>';
 }
 function markup(b){
  const lanes=b.lanes.filter(l=>(!chain||chain===l.chain)&&(!strategy||strategy===l.style));
  const content=tab==='method'?method(b):tab==='strategies'?comparison(b,lanes):tab==='reserve'?reserves(b,lanes):tab==='operator'?'<p class="tr-note">The separate operator simulation and its own ledger appear below. Its results are excluded from AXO Trader.</p>':transactions(b,lanes);
  const n=reserveCount(lanes);
  return '<div class="tr-board" data-trader-at="'+b.asOf+'">'+controls(b)+totals(b,lanes)+'<div class="tr-nav" role="group" aria-label="Trader views">'+Object.entries(pages).map(([v,label])=>button('tab',v,v==='reserve'&&n?label+' · '+n:label,tab)).join('')+'</div>'+content+
   '<div class="sx-inline"><button type="button" data-sx-page="plans">My paper plans ↗</button><button type="button" data-sx-page="lab">Intelligence Lab ↗</button></div>'+
   '<p class="tr-note">Simulated prices · Modeled costs included · Unverified routes possible · No real funds</p></div>';
 }
 const base=axoStreamDataCards;
 axoStreamDataCards=function(...args){
  if(axoStream.type!=='paper'||!book())return base(...args);
  const card=paperCard('trader','AXO Trader',markup(book()));
  return tab==='operator'?[card,...base(...args)]:[card];
 };
 function show(key){
  if(!Object.hasOwn(pages,key))return;
  tab=key;limit=12;window.axoLayoutHold?.reset();render(true);
  requestAnimationFrame(()=>{
   const el=document.querySelector('[data-card="'+cardId+'"]');
   el?.scrollIntoView({block:'start',behavior:'instant'});
   el?.querySelector('[data-trader-tab="'+key+'"]')?.focus({preventScroll:true});
  });
 }
 function refresh(){if(axoStream.type==='paper')render(true);}
 function refilter(){limit=12;window.axoLayoutHold?.reset();refresh();window.AxoStreamGuide?.marketChanged();}
 document.addEventListener('change',e=>{if(e.target.matches('[data-trader-style]')){strategy=e.target.value;refilter();}});
 document.addEventListener('click',e=>{
  const btn=e.target.closest('.tr-board button');
  if(!btn)return;
  if(btn.hasAttribute('data-trader-tab'))show(btn.dataset.traderTab);
  else if(btn.hasAttribute('data-trader-chain')){chain=btn.dataset.traderChain;refilter();}
  else if(btn.hasAttribute('data-trader-more')){limit+=12;refresh();}
  else if(btn.hasAttribute('data-trader-project')){
   const [chain,address,pair]=JSON.parse(decodeURIComponent(btn.dataset.traderProject));
   axoOpenProjectStream({chain,address,pair});
  }
 });
 window.AxoTrader={refresh,show,tab:()=>tab,chain:()=>chain,available:()=>!!book()};
 setInterval(()=>{if(!document.hidden&&axoStream.type==='paper'&&book()&&stale(book())&&document.querySelector('[data-trader-at]:not([data-dated])')){
  refresh();document.querySelector('[data-trader-at]')?.setAttribute('data-dated','');
 }},15000);
})();
