// Community arcade • the server and practice share a 30 Hz clock and a shrinking ring.
import {ticks,ringRadius,buildField,resetExtras,fieldTick,contacts,collect,sweep,hasShield,routeBot,blocked} from './axo-pet-field.mjs';
import {resetFight,actions,resolveMelee,event} from './axo-pet-melee.mjs';
import {kitFor,airborne,formOf} from './axo-pet-combat.mjs';
import {buildSky,skyModes,skyWidth,skyTick,objectives,floorEvent,land,lineUp,resetWallet,skyCPU,ballGoal,beaconGoal} from './axo-pet-sky.mjs';
import {birthTraits,traits,tickTraits} from './axo-pet-traits.mjs';
import {validRoll} from './axo-pet-genetics.mjs';
import {hostile,startHeist,dropGem,rugTick,finishHeist,hole,floorSlot,segments} from './axo-pet-heists.mjs';
import {recordFinish} from './axo-pet-finish.mjs';
export {ticks,ringRadius,powers,terrain} from './axo-pet-field.mjs';
export const bagGoal=7;
// All six techniques are available to every fighter. Timing is in ticks.
export const recovery=8*ticks;
export const techniques=[
 {windup:10,range:3.92,power:.34,hit:18,text:'Push a wide wave across the reef.'},
 {windup:6,range:2.52,power:.47,hit:24,text:'Rush in your movement direction and kick.'},
 {windup:12,range:3.14,power:.32,hit:20,launch:.25,text:'Launch nearby foes into the air.'},
 {windup:8,range:2.86,power:.37,hit:22,shield:13,text:'Phase through incoming hits and slash.'},
 {windup:9,range:3.04,power:.32,hit:16,heal:22,text:'Clear 22% damage and push foes back.'},
 {windup:9,range:3.18,power:.29,hit:25,stun:13,text:'Stun enemies with a crescent sweep.'}
];
export const cheers=['GM!','HODL!','WAGMI!','GG!'];
export const holdGoal=12*ticks;
export const modes={
 ...skyModes,
 whale:{name:'Whale Hunt',min:4,venue:'tank',goal:'Survive as the whale for up to 25 seconds. Each pet gets one turn. Most time wins, then damage dealt.',tip:'Three hunters versus one whale. Jump the liquidation wave or interrupt its charge with a heavy hit. Hunters respawn.'},
 duel:{name:'1v1 Duel',goal:'Face one rival. Win by knockouts or lead on lives at the bell.',venue:'launch',capacity:2},
 diamond:{name:'Diamond Hands',lives:4,goal:'Hold the moving diamond alone for 12 seconds total. Contested time is frozen.',venue:'tank'},
 classic:{name:'Free for all',venue:'reef',goal:'Two lives. Knock everyone else off the shrinking reef.'},
 rug:{name:'Rug Pull',venue:'launch',goal:'Jump or dash out of the red circle before it blows. Last one standing wins.'},
 bags:{name:'Bag Rush',lives:4,venue:'tank',goal:'First to 7 coins or last standing wins. Most coins wins at the bell.'}
};
export const modeOf=value=>typeof value==='string'&&Object.hasOwn(modes,value)?value:'classic';
export const capacity=mode=>modes[modeOf(mode)].capacity||4;
export const venues={whale:'Bank of Atlantis',reef:'Tidefall',launch:'Launchpad 404',tank:'Whale Tank'};
const distance=(g,p)=>Math.hypot(p.x/g.stretch,p.z);
export const clamp=(n,max=1)=>Number.isFinite(n)?Math.min(max,Math.max(-max,n)):0;
export function fighter(species,gear={},level=1,trait,passive,styleRoll){
 level=Number.isSafeInteger(level)?Math.min(20,Math.max(1,level)):1;
 return {species,gear,level,
  trait:Number.isInteger(trait)&&birthTraits[trait]?trait:null,
  passive:Number.isInteger(passive)&&traits[passive]?passive:null,
  styleRoll:validRoll(styleRoll)?styleRoll:null,
  hits:0,dealt:0,parries:0,saves:0,x:0,z:0,vx:0,vz:0,h:0,vy:0,damage:0,lives:2,held:0,bags:0,ko:0,guard:0,pulse:0,charge:0,cool:0,burst:0,dash:0,inv:0,stun:0,last:-1,hitAt:-1000,active:0};
}
function spawn(p,i,n,stretch){
 resetExtras(p);
 const angle=Math.PI*2*i/n+Math.PI;
 Object.assign(p,{x:Math.cos(angle)*2.8*stretch,z:Math.sin(angle)*2.8,vx:0,vz:0,h:0,vy:0,damage:0,inv:30,last:-1,stun:0,guard:0,dash:0,pulse:0,charge:0,burst:0});
 resetFight(p);
}
export function reef(players,mode='classic',arcade=true){
 mode=modeOf(mode);
 if(players.length>capacity(mode))throw Error('Room capacity exceeded.');
 const stretch=mode==='duel'?1.18:mode==='whale'?1.38:1.55;
 players.forEach((p,i)=>{p.hits=p.dealt=p.parries=p.saves=0;p.lives=modes[mode].lives||2;spawn(p,i,players.length,stretch);});
 const g={players,mode,stretch,shots:[],event:null,next:0,frame:-90,radius:mode==='whale'?7.84:ringRadius,over:false,winner:null,impacts:[],serial:0};
 startHeist(g);
 if(skyModes[mode]){
  buildSky(g,arcade);players.forEach((p,i)=>lineUp(g,p,i));
 }
 if(arcade)buildField(g,modes[mode].venue);
 return g;
}
// A charged bot still has to press the same buttons as a player. Keep a
// confirmed chain going for Buyback. With Flash loan, spend the ordinary
// dodge to close space, leaving the bonus available to escape or follow.
function playCharge(g,p,q,u){
 if(p.buff==='buyback'&&p.damage&&(p.chain||p.counter)&&!u.block&&!u.dash){
  return {...u,pulse:true,special:false,pet:false,smash:false,toss:false};
 }
 if(p.buff!=='blink'||g.vault&&g.players[g.vault.carrier]===p)return u;
 if(p.dashHeld&&p.dash>3)return {...u,dash:false};
 if(p.stun||p.freeze||p.diving||p.charge||p.cast||p.evade||p.chain||p.counter||u.dash||u.block||u.jump)return u;
 const dx=q.x-p.x,dz=q.z-p.z,gap=Math.hypot(dx,dz);
 if(gap<3.2||gap>6.5||Math.abs(p.h-q.h)>.92||dx*(u.x||0)+dz*(u.z||0)<.59*gap)return u;
 const x=dx/gap,z=dz/gap;
 // Project the whole slide before dashing. Hold a beacon and never
 // choose the boost into a wall, a gate, or over the edge of the ring.
 if(g.sky){
  const end=p.x+2.6*x,tile=g.rugs?.[floorSlot(end,skyWidth)];
  if(p.deck===g.sky.beacon?.pad||Math.abs(end)>skyWidth-1||tile?.returnAt>g.frame)return u;
 }else if(Math.hypot((p.x+2.6*x)/g.stretch,p.z+2.6*z)>g.radius-.87||blocked(g,p,q))return u;
 return {...u,x,z,dash:true};
}
export function cpu(game,i){
 const p=game.players[i],targets=game.players.filter(x=>hostile(p,x)&&x.lives);
 targets.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 const q=targets[0];if(!q)return {};
 if(game.sky){
  const rival=targets.sort((a,b)=>Math.hypot(a.x-p.x,a.h-p.h)-Math.hypot(b.x-p.x,b.h-p.h))[0];
  return playCharge(game,p,rival,skyCPU(game,i,rival));
 }
 const e=game.event,collect=(game.mode==='bags'||game.mode==='diamond')&&e;
 const leap=game.hunt?.wave&&i!==game.hunt.turn&&game.hunt.wave.at-game.frame<6&&game.hunt.wave.at>=game.frame||game.mode==='rug'&&e&&e.at-game.frame<6+i&&Math.hypot(p.x-e.x,p.z-e.z)<e.radius;
 const clock=game.frame-(game.hunt?.at||0),role=game.hunt?(i+game.players.length-game.hunt.turn)%game.players.length:i;
 const route=routeBot(game,p,collect||q,role),target=route.goal;
 const x=target.x-p.x,z=target.z-p.z,d=Math.hypot(x,z)||1,theta=clock*.06+role;
 const gap=Math.hypot(q.x-p.x,q.z-p.z);
 const slide=formOf(p.gear)===5&&gap>2.42&&gap<4.64&&Math.abs(q.h-p.h)<.94;
 const close=gap<2.1,danger=distance(game,p)>game.radius*.75;
 // Read a visible wind-up, occasionally cover a second hit, and spend a
 // successful defense on a response. Bots do not read player inputs.
 const swing=q.cast||q.charge,near=gap<3.05;
 const threat=near&&(swing&&swing<=4||q.chain&&q.opponent===i&&q.pulse<17);
 const answer=p.counter&&near;
 const defend=threat&&Math.sin(theta*.51+role)>.4&&!answer;
 const dodge=defend&&(airborne(p)||p.guardHP<33||Math.cos(theta)>.71);
 return playCharge(game,p,q,{x:danger?-p.x:x/d*.8+Math.cos(theta)*.4,z:danger?-p.z:z/d*.8+Math.sin(theta)*.4,
  toss:!near&&!slide&&clock>40&&Math.sin(theta*1.53)>.91,smash:near&&!p.chain&&clock>26&&(airborne(p)||q.h>p.h+.65)&&Math.sin(theta*1.8)>.2,
  block:defend&&!dodge,pet:!p.petCool&&!p.chain&&clock>42+role*9&&(slide||gap<kitFor(p).super.range-.23&&Math.cos(theta)<-.48),
  special:close&&!p.cool&&clock>66+role*13&&Math.cos(theta)>.74,pulse:answer||route.open||p.chain>0||close&&Math.sin(theta)>.1,dash:dodge||danger&&p.damage>0,jump:route.jump||!!leap||!collect&&close&&!p.chain&&Math.sin(theta*1.6)>.72});
}
// Events use simulation frames only. The room host selects a rule set,
// never a target, a position, a pickup or a result.
function telegraph(g){
 if(g.mode==='diamond'){
  const angle=g.frame*.017;
  g.event={x:Math.sin(angle)*g.radius*g.stretch*.46,z:Math.sin(angle*.78)*g.radius*.48,radius:2.08,owner:null};
  return;
 }
 if(g.event||g.frame<g.next)return;
 if(g.mode==='bags'){
  const angle=g.frame*2.39996,rad=g.frame?g.radius*(.32+.25*(1+Math.sin(g.frame))):0;
  for(let n=0;n<16;n++){
   const k=angle+n*2.39996;
   const candidate={x:g.stretch*rad*Math.cos(k),z:rad*Math.sin(k)};
   if(g.field?.props.some(o=>o.hp!==0&&Math.hypot(candidate.x-o.x,candidate.z-o.z)<o.r+.71))continue;
   g.event=candidate;break;
  }
  g.event??={x:0,z:0};
 }else if(g.mode==='rug'&&g.frame>=30){
  const live=g.players.filter(p=>p.lives);
  if(!live.length)return;
  const {x,z}=live[Math.floor(g.frame/120)%live.length];
  g.event={x,z,radius:2.45,at:g.frame+48};
 }
}
function resolveEvent(g){
 const e=g.event;
 if(!e)return;
 if(g.mode==='diamond'){
  const inside=g.players.flatMap((p,i)=>p.lives&&p.h<.58&&Math.hypot(p.x-e.x,p.z-e.z)<e.radius?[i]:[]);
  if(inside.length===1){e.owner=inside[0];g.players[e.owner].held++;}
  else e.contested=inside.length>1;
 }else if(g.mode==='bags'){
  let closest,range=.86;
  for(const p of g.players){
   if(!p.lives||p.h>.68||p.stun)continue;
   const d=Math.hypot(p.x-e.x,p.z-e.z);
   if(d<range){closest=p;range=d;}
   else if(d===range)closest=null; // A contested coin stays in play.
  }
  if(!closest)return;
  closest.bags++;g.event=null;g.next=g.frame+21;
 }else if(g.mode==='rug'&&g.frame>=e.at){
  for(const p of g.players){
   if(!p.lives||p.h>.52||p.inv)continue;
   const dx=p.x-e.x,dz=p.z-e.z,r=Math.hypot(dx,dz);
   if(r>e.radius||hasShield(p))continue;
   const angle=Math.atan2(r?dz:p.z,r?dx:p.x);
   const shove=.31+.0035*p.damage;
   p.vx+=Math.cos(angle)*shove;p.vz+=Math.sin(angle)*shove;
   p.vy=.204;p.damage+=16;p.hitAt=g.frame;p.inv=10;p.stun=6;p.last=-1;
  }
  g.event=null;g.next=g.frame+72;
 }
}
// One choice during hit-stop or the first four moving ticks of a heavy
// launch. Lean against the impulse to shorten it, or across it to bend
// the arc. Never add speed, reverse direction, erase stun or change lift.
function steerLaunch(p,x,z,frame){
 if(!p.stun||p.last<0){p.steerLeft=0;return;}
 if(!p.freeze)p.steerLeft--;
 const speed=Math.hypot(p.vx,p.vz),stick=Math.hypot(x,z);
 if(stick<.32||speed<.1)return;
 const scale=speed*Math.max(1,stick);
 const brake=Math.max(0,-(x*p.vx+z*p.vz)/scale);
 const angle=(z*p.vx-x*p.vz)/scale*.27;
 if(brake<.02&&Math.abs(angle)<.02)return;
 const c=Math.cos(angle)*(1-.16*brake),s=Math.sin(angle)*(1-.16*brake);
 const vx=p.vx;
 p.vx=vx*c-p.vz*s;p.vz=vx*s+p.vz*c;
 p.steerLeft=0;p.steerAt=frame;
}
export function advance(g,inputs){
 if(g.over||++g.frame<0)return;
 const ps=g.players;
 if(g.sky)skyTick(g);
 else if(!g.hunt)g.radius=ringRadius-Math.max(0,g.frame-45*ticks)/(45*ticks)*(ringRadius-3.4);
 telegraph(g);fieldTick(g);
 g.impacts=g.impacts.filter(e=>g.frame-e.at<14);
 const strikes=[],paused=new Set();
 for(const [i,p] of ps.entries()){
  if(!p.lives)continue;
  const u=inputs[i]||{};
  const x=clamp(u.x),z=g.sky?0:clamp(u.z);
  if(p.steerLeft)steerLaunch(p,x,z,g.frame);
  // Breakfall is a fresh guard tap on descent after a launch. Banking
  // block before the hit or holding it throughout flight never qualifies.
  if(p.brace&&!p.freeze)p.brace--;
  if(u.block&&!p.guardHeld&&airborne(p)&&p.vy<-.04&&g.frame-p.hitAt<25&&p.guardHP>=22&&!p.guardRest)p.brace=4;
  p.guardHeld=!!u.block;
  // Cache a rising edge even during hit-stop. One tap can buy only one jump.
  if(u.jump&&!p.jumpHeld)p.jumpBuffer=4;
  else if(p.jumpBuffer&&!p.freeze)p.jumpBuffer--;
  p.jumpHeld=!!u.jump;
  // A tap during the last three locked ticks may dodge on the next
  // legal frame. Remember its direction even after the stick re-centres.
  if(p.dodgeTap&&g.frame>p.dodgeTap.until)p.dodgeTap=null;
  if(u.dash&&!p.dashHeld&&p.stun<=4&&(p.dash<=4||p.buff==='blink'&&p.evade<=4)&&!p.diving&&!p.cast&&!p.charge){
   p.dodgeTap={x:clamp(u.x),z:clamp(u.z),until:g.frame+3};
  }
  p.dashHeld=!!u.dash;
  if(p.freeze){
   if(p.pursuit&&p.jumpBuffer&&u.pulse)p.queued=10;
   paused.add(p);p.freeze--;continue;
  }
  actions(g,p,i,u,x,z,strikes,techniques[p.species],recovery);
 }
 resolveMelee(g,strikes);tickTraits(g);
 if(g.rugs)rugTick(g,skyWidth);
 function eliminate(i,burn=false){
  const p=ps[i];
  const attacker=!burn&&p.last>=0&&g.frame-p.hitAt<65?p.last:i;
  if(attacker!==i)ps[attacker].ko++;
  event(g,'out',attacker,i,0);
  p.breakout=p.hodl=null;
  resetWallet(g,i);g.shots=g.shots.filter(s=>s.i!==i);
  dropGem(g,i);
  if(g.hunt?.turn===i)p.lives=0;
  else if(!g.hunt&&!g.vault)p.lives--;
  if(p.lives){
   spawn(p,g.hunt?(i+ps.length-g.hunt.turn)%ps.length:i,ps.length,g.stretch);
   if(g.sky)lineUp(g,p,i);
   if(g.rugs){
    const safe=g.rugs.map((tile,k)=>({tile,x:skyWidth*((2*k+1)/segments-1)}))
     .filter(({tile})=>tile.returnAt<=g.frame).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x));
    if(safe.length)p.x=safe[0].x;
   }
  }
 }
 for(const [i,p] of ps.entries()){
  if(!p.lives)continue;
  if(paused.has(p))continue;
  const before=p.h,wasOnDeck=p.deck>=0;
  p.h=Math.max(0,p.h+p.vy);p.vy=p.h?p.vy-.044:0;
  p.x+=p.vx;p.z+=p.vz;
  const drag=p.stun ? .94 : .80;p.vx*=drag;p.vz*=drag;
  if(g.sky){
   p.z=p.vz=0;land(g,p,before);
   const gap=g.rugs&&hole(g.rugs[floorSlot(p.x,skyWidth)],g.frame);
   if(!p.h&&(gap||Math.abs(p.x)>skyWidth+.18)||Math.abs(p.x)>skyWidth+3.1)eliminate(i);
  }else{
   contacts(g,p,before);
   if(distance(g,p)>g.radius+.18&&p.h===0)eliminate(i);
  }
  // Let a neutral landing plant the feet. Preserve intentional run-outs,
  // enemy launches, slides, dodges and the existing breakfall timing.
  if(before>p.h&&!wasOnDeck&&(!p.h||p.deck>=0)&&!p.vy&&!p.stun&&!p.diving&&
     !p.evade&&!p.cast&&!p.charge&&g.frame-p.hitAt>14&&Math.hypot(p.vx,p.vz)<.26&&
     !inputs[i]?.x&&!inputs[i]?.z){p.vx*=.55;p.vz*=.55;}
  // Resolve only after legal collision / elimination. Never rescue a ring
  // out, removed rug or an intentional dive. No damage or stock is restored.
  if(p.lives&&p.brace&&before>p.h&&(!p.h||p.deck>=0)&&!p.diving&&!p.evade&&!p.cast&&!p.charge&&p.guardHP>=22){
   p.brace=0;p.stun=0;p.steerLeft=0;p.guardHP-=22;p.guardRest=14;p.inv=Math.max(p.inv,5);
   p.techAt=g.frame;p.vx*=.18;p.vz*=.18;
   event(g,'tech',i,i,0);
  }
  // Walking off a moving platform is distinct from being launched or
  // choosing to drop. The short grace period preserves the air jump.
  if(wasOnDeck&&p.deck<0&&p.h>0&&p.vy<=0&&!p.stun&&!p.diving)p.ledge=3;
  else if(p.deck>=0||!p.h||p.stun)p.ledge=0;
  else if(p.ledge)p.ledge--;
 }
 // Keep rivals distinct at ground level. Jumping clears a close cluster.
 for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){
  const p=ps[i],q=ps[j];if(!p.lives||!q.lives||Math.abs(p.h-q.h)>.72)continue;
  const dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz);
  if(dist>=1.57)continue;
  const shift=(1.57-dist)*.5;
  const x=dist?dx/dist*shift:shift,z=dist?dz/dist*shift:0;
  p.x-=x;p.z-=z;q.x+=x;q.z+=z;
 }
 // Body separation can press a player into cover. Keep the final point legal.
 if(g.sky){
  for(const p of ps)if(p.lives&&p.deck>=0)land(g,p,p.h);
  floorEvent(g);objectives(g,eliminate);
 }else if(g.field)for(const p of ps)if(p.lives)contacts(g,p,p.h);
 collect(g);sweep(g);resolveEvent(g);
 if(finishHeist(g,skyWidth,()=>{
  g.shots=[];g.impacts=[];
  // Every holder starts in the same position, with identical cover and cooldowns.
  for(const [i,p] of ps.entries())if(!p.forfeit){
   p.lives=2;spawn(p,(i+ps.length-g.hunt.turn)%ps.length,ps.length,g.stretch);
   p.cool=0;
  }
  for(const p of ps){p.traitReady=g.frame+30;p.traitAt=-90;}
  if(g.field){buildField(g,'tank');g.field.next=g.frame+2*ticks;}
 }))return;
 const compare=(a,b)=>(g.mode==='bags'||g.mode==='ball'?b.bags-a.bags:g.mode==='diamond'||g.mode==='climb'?b.held-a.held:0)||b.lives-a.lives||b.ko-a.ko||a.damage-b.damage;
 const live=ps.map((p,i)=>({...p,i})).filter(p=>p.lives).sort(compare);
 if(live.length<=1||g.frame>=90*ticks||g.mode==='bags'&&live[0].bags>=bagGoal||g.mode==='diamond'&&live[0].held>=holdGoal||g.mode==='climb'&&live[0].held>=beaconGoal||g.mode==='ball'&&live[0].bags>=ballGoal){
  g.over=true;g.event=null;if(g.field)g.field.wave=null;
  const [a,b]=live;
  if(a&&(!b||compare(a,b)))g.winner=a.i;
 }
 recordFinish(g,live.length);
}
