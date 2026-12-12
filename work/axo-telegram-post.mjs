import fs from 'node:fs/promises';
import Links from './axo-project-links.cjs';

const names={solana:'Solana',base:'Base',bsc:'BNB Chain',robinhood:'Robinhood',arc:'Arc'};
const art={
 discovery:['geode','treasure','loupe','meteor','abacus','safety-net','compass','lighthouse','beacon','leak'],
 rally:['coin-flip','sail','glider','vault','submarine','reservoir','sluice','relay','engine','sorter'],
 turnover:['relay','engine','sorter','abacus'],
 depth:['reservoir','submarine','sluice','vault'],
 drain:['leak','sluice','lighthouse','reservoir'],
 caution:['lighthouse','safety-net','loupe','abacus'],
 chain:['compass','glider','engine','reservoir'],
 community:['beacon','relay','abacus','treasure']
};
export const illustrations=[...new Set(Object.values(art).flat())];
export function pickArt(theme,recent=[]){
 const options=art[theme]||art.chain;
 return [...options].sort((a,b)=>recent.lastIndexOf(a)-recent.lastIndexOf(b))[0];
}
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:n>=1000?'compact':'standard',
 maximumSignificantDigits:n>=1000?3:4}).format(n);
const deltaPercent=n=>(n>0?'+':'')+n.toFixed(1)+'%';
const interval=ms=>{
 const min=Math.max(1,Math.round(ms/60000)),h=Math.floor(min/60);
 return h?h+'h'+(min%60?' '+min%60+'m':''):min+'m';
};
const utc=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
const safe=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ticker=p=>typeof p?.symbol==='string'&&/^[a-z0-9_-]{1,14}$/i.test(p.symbol)?'$'+p.symbol:
 p.address.slice(0,5)+'…'+p.address.slice(-4);
const changes={
 price:['price','rally','caution','Momentum picked up. Check whether trading volume and liquidity are keeping pace.','A sharp fall can continue. Check sell pressure and pool depth before treating it as a rebound.'],
 liquidity:['liquidity','depth','drain','The pool is deeper in USD. Compare quotes to see how much price impact has changed.','A shallower pool can make exits more expensive. Check price impact for your order size.'],
 volume24:['24h volume','turnover','caution','More turnover can signal a shift in attention. Compare buys and sells to see who is driving it.','Activity cooled. Check whether liquidity is falling too.'],
 chainVolume:['24h DEX volume','chain','caution','Check which pools account for the rise and whether the rest of the chain is keeping pace.','Trading activity cooled. Check whether the slowdown spans multiple pools.'],
 chainTvl:['TVL','chain','caution','Token prices can lift TVL. Compare stablecoin supply before inferring deposits.','Falling prices can also lower TVL. Check deposits and withdrawals separately.'],
 stablecoinSupply:['stablecoin supply','chain','caution','More stablecoins are on this chain. Look for higher DEX volume to see if trading also picked up.','Supply fell. Check bridging and redemptions before attributing the move to selling.']
};
export function changePost(e,r,delta){
 const [metric,up,down,whyUp,whyDown]=changes[e.metric],p=r?.project;
 const title=(delta<0?'⚠️ ':e.metric==='liquidity'?'💧 ':e.metric==='price'?'📈 ':'📊 ')+
  (p?ticker(p)+' on ':'')+names[e.chain]+' · '+metric+' '+deltaPercent(delta)+' in '+interval(e.toAt-e.fromAt);
 const source=/^[a-z0-9 ()_-]{1,45}$/i.test(e.source||'')?e.source:'AXO observations';
 const facts=['📍 '+money(e.from)+' → '+money(e.to)];
 let why=delta>0?whyUp:whyDown;
 const tx=p?.transactions?.m5;
 if(tx&&Number.isSafeInteger(tx.buys)&&Number.isSafeInteger(tx.sells)&&tx.buys>=0&&tx.sells>=0){
  facts.push('⏱ 5m · '+tx.buys.toLocaleString('en-US')+' buys / '+tx.sells.toLocaleString('en-US')+' sells');
  if((e.metric==='price'||e.metric==='volume24')&&delta>0&&tx.sells>tx.buys)
   why='The move coincides with more sells than buys over five minutes. Check trade sizes before reading it as demand.';
  if(e.metric==='price'&&delta<0&&tx.buys>tx.sells)
   why='Buy trades outnumber sells over five minutes despite the drop. Trade sizes may tell a different story.';
 }
 return compose({title,theme:delta>0?up:down,why,facts,source,at:e.toAt,r,priceShown:e.metric==='price'&&p?.price===e.to});
}
export function setupPost(s,r){
 const p=r.project;
 return compose({title:'💎 '+ticker(p)+' · New setup on '+names[p.chain],theme:'discovery',
  facts:['🎯 Conviction '+s.conviction+'/100 · Review until '+utc(s.expiresAt)],
  why:'The pool passed AXO’s current review checks. Check the latest quote and liquidity before acting. Conviction measures evidence strength.',
  source:'AXO Signals',at:s.observedAt,r});
}
export function opportunityPost({row:r,signal,buy,quoted,factor,score,shape,pace,holders,event,kind}){
 const p=r.project,tx=p.transactions.m5;
 const labels={breakout:'🚀 Breakout holding',bounce:'↗️ Dip recovery',accumulation:'🌱 Holder growth',recovery:'💎 Rebound watch',momentum:'💎 Sustained momentum'};
 const label=buy?'🐋 Est. '+money(buy.usd)+' buy':labels[kind];
 const title=label+' · '+ticker(p)+' on '+names[p.chain];
 const facts=['🎯 '+(shape||buy?'Setup strength ':'Conviction ')+score+'/100'+(signal?.limited?' · Limited outcome history':'')];
 if(buy)facts.push('🔍 '+utc(buy.at)+' · '+buy.buyers+' other buy addresses followed');
 if(shape&&!buy){
  const level=shape.kind==='breakout'?'above prior high':'off observed low';
  const dip=shape.kind==='bounce'?shape.dipBasis+' · '+shape.drawdown.toFixed(1)+'% dip · ':'';
  facts.push('📍 '+dip+deltaPercent(shape.extension)+' '+level);
 }
 facts.push('📊 5m vs '+pace.basis+' · '+pace.volume.toFixed(1)+'× volume rate · '+pace.trades.toFixed(1)+'× trade rate',
  '📈 5m '+deltaPercent(p.changes.m5)+' · 1h '+deltaPercent(p.change1)+' · '+tx.buys+' buys / '+tx.sells+' sells in 5m');
 if(holders)facts.push('👥 '+r.holders.count.toLocaleString('en-US')+' holders · '+(holders.delta>0?'+':'')+
  holders.delta+' ('+deltaPercent(holders.pct)+') in '+interval(holders.minutes*60000));
 else facts.push('👥 '+(r.holders?.count>0?r.holders.count.toLocaleString('en-US')+' holders · ':'')+'Holder trend unavailable');
 if(event)facts.push('🗓 '+event.label+' · '+utc(event.at));
 facts.push((quoted?'🔄 Token quotes · taxes unknown':'🔄 Pool simulation')+' · model break-even +'+((1/factor-1)*100).toFixed(1)+'%');
 const reason=buy?'Token receipt matched. Other sampled buys exceeded sales by '+money(buy.followThroughUsd)+'.':
  kind==='breakout'?'Two readings held above the recent high as participation rose.':
  kind==='bounce'?'Two successive price rises followed the low. Selling can resume.':
  kind==='accumulation'?'Holder count and trading picked up inside a tight price range.':
  'Faster trading held across three readings.';
 const level=buy?.unitPrice??shape?.floor??signal.floor;
 const why=reason+' Recheck below '+money(level)+' ('+deltaPercent((level/p.price-1)*100)+' from here) or if buying fades.';
 const post=compose({title,facts,why,theme:buy?'rally':'discovery',at:p.seenAt,r,
  source:buy?'GeckoTerminal + RPC':'AXO Signals'});
 return {...post,announcement:event?.url??null};
}
export function communityPost(lines,end){
 return compose({title:'🤝 AXO community · Hourly research recap',theme:'community',facts:lines.map(l=>'🔹 '+l),
  why:'These are voluntary public contributions. An account can appear in more than one category.',
  source:'Hour ending',at:end});
}
function compose({title,theme,why,facts,source,at,r,priceShown}){
 const p=r?.project;
 const cap=p?.marketCap>0&&Number.isFinite(p.marketCap)?'MC '+money(p.marketCap):'';
 const detail=p?[
  ...(priceShown&&!cap?[]:['💵 '+[priceShown?'':money(p.price),cap].filter(Boolean).join(' · ')]),
  '💧 Liquidity '+money(p.liquidity)+' · 24h vol '+money(p.volume24),
  r.risk?.status==='screened'&&r.risk.fresh?'🛡 Core checks complete':'⚠️ Risk checks incomplete',
 ]:[];
 const footer='🕒 '+source+' · '+utc(at)+(p&&p.seenAt!==at?'\nPool data · '+utc(p.seenAt):'');
 const caption=['<b>'+safe(title)+'</b>',[...facts,...detail].map(safe).join('\n'),
  '💡 <b>Why it matters</b>\n'+safe(why),
  ...(p?['CA <code>'+safe(p.address)+'</code>']:[]),safe(footer)+(theme==='community'?'':' · DYOR')].join('\n\n');
 return {theme,caption,title,why,values:[...facts,...detail,footer],text:caption.replace(/<\/?(?:b|code)>/g,''),project:p?{chain:p.chain,address:p.address,pool:p.pair}:null};
}
export function keyboard(event){
 const rows=[[{text:event.project?'🔎 Open project in Streams':'🔎 Open AXO Streams',url:event.url}]];
 if(event.project){
  const {dex,matcha}=Links.project(event.project);
  const links=[];
  if(dex)links.push({text:'📈 DEX Screener',url:dex});
  if(matcha)links.push({text:'🍵 Matcha',url:matcha});
  if(links.length)rows.push(links);
  if(event.announcement)rows.push([{text:'📣 Project announcement',url:event.announcement}]);
 }
 return {inline_keyboard:rows};
}
export async function makePhoto(event,asset,chatId){
 if(!illustrations.includes(asset)||event.caption.length>1024)throw Error('Invalid report format');
 const bytes=await fs.readFile(new URL('../outputs/axo-telegram/'+asset+'.jpg',import.meta.url));
 if(bytes.length>10000000||bytes[0]!==255||bytes[1]!==216)throw Error('Invalid report image');
 const data=new FormData();
 data.set('chat_id',String(chatId));
 data.set('photo',new Blob([bytes],{type:'image/jpeg'}),asset+'.jpg');
 data.set('caption',event.caption);
 data.set('parse_mode','HTML');
 data.set('disable_notification',String(event.urgency<4));
 data.set('reply_markup',JSON.stringify(keyboard(event)));
 return data;
}
