const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const chains={all:'All chains',robinhood:'Robinhood',base:'Base',arc:'Arc',bsc:'BNB Chain',solana:'Solana'};
const num=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2});
const usd=n=>'$'+(n<.0001?n.toExponential(2):n<1?Number(n.toPrecision(4)):num.format(n));
const time=t=>new Date(t).toISOString().slice(11,16)+' UTC';
const relative=n=>Number.isFinite(n)?`<b class="${n>=0?'up':'down'}">${n>0?'+':''}${num.format(n)}%</b>`:'';
const url=r=>'/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:r.chain,address:r.address,pool:r.pool});
function row(r,art){
 const tone=r.signal==='building'?'up':r.signal==='losing depth'?'down':'';
 const name=r.symbol||r.address.slice(0,7);
 const scout=`/pet/?${new URLSearchParams({chain:r.chain,address:r.address,pool:r.pool})}#scout`;
 return `<article class="signal"><a class="market" href="${esc(url(r))}" target="_top" title="${esc(r.address)} · ${esc(r.pool)}">
 <div class="top"><div class="crest" aria-hidden="true">${esc([...name].slice(0,2).join(''))}${art&&r.imageUrl?`<img src="${esc(r.imageUrl)}" loading="lazy" referrerpolicy="no-referrer" alt="">`:''}</div><div class="token"><strong>${esc(name)}</strong><small>${chains[r.chain]} · ${esc(r.address.slice(0,5))}…${esc(r.address.slice(-4))}</small></div>
 <span class="status ${tone}">${r.signal} ↗</span></div>
 <div class="stats"><div><small>Price</small>${usd(r.price)}${relative(r.growth?.price)}</div><div><small>1h volume</small>${usd(r.volume1)}${relative(r.growth?.volume)}</div>
 <div><small>Liquidity</small>${usd(r.liquidity)}${relative(r.growth?.depth)}</div></div>
 ${r.buy===null?'<small>Buy share unavailable</small>':`<div class="pressure"><small>1h buys</small><span><i style="width:${r.buy}%"></i></span>${r.buy}%</div>`}
 <small>${r.scouts?r.scouts+' scout wallet'+(r.scouts===1?'':'s'):'Streams scan'} · ${num.format(r.turnover)}× turnover · ${r.screened?'Screened':'Risk checks incomplete'}</small>
 <small>${esc(r.provider)} · ${time(r.seenAt)}${r.from?' · Δ over '+Math.round((r.seenAt-r.from)/60000)+'m':''}</small></a><a href="${esc(scout)}" class="scout" target="_top">Scout ${esc(name)} with your pet ↗</a></article>`;
}
class AlphaRadar extends HTMLElement{
 connectedCallback(){
  const root=this.shadowRoot||this.attachShadow({mode:'open'});
  this.abort?.abort();
  const controller=this.abort=new AbortController();
  const {signal}=controller;
  let filter='all',shared=false,sample=null,limit=6,loading=false;
  root.innerHTML=`<link rel="stylesheet" href="/pet/radar.css">
   <section aria-label="Alpha Radar"><header><div><small>Streams &nbsp; / &nbsp; Scout League</small>
   <h2>Alpha <em>Radar</em></h2></div>
   ${this.hasAttribute('in-league')?'<a class="cta" target="_top" href="/?view=compact-intel&amp;stream=home&amp;room=radar">Streams ↗</a>':'<a class="cta" target="_top" href="/pet/#league">Play League ↗</a>'}</header>
   <div class="tools"><select aria-label="Radar network">${Object.entries(chains).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>
    <button id="shared" aria-pressed="false">Scouts only</button>
    <button id="refresh" aria-label="Refresh Alpha Radar">↻</button></div>
   <div class="info" role="status">Scanning recent pools…</div>
   <div class="grid"></div><button hidden id="more">Show more</button>
   <details><summary>What qualifies?</summary>
   <p>Shared Hatchery discoveries stay visible for up to 24 hours. Changes compare the same pool to the first shared reading after at least five minutes. Building requires a recent risk screen, hourly volume up 25% or more, at least 90% of initial liquidity and a buy share of 55% or more. Losing depth means liquidity fell over 10%.</p>
   <p>Market scans have no shared discovery. They require hourly volume of at least 0.25× liquidity and 55% buys. Buy share uses trade counts with at least 10 trades. All pools require $10K depth and a reading no older than 10 minutes. A screen cannot guarantee safety or returns.</p></details></section>`;
  const $=s=>root.querySelector(s);
  const art=!this.hasAttribute('in-league');
  root.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)e.target.remove();},{capture:true,signal});
  function paint(){
   const list=sample.rows.filter(r=>(filter==='all'||filter===r.chain)&&(!shared||r.scouts));
   $('.grid').innerHTML=list.slice(0,limit).map(r=>row(r,art)).join('');
   $('.info').textContent=list.length?list.length+' pools · '+list.filter(r=>r.scouts).length+' scouted · '+time(sample.now):
    'No qualifying pools in this view. Try all chains or check after the next scan.';
   $('#more').hidden=list.length<=limit;
  }
  async function load(){
   if(loading||signal.aborted)return;
   loading=true;$('#refresh').disabled=true;
   try{
    const response=await fetch('/api/pet/radar',{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
    if(!response.ok)throw Error();
    const next=await response.json();
    if(signal.aborted)return;
    sample=next;paint();
   }catch{
    if(signal.aborted)return;
    sample=null;$('.grid').replaceChildren();$('#more').hidden=true;
    $('.info').textContent='Radar is offline. Refresh to check again.';
   }finally{loading=false;if(!signal.aborted)$('#refresh').disabled=false;}
  }
  $('select').onchange=e=>{filter=e.target.value;limit=6;if(sample)paint();};
  $('#shared').onclick=e=>{shared=!shared;limit=6;e.currentTarget.setAttribute('aria-pressed',String(shared));if(sample)paint();};
  $('#more').onclick=()=>{limit+=6;paint();};
  $('#refresh').onclick=load;
  this.timer=setInterval(()=>{if(!document.hidden)void load();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load();},{signal});
  void load();
 }
 disconnectedCallback(){this.abort?.abort();clearInterval(this.timer);}
}
if(!customElements.get('axo-alpha-radar'))customElements.define('axo-alpha-radar',AlphaRadar);
