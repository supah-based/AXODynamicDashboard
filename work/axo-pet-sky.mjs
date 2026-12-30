// The skyline games use a vertical plane in the existing 3D world. All
// platforms, hazards, objectives and scores advance on the authoritative tick.
import {hole,warning,floorSlot} from './axo-pet-heists.mjs';
import {formOf} from './axo-pet-combat.mjs';
import {ticks,hasShield,supplyGoal} from './axo-pet-field.mjs';

export const skyModes={
 vault:{name:'Vault Run',title:'Exit Liquidity',venue:'launch',min:4,goal:'Bank 5 gems. Dash to pass. Catch before a bounce to boost your next jump.',tip:'Land on the open safe to bank. Dash toward your partner to pass. A clean catch boosts the next ground jump. Heavy hits knock the gem loose. The safe switches sides after every deposit.'},
 rugfall:{name:'Rugfall',title:'Totally Locked',venue:'reef',lives:3,goal:'Last pet standing. Jump and slam with C to tear up the floor. Flashing rugs fall in one second.',tip:'The devs pull a rug every few seconds. Jump to higher ground. A missing tile returns after five seconds.'},
 climb:{name:'Candle Climb',title:'Bull Market',venue:'reef',lives:5,goal:'Own the gold platform alone for 12 seconds total. Gold moves every 8 seconds. Watch for NEXT.'},
 wallet:{name:'Hot Wallet',title:'Cold Storage',venue:'tank',lives:3,goal:'Hit someone to pass the burning wallet. Holding it at zero costs a life. Last pet standing wins.'},
 ball:{name:'Launchball',title:'Gasworks',venue:'launch',lives:6,goal:'Hit either gate. Block at contact to fire a return. First to 3 or last standing wins.',tip:'Last touch scores in either gate. Attack drives low, Lift lobs, Slam spikes. Hold Block to save. Start blocking just before a fast shot arrives to launch a return toward the far gate.'}
};
// Grow the runways and landing surfaces together, preserving jump heights.
const runway=1.12;
export const skyWidth=9.35*runway,goalX=skyWidth-.61,goalY=1.94,goalRadius=1.34;
export const beaconGoal=12*ticks,ballGoal=3;
// [centre, surface, half-width, horizontal excursion, vertical excursion]
// Keep a gap between adjacent pads at the extremes of their travel.
// The same half-width drives collision, the 3D mesh and the fallback map.
const layout={
 vault:[[-5.71,1.67,2.4,.61,.12],[5.71,1.67,2.4,-.61,.12],[0,2.16,1.94,.39,.18],
  [-5.56,4.42,2.5,-.69,.32],[5.56,4.42,2.5,.69,.32],[0,6.12,2.09,0,.37]],
 rugfall:[[-6.3,1.8,1.94,.61,.16],[6.3,1.8,1.94,-.61,.16],[0,2.5,1.92,.94,.33],
  [-3.61,4.12,1.92,-.8,.4],[3.61,4.12,1.92,.8,.4]],
 climb:[[-5.96,1.66,2.52,.56,0],[5.96,1.66,2.52,-.56,0],[0,2.19,2.12,.66,.41],
  [-3.73,3.98,2.14,-.71,.24],[3.73,3.98,2.14,.71,.24],[0,5.96,2.53,0,.32]],
 wallet:[[-5.85,1.98,2.56,.80,.33],[5.85,1.98,2.56,-.80,.33],[0,1.42,2,0,.19],
  [-5.98,4.14,2.16,-.68,.5],[5.98,4.14,2.16,.68,.5],[0,3.67,1.92,.78,0]],
 ball:[[-4.34,1.69,2.36,.52,.33],[4.34,1.69,2.36,-.52,.33],[0,3.16,2.42,0,.54],
  [-5.95,4.19,1.94,.46,.22],[5.95,4.19,1.94,-.46,.22]]
};
const plans=Object.fromEntries(Object.entries(layout).map(([name,rows])=>[
 name,rows.map(([x,h,w,mx,my])=>[x*runway,h,w*runway,mx*runway,my])
]));
export function buildSky(g,dynamic){
 const pads=plans[g.mode].map(([x,h,w])=>({x,h,w}));
 g.sky={pads,dynamic,storm:null};
 if(g.mode==='climb')g.sky.beacon={pad:2,owner:null,next:8*ticks};
 if(g.mode==='ball')g.sky.ball={x:0,h:1.04,vx:0,vy:0,owner:null,wait:0,hit:-99,returns:0,save:null};
 if(g.mode==='wallet')g.sky.wallet={owner:null,at:0,passed:-99,round:0};
 // Preview the exact first positions during the countdown.
 if(dynamic)skyTick({...g,frame:0});
}
export function lineUp(g,p,i){
 const n=g.players.length;
 p.z=0;p.x=(i%2?1:-1)*runway*(n<3?4.7:i<2?6.31:2.17);
 p.aimZ=0;p.aimX=-Math.sign(p.x);
}
// A jump tap can spend one air recovery after leaving a surface. Holding
// jump never spends the recovery automatically. A drop ignores only its pad.
function deckBelow(g,p,x,before,h){
 // Sample the top surface first when a fast descent crosses multiple levels.
 const pads=g.sky.pads;
 let next=-1;
 for(const [i,pad] of pads.entries()){
  if(p.ignore===i&&p.drop>0||Math.abs(x-pad.x)>pad.w+.09)continue;
  if(before>=pad.h-.035&&h<=pad.h&&(next<0||pads[next].h<pad.h))next=i;
 }
 return next;
}
export function skyLanding(g,p,x){
 const after=p.h+p.vy;
 if(Math.abs(x)>skyWidth+3.1)return false;
 if(deckBelow(g,p,x,p.h,after)>=0)return true;
 const tile=g.rugs?.[floorSlot(x,skyWidth)];
 return after<=0&&Math.abs(x)<=skyWidth+.18&&!hole(tile,g.frame);
}
export function land(g,p,before){
 p.deck=-1;
 if(p.vy>0)return;
 p.deck=deckBelow(g,p,p.x,before,p.h);
 if(p.deck>=0){p.h=g.sky.pads[p.deck].h;p.vy=0;}
 if(!p.h||p.deck>=0)p.airUsed=0;
}
const relay=[2,3,1,5,0,4];
export function skyTick(g){
 const s=g.sky;
 if(s.beacon){
  const b=s.beacon,leg=8*ticks,round=Math.floor(g.frame/leg);
  if(g.frame>=b.next){
   b.pad=relay[round%relay.length];b.next=(round+1)*leg;
  }
  // The host and the preview use the same schedule. Only the gold deck
  // awards time, even while the next destination is telegraphed.
  b.nextPad=relay[(round+1)%relay.length];
  b.upcoming=b.next-g.frame<=2*ticks?b.nextPad:null;
 }
 if(!s.dynamic)return;
 for(const [i,pad] of s.pads.entries()){
  const [x,h,,mx,my]=plans[g.mode][i],phase=Math.floor(i/2)*1.59;
  const dx=x+mx*Math.sin(g.frame*.023+phase)-pad.x;
  const dy=h+my*Math.sin(g.frame*.036+phase)-pad.h;
  pad.x+=dx;pad.h+=dy;
  for(const p of g.players)if(p.lives&&p.deck===i){
   p.x+=dx;p.h+=dy;
  }
 }
 if(g.vault||g.rugs)return;
 // The entire floor signals a sell-off for 2 s. A brief single pulse
 // hits exposed feet. The alternating rally lifts grounded players instead.
 const age=(g.frame-8*ticks)%(14*ticks),round=Math.floor((g.frame-8*ticks)/(14*ticks));
 s.storm=round>=0&&age<77?{age,bull:round%2===1}:null;
}
export function floorEvent(g){
 const storm=g.sky?.storm;
 if(storm?.age!==60)return;
 for(const p of g.players){
  if(!p.lives||p.h>.53||p.inv)continue;
  if(storm.bull){p.vy=.592;p.spring=30;continue;}
  if(hasShield(p))continue;
  p.damage+=13;p.hitAt=g.frame;p.last=-1;p.stun=6;p.inv=11;
  p.vy=.385;p.vx+=Math.sign(p.x||1)*(.19+.001*p.damage);
 }
}
function beacon(g,b){
 const seats=g.players.flatMap((p,i)=>p.lives&&p.deck===b.pad&&p.vy===0?[i]:[]);
 b.owner=seats.length===1?seats[0]:null;b.contested=seats.length>1;
 if(b.owner!=null)g.players[b.owner].held++;
}
function wallet(g,w,eliminate){
 const ps=g.players;
 const reset=()=>{
  const alive=ps.flatMap((p,i)=>p.lives?[i]:[]);
  if(alive.length<2){w.owner=null;return;}
  // Skip the last carrier on a new fuse, even after a nonfatal ring-out.
  const eligible=alive.filter(i=>i!==w.previous);
  w.owner=eligible[w.round%eligible.length];w.round++;w.at=g.frame+8*ticks;w.passed=g.frame;
 };
 if(w.owner==null||!ps[w.owner].lives){reset();return;}
 // One deliberate pass per hit, even on a multi-target sweep. A ground
 // ring-out by the carrier also starts a fresh fuse on the next survivor.
 const tag=g.impacts.find(e=>e.kind==='hit'&&e.at===g.frame&&e.i===w.owner&&ps[e.j]?.lives);
 if(tag&&g.frame-w.passed>9){w.owner=tag.j;w.passed=g.frame;}
 if(g.frame>=w.at){
  w.burned=w.owner;w.burnAt=g.frame;
  w.burnX=ps[w.owner].x;w.burnH=ps[w.owner].h+.8;
  eliminate(w.owner,true);reset();
 }
}
export function resetWallet(g,i){
 const w=g.sky?.wallet;
 if(w?.owner===i){w.previous=i;w.owner=null;}
}
// Discrete gravity is applied after moving each tick. Aimed shots are still
// physical shots and can be struck back, parried or miss from extreme heights.
function aimAtGate(b){
 const frames=Math.max(2,(goalX-Math.sign(b.vx)*b.x)/Math.abs(b.vx));
 return Math.min(.36,Math.max(-.24,(goalY-b.h)/frames+.009*(frames-1)));
}
function saveShot(g,b,x,y,limit){
 const dx=b.x-x,dy=b.h-y,len2=dx*dx+dy*dy;
 let first=Infinity,keeper=null;
 // Resolve first contact between the swept ball and each active guard.
 // Overlapping shields at the same instant give a neutral rebound.
 for(const [i,p] of g.players.entries()){
  if(!p.lives||!p.blocking||i===b.owner)continue;
  const ax=p.x-x,ay=p.h+.86-y;
  const dot=ax*dx+ay*dy,d2=ax*ax+ay*ay-1.24**2;
  const disc=dot*dot-len2*d2;
  if(disc<0||d2>0&&dot<=0)continue;
  const k=Math.max(0,(dot-Math.sqrt(disc))/len2);
  if(k>limit)continue;
  if(k<first-1e-6){first=k;keeper=i;}
  else if(Math.abs(k-first)<1e-6)keeper=null;
 }
 if(first===Infinity)return false;
 b.x=x+first*dx;b.h=y+first*dy;
 const p=g.players[keeper];
 const perfect=!!p&&p.perfect>0&&b.owner!=null&&Math.abs(dx)>.14;
 if(perfect){
  p.perfect=0;
  b.vx=-Math.sign(dx)*runway*.52;b.vy=aimAtGate(b);
 }else{
  b.vx*=-.86;b.vy=.228;
 }
 b.hit=g.frame;b.rebound=10;b.owner=keeper;
 b.returns=keeper==null?0:b.returns+1;
 b.save=keeper==null?null:{at:g.frame,by:keeper,perfect,x:b.x,h:b.h};
 return true;
}
function ball(g,b){
 if(b.wait>0){b.wait--;return;}
 const p=g.players;
 // A clash over the ball favours the closest fist. Exact ties leave it loose.
 const strikes=p.flatMap((f,i)=>{
  if(!f.lives||f.struckAt!==g.frame||f.swing===11)return [];
  const d=Math.hypot(f.x-b.x,f.h+.89-b.h);
  return d<(f.swing===5?3.7:2.34)?[{i,d}]:[];
 }).sort((a,b)=>a.d-b.d);
 if(strikes.length&&strikes[0].d!==strikes[1]?.d){
  const i=strikes[0].i,a=p[i],sign=Math.sign(b.x-a.x)||Math.sign(a.aimX)||1;
  b.owner=i;b.hit=g.frame;b.save=null;b.returns=0;
  b.vx=sign*runway*(a.swing===5?.656:a.swing===4?.553:.443);
  // A jab is a low drive. Launchers lob, slams spike, E and F aim
  // a faster shot at the far post. A blocking pet can still save it.
  b.vy=[4,5].includes(a.swing)?aimAtGate(b):
   [7,12].includes(a.swing)?.356:[9,13].includes(a.swing)?-.29:.148+.062*(a.h+.86-b.h);
  b.rebound=0;
 }
 const before=b.x,prevH=b.h;
 b.x+=b.vx;b.h+=b.vy;b.vy-=.018;
 if(b.h<.49){b.h=.49;b.vy=Math.abs(b.vy)*.69;b.vx*=.95;}
 const dx=b.x-before;
 const limit=dx?Math.min(1,Math.max(0,(Math.sign(dx)*goalX-before)/dx)):1;
 if(b.rebound)b.rebound--;
 else if(dx&&saveShot(g,b,before,prevH,limit))return;
 if(Math.abs(b.x)<goalX)return;
 // A shallow glance off the post and a crossing save are decided at the
 // gate itself, even when the ball moves a large fraction of a tile.
 const goalH=prevH+limit*(b.h-prevH);
 if(Math.abs(goalH-goalY)<goalRadius&&b.owner!=null){
  p[b.owner].bags++;
  Object.assign(b,{goal:g.frame,side:Math.sign(b.x),scorer:b.owner,wait:55,owner:null,x:0,h:1.1,vx:0,vy:0,rebound:0,save:null,returns:0});
 }else{b.x=Math.sign(b.x)*goalX;b.vx*=-.79;b.save=null;b.returns=0;}
}
export function objectives(g,eliminate){
 const s=g.sky;
 if(s.beacon)beacon(g,s.beacon);
 if(s.wallet)wallet(g,s.wallet,eliminate);
 if(s.ball)ball(g,s.ball);
}
export function skyCPU(g,i,q){
 const s=g.sky,p=g.players[i],b=s.ball,w=s.wallet,c=s.beacon;
 const threat=Math.abs(q.x-p.x)<2.33&&Math.abs(q.h-p.h)<1.17;
 const defend=c&&p.deck===c.pad&&p.vy===0;
 const avoiding=w&&w.owner!==i&&g.players[w.owner]?.lives;
 let goal=c?s.pads[c.pad]:q;
 if(b&&!b.wait){
  // Meet a rising return early enough to volley it. Stay on the floor
  // for low drives, where a guard can still beat the incoming shot.
  const eta=b.vx?(p.x-b.x)/b.vx:0;
  const lead=eta>0&&b.owner!==i?Math.min(6,eta):3;
  const h=b.h+b.vy*lead-.009*lead*(lead-1);
  goal={x:b.x+Math.max(-2.8,Math.min(2.8,b.vx*lead)),h:h<2?0:h-.86};
 }
 if(avoiding&&Math.abs(p.x)<skyWidth-2.95){
  const carrier=g.players[w.owner];
  goal={x:Math.sign(p.x-carrier.x||1)*(skyWidth-2.48),h:carrier.h<1.6?2:0};
 }
 if(w&&w.owner===i)goal=q;
 if(c?.upcoming!=null&&!defend&&i%2===1&&c.next-g.frame<33)goal=s.pads[c.upcoming];
 // Seek a nearby landing when it costs no objective time. Never abandon
 // a live ball, an uncontested beacon, or a wallet that needs passing.
 if(!threat&&!defend&&!p.chain&&!p.counter&&(avoiding||b?.wait||g.rugs||c)){
  const loot=supplyGoal(g,p,3.15);
  if(loot&&(!c||Math.hypot(goal.x-loot.x,goal.h-loot.h)<Math.hypot(goal.x-p.x,goal.h-p.h)))goal=loot;
 }
 const v=g.vault;
 let pass=0;
 if(v){
  const carrier=g.players[v.carrier],pad=s.pads[v.target];
  if(v.carrier===i){
   goal=pad;
   const ally=g.players.find(a=>a!==p&&a.side===p.side&&a.lives&&!a.stun);
   if(ally&&!p.dash&&Math.abs(ally.x-p.x)<11){
    const gap=a=>Math.hypot(a.x-pad.x,a.h-pad.h);
    // A bot plays forward into space. It won't fire a pass through an
    // opponent on the same level or throw away an imminent deposit.
    const pressure=threat&&(g.frame+i*14)%8===2;
    const open=(g.frame+i*11)%12===3&&gap(ally)<5.2;
    if((pressure||open)&&gap(ally)+1.85<gap(p)&&Math.abs(ally.x-p.x)>1.55&&
       !g.players.some(a=>a.lives&&a.side!==p.side&&(a.x-p.x)*(a.x-ally.x)<0&&Math.abs(a.h-p.h)<1.17&&Math.abs(ally.h-p.h)<1.4)){
     pass=Math.sign(ally.x-p.x);
    }
   }
  }
  else if(carrier?.side===p.side){
   // Leave the safe's centre clear. A partner can receive the pass
   // from its inner edge or turn back to screen an approaching rival.
   const screening=Math.abs(carrier.x-q.x)<3&&Math.abs(q.x-p.x)<3.5;
   goal=screening?q:{x:pad.x-Math.sign(pad.x)*(pad.w-.65),h:pad.h};
  }else if(carrier){
   // The closer teammate pursues. The other cuts off the scoring lane
   // instead of stacking both hunters behind the same gem carrier.
   const ally=g.players.find(a=>a!==p&&a.side===p.side&&a.lives);
   const gap=a=>Math.hypot(carrier.x-a.x,carrier.h-a.h);
   const cover=ally&&gap(ally)+.6<gap(p)&&Math.abs(carrier.x-pad.x)>2;
   goal=cover?{x:pad.x-Math.sign(pad.x)*1.2,h:pad.h}:carrier;
  }else if(v.flight){
   const receiver=g.players[v.last]?.side===p.side&&i!==v.last;
   const lead=Math.max(0,Math.min(receiver?24:4,v.flight.time-(g.frame-v.pass+1)));
   // Receivers hold the catch point. Opponents try to cut across the lane.
   goal=i===v.last?pad:{x:v.x+lead*v.vx,h:Math.max(0,v.h+lead*v.vy-.014*lead*(lead-1)-.86)};
  }else{
   // Send the nearer teammate for a loose gem. The second player gets
   // into a receiving lane instead of body-blocking their own collector.
   const ally=g.players.find(a=>a!==p&&a.side===p.side&&a.lives&&!a.stun);
   const gap=a=>Math.hypot(a.x-v.x,a.h+.86-v.h);
   // If the partner is idling nearby, go for the pickup instead.
   const outlet=ally&&gap(ally)+1.5<gap(p)&&gap(ally)<4.2&&
    (v.wait||gap(ally)<1.17||ally.vx*(v.x-ally.x)+ally.vy*(v.h-ally.h-.86)>.01);
   goal=outlet?{x:pad.x*.74,h:pad.h-1.6}:v.wait?{x:Math.sign(p.x||1)*1.6,h:0}:{x:v.x,h:Math.max(0,v.h-.84)};
  }
 }
 let falling=false;
 if(g.rugs){
  const safe=x=>{const tile=g.rugs[floorSlot(x,skyWidth)];return !hole(tile,g.frame)&&!warning(tile,g.frame);};
  falling=!safe(p.x+p.vx*3.1)&&p.h<1.6;
  if(falling||!safe(q.x)&&!q.h)goal=s.pads.slice(0,3).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
 }
 const dx=goal.x-p.x,dh=goal.h-p.h,age=g.frame+i*14;
 const near=Math.abs(p.x)>skyWidth-1.21;
 const up=dh>.56&&Math.abs(dx)<4.2*runway;
 const drop=!falling&&p.deck>=0&&dh<-.87&&!p.stun&&!p.downHeld;
 const danger=s.storm&&!s.storm.bull&&s.storm.age>48&&s.storm.age<62&&p.h<.6;
 const ballNear=b&&!b.wait&&Math.hypot(p.x-b.x,p.h+.89-b.h)<1.73;
 const busy=p.charge||p.cast||p.pulse>13;
 // React to an actual shot crossing the keeper's reach. Either side can
 // save, and a keeper cannot guard through a committed attack or a jump.
 if(b&&!b.wait&&b.owner!=null&&b.owner!==i&&!busy&&!p.counter&&p.guardHP>=18&&
    (!p.h||p.deck>=0)&&Math.abs(b.vx)>.14&&age%12<9){
  const eta=(p.x-b.x)/b.vx;
  const height=b.h+b.vy*eta-.009*eta*(eta-1);
  if(eta>0&&eta<3.6&&Math.abs(height-p.h-.86)<1.14)return {block:true};
 }
 // Recover toward the runway before aiming for a high objective. If the
 // dodge is spent, steer the remaining air jump away from the boundary.
 if(near&&p.h>0&&p.deck<0&&p.vy<.13&&(p.x*p.vx>0||Math.abs(p.x)>skyWidth)){
  const air=p.airUsed<(p.buff==='moon'?2:1),dash=p.dash<=1&&p.stun<=2;
  return {x:-Math.sign(p.x),z:air&&dash?-1:0,dash,jump:air&&!dash&&!p.jumpHeld};
 }
 if(pass&&!busy&&!near)return {x:pass,dash:true};
 // Don't hop off a held beacon just because a challenger appears below.
 const repel=defend&&Math.abs(p.x-q.x)<2.83&&Math.abs(q.h-p.h)<.94;
 const slide=formOf(p.gear)===5&&!avoiding&&!defend&&Math.abs(p.h-q.h)<.94
  &&Math.abs(p.x-q.x)>2.42&&Math.abs(p.x-q.x)<4.64&&dx*(q.x-p.x)>0;
 const shoot=ballNear&&!busy&&!p.cool&&Math.abs(b.vx)<.13&&Math.abs(b.x-p.x)<1.12;
 return {x:near?-Math.sign(p.x):Math.abs(dx)<.44?0:Math.sign(dx)*.94,z:drop?1:0,
  jump:!drop&&!p.jumpHeld&&(danger||falling&&p.vy<.12||g.rugs&&threat&&!p.h&&age%27===4||up&&p.vy<.113||near&&!p.h&&p.damage>72),
  dash:v?.carrier!==i&&(near&&p.vx*p.x>0&&!p.stun||avoiding&&threat&&age%27===4),
  block:!busy&&threat&&q.charge>0&&q.charge<=4&&age%10<7,
  pulse:!!ballNear||threat&&age%17<12||!!p.counter,
  special:shoot||repel&&!busy||threat&&!busy&&age%37<4,pet:!busy&&(slide||threat&&age%29<4&&(!defend||p.x*dx<=0)),
  toss:!busy&&!threat&&!slide&&age%47<3&&Math.abs(q.h-p.h)<1.52,
  smash:!!g.rugs&&!busy&&p.h>1.17&&p.vy<.14&&p.deck<0&&Math.abs(q.x-p.x)<3||!busy&&Math.abs(q.x-p.x)<2.27&&Math.abs(q.h-p.h)<1.8&&age%19<4&&(!b||!ballNear)};
}
