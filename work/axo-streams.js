/* A dashboard is a live stream definition, never a saved list of result cards. */
const axoStreamTypes=[...AxoStreamSchema.types];
const axoStreamChains=['solana','base','bsc','robinhood','arc','ethereum'];
const axoNarratives={momentum:'Activity momentum',new:'New pools',liquid:'Deep liquidity'};
function axoNormalizeStream(value){if(value?.type==='radio'||value?.type==='axo-radio')value={...value,type:'home',id:null,chain:null};return AxoStreamSchema.normalize(value);}
function axoReadJson(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
let axoStream=axoNormalizeStream({type:'home',filters:{liquidity:axoLiquidity,lens:axoLens,sensitivity:axoSensitivity,chains:selected}}),axoStreamBack=[],axoShortcuts=[];
const storedShortcuts=axoReadJson('axo-stream-shortcuts-v1',[]);if(Array.isArray(storedShortcuts))axoShortcuts=storedShortcuts.filter(s=>typeof s?.id==='string'&&typeof s?.name==='string').map(s=>({id:s.id.slice(0,64),name:s.name.slice(0,40),updatedAt:Number.isSafeInteger(s.updatedAt)?s.updatedAt:0,stream:axoNormalizeStream(s.stream)}));
let axoMemoryRevision=0,axoMemoryProjects=[],axoMemoryPreferences=axoReadJson('axo-stream-preferences-v1',{theme:document.documentElement.dataset.theme,updatedAt:0}),axoMemoryWriteTimer=null,axoMemoryObservationTimer=null;const axoMemoryObserved=new Map(),axoMemoryPending=new Map();let axoShortcutTombstones=axoReadJson('axo-stream-shortcut-tombstones-v1',[]);axoShortcuts=axoMergeShortcuts(axoShortcuts,[],axoShortcutTombstones);
function axoPersistShortcuts(){try{localStorage.setItem('axo-stream-shortcuts-v1',JSON.stringify(axoShortcuts));localStorage.setItem('axo-stream-shortcut-tombstones-v1',JSON.stringify(axoShortcutTombstones));axoQueueMemorySync();return true}catch{toast('Could not save stream shortcuts in this browser.','error');return false}}
function axoQueueMemorySync(){clearTimeout(axoMemoryWriteTimer);axoMemoryWriteTimer=setTimeout(async()=>{try{const r=await fetch('/api/stream-memory',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({op:'sync',baseRevision:axoMemoryRevision,shortcuts:axoShortcuts.map(s=>({...s,updatedAt:s.updatedAt||Date.now()})),tombstones:axoShortcutTombstones.slice(-128),preferences:axoMemoryPreferences})});const d=await r.json();if(r.status===409){axoMemoryRevision=d.revision||0;const server=d.shortcuts||[];axoShortcutTombstones=axoMergeTombstones(axoShortcutTombstones,d.tombstones||[]);axoShortcuts=axoMergeShortcuts(axoShortcuts,server,axoShortcutTombstones);axoPersistLocalOnly();axoRenderShortcuts();axoQueueMemorySync();return}if(r.ok)axoMemoryRevision=d.revision||axoMemoryRevision}catch{}} ,350)}
function axoPersistLocalOnly(){try{localStorage.setItem('axo-stream-shortcuts-v1',JSON.stringify(axoShortcuts));localStorage.setItem('axo-stream-shortcut-tombstones-v1',JSON.stringify(axoShortcutTombstones));localStorage.setItem('axo-stream-preferences-v1',JSON.stringify(axoMemoryPreferences))}catch{}}
function axoMergeTombstones(a,b){const m=new Map();for(const t of [...(a||[]),...(b||[])])if(t?.id&&Number.isSafeInteger(t.deletedAt)&&(!m.has(t.id)||t.deletedAt>m.get(t.id).deletedAt))m.set(t.id,t);return [...m.values()].slice(-128)}
function axoMergeShortcuts(a,b,t=[]){const dead=new Map(t.map(x=>[x.id,x.deletedAt]));const map=new Map();for(const s of [...(a||[]),...(b||[])]){if(!s?.id)continue;const old=map.get(s.id);if(!old||(s.updatedAt||0)>(old.updatedAt||0))map.set(s.id,s)}return [...map.values()].filter(s=>(s.updatedAt||0)>(dead.get(s.id)||0)).sort((x,y)=>(y.updatedAt||0)-(x.updatedAt||0)).map(s=>({...s,stream:axoNormalizeStream(s.stream)}))}
async function axoLoadMemory(){try{const r=await fetch('/api/stream-memory',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const d=await r.json();axoMemoryRevision=Number(d.revision)||0;const serverShortcuts=d.shortcuts||[],serverTombstones=d.tombstones||[];axoShortcutTombstones=axoMergeTombstones(axoShortcutTombstones,serverTombstones);axoShortcuts=axoMergeShortcuts(axoShortcuts,serverShortcuts,axoShortcutTombstones);axoMemoryProjects=Array.isArray(d.projects)?d.projects:[];const serverPreferences=d.preferences&&typeof d.preferences==='object'?d.preferences:{};if((serverPreferences.updatedAt||0)>(axoMemoryPreferences.updatedAt||0)&&['light','dark'].includes(serverPreferences.theme)){axoMemoryPreferences=serverPreferences;try{localStorage.setItem('axo-stream-preferences-v1',JSON.stringify(axoMemoryPreferences))}catch{}document.documentElement.dataset.theme=serverPreferences.theme;try{localStorage.setItem('axo-theme',serverPreferences.theme)}catch{}if(typeof axoThemeLabel==='function')axoThemeLabel()}else if((axoMemoryPreferences.updatedAt||0)>(serverPreferences.updatedAt||0))setTimeout(axoQueueMemorySync,0);axoPersistLocalOnly();axoRenderShortcuts();render(true);const serverShortcutTimes=new Map(serverShortcuts.map(x=>[x.id,x.updatedAt||0])),serverTombstoneTimes=new Map(serverTombstones.map(x=>[x.id,x.deletedAt||0]));if(axoShortcuts.some(x=>(x.updatedAt||0)>(serverShortcutTimes.get(x.id)||0))||axoShortcutTombstones.some(x=>(x.deletedAt||0)>(serverTombstoneTimes.get(x.id)||0))||(axoMemoryPreferences.updatedAt||0)>(serverPreferences.updatedAt||0))axoQueueMemorySync()}catch{}}
function axoCaptureStream(){return axoNormalizeStream({...axoStream,filters:{chains:[...selected],liquidity:axoLiquidity,lens:axoLens,sensitivity:axoSensitivity}})}
function axoStreamTitle(s=axoStream){const chain=s.chain||s.project?.chain;return s.type==='news'||s.type==='news-topic'?'News · '+(s.id||'all headlines')+' · '+(chain||'all chains'):s.type==='home'?'Market home':s.type==='watchlist'?'Watchlist':s.type==='discovery'?'Discovery · '+(s.id||'all projects'):s.type==='chain'?chain+' market':s.type==='launchpads'?(chain?chain+' · ':'')+'Launchpads':s.type==='launchpad'?(s.id||'Launchpad')+' · '+(chain||'all chains'):s.type==='narrative'?(s.id?.startsWith('category:')?s.id.slice(9):axoNarratives[s.id])+' · '+(chain||'all chains'):'Project · '+(axoStreamProject?.symbol||s.project?.address.slice(0,10)||'research')}
function axoStreamMatch(p){if(!p)return false;const s=axoStream;if(s.chain&&p.chain!==s.chain)return false;if(selected.length&&!selected.includes(p.chain))return false;if(s.type==='project')return p.chain===s.project.chain&&p.address===s.project.address&&p.pair===s.project.pool;if(['launchpads','launchpad'].includes(s.type))return false; // DEX identity is not launchpad origin.
 if(s.type==='narrative'){if(s.id?.startsWith('category:'))return false;if(s.id==='new')return p.createdAt&&Date.now()-p.createdAt<=7*86400000;if(s.id==='liquid')return p.liquidity>=1000000;if(s.id==='momentum')return acceleration(p)>=2&&p.volume1>=25000&&p.liquidity>=100000&&!p.boosts}return true}
function axoStreamCardVisible(id){if(/^(?:axo-radio|stream-data-radio|radio)(?:$|[-:])/i.test(id))return false;if(id.startsWith('stream-data-'))return true;if(axoStream.type==='home')return true;if(axoStream.type==='project')return false;if(id.startsWith('project-'))return axoStreamMatch(axoProjectMap.get(id));if(id.startsWith('request-')||id.startsWith('event-')||id==='watchlist')return false;if(axoStream.type==='project')return false;if(axoStream.type==='chain')return ['brief','capital','chainvolume','launches','launchpads','coverage'].includes(id);if(axoStream.type==='narrative')return ['launches','coverage'].includes(id);return ['coverage'].includes(id)}
const axoCandidatesBeforeStreams=candidates;candidates=function(){return axoCandidatesBeforeStreams().filter(axoStreamMatch)};
const axoLaunchpadsBeforeStreams=launchpads;launchpads=function(){if(!axoStream.chain)return axoLaunchpadsBeforeStreams();const pads=axoPads();return shell('launchpads','Launchpads on '+axoStream.chain,'Provider-listed chain association',pads.length?pads.slice(0,8).map(p=>'<button class="table-row" data-stream-pad="'+esc(p.slug||p.name)+'"><span class="grow">'+esc(p.name)+'</span><b>'+fmt(p.volume)+'</b></button>').join(''):'<p class="blank">No verified launchpad entry for this chain.</p>','<div class="source">DefiLlama · volumes may span multiple chains</div>')};
const axoStreamStyle=document.createElement('style');axoStreamStyle.textContent=`.axo-stream-ui{margin:0 0 14px}.axo-stream-bar{display:flex;gap:7px;align-items:center;flex-wrap:wrap;padding:7px 0}.axo-stream-bar h2{font-size:13px}.axo-stream-note{font-size:10px;color:var(--ax-muted);margin:3px 0 10px}.axo-stream-choices{display:flex;gap:5px;flex-wrap:wrap}.axo-stream-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px;margin:10px 0}.axo-stream-box{border:1px solid var(--ax-border);background:var(--ax-surface);border-radius:10px;padding:12px;text-align:left;min-width:0}.axo-stream-box h3{font-size:12px;margin-bottom:7px}.axo-stream-box p{margin:5px 0}.axo-stream-toolbar{display:flex;gap:4px;align-items:center;max-width:45vw;overflow:auto}.axo-stream-icon{flex-shrink:0;min-width:30px;height:30px;padding:3px 7px;border:1px solid var(--ax-border);border-radius:8px;font-size:12px;background:var(--ax-raised);color:var(--ax-text)}.axo-stream-icon[aria-current="page"]{outline:1px solid var(--ax-action)}.axo-stream-form label{display:block;margin:9px 0 4px}.axo-stream-form input,.axo-stream-form select{max-width:100%;padding:8px;border:1px solid var(--ax-border);background:var(--ax-raised);color:var(--ax-text);border-radius:6px}.axo-candles{width:100%;height:280px;display:block}.axo-candle-detail{min-height:30px;font-size:10px;font-variant-numeric:tabular-nums;color:var(--ax-muted)}.axo-project-address{font:10px monospace;overflow-wrap:anywhere;color:var(--ax-muted)}.axo-project-chart{grid-column:1/-1}.axo-notification-log{max-height:50vh;overflow:auto}.axo-notification-log p{padding:8px;border-bottom:1px solid var(--ax-divider)}.header-actions{flex-wrap:wrap;justify-content:flex-end}@media(max-width:700px){.axo-stream-toolbar{max-width:70vw}.axo-stream-grid{grid-template-columns:1fr}.axo-candles{height:235px}}`;document.head.append(axoStreamStyle);
axoStreamStyle.textContent+=`.top-instruments{flex-wrap:wrap}.axo-stream-toolbar{display:flex;flex-wrap:wrap;gap:8px;max-width:100%;min-width:0;overflow:visible}.axo-shortcut-group{display:flex;align-items:center;gap:4px;min-width:0;max-width:100%}.axo-shortcut-label{font-size:9px;letter-spacing:.6px;text-transform:uppercase;color:var(--ax-muted);margin-right:3px}.axo-saved-group{border-left:1px solid var(--ax-border);padding-left:8px}.axo-saved-icons{display:flex;gap:4px;min-width:0;max-width:180px;overflow-x:auto;padding:3px}.axo-saved-icons:empty{display:none}.axo-stream-toolbar .axo-stream-icon{display:grid;place-items:center;width:30px;min-width:30px;padding:3px;font-weight:650}.axo-stream-icon svg{width:16px;height:16px}.axo-stream-toolbar .axo-stream-icon[aria-current]{outline:none;border-color:var(--ax-action);color:var(--ax-action);background:color-mix(in srgb,var(--ax-action) 13%,var(--ax-surface));box-shadow:inset 0 -2px var(--ax-action)}.axo-stream-toolbar .axo-stream-icon:focus-visible{outline:2px solid var(--ax-action);outline-offset:2px}.axo-saved-icons .axo-stream-icon{border-style:dashed}@media(max-width:700px){.axo-stream-toolbar{width:100%;max-width:100%;row-gap:4px}.axo-common-group .axo-shortcut-label{display:none}.axo-saved-group{border-left:0;padding-left:0}.axo-saved-icons{max-width:calc(100vw - 160px)}.axo-shortcut-group{padding-top:3px;padding-bottom:3px}}`;
const axoCommonStreams=[
 {key:'home',name:'Market home',type:'home',icon:'<path d="m2 9 8-7 8 7M4 8v10h5v-6h2v6h5V8"/>'},
 {key:'solana',name:'Solana market',type:'chain',chain:'solana',icon:'<path d="m5 4-2 2h12l2-2ZM3 9l2 2h12l-2-2Zm2 5-2 2h12l2-2Z"/>'},
 {key:'base',name:'Base market',type:'chain',chain:'base',icon:'<circle cx="10" cy="10" r="7"/><path d="M3 10h11"/>'},
 {key:'arc',name:'Arc market',type:'chain',chain:'arc',icon:'<path d="M3 16 10 3l7 13M6 11h8"/>'},
 {key:'bsc',name:'BNB Chain market',type:'chain',chain:'bsc',icon:'<path d="m10 2 4 4-4 4-4-4Zm0 8 4 4-4 4-4-4ZM2 10l2-2 2 2-2 2Zm12 0 2-2 2 2-2 2Z"/>'},
 {key:'new',name:'New pools',type:'narrative',id:'new',icon:'<path d="m10 2 2.5 5.5L18 10l-5.5 2.5L10 18l-2.5-5.5L2 10l5.5-2.5Z"/>'},
 {key:'launchpads',name:'Launchpads',type:'launchpads',icon:'<path d="M7 13c0-6 4-10 10-10 0 6-4 10-10 10Zm0-5H3l-1 5h5m5 0v5l5-1v-5M6 15l-3 3"/><circle cx="13" cy="7" r="1"/>'},
 {key:'momentum',name:'Activity momentum',type:'narrative',id:'momentum',icon:'<path d="M2 15h3l3-9 4 11 3-7h3M13 3h5v5"/>'},
 {key:'news',name:'News & narratives',type:'news',icon:'<rect x="3" y="3" width="14" height="14" rx="2"/><path d="M6 6h3v4H6Zm6 0h2m-2 3h2m-8 4h8"/>'}
];
const axoShortcutBar=document.createElement('nav');axoShortcutBar.className='axo-stream-toolbar';axoShortcutBar.setAttribute('aria-label','Live stream shortcuts');document.querySelector('.top-instruments').prepend(axoShortcutBar);
function axoShortcutSignature(value){const s=axoNormalizeStream(value);s.filters.chains.sort();if(s.project&&s.project.chain!=='solana'){s.project.address=s.project.address.toLowerCase();s.project.pool=s.project.pool.toLowerCase()}return JSON.stringify(s)}
function axoUpdateShortcutState(){
 const s=axoCaptureStream();
 for(const b of axoShortcutBar.querySelectorAll('[data-common-stream]')){
  const p=axoCommonStreams.find(p=>p.key===b.dataset.commonStream);
  const active=p.type==='chain'?s.type==='chain'&&s.chain===p.chain:
   p.key==='news'?['news','news-topic'].includes(s.type):
   p.key==='launchpads'?['launchpads','launchpad'].includes(s.type):
   s.type===p.type&&(!p.chain||s.chain===p.chain)&&(p.id?s.id===p.id:!s.id);
  if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 const signature=axoShortcutSignature(s),match=axoShortcuts.find(p=>axoShortcutSignature(p.stream)===signature);
 for(const b of axoShortcutBar.querySelectorAll('[data-stream-shortcut]')){if(b.dataset.streamShortcut===match?.id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
}
function axoRenderShortcuts(){axoShortcutBar.innerHTML='<div class="axo-shortcut-group axo-common-group" role="group" aria-label="Common live streams"><span class="axo-shortcut-label">Streams</span>'+axoCommonStreams.map(p=>'<button type="button" class="axo-stream-icon" data-common-stream="'+p.key+'" '+(p.key==='home'?'data-stream-home ':'')+'title="'+esc(p.name)+'" aria-label="'+esc(p.name)+'"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+p.icon+'</svg></button>').join('')+'</div><div class="axo-shortcut-group axo-saved-group" role="group" aria-label="Saved live streams"><span class="axo-shortcut-label">Saved</span><div class="axo-saved-icons">'+axoShortcuts.map((s,i)=>'<button type="button" class="axo-stream-icon" data-stream-shortcut="'+esc(s.id)+'" title="'+esc(/^(?:axo\s+)?radio$/i.test(s.name)?'Radio retired · opens Market home':s.name)+'" aria-label="Open live stream: '+esc(/^(?:axo\s+)?radio$/i.test(s.name)?'Radio retired · opens Market home':s.name)+'">'+(i+1)+'</button>').join('')+'</div><button type="button" class="axo-stream-icon" data-stream-save title="Save this live stream" aria-label="Save this live stream">＋</button><button type="button" class="axo-stream-icon" data-stream-manage title="Manage saved streams" aria-label="Manage saved streams">⋯</button></div>';axoUpdateShortcutState()}
axoShortcutBar.addEventListener('click',e=>{const b=e.target.closest('[data-common-stream]');if(!b||b.dataset.commonStream==='home')return;const p=axoCommonStreams.find(p=>p.key===b.dataset.commonStream);axoGoStream({type:p.type,chain:p.chain||null,id:p.id||null,filters:{chains:[],liquidity:axoLiquidity,lens:p.key==='new'?'all':axoLens,sensitivity:axoSensitivity}})});
axoShortcutBar.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!e.target.matches('.axo-stream-icon'))return;const buttons=[...e.target.closest('.axo-shortcut-group').querySelectorAll('.axo-stream-icon')].filter(b=>!b.disabled&&b.getClientRects().length),i=buttons.indexOf(e.target),next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;e.preventDefault();buttons[next].focus()});
function axoGoStream(value,push=true){if(push)axoStreamBack.push(axoCaptureStream());axoStream=axoNormalizeStream(value);selected=axoStream.chain?[axoStream.chain]:axoStream.project?[axoStream.project.chain]:axoStream.filters.chains;axoLiquidity=axoStream.filters.liquidity;axoLens=axoStream.filters.lens;axoSensitivity=axoStream.filters.sensitivity;$('axoLiquidity').value=String(axoLiquidity/1000);$('axoLiquidityValue').textContent=fmt(axoLiquidity);$('axoLens').value=axoLens;$('axoSensitivity').value=String(axoSensitivity);axoExpanded.clear();manualUntil=0;axoStreamProject=null;axoStreamResearch=null;axoChartData=null;render(true);if(axoStream.type==='project')axoLoadStreamProject();if(!window.AxoStreamGuide)toast('Opened '+axoStreamTitle()+'.')}
function axoStreamTarget(type,extra={}){return {...axoCaptureStream(),type,...extra}}
function axoPads(chain=axoStream.chain){return (feed('dex').data?.launchpads||[]).filter(p=>!chain||(p.chains||[]).includes(snapshot.chains.find(c=>c.id===chain)?.llama||({solana:'Solana',base:'Base',bsc:'BSC',ethereum:'Ethereum',robinhood:'Robinhood Chain',arc:'Arc'})[chain]))}
function axoStreamContent(){const s=axoStream;let content='';const chains=snapshot.chains||[];
 if(s.type==='launchpads'){const pads=axoPads();content='<p class="axo-stream-note">All '+pads.length+' launchpads returned by DefiLlama for this scope. Chain association is provider metadata; reported volume may include other chains. This is not a complete launchpad registry.</p><div class="axo-stream-grid">'+pads.map(p=>'<button class="axo-stream-box" data-stream-pad="'+esc(p.slug||p.name)+'"><h3>'+esc(p.name)+'</h3><b>'+fmt(p.volume)+'</b><p class="mini">24h volume · '+pct(p.change)+'</p><p class="mini">'+esc((p.chains||[]).join(', '))+'</p></button>').join('')+'</div>'+(!pads.length?'<p class="axo-stream-note">No verified launchpad entries are available for this chain. DEX pools are not substituted.</p>':'')}
 if(s.type==='launchpad'){const p=axoPads().find(x=>(x.slug||x.name)===s.id);content=p?'<div class="axo-stream-grid"><div class="axo-stream-box"><h3>'+esc(p.name)+'</h3><p>24h reported volume <b>'+fmt(p.volume)+'</b></p><p>24h change '+pct(p.change)+'</p><p class="mini">DefiLlama · '+freshness('dex')+' · across '+esc((p.chains||[]).join(', '))+'</p></div><div class="axo-stream-box"><h3>Project membership</h3><p class="small">This source verifies a launchpad category and chain association, but does not identify which sampled projects launched here. No unrelated DEX projects are assigned to this stream.</p></div></div>':'<p class="axo-stream-note">This launchpad is not in the current provider response. The saved stream remains available for a later refresh.</p>'}
 if(s.type==='narrative')content='<p class="axo-stream-note">Explicit research screen, not a verified cultural narrative: '+(s.id==='new'?'pool age ≤7 days':s.id==='liquid'?'liquidity ≥$1m':'hourly activity ≥2× prior pace, liquidity ≥$100k, 1h volume ≥$25k, no active boost')+'. Matching current projects: '+candidates().length+'. No thematic relationship is inferred from token names.</p>';
 if(s.type==='narrative'&&s.id?.startsWith('category:')){const c=(feed('trending').data?.categories||[]).find(x=>x.name===s.id.slice(9));content=c?'<div class="axo-stream-grid"><div class="axo-stream-box"><h3>'+esc(c.name)+'</h3><p>Category market-cap change '+pct(c.change)+'</p><p>Category trading volume '+fmt(c.volume)+'</p><p class="mini">CoinGecko category metadata · '+freshness('trending')+' · global aggregate</p></div><div class="axo-stream-box"><h3>Constituent projects</h3><p class="small">This feed supplies a category trend, not verified membership for the sampled on-chain pools. No project is assigned to this narrative by its name.</p></div></div>':'<p class="axo-stream-note">This category is absent from the current trending response. Its saved stream is retained for later observations.</p>';}
 if(s.type==='project')content=axoProjectStreamMarkup();
 return content;
}
// Stream navigation lives in the toolbar. Stream-specific evidence lives in cards.
function axoStreamDataCards(){
 if(!['project','launchpad','launchpads'].includes(axoStream.type)&&!(axoStream.type==='narrative'&&axoStream.id?.startsWith('category:')))return [];
 const content=axoStreamContent(),t=document.createElement('template');t.innerHTML=content;const rows=[];
 for(const [index,box] of [...t.content.querySelectorAll('.axo-stream-box')].entries()){
  const chart=!!box.querySelector('[data-stream-frame]'),id=chart?'stream-data-project-chart':'stream-data-'+axoStream.type+'-'+index,card=document.createElement('article');card.className='card axo-stream-data-card';card.dataset.card=id;
  if(box.matches('button'))card.innerHTML=box.outerHTML;else card.innerHTML=box.innerHTML;
  rows.push([id,card.outerHTML]);
 }
 const notes=[...t.content.children].filter(el=>!el.classList.contains('axo-stream-grid')).map(el=>el.outerHTML).join('');
 if(notes)rows.push(['stream-data-coverage','<article class="card axo-stream-data-card" data-card="stream-data-coverage"><h3>Source coverage</h3>'+notes+'</article>']);
 return rows;
}
function axoRenderStream(){
 const title=axoStreamTitle(),detail=title+' · liquidity ≥'+fmt(axoLiquidity)+' · '+axoLens+' lens'+(axoStream.type==='narrative'&&!axoStream.id?.startsWith('category:')?' · Explicit research screen, not a verified cultural narrative: '+(axoStream.id==='new'?'pool age ≤7 days':axoStream.id==='liquid'?'liquidity ≥$1m':'hourly activity ≥2× prior pace, liquidity ≥$100k, 1h volume ≥$25k, no active boost'):'');
 $('axoStreamTitle').textContent=axoStream.type==='home'?'Your market stream':title;$('axoStreamTitle').title=detail;axoShortcutBar.title=detail;
 const menu=axoShortcutBar.querySelector('[data-stream-manage]');if(menu){menu.title='More streams & saved shortcuts · '+title;menu.setAttribute('aria-label','More streams and saved shortcuts')}
 const rows=axoStreamDataCards().filter(([id])=>window.axoStreamArrival?.allowsAux(id)!==false),continuity=axoContinuityCard();if(continuity)rows.push(['stream-data-continuity',continuity.outerHTML]);const ids=new Set(rows.map(([id])=>id)),board=$('board');let changed=false;
 for(const el of board.querySelectorAll('.axo-stream-data-card'))if(!ids.has(el.dataset.card)){rendered.delete(el.dataset.card);el.remove();changed=true}
 for(const [id,markup] of rows){let el=[...board.children].find(el=>el.dataset.card===id);if(el&&rendered.get(id)===markup)continue;const t=document.createElement('template');t.innerHTML=markup;if(!el){el=t.content.firstElementChild;board.append(el)}else{const focused=el.contains(document.activeElement)?document.activeElement:null,frame=focused?.dataset.streamFrame;if(window.axoPatchLiveCard)window.axoPatchLiveCard(el,t.content.firstElementChild);else el.innerHTML=t.content.firstElementChild.innerHTML;if(frame)el.querySelector('[data-stream-frame="'+frame+'"]')?.focus({preventScroll:true})}rendered.set(id,markup);changed=true}
 if(changed)layout();
}
function axoMemoryStreamId(s=axoStream){return (s.type+'-'+(s.chain||s.project?.chain||'all')+'-'+(s.id||s.project?.address||'main')+'-'+(s.project?.pool||'')).toLowerCase().replace(/[^a-z0-9_-]/g,'-').slice(0,64)}
function axoObserveVisible(){if(!['home','chain','narrative','watchlist','project','discovery'].includes(axoStream.type))return;let rows=axoStream.type==='project'?(axoStreamProject?[axoStreamProject]:[]):axoStream.type==='watchlist'?axoWatch:candidates();if(axoStream.type!=='project')rows=rows.filter(p=>{const card=document.querySelector('[data-card="project-'+CSS.escape(p.id)+'"]');return !!card&&card.getClientRects().length>0});const id=axoMemoryStreamId(),pending=axoMemoryPending.get(id)||{title:axoStreamTitle(),definition:axoCaptureStream(),projects:new Map()};for(const p of rows||[]){const pool=p.pair||p.pool;if(!p.chain||!p.address||!pool)continue;const key=[p.chain,p.chain==='solana'?p.address:p.address.toLowerCase(),p.chain==='solana'?pool:pool.toLowerCase()].join(':'),seen=id+':'+key;if(Date.now()-(axoMemoryObserved.get(seen)||0)<900000||pending.projects.has(key))continue;pending.projects.set(key,{chain:p.chain,address:p.address,pool,name:p.name||null,symbol:p.symbol||null,price:p.price??null,liquidity:p.liquidity??null,volume1:p.volume1??null,volume24:p.volume24??null,change1:p.change1??null,sourceObservedAt:Number.isSafeInteger(p.seenAt)?p.seenAt:null,observedAt:Date.now()})}if(!pending.projects.size)return;axoMemoryPending.set(id,pending);clearTimeout(axoMemoryObservationTimer);axoMemoryObservationTimer=setTimeout(()=>{const jobs=[...axoMemoryPending.entries()];axoMemoryPending.clear();for(const [streamId,job]of jobs){const batch=[...job.projects.values()].slice(0,24);for(const p of batch)axoMemoryObserved.set(streamId+':'+p.chain+':'+(p.chain==='solana'?p.address:p.address.toLowerCase())+':'+(p.chain==='solana'?p.pool:p.pool.toLowerCase()),Date.now());fetch('/api/stream-memory',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-axo-request':'1'},body:JSON.stringify({op:'observe',stream:{id:streamId,title:job.title,definition:job.definition},projects:batch})}).then(r=>r.ok?axoLoadMemory():null).catch(()=>{})}},700)}
function axoContinuityCard(){const types=['home','chain','narrative','watchlist','project','discovery'];if(!types.includes(axoStream.type))return null;const rows=axoMemoryProjects.filter(x=>x.stream?.definition&&axoShortcutSignature(x.stream.definition)===axoShortcutSignature(axoCaptureStream())&&(axoStream.type!=='project'||x.chain===axoStream.project.chain&&(x.chain==='solana'?x.address===axoStream.project.address:x.address.toLowerCase()===axoStream.project.address.toLowerCase())&&(x.chain==='solana'?x.pool===axoStream.project.pool:x.pool?.toLowerCase()===axoStream.project.pool.toLowerCase()))).slice(0,6);const content='<h3>Stream continuity</h3><p class="mini">Previously observed exact projects — remembered history, not proof they are active now.</p>'+(rows.length?rows.map(x=>'<div class="axo-stream-note"><b>'+esc(x.payload?.symbol||x.payload?.name||x.address.slice(0,10))+'</b> · '+esc(x.chain)+' · first '+esc(new Date(x.firstSeen).toLocaleDateString())+' · last '+esc(new Date(x.lastSeen).toLocaleDateString())+' · observed '+x.seenCount+'×'+(x.pool?'<button class="btn" data-memory-open="'+esc(x.chain)+'|'+esc(x.address)+'|'+esc(x.pool)+'">Open remembered exact pool</button>':'')+'</div>').join(''):'<p class="mini">No prior project observations for this stream yet.</p>');const el=document.createElement('article');el.className='card axo-stream-data-card';el.dataset.card='stream-data-continuity';el.innerHTML=content;return el}
const axoStreamExtraBase=axoExtraCards;axoExtraCards=function(){return [...axoStreamExtraBase(),...axoStreamDataCards()]};
const axoStreamPriorityBase=priority;priority=function(id){return id.startsWith('stream-data-')?600:axoStreamPriorityBase(id)};
function axoMoreStreamsMarkup(){
 const chainNames={solana:'Solana',base:'Base',bsc:'BNB Chain',ethereum:'Ethereum',robinhood:'Robinhood',arc:'Arc'},button=(attribute,value,label)=>'<button class="btn" '+attribute+'="'+esc(value)+'">'+esc(label)+'</button>';
 return '<p class="small">Current: '+esc(axoStreamTitle())+'</p><button class="btn" data-stream-back '+(!axoStreamBack.length?'disabled':'')+'>← Previous stream</button><div class="panel"><h3>Markets & discovery</h3><div class="axo-stream-choices">'+Object.entries(chainNames).map(([id,label])=>button('data-stream-chain',id,label)).join('')+'</div><div class="axo-stream-choices" style="margin-top:8px"><button class="btn" data-stream-pads>Launchpads in this scope</button>'+Object.entries(axoNarratives).map(([id,label])=>button('data-stream-narrative',id,label)).join('')+'</div></div><div class="panel"><h3>Category trends</h3><div class="axo-stream-choices">'+((feed('trending').data?.categories||[]).map(c=>button('data-stream-category',c.name,c.name)).join('')||'<span class="mini">No category trends returned yet.</span>')+'</div></div><div class="panel"><h3>News scope</h3><div class="axo-stream-choices"><button class="btn" data-news-chain="">All chains</button>'+Object.entries(chainNames).map(([id,label])=>button('data-news-chain',id,label)).join('')+'</div><details style="margin-top:8px"><summary>Topics</summary><div class="axo-stream-choices"><button class="btn" data-news-all>All topics</button>'+(['bitcoin','ethereum','policy','stablecoins','defi','tokenization','ai','memecoins','security','scaling','prediction']).map(id=>button('data-news-topic',id,id)).join('')+'</div></details><button class="btn" data-news-coverage>News sources & coverage</button></div>';
}
// Close the compact toolbar's drawer before navigating; news uses capture handlers.
document.addEventListener('click',e=>{if(modalOpen&&e.target.closest('#detail')&&e.target.closest('[data-stream-chain],[data-stream-pads],[data-stream-narrative],[data-stream-category],[data-stream-back],[data-news-chain],[data-news-topic],[data-news-all],[data-news-coverage]'))close()},true);
axoStreamStyle.textContent+=`html[data-theme] body .axo-stream-data-card{padding:12px;background:var(--ax-surface);color:var(--ax-text);border-color:var(--ax-border);overflow-wrap:anywhere}.axo-stream-data-card h3{font-size:12px;margin-bottom:8px}.axo-stream-data-card p{margin:7px 0}.axo-stream-data-card>.axo-stream-box{width:100%;border:0;padding:0;margin:0}.axo-stream-data-card .row{flex-wrap:wrap}.axo-stream-data-card .axo-candles{height:auto;min-height:210px}.axo-stream-data-card .axo-candle-detail{overflow-wrap:anywhere}`;

function axoSaveStreamPanel(){open('<h2 id="drawerTitle">Save this live stream</h2><p>Stores the stream scope, filters, research lens and chart interval. Results are evaluated again from current feeds when reopened.</p><form id="axoSaveStreamForm" class="axo-stream-form"><label for="axoStreamName">Shortcut name</label><input id="axoStreamName" maxlength="40" required value="'+esc(axoStreamTitle())+'"><button class="btn primary" type="submit">Save</button></form>');$('axoSaveStreamForm').onsubmit=e=>{e.preventDefault();const name=$('axoStreamName').value.trim();if(!name)return;axoShortcuts.push({id:'stream-'+Date.now(),name:name.slice(0,40),updatedAt:Date.now(),stream:axoCaptureStream()});if(axoPersistShortcuts()){axoRenderShortcuts();close();toast('Saved live stream: '+name+'.')}}}
function axoManageStreams(){open('<h2 id="drawerTitle">Streams & saved shortcuts</h2>'+axoMoreStreamsMarkup()+'<h3>Saved live streams</h3><p>Stored in this browser and, when available, its private server workspace. Each shortcut runs against current data.</p>'+axoShortcuts.map(s=>'<div class="panel axo-stream-form"><input aria-label="Shortcut name" maxlength="40" data-stream-name="'+esc(s.id)+'" value="'+esc(s.name)+'"><button class="btn" data-stream-rename="'+esc(s.id)+'">Rename</button><button class="btn" data-stream-remove="'+esc(s.id)+'">Remove</button></div>').join('')+(!axoShortcuts.length?'<p>No streams saved yet.</p>':''))}
let axoStreamProject=null,axoStreamResearch=null,axoChartData=null,axoProjectLoading=false,axoChartLoading=false,axoChartRequest=0,axoChartCursor=null;const axoChartCache=new Map();
const axoStreamIdentity=()=>JSON.stringify(axoStream.project||null);
async function axoLoadStreamProject(quiet=false){const identity=axoStreamIdentity(),p=axoStream.project;if(!p)return;axoProjectLoading=true;axoRenderStream();try{const d=await window.AxoResearchAdapter.project(p);if(identity!==axoStreamIdentity())return;axoStreamResearch=d;axoStreamProject=d.pools?.find(x=>x.chain===p.chain&&x.address===p.address&&x.pair===p.pool)||null;if(!axoStreamProject)throw new Error('The selected exact pool is no longer returned. No alternate pool was selected.');axoProjectMap.set('project-'+axoStreamProject.id,axoStreamProject);axoLoadStreamChart(quiet)}catch(e){if(identity===axoStreamIdentity()){axoStreamResearch={error:e.message};if(!quiet)toast(e.message,'error')}}finally{if(identity===axoStreamIdentity()){axoProjectLoading=false;axoRenderStream()}}}
function axoChartMatches(d,p,frame){
 const interval={'15m':900,'1h':3600,'1d':86400,'1w':604800}[frame];
 const rows=d?.candles;
 return d?.chain===p.chain&&axoRowEq(d.address,p.address,p.chain)&&axoRowEq(d.pool,p.pool,p.chain)&&
  d.timeframe===frame&&d.currency==='USD'&&d.bucketSeconds===interval&&Array.isArray(rows)&&rows.length>0&&
  rows.every((r,i)=>Array.isArray(r)&&r.length>=6&&Number.isSafeInteger(r[0])&&r[0]>0&&r[0]<=Math.floor(Date.now()/1000)&&
   (!i||r[0]>rows[i-1][0])&&r.slice(1,6).every(Number.isFinite)&&r[3]>0&&r[2]>=Math.max(r[1],r[4])&&r[3]<=Math.min(r[1],r[4])&&r[5]>=0);
}
async function axoLoadStreamChart(quiet=false){
 const identity=axoStreamIdentity(),p=axoStream.project,frame=axoStream.timeframe,key=identity+frame;
 if(!p)return;
 const request=++axoChartRequest,active=()=>request===axoChartRequest&&identity===axoStreamIdentity()&&frame===axoStream.timeframe;
 const cached=axoChartCache.get(key);
 if(cached&&Date.now()-cached.fetched<120000){axoChartData=cached;axoChartLoading=false;axoRenderStream();return;}
 axoChartLoading=true;axoChartData=null;axoRenderStream();
 try{
  const response=await fetch('/api/ohlcv?'+new URLSearchParams({...p,timeframe:frame}));
  if(!response.ok)throw new Error('Chart provider could not be reached.');
  const data=await response.json();
  if(!active())return;
  if(data.status==='available'&&!axoChartMatches(data,p,frame))throw new Error('Chart evidence could not be matched to this pool and timeframe.');
  axoChartData={...data,fetched:Date.now()};
  if(data.status==='available'){
   axoChartCache.set(key,axoChartData);
   if(axoChartCache.size>40)axoChartCache.delete(axoChartCache.keys().next().value);
  }else if(!quiet)toast(data.reason||'Chart history unavailable.','error');
 }catch(error){
  if(active()){axoChartData={status:'unavailable',reason:error.message||'Chart history unavailable.'};if(!quiet)toast(axoChartData.reason,'error');}
 }finally{if(active()){axoChartLoading=false;axoRenderStream();}}
}
function axoCandleIndex(data){
 const key=axoStreamIdentity()+data.timeframe;
 const index=key===axoChartCursor?.key?data.candles.findIndex(row=>row[0]===axoChartCursor.time):-1;
 return index>=0?index:data.candles.length-1;
}
function axoCandleLabel(row){
 return new Date(row[0]*1000).toISOString()+' · O '+price(row[1])+' H '+price(row[2])+' L '+price(row[3])+' C '+price(row[4])+' · volume '+fmt(row[5])+(row[6]?' · '+row[6]+' observed days':'');
}
function axoCandleReadout(row){
 const iso=new Date(row[0]*1000).toISOString();
 const change=(row[4]/row[1]-1)*100;
 return '<time datetime="'+iso+'">'+iso.slice(5,16).replace('T',' ')+' UTC</time>'+
  [['O',row[1]],['H',row[2]],['L',row[3]],['C',row[4]],['Vol',row[5]]].map(([label,value])=>'<span>'+label+' <b>'+esc(label==='Vol'?fmt(value):price(value))+'</b></span>').join('')+
  (Number.isFinite(change)?'<span class="ax-candle-return" title="Open to close" data-direction="'+Math.sign(change)+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span>':'')+
  (row[6]?'<span>'+esc(row[6])+' observed days</span>':'');
}
function axoSelectCandle(card,index,focus=false){
 const d=axoChartData,row=d?.candles?.[index],candle=card?.querySelector('[data-candle="'+index+'"]');
 if(!row||!candle)return;
 axoChartCursor={key:axoStreamIdentity()+d.timeframe,time:row[0]};
 const previous=card.querySelector('[data-candle][aria-current="true"]');
 if(previous!==candle){
  if(previous){previous.setAttribute('aria-current','false');previous.setAttribute('tabindex','-1');}
  candle.setAttribute('aria-current','true');candle.setAttribute('tabindex','0');
  const detail=card.querySelector('.axo-candle-detail');
  if(detail)detail.innerHTML=axoCandleReadout(row);
  card.querySelector('[data-candle-step="-1"]')?.setAttribute('aria-disabled',String(index===0));
  card.querySelector('[data-candle-step="1"]')?.setAttribute('aria-disabled',String(index===d.candles.length-1));
 }
 if(focus)candle.focus({preventScroll:true});
}
let axoChartVolume=true;
function axoCandleSvg(d){
 if(!d?.candles?.length)return '';
 const chart=document.querySelector('[data-card="stream-data-project-chart"]');
 const w=Math.max(250,Math.min(1200,(chart?.clientWidth||Math.min(innerWidth-26,600))-24));
 const h=Math.max(195,Math.min(290,Math.round(w*.43))),left=w<400?55:67,right=13,top=14,bottom=28,rows=d.candles;
 const observedLow=Math.min(...rows.map(r=>r[3])),observedHigh=Math.max(...rows.map(r=>r[2]));
 const padding=observedHigh===observedLow?Math.max(observedHigh*.005,Number.MIN_VALUE):0;
 const low=Math.max(0,observedLow-padding),high=observedHigh+padding,span=high-low;
 const min=rows[0][0],max=rows.at(-1)[0]+d.bucketSeconds,plotWidth=w-left-right,cw=Math.max(1,Math.min(14,d.bucketSeconds/(max-min)*plotWidth*.65));
 // Volume has a separate zero-based USD scale. Both panes use the same
 // timestamps, leaving any intervals missing from the source blank.
 const peak=axoChartVolume?Math.max(...rows.map(r=>r[5])):0;
 const volumeHeight=peak?Math.round(h*.16):0;
 const x=t=>left+(t-min)/(max-min)*plotWidth,y=v=>top+(high-v)/span*(h-top-bottom-(peak?volumeHeight+15:0));
 const selected=axoCandleIndex(d);
 let svg='<svg class="axo-candles" viewBox="0 0 '+w+' '+h+'" role="group" aria-label="'+esc(d.timeframe)+' USD candles. Use Left and Right to read candles." >';
 for(let i=0;i<=4;i++){
  const value=low+span*i/4,yy=y(value);
  const label=value<.00001?'$'+value.toExponential(2):price(value);
  svg+='<line x1="'+left+'" x2="'+(w-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="var(--ax-divider)"/><text x="'+(left-6)+'" y="'+(yy+3)+'" text-anchor="end" fill="var(--ax-muted)" font-size="10">'+esc(label)+'</text>';
 }
 if(peak){
  const yy=h-bottom-volumeHeight;
  svg+='<line x1="'+left+'" x2="'+(w-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="var(--ax-divider)" stroke-dasharray="3 4"/>'+
   '<text x="'+(left-6)+'" y="'+(yy+5)+'" text-anchor="end" fill="var(--ax-muted)" font-size="10">Vol</text>'+
   '<text x="'+(left-6)+'" y="'+(yy+18)+'" text-anchor="end" fill="var(--ax-muted)" font-size="10">'+esc(fmt(peak))+'</text>';
 }
 for(const [i,row]of rows.entries()){
  const xx=x(row[0]+d.bucketSeconds/2),color=row[4]>=row[1]?'var(--ax-green)':'var(--ax-red)',label=esc(axoCandleLabel(row));
  const half=d.bucketSeconds/(max-min)*plotWidth/2;
  const barHeight=peak?row[5]/peak*volumeHeight:0,barWidth=Math.min(cw,half*1.6);
  svg+='<g tabindex="'+(i===selected?0:-1)+'" data-candle="'+i+'" aria-current="'+(i===selected)+'" aria-label="'+label+'"><title>'+label+'</title>'+
   '<rect class="axo-candle-hit" x="'+(xx-half)+'" y="'+top+'" width="'+(half*2)+'" height="'+(h-top-bottom)+'" fill="transparent"/>'+
   '<line class="axo-candle-cursor" x1="'+xx+'" x2="'+xx+'" y1="'+top+'" y2="'+(h-bottom)+'"/>'+
   (barHeight?'<rect class="ax-candle-volume" x="'+(xx-barWidth/2)+'" y="'+(h-bottom-barHeight)+'" width="'+barWidth+'" height="'+barHeight+'" fill="'+color+'"/>':'')+
   '<line x1="'+xx+'" x2="'+xx+'" y1="'+y(row[2])+'" y2="'+y(row[3])+'" stroke="'+color+'"/>'+
   '<rect x="'+(xx-cw/2)+'" y="'+Math.min(y(row[1]),y(row[4]))+'" width="'+cw+'" height="'+Math.max(1,Math.abs(y(row[1])-y(row[4])))+'" fill="'+color+'"/></g>';
 }
 const ticks=rows.length===1?[[min,'start']]:[[min,'start'],[rows.at(-1)[0],'end']];
 if(w>420&&rows.length>2)ticks.splice(1,0,[rows[Math.floor(rows.length/2)][0],'middle']);
 for(const [time,align]of ticks){
  const at=align==='end'?w-right:x(time);
  svg+='<text x="'+at+'" y="'+(h-8)+'" text-anchor="'+align+'" fill="var(--ax-muted)" font-size="10">'+new Date(time*1000).toISOString().slice(5,16).replace('T',' ')+'</text>';
 }
 return svg+'</svg>';
}
function axoProjectChartMarkup(){
 const volume=axoChartData?.status==='available'&&axoChartData.candles.some(r=>r[5]>0)?
  '<button type="button" class="btn ax-volume-toggle" data-chart-volume aria-pressed="'+axoChartVolume+'" aria-label="Show candle volume" title="USD volume per candle, colored by close vs open"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M2 14V9M6 14V3M10 14V7M14 14V1"/></svg></button>':'';
 const controls='<div class="axo-chart-heading"><h3>Price history</h3>'+volume+'<div class="axo-chart-frames" role="group" aria-label="Candle interval">'+
  ['15m','1h','1d','1w'].map(id=>'<button type="button" class="btn '+(axoStream.timeframe===id?'soft':'')+'" data-stream-frame="'+id+'" aria-pressed="'+(axoStream.timeframe===id)+'">'+id+'</button>').join('')+'</div></div>';
 let result;
 const d=axoChartData;
 if(axoChartLoading)result='<p>Loading exact-pool candles…</p>';
 else if(d?.status==='available'){
  const index=axoCandleIndex(d);
  result=axoCandleSvg(d)+'<div class="axo-candle-controls">'+
   '<button type="button" class="btn" data-candle-step="-1" aria-label="Previous candle" aria-disabled="'+(index===0)+'">‹</button>'+
   '<output class="axo-candle-detail">'+axoCandleReadout(d.candles[index])+'</output>'+
   '<button type="button" class="btn" data-candle-step="1" aria-label="Next candle" aria-disabled="'+(index===d.candles.length-1)+'">›</button></div>'+
   '<div class="axo-chart-source"><span>Exact pool · USD · UTC</span>'+(d.url?'<a href="'+safe(d.url)+'" target="_blank" rel="noopener noreferrer">GeckoTerminal ↗</a>':'')+
   (d.notes?'<details class="axo-chart-method"><summary>Chart method</summary><p>'+esc(d.notes)+'</p></details>':'')+'</div>';
 }else result='<p class="small">'+esc(d?.reason||'History loads after the exact pool is verified.')+'</p>';
 return '<div class="axo-stream-box axo-project-chart">'+controls+'<div class="axo-chart-result" aria-live="polite">'+result+'</div></div>';
}
function axoProjectStreamMarkup(){const p=axoStreamProject,d=axoStreamResearch,anchor=axoStream.project;let html='<div class="axo-stream-grid"><div class="axo-stream-box"><h3>'+esc(p?.name||'Exact project research')+'</h3><p class="axo-project-address">'+esc(anchor.chain)+' · token '+esc(anchor.address)+'<br>Pool '+esc(anchor.pool)+'</p><p class="mini">'+(axoProjectLoading?'Refreshing exact pool…':d?.receivedAt?'Fetched '+age(d.receivedAt):'Awaiting source')+'</p><button class="btn" data-stream-project-refresh>Refresh</button>'+(p?' <button class="btn" data-watch="'+esc(p.id)+'">'+(axoWatch.some(x=>axoProjectKey(x)===axoProjectKey(p))?'✓ Watching':'＋ Watch')+'</button> <button class="btn" data-project-alert>Price alert</button>':'')+(d?.error?'<p class="small">'+esc(d.error)+'</p>':'')+'</div>';
 if(p){html+='<div class="axo-stream-box"><h3>Market observations</h3>'+axoRailLine('Price · USD',price(p.price))+axoRailLine('Pool liquidity',fmt(p.liquidity))+axoRailLine('Volume · 1h / 24h',fmt(p.volume1)+' / '+fmt(p.volume24))+axoRailLine('1h change',pct(p.change1))+axoRailLine('Buys / sells · 1h',p.buys+' / '+p.sells)+'<p class="mini">'+esc(p.provider||'DEX Screener')+' · '+esc(p.dex)+' · observed '+age(p.seenAt)+'. Transactions are not unique traders.</p></div><div class="axo-stream-box"><h3>Evidence & interpretation</h3><p class="small">'+(p.liquidity>0&&p.volume1!==null?'Hourly volume is '+(p.volume1/p.liquidity).toFixed(2)+'× pool liquidity. This describes turnover, not executable depth or expected return.':'Turnover cannot be calculated from current evidence.')+'</p><p class="small">'+(p.createdAt?'Pool age: '+age(p.createdAt)+'. Pool creation is not necessarily project launch.':'Pool creation time unavailable.')+'</p><p class="small">Project-linked news, the scoped X sample and linked code have separate dated cards. Public contract, holder and creator coverage varies by chain.</p><button class="btn" data-pc-security="'+esc(p.id)+'">Inspect contract &amp; holders</button></div><div class="axo-stream-box"><h3>Provider-listed links</h3>'+(typeof axoProjectHeaderMarkup==='function'?axoProjectHeaderMarkup(p):'')+'<p class="mini">Provider-listed leads; ownership is not independently verified.</p></div>'}
 html+=axoProjectChartMarkup();
 if(p){const pool=[...(feed('launches').data?.items||[]),...axoWatch,...requests.flatMap(r=>r.items||[])],seen=new Set();const similar=pool.filter(x=>AxoStablecoins.isSuggestedProject(x)&&(typeof axoRiskAllowed!=='function'||axoRiskAllowed(x))&&x.seenAt&&Date.now()-x.seenAt<=900000&&x.observationStatus!=='stale'&&x.chain===p.chain&&x.address!==p.address&&!seen.has(x.address)&&seen.add(x.address)&&x.liquidity>=p.liquidity/5&&x.liquidity<=p.liquidity*5).sort((a,b)=>Math.abs(a.liquidity-p.liquidity)-Math.abs(b.liquidity-p.liquidity)).slice(0,4);html+='<div class="axo-stream-box axo-project-chart"><h3>Comparable projects · observable criteria</h3>'+(similar.length?similar.map(x=>{axoProjectMap.set('project-'+x.id,x);return axoProjectRow(x,{reason:'Same chain · liquidity within 0.2–5× selected pool'})}).join(' '):'<p class="small">No comparable project in the current sample.</p>')+'<p class="mini">Same chain and liquidity within 0.2–5× this pool. Not a claim of shared narrative, quality, or investment suitability.</p></div>'}
 return html+'</div>';
}
const axoProjectBeforeStreams=axoProjectCard;axoProjectCard=function(p){return axoProjectBeforeStreams(p).replace('<div class="content">','<div class="content"><button class="btn soft wide" data-project-dashboard="'+esc(p.id)+'">Open full project dashboard ↗</button>')};
const axoRenderBeforeStreams=render;render=function(force=false){axoRenderBeforeStreams(force);axoRenderStream();axoUpdateShortcutState();axoObserveVisible()};
function axoOpenProjectStream(p){if(!p?.pair){toast('An exact pool is required to open this project dashboard.','error');return}axoGoStream(axoStreamTarget('project',{chain:p.chain,project:{chain:p.chain,address:p.address,pool:p.pair}}))}
document.addEventListener('click',e=>{if(e.target.closest('[data-open-metric]')&&axoStream.type!=='home')axoGoStream(axoStreamTarget('home',{chain:null}),false)},true);
document.addEventListener('click',e=>{if(e.target.closest('[data-project-dashboard]')&&modalOpen)close();if(e.target.closest('[data-chain]')&&axoStream.type!=='home'&&!(axoStream.type==='launchpad'&&/^pump[.\s-]*fun$/i.test(axoStream.id))){axoStream=axoNormalizeStream({...axoCaptureStream(),type:selected.length===1?'chain':'home',chain:selected.length===1?selected[0]:null});render(true)}});
document.addEventListener('click',e=>{let b;if(e.target.closest('[data-stream-home]')){axoGoStream({type:'home',filters:{liquidity:axoLiquidity,lens:axoLens,sensitivity:axoSensitivity,chains:[]}});return}if(e.target.closest('[data-stream-back]')){const previous=axoStreamBack.pop();if(previous)axoGoStream(previous,false);return}if((b=e.target.closest('[data-stream-chain]'))){axoGoStream(axoStreamTarget('chain',{chain:b.dataset.streamChain}));return}if(e.target.closest('[data-stream-pads]')){axoGoStream(axoStreamTarget('launchpads'));return}if((b=e.target.closest('[data-stream-pad]'))){axoGoStream(axoStreamTarget('launchpad',{id:b.dataset.streamPad}));return}if((b=e.target.closest('[data-stream-narrative]'))){axoGoStream(axoStreamTarget('narrative',{id:b.dataset.streamNarrative}));return}if((b=e.target.closest('[data-stream-shortcut]'))){const saved=axoShortcuts.find(s=>s.id===b.dataset.streamShortcut);if(saved)axoGoStream(saved.stream);return}if(e.target.closest('[data-stream-save]'))axoSaveStreamPanel();if(e.target.closest('[data-stream-manage]'))axoManageStreams();if((b=e.target.closest('[data-stream-rename]'))){const s=axoShortcuts.find(s=>s.id===b.dataset.streamRename),input=[...document.querySelectorAll('[data-stream-name]')].find(x=>x.dataset.streamName===s?.id);if(s&&input?.value.trim()){s.name=input.value.trim().slice(0,40);s.updatedAt=Date.now();if(axoPersistShortcuts()){axoRenderShortcuts();toast('Stream shortcut renamed.')}}}if((b=e.target.closest('[data-stream-remove]'))){const removed=axoShortcuts.find(s=>s.id===b.dataset.streamRemove);axoShortcuts=axoShortcuts.filter(s=>s.id!==b.dataset.streamRemove);if(removed)axoShortcutTombstones=[...axoShortcutTombstones.filter(t=>t.id!==removed.id),{id:removed.id,deletedAt:Date.now()}].slice(-128);if(axoPersistShortcuts()){axoRenderShortcuts();axoManageStreams();toast('Stream shortcut removed.')}}if((b=e.target.closest('[data-memory-open]'))){const [chain,address,pool]=b.dataset.memoryOpen.split('|');axoGoStream(axoStreamTarget('project',{chain,project:{chain,address,pool}}));return}if((b=e.target.closest('[data-project-dashboard]'))){const p=axoProjectMap.get('project-'+b.dataset.projectDashboard);if(p)axoOpenProjectStream(p)}if((b=e.target.closest('[data-stream-frame]'))){axoStream.timeframe=b.dataset.streamFrame;axoLoadStreamChart()}if(e.target.closest('[data-stream-project-refresh]'))axoLoadStreamProject();});
for(const event of ['pointerover','focusin','click'])document.addEventListener(event,e=>{
 const chart=e.target.closest('[data-card="stream-data-project-chart"]');
 const volume=event==='click'&&chart&&e.target.closest('[data-chart-volume]');
 if(volume&&axoChartData?.status==='available'){
  axoChartVolume=!axoChartVolume;
  volume.setAttribute('aria-pressed',String(axoChartVolume));
  const plot=chart.querySelector('.axo-candles');
  if(plot)plot.outerHTML=axoCandleSvg(axoChartData);
  return;
 }
 const candle=chart&&e.target.closest('[data-candle]');
 if(candle)axoSelectCandle(chart,Number(candle.dataset.candle));
 const step=event==='click'&&chart&&e.target.closest('[data-candle-step]');
 if(step&&step.getAttribute('aria-disabled')!=='true'&&axoChartData?.candles){
  axoSelectCandle(chart,axoCandleIndex(axoChartData)+Number(step.dataset.candleStep));
 }
});
document.addEventListener('keydown',e=>{
 const candle=e.target.closest('[data-card="stream-data-project-chart"] [data-candle]');
 if(!candle||!axoChartData?.candles||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 const index=Number(candle.dataset.candle),last=axoChartData.candles.length-1;
 const next=e.key==='Home'?0:e.key==='End'?last:index+(e.key==='ArrowLeft'?-1:1);
 e.preventDefault();
 axoSelectCandle(candle.closest('[data-card="stream-data-project-chart"]'),Math.max(0,Math.min(last,next)),true);
});
// Local profile is not an authenticated/shared identity. Wallet remains rightmost.
const axoProfileButton=document.createElement('button');axoProfileButton.type='button';axoProfileButton.className='btn';axoProfileButton.innerHTML='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="10" cy="6" r="3"/><path d="M3 18v-2a7 7 0 0 1 14 0v2"/></svg>';axoProfileButton.setAttribute('aria-label','Local profile and preferences');axoProfileButton.title='Local profile';document.querySelector('.header-actions').append(axoProfileButton,$('walletButton'));
axoProfileButton.onclick=()=>open('<h2 id="drawerTitle">Your local profile</h2><p>Preferences belong to this browser. No shared account or public identity is created.</p><div class="panel">'+axoRailLine('Saved live streams',axoShortcuts.length)+axoRailLine('Watched projects',axoWatch.length)+axoRailLine('Kept metrics',axoSavedMetrics.length)+axoRailLine('Preference learning',learning?'On':'Off')+'<button class="btn" id="axoProfileLearning">Toggle learning</button> <button class="btn" data-stream-manage>Manage streams</button> <button class="btn" id="axoWatchButtonProfile">Watchlist & alerts</button></div><p class="small">Axo uses the local Codex provider. Wallet approval remains separate.</p>');
document.addEventListener('click',e=>{if(e.target.id==='axoProfileLearning'){$('learn').onclick();axoProfileButton.onclick();toast('Preference learning '+(learning?'enabled.':'disabled.'))}if(e.target.id==='axoWatchButtonProfile')axoWatchPanel()});
axoRenderShortcuts();render(true);axoLoadMemory();document.getElementById('axoTheme')?.addEventListener('click',()=>{axoMemoryPreferences={theme:document.documentElement.dataset.theme,updatedAt:Date.now()};try{localStorage.setItem('axo-stream-preferences-v1',JSON.stringify(axoMemoryPreferences))}catch{}axoQueueMemorySync()});
setInterval(()=>{if(!document.hidden&&axoStream.type==='project'&&!axoProjectLoading)axoLoadStreamProject(true)},120000);

const axoInspectBeforeStreams=inspect;inspect=function(id){axoInspectBeforeStreams(id);const p=allPairs().find(x=>x.id===id);if(!p?.pair)return;axoProjectMap.set('project-'+p.id,p);const b=document.createElement('button');b.className='btn primary wide';b.dataset.projectDashboard=p.id;b.textContent='Open full project dashboard';$('drawerTitle')?.after(b)};
const axoFindBeforeStreams=find;find=function(q){if(axoStream.type!=='home')axoGoStream(axoStreamTarget('home',{chain:null}),false);return axoFindBeforeStreams(q)};

document.addEventListener('click',e=>{const b=e.target.closest('[data-stream-category]');if(b)axoGoStream(axoStreamTarget('narrative',{chain:null,id:'category:'+b.dataset.streamCategory}))});
