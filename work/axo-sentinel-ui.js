/* AXO Sentinel. Public research and private, wallet-scoped forward tests. */
(()=>{
 'use strict';
 const M=AxoSentinelModel,D=AxoTradingDesk,k=D.poolKey,now=Date.now;
 const id='stream-data-sentinel',pages={today:'Today',watches:'Monitors',flow:'Smart money',plans:'Paper plans',lab:'Intelligence Lab'};
 const q=s=>document.querySelector(s),sample=()=>window.axoDeskSnapshot?.().sample,rows=()=>sample()?.rows||[];
 const wallet=()=>axoHolderMatches()?axoHolderAccess.wallet:'';
 const date=t=>t?new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
 const usd=(v,compact=false)=>Number.isFinite(v)?v.toLocaleString('en-US',{style:'currency',currency:'USD',notation:compact?'compact':'standard',maximumFractionDigits:2}):'—';
 const cash=v=>Number.isFinite(v)?usd(v/100):'—',pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(1)+'%':'—';
 const rate=v=>Number.isFinite(v)?Math.round(v*100)+'%':'—',price=v=>v>0?'$'+Number(v.toPrecision(5)):'—';
 const short=s=>s?s.slice(0,6)+'…'+s.slice(-4):'—',chainName=c=>axoChainNames[c]||'All chains';
 const label=p=>p.symbol||p.name||short(p.address);
 const tone=n=>n>0?'sx-up':n<0?'sx-down':'';
 const stat=(l,v,n)=>'<div class="sx-stat"><small>'+esc(l)+'</small><strong class="'+tone(n)+'">'+esc(String(v))+'</strong></div>';
 const note=s=>'<p class="sx-note">'+esc(s)+'</p>';
 const btn=(text,key,v='',css='',more='')=>'<button type="button" class="'+css+'" data-sx-'+key+'="'+esc(v)+'" '+more+'>'+esc(text)+'</button>';
 const grid=html=>'<div class="sx-grid">'+html+'</div>';
 const stats=html=>'<div class="sx-stats">'+html+'</div>';
 const box=(heading,inside,tag='')=>'<section class="sx-box"><header><h4>'+esc(heading)+'</h4>'+tag+'</header>'+inside+'</section>';
 const line=(l,r='')=>'<div class="sx-line"><div>'+l+'</div><div>'+r+'</div></div>';
 const actions=html=>'<div class="sx-actions">'+html+'</div>';
 const linkTo=(text,type)=>btn(text+' ↗','nav',type);
 const project=(p,name)=>btn(name||label(p),'open',k(p),'sx-token')+'<small>'+esc(chainName(p.chain))+'</small>';
 const projects=()=>rows().map(r=>r.project);
 const selected=()=>axoStream.type==='project'&&(axoStreamProject||axoStream.project);
 const resolve=key=>projects().find(p=>k(p)===key);
 const match=p=>!chain||p.chain===chain;
 const choose=(v,t,active)=>'<option value="'+esc(String(v))+'"'+(active?' selected':'')+'>'+esc(t)+'</option>';
 const networks=value=>['',...M.chains].map(c=>choose(c,chainName(c),value===c)).join('');
 let tab='today',chain='',hours=1,pub=null,mine=null,owner=wallet(),error='',personalError='',busy=false,generation=0,readSeq=0;
 let since,lastCheck=0,loading=false,dirty=false,away=0;
 const unread=()=>mine?.alerts.filter(a=>!a.read)||[];
 function session(){
  const key='axo-sentinel-visit:'+(owner||'public');
  try{
   since=Number(sessionStorage.getItem(key))||Number(localStorage.getItem(key))||now()-86400000;
   if(since>now()||since<now()-30*86400000)since=now()-86400000;
   sessionStorage.setItem(key,String(since));localStorage.setItem(key,String(now()));
  }catch{since=now()-86400000;}
 }
 function listing(scope){
  const list=scope==='watchlist'?axoWatch:portfolioState.key===portfolioKey()&&axoWallet?[...portfolioState.data.values()].flatMap(d=>d.holdings||[]):[];
  const items=new Map();
  for(const p of list)if(!p.native&&p.address&&M.chains.includes(p.chain)){
   try{const item=AxoStreamSchema.exact({chain:p.chain,address:p.address});items.set(D.tokenKey(item),item);}catch{}
  }
  return [...items.values()];
 }
 const top=()=>D.rankedSignals(sample()?.signals,chain,1,now()).filter(s=>resolve(s.key)).slice(0,3);
 function changes(){
  const watch=new Set(listing('watchlist').map(D.tokenKey)),held=new Set(listing('portfolio').map(D.tokenKey));
  const recent=(pub?.changes||[]).filter(e=>e.toAt>=since&&match(e));
  const personal=recent.filter(e=>e.kind==='project'&&(held.has(D.tokenKey(e))||watch.has(D.tokenKey(e))));
  const changed=e=>line((e.pool&&e.address?project(e,e.symbol):'<b>'+esc(e.symbol||chainName(e.chain))+'</b>')+
   '<small>'+esc(axoChangeLabels[e.metric]||e.metric)+' · '+date(e.toAt)+'</small>','<b class="'+tone(e.change)+'">'+pct(e.change)+'</b>');
  const others=recent.filter(e=>!personal.includes(e)&&['project','chain'].includes(e.kind));
  return box('What did I miss?',note('Since '+date(since)+' · latest 60 recorded changes')+
   (others.slice(0,4).map(changed).join('')||note('No new recorded market shifts for this view.')),linkTo('All changes','changes'))+
   box('My projects',stats(stat('Watched',watch.size)+stat('Loaded holdings',held.size))+
    (personal.slice(0,4).map(changed).join('')||note(held.size?'No matching changes in this window.':'Load Portfolio to include your holdings.'))+
    actions(linkTo('Watchlist','watchlist')+linkTo('Portfolio','portfolio')));
 }
 function today(){
  const leads=top(),news=(axoNewsData().items||[]).filter(a=>!a.promotional&&a.publishedAt>=since&&a.publishedAt<=now()&&(!chain||a.chains?.includes(chain)));
  const topics=new Map();
  for(const a of news)for(const t of a.topics||[])topics.set(t.label,(topics.get(t.label)||0)+1);
  const lanes=(sample()?.trader?.lanes||[]).filter(match);
  const total=f=>lanes.length?lanes.reduce((n,t)=>n+(f(t)||0),0):null;
  const net=total(t=>t.realized);
  return (unread().length?alerts(unread().filter(a=>match(a.identity)).slice(0,3),true):'')+
   box('Top setups',leads.length?'<div class="sx-leads">'+leads.map(s=>{
    const p=resolve(s.key);
    if(window.AxoMarkets)return '<article>'+AxoMarkets.card(p,{context:sample().signals.patterns?.[s.pattern]||'Setup'})+
     actions(btn('Monitor','watch',s.key)+btn('Plan ↗','plan',s.key))+'</article>';
    return '<article>'+line(project(p),'<strong class="sx-score">'+s.conviction+'<small>/100</small></strong>')+
     '<b>'+esc(({strength:'Steady climb',reclaim:'Dip recovery',momentum:'Momentum',early:'Opening activity'})[s.pattern]||s.pattern)+' · '+(s.stage==='review'?'Review':'Watch')+'</b>'+
     line('<b>'+price(p.price)+'</b>','<b class="'+tone(p.change1)+'">'+pct(p.change1)+' · 1h</b>')+trend(s)+
     note((s.blockers?.[0]||'Recheck below '+price(s.floor))+' · '+date(s.observedAt))+
     actions(btn('Monitor','watch',s.key)+btn('Plan ↗','plan',s.key))+'</article>';
   }).join('')+'</div>':note('No fresh setups match. Waiting for new evidence.'),linkTo('Desk','home'))+
   grid(changes()+box('News & narratives',([...topics].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name,n])=>line('<b>'+esc(name)+'</b>',n+' articles')).join('')||
    note('No matching topic updates.'))+(news.length?note(news[0].title):''),linkTo('News','news'))+
    box('AXO Trader',stats(stat('Realized · paper',cash(net),net)+stat('Open',total(t=>Number(!!t.open))??'—')+
     stat('Closed',total(t=>t.closed)??'—'))+note('Shared paper account · lifetime, after modeled costs.'),linkTo('Trades','paper')));
 }
 function alerts(list,brief=false){
  if(!list.length)return brief?'':box('Alert inbox',note('New triggers will appear here after a baseline and a later qualifying quote.'));
  return box(brief?'New alerts':'Alert inbox',list.map(a=>'<article class="sx-event">'+line(project(a.identity,a.symbol),
   '<b>'+esc(a.timing)+'</b><small>'+date(a.at)+'</small>')+
   '<b>'+esc(a.title)+(a.conviction!=null?' · '+a.conviction+'/100':'')+'</b>'+
   note(a.why+' · '+a.provider+(a.price?' · '+price(a.price):''))+(a.risk?note(a.risk+(a.floor?' · Floor '+price(a.floor):'')):'')+
   actions(btn('Review','open',k(a.identity))+btn('Paper plan','plan',k(a.identity))+btn('Dismiss','dismiss',a.id))+'</article>').join(''),
   brief?btn('View inbox','page','watches'):btn('Mark all read','read'));
 }
 const ruleInfo={
  move:'A 10% rise or fall since the last checkpoint, a 20% drop in USD liquidity or a new risk flag. The price resets on a trigger.',
  return:'Positive 1h move, at least +1% in 5m, 1.5× volume pace and 8 trades.',
  growth:'Pool under 24h with rising holder count and growing USD liquidity.',
  conviction:'A setup clears the review checks and reaches your conviction threshold. Scores measure evidence strength.',
  risk:'A risk flag appears, five-minute price drops 8%, or USD liquidity declines at least 15%.'
 };
 function watches(){
  const rules=(mine?.rules||[]).filter(r=>!chain||!r.chain||match(r));
  const muted=mine?.mutedUntil>now();
  return box('Monitor a change',actions(Object.entries(M.modes).map(([key,title])=>btn('+ '+title,'rule',key)).join(''))+
   note('Runs for 7 days, including while you’re away. Alerts fire on changes in sampled pools, at most once per hour per pool and rule.'))+
   grid(box('My monitors',rules.map(r=>{
    const off=r.paused||r.until<=now(),p=r.identity;
    return '<article class="sx-event">'+line('<b>'+esc(M.modes[r.kind])+'</b><small>'+esc(chainName(r.chain))+' · '+esc(r.scope)+
     (p?' · '+esc(label(resolve(k(p))||p)):r.tokenCount?' · '+r.tokenCount+' tokens':'')+'</small>',
     '<b>'+(r.paused?'Paused':off?'Ended':r.covered+' pools')+'</b>')+
     note((r.kind==='conviction'?r.min+'/100 · ':'')+ruleInfo[r.kind])+note('Checked '+date(r.checkedAt)+' · Ends '+date(r.until))+
     (r.matches?.length?'<b>Matching now</b>'+r.matches.map(m=>line(project(m.identity,m.symbol)+note(m.why),btn('Review','open',k(m.identity)))).join(''):'')+
     actions(btn(off?'Renew 7d':'Pause',off?'resume':'pause',r.id)+btn('Remove','remove',r.id))+'</article>';
   }).join('')||note('No active rules for this selection. Try asking Axo to alert you when momentum returns.'))+
   box('Browser notifications',note('Optional · one browser per wallet. Generic messages only, at most once every 30 minutes. Your inbox keeps individual alerts.')+
    (mine?.delivery?note('Last delivery status · '+mine.delivery):'')+
    actions(mine?.notifications?btn(muted?'Resume push':'Quiet for 24h','mute')+btn('Disable','unpush'):btn('Enable notifications','push'))))+
   alerts((mine?.alerts||[]).filter(a=>match(a.identity)));
 }

 // A lookup stays in this form. It must never enter a URL, a monitor,
 // signed workspace, portfolio, research queue or telemetry.
 function inspector(){
  return box('Wallet Inspector',
   '<form class="sx-inspector" data-sx-inspector autocomplete="off">'+
   '<select aria-label="Address network">'+M.chains.map(c=>choose(c,chainName(c),c===(chain||'base'))).join('')+'</select>'+
   '<input type="text" aria-label="Public wallet address" placeholder="Paste a public address" spellcheck="false" autocapitalize="off" autocomplete="off">'+
   '<button type="submit" class="sx-primary">Inspect</button><button type="reset">Clear</button>'+
   '<div role="status" aria-live="polite"></div></form>'+
   note('Checks only public samples already loaded on this device. Use a public address, never a private key.'),
   '<small>Local lookup</small>');
 }
 function inspectorAddress(form){
  const c=form.querySelector('select').value,value=form.querySelector('input').value.trim();
  return M.chains.includes(c)&&window.AxoHatcheryNetworks?.exact(c,value);
 }
 function walletEvidence(ref){
  const same=(chain,address)=>chain===ref.chain&&AxoHatcheryNetworks.exact(chain,address)?.address===ref.address;
  const f=pub?.flow?.enabled&&!pub.flow.fault?pub.flow:null;
  const w=f?.wallets.find(v=>same(v.chain,v.wallet)),checks=new Map(),balances=[];
  const poolId=p=>{try{return AxoStreamSchema.exact(p,true);}catch{return null;}};
  for(const t of [...(w?.history||[]),...(f?.pools||[]).map(p=>p.large)]){
   if(!t?.tx||!same(t.chain,t.wallet)||!poolId(t)||!D.fresh(t.at,now(),7*86400000)||checks.has(t.tx))continue;
   checks.set(t.tx,t);
  }
  // Read cached public project dossiers directly. Calling axoProgressState
  // would schedule a fetch and disclose interest in the project.
  if(typeof axoIntel!=='undefined')for(const [key,d] of axoIntel.dossiers){
   const cohort=d.progress?.largeWallets,identity=poolId(cohort?.identity);
   if(!identity||identity.chain!==ref.chain||k(identity)!==key||!poolId(d.identity)||k(d.identity)!==key)continue;
   const hit=cohort.positions?.find(v=>same(identity.chain,v.account)&&v.at>0&&v.at<=now());
   if(hit)balances.push({hit,identity});
  }
  const trades=[...checks.values()].sort((a,b)=>b.at-a.at).slice(0,6);
  let html=line('<b>'+esc(chainName(ref.chain))+' · '+esc(short(ref.address))+'</b>',
   btn('Open explorer ↗','explorer','','','title="Open the public address on the chain explorer"'));
  if(w)html+=stats(stat('Checked trades',w.trades)+stat('Early buys',w.early)+stat('Matched sales',w.closed)+
   stat('Gross ROI',pct(w.roi),w.roi))+note('Up to 7 days · '+date(f.at)+' snapshot. Sampled sales before fees. Senders can be routers or bots.');
  if(trades.length)html+=trades.map(t=>line(project(t,t.symbol)+'<small>'+date(t.at)+'</small>',
   '<b class="'+(t.side==='buy'?'sx-up':'sx-down')+'">'+esc(t.side)+' '+usd(t.usd)+'</b><small>'+(t.verified?'RPC checked':'Feed only')+'</small>')).join('');
  if(balances.length)html+='<b>Public balance observations</b>'+balances.sort((a,b)=>b.hit.at-a.hit.at).slice(0,6).map(({hit,identity})=>
   line(project(identity,resolve(k(identity))?.symbol||short(identity.address))+'<small>'+date(hit.at)+'</small>',
    '<b>'+esc(String(hit.amount))+' tokens</b><small>'+(now()-hit.at>1800000?'Dated · ':'')+'Block or slot '+esc(String(hit.block))+'</small>')).join('');
  if(!w&&!trades.length&&!balances.length)html+=note('No matching address in the loaded sample. Activity and balances elsewhere are unknown.');
  return html;
 }
 function inspect(form){
  const ref=inspectorAddress(form),status=form.querySelector('[role=status]');
  status.innerHTML=ref?walletEvidence(ref):note('Enter a valid public address for '+chainName(form.querySelector('select').value)+'.');
  requestAnimationFrame(layout);
 }
 document.addEventListener('submit',e=>{
  if(!e.target.matches('[data-sx-inspector]'))return;
  e.preventDefault();inspect(e.target);
 });
 for(const type of ['input','change','reset'])document.addEventListener(type,e=>{
  const form=e.target.closest?.('[data-sx-inspector]');
  if(!form)return;
  form.querySelector('[role=status]').replaceChildren();requestAnimationFrame(layout);
 });
 function flow(){
  const f=pub?.flow;
  if(!f||!f.enabled||f.fault)return inspector()+box('Wallet activity',note('Public trade sampling is unavailable.'));
  const pools=f.pools.filter(a=>match(a.identity)),wallets=f.wallets.filter(match);
  const bar=(a,b)=>'<div class="sx-track" role="img" aria-label="Buy share '+rate(a/(a+b))+'"><i style="width:'+100*a/(a+b)+'%"></i></div>';
  return inspector()+box('Rotation · reported buys minus sells',note('Compare the last 30 minutes with the prior 30. Coverage varies by pool. These samples cannot establish transfers between chains.')+
   '<div class="sx-net">'+f.networks.filter(match).map(n=>'<article><b>'+esc(chainName(n.chain))+'</b>'+
    '<strong class="'+tone(n.last)+'">'+usd(n.last,true)+'</strong><small>Prior '+usd(n.prior,true)+'</small>'+
    (n.count?bar(n.buys,n.sells):'')+'<small>'+n.checked+' / '+n.count+' checked · 1h</small><small>'+
     (!n.available?'Feed pending':date(n.sampledAt))+'</small></article>').join('')+'</div>')+
   grid(box('Pool clusters · 1h',pools.slice(0,10).map(p=>'<article class="sx-event">'+line(project(p.identity,p.symbol),'<b>'+esc(p.label)+'</b>')+
    bar(p.buys,p.sells)+line('<b class="sx-up">'+usd(p.buys,true)+' buys</b><small>'+p.buyers+' senders</small>',
     '<b class="sx-down">'+usd(p.sells,true)+' sells</b><small>'+p.sellers+' senders</small>')+
    note(p.verified+' RPC checks · '+p.early+' buys in first 6h · '+date(p.at))+
    (p.caution?note(p.caution):'')+
    '<details><summary>Largest trade · '+usd(p.large.usd,true)+'</summary>'+note(p.large.side+' · '+date(p.large.at)+' · '+(p.large.verified?p.large.provider:'Feed only'))+
     note(p.large.tx)+'</details></article>').join('')||note('Waiting for current pool trades.'))+
   box('Wallet history · up to 7 days',note('RPC corroborated activity only. A sender may be a bot or router. Matched sales use sampled average cost before fees. History is incomplete.')+
    (wallets.slice(0,12).map(w=>'<article class="sx-event">'+line(btn(short(w.wallet),'inspect',w.chain+':'+w.wallet,'sx-token','title="Inspect this sender"')+'<small>'+esc(chainName(w.chain))+'</small>',
     '<b class="'+tone(w.roi)+'">'+pct(w.roi)+'</b><small>'+(w.qualified?'Repeated gains':esc(w.caution))+'</small>')+
     note(w.trades+' trades · '+w.early+' early buys · '+w.wins+'/'+w.closed+' profitable sales')+
     '<details><summary>Latest '+esc(w.latest.side)+' · '+esc(w.latest.symbol)+'</summary>'+note(w.wallet)+note(date(w.latest.at)+' · '+usd(w.latest.usd)+' · '+w.latest.provider)+
      note(w.tokens+' matched tokens · '+w.rapid+' rapid flips · '+w.unmatched+' missing entries')+
      w.history.map(t=>line(btn(t.symbol,'open',k(t),'sx-token')+'<small>'+date(t.at)+'</small>',
       '<b class="'+(t.side==='buy'?'sx-up':'sx-down')+'">'+esc(t.side)+' '+usd(t.usd,true)+'</b><small>'+esc(t.provider)+'</small>')).join('')+
      '</details></article>').join('')||
      note('No sender and token movements corroborated yet.'))))+
    note('Source · GeckoTerminal pool trades. Clusters need at least three distinct checked senders in 15m. Repeated gains require five matched sales across three tokens, a positive gross result and no rapid flips or missing entries.');
 }
 function plans(){
  const data=(mine?.plans||[]).filter(t=>match(t.identity)),closed=data.filter(t=>t.status==='closed');
  const net=closed.reduce((n,t)=>n+t.pnl,0);
  const card=t=>{
   const live=t.status==='open',waiting=t.status==='waiting',value=live?t.mark?.pnl:t.pnl;
   return box(t.symbol+' · '+chainName(t.identity.chain),line('<b>'+esc(t.status)+' · '+usd(t.config.amount)+'</b>','<b class="'+tone(value)+'">'+cash(value)+'</b>')+
    (t.price?stats(stat('Entry',price(t.price))+stat('Stop',price(t.stop))+stat('Left',rate(t.remaining/1e6))):
     note('Entry '+price(t.low)+' – '+price(t.high)))+
    note(t.config.targets.map(x=>'+'+x+'%').join(' / ')+' · Trail '+t.config.trail+'%')+
    note((t.exit?'Queued · '+t.exit.reason+' · ':'')+(t.note||'')+(live&&!t.mark?' Awaiting exit depth. ':'')+
     (live||waiting?' Until '+date(t.until):' '+date(t.closedAt||t.lastAt)))+
    '<details><summary>Execution history · '+t.legs.length+' exits</summary>'+
     note('Created '+date(t.createdAt)+' · '+t.provider+' · Total costs '+cash(t.fees))+
     (t.entryAt?note('Filled '+date(t.entryAt)+' · '+cash(t.debit)):'')+
     t.legs.map(l=>line('<b>'+esc(l.reason)+' · '+rate(l.parts/1e6)+'</b><small>'+date(l.at)+' · '+price(l.price)+'</small>',cash(l.net))).join('')+
    '</details>'+actions(btn('Review pool','open',k(t.identity))+
     (waiting?btn('Cancel entry','cancel',t.id):live?btn('Queue full exit','exit',t.id):'')));
  };
  return box('My paper account',stats(stat('Closed P&L',closed.length?cash(net):'—',net)+stat('Closed',closed.length)+
   stat('Open',data.filter(t=>t.status==='open').length)+stat('Waiting',data.filter(t=>t.status==='waiting').length))+
    note('Private simulations, separate from AXO Trader. Open P&L uses a modeled exit. A trigger waits for the next eligible quote and can fill worse than your stop.'),
    btn('+ New plan','plan','','sx-primary'))+
    (data.length?grid(data.map(card).join('')):note('Choose a pool and preview a plan. Paper only. No wallet trades.'))+
    actions(linkTo('AXO Trader','paper'));
 }
 function lab(){
  const l=pub?.lab,g=l?.groups.find(r=>r.chain===(chain||null)),s=sample()?.signals,summary=s?.breakdown?.find(r=>r.chain===(chain||null)),v=pub?.review;
  if(!g)return note('Waiting for the outcome ledger.');
  const result=r=>{
   const b=r.results[hours];
   return box(r.band+' conviction','<strong class="sx-number '+tone(b.median)+'">'+(b.rate==null?'Collecting':rate(b.rate)+' positive')+'</strong>'+
    (b.interval?note('95% interval · '+b.interval.map(rate).join(' – ')):note('Sample below reporting threshold'))+
    stats(stat('Median net',pct(b.median),b.median)+stat('Coverage',rate(b.coverage))+stat('Exits',b.resolved))+
    note(b.wins+' wins · '+b.losses+' losses · '+b.flat+' flat · '+b.pending+' open · '+b.missing+' missing')+
    note(b.assets+' tokens · '+b.days+' days · '+b.benchmarked+' BTC comparisons · median excess '+pct(b.btcExcess)));
  };
  const adjusts=(s?.adjustments||[]).filter(a=>match(a)&&a.hours===hours);
  const review=(group,label)=>(v?.examples?.[group]||[]).slice(0,3).map(e=>line(project(e,e.symbol)+'<small>'+label+' · '+date(e.at)+'</small>',
    '<b class="'+tone(e.returnPct)+'">'+pct(e.returnPct)+'</b><small>'+e.horizon+'h gross</small>')).join('');
  return box('Signal outcomes · 30 days',note(g.issued+' calls · '+l.costBps+' bps fees and slippage each side. Win rates require 30 exits, 8 tokens, 7 days and 80% follow-up. Historical paper outcomes only.')+
   '<div class="sx-leads">'+g.rows.map(result).join('')+'</div>',actions([1,6].map(h=>btn(h+'h','hours',String(h),h===hours?'sx-primary':'')).join('')))+
   box('Pattern performance',g.patterns.map(p=>{
    const a=p.results[hours];
    return line('<b>'+esc(p.label)+'</b><small>'+p.issued+' calls · '+a.resolved+' exits · '+a.missing+' missing</small>',
     '<b class="'+tone(a.median)+'">'+(a.resolved?pct(a.median)+' median':'—')+'</b><small>'+(a.rate==null?'Collecting':rate(a.rate)+' positive')+'</small>');
   }).join(''))+
   grid(box('Dated calls',(summary?.recent||[]).slice(0,8).map(c=>{
    const a=c.results[hours];
    return line(project(c,c.symbol)+'<small>'+date(c.issuedAt)+' · '+c.conviction+'/100</small>',
     '<b class="'+tone(a?.net)+'">'+(!a?'Pending':a.missing?'Missing':pct(a.net))+'</b><small>'+date(a?.observedAt||a?.at)+'</small>');
   }).join('')||note('No recorded calls in this view.'))+
   box('Ranking adjustments',note('Weak results or incomplete follow-up can lower a pattern’s rank for the selected window.')+
    (adjusts.map(a=>line('<b>'+esc(chainName(a.chain))+' · '+esc(a.pattern)+'</b><small>'+esc(a.band)+' · '+a.resolved+' exits</small>',
     '−'+a.penalty+' pts')).join('')||note('No active deductions.'))))+
   box('Three-day review · all chains',v?.ready?stats(stat('Missed candidates',v.missed??'—')+stat('Failed signals',v.failed??'—')+
    stat('Gaps',v.gaps??'—')+stat('Unresolved',v.unresolved??'—'))+note('As of '+date(v.asOf)+' · Separate strategy observations')+
     review('misses','Miss')+review('failures','Failure'):note('Waiting for a full review window.'),linkTo('Full review','research-review'));
 }

 const dialog=document.createElement('dialog');
 dialog.className='sx sx-dialog';dialog.setAttribute('aria-labelledby','sx-title');document.body.append(dialog);
 let draft,quotes;
 function form(){
  const data=Object.fromEntries(new FormData(dialog.querySelector('form')));
  if(draft.type==='watch'){
   const d={action:'watch',kind:data.kind,scope:data.scope,chain:data.chain,min:data.kind==='conviction'?Number(data.min):75};
   if(d.scope==='pool'){
    if(!data.pool)throw Error('Choose a pool from the desk.');
    d.identity=AxoStreamSchema.exact(quotes.get(data.pool),true);
   }else if(d.scope!=='market'){
    d.tokens=draft[d.scope].filter(p=>!data.chain||p.chain===data.chain);
    if(!d.tokens.length)throw Error('Load your '+d.scope+' for this network first.');
    if(d.tokens.length>100)throw Error('Narrow this list to 100 tokens or fewer using the network filter.');
   }
   return d;
  }
  const p=quotes.get(data.pool);
  if(!p)throw Error('Select a pool with a current quote.');
  const config=M.config({amount:+data.amount,low:+data.low,high:+data.high,stop:+data.stop,trail:+data.trail,
   hours:+data.hours,targets:data.targets.trim().split(/[,\s]+/).map(Number)});
  return {action:'plan',identity:AxoStreamSchema.exact(p,true),config,provider:p.provider,reference:p.price,at:p.seenAt};
 }
 function trend(s){
  const points=s?.points;
  if(!points||points.length<3||points.some(([at,v],i)=>!Number.isFinite(v)||v<=0||i>0&&(at<=points[i-1][0]||at-points[i-1][0]>600000)))return '';
  const values=points.map(a=>a[1]),lo=Math.min(...values),hi=Math.max(...values);
  const from=points[0][0],to=points.at(-1)[0],minutes=Math.round((to-from)/60000);
  const path=points.map(([at,v])=>(3+234*(at-from)/(to-from)).toFixed(1)+','+(lo===hi?22:39-34*(v-lo)/(hi-lo)).toFixed(1)).join(' ');
  return '<svg class="sx-trend '+tone(values.at(-1)-values[0])+'" viewBox="0 0 240 44" role="img" aria-label="'+
   minutes+' minute price trend, '+price(lo)+' to '+price(hi)+'"><polyline points="'+path+'" stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'+
   '<small>'+minutes+'m · '+points.length+' pool readings</small>';
 }
 function scenario(c,p,move){
  const t=M.scenario(c,p.price,p.liquidity,move);
  return line('<b>'+pct(move)+' · '+price(t.price)+'</b><small>'+t.hit+' targets · '+rate(t.left)+' remaining</small>',
   '<b class="'+tone(t.net)+'">'+cash(t.net)+'</b><small>Modeled P&amp;L</small>');
 }
 function chart(c,p){
  const v=M.preview(c,p.price,p.liquidity);
  const levels=[-c.stop,0,...c.targets],min=Math.min(c.low,-c.stop),max=Math.max(c.high,...c.targets);
  const x=n=>20+404*(n-min)/(max-min);
  const ticks=levels.map((n,i)=>'<circle cx="'+x(n)+'" cy="31" r="5" fill="'+(i===0?'var(--ax-red)':i===1?'var(--ax-text)':'var(--ax-action)')+'"/>').join('');
  return '<div class="sx-preview"><small>Reference · '+price(p.price)+' · '+date(p.seenAt)+' · '+esc(p.provider)+'</small>'+
   trend(sample()?.signals?.live.find(s=>s.key===k(p)&&s.provider===p.provider&&s.observedAt<=p.seenAt))+
   '<svg viewBox="0 0 444 59" role="img" aria-label="Entry range and planned exit prices relative to reference">'+
   '<rect x="'+x(c.low)+'" y="12" width="'+(x(c.high)-x(c.low))+'" height="37" fill="currentColor" opacity=".15" rx="4"/>'+
   '<path d="M20 31H424" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="3 3"/>'+ticks+'</svg>'+
   line('<b class="sx-down">Stop '+price(v.stop.price)+'</b>','<b class="sx-up">Final '+price(v.goals.at(-1).price)+'</b>')+
   '<label>Explore a price move<input type="range" min="'+min+'" max="'+max+'" step="0.5" value="0" data-sx-move></label>'+
   '<output aria-live="polite">'+scenario(c,p,0)+'</output>'+
   note('Assumes a direct move, taking targets crossed and selling the rest at the slider price. Excludes trailing and time exits.')+
   note('Entry zone '+price(v.low)+' – '+price(v.high)+' · '+usd(p.liquidity,true)+' depth')+
   stats(stat('At stop',cash(v.loss),v.loss)+stat('All targets',cash(v.upside),v.upside)+stat('Target costs',cash(v.fees)))+
   v.goals.map(t=>line('<b>+'+t.pct+'%</b> · '+price(t.price),cash(t.net)+' net sale')).join('')+
   note('Equal portions. Trailing stop activates after +'+c.trail+'% from actual entry. Estimates assume fills at these levels, unchanged liquidity and a modeled cost each way. Gaps can increase losses.')+'</div>';
 }
 function preview(){
  const f=dialog.querySelector('form'),a=f.elements,watch=draft.type==='watch',out=dialog.querySelector('[data-sx-preview]');
  const pool=!watch||a.scope.value==='pool';
  a.pool.parentNode.hidden=!pool;
  if(watch)a.min.parentNode.hidden=a.kind.value!=='conviction';
  const p=quotes.get(a.pool.value);
  let html=watch?note(ruleInfo[a.kind.value]):'';
  if(pool&&p)html+=note(chainName(p.chain)+' · '+p.address+' · Pool '+(p.pair||p.pool));
  try{
   const body=form();
   if(watch)html+=note((body.tokens?body.tokens.length+' token IDs saved as a fixed list. Later edits need a new monitor. ':'')+
    'Seven days · runs while away. The first reading sets a baseline. No trade orders.');
   else{
    html+=chart(body.config,p);
    if(!D.fresh(p.seenAt,now(),180000))throw Error('Quote expired. Close and reopen the planner for a fresh quote.');
    const limit=Math.min(p.volume5/100,p.liquidity/200);
    if(!Number.isFinite(limit)||body.config.amount>limit)throw Error('Size limit at current depth and 5m volume · '+usd(limit));
   }
   a.submitPlan.disabled=busy;
  }catch(e){html+=note(e.message);a.submitPlan.disabled=true;}
  out.innerHTML=html;
 }
 function fillPools(preferred=''){
  const f=dialog.querySelector('form').elements;
  f.pool.innerHTML=choose('','Select an exact pool',!preferred)+[...quotes.values()].filter(p=>!f.chain.value||p.chain===f.chain.value)
   .map(p=>choose(k(p),label(p)+' · '+chainName(p.chain)+' · '+short(p.pair||p.pool),k(p)===preferred)).join('');
 }
 function preset(name){
  const f=dialog.querySelector('form').elements;
  for(const [key,value] of Object.entries(M.presets[name]))f[key].value=String(value);
  preview();
 }
 function open(type,cmd={}){
  const watch=type==='watch',p=cmd.project,scope=p?'pool':cmd.scope||'market';
  const activeChain=p?.chain||cmd.chain||chain||'';
  const field=(title,key,input)=>'<label>'+title+'<'+input+' name="'+key+'"></label>';
  const select=(title,key,options)=>'<label>'+title+'<select name="'+key+'">'+options+'</select></label>';
  const numeric=(title,key,min,max)=>field(title,key,'input type="number" step="any" min="'+min+'" max="'+max+'" required');
  quotes=new Map(projects().map(p=>[k(p),{...p}]));
  if(p&&!quotes.has(k(p)))quotes.set(k(p),{...p});
  draft={type,portfolio:listing('portfolio'),watchlist:listing('watchlist')};
  dialog.innerHTML='<form>'+line('<h3 id="sx-title">'+(watch?'New monitor':'Build a paper plan')+'</h3>',btn('Close','close'))+
   '<div class="sx-fields">'+(watch?select('Signal','kind',Object.entries(M.modes).map(([v,t])=>choose(v,t,v===cmd.kind)).join(''))+
    select('Scope','scope',['market','pool','watchlist','portfolio'].map(v=>choose(v,({market:'All sampled pools',pool:'One pool',watchlist:'Watchlist snapshot',portfolio:'Portfolio snapshot'})[v],v===scope)).join(''))+
    numeric('Min. conviction','min',1,100):select('Preset','preset',Object.keys(M.presets).map(n=>choose(n,n[0].toUpperCase()+n.slice(1),n==='runner')).join('')))+
   select('Network','chain',networks(activeChain))+select('Pool','pool','')+'</div>'+
   (watch?'':'<div class="sx-fields">'+numeric('Paper USD','amount',5,10000)+select('Time limit','hours',[1,6,24].map(h=>choose(h,h+' hours',false)).join(''))+
    numeric('Entry low %','low',-40,0)+numeric('Entry high %','high',0,10)+numeric('Stop distance %','stop',1,50)+numeric('Trail %','trail',1,40)+
    field('Scale out at %','targets','input type="text" required maxlength="54"')+'</div>')+
    '<div data-sx-preview aria-live="polite"></div><div role="alert"></div><footer><button name="submitPlan" type="submit" class="sx-primary">'+
    (watch?'Start 7-day monitor':'Start paper plan')+'</button><small>Improved+ · paper only</small></footer></form>';
  fillPools(p?k(p):'');
  if(watch){dialog.querySelector('[name=min]').value=cmd.min??75;preview();}else preset('runner');
  dialog.showModal();dialog.scrollTop=0;
 }
 dialog.addEventListener('input',e=>{
  if(e.target.matches('[data-sx-move]')){
   const p=quotes.get(dialog.querySelector('[name=pool]').value);
   dialog.querySelector('output').innerHTML=scenario(form().config,p,+e.target.value);
   return;
  }
  if(e.target.name==='chain')fillPools();
  if(e.target.name==='preset')preset(e.target.value);
  dialog.querySelector('[role=alert]').textContent='';preview();
 });
 dialog.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;
  try{
   const data=form(),page=draft.type==='watch'?'watches':'plans';
   if(!holderAllowed('projectMonitoring')){dialog.close();await axoHolderRequire('projectMonitoring');return;}
   if(await change(data)){dialog.close();chain=data.identity?.chain||data.chain||'';go(page);}
  }catch(e){dialog.querySelector('[role=alert]').textContent=e.message;preview();}
 });
 async function api(url,data){
  const response=await fetch('/api/sentinel'+url,{cache:'no-store',signal:AbortSignal.timeout(18000),
   headers:url||data?{'content-type':'application/json','x-axo-request':'1','x-axo-owner':owner}:{},
   ...(data?{method:'POST',body:JSON.stringify(data)}:{})});
  const payload=await response.json();
  if(!response.ok)throw Error(payload.error||'Unable to load Sentinel.');
  return payload;
 }
 async function refresh(force=false){
  if(loading||busy||document.hidden||!force&&now()-lastCheck<45000)return;
  const g=generation,seq=++readSeq;
  loading=true;lastCheck=now();
  try{
   await Promise.all([api('').then(d=>{pub=d;error='';}).catch(()=>{error='Public research refresh unavailable.';}),
    owner?api('?private=1').then(d=>{if(g===generation&&seq===readSeq&&owner===wallet()){mine=d;personalError='';}}).catch(()=>{
     if(g===generation&&seq===readSeq){mine=null;personalError='Reconnect your wallet to refresh private monitors.';}
    }):null]);
  }finally{if(g===generation){loading=false;paint(force);}}
 }
 async function change(body){
  if(busy)return false;
  const g=generation;
  if(!owner||owner!==wallet()){await axoHolderPanel('projectMonitoring',true);return false;}
  busy=true;++readSeq;
  try{
   const state=await api('',body);
   if(g!==generation||owner!==wallet())return false;
   mine=state;personalError='';paint(true);return true;
  }finally{busy=false;}
 }
 async function notifications(enable){
  if(!enable){
   const g=generation;
   const reg=await navigator.serviceWorker?.getRegistration('/sentinel-notifications/');
   const sub=await reg?.pushManager.getSubscription();
   if(g===generation&&await change({action:'unpush',endpoint:sub?.endpoint})&&mine?.onDevice)await sub?.unsubscribe();
   return;
  }
  if(!holderAllowed('projectMonitoring')){await axoHolderRequire('projectMonitoring');return;}
  const g=generation;
  if(!window.PushManager||!navigator.serviceWorker||!mine?.pushKey)throw Error('This browser or server cannot enable push. Alerts still appear in Monitors.');
  if(await Notification.requestPermission()!=='granted')throw Error('Browser notifications are off.');
  const reg=await navigator.serviceWorker.register('/sentinel-sw.js',{scope:'/sentinel-notifications/'});
  if(!reg.active)await new Promise((ok,fail)=>{
   const w=reg.installing||reg.waiting;
   if(!w)return fail(Error('Enable notifications again once the worker is ready.'));
   const timer=setTimeout(()=>fail(Error('Notification registration timed out.')),8000);
   w.onstatechange=()=>{if(w.state==='activated'){clearTimeout(timer);ok();}};
  });
  if(g!==generation)return;
  const key=mine.pushKey.replace(/-/g,'+').replace(/_/g,'/');
  const applicationServerKey=Uint8Array.from(atob(key+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({applicationServerKey,userVisibleOnly:true});
  if(g===generation)await change({action:'push',endpoint:sub.endpoint});
 }

 function markup(){
  const tabs=Object.entries(pages).map(([v,t])=>btn(t,'page',v,'','aria-pressed="'+(v===tab)+'"')).join('');
  return '<div class="sx-head"><div class="sx-tabs" role="group" aria-label="Sentinel views">'+tabs+'</div>'+
   '<select aria-label="Sentinel network" data-sx-network>'+networks(chain)+'</select>'+btn('Refresh','refresh')+'</div>'+
   line('<b class="sx-kicker">'+esc(pages[tab])+'</b>', '<small>'+esc(pub?'Snapshot · '+date(pub.at):loading?'Loading…':'Awaiting data')+'</small>')+
   (error||personalError?note(error+' '+personalError):'')+
   (mine?.suspended?note('Background checks are paused until Improved access is verified again.'):'')+
   (!owner&&['watches','plans'].includes(tab)?line(note('Sign in with Improved access to run private monitors and paper plans.'),btn('Access','access')):'')+
   ({today,watches,plans,flow,lab})[tab]();
 }
 function paint(force=false){
  const hub=q('[data-sx-hub]'),brief=q('[data-sentinel-brief]');
  if(brief){
   const count=unread().length;
   const text=count?count+' new alert'+(count===1?'':'s'):'What did I miss?';
   if(brief.dataset.stamp!==text){
    brief.dataset.stamp=text;brief.innerHTML='<button type="button" data-sx-page="today"><b>◉ &nbsp;Sentinel</b><span>'+esc(text)+' ↗</span></button>';
   }
  }
  if(!hub)return;
  if(!force&&hub.childElementCount&&(hub.matches(':hover,:focus-within')||hub.querySelector('details[open]'))){dirty=true;return;}
  const next=markup();
  if(hub.dataset.sxState!==tab+chain||hub.innerHTML!==next){
   const open=[...hub.querySelectorAll('details[open]')].map(e=>e.textContent);
   const previous=tab==='flow'&&hub.dataset.sxState===tab+chain&&hub.querySelector('[data-sx-inspector]');
   hub.innerHTML=next;hub.dataset.sxState=tab+chain;
   if(previous){
    hub.querySelector('[data-sx-inspector]').replaceWith(previous);
    if(previous.querySelector('[role=status]').childElementCount)inspect(previous);
   }
   const active=hub.querySelector('.sx-tabs [aria-pressed=true]');
   if(active.parentNode.scrollWidth>active.parentNode.clientWidth)active.parentNode.scrollLeft=Math.max(0,active.offsetLeft-active.parentNode.offsetLeft-30);
   for(const e of hub.querySelectorAll('details'))if(open.includes(e.textContent))e.open=true;
   requestAnimationFrame(layout);
  }
  dirty=false;
 }
 function go(page='today'){
  if(!Object.hasOwn(pages,page))return;
  tab=page;
  if(axoStream.type!=='inbox')axoGoStream({type:'inbox'});
  if(hidden.includes(id)){hidden=hidden.filter(x=>x!==id);render(true);}
  paint(true);window.AxoStreamGuide?.marketChanged();void refresh();
 }
 const current=()=>selected()?resolve(k(selected()))||selected():null;
 const watchList=scope=>open('watch',{scope,kind:scope==='portfolio'?'risk':'return',chain:axoStream.chain});
 function run(cmd,input){
  chain=cmd.chain||'';
  if(cmd.kind||cmd.build){
   const address=input.match(/\b(?:0x[0-9a-f]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})\b/gi)?.at(-1);
   const p=current(),quoted=input.match(/\$([a-z][a-z0-9_]{1,17})\b/i)?.[1];
   const explicit=address||quoted;
   const options=explicit?projects().filter(t=>match(t)&&(address?
    D.tokenKey(t)===D.tokenKey({chain:t.chain,address}):t.symbol?.toLowerCase()===quoted.toLowerCase())):[];
   const subject=explicit?(options.length===1?options[0]:null):(cmd.scope==='pool'||cmd.build)&&p&&match(p)?p:null;
   open(cmd.build?'plan':'watch',{...cmd,scope:explicit?'pool':cmd.scope,project:subject});
   if(explicit&&!subject){
    dialog.querySelector('[role=alert]').textContent='No unique current pool matched '+short(explicit)+'. Select the exact pool before continuing.';
    return {handled:true,message:'Select the exact pool in the review. I could not confirm one match.'};
   }
   return {handled:true,message:'I opened a '+(cmd.build?'paper plan':'monitor')+' for review. Check the settings and press Start when ready.'};
  }
  go(cmd.page);return {handled:true,message:'I opened '+pages[cmd.page]+' in Sentinel.'};
 }
 function fromKey(key){
  const [chain,address,pool]=key.split(':');
  return resolve(key)||AxoStreamSchema.exact({chain,address,pool},true);
 }
 async function click(b){
  const a=Object.keys(b.dataset).find(key=>key.startsWith('sx'));
  const v=b.dataset[a];
  switch(a){
   case 'sxInspect':{
    const form=q('[data-sx-inspector]'),[c,address]=v.split(':');
    if(!form||!M.chains.includes(c))return;
    form.querySelector('select').value=c;form.querySelector('input').value=address;
    inspect(form);form.scrollIntoView({block:'center'});form.querySelector('input').focus({preventScroll:true});return;
   }
   case 'sxExplorer':{
    const ref=inspectorAddress(b.closest('form'));
    if(ref)window.open(AxoHatcheryNetworks.explorer(ref).replace('/token/','/account/'),'_blank','noopener,noreferrer');
    return;
   }
   case 'sxPage':go(v);return;
   case 'sxNav':axoGoStream({type:v});return;
   case 'sxOpen':{const p=fromKey(v);axoOpenProjectStream({...p,pair:p.pair||p.pool});return;}
   case 'sxRefresh':await refresh(true);return;
   case 'sxWatch':case 'sxPlan':open(a==='sxWatch'?'watch':'plan',{project:v?fromKey(v):null});return;
   case 'sxClose':dialog.close();return;
   case 'sxRule':open('watch',{kind:v,scope:v==='risk'?'portfolio':'market'});return;
   case 'sxHours':hours=Number(v);paint(true);return;
   case 'sxAccess':await axoHolderPanel('projectMonitoring');return;
   case 'sxPush':case 'sxUnpush':await notifications(a==='sxPush');return;
   case 'sxMute':await change({action:'mute',enabled:!(mine?.mutedUntil>now())});return;
   case 'sxPause':case 'sxResume':case 'sxRemove':case 'sxRead':case 'sxDismiss':case 'sxCancel':case 'sxExit':
    await change({action:a.slice(2).toLowerCase(),id:v});return;
  }
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b&&Object.keys(b.dataset).some(key=>key.startsWith('sx')))void click(b).catch(e=>toast(e.message,'error'));
 });
 document.addEventListener('change',e=>{if(e.target.matches('[data-sx-network]')){chain=e.target.value;paint(true);}});
 document.addEventListener('toggle',e=>{if(e.target.closest?.('[data-sx-hub]'))requestAnimationFrame(layout);},true);
 function reset(){
  if(wallet()===owner)return;
  q('[data-sx-inspector]')?.reset();
  ++generation;owner=wallet();mine=null;personalError='';loading=false;lastCheck=0;
  if(dialog.open)dialog.close();
  dialog.replaceChildren();draft=null;quotes=null;away=0;
  session();paint(true);void refresh(true);
 }
 for(const type of ['axo:holder-access','axo:wallet-state'])window.addEventListener(type,reset);
 const baseAsk=ask;
 ask=async function(input,...args){
  const cmd=M.intent(input);
  if(!cmd)return baseAsk(input,...args);
  if(await axoHolderRequire('ask')){$('ask').value='';return run(cmd,input);}
 };
 const baseRun=axoRunIntent;
 axoRunIntent=async function(input,signal,voice=false){
  const request=voice?String(input).split('\nPrevious scope:')[0]:'';
  const cmd=voice?M.intent(request):null;
  if(!cmd)return baseRun(...arguments);
  return signal?.aborted?{cancelled:true}:run(cmd,request);
 };
 window.AxoSentinel={go,page:()=>tab,marketChanged:()=>paint(),watchCurrent:()=>open('watch',{project:current()}),
  watchPosition:project=>open('watch',{project,kind:'move',scope:'pool'}),
  planCurrent:()=>open('plan',{project:current()}),watchList};
 const extra=axoExtraCards,visible=axoStreamCardVisible,order=axoOrderCards,title=axoStreamTitle;
 axoStreamTitle=function(s=axoStream){return s.type==='inbox'?'AXO Sentinel':title(s);};
 axoExtraCards=function(){
  const cards=extra(...arguments);
  if(axoStream.type==='inbox')cards.unshift([id,shell(id,'AXO Sentinel','Personal research and paper execution','<div class="sx" data-sx-hub></div>','','sx-card')]);
  return cards;
 };
 axoStreamCardVisible=key=>key===id?axoStream.type==='inbox':visible(key);
 axoOrderCards=cards=>{
  const ordered=order(cards);
  if(axoStream.type==='inbox'){
   const hub=cards.find(([key])=>key===id);
   if(hub)return [hub,...ordered.filter(([key])=>key!==id)];
  }
  return ordered;
 };
 titles[id]='AXO Sentinel';
 axoCommonStreams.push({key:'sentinel',name:'AXO Sentinel',type:'inbox',icon:'<circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="4"/><path d="M10 10l7-7"/>'});
 axoRenderShortcuts();
 const observer=new MutationObserver(()=>{
  if(q('[data-sx-hub]:empty,[data-sentinel-brief]:empty'))paint(true);
 });
 observer.observe($('board'),{childList:true,subtree:true});
 function wake(){chain='';go('watches');void refresh(true);}
 navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='axo:sentinel')wake();});
 session();render(true);paint(true);void refresh(true);
 const url=new URL(location.href);
 if(url.searchParams.get('sentinel')==='1'){url.searchParams.delete('sentinel');history.replaceState(history.state,'',url);wake();}
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   away=now();
   try{localStorage.setItem('axo-sentinel-visit:'+(owner||'public'),String(away));}catch{}
   return;
  }
  reset();
  if(away&&now()-away>900000){
   since=away;
   try{sessionStorage.setItem('axo-sentinel-visit:'+(owner||'public'),String(since));}catch{}
  }
  away=0;void refresh();
 });
 setInterval(()=>{
  if(document.hidden)return;
  if(dirty)paint();
  if(owner||axoStream.type==='inbox')void refresh();
 },15000);
})();
