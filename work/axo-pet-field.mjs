// One copy of the rules runs in practice and on the room server. All coordinates
// are in ground-plane metres. No client-supplied contact, item or clock data.
export const ticks=30;
export const ringRadius=6.7;
export const powers={
 gas:{title:'Gas rush',icon:'ϟ',color:'#ffe261',seconds:5,info:'Run 40% faster.'},
 cover:{title:'Cold wallet',icon:'⬡',color:'#57f5ff',seconds:7,info:'Absorb the next enemy hit.'},
 pump:{title:'Pump punch',icon:'↑',color:'#ff6dc5',seconds:7,info:'Extra knockback on your next strike.'},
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
const cycle=['gas','cover','pump','heal','moon','whale','refund'];
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const open=o=>o.kind!=='crate'||o.hp>0;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
export function buildField(g,venue){
 g.field={venue,props:layout[venue].flatMap(([kind])=>[1,-1].map(()=>({kind,hit:-90,...(kind==='crate'?{hp:2}:{})}))),
  drops:[],next:2*ticks,round:0};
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
 p.calm=0;p.springJump=false;
 p.deck=-1;p.airUsed=0;p.jumpHeld=false;p.jumpBuffer=0;p.ledge=0;p.downHeld=false;p.drop=0;p.ignore=-1;p.spring=0;p.bounce=0;p.buff=null;p.left=0;p.notice=null;p.flash=0;
}
function grant(p,kind){
 if(kind==='refund'){
  p.dash=p.tossCool=p.smashCool=p.petCool=p.cool=0;
 }else if(kind==='heal')p.damage=Math.max(0,p.damage-36);
 else{p.buff=kind;p.left=powers[kind].seconds*ticks;}
 p.notice=kind;p.flash=42;
}
export function hasShield(p){
 if(p.buff!=='cover')return false;
 p.buff=null;p.left=0;p.inv=13;return true;
}
export function launchPower(p){
 if(p.buff!=='pump')return 1;
 p.buff=null;p.left=0;return 1.48;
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
 // The beam marks the actual landing spot while a capsule falls for 1 s.
 // Elevated drops ride their platform. A player directly below cannot grab it.
 if(g.sky||f.round%2===1){
  const pads=g.sky?.pads||f.props;
  const valid=pads.map((o,i)=>i).filter(i=>(g.sky||pads[i].kind==='rail')&&i!==g.sky?.beacon?.pad&&!f.drops.some(d=>d.pad===i));
  if(valid.length){
   const pad=valid[(f.round*3+Math.floor(f.round/2))%valid.length],o=pads[pad];
   f.drops.push({pad,x:o.x,z:o.z||0,h:o.h,kind:cycle[f.round%cycle.length],ready:g.frame+ticks,until:g.frame+7*ticks});
   f.round++;f.next=g.frame+5*ticks;return;
  }
  if(g.sky){f.next=g.frame+15;return;}
 }
 // Centre lanes alternate. Avoid the next coin, the scoring zone and live cover.
 const lanes=[[0,-.55],[0,.55],[-.5,0],[.5,0],[0,0]];
 for(let i=0;i<lanes.length;i++){
  const [x,z]=lanes[(f.round+i)%lanes.length];
  const d={x:x*g.radius*g.stretch,z:z*g.radius};
  if(g.event&&range(g.event,d)<(g.event.radius||.55)+.65)continue;
  if(f.props.some(o=>open(o)&&range(o,d)<o.r+.78)||f.drops.some(other=>range(other,d)<1.5))continue;
  f.drops.push({...d,kind:cycle[f.round%cycle.length],until:g.frame+7*ticks,ready:g.frame+ticks});
  f.round++;f.next=g.frame+5*ticks;return;
 }
 f.next=g.frame+15;
}
// A grounded strike stops at cover. High jump attacks can reach over it.
export function blocked(g,p,q){
 if(!g.field)return false;
 const dx=q.x-p.x,dz=q.z-p.z,dd=dx*dx+dz*dz;
 if(!dd)return false;
 return g.field.props.some(o=>{
  if(o.kind==='jet'||o.kind==='rail'||!open(o)||Math.max(p.h,q.h)>=o.h-.06)return false;
  const k=clamp(((o.x-p.x)*dx+(o.z-p.z)*dz)/dd,0,1);
  return Math.hypot(p.x+dx*k-o.x,p.z+dz*k-o.z)<o.r;
 });
}
export function crack(g,strikes){
 const f=g.field;if(!f)return;
 for(const [index,o] of f.props.entries()){
  if(o.kind!=='crate'||!o.hp)continue;
  for(const {i,skill,move} of strikes){
   const p=g.players[i];
   if(move===10||move===11||range(o,p)>(skill?.range??2.7)||p.h>1.55||blocked(g,p,o))continue;
   o.hp=Math.max(0,o.hp-((move===7||move===8||move<3)?1:2));o.hit=g.frame;
   if(!o.hp){
    const kind=cycle[(index+2+Math.floor(g.frame/(13*ticks))*2)%4];
    if(f.drops.length<3)f.drops.push({x:o.x,z:o.z,kind,ready:g.frame+7,until:g.frame+9*ticks});break;
   }
  }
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
export function collect(g){
 const f=g.field;if(!f)return;
 f.drops=f.drops.filter(d=>{
  if(g.frame<d.ready)return true;
  const near=g.players.filter(p=>p.lives&&Math.abs(p.h-(d.h||0))<.55&&!p.stun&&range(p,d)<.92&&
    (d.kind!=='heal'||p.damage>0)&&(d.kind!=='refund'||p.cool+p.petCool+p.tossCool+p.smashCool+p.dash>0)).sort((a,b)=>range(a,d)-range(b,d));
  if(!near.length||near.length>1&&range(near[1],d)-range(near[0],d)<.04)return true;
  grant(near[0],d.kind);return false;
 });
}
export function routeBot(g,p,goal,i){
 const f=g.field;
 if(!f)return {goal};
 if(!p.buff&&!p.stun){
  const limit=g.mode==='bags'||g.mode==='diamond'?2.9:4.2;
  const item=f.drops.filter(d=>range(p,d)<limit&&(d.kind!=='heal'||p.damage>18))
   .sort((a,b)=>range(p,a)-range(p,b))[0];
  if(item)goal=item;
 }
 const w=f.wave;
 const leap=w&&w.age>=-4&&p.crossed!==w.cycle&&(p.z-w.z)*w.direction>0&&(p.z-w.z)*w.direction<1.17;
 const across=blocked(g,p,goal);
 const box=f.props.find(o=>o.kind==='crate'&&o.hp&&range(o,p)<2.13);
 const climb=goal.h>p.h+.64&&range(p,goal)<2.78;
 return {goal,open:!!box&&(!across||(g.frame-(g.hunt?.at||0)+i)%45<30),
  jump:climb&&!p.jumpHeld&&p.vy<=.13||leap||across&&!box||f.props.some(o=>o.kind==='bumper'&&range(o,p)<1.56)};
}
