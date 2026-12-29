// An opt-in exercise using the same public observations as the contract lab.
// Match results, inventory, XP and financial actions never read this state.
const ageLimit=600000,skew=120000;
const lessons={
 liquidity:['Liquidity','Which pool holds more liquidity?','Compare the dollar value of assets held in each pool.','Liquidity measures the pool’s depth. Volume measures trades.'],
 volume1:['Volume','Which pool traded more in the last hour?','Compare the USD value of trades over the past hour.','Volume counts both buys and sells. It doesn’t tell you the direction.'],
 turnover:['Turnover','Which pool traded more for its size?','Divide one-hour volume by liquidity. Pick the higher ratio.','Turnover puts volume in context. A thin pool can have high turnover.']
};
const positive=n=>Number.isFinite(n)&&n>0;
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumSignificantDigits:4});
function dollars(n){return n>=1e12?'$'+(n/1e12).toPrecision(4)+'T':usd.format(n);}
const measure=(p,key)=>key==='turnover'?p.volume1/p.liquidity:p[key];
const format=(n,key)=>key==='turnover'?Number(n.toPrecision(3))+'×':dollars(n);
export const fresh=(p,t)=>!!(p&&!p.excluded&&p.chain&&p.pool&&p.address&&p.key&&Number.isFinite(p.seenAt)&&
 p.seenAt<=t&&t-p.seenAt<ageLimit&&positive(p.liquidity)&&positive(p.volume1)&&positive(p.price));

export function drawRound(rows,now,metric,filter='',used=new Set(),random=Math.random){
 if(!Object.hasOwn(lessons,metric))return null;
 const groups=new Map();
 for(const p of rows){
  if(!fresh(p,now)||filter&&p.chain!==filter)continue;
  if(!groups.has(p.chain))groups.set(p.chain,[]);
  groups.get(p.chain).push(p);
 }
 const pick=a=>a[Math.floor(random()*a.length)];
 const choices=[];
 for(const items of groups.values()){
  // Sample a starting point and test each rival once. Favor new projects
  // while keeping small networks playable when only two pools qualify.
  const start=Math.floor(random()*items.length);
  let best=-1,pair;
  for(let i=0;i<items.length&&best<2;i++){
   const a=items[(start+i)%items.length];
   for(let j=1;j<items.length;j++){
    const b=items[(start+i+j)%items.length];
    if(a.key===b.key||a.address===b.address||a.pool===b.pool||Math.abs(a.seenAt-b.seenAt)>skew)continue;
    const x=measure(a,metric),y=measure(b,metric);
    if(!positive(x)||!positive(y)||Math.max(x,y)/Math.min(x,y)<1.05||format(x,metric)===format(y,metric))continue;
    const score=Number(!used.has(a.key))+Number(!used.has(b.key));
    if(score>best){best=score;pair=[a,b];}
    if(best===2)break;
   }
  }
  if(pair)choices.push({pair,best});
 }
 if(!choices.length)return null;
 const high=Math.max(...choices.map(x=>x.best));
 const {pair}=pick(choices.filter(x=>x.best===high));
 if(random()<.5)pair.reverse();
 const values=pair.map(p=>measure(p,metric));
 return {metric,pair,values,winner:values[0]>values[1]?0:1,until:Math.min(...pair.map(p=>p.seenAt))+ageLimit};
}
export function grade(round,index,now){
 if(!round||![0,1].includes(index)||!round.pair.every(p=>fresh(p,now)))return null;
 return index===round.winner;
}
const glyph={
 liquidity:'M4 13c0 10 16 10 16 0 0-4-5-7-8-12-2 5-8 9-8 12Z M8 13q0 3 3 4',
 volume1:'M3 19V9m6 10V4m6 15v-7m6 7V2',
 turnover:'M19 11a7.5 7.5 0 0 0-14-3M19 5v6h-5m-9 2a7.5 7.5 0 0 0 14 3M5 19v-6h5'
};
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" aria-hidden="true"><path d="${glyph[k]}"/></svg>`;
const clock=ms=>new Date(ms).toISOString().slice(11,19)+' UTC';
const tiny=s=>s.slice(0,5)+'…'+s.slice(-4);
const orderFor=mode=>['whale','bags','ball'].includes(mode)?['volume1','liquidity','turnover']:
 ['rug','rugfall','wallet'].includes(mode)?['turnover','volume1','liquidity']:Object.keys(lessons);

export {lessons,measure,format};
export function poolCard(p,i,round,answer,{esc,deep,expired=false,duel=false,lock=null}){
  const done=!!answer,correct=done&&i===round.winner;
  const label=i?'B':'A',metric=round.metric;
  const values=round.values||round.pair.map(row=>measure(row,metric));
  const width=100*values[i]/Math.max(...values);
  const control=duel?'data-duel-pick="'+i+'" aria-keyshortcuts="'+label+' '+(i+1)+'"'+(lock!=null?' disabled':''):'data-rush="'+i+'"';
  const score=correct?'Higher':answer?.index===i?'Your pick':'Lower';
  const stats=['liquidity','volume1'].map(k=>`<span class="rushValue">${icon(k)}${k==='liquidity'?'Liquidity':'1h volume'}<strong>${dollars(p[k])}</strong></span>`).join('');
  return `<article class="rushSide side${label} ${correct?'higher':''}">
   <${done?'div':'button type="button" '+control} class="rushPick${lock===i?' isLocked':''}">
    <span class="rushToken"><i>${label}</i><b>${esc(p.symbol)}</b></span>
    <span class="rushAddress" title="${esc(p.pool)}">Pool ${esc(tiny(p.pool))}</span>
    ${stats}
    ${done?`<span class="rushMeasure">${score}<strong>${format(values[i],metric)}</strong></span><i class="rushGauge"><i style="--pct:${width}%"></i></i>`:`<span class="rushVote">${lock===i?'✓ Locked '+label:lock!=null?'—':'Pick '+label+' &nbsp; →'}</span>`}
   </${done?'div':'button'}>
   <small>${esc(p.provider||'Streams')} · ${clock(p.seenAt)}</small>
   ${duel?'':done&&expired?'<small>Snapshot expired</small>':done?`<div class="rushTake"><button data-rush="scout${i}">Scout ${label}</button><a href="${esc(deep(p))}" target="_blank" rel="noopener noreferrer">Streams ↗</a></div>`:''}
  </article>`;
 }

export function scoutRush({read,now,esc,chains,deep,action,open,pet,scoutControls,initialChain}){
 let round,history=[],filter=Object.hasOwn(chains,initialChain)?initialChain:'',order=orderFor(),expired=false,timeout;
 const used=new Set();
 const root=()=>document.getElementById('rush');
 function reset(mode){
  clearTimeout(timeout);
  order=orderFor(mode);
  round=null;history=[];used.clear();expired=false;
 }
 function deal(){
  expired=false;
  round=drawRound(read().candidates,now(),order[history.length],filter,used);
 }
 function render(){
  const answer=round?.answer;
  const step=Math.min(2,history.length-Number(!!answer)),active=order[step];
  const [label,question,hint,why]=lessons[active];
  const done=history.length===3,score=history.filter(r=>r.correct).length;
  const guide=pet();
  const options=Object.entries(chains).map(([v,n])=>`<option value="${v}" ${filter===v?'selected':''}>${n}</option>`).join('');
  return `<div class="rushStripe"><button class="rushChallenge" data-duel="host" title="Challenge a friend to three rounds for pet play XP"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 3l5 1 11 11-4 4L4 8zM21 3l-5 1-3 3M8 12l-4 4 4 4 3-4m-9 5 4-4m12 0 4 4M3 12l8 9m2 0 8-9"/></svg><span>Challenge <i>a friend</i><small>1v1 · Play XP</small></span></button>
   <select aria-label="Scout Rush chain" id="rushChain"><option value="">All chains</option>${options}</select>
   <button data-rush="readings">My log ↓</button></div>
   <div class="rushSteps">${order.map((k,i)=>`<span class="${i===step?'current':''} ${history[i]?(history[i].correct?'passed':'reviewed'):''}">${history[i]?.correct?'✓':history[i]?'×':'0'+(i+1)} ${lessons[k][0]}</span>`).join('')}</div>
   ${!round||expired&&!answer?`<div class="rushQuiet"><h2>${expired?'Time for a new scan':'Waiting for a pair'}</h2><p>${expired?'One of these readings is over ten minutes old.':'We need two distinct pools on one chain with recent liquidity and hourly volume readings.'}</p>
   <button class="rushNext" data-rush="refresh">Refresh readings</button> <button data-nav="battle">Play Arena</button></div>`:`
   <div class="rushQuestion"><small>${chains[round.pair[0].chain]} &nbsp; / &nbsp; ${answer?(done?'FINAL SCORE':label):'ROUND '+(step+1)+' OF 3'}</small>
   <h2 tabindex="-1">${answer?(done?score+' / 3 · '+(score===3?'Perfect run!':'Run complete'):answer.correct?'Good read!':'Take another look'):question}</h2></div>
   <div class="rushDuel">${round.pair.map((p,i)=>poolCard(p,i,round,answer,{esc,deep,expired})).join('')}<span class="rushVs" aria-hidden="true">VS</span></div>
   <div class="rushCoach"><img alt="" src="${esc(guide.image)}"><p><b>${esc(guide.name)} &nbsp; / &nbsp; ${answer?(answer.correct?'Correct':'Review'):'Hint'}</b>${answer?why:hint}</p></div>
   ${answer?`<div class="rushEnd">${done?'<button data-nav="battle">Play Arena</button>':''}<button class="rushNext" data-rush="${done?'again':'next'}">${done?'Play again':'Next round'} →</button></div>`:''}`}
  `;
 }
 function watch(){
  clearTimeout(timeout);
  const el=root();
  if(!el||!round||expired)return;
  timeout=setTimeout(()=>{
   if(el!==root())return;
   expired=true;
   if(!round.answer)round=null;
   paint(false);
  },Math.max(1,round.until-now()+1));
 }
 function paint(focus=true){
  if(!root())return;
  root().innerHTML=render();watch();
  if(focus){
   const el=root().querySelector('h2');
   el?.focus({preventScroll:true});
   if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});
  }
 }
 function screen(){
  if(!expired&&!round)deal();
  return `<section class="rushStage" aria-label="Scout Rush">
    <header class="rushTitle"><span>Solo training</span><h1>Scout <em>Rush</em></h1>${scoutControls(read())}</header>
    <div id="rush">${render()}</div></section>`;
 }
 async function handle(key){
  if(key==='readings'){document.getElementById('rushLog')?.scrollIntoView();return;}
  if(key==='refresh'){expired=false;round=null;await action('refresh');return;}
  if(key==='again'){reset();deal();paint();return;}
  if(key==='next'&&round?.answer&&history.length<3){deal();paint();return;}
  if(!round||expired)return;
  if(!round.pair.every(p=>fresh(p,now()))){expired=true;paint();return;}
  if(key.startsWith('scout')&&round.answer){
   const p=round.pair[Number(key.at(-1))];
   const same=p&&read().candidates.find(c=>c.key===p.key&&c.seenAt===p.seenAt);
   if(same)open(same,round.metric);
   else{expired=true;paint();}
   return;
  }
  if(round.answer||!['0','1'].includes(key))return;
  const index=Number(key),correct=grade(round,index,now());
  if(correct===null){expired=true;paint();return;}
  round.answer={correct,index};history.push(round.answer);
  for(const p of round.pair)used.add(p.key);
  action(correct?'hit':'miss');
  paint();
 }
 return {screen,handle,watch,reset,get filter(){return filter;},change(chain){
  filter=Object.hasOwn(chains,chain)?chain:'';
  reset();deal();paint(false);document.getElementById('rushChain')?.focus({preventScroll:true});
 }};
}
