/* Shared preview and forward-only paper fill math. All dollar flows settle in cents. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AxoSentinelModel=api;
})(globalThis,function(){
 const chains=['solana','base','bsc','robinhood','arc'];
 const modes={move:'Position moves',return:'Momentum returns',growth:'Early holder growth',conviction:'High conviction',risk:'Portfolio weakness'};
 const presets={
  scalp:{amount:50,low:-2,high:1,stop:3,trail:2,targets:[4,8,12],hours:1},
  flip:{amount:50,low:-5,high:1,stop:6,trail:5,targets:[10,20,50],hours:6},
  runner:{amount:50,low:-8,high:2,stop:10,trail:12,targets:[20,50,100,150,200],hours:24}
 };
 function config(c){
  if(!c||!Array.isArray(c.targets)||!c.targets.length||c.targets.length>6)throw Error('Choose one to six rising targets.');
  const fit=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  if(!fit(c.amount,5,10000)||!fit(c.low,-40,0)||!fit(c.high,0,10)||!fit(c.stop,1,50)||!fit(c.trail,1,40)||
     ![1,6,24].includes(c.hours)||!c.targets.every((n,i)=>fit(n,1,500)&&(!i||n>c.targets[i-1])))
   throw Error('Use valid amounts, a complete entry range and rising targets between 1% and 500%.');
  return {amount:Math.round(c.amount*100)/100,low:c.low,high:c.high,stop:c.stop,trail:c.trail,targets:[...c.targets],hours:c.hours};
 }
 const cost=(cents,p)=>Math.ceil(cents*(.006+cents/(p.liquidity*50+cents)))+5;
 function preview(c,price,depth){
  const cfg=config(c);
  if(!Number.isFinite(price)||price<=0||!Number.isFinite(depth)||depth<=0)throw Error('A price and liquidity reading are needed.');
  const gross=Math.round(cfg.amount*100),fee=cost(gross,{liquidity:depth}),debit=gross+fee;
  const estimate=(pct,part)=>{
   const value=Math.floor(gross*(1+pct/100)*part);
   const charge=Math.min(value,cost(value,{liquidity:depth}));
   return {pct,price:price*(1+pct/100),net:value-charge,fee:charge};
  };
  const goals=cfg.targets.map(t=>estimate(t,1/cfg.targets.length));
  const stop=estimate(-cfg.stop,1);
  return {gross,debit,fee,goals,stop,loss:stop.net-debit,upside:goals.reduce((sum,g)=>sum+g.net,-debit),
   fees:goals.reduce((sum,g)=>sum+g.fee,fee),low:price*(1+cfg.low/100),high:price*(1+cfg.high/100)};
 }
 // Static price scenario. No path, gap or trailing-stop assumptions are inferred.
 function scenario(c,price,depth,pct){
  if(!Number.isFinite(pct)||pct< -100||pct>500)throw Error('Invalid price move.');
  const plan=preview(c,price,depth);
  const hit=plan.goals.filter(g=>g.pct<=pct);
  const left=1-hit.length/plan.goals.length;
  const gross=Math.floor(plan.gross*left*(1+pct/100));
  const fee=gross?Math.min(gross,cost(gross,{liquidity:depth})):0;
  return {price:price*(1+pct/100),left,hit:hit.length,net:hit.reduce((n,g)=>n+g.net,gross-fee-plan.debit)};
 }
 // Only prepare a review. Mutations require the explicit, signed-owner UI action.
 function intent(input){
  const q=String(input||'').trim().toLowerCase();
  if(!q||/\b(stop monitoring|remove|delete|cancel|don't|do not|disable|unwatch|unsubscribe|sell|swap|execute|buy now)\b/.test(q))return null;
  const chain=chains.find(c=>new RegExp('\\b'+(c==='solana'?'(solana|sol)':c==='bsc'?'(bsc|bnb)':c==='robinhood'?'robin ?hood':c)+'\\b').test(q))||'';
  if(/\b(paper plan|trade plan|plan (?:a |this )?trade|simulate (?:a |this )?trade)\b/.test(q))return {page:'plans',build:true,chain};
  if(/\b(smart money|wallet flows?|whale flows?|wallet activity)\b/.test(q)&&!/(alert|notify)/.test(q))return {page:'flow',chain};
  if(/\b(intelligence lab|signal outcomes|signal performance|missed opportunities)\b/.test(q))return {page:'lab',chain};
  if(/\b(what (?:did i miss|have i missed)|my (?:daily |morning )?brief(?:ing)?|open sentinel)\b/.test(q))return {page:'today',chain};
  if(!/\b(watch|monitor|notify|alert|tell me|ping|track|find|sentinel)\b/.test(q))return null;
  const kind=/\b(weakening|weakness|deteriorat\w*|portfolio|losing momentum|liquidity falls)\b/.test(q)?'risk':
   /\b(holder[s]?|accumulation)\b/.test(q)&&/\b(gain\w*|grow\w*|ris\w*|increas\w*|early)\b/.test(q)?'growth':
   /\bconviction\b/.test(q)?'conviction':/\b(momentum|recover\w*|bounce)\b/.test(q)?'return':null;
  if(!kind)return null;
  const threshold=q.match(/conviction(?: score)?(?: of| at least| above| over| >=)?\s*(\d{2,3})\b/);
  const scope=/\b(this|that) (project|pool|token|coin|setup)\b/.test(q)?'pool':q.includes('watchlist')?'watchlist':q.includes('portfolio')?'portfolio':'market';
  return {page:'watches',kind,chain,scope,min:threshold?Number(threshold[1]):75};
 }
 return {chains,modes,presets,config,preview,scenario,intent,cost};
});
