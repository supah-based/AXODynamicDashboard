// Combat settles on the room clock. Input only contains button states. Never
// accept hit targets, form, damage, cooldowns or combo counters from clients.
import {blocked,crack,hasShield,launchPower} from './axo-pet-field.mjs';
import {formOf,kitFor,formMove,canLink,readyToStrike} from './axo-pet-combat.mjs';

export function resetFight(p){
 Object.assign(p,{chain:0,follow:0,opponent:-1,petCool:0,cast:0,echo:0,freeze:0,
  swing:0,struckAt:-1,queued:0,buffer:0,hooked:false,guard:0,aimX:p.x>0?-1:1,aimZ:0});
}
function clearChain(p){p.chain=0;p.follow=0;p.opponent=-1;p.hooked=false;}
function aim(g,p,x,z){
 const nearby=g.players.filter(q=>q!==p&&q.lives).sort((a,b)=>
  Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 if(!x&&!z&&nearby.length){x=nearby[0].x-p.x;z=nearby[0].z-p.z;}
 const mag=Math.hypot(x,z);
 if(mag){p.aimX=x/mag;p.aimZ=z/mag;}
}
// 1–3 are confirmed links. 4 is a pet skill, 5 a lineage ultimate, and
// 6 the second, separately dodgeable cut. The opponent gets a gap before
// each link in which to jump, dash out, guard or interrupt.
export function actions(g,p,i,u,x,z,strikes,skill,recovery){
 for(const key of ['dash','pulse','stun','inv','cool','burst','petCool','queued'])if(p[key])p[key]--;
 const kit=kitFor(p),form=formOf(p.gear);
 if(!p.pulse)p.hooked=false;
 if(p.follow&&!--p.follow)clearChain(p);
 if(p.stun){clearChain(p);p.queued=p.buffer=0;return;}
 function strike(move){
  p.pulse=21;p.struckAt=g.frame;p.swing=move;p.queued=p.buffer=0;
  strikes.push({i,move,skill:move===5?skill:formMove(kit,move)});
 }
 if(p.charge){
  if(!--p.charge){
   p.burst=16;p.damage=Math.max(0,p.damage-(skill.heal||0));strike(5);
  }
  return;
 }
 if(p.cast){
  if(!--p.cast){
   p.guard=0;strike(4);
   if(kit.echo)p.echo=7;
  }
  return;
 }
 if(p.echo&&!--p.echo){strike(6);return;}
 const mag=Math.max(1,Math.hypot(x,z));
 if(x||z||u.pulse||u.jump||u.dash||u.pet&&!p.petCool||u.special&&!p.cool)p.active++;
 if(u.jump&&(p.h===0||p.deck>=0))p.vy=.34;
 // Let a quick skill tap just before a link take priority over a held jab.
 if(p.buffer)p.buffer-=Math.sign(p.buffer);
 if(u.special&&!p.cool)p.buffer=5;
 else if(u.pet&&!p.petCool)p.buffer=-5;
 if(u.pulse)p.queued=5;
 const available=readyToStrike(p);
 if(p.buffer>0&&available){
  clearChain(p);p.charge=skill.windup;p.cool=recovery;p.queued=p.buffer=0;
  if(skill.shield)p.inv=Math.max(p.inv,skill.shield);
  if(p.species===1){p.vx=.44*x/mag;p.vz=.44*z/mag;}
 }else if(p.buffer<0&&available){
  clearChain(p);p.cast=kit.super.windup;p.petCool=kit.super.cool;p.queued=p.buffer=0;
  aim(g,p,x,z);
  if(form===1){
   p.vx=.58*p.aimX;p.vz=.58*p.aimZ;p.inv=Math.max(p.inv,5);
  }else if(form===3){p.guard=1;p.vx*=.25;p.vz*=.25;}
 }else if(u.dash&&!p.dash&&(x||z)){
  p.vx=.52*x/mag;p.vz=.52*z/mag;p.dash=60;p.inv=Math.max(p.inv,7);
 }else if(p.queued&&available){
  aim(g,p,x,z);p.hooked=false;
  strike(canLink(p)?p.chain+1:1);
 }
 const speed=p.buff==='gas'?.0532:.038;
 p.vx+=x/mag*speed;p.vz+=z/mag*speed;
}
export function event(g,kind,i,j,move,damage=0){
 const p=g.players[i],q=g.players[j];
 const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)||1;
 const e={id:++g.serial,at:g.frame,kind,i,j,move,damage,x:q.x,y:q.h,z:q.z,
  dx:dx/d,dz:dz/d};
 g.impacts.push(e);
 if(g.impacts.length>16)g.impacts.shift();
}
export function resolveMelee(g,strikes){
 const ps=g.players,attacks=[],interrupted=new Set();
 // Resolve simultaneous attacks against the same positions and cover.
 for(const s of strikes){
  const {i}=s,p=ps[i];
  const inRange=skill=>ps.map((q,j)=>({q,j,d:Math.hypot(q.x-p.x,q.z-p.z)}))
   .filter(({q,j,d})=>j!==i&&q.lives&&!q.inv&&q.h<=p.h+1&&d<skill.range&&!blocked(g,p,q))
   .sort((a,b)=>a.d-b.d||a.j-b.j);
  let targets=inRange(s.skill);
  if(s.move===2||s.move===3){
   // A stray hit on a new rival is always an opener.
   const locked=targets.find(t=>t.j===p.opponent);
   if(locked)targets=[locked];
   else{
    clearChain(p);s.move=p.swing=1;s.skill=kitFor(p).combo[0];targets=inRange(s.skill);
   }
  }
  const pull=s.skill.pose==='pull';
  if(s.move<=3||pull)targets=targets.slice(0,1);
  if(!targets.length){clearChain(p);event(g,'miss',i,i,s.move);continue;}
  const boost=launchPower(p);
  for(const {q,j,d} of targets){
   const dx=d?(q.x-p.x)/d:1,dz=d?(q.z-p.z)/d:0;
   attacks.push({...s,j,dx,dz,d,boost});
  }
 }
 crack(g,strikes);
 for(const {i,j,move,skill,dx,dz,d,boost} of attacks){
  const p=ps[i],q=ps[j],light=move<3;
  if(q.guard||hasShield(q)){
   q.guard=0;clearChain(p);event(g,'block',i,j,move);continue;
  }
  if(light){
   p.chain=move;p.follow=24;p.opponent=j;
   // A small step carries the attacker into the second and third strikes.
   p.vx+=dx*.116;p.vz+=dz*.116;
  }else clearChain(p);
  if(Math.abs(dx)>.01){p.aimX=dx;p.aimZ=dz;}
  // Let damage amplify launchers without making setup jabs impossible
  // to follow. The tongue stops pulling once opponents are toe-to-toe.
  const pull=skill.pose==='pull',echo=move===4&&!!kitFor(p).echo;
  if(pull)p.hooked=true;
  const scale=g.mode==='diamond'?.78:g.mode==='bags'?.9:1;
  let force=light?skill.power+Math.min(.048,q.damage*.00065):
   echo?skill.power:Math.min(1.05,skill.power+.005*q.damage);
  if(boost>1&&light)force=Math.max(.31,force);
  const shove=pull?-Math.min((Math.max(0,d-1.6))/7,.35):force*boost*scale;
  q.vx=q.vx*.19+dx*shove;q.vz=q.vz*.19+dz*shove;
  if(skill.launch)q.vy=skill.launch;
  if(q.charge){q.charge=0;q.cool=60;}
  if(q.cast){q.cast=0;q.petCool=34;}
  q.echo=0;q.queued=q.buffer=0;
  q.stun=Math.max(q.stun,skill.stun??(light||echo?4:pull?6:8));
  q.last=i;q.hitAt=g.frame;q.damage+=skill.hit;q.inv=light||echo?6:9;
  // Give the victim one physics step to show the impact silhouette, then
  // pause only these two fighters. Hazards and other players keep moving.
  const freeze=light||echo?0:move===3||move===5?2:1;
  p.freeze=Math.max(p.freeze,freeze);q.freeze=Math.max(q.freeze,freeze);
  interrupted.add(j);
  event(g,'hit',i,j,move,skill.hit);
 }
 // Trades interrupt both chains independent of seat order.
 for(const j of interrupted)clearChain(ps[j]);
}
