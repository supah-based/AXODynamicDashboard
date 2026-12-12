/* Wallet-specific, browser-local history. No private keys, signed bytes or automatic resubmission. */
(function(M,D){
 const prefix='axo-live-positions-v1:',memory=new Map(),busy=new Set();
 const owner=()=>typeof axoWallet!=='undefined'&&axoWallet?.address?
  (axoWallet.kind==='solana'?axoWallet.address:axoWallet.address.toLowerCase()):'';
 const short=a=>a.slice(0,6)+'…'+a.slice(-5);
 const date=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 function read(w){
  const blank={trades:[],states:{},alerts:[],threshold:10,muted:false,read:0};
  if(!w)return blank;
  try{
   const b=memory.get(w)||JSON.parse(localStorage.getItem(prefix+w));
   if(!Array.isArray(b?.trades)||!Array.isArray(b.alerts)||!b.states)return blank;
   return {...blank,...b,trades:b.trades.filter(r=>r?.wallet===w&&r.project&&typeof r.hash==='string'&&
    [r.fromDecimals,r.toDecimals].every(d=>Number.isInteger(d)&&d>=0&&d<=36)).slice(0,M.MAX)};
  }catch{return blank;}
 }
 function save(w,b){
  try{localStorage.setItem(prefix+w,JSON.stringify(b));memory.delete(w);}
  catch{
   if(!memory.has(w))toast('Storage unavailable. Position history lasts until you close this tab.');
   memory.set(w,b);
  }
 }
 const repaint=()=>{if(document.querySelector('[data-active-desk="positions"]'))window.axoDeskShowPage('positions');};
 const badge=()=>{
  const b=read(owner()),count=b.alerts.filter(a=>a.at>b.read).length;
  return count?' <b class="mq-badge">'+count+'</b>':'';
 };
 let supplemental=new Map(),markOwner='',lastRequest=0,cursor=0;
 async function refreshExtra(w,needs){
  if(!needs.length||Date.now()-lastRequest<30000)return;
  lastRequest=Date.now();
  const batch=needs.slice(cursor,cursor+24);
  cursor=cursor+24>=needs.length?0:cursor+24;
  if(!batch.length)return;
  try{
   const ids=batch.map(({chain,address,pair})=>({chain,address,pool:pair}));
   const res=await fetch('/api/trade/marks',{method:'POST',headers:{'Content-Type':'application/json','x-axo-request':'1'},
    body:JSON.stringify(ids),signal:AbortSignal.timeout(8000)});
   if(!res.ok)return;
   const {rows}=await res.json();
   if(w!==owner()||w!==markOwner||!Array.isArray(rows)||!rows.length)return;
   for(const r of rows)if(ids.some(id=>D.poolKey(id)===D.poolKey(r.project)))supplemental.set(D.poolKey(r.project),r);
   observe(window.axoDeskSnapshot?.().sample);repaint();
  }catch{/* Absent marks stay unknown. */}
 }
 function observe(sample){
  const w=owner();
  if(w!==markOwner){supplemental.clear();markOwner=w;cursor=lastRequest=0;}
  if(!w)return;
  const b=read(w);
  if(!b.trades.length)return;
  const states={},alerts=[],at=Date.now();
  const byPool=new Map((sample?.rows||[]).map(r=>[D.poolKey(r.project),r]));
  const needs=[];
  for(const p of M.positions(b.trades,w)){
   if(!p.units||!p.project.pair)continue;
   const k=D.poolKey(p.project);
   if(!byPool.has(k))needs.push(p.project);
   const hit=M.observe(b.states[p.key],p,byPool.get(k)||supplemental.get(k),at,b.threshold);
   if(hit.state)states[p.key]=hit.state;
   alerts.push(...hit.alerts);
  }
  void refreshExtra(w,needs);
  if(alerts.length&&!b.muted){
   const a=alerts[0];
   toast(a.project.symbol+' · '+a.reason+(alerts.length>1?' · +'+(alerts.length-1)+' more':''));
  }
  if(alerts.length||JSON.stringify(b.states)!==JSON.stringify(states)){
   b.states=states;b.alerts=[...alerts,...b.alerts].slice(0,60);save(w,b);
  }
 }
 async function check(w,r){
  const key=w+M.identity(r);
  if(busy.has(key))return;
  busy.add(key);
  let result;
  try{
   const {chain,hash,wallet,fromToken,toToken,amountRaw,digest}=r;
   const res=await fetch('/api/trade/receipt',{method:'POST',headers:{'Content-Type':'application/json','x-axo-request':'1'},
    body:JSON.stringify({chain,hash,wallet,fromToken,toToken,amountRaw,digest}),signal:AbortSignal.timeout(12000)});
   if(res.ok)result=await res.json();
  }catch{/* Retry only the read. */}
  finally{busy.delete(key);}
  const b=read(w),idx=b.trades.findIndex(t=>M.identity(t)===M.identity(r));
  if(idx<0||b.trades[idx].status!=='pending')return;
  const t=b.trades[idx],next=M.settle({...t,lastCheck:Date.now(),attempt:(t.attempt||0)+1},result);
  b.trades[idx]=next;save(w,b);
  if(owner()!==w)return;
  if(next.status==='confirmed'){
   observe(window.axoDeskSnapshot?.().sample);
   toast('Confirmed · '+next.from+' → '+next.to+' · Positions updated');
  }else if(next.status!=='pending')toast('Swap '+next.status+'. Check your wallet before retrying.');
  repaint();
 }
 function resume(){
  const w=owner();if(!w)return;
  const now=Date.now();
  for(const r of read(w).trades.filter(r=>r.status==='pending'&&(r.attempt||0)<24&&
   now-r.submitted>=2500&&now-(r.lastCheck||0)>=14000).slice(0,4))void check(w,r);
 }
 function selected(s,q){
  const {chain,fromToken,toToken,side}=q.request;
  const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&(chain==='solana'?a===b:a.toLowerCase()===b.toLowerCase());
  if([fromToken,toToken].some(a=>same(a,s.project.address)))return s.project;
  // Selectors may have changed both assets after opening a project. Never reuse its symbol, price or pool.
  const counter=swapNative[chain]?.address;
  const buy=same(counter,fromToken)||!same(counter,toToken)&&side==='buy';
  const address=buy?toToken:fromToken,asset=buy?q.quote.action.toToken:q.quote.action.fromToken;
  const pools=(window.axoDeskProjects?.()||[]).filter(p=>p.chain===chain&&same(p.address,address));
  return pools.length===1?pools[0]:{chain,address,symbol:asset.symbol,name:asset.name};
 }
 function submitted(s,q,hash){
  try{
   const r=M.submission(selected(s,q),q,hash,Date.now());
   if(!r)throw Error();
   const w=r.wallet,b=read(w);
   if(b.trades.some(t=>M.identity(t)===M.identity(r)))return;
   b.trades.unshift(r);b.trades=b.trades.slice(0,M.MAX);save(w,b);
   if(w===owner()){
    if(typeof tradeDialog!=='undefined'&&tradeDialog.open&&tradeState===s&&!tradeDialog.querySelector('[data-pos-ledger]'))
     tradeDialog.insertAdjacentHTML('beforeend','<button class="btn" type="button" data-pos-ledger>View swap in Positions →</button>');
    repaint();setTimeout(resume,3000);
   }
  }catch{toast('Submitted. Tracking unavailable. Verify in your wallet before trying again.');}
 }
 function quantity(v,d){
  if(v==null||!Number.isInteger(d)||d<0||d>36)return '—';
  const n=BigInt(v),s=(n<0n?-n:n).toString().padStart(d+1,'0');
  const full=(n<0n?'-':'')+(d?s.slice(0,-d)+'.'+s.slice(-d):s);
  return '<span title="'+full+'">'+Number(full).toLocaleString('en-US',{maximumSignificantDigits:6,notation:Math.abs(Number(full))>=1e7?'compact':'standard'})+'</span>';
 }
 function position(p,sample,b){
  const row=sample?.rows?.find(r=>D.poolKey(r.project)===D.poolKey(p.project))||supplemental.get(D.poolKey(p.project));
  const m=b.states[p.key],current=m&&D.fresh(m.at,Date.now(),180000)&&row?.quality==='current'&&row?.project?.seenAt===m.at;
  const ref=current&&p.reference>0?100*(m.price/p.reference-1):null;
  const data=row?.project||p.project;
  const pnl=p.complete?quantity(p.realized,p.scale)+' '+esc(p.currency):'Unknown basis';
  const metric=(title,val)=>'<span>'+title+'<b>'+val+'</b></span>';
  return '<div class="mq-holding">'+AxoMarkets.card(data,{row})+
   '<div class="mq-basis">'+metric('Tracked units',quantity(p.units,p.decimals))+
   metric('Open cost',p.complete?quantity(p.basis,p.scale)+' '+esc(p.currency):'Unknown')+
   metric('Realized · ex gas',p.exits?pnl:'—')+metric('Price vs first buy',Number.isFinite(ref)?axoCardPct(ref):'—')+'</div>'+
   '<div class="mq-controls"><button data-pos-sell="'+esc(p.key)+'">Sell ↗</button>'+
   (p.project.pair?'<button data-pos-monitor="'+esc(p.key)+'">Monitor for 7 days</button>':'')+
   '<small>'+(current?'Updated '+esc(age(m.at)):'Waiting for pool data')+'</small></div></div>';
 }
 function history(r){
  const native={arc:'USDC',bsc:'BNB',solana:'SOL',robinhood:'ETH',base:'ETH'}[r.chain],ok=r.status==='confirmed';
  return '<div class="mq-fill"><span><strong>'+esc(r.from)+' → '+esc(r.to)+'</strong> · '+esc(r.chain)+
   '<small>'+esc(date(r.submitted))+'</small></span><span>'+quantity(ok?r.paid:r.amountRaw,r.fromDecimals)+
   ' → '+(ok?quantity(r.received,r.toDecimals):'—')+
   '<small>'+(ok?'Network fee '+(r.fee!=null?quantity(r.fee,r.chain==='solana'?9:18)+' '+esc(native):'—')+
    (r.nativeNet?' · net of account rent':'')+(r.belowMinimum?' · Below minimum, check wallet':''):'Check wallet before retrying')+'</small></span>'+
   '<span class="mq-state" data-status="'+esc(r.status)+'">'+esc(r.status)+
   (r.status==='unverified'||r.status==='pending'?'<button data-pos-retry="'+esc(M.identity(r))+'">Check receipt</button>':'')+'</span>'+
   '<button title="Copy transaction ID" data-pos-hash="'+esc(r.hash)+'">'+esc(short(r.hash))+'</button></div>';
 }
 function view(sample,chain){
  const w=owner(),b=read(w),matches=r=>!chain||r.chain===chain;
  const positions=M.positions(b.trades,w).filter(p=>matches(p.project));
  const open=positions.filter(p=>p.units>0n),trades=b.trades.filter(matches),alerts=b.alerts.filter(a=>matches(a.project));
  const market='<button data-desk-page="markets">Browse markets →</button>';
  if(!w)return '<div class="mq-message"><b>Your positions</b><p>Connect the wallet you trade with to see swaps recorded in this browser.</p><div class="mq-controls"><button data-pos-wallet>Connect wallet</button>'+market+'</div></div>';
  return '<div class="mq-book"><div class="mq-controls"><b>'+open.length+' open · '+esc(short(w))+'</b>'+
   '<label>Move alert <select aria-label="Move alert threshold" data-pos-threshold>'+[5,10,20].map(t=>'<option value="'+t+'" '+(b.threshold===t?'selected':'')+'>±'+t+'%</option>').join('')+'</select></label>'+
   '<button data-pos-mute aria-pressed="'+b.muted+'">'+(b.muted?'Unmute':'Mute')+' pop-ups</button>'+market+'</div>'+
   '<p>AXO swaps on this browser · price checkpoints, 5m moves, 20% liquidity drops and new risk flags while open. Background monitoring is optional.</p>'+
   (alerts.length?'<div class="mq-alerts"><b>Position alerts</b> <button data-pos-read>Mark read</button>'+
    alerts.slice(0,6).map(a=>'<div class="'+(a.at>b.read?'mq-unread':'')+'">'+esc(a.project.symbol)+' · '+esc(a.reason)+' · '+esc(date(a.at))+'</div>').join('')+'</div>':'')+
   (open.length?'<div class="mq-grid">'+open.map(p=>position(p,sample,b)).join('')+'</div>':
    '<div class="mq-message">No tracked open position here. Confirmed Quick Trades appear automatically.</div>')+
   (positions.some(p=>!p.units&&p.exits)?'<h3>Closed positions · realized before gas</h3>'+positions.filter(p=>!p.units&&p.exits).map(p=>'<div>'+esc(p.project.symbol)+' · '+esc(p.project.chain)+' · '+(p.complete?quantity(p.realized,p.scale)+' '+esc(p.currency):'Unknown entry cost')+'</div>').join(''):'')+
   '<h3>Swap history · '+trades.length+'</h3>'+trades.map(history).join('')+
    '<p>Last '+M.MAX+' swaps per wallet. External trades and transfers are excluded. Average cost uses received amounts. Price change uses the selected pool’s market price at the first buy. Routes may use different pools.</p></div>';
 }
 document.addEventListener('change',e=>{
  if(!e.target.matches('[data-pos-threshold]'))return;
  const w=owner(),b=read(w);if(!w)return;
  b.threshold=Number(e.target.value);save(w,b);repaint();
 });
 document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  const d=btn.dataset;
  if('posWallet'in d)return axoWalletPanel();
  if('posLedger'in d){
   tradeClose();if(axoStream.type!=='home')axoGoStream({type:'home'});
   window.axoDeskShowPage('positions');
   requestAnimationFrame(()=>document.querySelector('[data-trading-desk]')?.scrollIntoView({block:'start'}));return;
  }
  if(!Object.keys(d).some(k=>k.startsWith('pos')))return;
  const w=owner();if(!w)return;
  const b=read(w);
  if('posHash'in d)return void navigator.clipboard.writeText(d.posHash).then(()=>toast('Transaction ID copied'),()=>toast('Clipboard unavailable'));
  if('posRetry'in d){
   const r=b.trades.find(t=>M.identity(t)===d.posRetry);
   if(r&&['pending','unverified'].includes(r.status)){
    r.status='pending';r.attempt=0;save(w,b);void check(w,r);repaint();
   }
   return;
  }
  if(d.posSell||d.posMonitor){
   const p=M.positions(b.trades,w).find(p=>p.key===(d.posSell||d.posMonitor)&&p.units);
   if(!p)return;
   if(d.posSell)axoTradeModal(p.project,{side:'sell'});
   else window.AxoSentinel.watchPosition(p.project);
   return;
  }
  if('posRead'in d)b.read=Date.now();
  else if('posMute'in d)b.muted=!b.muted;
  else return;
  save(w,b);repaint();
 });
 function changed(){
  observe(window.axoDeskSnapshot?.().sample);resume();repaint();
 }
 window.addEventListener('axo:wallet-state',changed);
 window.addEventListener('storage',e=>{if(e.key===prefix+owner())repaint();});
 setInterval(resume,15000);
 window.AxoPositions={submitted,view,observe,badge};
})(AxoPositionBook,AxoTradingDesk);
