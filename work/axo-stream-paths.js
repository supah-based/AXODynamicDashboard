/* Contextual navigation. Actions use the same controls as the visible workspace. */
function axoStreamPaths({board,items,jump}){
 const {type,chain,id}=axoStream;
 const views=[],related=[];
 let title='',hint='';
 const add=(key,label,icon,run,current=false)=>views.push({key,label,icon,run,current});
 const present=selector=>document.querySelector(selector);
 const streamButton=key=>axoShortcutBar.querySelector('[data-common-stream="'+CSS.escape(key)+'"]');
 const pick=(select,key)=>{
  select.value=key;
  select.dispatchEvent(new Event('change',{bubbles:true}));
 };
 const top=()=>scrollTo({top:0,behavior:'instant'});
 const link=(key,label)=>{
  if(streamButton(key))related.push({key,label,run:()=>streamButton(key)?.click()});
 };
 const section=(key,label,icon='cards')=>{
  const card=items.find(c=>c.id===key||c.id==='stream-data-'+key);
  if(card)add('card-'+key,label||card.label,icon,()=>jump(card.id));
 };
 const chainView=(key,label,icon)=>{
  add('chain-'+key,label,icon,()=>{
   axoGoStream({...axoCaptureStream(),id:key==='overview'?null:key});
  },(id||'overview')===key);
 };
 const shortcuts=(...entries)=>{for(const entry of entries)section(...entry);};
 const cards=(ids,limit=5)=>{
  for(const item of items.filter(it=>ids.test(it.id)).slice(0,limit))section(item.id);
 };
 const desk=key=>board.querySelector('.axo-desk-marketline [data-desk-page="'+key+'"]');
 const switchDesk=key=>{
  const button=desk(key);
  if(!button)return;
  button.click();
  requestAnimationFrame(()=>jump('stream-data-action-desk'));
 };
 const common=axoCommonStreams.find(p=>p.type===type&&(p.id||null)===(id||null));
 switch(type){
  case 'inbox':
   title='AXO Sentinel';hint='Review signals, monitor pools and test a paper plan.';
   for(const [key,label,icon] of [['today','Today','spark'],['watches','Monitors','bell'],['flow','Smart money','people'],['plans','Paper plans','chart'],['lab','Intelligence Lab','target']]){
    add('sentinel-'+key,label,icon,()=>window.AxoSentinel?.go(key),window.AxoSentinel?.page()===key);
   }
   section('inbox','Signal history','layers');
   link('home','Trading Desk');link('paper','AXO Trader');break;
  case 'home':
   title='Market home';hint='Scan projects, review a trade or track your positions.';
   for(const [key,label,icon] of [['today','AXO Today','spark'],['alpha','Community Alpha','people'],['scout','Scout profile','star'],['arena','AXO Arena','spark'],['markets','Markets','pulse'],['personal','For you','spark'],['positions','My positions','chart'],['setups','Active setups','target'],['pools','All pools','layers'],['radar','Alpha Radar','target'],['hatchery','Hatchery picks','people'],['pet','AXO Pet','spark'],['raids','AXO Raids','people'],['results','Paper results','chart']]){
    if(key==='raids'){add('desk-raids',label,icon,()=>window.axoOpenRaids());continue;}
    if(key==='arena'){add('desk-arena',label,icon,()=>window.axoOpenArena());continue;}
    const tab=desk(key);
    if(key==='scout'&&!tab){add('desk-scout',label,'people',()=>window.axoDeskCommunity('scout'));continue;}
    if(tab)add('desk-'+key,label,icon,()=>switchDesk(key),tab.getAttribute('aria-pressed')==='true');
   }
   if(!views.length)section('action-desk','Trading Desk','target');
   section('chain-rotation','Chain rotation','pulse');
   link('new','Discovery');link('watchlist','Watchlist');
   break;
  case 'chain':
   title=axoChainNames[chain]||'Chain market';hint='Explore one chain at a time.';
   for(const [key,label,icon] of [['overview','Overview','cards'],['leaders','24h gainers','trend'],['new','New pools','spark'],['activity','Trading activity','pulse'],['established','Established pools','layers'],['followed','Followed projects','star'],['news','News & narratives','news']])chainView(key,label,icon);
   related.push({key:'launchpads',label:'Launchpads',run:()=>axoGoStream({...axoCaptureStream(),id:'launchpads'})});
   related.push({key:'capital',label:'Capital',run:()=>axoGoStream({...axoCaptureStream(),id:'capital'})});
   break;
  case 'discovery': {
   title='Discovery';hint='Choose one style. Your chain and range filters stay on.';
   const chosen=axoStream.discovery?.categories||[];
   const presets=[['all','All styles','layers'],['sniper','Sniper','target'],['degen','Degen','spark'],['swing','Swing trader','trend'],['bluechip','Blue chip','shield']];
   for(const [key,label,icon] of presets){
    const active=key==='all'?chosen.length===Object.keys(discoveryCategories).length:chosen.length===1&&chosen[0]===key;
    add('style-'+key,label,icon,()=>{
     if(!active)window.axoDiscoveryStyle(key);
     top();
    },active);
   }
   section('momentum-board','Momentum board','cards');
   section('activity-map','Liquidity map','pulse');
   link('launchpads','Launchpads');link('rebounds','Rebounds');
   break;
  }
  case 'watchlist': {
   title='Watchlist';hint='Filter your follows without changing your search.';
   const select=present('[data-watch-mode]');
   if(select)for(const [key,label,icon] of [['all','All follows','star'],['alerts','Active alerts','bell'],['gaps','Data gaps','shield']])
    add('watch-'+key,label,icon,()=>{pick(select,key);top();},select.value===key);
   section('watch-leads','Research leads','target');
   section('watch-news','Related news','news');
   link('new','Discovery');link('portfolio','Portfolio');
   break;
  }
  case 'project': {
   title=(axoChainNames[chain]||'Project')+' research';hint='Check price, liquidity and risk together.';
   const picker=present('[data-project-section]');
   const options=picker?[...picker.options].filter(o=>o.value):[];
   for(const [key,label,icon] of [['top','Project overview','cards'],['project-chart','Price chart','chart'],['project-venues','Pool liquidity','layers'],['risk-project','Risk & origin','shield'],['project-activity','Volume & trades','pulse'],['project-brief','Decision brief','news']]){
    const target=key==='top'?options[0]:options.find(o=>o.value==='stream-data-'+key);
    if(target)add('project-'+key,label,icon,()=>pick(picker,target.value));
   }
   if(chain)link(chain,axoChainNames[chain]);link('watchlist','Watchlist');
   break;
  }
  case 'launchpad':case 'launchpads':
   title='Launchpads';hint='Follow projects from launch through graduation.';
   for(const tab of [...board.querySelectorAll('[data-lp-tab][role=tab]')].slice(0,6)){
    add('launch-'+tab.dataset.lpTab,tab.textContent.trim(),'layers',()=>{
     const key=tab.closest('[data-card]')?.dataset.card;
     tab.click();
     if(key)requestAnimationFrame(()=>{if(board.querySelector('[data-card="'+CSS.escape(key)+'"]'))jump(key);else top();});
    },tab.getAttribute('aria-selected')==='true');
   }
   if(!views.length)cards(/^stream-data-pad-/,4);
   section('momentum-board','Momentum board','cards');section('activity-map','Liquidity map','pulse');
   link('new','Discovery');link('hatchery','Hatchery');
   break;
  case 'hatchery':
   title='Hatchery';hint='Explore community picks and review the evidence.';
   shortcuts(['hatchery-feed','Project queue','layers'],['hatchery-list','Submissions','people'],['hatchery-lab','Research lab','target'],['hatchery-epochs','Epochs & rewards','star'],['hatchery-sources','Source coverage','shield']);
   link('axo','AXO');link('new','Discovery');break;
  case 'axo':
   title='AXO ecosystem';hint='Explore AXO activity and holder rewards.';
   shortcuts(['axo-market','Market activity','pulse'],['axo-pool-chart','Pool chart','chart'],['axo-holders','Holders','people'],['axo-rewards','Rewards','star'],['axo-fees','Fees','layers'],['axo-contracts','Contracts','shield']);
   link('hatchery','Hatchery');link('portfolio','Portfolio');break;
  case 'portfolio':
   title='Portfolio';hint='Review your holdings and today’s changes.';
   shortcuts(['portfolio-summary','Holdings','layers'],['portfolio-value','Total value','chart'],['portfolio-pnl','Today’s P&L','trend'],['accounting','Accounting','news'],['portfolio-plans','Plans','target']);
   link('watchlist','Watchlist');link('paper','Paper trading');break;
  case 'news':case 'news-topic':
   title='News & narratives';hint='See which topics and chains are getting attention.';
   section('news-radar','Narrative attention','target');section('news-pulse','News pulse','pulse');
   if(type==='news-topic')add('all-news','All headlines','news',()=>streamButton('news')?.click());
   for(const [key,name] of Object.entries(axoChainNames))add('news-'+key,name+' news','news',()=>axoGoStream({type:'news',chain:chain===key?null:key}),chain===key);
   link('changes','Changes');link('momentum','Momentum');break;
  case 'paper':
   title='AXO Trader';hint='Compare paper positions and results after costs.';
   if(window.AxoTrader?.available()){
    if(window.AxoTrader.hasStudy?.()){
     for(const [key,label,icon] of [['active','Sniper research','target'],['watch','Watching & blocked','shield'],['performance','Performance','chart'],['shadow','Research Lab','layers']])
      add('trader-'+key,label,icon,()=>window.AxoTrader.show(key),window.AxoTrader.studyTab()===key);
     if(window.AxoTrader.studyTab())add('trader-control','Control accounts','layers',()=>window.AxoTrader.show('control'));
    }
    for(const [key,label,icon] of [['open','Open & queued','pulse'],['closed','Closed trades','layers'],['strategies','Strategy results','chart'],['method','Simulation rules','shield']])
     add('trader-'+key,label,icon,()=>window.AxoTrader.show(key),window.AxoTrader.tab()===key);
   }else cards(/^stream-data-paper-(strategies|opportunities|positions|equity|daily|evaluation|fills)$/);
   link('research-review','Reviews');link('home','Trading Desk');break;
  case 'profile':
   title='My profile';hint='Manage your personal workspace.';
   cards(/^stream-data-user-(holdings|access|rewards|memory|private-workspace|preferences|account|settings|voice)$/);
   link('portfolio','Portfolio');link('watchlist','Watchlist');break;
  case 'rebound':
   title='Rebounds';hint='Look for price recovery after a large drop.';
   section('rebound-research','Rebound research','target');section('bounce-board','Bounce signals','trend');
   link('new','Discovery');link('momentum','Momentum');break;
  default:
   title=common?.name||axoStreamTitle();
   hint=type==='risk'?'Review missing checks and reported warnings.':type==='research-review'?'Compare past research with observed outcomes.':'Choose a section or open a related stream.';
   cards(/^(?!stream-data-(social-|continuity|education-))/,4);
   link('home','Trading Desk');link(type==='risk'?'watchlist':'new',type==='risk'?'Watchlist':'Discovery');
 }
 if(type==='project'){
  related.unshift({key:'sx-watch',label:'Monitor',run:()=>window.AxoSentinel?.watchCurrent()},
   {key:'sx-plan',label:'Paper plan',run:()=>window.AxoSentinel?.planCurrent()});
 }
 if(type==='portfolio'||type==='watchlist')related.unshift({key:'sx-list',label:'Monitor',run:()=>window.AxoSentinel?.watchList(type)});
 if(type==='paper')related.unshift({key:'sx-plans',label:'My plans',run:()=>window.AxoSentinel?.go('plans')});
 return {title,hint,views,related};
}
