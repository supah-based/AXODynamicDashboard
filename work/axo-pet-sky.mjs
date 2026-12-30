// The skyline games use a vertical plane in the existing 3D world. All
// platforms, hazards, objectives and scores advance on the authoritative tick.
import {hole,warning,floorSlot} from './axo-pet-heists.mjs';
import {formOf} from './axo-pet-combat.mjs';
import {ticks,hasShield} from './axo-pet-field.mjs';

export const skyModes={
 vault:{name:'Vault Run',title:'Exit Liquidity',venue:'launch',min:4,goal:'Bank 5 gems with your partner. Dash to pass. Heavy hits shake the gem loose.',tip:'Grab the diamond and land on the open safe. Shift throws toward your partner or the direction you aim. The safe switches sides after every deposit.'},
 rugfall:{name:'Rugfall',title:'Totally Locked',venue:'reef',lives:3,goal:'Last pet standing. Jump and slam with C to tear up the floor. Flashing rugs fall in one second.',tip:'The devs pull a rug every few seconds. Jump to higher ground. A missing tile returns after five seconds.'},
 climb:{name:'Candle Climb',title:'Bull Market',venue:'reef',lives:5,goal:'Own the gold platform alone for 12 seconds total. Gold moves every 8 seconds. Watch for NEXT.'},
 wallet:{name:'Hot Wallet',title:'Cold Storage',venue:'tank',lives:3,goal:'Hit someone to pass the burning wallet. Holding it at zero costs a life. Last pet standing wins.'},
 ball:{name:'Launchball',title:'Gasworks',venue:'launch',lives:6,goal:'Strike the ball through either gate. Last touch scores. First to 3 goals or last standing wins.'}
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
 if(g.mode==='ball')g.sky.ball={x:0,h:1.04,vx:0,vy:0,owner:null,wait:0,hit:-99};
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
  b.upcoming=b.next-g.frame<=2*ticks?relay[(round+1)%relay.length]:null;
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
  b.owner=i;b.hit=g.frame;
  b.vx=sign*runway*(a.swing===5?.656:a.swing===4?.553:.443);
  // A jab is a low drive. Launchers lob, slams spike, E and F aim
  // a faster shot at the far post. A blocking pet can still save it.
  const frames=Math.max(2,(goalX-sign*b.x)/Math.abs(b.vx));
  b.vy=[4,5].includes(a.swing)?Math.min(.36,Math.max(-.24,(goalY-b.h)/frames+.009*(frames-1))):
   [7,12].includes(a.swing)?.356:[9,13].includes(a.swing)?-.29:.148+.062*(a.h+.86-b.h);
  b.rebound=0;
 }
 const before=b.x,prevH=b.h;
 b.x+=b.vx;b.h+=b.vy;b.vy-=.018;
 if(b.h<.49){b.h=.49;b.vy=Math.abs(b.vy)*.69;b.vx*=.95;}
 if(b.rebound)b.rebound--;
 else if(b.vx)for(const [i,f] of p.entries()){
  if(!f.lives||!f.blocking||i===b.owner)continue;
  // Sweep up to the goal line. A save on the crossing tick must not
  // award the defender a goal while the ball is returning to play.
  const dx=b.x-before,dy=b.h-prevH;
  const limit=Math.min(1,Math.max(0,(Math.sign(dx)*goalX-before)/dx));
  const k=Math.max(0,Math.min(limit,((f.x-before)*dx+(f.h+.86-prevH)*dy)/(dx*dx+dy*dy)));
  if(Math.hypot(f.x-before-k*dx,f.h+.86-prevH-k*dy)>1.24)continue;
  b.x=before+k*dx;b.h=prevH+k*dy;
  b.vx*=-.86;b.vy=.228;b.owner=i;b.hit=g.frame;b.rebound=10;return;
 }
 if(Math.abs(b.x)<goalX)return;
 if(Math.abs(b.h-goalY)<goalRadius&&b.owner!=null){
  p[b.owner].bags++;
  Object.assign(b,{goal:g.frame,side:Math.sign(b.x),scorer:b.owner,wait:55,owner:null,x:0,h:1.1,vx:0,vy:0});
 }else{b.x=Math.sign(b.x)*goalX;b.vx*=-.79;}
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
 // Track a short lead on a moving ball rather than chasing its last position.
 let goal=b&&!b.wait?{x:b.x+Math.max(-1.6,Math.min(1.6,b.vx*4)),h:b.h-.66}:c?s.pads[c.pad]:q;
 if(avoiding&&Math.abs(p.x)<skyWidth-2.95){
  const carrier=g.players[w.owner];
  goal={x:Math.sign(p.x-carrier.x||1)*(skyWidth-2.48),h:carrier.h<1.6?2:0};
 }
 if(w&&w.owner===i)goal=q;
 if(c?.upcoming!=null&&!defend&&i%2===1&&c.next-g.frame<33)goal=s.pads[c.upcoming];
 // Seek a nearby landing when it costs no objective time. Never abandon
 // a live ball, an uncontested beacon, or a wallet that needs passing.
 if(!p.buff&&!threat&&(avoiding||b?.wait)){
  const loot=g.field?.drops.find(d=>d.ready<=g.frame+8&&d.until>g.frame+9&&Math.hypot(d.x-p.x,d.h-p.h)<3.15);
  if(loot)goal=loot;
 }
 const v=g.vault;
 if(v){
  const carrier=g.players[v.carrier],pad=s.pads[v.target];
  if(v.carrier===i)goal=pad;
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
  }else goal=v.wait?{x:(i%2?1:-1)*1.6,h:0}:{x:v.x,h:Math.max(0,v.h-.84)};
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
 // Don't hop off a held beacon just because a challenger appears below.
 const repel=defend&&Math.abs(p.x-q.x)<2.83&&Math.abs(q.h-p.h)<.94;
 const slide=formOf(p.gear)===5&&!avoiding&&!defend&&Math.abs(p.h-q.h)<.94
  &&Math.abs(p.x-q.x)>2.42&&Math.abs(p.x-q.x)<4.64&&dx*(q.x-p.x)>0;
 const shoot=ballNear&&!busy&&!p.cool&&Math.abs(b.vx)<.13&&Math.abs(b.x-p.x)<1.12;
 return {x:near?-Math.sign(p.x):Math.abs(dx)<.44?0:Math.sign(dx)*.94,z:drop?1:0,
  jump:!drop&&!p.jumpHeld&&(danger||falling&&p.vy<.12||g.rugs&&threat&&!p.h&&age%27===4||up&&p.vy<.113||near&&!p.h&&p.damage>72),
  dash:v?.carrier===i ? threat&&age%11===2&&g.players.some(a=>a!==p&&a.side===p.side&&Math.abs(goal.x-a.x)+2<Math.abs(dx)):near&&p.vx*p.x>0&&!p.stun||avoiding&&threat&&age%27===4,
  block:!busy&&threat&&q.charge>0&&q.charge<=4&&age%10<7,
  pulse:!!ballNear||threat&&age%17<12||!!p.counter,
  special:shoot||repel&&!busy||threat&&!busy&&age%37<4,pet:!busy&&(slide||threat&&age%29<4&&(!defend||p.x*dx<=0)),
  toss:!busy&&!threat&&!slide&&age%47<3&&Math.abs(q.h-p.h)<1.52,
  smash:!!g.rugs&&!busy&&p.h>1.17&&p.vy<.14&&p.deck<0&&Math.abs(q.x-p.x)<3||!busy&&Math.abs(q.x-p.x)<2.27&&Math.abs(q.h-p.h)<1.8&&age%19<4&&(!b||!ballNear)};
}
