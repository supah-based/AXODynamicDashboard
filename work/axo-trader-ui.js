/* Public paper experiment. Selecting a project opens the exact pool for research. */
(()=>{
 const Desk=AxoTradingDesk,cardId='stream-data-paper-trader';
 let tab='open',chain='',strategy='',limit=12,research=false,segment='',watchState='';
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
 const stale=b=>b?.status==='running'&&(!Desk.fresh(b.asOf,Date.now(),180000)||
  !!b.health&&[b.health.successAt,b.health.providerAt].some(t=>!Desk.fresh(t,Date.now(),180000)));
 const hasQuote=(b,l)=>!stale(b)&&b.status==='running'&&l.open?.quote&&Desk.fresh(l.open.quote.markAt,Date.now(),120000);
 const statuses={running:'Scanning',dated:'Scan dated',paused:'Paused',waiting:'Awaiting first scan','storage error':'Storage error'};
 const pages={open:'Positions',closed:'Closed trades',reserve:'Reserves',strategies:'Strategies',method:'Rules',operator:'Operator book'};
 const studyPages={active:'Active',watch:'Watching',open:'Positions',closed:'Closed',reserve:'Reserves',strategies:'Strategies',performance:'Performance',shadow:'Research Lab',method:'Rules'};
 function restore(key){
  research=Object.hasOwn(studyPages,key);tab=research?key:'open';
  chain=strategy=watchState=segment='';limit=12;
 }
 const start=new URLSearchParams(location.search);
 if(start.get('stream')==='paper')restore(start.get('sniper'));
 const rate=n=>Number.isFinite(n)?(100*n).toFixed(1)+'%':'—';
 const reserveCount=lanes=>sum(lanes,l=>l.reserved?.length||0);
 const scanFor=(b,c)=>strategy?b.lanes.find(l=>l.chain===c&&l.style===strategy)?.scan:b.diagnostics?.[c];
 function sniper(b){
  const ready=b.status==='running'&&!stale(b)&&(!research||!b.health?.pausedReason),keys=Desk.CHAIN_IDS;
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
   ${row?`<div class="tr-scan-note"><strong>${esc(axoChainNames[chain])} · ${esc(row.seen)} seen</strong> ${esc(row.reason||'')}${reasons.length?`<details><summary>${research?'Skipped checks':'Skipped pools'}</summary>${reasons.map(([s,n])=>`<span>${esc(s)} · ${esc(n)}</span>`).join('')}</details>`:''}</div>`:'<p>Select a chain to see why pools were skipped. Entries require a later quote and risk checks.</p>'}
  </section>`;
 }
 function controls(b){
  return '<div class="tr-top"><div><b>Paper only</b> <span>'+esc(stale(b)?statuses.dated:statuses[b.status]||'Unavailable')+' · '+when(b.asOf)+'</span></div>'+
   '<label>Strategy <select data-trader-style>'+option('','All strategies',strategy)+b.styles.map(s=>option(s.key,s.label,strategy)).join('')+'</select></label></div>'+
   (['open','active','watch'].includes(tab)&&b.diagnostics?sniper(b):'<div class="tr-chain" role="group" aria-label="Paper chain">'+button('chain','','All chains',chain)+Desk.CHAIN_IDS.map(c=>button('chain',c,axoChainNames[c],chain)).join('')+'</div>');
 }
 function totals(b,lanes){
  const closed=sum(lanes,l=>l.closed),wins=sum(lanes,l=>l.wins),realized=sum(lanes,l=>l.realized),start=lanes.length*b.seed;
  const open=lanes.filter(l=>l.open),missing=open.filter(l=>!hasQuote(b,l)).length;
  const floating=missing?null:sum(open,l=>l.open.quote.pnl);
  const reserve=sum(lanes,l=>l.reserve||0),n=reserveCount(lanes),recovered=sum(lanes,l=>l.recovered||0);
  const costs=sum(lanes,l=>l.costs+(l.open?.fee||0)+(l.open?.plan?.fees||0)+sum(l.reserved||[],r=>r.fees||0));
  const exits=realized+reserve;
  const trims=sum(lanes,l=>(l.open?(l.open.plan?.received||0)+l.open.basis-l.open.debit:0)+
   sum(l.reserved||[],r=>(r.received||0)+r.basis-r.debit));
  const downside=realized+sum(open,l=>hasQuote(b,l)?l.open.quote.pnl:-l.open.basis);
  return '<dl class="tr-totals">'+stat('Paper equity',cash(missing?null:start+realized+floating),'Started at '+cash(start)+(n?' · Reserves at $0':''))+
   stat(n?'After write-downs':'Realized P&L',cash(realized),closed+' closed · '+cash(costs)+' costs',tone(realized))+
   stat('Open P&L',cash(floating),open.length+' open · '+(missing?missing+' unpriced':lanes.filter(l=>l.order).length+' queued'),tone(floating))+
   stat('Win rate',closed?rate(wins/closed):'—',closed?wins+' profitable / '+closed+' closed':'No exits yet')+'</dl>'+
   (missing||n||trims||recovered?`<div class="tr-reserve-summary">
    <span>Fully closed <b>${cash(exits-trims)}</b></span>
    <span>Partial sales <b>${cash(trims)}</b></span>
    ${missing||n?`<span>Unpriced at zero <b class="${tone(downside)}">${cash(downside)}</b> · Scenario includes other open marks</span>`:''}
    ${n||recovered?`<span>Realized P&amp;L <b class="${tone(exits)}">${cash(exits)}</b> · Excludes open marks</span>
    <span>${n} unsold at zero · ${cash(reserve)} basis</span>`:''}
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
  const rows=(a.legs||[]).map(x=>['+'+x.step+'%'+(x.fast?' · fast':''),x.at,x.parts,x.price,x.net,x.fee]);
  if(closed)rows.push(['Final',t.closedAt,a.remaining,t.exitPrice,t.finalNet,t.finalFee]);
  const paired=closed&&a.baseline?.closedAt;
  return '<p>'+(research?'Best net '+pct(a.mfePct)+' · Worst net '+pct(a.maePct):levelName[a.level]+' · Entry conviction '+a.conviction+'/100 · Peak '+price(a.peak))+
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
    (t.debit?' · Entry cost '+cash(t.debit)+' · '+(t.setup?.paper?esc(t.setup.paper.venue)+' paper model · '+plainPct(t.setup.paper.lossPct)+' two-way loss · '+when(t.setup.paper.at):t.checked?'Core checks observed at entry':'Incomplete checks at entry'):'')+
    ((research?t.plan?.profile==='quarters':running(t.plan))?' · Scaled exits':t.debit?' · Target +'+rule.target+'%':' · Exit plan set at fill')+' · Initial stop −'+rule.stop+'%</p>'+
    (t.recoveredAt?'<p>Reserved '+when(t.reservedAt)+' · Sellable quote returned '+when(t.recoveredAt)+' · Recovery proceeds '+cash(t.finalNet)+' included in P&L</p>':'')+
    (open&&!mark?'<p>Unpriced basis '+cash(t.basis)+' · '+(t.missingSince?'Quote missing since '+when(t.missingSince):'Waiting for current market data')+'</p>':'')+
    fills(t,closed)+(research?costs(t):'')+'<p>'+esc(t.provider||'Source unavailable')+' · '+esc(t.address)+' · Pool '+esc(t.pair)+'</p></details>'+
    (research?studyExit(t,closed):open?runnerBar(t):closed&&running(t.plan)?'<div class="tr-standard">'+levelName[t.plan.level]+' · '+t.plan.legs.length+' trims · Peak '+(t.plan.peak/t.price).toFixed(2)+'×</div>':'')+'</div>';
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
     (tab==='open'&&!research?'<div class="tr-runner"><div class="tr-runner-head"><b>Runner exit plan</b>'+button('tab','method','See rules',tab)+'</div>'+ladder()+'<small>Price milestones for qualifying entries. Fast moves can trigger a first trim at +10%.</small></div>':''));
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
  return '<div class="tr-label"><h3>Strategy comparison</h3><span>'+(research?'Recent trades by lane · see Performance for common dates':leader&&b.status==='running'&&!stale(b)?'Strongest validated paper sample · '+esc(axoChainNames[leader.chain]+' / '+laneName(b,leader)):'No validated leader yet')+'</span></div>'+
   '<div class="tr-comparison">'+lanes.map(l=>{
    const v=l.stats;
    return '<div><strong>'+esc(axoChainNames[l.chain])+' · '+esc(laneName(b,l))+'</strong><b class="'+tone(l.realized)+'">'+cash(l.realized)+'</b>'+
     '<small>'+l.closed+' closed · '+l.wins+' wins · '+l.missed+' unfilled</small><progress max="30" value="'+Math.min(v.n,30)+'" aria-label="Closed sample toward 30 trades"></progress>'+
     '<span>Earlier '+pct(v.train)+' · Later '+pct(v.test)+'</span><small>'+v.days+' days · '+v.tokens+' tokens · '+l.maxDrawdown.toFixed(1)+'% drawdown</small>'+
     (v.runners?'<small>Runners vs full exit · <strong class="'+tone(v.lift)+'">'+(v.paired?cash(v.lift):'—')+'</strong> · '+v.paired+'/'+v.runners+' paired</small>':'')+
     (Number.isFinite(v.net)?'<small>Sample net '+cash(v.net)+' · Wins '+rate(v.hitRate)+' · Fill rate '+rate(v.fillRate)+'</small>':'')+
     (l.reserve?'<small>'+cash(l.reserve)+' written down · Included in account P&L</small>':'')+
     (research?'<em>'+esc(l.paused?'Risk limit reached':l.scan?.reason||'Liquidity and risk based sizing')+'</em></div>':'<em>'+esc(l.paused?'Risk limit reached':v.sizingReason||(v.proven?'Validated in paper':v.risk===.5?'Size reduced':'Collecting evidence'))+' · '+(l.paused?0:Math.round(v.risk*100))+'% size</em></div>');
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

 // The research accounts share the trader shell, but never pool balances or
 // outcome samples with the controls. Amounts in the ledger are integer cents.
 const states={watching:'Watching',confirming:'Awaiting confirmation',pending:'Entry queued',blocked:'Blocked',open:'Paper position open',protected:'Protection armed',exiting:'Exit pending',unpriced:'Unpriced'};
 const security={modeled:'Paper checks only',passed:'Passed',insufficient:'Insufficient evidence',stale:'Stale data',warning:'Warning',rejected:'Rejected'};
 const numeric=Number.isFinite;
 const amount=v=>numeric(v)?'$'+v.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2}):'—';
 const duration=m=>!numeric(m)||m<0?'—':m<60?Math.round(m)+'m':m<1440?(m/60).toFixed(1)+'h':(m/1440).toFixed(1)+'d';
 const plainPct=v=>numeric(v)?v.toFixed(1)+'%':'—';
 const inScope=p=>(!chain||p.chain===chain)&&(!strategy||p.style===strategy);
 const countLabel=(n,noun)=>n+' '+noun+(n===1?'':'s');
 const more=(rows,caption)=>rows.length>limit?`<button class="btn" type="button" data-trader-more>Show more ${caption} · ${rows.length-limit} remaining</button>`:'';
 function costs(t){
  const c=t.costBreakdown;
  if(!c)return '';
  return `<p>Costs across all fills · Fees ${cash(c.fee)} · Network ${cash(c.network)} · Impact ${cash(c.impact)} · Slippage ${cash(c.slippage)} · ${c.taxKnown?'Tax '+cash(c.tax):'Tax allowance '+cash(c.tax)+' (unknown rate)'}</p>`;
 }
 function studyExit(t,closed){
  const a=t.plan;
  if(!a)return '';
  const captured=closed&&a.mfePct>0&&numeric(t.returnPct)?100*t.returnPct/a.mfePct:null;
  return `<div class="tr-standard">Best net ${pct(a.mfePct)} · Worst net ${pct(a.maePct)} · ${closed?'Capture '+plainPct(captured):'Protected trigger '+pct(a.protectedPct)+' · '+partsPct(a.remaining)+' left'}</div>`;
 }
 function switcher(book){
  return `<div class="tr-switch" role="group" aria-label="Paper trading experiment">
   ${button('book','control','Controls · '+book.lanes.length,research?'study':'control')}
   ${button('book','study','Sniper research'+(book.study?' · '+book.study.lanes.length:''),research?'study':'control')}
   <small>${research?'Independent paper accounts · '+esc(book.study?.version||'Waiting for research'):'Original paper accounts'}</small></div>`;
 }
 function tools(){
  const links={markets:'Markets',new:'Discovery',sniper:'Sniper discovery',degen:'Degen',launchpads:'Launchpads',news:'Narratives',sentinel:'Sentinel',flow:'Whales & smart money'};
  return `<div class="tr-tools" role="group" aria-label="Research tools">${Object.entries(links).map(([k,v])=>`<button type="button" data-trader-tool="${k}">${v} ↗</button>`).join('')}</div>`;
 }
 function scanHealth(b){
  const h=b.health||{},p=b.portfolio||{},missing=h.missingChains||[],dated=b.status!=='running'||stale(b);
  return `<details class="tr-health"><summary>${h.pausedReason?esc(h.pausedReason):dated?'Scan unavailable or dated':(h.usable??'—')+' / '+(h.total??'—')+' usable'} · ${missing.length?'No coverage on '+missing.map(k=>esc(axoChainNames[k]||k)).join(', '):'Scan details'}
   <span>${p.open??'—'} open · ${p.pending??'—'} queued · ${p.reserved??'—'} reserved${p.unpriced?' · '+p.unpriced+' unpriced':''}</span></summary>
   <dl class="tr-facts">${stat('Last attempt',when(h.attemptAt),'Broad scan')+stat('Last success',when(h.successAt),h.history==null?'History unavailable':h.history+' pools with history')+stat('Provider data',when(h.providerAt),'Latest observation')+stat('Account group',p.unpriced?'Unpriced':pct(p.dayPct),'Today · Drawdown '+(p.unpriced?'—':plainPct(p.drawdownPct)))}</dl>
   <p>${Desk.CHAIN_IDS.map(c=>{const r=b.regimes?.[c];return esc(axoChainNames[c])+': '+(r?esc(r.label)+' · '+rate(r.breadth)+' breadth / '+esc(r.tokens):'—');}).join(' &nbsp; / &nbsp; ')}</p>
   ${h.models?.length?`<p>Last scan · two-way pool models with usable checks / quoted pools · ${h.models.map(m=>esc(axoChainNames[m.chain])+' '+esc(m.usable)+' / '+esc(m.quoted)).join(' · ')}</p>`:''}
   <p>The health and exposure figures cover the entire research group. A tradable route and a live execution price are never assumed.</p></details>`;
 }
 function projectLink(p){
  const image=typeof axoSafeImage==='function'&&p.imageUrl&&axoSafeImage(p.imageUrl);
  const title=esc(p.symbol||p.name||'Token');
  const key=encodeURIComponent(JSON.stringify([p.chain,p.address,p.pair]));
  return `<button type="button" data-trader-project="${esc(key)}" class="tr-pool" title="${esc(p.address+' · '+p.pair)}">
   <i aria-hidden="true">${esc((p.symbol||'?').slice(0,2))}${image?' <img src="'+esc(image)+'" loading="lazy" referrerpolicy="no-referrer" alt="">':''}</i>
   <span><b>${title} ↗</b><small>${esc(axoChainNames[p.chain]||p.chain)}${p.name&&p.name!==p.symbol?' · '+esc(p.name):''}</small></span></button>`;
 }
 const source=p=>`<p>${esc(p.provider||'Provider unavailable')} · Contract ${esc(p.address)}<br>Pool ${esc(p.pair)}</p>`;
 const field=(k,v)=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
 function candidate(b,p){
  const dated=b.status!=='running'||stale(b)||!Desk.fresh(p.seenAt,Date.now(),120000);
  const status=dated?'Last seen · ':'';
  const securityLabel=dated&&['passed','modeled'].includes(p.security)?'Stale data':security[p.security]||security.insufficient;
  const eligible=!dated&&p.security==='passed'&&['open','protected'].includes(p.state);
  const showPrice=!dated&&p.state!=='unpriced';
  const rr=p.stop>0&&p.target>0?(p.target/p.stop).toFixed(2)+' : 1':'—';
  const score=!dated&&numeric(p.score)?Math.round(p.score):'—';
  const pressure=!dated&&Number.isInteger(p.buys)&&Number.isInteger(p.sells)&&p.buys+p.sells>0;
  return `<article class="tr-candidate">
   <div class="tr-label">${projectLink(p)}<div class="tr-grade"><small>Evidence</small><b>${score}</b> / 100</div></div>
   <div class="tr-chips"><strong>${esc(p.label)}</strong><span class="${eligible?'gain':p.state==='blocked'?'loss':''}">${status}${esc(states[p.state]||p.state)}</span></div>
   <p class="tr-reason">${esc(p.reason||'No decision recorded.')}</p>
   ${dated?'<p>Current market values unavailable. Waiting for fresh pool data.</p>':`<dl class="tr-facts">
    ${field('Pool price',showPrice?price(p.price):'—')+field('Liquidity',amount(p.liquidity))+field('5m volume',amount(p.volume5))+field('Pool age',duration(p.ageMinutes))}
    ${field('1h volume',amount(p.volume1))+field('5m move',pct(p.change5))+field('1h move',pct(p.change1))+field('Buys / sells',!numeric(p.buyRatio)?'—':p.buyRatio.toFixed(2)+'×')}
   </dl>`}
   ${pressure?`<div class="tr-pressure"><span>${p.buys} buys</span><progress aria-label="Share of buys in five minutes" value="${p.buys}" max="${p.buys+p.sells}"></progress><span>${p.sells} sells</span></div>`:''}
   <p><b>Security · ${securityLabel}</b> · Route ${dated?'unknown':esc(p.route||'unknown')} · Est. round trip ${dated?'—':plainPct(p.friction)}</p>
   <small>${dated?'Dated or unavailable':'Observed'} ${when(p.seenAt)} · ${esc(p.observations??'—')} readings</small>
   <details><summary>Strategy thresholds &amp; pool</summary>
    ${!dated&&p.parts?`<p>${p.setupAt?'Setup '+when(p.setupAt)+' · ':''}Discovery ${esc(p.parts.discovery)}/25 · Market ${esc(p.parts.market)}/45 · Safety ${esc(p.parts.safety)}/30</p>`:''}
    ${!dated&&p.securityReason?`<p>${esc(p.securityReason)}. Reported holders after pool exclusions ${rate(p.holderShare)} · Largest ${rate(p.largestShare)} · Buy tax ${plainPct(p.buyTax)} · Sell tax ${plainPct(p.sellTax)}</p>`:''}
    ${!dated&&p.paper?`<p>${esc(p.paper.venue)} · ${p.chain==='solana'?'Slot':'Block'} ${esc(p.paper.block)} · ${when(p.paper.at)} · Two-way loss ${plainPct(p.paper.lossPct)} before allowances. Transfers untested.</p>`:''}
    <p>Net stop ${numeric(p.stop)?'−'+p.stop+'%':'—'} · Target ${numeric(p.target)?'+'+p.target+'%':'—'} · Reward / risk ${rr} · Limit ${duration(p.minutes)}</p>
    <p>${esc(p.regime||'Regime unavailable')} · First seen ${when(p.firstAt)}. Counts are 5m transactions, including repeat wallets. Costs are estimated at setup. A later observation must confirm any entry.</p>${source(p)}</details>
  </article>`;
 }
 function opportunities(b){
  const watching=tab==='watch';
  const all=(b.opportunities||[]).filter(inScope),waiting=p=>['watching','confirming','blocked'].includes(p.state);
  const list=all.filter(p=>watching?waiting(p)&&(!watchState||watchState===p.state):!waiting(p));
  const other=all.filter(p=>waiting(p)!==watching);
  const blockers=new Map();
  if(!list.length&&!watching){
   for(const c of chain?[chain]:Desk.CHAIN_IDS){
    for(const [k,n] of Object.entries(scanFor(b,c)?.rejections||{}))blockers.set(k,(blockers.get(k)||0)+n);
   }
  }
  const causes=[...blockers].sort((a,b)=>b[1]-a[1]).slice(0,3);
  const filters=watching?`<div class="tr-choice">${['','watching','confirming','blocked'].map(k=>button('reason',k,k?states[k]:'All',watchState)).join('')}</div>`:'';
  return `<div class="tr-label"><h3>${watching?'Watching & blocked':'Active opportunities'} · ${list.length}</h3>
   <span>Evidence scores summarize checks. They do not predict returns.</span></div>${filters}
   ${list.length?`<div class="tr-candidates">${list.slice(0,limit).map(r=>candidate(b,r)).join('')}</div>${more(list,'opportunities')}`:
    `<div class="tr-empty"><b>${watching?'No candidates in this view':'No active entries in this view'}</b>
     <p>${b.health?.pausedReason?esc(b.health.pausedReason):'A fresh pool, security screen and confirmation are required.'}</p>
     ${causes.length?`<div class="tr-chips"><strong>Checks skipped at last scan</strong>${causes.map(([label,n])=>`<span>${esc(label)} · ${n}</span>`).join('')}</div>`:''}
     ${button('hop',watching?'active':'watch',(watching?'Active':'Watching & blocked')+' · '+other.length,tab)}</div>`}`;
 }
 function shadow(b){
  const list=(b.shadow||[]).filter(inScope);
  return `<div class="tr-label"><h3>Research Lab · ${list.length} episodes</h3><span>Skipped and unconfirmed setups</span></div>
   <p>Changes measure the same pool from first observation. These are price moves before costs. A rise alone cannot establish that an entry and exit were available.</p>
   <div class="tr-candidates">${list.slice(0,limit).map(s=>`<article class="tr-candidate">
    <div class="tr-label">${projectLink(s)}<small>${when(s.at)}</small></div>
    <div class="tr-chips"><strong>${esc(s.label)}</strong><span>${esc(states[s.state]||s.state)}</span></div>
    <p>${esc(s.reason)} · Security ${security[s.security]||security.insufficient}</p>
    <div class="tr-intervals">${s.marks.map(m=>{
     const measured=m.status==='measured'&&numeric(m.change);
     return `<div><small>${m.minutes>=60?m.minutes/60+'h':m.minutes+'m'}</small>
      <b class="${measured?tone(m.change):''}">${measured?pct(m.change):m.status==='pending'?'Pending':'Missing'}</b>
      ${measured?'<small>'+(m.executable?'Checks met':m.exitEvidence?'Sell activity':'Unproven')+'</small>':''}</div>`;
    }).join('')}</div>
    <details><summary>Exact market</summary>${source(s)}</details></article>`).join('')||'<p>No skipped episodes recorded for this selection yet.</p>'}</div>
    ${more(list,'episodes')}`;
 }
 const performanceMoney=(label,n)=>`<div><dt>${label}</dt><dd class="${tone(n)}">${cash(n)}</dd></div>`;
 function trials(b){
  const rounds=b.experiments||[];
  if(!rounds.length)return '';
  const trialStatus={collecting:'Collecting',unresolved:'Open risk',insufficient:'Too few samples',weak:'No robust lift',repeat:'Repeat test',truncated:'Incomplete history'};
  return rounds.map((r,i)=>{
   const tests=r.results.filter(t=>t.chain===chain&&(!strategy||strategy===t.style));
   if(!tests.length)return '';
   const body=`<div class="tr-label"><h3>Entry filter tests</h3><span>${when(r.start)} – ${when(r.end)}</span></div>
    <div class="tr-cohorts">${tests.map(t=>`<div>
     <strong>${esc(b.styles.find(l=>l.key===t.style)?.label||t.style)}</strong>
     <small>${esc(t.label)} · ${esc(trialStatus[t.status]||'Pending')}</small>
     <b class="${tone(t.stressDelta)}">${numeric(t.stressDelta)?cash(t.stressDelta)+' Δ':'—'}</b>
     <small>${t.closed} closed · ${t.open} open · ${t.skipped} omitted · ${t.unknown} unknown</small>
     <small>Net ${cash(t.net)} → ${cash(t.filtered)} filtered · Stressed ${cash(t.stressFiltered)}</small>
    </div>`).join('')}</div>
    <small>Δ shows the change in net P&amp;L with 0.5% extra cost per fill. Unknowns stay in both groups. Only matched paper fills are compared, with no replacement trades.</small>`;
   return i?`<details class="tr-health"><summary>Previous 28 days</summary>${body}</details>`:body;
  }).join('');
 }
 let benchmark=null;
 function axoCosts(){
  if(chain&&chain!=='robinhood'||typeof ecoAxoToken==='undefined'||typeof ecoAxoPool==='undefined')return '';
  const q=benchmark,valid=q?.until>Date.now();
  const link=encodeURIComponent(JSON.stringify(['robinhood',ecoAxoToken,ecoAxoPool]));
  return `<section class="tr-health" data-axo-benchmark>
   <div class="tr-label"><h3>AXO pool · Robinhood</h3><button class="btn" type="button" data-trader-benchmark ${q?.loading?'disabled':''}>${q?.loading?'Checking…':'Check round trip'}</button></div>
   <div aria-live="polite">${valid?`<dl class="tr-facts">${field('ETH in',q.input)+field('ETH back',q.output)+field('Quote loss',q.loss.toFixed(2)+'%')+field('Break-even move','+'+q.hurdle.toFixed(2)+'%')}</dl>
    <small>Block ${q.block} · ${when(q.at)} · ${q.loss>4?'Blocked by the 4% loss limit':'Other checks still required'}. Break-even assumes constant proportional drag before additional gas, slippage and token taxes.</small>`:
    q?.error?'Exact quote unavailable. Try again later.':q?.until?'Quote expired. Refresh to compare costs.':''}</div>
   <p>Read-only pool estimate. Wallet transfers are untested. Holder rewards are excluded from trading returns. <button class="btn" type="button" data-trader-project="${esc(link)}">View AXO ↗</button></p></section>`;
 }
 async function measureAxo(){
  if(benchmark?.loading)return;
  benchmark={loading:true};
  const paint=()=>{
   const el=document.querySelector('[data-axo-benchmark]');
   if(!el)return;
   window.axoLayoutHold?.allowAction?.(el.querySelector('[data-trader-benchmark]'));
   refresh();
  };
  paint();
  try{
   const req=await fetch('/api/simulation?'+new URLSearchParams({chain:'robinhood',address:ecoAxoToken,pool:ecoAxoPool}),
    {cache:'no-store',signal:AbortSignal.timeout(60000)});
   const q=await req.json(),now=Date.now();
   if(!req.ok||q.status!=='quoted'||q.paperOnly!==true||q.kind!=='exact-pool-paper-v1'||q.chain!=='robinhood'||
     q.address!==ecoAxoToken||q.pool!==ecoAxoPool||!/^0x0{40}$/.test(q.quoteToken)||q.quoteDecimals!==18||
     !Number.isSafeInteger(q.block)||q.block<1||!Desk.fresh(q.receivedAt,now,90000)||q.expiresAt!==q.receivedAt+90000||q.expiresAt<=now||
     ![q.buyInRaw,q.buyOutRaw,q.sellInRaw,q.sellOutRaw].every(v=>typeof v==='string'&&/^[1-9]\d{0,77}$/.test(v))||
     q.buyOutRaw!==q.sellInRaw)throw Error('Missing pool evidence');
   const a=Number(q.buyInRaw)/1e18,b=Number(q.sellOutRaw)/1e18;
   if(b>a||!numeric(q.lossPct)||Math.abs(q.lossPct-100*(1-b/a))>.001)throw Error('Inconsistent amount');
   benchmark={at:q.receivedAt,until:q.expiresAt,block:q.block,input:a.toPrecision(5),output:b.toPrecision(5),loss:q.lossPct,hurdle:100*(a/b-1)};
   const ref=benchmark;
   setTimeout(()=>{if(benchmark===ref&&document.querySelector('[data-axo-benchmark]'))paint()},q.expiresAt-now+20);
  }catch{benchmark={error:true};}
  paint();
 }
 function performanceReview(b){
  const labels=[...b.styles,...book().styles];
  const rows=(b.performance||[]).filter(r=>r.chain===chain&&(!strategy||r.style===strategy||r.version==='control-2'));
  const cohorts=b.cohorts||[],dimensions=[...new Set(cohorts.map(r=>r.dimension))];
  const selected=dimensions.includes(segment)?segment:dimensions[0];
  const group=cohorts.filter(r=>r.dimension===selected);
  const strength={model:'Includes paper pool models',insufficient:'Early sample',weak:'Weak results',review:'Ready for review'};
  const title=v=>String(v).replace(/[_-]/g,' ').replace(/^./,s=>s.toUpperCase());
  return `<div class="tr-label"><h3>After-cost performance</h3><span>${chain?esc(axoChainNames[chain]):'All chains'} · Same evaluation window</span></div>
   <p>Net returns use fully closed trades. Compare return on deployed dollars across accounts with different sizing. Extra costs apply to every buy, partial sale and exit.</p>
   ${trials(b)}
   <details class="tr-health"><summary>How to read the comparison</summary>
    <p>Later net uses the last 30% of the shared time window by signal time. This rolling diagnostic changes as new trades arrive. Drawdown measures the largest drop from peak equity using starting capital and closed trades. Missed fills are counted since the study began.</p>
    <p>Pool models on Solana, Robinhood and Arc measure quoted amounts without a wallet transfer. Their outcomes appear separately in the breakdown. They cannot qualify a combined result for review.</p>
    <p>Review needs 20 earlier and 10 later closes across 7 decision days and 10 tokens. Each period must stay profitable after 0.5% extra per fill and removing the strongest trade, token or day. Trades crossing the split count only in total P&amp;L. Open or reserved risk keeps review pending.</p>
    <p>Entry tests freeze one rule per strategy before the fill. Each 28-day window compares the same trades with and without that filter. A repeat test requires positive stressed results and improvement in both halves. No test changes trading permissions.</p>
    <p>Stop buffer uses the 80th percentile of price overruns from the last 20 untrimmed stop exits on that chain and strategy, starting at five. It can only reduce size. A larger gap remains possible.</p>
   </details>
   <div class="tr-candidates">${rows.map(r=>`<article class="tr-candidate">
    <div class="tr-label"><strong>${esc(labels.find(l=>l.key===r.style)?.label||r.style)}</strong><small>${esc(r.version)}</small></div>
    <small>${strength[r.review]?strength[r.review]+' · ':''}${r.closed} closed · ${r.tokens} tokens · ${r.days} days · ${r.missed} missed</small>
    <dl class="tr-facts tr-pnl">${performanceMoney('Net P&L',r.closed?r.net:null)+performanceMoney('Without best',r.closed>1?r.withoutBest:null)+
     field('Win rate',r.closed?rate(r.wins/r.closed):'—')+field('Profit factor',numeric(r.profitFactor)?r.profitFactor.toFixed(2):'—')+
     performanceMoney('Per close',r.expectancy)+field('Capture',plainPct(r.capture))+field('Drawdown',plainPct(r.drawdownPct))+field('Total costs',cash(r.fees))}</dl>
    <dl class="tr-facts tr-pnl">${field('Net / debit',pct(r.roiPct))+performanceMoney('+0.5% per fill',r.stressed50)+
     performanceMoney('+1% per fill',r.stressed100)+performanceMoney('Stress + open risk',r.conservativeNet)}</dl>
    <details><summary>Trade quality &amp; exits</summary>
     <small>Stress + open risk subtracts unrecovered outlay on ${r.openCount??'—'} open and ${r.reserveCount??'—'} reserved positions from the +0.5% scenario. No credit for unsold tokens.</small>
     ${r.version===b.version?(b.stopBuffers||[]).filter(t=>t.style===r.style&&(!chain||t.chain===chain)).map(t=>`<p>${esc(axoChainNames[t.chain])} · Stop buffer ${t.samples<5?t.samples+'/5 samples':t.points.toFixed(2)+' pp · '+t.samples+' stops'}</p>`).join(''):''}
     <dl class="tr-facts">${field('Stress coverage',(r.stressCount??'—')+' / '+r.closed)+field('Stressed return',pct(r.stressRoiPct))+field('Later closes',r.holdoutCount??'—')+performanceMoney('Later +0.5%',r.holdoutStressed50)}</dl><dl class="tr-facts">
     ${field('Avg win',cash(r.meanWin))+field('Avg loss',cash(r.meanLoss))+field('Avg hold',duration(r.minutes))+field('Loss streak',r.streak??'—')+
      field('Avg peak',pct(r.mfe))+field('Avg low',pct(r.mae))+performanceMoney('Later net',r.holdoutNet)+field('Paired exits',r.paired??'—')}
    </dl><p>Change versus full exit · Fixed ${cash(r.vsFixed)} (${r.fixedPairs??r.paired??0}) · Trailing ${cash(r.vsTrail)} (${r.trailPairs??r.paired??0})</p>
    <small>Capture compares net return with the best sampled gain. Paired exits need a later quote for the alternate sale.</small></details>
   </article>`).join('')||'<p>Waiting for the first performance sample.</p>'}</div>
   ${axoCosts()}
   ${dimensions.length?`<section><div class="tr-label"><h3>Breakdown</h3><select aria-label="Group results by" data-trader-segment>${dimensions.map(d=>option(d,title(d),selected)).join('')}</select></div>
    <p>All Sniper strategies and chains combined. The selection above applies only to the strategy comparison.</p>
    <div class="tr-cohorts">${group.map(g=>`<div><strong>${esc(g.bucket)}</strong><small>${g.closed} closed · ${g.wins} wins</small>
     <b class="${tone(g.net)}">${cash(g.net)}</b><small>Ex best ${g.closed>1?cash(g.withoutBest):'—'} · Costs ${cash(g.fees)}</small></div>`).join('')}</div></section>`:''}`;
 }
 function researchRules(b){
  return `<div class="tr-rules">${b.styles.map(s=>`<section><h3>${esc(s.label)}</h3><p>${esc(s.description||'')}</p><b>Target +${s.target}% · Stop −${s.stop}% · ${s.minutes}m</b></section>`).join('')}
   <p><b>Entries.</b> A discovery is a candidate. The original pool needs a fresh security review, liquidity, two-sided activity and another qualifying reading at least 30 seconds later. Entries expire after 3 minutes or a price rise above 3% from the initial reading. Any fill still requires a later quote. A high score cannot bypass a restriction.</p>
   <p><b>Exits.</b> The protective trigger tightens as gains build. At peak net returns of 3%, 4%, 7%, 11% and 16%, the respective triggers are 0.25%, 0.5%, 3%, 7% and 12%. Trailing protection starts at 5%. An exit trigger waits for a new sellable quote and can fill below its threshold.</p>
   <p><b>Runners.</b> Eligible runners scoring at least 95 replace the full target with trims of 25% of original units at 5%, 10% and 20% net. Remaining units trail. See positions for modeled proceeds.</p>
   <p><b>Costs.</b> Modeled fees, slippage, network charges, liquidity impact and tax apply per fill. Gaps, missing sell quotes and failed exits can leave equity unpriced. No trades are sent to a wallet.</p>
   <p><b>Pool models.</b> Solana, Robinhood and Arc use exact-pool estimates for both legs. Unverified transfer taxes carry a 0.50% allowance per unknown leg. Incomplete holder coverage halves the risk budget. A model does not verify sellability.</p>
   <p><b>Outcomes.</b> The research and control books have separate paper capital. Open marks, unfilled decisions and skipped price moves never count as completed wins. No result guarantees future profit.</p>
  </div>`;
 }
 function studyScreen(b,lanes){
  if(tab==='active'||tab==='watch')return opportunities(b);
  if(tab==='performance')return performanceReview(b);
  if(tab==='shadow')return shadow(b);
  if(tab==='method')return researchRules(b);
  if(tab==='reserve')return reserves(b,lanes);
  if(tab==='strategies')return `<div class="tr-rules">${b.styles.filter(s=>!strategy||strategy===s.key).map(s=>`<section><h3>${esc(s.label)}</h3><p>${esc(s.description||'')}</p><b>Target +${s.target}% · Stop −${s.stop}% · ${s.minutes}m</b></section>`).join('')}</div>`+comparison(b,lanes);
  return transactions(b,lanes);
 }

 function markup(raw){
  const b=research?raw.study:raw;
  const head=(raw.study||research)?switcher(raw):'';
  if(!b)return '<div class="tr-board">'+head+'<p>Research data unavailable. The control book remains separate.</p></div>';
  const lanes=b.lanes.filter(l=>(!chain||chain===l.chain)&&(!strategy||strategy===l.style));
  const content=research?studyScreen(b,lanes):tab==='method'?method(b):tab==='strategies'?comparison(b,lanes):tab==='reserve'?reserves(b,lanes):tab==='operator'?'<p class="tr-note">The separate operator simulation and its own ledger appear below. Its results are excluded from AXO Trader.</p>':transactions(b,lanes);
  const n=reserveCount(lanes);
  const timestamps=[b.asOf+180001,b.health?.successAt+180001,b.health?.providerAt+180001,...lanes.map(l=>l.open?.quote?.markAt+120001),...(b.opportunities||[]).map(o=>o.seenAt+120001)];
  const next=timestamps.filter(t=>numeric(t)&&t>Date.now()).sort((a,b)=>a-b)[0]||0;
  const stats=!research||['open','closed','reserve','strategies','performance'].includes(tab)?totals(b,lanes):'';
  const health=research&&['active','watch'].includes(tab)?scanHealth(b):'';
  return '<div class="tr-board" data-trader-expiry="'+next+'" data-trader-at="'+b.asOf+'">'+head+controls(b)+health+stats+'<div class="tr-nav" role="group" aria-label="Trader views">'+Object.entries(research?studyPages:pages).map(([v,label])=>button('tab',v,v==='reserve'&&n?label+' · '+n:label,tab)).join('')+'</div>'+content+(research?tools():'')+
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
  if(key==='control'||key==='operator'){if(research)strategy='';research=false;if(key==='control')key='open';}
  if(!Object.hasOwn(pages,key)){
   if(!Object.hasOwn(studyPages,key))return;
   if(!research)strategy='';
   research=true;
  }
  watchState='';
  tab=key;limit=12;window.axoLayoutHold?.reset();render(true);
  window.AxoStreamGuide?.marketChanged();
  requestAnimationFrame(()=>{
   const el=document.querySelector('[data-card="'+cardId+'"]');
   el?.scrollIntoView({block:'start',behavior:'instant'});
   el?.querySelector('[data-trader-tab="'+key+'"]')?.focus({preventScroll:true});
  });
 }
 function refresh(){if(axoStream.type==='paper')render(true);}
 function refilter(){limit=12;window.axoLayoutHold?.reset();refresh();window.AxoStreamGuide?.marketChanged();}
 document.addEventListener('change',e=>{if(e.target.matches('[data-trader-style]')){strategy=e.target.value;refilter();}});
 document.addEventListener('change',e=>{if(e.target.matches('[data-trader-segment]')){segment=e.target.value;refilter();}});
 function jump(key){
  if(key==='flow'||key==='sentinel')return window.AxoSentinel?.go(key==='flow'?'flow':'today');
  if(key==='markets'){
   axoGoStream({type:'home'});
   window.axoDeskShowPage?.('markets');
   return;
  }
  const stream=axoCommonStreams.find(s=>s.key===key);
  if(stream)axoGoStream({type:stream.type,id:stream.id||null});
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest('.tr-board button');
  if(!btn)return;
  if(btn.hasAttribute('data-trader-tab'))show(btn.dataset.traderTab);
  else if(btn.hasAttribute('data-trader-benchmark'))void measureAxo();
  else if(btn.hasAttribute('data-trader-hop'))show(btn.dataset.traderHop);
  else if(btn.hasAttribute('data-trader-book'))show(btn.dataset.traderBook==='study'?'active':'control');
  else if(btn.hasAttribute('data-trader-reason')){watchState=btn.dataset.traderReason;refilter();}
  else if(btn.hasAttribute('data-trader-tool'))jump(btn.dataset.traderTool);
  else if(btn.hasAttribute('data-trader-chain')){chain=btn.dataset.traderChain;refilter();}
  else if(btn.hasAttribute('data-trader-more')){limit+=12;refresh();}
  else if(btn.hasAttribute('data-trader-project')){
   const [chain,address,pair]=JSON.parse(decodeURIComponent(btn.dataset.traderProject));
   axoOpenProjectStream({chain,address,pair});
  }
 });
 window.AxoTrader={refresh,show,restore,tab:()=>tab,chain:()=>chain,studyTab:()=>research?tab:null,hasStudy:()=>!!book()?.study,available:()=>!!book()};
 function expire(){
  if(document.hidden||axoStream.type!=='paper')return;
  const deadline=Number(document.querySelector('[data-trader-expiry]')?.dataset.traderExpiry);
  if(deadline&&Date.now()>=deadline)refresh();
 }
 setInterval(expire,5000);
 document.addEventListener('visibilitychange',expire);
})();
