// Practice uses the same input packets and physics as private rooms. The
// bot profiles only decide which buttons to press. All medals are local.
import {hostile,wins} from './axo-pet-heists.mjs';
import {airborne,kitFor,precisionWindow} from './axo-pet-combat.mjs';
import {ticks} from './axo-pet-field.mjs';

export const rivals={
 rookie:['Rookie','Longer gaps between attacks. Learn the stage.'],
 match:['Rival','Full movesets, team tactics and counters.'],
 ace:['Ace','Rivals time finishers, punish openings and defend the edge.']
};
const stages={
 vault:[['Bank a gem','Land on the glowing safe with the diamond.','bags',1],
  ['Play a relay','Throw or catch a pass before it bounces.','relay',1]],
 rugfall:[['Land an air hit','Jump and use Attack beside a rival.','air',1],
  ['Knock out two rivals','Pressure them toward the missing tiles.','ko',2]],
 whale:[['Survive 12 seconds','Stay in the ring during your turn as the whale.','whale',12],
  ['Deal 100% damage','Use a heavy hit to interrupt the whale’s wave.','dealt',100]],
 climb:[['Hold gold for 4s','Stand alone on the lit platform.','hold',4],
  ['Claim two platforms','Follow the next marker as gold moves.','claims',2]],
 duel:[['Land a full combo','Hold Attack for three connected strikes.','combo',1],
  ['Hit a precision finish','Release after hit two. Tap Attack on gold.','precision',1]],
 ball:[['Score a goal','Last touch wins the point at either gate.','bags',1],
  ['Return a shot','Block a rival’s shot. Tap at contact for a fast return.','save',1]],
 wallet:[['Pass the wallet','Hit a rival while carrying the fuse.','pass',1],
  ['Pass with 3s left','Transfer the wallet in its last three seconds.','clutch',1]],
 diamond:[['Control the zone for 5s','Stand alone inside the moving diamond.','hold',5],
  ['Parry a hit','Tap Block as a rival strikes.','parries',1]],
 rug:[['Dodge a pull','Jump over a marked blast or dodge through it.','escape',1],
  ['Land a counter','Attack right after a parry or perfect dodge.','counter',1]],
 classic:[['Get a knockout','Launch someone beyond the edge.','ko',1],
  ['Connect an ultimate','Get in close before you use Ult.','ultimate',1]],
 bags:[['Collect three coins','Follow the gold pickup around the ring.','bags',3],
  ['Land a toss','Hit a rival with a projectile.','toss',1]]
};
export const goals=mode=>[...stages[mode],['Win the match','Finish first against moving opponents.','win',1]];
const key='axo-arcade-stars-v1';
export const starCount=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1);
export function progress(){
 let data={};
 try{data=JSON.parse(localStorage.getItem(key))||{};}catch{}
 const marks=Object.fromEntries(Object.keys(stages).map(k=>[k,Number.isInteger(data[k])?data[k]&7:0]));
 return {marks,total:Object.values(marks).reduce((sum,v)=>sum+starCount(v),0)};
}
export function loadRival(){
 try{
  const k=localStorage.getItem('axo-arena-rival');
  if(Object.hasOwn(rivals,k))return k;
 }catch{}
 return 'match';
}
export function setRival(k){
 if(!Object.hasOwn(rivals,k))return;
 try{localStorage.setItem('axo-arena-rival',k);}catch{}
}
export function newAttempt(mode,level){
 return {mode,level,goals:goals(mode),current:0,previous:progress().marks[mode],saved:false,
  eligible:Object.hasOwn(rivals,level),values:{},claimed:new Set(),clock:-1,flash:-100};
}
// Sample once per simulation tick, never during replay, rendering or room sync.
export function record(a,g,normal=true){
 if(!a||a.done||g.mode!==a.mode||g.frame<=a.clock)return;
 a.clock=g.frame;
 if(!normal)a.eligible=false;
 const p=g.players[0],v=a.values,w=g.sky?.wallet,b=g.sky?.ball,c=g.sky?.beacon;
 if(c?.owner===0&&!c.contested)a.claimed.add(c.pad);
 if(w&&a.carrying&&w.owner!=null&&w.owner!==0&&w.passed===g.frame&&w.burnAt!==g.frame&&
   g.impacts.some(e=>e.at===g.frame&&e.i===0&&e.j===w.owner&&e.kind==='hit')){
  v.pass=1;if(w.at-g.frame<=3*ticks)v.clutch=1;
 }
 a.carrying=w?.owner===0;
 if(b?.save?.by===0)v.save=1;
 const r=g.vault?.relay;
 if(r&&(r.from===0||r.to===0))v.relay=1;
 if(g.mode==='rug'&&g.event?.at===g.frame+1)a.rug=g.event;
 if(a.rug?.at===g.frame&&p.lives&&(p.h>.52||p.evade)&&Math.hypot(p.x-a.rug.x,p.z-a.rug.z)<a.rug.radius)v.escape=1;
 for(const e of g.impacts){
  if(e.kind!=='hit'||e.i!==0||e.at!==g.frame)continue;
  if(e.move===3||e.move===9)v.combo=1;
  if(e.precision)v.precision=1;
  if(e.move>=7&&e.move<=9)v.air=1;
  if(e.move===5)v.ultimate=1;
  if(e.move===10)v.counter=1;
  if(e.move===11)v.toss=1;
 }
 Object.assign(v,{bags:p.bags,ko:p.ko,parries:p.parries,claims:a.claimed.size,
  dealt:g.hunt?.dealt[0]??p.dealt,whale:Math.floor((g.hunt?.survival[0]||0)/ticks),
  hold:Math.floor(p.held/ticks),win:Number(g.over&&wins(g,0))});
 if(p.active>0){
  a.goals.forEach(([title,,stat,target],i)=>{
   if(!(v[stat]>=target)||(a.current&(1<<i)))return;
   a.current|=1<<i;a.flash=g.frame;a.title=title;
  });
 }
 if(!g.over)return;
 a.done=true;
 if(!a.eligible||!a.current)return;
 const {marks}=progress();
 a.previous=marks[g.mode];marks[g.mode]|=a.current;
 try{localStorage.setItem(key,JSON.stringify(marks));a.saved=true;}catch{}
}

export function challengeBot(g,i,base,level){
 if(level==='match')return base;
 const p=g.players[i],u={...base};
 if(!p?.lives||g.frame<0)return u;
 // Preserve team passes, saves and hazard movement at every difficulty.
 const ball=g.sky?.ball;
 if(level==='rookie'){
  const beat=(g.frame+i*21)%58;
  u.pet=u.pet&&beat<16;u.special=u.special&&beat<10;u.toss=u.toss&&beat<18;
  u.pulse=u.pulse&&(beat<26||p.chain>0||!!g.sky?.ball||g.sky?.wallet?.owner===i);
  if(!ball||beat>18)u.block=false;
  u.smash=u.smash&&beat<20;
  return u;
 }
 if(level!=='ace')return base;
 if(p.steerLeft)return {x:-Math.sign(p.vx),z:-Math.sign(p.vz)};
 if(p.stun||p.freeze||p.charge||p.cast||p.diving)return u;
 // Cover the path at the next contact rather than chasing the last touch.
 // An Ace still has to turn, spend guard and reach the ball to return it.
 if(ball&&!ball.wait){
  const dx=ball.x-p.x,dh=ball.h-(p.h+.86);
  const ballGap=Math.hypot(dx,dh);
  const arriving=ball.owner!=null&&ball.owner!==i&&dx*ball.vx<=0;
  if(arriving&&p.pulse<=13&&!airborne(p)&&p.guardHP>=18&&ballGap<2.8&&
     Math.hypot(dx+ball.vx*2,dh+ball.vy*2)<1.42)return {block:true};
  if(ballGap<2.1&&!p.pulse&&ball.owner!==i){
   const dash=Math.sign(dx)||Math.sign(p.aimX)||1;
   if(!p.cool&&Math.abs(ball.vx)<.07&&ballGap<1.04)return {special:true,x:dash};
   return {pulse:true,x:dash};
  }
  if(Math.abs(dx)>2.6&&!u.jump&&!u.block){
   u.toss=u.pet=u.smash=false;
   if(ballGap>4.5&&!p.dash&&Math.abs(p.x)<6.2&&dx*ball.vx>=0&&Math.abs(dh)<1)
    return {dash:true,x:Math.sign(dx)};
  }
  return u;
 }
 if(p.chain===2&&p.follow&&!p.buffer){
  // Let go between strikes. A readied finisher still needs a legal contact.
  u.pet=u.special=u.smash=u.toss=false;u.pulse=precisionWindow(p)||p.precisionTap===1;
  return u;
 }
 if(ball||g.vault?.carrier===i||g.sky?.wallet?.owner===i)return u;
 const distance=q=>Math.hypot(q.x-p.x,q.h-p.h,q.z-p.z);
 const target=g.players.filter(q=>q.lives&&hostile(p,q)).sort((a,b)=>distance(a)-distance(b))[0];
 if(!target)return u;
 const gap=distance(target),risk=!g.sky&&Math.hypot(p.x/g.stretch,p.z)>g.radius*.83;
 if(risk){
  const m=Math.hypot(p.x/g.stretch,p.z);
  u.x=-p.x/g.stretch/m;u.z=-p.z/m;
  if(airborne(p)&&p.vy<0&&p.h<1.3&&!p.dash)u.dash=true;
  return u;
 }
 if(p.counter&&gap<=kitFor(p).counter.range)return {pulse:true};
 if(!p.chain&&p.pulse<=13&&!airborne(p)&&!u.jump&&!u.dash){
  const tell=target.cast||target.charge;
  if(tell&&tell<=3&&gap<3.2&&p.guardHP>=40&&(!p.guardRest||p.blocking))return {block:true};
  if(target.chain&&target.opponent===i&&target.follow>0&&gap<2.5&&p.guardHP>43&&
     !p.guardRest&&21-target.pulse>=kitFor(target).gap-2)return {block:true};
  if(!p.pulse&&!target.inv&&gap<1.97&&!target.blocking)return {pulse:true};
  if(!target.inv&&target.stun>1&&gap<2.1)return {pulse:true};
  if(!target.inv&&target.blocking&&target.guardHP<38&&gap<2.35&&!p.smashCool)return {smash:true};
 }
 return u;
}
