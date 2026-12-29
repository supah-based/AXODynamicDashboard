// Read-only rendering shared by the Trading Desk's Today, Alpha and profile views.
export const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const chains={solana:'Solana',base:'Base',bsc:'BNB Chain',robinhood:'Robinhood',arc:'Arc'};
const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});
const usd=v=>!Number.isFinite(v)?'—':'$'+(v>0&&v<.001?Number(v.toPrecision(4)):compact.format(v));
const when=t=>new Date(t).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const change=v=>Number.isFinite(v)?`<b class="${v<0?'red':v>0?'green':''}">${v>0?'+':''}${v.toFixed(2)}%</b>`:'—';
const short=a=>a?esc(a.slice(0,5)+'…'+a.slice(-4)):'—';
const chain=p=>chains[p.chain]||esc(p.chain);
const art=['axo','runner','cat','pup','frog','penguin','capy','bandit'];
const avatar=(p,size=42)=>`<img class="avatar" width="${size}" height="${size}" src="/pet/ink/${art[p?.form]||'axo'}-0.webp" alt="">`;
const coin=p=>`<span class="coin">${esc((p.symbol||'?').slice(0,2))}${/^https:\/\//.test(p.imageUrl)?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(p.imageUrl)}">`:''}</span>`;
const project=p=>esc('/?'+new URLSearchParams({view:'compact-intel',stream:'project',chain:p.chain,address:p.address,pool:p.pool}));
const research=p=>esc('/pet/?'+new URLSearchParams({chain:p.chain,address:p.address,pool:p.pool})+'#scout');
const iconPaths={
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z',
 signal:'M2 13h5l4-9 4 16 3-7h4', flag:'M5 21V4c6-4 8 4 15 0v10c-7 4-9-4-15 0',gem:'M3 9 7 4h10l4 5-9 12Zm0 0h18M12 4 8 9l4 12 4-12Z',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 12l9-9',
 paw:'M6 17c0-2 4-6 6-6s6 4 6 6c0 5-4 2-6 2s-6 3-6-2ZM8 3c-3 0-2 5 0 5s2-5 0-5Zm7 0c-2 0-2 5 0 5s3-5 0-5ZM3 8c-2 0-1 5 1 5s1-5-1-5Zm18 0c2 0 1 5-1 5s-1-5 1-5Z',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',group:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm-12 12c0-7 16-7 16 0M17 4q6 4 0 8m2 3q3 1 3 5',
 badge:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0Zm-10 5-2 7 6-3 6 3-2-7',check:'M4 13l5 5L20 6',plus:'M4 12h16M12 4v16',
 refresh:'M20 5v6h-6m6 0a8 8 0 1 0-1 6',book:'M5 4h14v17l-7-5-7 5Z',link:'M5 19 19 5M6 5h13v13'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[k]}"/></svg>`;
const head=(k,title,more='')=>`<div class="between"><h2>${icon(k)}${title}</h2>${more}</div>`;
const go=(page,label,cls='text')=>`<button class="${cls}" data-page="${page}">${label}</button>`;
const member=p=>`<button class="person" data-profile="${esc(p.id)}">${avatar(p,32)}<span>${esc(p.name)}<small>${p.rep} rep</small></span></button>`;
export const signIn=()=>'<button class="primary" data-act="sign">Verify wallet</button>';
const actions=()=>`<a href="/pet/#scout" class="btn">Feed a contract ${icon('link')}</a> ${go('radar','Explore Alpha Radar') }`;
const postLink=p=>`<a class="entry" href="${project(p)}">${coin(p)}<span><b>${esc(p.symbol)}</b><small>${chain(p)} · ${short(p.address)}</small></span>${icon('link')}</a>`;
const summary=stats=>`<div class="counts">${[[stats.posts,'Shared'],[stats.positive+' / '+stats.measured,'Up at 24h'],[stats.missing,'No 24h data'],[stats.withdrawn,'Withdrawn']].map(([value,label])=>`<span><b>${value}</b><small>${label}</small></span>`).join('')}</div>`;
const marks=p=>`<div class="marks">${p.marks.map(m=>`<span title="${m.seenAt?esc(when(m.seenAt)+' · '+usd(m.price)):esc(m.status==='pending'?'Due '+when(p.at+m.hours*3600000):'No eligible observation')}"><small>${m.hours===168?'7d':m.hours+'h'}</small>${m.status==='measured'?change(m.change):`<em>${({blocked:'Blocked',pending:'Pending',missing:'Missing'})[m.status]||'—'}</em>`}</span>`).join('')}</div>`;
const profileAction=m=>go('scout',avatar(m,23)+(m?.name?esc(m.name):'My profile'),'profileBtn');
export function hero(page,d,pinned){
 const m=d?.mine;
 const today=page==='today';
 const day=new Date().toLocaleDateString('en',{weekday:'long',month:'short',day:'numeric'});
 return `<header class="hero ${page}">
  <div class="art"></div><div class="copy">
   <div class="label">${icon(today?'sun':'group')}${today?day:'Scout League · Public research'}</div>
   <h1>${today?'AXO Today':'Community Alpha'}</h1>
   <p>${today?(m?.name?'Welcome back, '+esc(m.name)+'. ':'')+'Your markets, discoveries and Pet in one place.':'Share a find, test the evidence and track the next seven days.'}</p>
   <div class="row">${today?profileAction(m):`<button data-act="compose" class="primary">${icon('plus')}Share discovery</button>${profileAction(m)}`}
   ${today?`<button data-act="pin" aria-pressed="${pinned}" title="Open Today first in this browser">${icon(pinned?'check':'book')}${pinned?'Home view':'Start here'}</button>`:''}</div>
  </div><button class="refresh" title="Refresh" aria-label="Refresh" data-act="refresh">${icon('refresh')}</button></header>`;
}

export function pulse(sample,now=Date.now()){
 if(!sample?.rows?.length)return '';
 const counts=new Map(Object.keys(chains).map(id=>[id,{up:0,flat:0,down:0}]));
 for(const {project:p} of window.AxoTradingDesk.currentSample(sample.rows,now).values()){
  if(!Number.isFinite(p.change1)||!counts.has(p.chain))continue;
  const c=counts.get(p.chain);c[p.change1>0?'up':p.change1<0?'down':'flat']++;
 }
 const lab=sample.trader,active=lab?.status==='running'&&now-lab.asOf<=180000;
 const pending=active?lab.lanes.filter(l=>l.order).length:0;
 const line=active?pending+' pending · '+lab.lanes.filter(l=>l.open).length+' open':'Open paper trader';
 return `<nav class="pulse" aria-label="One-hour move by chain">
  <div class="between"><b>1h pool breadth</b><button class="text" data-page="paper">Sniper · ${line} →</button></div>
  <div class="pulseList">${Array.from(counts,([id,c])=>{
   const n=c.up+c.flat+c.down;
   const desc=n?c.up+' up, '+c.down+' down, '+c.flat+' flat':'No current readings';
   return `<button data-network="${id}" title="${chains[id]} · ${desc}" aria-label="Open ${chains[id]} · ${desc}">
    <span>${id==='robinhood'?'<span class="long">Robinhood</span><span class="short">RH</span>':id==='bsc'?'BNB':chains[id]}</span>
    <i><i style="flex:${c.up}"></i><i style="flex:${n?c.flat:1}"></i><i style="flex:${c.down}"></i></i>
    <small>${n?`<b class="green">↑ ${c.up}</b> <b class="red">↓ ${c.down}</b>`:'—'}</small>
   </button>`;
  }).join('')}</div></nav>`;
}
export function markets(data,failed){
 const {ready,watched,since,changes,setups}=data;
 const label= !ready?(failed?'Market snapshot unavailable.':'Checking the Trading Desk…'):'';
 const list=(items,mode)=>items.map((r,i)=>{
  const p=r.project,setup=mode==='setups';
  return `<button class="market" data-market="${mode}" data-index="${i}">
   ${coin(p)}<span class="marketCopy"><b>${esc(p.symbol||p.name)} <em>${chain(p)}</em></b>
   ${setup?`<small>${esc(r.title)} · ${esc(r.reason)}</small><small>${esc(r.personal)} · ${usd(p.liquidity)} liquidity · ${when(p.seenAt)}</small>`:`<small>${usd(p.price)} · since ${when(r.from)}</small>`}</span>
   <span class="end">${setup?`<b>${r.score} AXO</b><small>${Number.isFinite(r.conviction)?r.conviction+' conviction':'Conviction —'}</small>`:`${change(r.pricePct)}<small>Liq ${change(r.liquidityPct)}</small>`}</span></button>`;
 }).join('');
 const changed=label||(!watched?'Add a project to your watchlist to compare visits.':!since?'Your first visit sets a baseline where fresh pool data is available.':'No comparable moves above 0.1% from the same pool and source.');
 return `<section>${head('signal','Setups to review',go('personal','Preferences →'))}
  ${list(setups,'setups')||`<div class="empty"><b>${label||'No setups cleared the checks'}</b><p>${label?'Try again in a moment.':'Watching for fresh momentum or a recovery with enough liquidity and activity.'}</p>${go('markets','Browse markets','btn')}</div>`}
  ${setups.length?'<small>Up to three current setups. Scores reflect research evidence. They don’t predict profit.</small>':''}</section>
  <section>${head('time','While you were away',go('watchlist','Watchlist →'))}
   ${changes.length?list(changes,'changes')+'<small>Largest changes since your last Today visit on this device.</small>':'<p>'+changed+'</p>'}</section>`;
}
function pet(d){
 const m=d.mine,p=d.pet,l=d.league;
 return `<section class="pet">${head('paw','Your Pet','<a class="text" href="/pet/#league">League ↗</a>')}
 <div class="petMain">${avatar(m,64)}<div>${p?`<h3>Level ${p.level} · ${p.xp} play XP</h3>
 ${p.nextXP?`<progress value="${p.xp}" max="${p.nextXP}"></progress><small>${p.nextXP-p.xp} XP to level ${p.level+1}</small>`:'<small>Highest level reached</small>'}`:'<h3>Meet your scout</h3><small>Verify your wallet for Pet progress and discovery history.</small>'}</div></div>
 ${p?`<div class="counts"><span><b>${m.rep}</b><small>Rep</small></span><span><b>${l.rank?'#'+l.rank:'—'}</b><small>League</small></span><span><b>${l.points}</b><small>Points</small></span><span><b>${l.today}/3</b><small>Finds today</small></span></div>`:''}
 <div class="row">${!m?signIn():go('scout','View profile','btn')}<a href="/pet/#scout" class="text">Feed Pet ↗</a></div></section>`;
}
const rule='Changes use the original pool price at publication. Each checkpoint allows 10 minutes for a fresh observation. Drawdown uses sampled highs and lows and can miss moves. Fees and slippage are excluded.';
export function today(d,activity){
 const m=d.mine,eligible=d.eligible.filter(o=>!o.reason).length;
 return `<div id="pulse"></div><div class="columns"><div class="stack"><div id="markets" class="stack"></div>
 <section>${head('target','Your results',go('scout','Track record →'))}
 ${d.results.length?`${summary(m.stats)}<small>Last 90 days · up at 24h / measured · withdrawals included</small>${d.results.slice(0,2).map(p=>postLink(p)+marks(p)).join('')}<small>${rule}</small>`:
 `<p>${m?'Your shared discoveries will appear here with price checks at 1h, 6h, 24h and 7d.':'Sign in to track how your own research performs over time.'}</p>${m?go('compose','Share discovery','btn'):''}`}</section></div>
 <div class="stack">${pet(d)}
 <section>${head('group','Community Alpha',go('alpha','Open feed →'))}
 ${d.feed.slice(0,2).map(p=>`<div class="brief">${postLink(p)}<p>${esc(p.thesis)}</p><small>${esc(p.author.name)} · ${when(p.at)}</small></div>`).join('')||'<p>No public discoveries yet. Share a verified find or investigate a market scan.</p>'}
 <div class="row">${eligible?go('compose','Share a find · '+eligible,'primary'):go('radar','Open Alpha Radar','btn')}</div></section>
 <section>${head('flag','Play together','<a class="text" href="/raids?raidTab=events">Events ↗</a>')}
 <div id="rounds">${activity}</div>
 <a class="event" href="/pet/#league"><b>Daily Fox Hunt</b><small>3 clues · 3 minutes ↗</small></a>
 <a class="event" href="/pet/#log"><b>Scout Rush</b><small>Challenge a friend ↗</small></a></section></div></div>`;
}

export function events(rooms,agenda){
 const links=[...rooms.filter(r=>!r.done&&r.end>Date.now()).map(r=>[r.title,`${r.type==='hunt'?'Fox Hunt':'Raid'} · until ${when(r.end)}`,'/raids?round='+encodeURIComponent(r.id)]),
 ...agenda.filter(a=>a.kind==='event'&&!a.closed&&!a.cancelled&&a.when>Date.now()).map(a=>[a.title,when(a.when),'/raids?raidTab=events&communityId='+encodeURIComponent(a.projectId)+'&activity='+encodeURIComponent(a.id)])];
 return links.slice(0,3).map(([title,sub,url])=>`<a class="event" href="${esc(url)}"><b>${esc(title)}</b><small>${esc(sub)} ↗</small></a>`).join('');
}
function profileForm(m,composing){
 return `<section>${head('badge',m.name?'Edit scout profile':'Choose your scout name')}
 <form data-form="profile">
 <label>Display name<input autocomplete="off" name="name" required minlength="3" maxlength="24" value="${esc(m.name)}" placeholder="3–24 letters, numbers, spaces, _ or -"></label>
 <label>Bio · optional<textarea name="bio" maxlength="140" placeholder="What markets do you follow?">${esc(m.bio)}</textarea></label>
 <label class="consent"><input name="public" type="checkbox" ${m.public?'checked':''} ${composing?'required':''}>Make my scout profile public</label>
 <small>Anyone can see your name, bio, equipped Pet, achievements and aggregate stats, including private League and ranked play totals. Wallet address, balances, private contracts and XP stay hidden. Avoid personal details and links.</small>
 <small>Going private hides your profile, posts and notes. Going public again restores everything you haven’t withdrawn.</small>
 <div class="row"><button class="primary">${composing?'Save and continue':'Save profile'}</button><button type="button" data-act="cancel">Cancel</button></div>
 </form></section>`;
}
const badgeList=[
 ['Gem Hunter','gem','finds',1,'verified find'],['Alpha Scout','target','sustained',3,'sustained finds'],
 ['Forecast Ace','signal','forecasts',5,'matched calls'],['Fox Tracker','paw','hunts',3,'hunt clues'],
 ['Rush Champion','flag','wins',3,'ranked wins'],['Field Researcher','book','measured',3,'24h readings']
];
function achievements(m){
 return `<section>${head('badge','Achievements','<small>'+m.badges.length+' / 6 earned</small>')}
 <div class="achievements">${badgeList.map(([name,k,field,n,goal])=>{
   const earned=m.badges.includes(name);
   return `<div class="badge ${earned?'earned':''}">${icon(k)}<div><b>${name}</b><small>${earned?'Earned · '+n+' '+goal:m.stats[field]+' / '+n+' '+goal}</small></div></div>`;
 }).join('')}</div>
 <details><summary>How reputation works</summary><p>Two points per League find, three more for sustained activity, one each for correct forecasts, hunt clues and ranked Scout Rush wins. League totals carry forward from the week this feature was enabled. Posts, reactions and gains add no reputation. Play XP and Hatchery rewards stay separate.</p></details></section>`;
}
export function profile(d,state){
 const mine=!state.profile, m=mine?d.mine:d.profile;
 if(!m)return `<header class="hero scout"><div class="art"></div><div class="copy">
  <div class="label">${icon('badge')}Scout League</div><h1>${mine?'Your scout profile':'Profile unavailable'}</h1>
  <p>${mine?'Track your discoveries, Pet and reputation. Decide what to share.':'This scout may have gone private.'}</p>
  <div class="row">${mine?signIn():''}${go('alpha','Open Alpha Feed','btn')}</div></div></header>${mine?achievements({badges:[],stats:{finds:0,sustained:0,forecasts:0,hunts:0,wins:0,measured:0}}):''}`;
 const items=mine?d.results:d.feed;
 return `<header class="hero scout"><div class="art"></div><div class="copy"><div class="label">${icon('badge')}${m.public?'Public scout':'Private scout'} · ${m.rep} reputation</div>
 <div class="row">${avatar(m,58)}<h1>${esc(m.name||'Your scout profile')}</h1></div>
 ${m.bio?'<p>'+esc(m.bio)+'</p>':''}
 <div class="row">${mine?`<button class="primary" data-act="edit">${m.name?'Edit profile':'Create profile'}</button>`:profileAction(d.mine)}
 ${m.public?'<button data-act="copy">Copy public link</button>':''}${go('alpha','Alpha Feed','btn')}</div></div></header>
 ${mine&&state.edit?profileForm(m,false):''}
 <div class="columns"><div class="stack">${achievements(m)}
 <section>${head('signal','Research record','<small>90 days</small>')}${summary(m.stats)}<p>Up at 24h counts positive results out of measured posts. Withdrawals remain in the totals. ${m.stats.reviews} research notes.</p><small>${rule}</small></section></div>
 <div class="stack">${mine?pet(d):''}<section>${head('gem','Scout stats')}<div class="stats">${[['League finds','finds'],['Sustained activity','sustained'],['Correct forecasts','forecasts'],['Hunt clues','hunts'],['Ranked wins','wins']].map(([label,key])=>`<div class="between"><span>${label}</span><b>${m.stats[key]}</b></div>`).join('')}</div>
 ${mine?'<a class="text" href="/pet/#league">Open Scout League ↗</a>':''}</section></div></div>
 ${head('book',mine?'My discovery history':'Published discoveries',mine?go('compose','Share discovery','btn'):'')}
 ${items.length?list(items,d,state):'<section><p>No discoveries published yet.</p>'+(mine?actions():'')+'</section>'}`;
}
function composer(d,state){
 if(!d.mine)return `<section>${head('gem','Share a discovery')}<p>Verify the same wallet you use to feed your Pet. Sharing a discovery is optional.</p><div class="row">${signIn()}<button data-act="cancel">Cancel</button></div></section>`;
 const available=d.eligible.filter(p=>!p.reason);
 const note=`<p>Use a verified first Hatchery find from the past 24 hours. The original pool needs a fresh reading, at least $10K liquidity and no risk block. Up to three posts per UTC day.</p>
 ${d.eligible.filter(r=>r.reason).map(r=>`<small>${esc(r.symbol)} · ${chain(r)} · ${esc(r.reason)}</small>`).join('')}`;
 if(!available.length)return `<section>${head('gem','No eligible finds yet','<button data-act="cancel">Close</button>')}${note}<div class="row">${actions()}</div></section>`;
 if(!d.mine.public)return `<p>Choose a public profile to contribute. Review the discovery before you publish.</p>${profileForm(d.mine,true)}`;
 const target=available.find(r=>r.address===state.pickAddress&&r.chain===state.pickChain);
 return `<section>${head('gem','Share your research','<small>Posting as '+esc(d.mine.name)+'</small>')}
 <form data-form="publish"><label>Verified Hatchery discovery<select name="receipt" required>
 ${!target&&(state.pickAddress||available.length>1)?'<option value="">Select a discovery</option>':''}
 ${available.map(p=>`<option value="${esc(p.id)}" ${target===p?'selected':''}>${esc(p.symbol)} · ${chain(p)} · ${short(p.address)} · ${when(p.at)}</option>`).join('')}</select></label>
 <small>${state.pickAddress&&!target?'The requested discovery is unavailable. Select another one to proceed. ':''}</small>
 <label>What did you spot?<textarea name="thesis" required minlength="12" maxlength="280" placeholder="Explain what changed, your evidence and what could prove you wrong."></textarea></label>
 <small>Your thesis and the pool will be public. Price checks run from publication through day seven. Posts and results are kept for 90 days. No links, wallet details or guaranteed returns.</small>
 <div class="row"><button class="primary">Publish discovery</button><button type="button" data-act="cancel">Cancel</button></div>
 </form><details><summary>Which finds qualify?</summary>${note}</details></section>`;
}
function review(p,d){
 if(!d.mine)return `<p>Verify your wallet to contribute.</p>${signIn()}`;
 if(!d.mine.public)return `<p>Choose a public profile to add evidence.</p>${go('scout','Manage profile','btn')}`;
 return `<form data-form="note" data-post="${esc(p.id)}">
 <label>Contribution<select name="kind"><option value="evidence">Add evidence</option>${p.mine?'':'<option value="challenge">Challenge the thesis</option>'}</select></label>
 <label>What did you find?<textarea required name="text" minlength="12" maxlength="280" placeholder="Cite an observation, source and time. No links or private details."></textarea></label>
 <small>Public as ${esc(d.mine.name)}. A fresh pool reading is attached when available.</small>
 <button class="primary">Publish note</button></form>`;
}
const removeButton=(p,n)=>`<button class="text subtle" data-act="${(n||p).mine?n?'remove-note':'withdraw':'report'}" data-post="${esc(p.id)}" ${n?'data-note="'+esc(n.id)+'"':''}>${(n||p).mine?'Withdraw':'Report'}</button>`;
function post(p,d){
 const gone=p.withdrawn||p.moderated;
 return `<article data-entry="${esc(p.id)}"><div class="between">${postLink(p)}${member(p.author)}</div>
 <div class="row"><small>${when(p.at)} · ${usd(p.base.price)} at publication · ${usd(p.base.liquidity)} liquidity</small>${gone?'<small>'+(p.withdrawn?'Withdrawn':'Under review')+'</small>':''}</div>
 ${gone?'':'<p class="thesis">'+esc(p.thesis)+'</p>'}${marks(p)}
 <div class="between"><small>Sampled drawdown ${p.samples>1?change(p.drawdown):'—'} · ${p.samples} reading${p.samples===1?'':'s'}</small>
 ${!gone&&d.mine?removeButton(p):''}</div>
 ${gone?'':`<div class="row"><a class="text" href="${research(p)}">Inspect with Pet ↗</a><a class="text" href="${project(p)}">View pool ↗</a></div>
 <details data-discussion="${esc(p.id)}"><summary>Evidence &amp; challenges · ${p.notes.length}</summary>
 ${p.notes.map(n=>`<div class="note"><div class="between">${member(n.author)}<span class="tag ${n.kind==='challenge'?'warn':''}">${n.kind==='challenge'?'Challenge':'Evidence'}</span></div>
 <p>${esc(n.text)}</p>${n.observation?`<small>Pool · ${when(n.observation.seenAt)} · ${usd(n.observation.price)} · ${usd(n.observation.liquidity)} liquidity</small>`:''}
 <div class="between"><small>${when(n.at)}</small>${d.mine?removeButton(p,n):''}</div></div>`).join('')}
 ${review(p,d)}</details>`}</article>`;
}
function list(items,d,state){
 return `<div class="posts">${items.slice(0,state.limit).map(p=>post(p,d)).join('')}</div>${items.length>state.limit?'<button data-act="more">Show more discoveries</button>':''}`;
}
export function feed(d,state){
 const items=d.feed.filter(p=>(!state.chain||p.chain===state.chain)&&(!state.filter||
  (state.filter==='discussed'?p.notes.length:state.filter==='reviewed'?p.marks.some(m=>m.status==='measured'):p.mine)));
 return `${state.compose?composer(d,state):''}
 <div class="between filters"><div class="row">${[['','Latest'],['discussed','Discussion'],['reviewed','Measured'],...(d.mine?[['mine','Mine']]:[])].map(([v,k])=>`<button data-filter="${v}" aria-pressed="${state.filter===v}">${k}</button>`).join('')}</div>
 <select aria-label="Filter by chain" id="chain"><option value="">All chains</option>${Object.entries(chains).map(([id,k])=>`<option value="${id}" ${state.chain===id?'selected':''}>${k}</option>`).join('')}</select></div>
 ${items.length?list(items,d,state):`<section class="empty"><h2>${icon('gem')}${d.feed.length?'No matches in the latest feed':'Bring the first discovery to the feed'}</h2><p>${d.feed.length?'Try a different chain or filter.':'Feed a contract to your Pet, then share a verified discovery with your thesis. Other scouts can add evidence or challenge it.'}</p><div class="row">${d.feed.length?'<button data-act="reset">Clear filters</button>':actions()}</div></section>`}
 <details class="rules"><summary>How we track these discoveries</summary><p>Latest 60 public posts, newest first. ${rule} Community opinions don’t affect AXO scores or trading decisions.</p></details>`;
}
