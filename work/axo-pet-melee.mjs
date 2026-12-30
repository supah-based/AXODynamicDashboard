// Combat settles on the room clock. Input only contains button states. Never
// accept hit targets, form, damage, cooldowns or combo counters from clients.
import {throwGem,hostile} from './axo-pet-heists.mjs';
import {blocked,crack,hasShield,launchPower,ringLanding,spend} from './axo-pet-field.mjs';
import {skyLanding} from './axo-pet-sky.mjs';
import {kits,formOf,kitFor,formMove,canLink,linkGap,precisionWindow,readyToStrike,defense,stunt,airborne,stageOf} from './axo-pet-combat.mjs';
import {hitEffects,settleAbility} from './axo-pet-traits.mjs';

export function resetFight(p){
 Object.assign(p,{chain:0,pursuit:0,follow:0,opponent:-1,tossCool:0,smashCool:0,diving:false,petCool:0,cast:0,echo:0,freeze:0,
  airChain:false,blocking:false,guardHP:defense.max,guardRest:0,perfect:0,evade:0,
  calm:0,springJump:false,traitAt:-120,birthAt:-120,breakout:null,hodl:null,guardHeld:false,attackHeld:false,brace:0,techAt:-120,stuntTap:0,
  counter:0,countering:-1,swing:0,struckAt:-1,queued:0,buffer:0,hooked:false,guard:0,aimX:p.x>0?-1:1,aimZ:0,
  dashHeld:false,dodgeTap:null,fallUntil:-1,precisionTap:0,precisionAt:-120,steerLeft:0,steerAt:-120});
}
function clearChain(p){p.pursuit=0;p.chain=0;p.follow=0;p.opponent=-1;p.hooked=false;p.airChain=false;p.precisionTap=0;}
function aim(g,p,x,z){
 const nearby=g.players.filter(q=>hostile(p,q)&&q.lives).sort((a,b)=>
  Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 if(!x&&!z&&nearby.length){x=nearby[0].x-p.x;z=nearby[0].z-p.z;}
 const mag=Math.hypot(x,z);
 if(mag){p.aimX=x/mag;p.aimZ=z/mag;}
}
function windowFor(p,attacker){
 p.counter=defense.window;p.countering=attacker;
}
function lower(p){
 if(p.blocking)p.guardRest=Math.max(9,p.guardRest);
 p.blocking=false;p.perfect=0;
}
function defend(p){
 if(!p.blocking&&!p.guardRest)p.perfect=defense.parry;
 p.blocking=true;p.queued=p.buffer=0;clearChain(p);
 p.vx*=.56;p.vz*=.56;
 p.guardHP=Math.max(0,p.guardHP-1);
 if(!p.guardHP){lower(p);p.guardRest=24;}
}
// 1–3 are confirmed links. 4 is a pet skill, 5 a lineage ultimate, and
// 6 the second cut. 7–9 juggle, then spike. 10 is a targeted counter.
// Each link leaves a gap in which to jump, dodge, guard or interrupt.
export function actions(g,p,i,u,x,z,strikes,skill,recovery){
 const tapped=u.pulse&&!p.attackHeld;
 const timed=tapped&&precisionWindow(p);
 for(const key of ['dash','pulse','stun','inv','cool','burst','petCool','queued','pursuit','counter','perfect','guardRest','evade','tossCool','smashCool','drop'])if(p[key])p[key]--;
 const kit=kitFor(p),form=formOf(p.gear);
 if(!p.pulse)p.hooked=false;
 if(p.follow&&!--p.follow)clearChain(p);
 if(p.airChain&&!airborne(p))clearChain(p);
 const jump=p.jumpBuffer>0;
 p.attackHeld=!!u.pulse;
 const down=g.sky&&u.z>.5&&!p.downHeld;
 p.downHeld=!!(g.sky&&u.z>.5);
 if(p.stun){p.diving=false;lower(p);clearChain(p);p.stuntTap=p.queued=p.buffer=p.counter=0;p.fallUntil=-1;return;}
 // Accept the last lift/throw tap up to three ticks before recovery.
 // Refreshing the input cannot shorten the cooldown or create extra strikes.
 if(p.stuntTap)p.stuntTap-=Math.sign(p.stuntTap);
 if(u.smash&&!p.smashCool)p.stuntTap=4;
 else if(u.toss&&!p.tossCool)p.stuntTap=-4;
 if(!u.block&&!p.blocking&&!p.guardRest)p.guardHP=Math.min(defense.max,p.guardHP+2);
 function strike(move){
  p.pursuit=0;p.pulse=21;p.struckAt=g.frame;p.swing=move;p.stuntTap=p.queued=p.buffer=p.counter=0;
  strikes.push({i,move,skill:move===5?skill:formMove(kit,move),timed:p.precisionTap===1});
  p.precisionTap=0;
 }
 if(p.diving){
  if(!airborne(p)){p.diving=false;strike(13);}
  else p.vy=-.62;
  return;
 }
 if(p.charge){
  if(!--p.charge){
   p.burst=16;p.damage=Math.max(0,p.damage-(skill.heal||0));strike(5);
  }
  return;
 }
 if(p.cast){
  if(!--p.cast){
   p.guard=0;
   if(form===6)p.guardHP=Math.min(defense.max,p.guardHP+45);
   strike(4);
   if(kit.echo)p.echo=7;
  }
  return;
 }
 if(p.echo&&!--p.echo){strike(6);return;}
 const mag=Math.max(1,Math.hypot(x,z));
 if(x||z||u.toss&&!p.tossCool||u.smash&&!p.smashCool||u.pulse||u.jump||u.dash||u.block&&!p.blocking||u.pet&&!p.petCool||u.special&&!p.cool)p.active++;
 // A successful defense grants a single manual reply against its source.
 // The player can press attack without first releasing block.
 if(p.counter&&u.pulse){
  p.dodgeTap=null;
  lower(p);clearChain(p);p.inv=p.evade=0;
  strike(10);return;
 }
 // Flash loan spends only on a fresh press outside the invulnerable
 // portion of a dodge. Inside the normal grace window the free dash wins.
 const blink=p.dodgeTap&&p.buff==='blink'&&p.dash>3&&!p.evade;
 if(((u.dash||p.dodgeTap)&&!p.dash)||blink){
  if(blink)spend(p,g.frame);
  const dx=p.dodgeTap?.x??x;
  const axis=p.dodgeTap?.z??(g.sky&&Number.isFinite(u.z)?Math.max(-1,Math.min(1,u.z)):z);
  const dz=g.sky?0:axis;
  throwGem(g,p,dx);
  lower(p);clearChain(p);p.stuntTap=p.queued=p.buffer=p.echo=p.counter=0;
  p.dodgeTap=null;p.fallUntil=-1;
  p.dash=defense.cool;p.evade=defense.dodge;p.inv=Math.max(p.inv,p.evade);
  // Skyline players can spend one remaining air jump to angle up,
  // or dive at a platform. Diagonals share the same displacement budget.
  const vertical=g.sky&&airborne(p)&&Math.abs(axis)>.62&&(axis>0||p.airUsed<(p.buff==='moon'?2:1));
  const len=Math.max(1,Math.hypot(dx,vertical?axis:dz));
  p.vx=.52*dx/len;p.vz=.52*dz/len;
  if(vertical){
   p.jumpBuffer=p.ledge=0;
   if(axis<0)p.airUsed++;
   p.vy=-(axis>0?.49:p.buff==='moon'?.447:.377)*axis/len;
  }else if(airborne(p))p.vy*=.54;
  return;
 }
 if(p.evade)return;
 if(u.block&&!airborne(p)&&p.pulse<=13&&!p.echo&&(p.blocking||p.guardHP>=18)){
  p.stuntTap=0;defend(p);return;
 }
 lower(p);
 const grounded=p.h===0||p.deck>=0;
 const speed=(p.buff==='gas'?.0532:.038)*(g.sky?1.09:1);
 const driveX=x/mag*speed,driveZ=z/mag*speed;
 // Near the apex, keep a quick down tap until the descent starts. A held
 // direction cannot cause a second drop through the destination platform.
 if(down&&!grounded&&p.vy<=.16)p.fallUntil=g.frame+3;
 if(grounded||jump)p.fallUntil=-1;
 if(down&&p.deck>=0){
  p.ignore=p.deck;p.deck=-1;p.drop=6;p.vy=-.175;p.ledge=p.jumpBuffer=0;
 }else if(jump&&(grounded||p.ledge)){
  p.jumpBuffer=p.ledge=0;
  // A confirmed launcher opens one manual pursuit. Jump early to meet
  // the rising target. Horizontal direction remains under player control.
  p.vy=p.springJump?.52:p.pursuit?.46:p.buff==='moon'?.458:g.sky?.411:.34;p.springJump=false;
 }else if(jump&&p.airUsed<(p.buff==='moon'?2:1)){
  // Defer by a single tick on a definite landing. A pre-landing tap
  // becomes a full jump instead of needlessly spending the air recovery.
  // Falling off the stage or into a gap always allows immediate recovery.
  const nextX=p.x+p.vx+driveX;
  const planting=p.jumpBuffer>1&&p.vy<0&&!u.pulse&&!u.smash&&
   (g.sky?skyLanding(g,p,nextX):ringLanding(g,p,nextX,p.z+p.vz+driveZ));
  if(!planting){
   p.jumpBuffer=0;p.airUsed++;p.vy=p.buff==='moon'?.447:.377;
   p.vx=p.vx*.57+.12*x;p.vz=p.vz*.57+.12*z;
  }
 }else if(p.fallUntil>=g.frame&&!grounded&&p.vy<=.035){
  // Tap down after the apex for a quick landing. Holding it never
  // sends you through the next platform.
  p.vy=Math.min(p.vy,-.49);p.ledge=0;p.fallUntil=-1;
 }
 if(readyToStrike(p)&&p.stuntTap){
  clearChain(p);aim(g,p,x,z);p.buffer=p.queued=0;
  if(p.stuntTap>0){
   p.smashCool=stunt.smash;
   if(airborne(p)){p.diving=true;p.vy=-.62;p.vx*=.73;p.vz*=.73;}
   else strike(12);
  }else{
   p.tossCool=stunt.toss;strike(11);
  }
  p.stuntTap=0;return;
 }
 // Let a quick skill tap just before a link take priority over a held jab.
 if(p.buffer)p.buffer-=Math.sign(p.buffer);
 // One queued input per confirmed link. Long wind-downs on misses,
 // blocked strikes and finishers keep the normal four-tick grace.
 const age=21-p.pulse;
 const keep=canLink(p)||p.hooked?Math.max(5,linkGap(p)-age+1):5;
 const chasing=p.pursuit&&(airborne(p)||p.vy>0);
 if(u.special&&!p.cool)p.buffer=keep;
 else if(u.pet&&!p.petCool)p.buffer=-keep;
 // One ordinary tap often spans two snapshots. Only a new press
 // receives the full link window. Sustained attack still chains normally.
 if(tapped&&p.chain===2&&!p.precisionTap)p.precisionTap=timed?1:-1;
 if(u.pulse)p.queued=Math.max(p.queued,chasing?Math.max(5,10-age):tapped?keep:5);
 const available=readyToStrike(p);
 if(p.buffer>0&&available){
  clearChain(p);p.pulse=0;p.charge=skill.windup;p.cool=recovery;p.queued=p.buffer=0;
  aim(g,p,x,z);
  if(skill.shield)p.inv=Math.max(p.inv,skill.shield);
  if(p.species===1){p.vx=.44*x/mag;p.vz=.44*z/mag;}
 }else if(p.buffer<0&&available){
  clearChain(p);p.pulse=0;p.cast=kit.super.windup;p.petCool=kit.super.cool;p.queued=p.buffer=0;
  aim(g,p,x,z);
  if(form===5){
   // The tuck protects the start of the slide. The last three ticks
   // remain punishable and a poor line can still carry you off the edge.
   p.vx=.65*p.aimX;p.vz=.65*p.aimZ;p.inv=Math.max(p.inv,3);
  }else if(form===1){
   p.vx=.58*p.aimX;p.vz=.58*p.aimZ;p.inv=Math.max(p.inv,4);
  }else if(form===9){
   // A short, committed arc. Rivals can interrupt the approach, and
   // a second cast in midair cannot become another recovery jump.
   p.vx=.31*p.aimX;p.vz=.31*p.aimZ;
   if(grounded&&!p.vy)p.vy=.155;
  }else if(form===3){p.guard=1;p.vx*=.25;p.vz*=.25;}
 }else if(p.queued&&(available||chasing&&age>=9)){
  aim(g,p,x,z);p.hooked=false;
  const aerial=airborne(p)||p.vy>0;
  strike((aerial?6:0)+(canLink(p)?p.chain+1:1));
 }
 // Plant and turn on a deliberate reversal, preserving lateral motion.
 // Neither airborne steering nor an opponent's launch is shortened.
 if(grounded&&p.vy===0&&p.pulse<=13&&!p.charge&&!p.cast&&g.frame-p.hitAt>14&&Math.hypot(p.vx,p.vz)<.26){
  const opposite=Math.min(0,(p.vx*x+p.vz*z)/(mag*mag));
  p.vx-=opposite*x*.65;p.vz-=opposite*z*.65;
 }
 p.vx+=driveX;p.vz+=driveZ;
}
export function event(g,kind,i,j,move,damage=0,precision=false,shot){
 const p=g.players[i],q=g.players[j];
 const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)||1;
 if(kind==='hit'){p.hits++;p.dealt+=damage;}
 if(kind==='parry')q.parries++;
 if(kind==='tech')p.saves++;
 const e={id:++g.serial,at:g.frame,kind,i,j,move,damage,x:q.x,y:q.h,z:q.z,
  dx:dx/d,dz:dz/d};
 if(precision)e.precision=true;
 // Contact anchors precede the launch step and survive snapshot interpolation.
 if(move!==11&&(kind==='hit'||kind==='block'||kind==='break'||kind==='parry')){
  e.ax=p.x;e.ay=p.h;e.az=p.z;
 }else if(move===11&&shot){
  // A return shot can be travelling back toward the original attacker.
  e.sx=shot.x;e.sy=shot.h;e.sz=shot.z;e.shotDX=shot.dx;e.shotDZ=shot.dz;
 }
 g.impacts.push(e);
 if(g.impacts.length>16)g.impacts.shift();
 return e;
}
// A throw travels on the simulation clock, including after the caster
// moves away. A perfect block can return it. No client chooses a victim.
function projectiles(g,attacks){
 const ps=g.players;
 g.shots=g.shots.filter(s=>{
  if(s.until<g.frame||!ps[s.i].lives)return false;
  const prior={...s};
  const age=g.frame-s.born,kit=kits[s.form],spec=kit.toss;
  const speed=spec.speed+(s.form===1?Math.min(.38,age*.015):0);
  if(s.form===7&&age===18&&!s.bounces){s.dx*=-1;s.dz*=-1;s.returning=true;}
  s.x+=s.dx*speed;s.z+=s.dz*speed;
  if(s.form===2){
   s.h+=s.vy;s.vy-=.039;
   if(s.h<=.23){s.h=.23;s.vy=.312;}
  }
  if(s.form===4)s.h=s.base+.63*Math.sin(age*.374);
  if(s.form===5)s.h=Math.max(.31,s.base-age*.095);
  if(s.form===6)s.h=s.base-.46+.59*Math.abs(Math.sin(age*.224));
  if(s.form===8)s.h=Math.max(.24,s.base-age*age*.011);
  if(s.form===9){
   s.h+=s.vy;s.vy-=.052;
   if(s.h<=.24){s.h=.24;s.vy=.388;}
  }

  if(Math.abs(s.x)>12||Math.abs(s.z)>8||blocked(g,prior,s))return false;
  let index=-1,min=.877;
  for(let j=0;j<ps.length;j++){
   const q=ps[j];
   if(!hostile(g.players[s.i],q)||!q.lives||q.inv&&!q.evade||Math.abs(q.h+.83-s.h)>.92)continue;
   const d=Math.hypot(s.x-q.x,s.z-q.z);
   if(d<min){index=j;min=d;}
  }
  if(index<0)return true;
  const q=ps[index];
  if(q.blocking&&q.perfect&&s.bounces<2){
   q.perfect=0;event(g,'parry',s.i,index,11,0,false,s);
   s.dx*=-1;s.dz*=-1;s.i=index;s.bounces++;s.until=g.frame+spec.duration;
   return true;
  }
  attacks.push({i:s.i,j:index,dx:s.dx,dz:s.dz,move:11,skill:spec,boost:s.boost,d:min,shot:s});
  return false;
 });
}
export function resolveMelee(g,strikes){
 if(!strikes.length&&!g.shots.length)return;
 const ps=g.players,attacks=[],interrupted=new Set(),looted=new Set(),rebates=[];
 projectiles(g,attacks);
 // Resolve simultaneous attacks against the same positions and cover.
 for(const s of strikes){
  const {i}=s,p=ps[i];
  if(s.move===11){
   if(g.shots.length<10)g.shots.push({i,x:p.x,z:p.z,h:p.h+.86,form:formOf(p.gear),boost:launchPower(p),
    dx:p.aimX,dz:p.aimZ,base:p.h+.86,vy:formOf(p.gear)===9?.105:.244,born:g.frame,until:g.frame+s.skill.duration,bounces:0});
   continue;
  }
  const inRange=skill=>ps.map((q,j)=>({q,j,d:Math.hypot(q.x-p.x,q.z-p.z)}))
   .filter(({q,j,d})=>hostile(p,q)&&q.lives&&(!q.inv||q.evade)&&q.h<=p.h+(s.move===12?2.54:1)&&(s.move!==7||p.h<=q.h+1.62)&&(!g.sky||p.h-q.h<=1.56||s.move===9)&&d<skill.range&&!blocked(g,p,q))
   .sort((a,b)=>a.d-b.d||a.j-b.j);
  let targets=inRange(s.skill);
  const stage=stageOf(s.move);
  if(s.move===10)targets=targets.filter(t=>t.j===p.countering);
  if(stage===2||stage===3){
   // A stray hit on a new rival is always an opener.
   const locked=targets.find(t=>t.j===p.opponent);
   if(locked)targets=[locked];
   else{
    clearChain(p);s.move=p.swing=s.move>=7?7:1;s.skill=formMove(kitFor(p),s.move);targets=inRange(s.skill);
   }
  }
  const pull=s.skill.pose==='pull';
  if(stage||pull)targets=targets.slice(0,1);
  if(!targets.length){clearChain(p);event(g,'miss',i,i,s.move);continue;}
  const boost=launchPower(p);
  for(const {q,j,d} of targets){
   const dx=d?(q.x-p.x)/d:1,dz=d?(q.z-p.z)/d:0;
   attacks.push({...s,j,dx,dz,d,boost});
  }
 }
 crack(g,strikes);
 if(!attacks.length)return;
 // Simultaneous hits must all see the same pre-impact damage, even
 // when the first contact crosses a style threshold for the next one.
 const openingDamage=attacks.length>1?ps.map(p=>p.damage):null;
 const abilities=new Map();
 for(const {i,j,move,skill,dx,dz,d,boost,timed,shot} of attacks){
  const p=ps[i],q=ps[j],stage=stageOf(move),light=stage===1||stage===2;
  const air=move>=7&&move<=9;
  if(q.evade){
   if(move!==11)clearChain(p);event(g,'dodge',i,j,move,0,false,shot);
   if(q.evade>=3&&move!==10&&move!==11)windowFor(q,i);
   continue;
  }
  if(q.blocking){
   if(move!==11)clearChain(p);
   if(q.perfect&&move!==10&&move!==11){
    q.perfect=0;windowFor(q,i);
    p.stun=Math.max(p.stun,7);p.echo=0;
    event(g,'parry',i,j,move,0,false,shot);continue;
   }
   const cost=light?22:move===5?60:42;
   q.guardHP=Math.max(0,q.guardHP-cost);
   if(q.guardHP){
    q.vx+=dx*.085;q.vz+=dz*.085;
    event(g,'block',i,j,move,0,false,shot);continue;
   }
   lower(q);q.stun=17;q.guardRest=26;q.counter=0;
   event(g,'break',i,j,move,0,false,shot);continue;
  }
  if(q.guard||hasShield(q)){
   q.guard=0;if(move!==11)clearChain(p);event(g,'block',i,j,move,0,false,shot);continue;
  }
  // One steal per swipe. Cover, guard and dodge resolve first. Only the
  // remaining duration changes hands. No effect on XP, gear or wallets.
  if(move===4&&formOf(p.gear)===7&&q.buff&&q.left&&!looted.has(i)){
   looted.add(i);p.buff=p.notice=q.buff;p.left=q.left;p.flash=42;
   q.buff=q.notice=null;q.left=q.flash=0;
  }
  if(light){
   p.chain=stage;p.airChain=air;p.follow=air?15:24;p.opponent=j;
  }else if(move!==11){clearChain(p);if(move===12||move===4&&formOf(p.gear)===8)p.pursuit=14;}
  if(move!==11&&Math.hypot(dx,dz)>.01){p.aimX=dx;p.aimZ=dz;}
  // Let damage amplify launchers without making setup jabs impossible
  // to follow. The tongue stops pulling once opponents are toe-to-toe.
  const pull=skill.pose==='pull',echo=move===4&&!!kitFor(p).echo;
  if(pull)p.hooked=true;
  // Grade only a connecting third link. Blocks, trades that interrupt a
  // setup, and openers redirected onto another target earn no bonus.
  const precision=timed&&stage===3;
  const effect=hitEffects(p,q,move,!abilities.has(i),g.frame,openingDamage?.[j]);
  // Spend once after defenses. New charges settle only after trades, so
  // a simultaneous hit cannot consume a charge before it becomes visible.
  if(effect.breakout)p.breakout=null;
  if(effect.hodl)q.hodl=null;
  if(effect.birth!==null)abilities.set(i,{p,q,effect});
  const rawDamage=skill.hit+(precision?4:0)+effect.hit;
  const damage=Math.max(1,rawDamage);
  if(p.buff==='buyback'&&(stage===3||move===10))rebates.push({p,recovery:precision||move===10?48:36});
  if(precision)p.precisionAt=g.frame;
  const scale=(g.hunt&&q.side===1?.59:g.vault?.81:g.mode==='diamond'?.78:g.mode==='bags'?.9:1)*(q.buff==='whale'?.5:1);
  let force=light?skill.power+Math.min(.048,q.damage*.00065):
   echo?skill.power:Math.min(1.05,(skill.power+.005*q.damage)*(precision?1.12:1));
  if(boost>1&&light)force=Math.max(.31,force);
  const shove=(pull?-Math.min((Math.max(0,d-1.6))/7,.35):force*boost*scale)*effect.force;
  q.vx=q.vx*.19+dx*shove;q.vz=q.vz*.19+dz*shove;
  if(skill.launch)q.vy=skill.launch*(q.buff==='whale'?.64:1);
  if(air&&light){
   // Share the lift. The defender can still air-dodge during the link gap.
   // Shorten ascent at height so jump jets cannot create endless airtime.
   const lift=Math.min(skill.launch,Math.max(.055,.34-.112*p.h));
   p.vy=lift;q.vy=lift+(p.h-q.h)*.14;
   p.vx*=.48;p.vz*=.48;
  }else if(move===9)p.vy=-.235;
  if(light){
   // A planted foot (or an aerial push) carries the swing through the
   // target. No homing, range inflation or follow-up after the initial step.
   const along=p.vx*dx+p.vz*dz;
   const pace=boost>1?.116:Math.min(.267,shove*1.48+.014);
   const step=Math.max(0,pace-Math.abs(along));
   p.vx+=dx*step;p.vz+=dz*step;
  }
  if(move===10){p.vx+=dx*.18;p.vz+=dz*.18;}
  if(q.charge){q.charge=0;q.cool=60;}
  if(q.cast){q.cast=0;q.petCool=34;}
  q.diving=false;q.echo=0;q.brace=q.stuntTap=q.queued=q.buffer=q.counter=0;
  q.dodgeTap=null;q.fallUntil=-1;
  q.stun=Math.max(q.stun,skill.stun??(light||echo?4:pull?6:8));
  q.last=i;q.hitAt=g.frame;q.damage+=damage;q.inv=light||echo?6:9;
  // Jabs, grabs and the manual lift retain their established follow-ups.
  q.steerLeft=!light&&!echo&&!pull&&move!==12&&shove>=.27?4:0;
  // Give the victim one physics step to show the impact silhouette, then
  // pause only these two fighters. Hazards and other players keep moving.
  const freeze=light||echo?0:stage===3||move===5||move===10?2:1;
  if(move!==11)p.freeze=Math.max(p.freeze,freeze);q.freeze=Math.max(q.freeze,freeze);
  interrupted.add(j);
  const contact=event(g,'hit',i,j,move,damage,precision,shot);
  if(effect.birth!==null)contact.birth=effect.birth;
  if(effect.edge)contact.edge=effect.edge;
  if(effect.passiveEdge)contact.passiveEdge=effect.passiveEdge;
  if(effect.style)contact.style=effect.style;
  if(pull)contact.pull=true;
  if(effect.breakout)contact.breakout=effect.breakout;
  // Only report the amount actually absorbed above the one-damage floor.
  if(effect.hodl)contact.hodl=Math.max(0,effect.hodl+rawDamage-damage);
  if(effect.gear)contact.gear=effect.gear;
 }
 // On a trade, guard/dash recovery precedes drain/freeze for either seat.
 if(abilities.size){
  const pending=[...abilities.values()].sort((a,b)=>a.effect.birth-b.effect.birth);
  for(const {p,q,effect} of pending)settleAbility(p,q,effect,g.frame);
 }
 // Trades interrupt both chains independent of seat order.
 for(const j of interrupted)clearChain(ps[j]);
 // Settle after all simultaneous damage. Only a connected finisher or
 // counter can redeem Buyback, never a miss, block, dodge or broken link.
 for(const {p,recovery} of rebates){
  if(p.buff!=='buyback'||!p.damage)continue;
  const amount=Math.min(p.damage,recovery);
  p.damage-=amount;spend(p,g.frame,amount);
 }
}
