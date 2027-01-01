// Daily visual rewards use only the current signed board. A practice round,
// copied invite, composer launch or unverified submission never counts.
const auras=[
 ['Solar flare','#ffd06e','#ff7b51'],['Moon prism','#9bafff','#e3a8ff'],['Rose nova','#ff76b5','#ffcae2'],
 ['Jade ripple','#56ffba','#acff5c'],['Sky pulse','#75e5ff','#5b88ff'],['Plasma bloom','#eab5ff','#ff6395'],['Lucky mint','#bfff61','#47f9d2']
];
export function remaining(until,now=Date.now()){
 if(!Number.isFinite(until))return '';
 const minutes=Math.ceil((until-now)/60000);
 if(minutes<=0)return 'Refresh';
 return (minutes>=60?Math.floor(minutes/60)+'h ':'')+String(minutes%60).padStart(2,'0')+'m';
}
const list=[
 ['feed','Feed a contract','Discover a new token',12],
 ['review','Corroborate','Check a crew submission',13],
 ['x','Post about AXO on X','Submit your own field note','x'],
 ['telegram','Share on Telegram','Post in a welcoming group','telegram'],
 ['friends','Invite a friend','Help a new player join','friends'],
 ['play','Play', 'Catch a treat',8],
 ['train','Train','Practice your timing',10],
 ['rest','Rest','Wind down together',11]
];
export function dailyBoard(state,now=Date.now()){
 const today=new Date(now).toISOString().slice(0,10);
 const reset=Date.parse(today+'T00:00:00Z')+86400000;
 const active=state?.connected&&!!state.pet;
 const daily=active?state.daily:null;
 const stale=!!active&&(!daily||daily.day!==today||daily.resetAt!==reset);
 const facts=stale?[]:daily?.quests??[];
 const ref=active?state.referrals:null;
 const invitations=ref?.available&&Number.isInteger(ref.qualifiedToday)&&ref.qualifiedToday>0;
 const tasks=list.map(([id,title,sub,art])=>{
  const task=facts.find(q=>q.id===id);
  if(id==='friends'){
   const verified=invitations&&!stale;
   return {id,title,art,sub:ref?.canActivate?'Finish joining your crew':verified?'Friend qualified today':sub,
    state:!active?'guest':verified?'done':!ref?.available?'unavailable':ref.link||ref.canActivate?'ready':'locked',
    count:verified?ref.qualifiedToday:0};
  }
  return {...task,id,title,sub,art,state:!active?'guest':task?.state||'unavailable'};
 });
 const earned=tasks.filter(q=>q.state==='done').length;
 const [name,color,glow]=auras[new Date(now).getUTCDay()];
 const aura={name,color,glow,active:earned>=3,goal:3};
 return {tasks,earned,reset,stale,aura};
}
