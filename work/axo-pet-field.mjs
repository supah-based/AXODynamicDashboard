// One copy of the rules runs in practice and on the room server. All coordinates
// are in ground-plane metres. No client-supplied contact, item or clock data.
export const ticks=30;
export const pickupNoticeTicks=42;
export const ringRadius=6.7;
export const powers={
 gas:{title:'Gas rush',icon:'ϟ',color:'#ffe261',seconds:5,info:'Run 40% faster.'},
 cover:{title:'Cold wallet',icon:'⬡',color:'#57f5ff',seconds:7,charge:true,info:'Absorb the next enemy hit.'},
 pump:{title:'Pump punch',icon:'↑',color:'#ff6dc5',seconds:7,charge:true,info:'Extra knockback on your next strike.'},
 blink:{title:'Flash loan',icon:'»',color:'#4bffb5',seconds:7,charge:true,info:'Tap Dodge again during cooldown for one extra dash.'},
 buyback:{title:'Buyback',icon:'♥',color:'#ff765f',seconds:8,charge:true,info:'Clear 36% on a combo finish, 48% on gold or counter.'},
 whale:{title:'Whale mode',icon:'◆',color:'#91baff',seconds:6,info:'Halve enemy knockback.'},
 refund:{title:'Gas refund',icon:'↻',color:'#ffad52',seconds:0,info:'Refresh moves and dodge.'},
 moon:{title:'Moon boots',icon:'⇈',color:'#de97ff',seconds:6,info:'Jump higher, twice in air.'},
 heal:{title:'Dip tonic',icon:'+',color:'#83ff8c',seconds:0,info:'Clear up to 36% damage.'}
};
export const terrain={
 launch:'Pulse gold crates twice for loot. Green jets launch you. Jump onto the high ground.',
 reef:'Jump over the purple tide or climb a tower. Dodge red bumpers. Break gold crates for loot.',
 tank:'Dodge the drifting red buoys. Green jets launch you clear. Crack gold crates for loot.'
};
const layout={
 launch:[['crate',2.12,2.2],['jet',2.24,-2.22],['deck',4.67,0]],
 tank:[['crate',2.15,-2.24],['jet',2.25,2.3],['bumper',4.5,0]],
 reef:[['crate',2.08,2.27],['deck',2.15,-2.25],['bumper',4.5,0]]
};
const specs={
 crate:[.63,.98],jet:[.87,0],deck:[1.35,1.08],bumper:[.66,.94]
};
// Front-load the tools that fit each district. The same schedule runs on
// every seat, including each new turn of Whale Hunt.
const supplies={
 launchpad:['blink','cover','buyback','moon','gas','heal','pump','whale','refund'],
 launch:['gas','blink','buyback','cover','pump','heal','moon','whale','refund'],
 reef:['gas','moon','blink','buyback','heal','cover','whale','pump','refund'],
 tank:['gas','whale','blink','buyback','cover','moon','refund','pump','heal']
};
const crateCycle=['pump','heal','cover','refund'];
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const open=o=>o.kind!=='crate'||o.hp>0;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
export function buildField(g,venue){
 g.field={venue,props:layout[venue].flatMap(([kind])=>[1,-1].map(()=>({kind,hit:-90,...(kind==='crate'?{hp:2}:{})}))),
  drops:[],next:2*ticks,round:0,lastPickup:null};
 if(g.sky)g.field.props=[];
 else for(let j=0;j<4;j++)g.field.props.push({kind:'rail',hit:-99});
 position(g);
}
function position(g){
 const f=g.field,local=g.frame-(g.hunt?.at||0);
 const size=clamp(g.radius/5.25,.72,1);
 for(const [i,o] of f.props.entries()){
  if(o.kind==='rail'){
   const side=i%2?-1:1,high=i>7;
   const phase=Math.max(0,local)*.022;
   // The two high terraces always leave a central gap, even in a
   // shrinking duel. Low platforms clear the towers while staying
   // within a single jump (1.488).
   const r=(high?1.76:1.58)*size,span=g.stretch*g.radius/6;
   const x=side*(high?r+.22*size+span*.54*(1+Math.sin(phase)):span*(4.08+.31*Math.cos(phase)));
   const z=(high?-3.96+.34*Math.cos(phase):3.02+.36*Math.sin(phase))*g.radius/6;
   const h=high?2.36+.31*Math.cos(phase):1.432+.042*Math.sin(phase);
   for(const p of g.players)if(p.lives&&p.deck===i&&o.x!=null){
    p.x+=x-o.x;p.z+=z-o.z;p.h+=h-o.h;
   }
   Object.assign(o,{x,h,z,r});continue;
  }
  const [,x,z]=layout[f.venue][i>>1],side=i%2?-1:1;
  const phase=Math.max(local,0)*.023;
  const sway=o.kind==='bumper'?Math.sin(phase)*1.78:0;
  o.x=side*(x-.13*sway*sway)*g.stretch*g.radius/6;
  o.z=side*(z+sway)*g.radius/6;
  o.r=specs[o.kind][0]*size;o.h=specs[o.kind][1];
 }
}
export function resetExtras(p){
 p.calm=0;p.springJump=false;p.spent=null;
 p.deck=-1;p.airUsed=0;p.jumpHeld=false;p.jumpBuffer=0;p.ledge=0;p.downHeld=false;p.drop=0;p.ignore=-1;p.spring=0;p.bounce=0;p.buff=null;p.left=0;p.notice=null;p.flash=0;
}
export function grant(p,kind){
 if(kind==='refund'){
  p.dash=p.tossCool=p.smashCool=p.petCool=p.cool=0;
 }else if(kind==='heal')p.damage=Math.max(0,p.damage-36);
 else{p.buff=kind;p.left=powers[kind].seconds*ticks;}
 p.notice=kind;p.flash=pickupNoticeTicks;p.spent=null;
}
function release(p){
 if(p.notice===p.buff){p.notice=null;p.flash=0;}
 p.buff=null;p.left=0;
}
export function spend(p,frame,amount=0){
 p.spent={at:frame,kind:p.buff,amount};
 release(p);
}
export function hasShield(p){
 if(p.buff!=='cover')return false;
 release(p);p.inv=13;return true;
}
export function launchPower(p){
 if(p.buff!=='pump')return 1;
 release(p);return 1.48;
}
// Alternating tides leave 1.8 s of warning before a 3 s crossing.
// The server checks the swept strip and records each player at most once.
function tide(g){
 const f=g.field;
 if(g.sky||f.venue!=='reef'||g.frame<6*ticks)return;
 const cycle=Math.floor((g.frame-6*ticks)/(16*ticks)),direction=cycle%2?-1:1;
 const age=(g.frame-6*ticks)%(16*ticks)-54;
 if(age>90){f.wave=null;return;}
 const z=(Math.max(age,0)/45-1)*g.radius*direction;
 f.wave={z,direction,age,cycle};
}
export function sweep(g){
 const w=g.field?.wave;
 if(!w||w.age<0)return;
 for(const p of g.players){
  if(!p.lives||p.crossed===w.cycle||Math.abs(p.z-w.z)>.39)continue;
  p.crossed=w.cycle;
  if(p.h>.52||p.inv||hasShield(p))continue;
  p.damage+=12;p.stun=5;p.hitAt=g.frame;p.last=-1;p.inv=9;
  p.vz=w.direction*(.33+.002*p.damage);p.vy=.17;
 }
}
// Adjacent side pairs face opposite ways on the return trip. The beacon
// starts on pad 2, so the first climb drop goes above it on the summit.
const routes={
 rails:[0,1,3,2,1,0,2,3],
 vault:[2,0,1,5,2,1,0,5],
 climb:[5,0,1,2,4,3,5,1,0,2,3,4],
 five:[2,0,1,4,3,2,1,0,3,4],
 six:[2,0,1,5,4,3,2,1,0,5,3,4]
};
function dropPad(g){
 const f=g.field,b=g.sky?.beacon;
 const route=!g.sky?routes.rails:g.vault?routes.vault:b?routes.climb:g.sky.pads.length===5?routes.five:routes.six;
 const start=g.sky?0:f.props.findIndex(o=>o.kind==='rail');
 if(start<0)return;
 const step=g.sky?f.round:Math.floor(f.round/2);
 for(let n=0;n<route.length/2;n++){
  const i=start+route[(step+n)%route.length];
  // Keep the entire sequence off both safes and any active beacon.
  if(b&&(i===b.pad||i===b.nextPad&&b.next-g.frame<=7*ticks))continue;
  if(!f.drops.some(d=>d.pad===i))return i;
 }
}
export function fieldTick(g){
 const f=g.field;
 if(!f)return;
 position(g);tide(g);
 f.drops=f.drops.filter(d=>d.until>g.frame&&(g.sky||Math.hypot(d.x/g.stretch,d.z)<g.radius-.2));
 for(const d of f.drops)if(d.pad!=null){
  const pad=g.sky?.pads[d.pad]||f.props[d.pad];
  d.x=pad.x;d.z=pad.z||0;d.h=pad.h;
 }
 for(const p of g.players){
  if(p.left&&!--p.left)p.buff=null;
  if(p.flash&&!--p.flash)p.notice=null;
  if(p.spring)p.spring--;
  if(p.bounce)p.bounce--;
 }
 for(const o of f.props){
  if(o.kind!=='crate'||o.hp||g.frame-o.hit<13*ticks||g.frame-(g.hunt?.at||0)>=50*ticks)continue;
  if(!g.players.some(p=>p.lives&&range(p,o)<o.r+1.25))o.hp=2;
 }
 if(g.frame<f.next||f.drops.length>=3)return;
 const cycle=supplies[f.venue==='launch'&&!g.sky?'launchpad':f.venue],kind=cycle[f.round%cycle.length];
 // The ring has two loot crates. Leave both slots free by retiring the
 // previous regular capsule when the next one begins to descend.
 const schedule=d=>{
  f.drops.push({...d,kind,ready:g.frame+ticks,until:g.frame+(g.sky?7:5)*ticks});
  f.round++;f.next=g.frame+5*ticks;
 };
 // The beam marks the actual landing spot while a capsule falls for 1 s.
 // Elevated drops ride their platform. A player directly below cannot grab it.
 if(g.sky||f.round%2===1){
  const pad=dropPad(g);
  if(pad!=null){
   const o=(g.sky?.pads||f.props)[pad];
   schedule({pad,x:o.x,z:o.z||0,h:o.h});return;
  }
  if(g.sky){f.next=g.frame+15;return;}
 }
 // Centre lanes alternate. Avoid the next coin, the scoring zone and live cover.
 const lanes=[[0,0],[0,-.55],[0,.55],[-.5,0],[.5,0]];
 for(let i=0;i<lanes.length;i++){
  const [x,z]=lanes[(Math.floor(f.round/2)+i)%lanes.length];
  const d={x:x*g.radius*g.stretch,z:z*g.radius};
  if(g.event&&range(g.event,d)<(g.event.radius||.55)+.65)continue;
  if(f.props.some(o=>open(o)&&range(o,d)<o.r+.78)||f.drops.some(other=>range(other,d)<1.5))continue;
  schedule(d);return;
 }
 f.next=g.frame+15;
}
// A grounded strike stops at cover. High jump attacks can reach over it.
export function blocked(g,p,q){
 if(!g.field)return false;
 const dx=q.x-p.x,dz=q.z-p.z,dd=dx*dx+dz*dz;
 if(!dd)return false;
 // A crate's h is the height of its lid. Strike the side facing the
 // player, never the lid above intervening ground cover.
 const height=q.kind==='crate'?p.h:Math.max(p.h,q.h);
 return g.field.props.some(o=>{
  if(o===q||o.kind==='jet'||o.kind==='rail'||!open(o)||height>=o.h-.06)return false;
  const k=clamp(((o.x-p.x)*dx+(o.z-p.z)*dz)/dd,0,1);
  return Math.hypot(p.x+dx*k-o.x,p.z+dz*k-o.z)<o.r;
 });
}
export function crack(g,strikes){
 const f=g.field;if(!f||!strikes.length)return;
 const hits=[];
 for(const o of f.props){
  if(o.kind!=='crate'||!o.hp)continue;
  let strength=0;
  for(const {i,skill,move} of strikes){
   const p=g.players[i];
   if(move===10||move===11||range(o,p)>(skill?.range??2.7)||p.h>1.55||blocked(g,p,o))continue;
   strength+=move===7||move===8||move<3?1:2;
  }
  if(strength)hits.push({o,strength});
 }
 // Everyone strikes the same cover, even when two crates line up.
 for(const {o,strength} of hits){
  o.hp=Math.max(0,o.hp-strength);o.hit=g.frame;
  if(o.hp||f.drops.length>=3)continue;
  const kind=crateCycle[Math.floor((g.frame-(g.hunt?.at||0))/(13*ticks))%crateCycle.length];
  f.drops.push({x:o.x,z:o.z,kind,ready:g.frame+7,until:g.frame+9*ticks});
 }
}
const onSurface=(o,before,after,d)=>(o.kind==='deck'||o.kind==='rail')&&before>=o.h-.02&&after<=o.h&&d<o.r+.12;
export function ringLanding(g,p,x,z){
 const after=p.h+p.vy;
 if(after<=0&&Math.hypot(x/g.stretch,z)<=g.radius+.18)return true;
 return g.field?.props.some(o=>onSurface(o,p.h,after,Math.hypot(x-o.x,z-o.z)));
}
export function contacts(g,p,oldHeight){
 p.deck=-1;
 if(!p.h)p.airUsed=0;
 if(!g.field)return;
 for(const [index,o] of g.field.props.entries()){
  if(!open(o))continue;
  const d=range(p,o);
  if(o.kind==='jet'){
   if(!p.spring&&d<o.r&&p.h<.2&&p.vy<=0){
    p.vy=.463;p.h=.025;p.spring=35;o.hit=g.frame;
   }
   continue;
  }
  if(d>=o.r+.37)continue;
  if(p.vy<=0&&onSurface(o,oldHeight,p.h,d)){
   p.h=o.h;p.vy=0;p.deck=index;p.airUsed=0;continue;
  }
  if(o.kind==='rail'||p.h>=o.h-.02)continue;
  const nx=d?(p.x-o.x)/d:1,nz=d?(p.z-o.z)/d:0;
  const dot=p.vx*nx+p.vz*nz;
  p.x=o.x+(o.r+.38)*nx;p.z=o.z+(o.r+.38)*nz;
  if(o.kind==='bumper'&&!p.bounce){
   o.hit=g.frame;p.bounce=13;
   const spring=.37+Math.min(.24,p.damage*.002);
   p.vx=nx*spring;p.vz=nz*spring;p.vy=.16;
  }else if(dot<0){p.vx-=dot*nx;p.vz-=dot*nz;}
 }
}
// One charge at a time. Walking over another pod cannot silently
// discard an unspent charge. Tonics and refunds use no power slot.
function eligible(p,kind){
 if(kind==='heal')return p.damage>0;
 if(kind==='refund')return p.cool+p.petCool+p.tossCool+p.smashCool+p.dash>0;
 return !powers[p.buff]?.charge&&(p.buff!==kind||p.left<=ticks);
}
export function collect(g){
 const f=g.field;if(!f)return;
 f.drops=f.drops.filter(d=>{
  if(g.frame<d.ready)return true;
  let seat=-1,best=Infinity,second=Infinity;
  const {kind,x,z,h=0}=d;
  for(const [i,p] of g.players.entries()){
   if(!p.lives||p.stun||Math.abs(p.h-h)>=.55||!eligible(p,kind))continue;
   const gap=range(p,d);
   if(gap>=.92)continue;
   if(gap<best){second=best;seat=i;best=gap;}
   else second=Math.min(gap,second);
  }
  if(seat===-1||second-best<.04)return true;
  grant(g.players[seat],kind);
  f.lastPickup={at:g.frame,i:seat,kind,x,z,h};
  return false;
 });
}
// Bots can only plan for visible capsules. Weigh the approach, wait for
// touchdown and expiry before interrupting an objective or chase.
export function supplyGoal(g,p,limit){
 if(p.stun||!g.field?.drops.length)return;
 let pick,score=Infinity;
 for(const d of g.field.drops){
  if(!eligible(p,d.kind)||p.buff&&p.left>ticks&&powers[d.kind].seconds)continue;
  const distance=Math.hypot(p.x-d.x,p.z-d.z,p.h-(d.h||0));
  const travel=distance*5,wait=d.ready-g.frame;
  if(distance>limit||wait>travel+10||d.until<=g.frame+travel)continue;
  if(d.kind==='refund'&&Math.max(p.cool,p.petCool,p.tossCool,p.smashCool,p.dash)<travel+18)continue;
  if(d.kind==='heal'&&p.damage<18)continue;
  if(d.kind==='buyback'&&p.damage<12)continue;
  const clutch=p.damage>=60&&['heal','whale','cover'].includes(d.kind);
  const cost=Math.max(travel,wait+1)*(clutch?.62:1);
  if(cost<score){score=cost;pick=d;}
 }
 return pick;
}
export function routeBot(g,p,goal,i){
 const f=g.field;
 if(!f)return {goal};
 const objective=(g.mode==='bags'||g.mode==='diamond')&&g.event;
 if(!p.counter&&!p.chain&&(!objective||range(p,objective)>(objective.radius||.86)+.42)){
  const item=supplyGoal(g,p,objective?2.9:4.2);
  if(item&&(!objective||range(item,objective)<range(p,objective)+.8))goal=item;
 }
 const w=f.wave;
 const leap=w&&w.age>=-4&&p.crossed!==w.cycle&&(p.z-w.z)*w.direction>0&&(p.z-w.z)*w.direction<1.17;
 const across=blocked(g,p,goal);
 const box=f.props.find(o=>o.kind==='crate'&&o.hp&&range(o,p)<2.13);
 const climb=goal.h>p.h+.64&&range(p,goal)<2.78;
 return {goal,open:!!box&&(!across||(g.frame-(g.hunt?.at||0)+i)%45<30),
  jump:climb&&!p.jumpHeld&&p.vy<=.13||leap||across&&!box||f.props.some(o=>o.kind==='bumper'&&range(o,p)<1.56)};
}
