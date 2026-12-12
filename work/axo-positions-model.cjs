/* Wallet-specific trade history. Costs use the actual counter asset and integer units. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AxoPositionBook=api;
})(globalThis,()=>{
 const MAX=400;
 const validRaw=n=>typeof n==='string'&&/^[1-9]\d{0,77}$/.test(n);
 const norm=(a,c)=>c==='solana'?a:String(a).toLowerCase();
 function submission(p,q,hash,now){
  const r=q?.request;
  if(!r||!q.digest||!hash||!validRaw(r.amountRaw)||p?.chain!==r.chain||
     ![r.fromDecimals,r.toDecimals].every(d=>Number.isInteger(d)&&d>=0&&d<=36))return null;
  const chain=r.chain,address=norm(p.address,chain),pool=norm(p.pair||p.pool||'',chain);
  const fromToken=norm(r.fromToken,chain),toToken=norm(r.toToken,chain),wallet=norm(r.wallet,chain);
  const side=toToken===address?'buy':fromToken===address?'sell':'swap';
  const from=String(q.quote.action.fromToken.symbol).slice(0,20),to=String(q.quote.action.toToken.symbol).slice(0,20);
  return {chain,hash:norm(hash,chain),wallet,fromToken,toToken,from,to,side,fromDecimals:r.fromDecimals,toDecimals:r.toDecimals,
   amountRaw:r.amountRaw,digest:q.digest,minimum:q.quote.estimate.toAmountMin,status:'pending',submitted:now,
   project:{chain,address,pair:pool,symbol:String(p.symbol||p.name||'').slice(0,35),name:String(p.name||'').slice(0,65),
    imageUrl:p.imageUrl||null,bannerUrl:p.bannerUrl||null},
   reference:p.price>0&&p.seenAt<=now&&now-p.seenAt<180000&&p.observationStatus!=='stale'?p.price:null};
 }
 function settle(r,response){
  if(r.status!=='pending'||response?.chain!==r.chain||response.hash!==r.hash)return r;
  if(['failed','unverified'].includes(response.status))return {...r,status:response.status};
  if(response.status!=='confirmed')return r;
  if(response.paid!==r.amountRaw||!validRaw(response.received)||!Number.isSafeInteger(response.block)||response.block<=0)return {...r,status:'unverified'};
  return {...r,status:'confirmed',paid:response.paid,received:response.received,fee:response.fee,block:response.block,provider:response.provider,
   checkedAt:response.checkedAt,nativeNet:!!response.nativeNet,belowMinimum:validRaw(r.minimum)&&BigInt(response.received)<BigInt(r.minimum)};
 }
 const identity=r=>r.chain+':'+r.hash;
 const asset=p=>p.chain+':'+p.address;
 function positions(trades,wallet){
  const byToken=new Map();
  const ordered=trades.filter(r=>r.wallet===wallet&&r.status==='confirmed'&&validRaw(r.paid)&&validRaw(r.received))
   .sort((a,b)=>a.chain===b.chain?a.block-b.block||a.submitted-b.submitted:a.chain.localeCompare(b.chain));
  const processed=new Set();
  for(const r of ordered){
   if(processed.has(identity(r)))continue;
   processed.add(identity(r));
   const buy=r.side==='buy',key=asset(r.project);
   // A sell through another payment currency reduces the same token quantity.
   if(!buy&&r.side!=='sell')continue;
   let p=byToken.get(key);
   if(!p||p.units===0n&&buy){
    p={key,project:r.project,units:0n,basis:0n,realized:0n,decimals:buy?r.toDecimals:r.fromDecimals,
     currency:buy?r.from:r.to,counter:buy?r.fromToken:r.toToken,scale:buy?r.fromDecimals:r.toDecimals,
     entries:0,exits:0,complete:true,opened:r.submitted,reference:r.reference};
    byToken.set(key,p);
   }
   if((buy?r.fromToken:r.toToken)!==p.counter||(buy?r.fromDecimals:r.toDecimals)!==p.scale||
      (buy?r.toDecimals:r.fromDecimals)!==p.decimals)p.complete=false;
   const amount=BigInt(buy?r.received:r.paid);
   if(buy){
    p.project=r.project;p.entries++;p.units+=amount;p.basis+=BigInt(r.paid);
   }else{
    if(amount>p.units||!p.units)p.complete=false;
    const sold=amount>p.units?p.units:amount;
    const released=p.units?p.basis*sold/p.units:0n;
    p.basis-=released;p.units-=sold;p.realized+=BigInt(r.received)-released;p.exits++;
   }
   p.last=r.submitted;
  }
  return [...byToken.values()].sort((a,b)=>b.last-a.last);
 }
 function observe(previous,p,row,now,threshold=10){
  const m=row?.project;
  const valid=m&&m.chain===p.project.chain&&norm(m.address,m.chain)===p.project.address&&
   norm(m.pair||m.pool,m.chain)===p.project.pair&&row.quality==='current'&&m.provider&&m.observationStatus!=='stale'&&
   m.price>0&&m.seenAt<=now&&m.seenAt>=p.opened&&now-m.seenAt<=180000;
  const prev=previous?.opened===p.opened&&previous.pool===p.project.pair?previous:null;
  if(!valid||prev?.at>=m.seenAt)return {state:prev,alerts:[]};
  const risk=!!(row.risk?.excluded||['warning','excluded','flagged','blocked'].includes(row.risk?.status)||row.execution?.status==='restriction');
  const state={opened:p.opened,at:m.seenAt,pool:p.project.pair,provider:m.provider,price:m.price,liquidity:m.liquidity,risk,
   anchor:prev?.anchor||m.price,last:prev?.last||{},fast:Number.isFinite(m.changes?.m5)?m.changes.m5:null};
  const alerts=[];
  const fire=(type,reason)=>{
   if(now-(state.last[type]||0)<900000)return;
   state.last={...state.last,[type]:now};
   alerts.push({type,reason,at:m.seenAt,project:p.project,price:m.price});
  };
  if(risk&&!prev?.risk)fire('risk','New contract or sell restriction flag');
  if(!prev||prev.provider!==m.provider||state.at-prev.at>900000){state.anchor=m.price;return {state,alerts};}
  const move=(m.price/prev.anchor-1)*100;
  if(Math.abs(move)+1e-8>=threshold){
   fire(move>0?'up':'down',(move>0?'+':'')+move.toFixed(1)+'% since the last price checkpoint');state.anchor=m.price;
  }
  if(m.liquidity>=0&&Number.isFinite(m.liquidity)&&prev.liquidity>0&&m.liquidity<=prev.liquidity*.8)
   fire('depth','Liquidity dropped '+Math.round((1-m.liquidity/prev.liquidity)*100)+'%');
  if(Math.abs(state.fast)>=threshold&&!(Math.abs(prev.fast)>=threshold))fire('fast',state.fast.toFixed(1)+'% in 5 minutes');
  return {state,alerts};
 }
 return {MAX,submission,settle,positions,observe,identity,asset};
});
