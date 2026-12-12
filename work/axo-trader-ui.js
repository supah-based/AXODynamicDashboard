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
 const pages={open:'Positions',closed:'Closed trades',strategies:'Strategies',method:'Rules',operator:'Operator book'};
 function controls(b){
  return '<div class="tr-top"><div><b>Paper only</b> <span>'+esc(stale(b)?statuses.dated:statuses[b.status]||'Unavailable')+' · '+when(b.asOf)+'</span></div>'+
   '<label>Strategy <select data-trader-style>'+option('','All strategies',strategy)+b.styles.map(s=>option(s.key,s.label,strategy)).join('')+'</select></label></div>'+
   '<div class="tr-chain" role="group" aria-label="Paper chain">'+button('chain','','All chains',chain)+Desk.CHAIN_IDS.map(c=>button('chain',c,axoChainNames[c],chain)).join('')+'</div>';
 }
 function totals(b,lanes){
  const closed=sum(lanes,l=>l.closed),wins=sum(lanes,l=>l.wins),realized=sum(lanes,l=>l.realized),start=lanes.length*b.seed;
  const open=lanes.filter(l=>l.open),missing=open.filter(l=>!hasQuote(b,l)).length;
  const floating=missing?null:sum(open,l=>l.open.quote.pnl);
  return '<dl class="tr-totals">'+stat('Paper equity',cash(missing?null:start+realized+floating),'Started at '+cash(start))+
   stat('Realized P&L',cash(realized),closed+' closed · '+cash(sum(lanes,l=>l.costs))+' costs',tone(realized))+
   stat('Open P&L',cash(floating),open.length+' open · '+(missing?missing+' unpriced':lanes.filter(l=>l.order).length+' queued'),tone(floating))+
   stat('Win rate',closed?(100*wins/closed).toFixed(1)+'%':'—',closed?wins+' profitable / '+closed+' closed':'No exits yet')+'</dl>';
 }
 function tradeRow(b,l,t,kind){
  const open=kind==='open',closed=kind==='closed',rule=b.styles.find(x=>x.key===l.style);
  const mark=hasQuote(b,l)?l.open.quote:null;
  const value=closed?t.pnl:open?mark?.pnl:null;
  const state=closed?t.exitReason:open?(!mark?'Exit unpriced':t.exit?'Exit queued · '+t.exit.reason:'Open'):'Entry queued';
  const date=closed?t.closedAt:open?t.entryAt:t.signalAt;
  const target=closed?'Entry → exit':open?'Entry → mark':'Signal price';
  const identity=encodeURIComponent(JSON.stringify([t.chain,t.address,t.pair]));
  return '<div class="tr-line"><button type="button" data-trader-project="'+esc(identity)+'" title="'+esc(t.address+' · '+t.pair)+'"><b>'+esc(t.symbol)+' ↗</b><small>'+esc(axoChainNames[t.chain])+' · '+esc(rule.label)+'</small></button>'+
   '<div><b>'+esc(state)+'</b><small>'+when(date)+'</small>'+(t.debit&&!t.checked?'<small class="tr-caution">Checks incomplete</small>':'')+'</div><div><small>'+target+'</small><strong>'+price(t.price)+(closed?' → '+price(t.exitPrice):open?' → '+price(mark?.mark):'')+'</strong></div>'+
   '<div><small>'+(closed?'Net P&L':open?'Est. P&L':'Size limit')+'</small><b class="'+tone(value)+'">'+cash(open||closed?value:t.limit)+'</b></div>'+
   '<details><summary>Trade details</summary><p>'+esc(t.reason)+' · Signal '+when(t.signalAt)+(t.entryAt?' · Entry '+when(t.entryAt):'')+
    (closed?' · Exit signal '+when(t.exitSignalAt)+' · Net return '+pct(t.returnPct)+' · Total costs '+cash(t.costs):open?' · Time limit '+when(t.until)+' · Last mark '+when(mark?.markAt):' · Waiting for a later quote')+
    (t.debit?' · Entry cost '+cash(t.debit)+' · '+(t.checked?'Core checks observed at entry':'Incomplete checks at entry'):'')+
    ' · Target +'+rule.target+'% · Stop −'+rule.stop+'%</p><p>'+esc(t.provider||'Source unavailable')+' · '+esc(t.address)+' · Pool '+esc(t.pair)+'</p></details></div>';
 }
 function activity(b,lanes){
  const chains=[...new Set(lanes.map(l=>l.chain))];
  const pools=chains.reduce((n,c)=>n+(b.coverage?.[c]||0),0);
  const last=lanes.filter(l=>l.lastMiss).sort((a,b)=>b.lastMiss.at-a.lastMiss.at)[0];
  const miss=last?.lastMiss;
  return '<div class="tr-scans"><b>'+(b.asOf?pools+' pools checked at last scan':'Awaiting data')+'</b>'+
   '<span>'+sum(lanes,l=>l.flags)+' signals · '+sum(lanes,l=>l.missed)+' unfilled</span>'+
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
     '</p>'+button('tab','strategies','Compare strategies',tab)+'</div>');
 }
 function comparison(b,lanes){
  const ranked=lanes.filter(l=>l.stats.proven&&!l.paused&&!l.open?.missingSince).sort((a,b)=>b.stats.test-a.stats.test);
  const leader=ranked[0];
  return '<div class="tr-label"><h3>Strategy comparison</h3><span>'+(leader&&b.status==='running'&&!stale(b)?'Strongest validated paper sample · '+esc(axoChainNames[leader.chain]+' / '+laneName(b,leader)):'No validated leader yet')+'</span></div>'+
   '<div class="tr-comparison">'+lanes.map(l=>{
    const v=l.stats;
    return '<div><strong>'+esc(axoChainNames[l.chain])+' · '+esc(laneName(b,l))+'</strong><b class="'+tone(l.realized)+'">'+cash(l.realized)+'</b>'+
     '<small>'+l.closed+' closed · '+l.wins+' wins · '+l.missed+' unfilled</small><progress max="30" value="'+Math.min(v.n,30)+'" aria-label="Closed sample toward 30 trades"></progress>'+
     '<span>Earlier '+pct(v.train)+' · Later '+pct(v.test)+'</span><small>'+v.days+' days · '+v.tokens+' tokens · '+l.maxDrawdown.toFixed(1)+'% drawdown</small>'+
     '<em>'+(l.paused?'Risk limit reached':v.proven?'Validated in paper':v.risk===.5?'Size reduced':'Collecting evidence')+' · '+Math.round(v.risk*100)+'% size</em></div>';
   }).join('')+'</div>';
 }
 function method(b){
  return '<div class="tr-rules">'+b.styles.map(s=>'<section><h3>'+esc(s.label)+'</h3><p>'+esc(s.description)+'</p><b>+'+s.target+'% target · −'+s.stop+'% stop · '+s.minutes+'m timeout</b></section>').join('')+
   '<p>Each chain tests three independent $500 accounts. The screen requires $50k liquidity, $2k volume and 20 trades in 5m, a reported market cap up to $25M and a 5m rise of 0.5–20%. It skips paid boosts, reported restrictions and extreme moves of +100% or more in 1h. Contract and route evidence can be incomplete.</p>'+
   '<p>Each order waits for a new pool observation. Entry expires after 3m or a move above +3%. Each side models 0.30% fees, 0.30% slippage, liquidity impact and a $0.05 network allowance. Actual gas, taxes, routing, MEV and failed transactions may differ. Stops can slip. A missing exit leaves the position open and its value unknown.</p>'+
   '<p>Trade size is capped at $50, 10% of available cash, 0.1% of liquidity and 0.5% of 5m volume. Initial size is 75% of that cap. Ten weak trades reduce size to 50%. A 5% daily or 20% overall realized loss halts entries for that account.</p>'+
   '<p>Earlier and later averages split the last 60 closed returns in time order. Full paper size requires 30 exits, 10 tokens, 7 active days, positive earlier returns, later and overall averages above 1%, realized drawdown under 10% and profitability without the best trade. A positive recent average is also required. This is exploratory evidence. Live trading stays disabled.</p></div>';
 }
 function markup(b){
  const lanes=b.lanes.filter(l=>(!chain||chain===l.chain)&&(!strategy||strategy===l.style));
  const content=tab==='method'?method(b):tab==='strategies'?comparison(b,lanes):tab==='operator'?'<p class="tr-note">The separate operator simulation and its own ledger appear below. Its results are excluded from AXO Trader.</p>':transactions(b,lanes);
  return '<div class="tr-board" data-trader-at="'+b.asOf+'">'+controls(b)+totals(b,lanes)+'<div class="tr-nav" role="group" aria-label="Trader views">'+Object.entries(pages).map(([v,label])=>button('tab',v,label,tab)).join('')+'</div>'+content+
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
