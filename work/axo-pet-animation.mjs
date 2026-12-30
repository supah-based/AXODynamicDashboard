import {contactMs} from './axo-pet-finish.mjs';
import {strides,followThrough} from './axo-pet-acting.mjs';
import {formOf,kitFor,formMove,kits,linkGap,canLink,defense} from './axo-pet-combat.mjs';
// Presentation only. The room broadcasts at 15 Hz and practice advances at
// 30 Hz. Sample both on the render clock without pushing a character past
// its latest authoritative position. Never retain a mutable game snapshot.
const unit=x=>Math.min(1,Math.max(0,x));
const soft=x=>unit(x)**2*(3-2*unit(x));
const mix=(from,to,amount)=>from+(to-from)*amount;
const approach=(a,b,dt,seconds)=>mix(a,b,1-Math.exp(-dt/seconds));
const tau=2*Math.PI;
function sample(track,time){
 const f=unit((time-track.start)/track.span);
 track.x=mix(track.x0,track.tx,f);
 track.z=mix(track.z0,track.tz,f);
 track.h=mix(track.h0,track.th,f);
}
export function animation(track,p,frame,time,windup,reduced=false,over=false,won=false,cut=null,blow=null){
 const elapsed=time-track.clock;
 const airborne=p.h>.015&&p.deck<0;
 const reset=track.frame==null||elapsed>.25||elapsed<0||frame<track.frame||
  frame-track.frame>6||p.lives!==track.lives||reduced!==track.reduced;
 const inward=p.x>.01?-1:1;
 if(reset){
  Object.assign(track,{frame,lives:p.lives,start:time,span:1/30,clock:time,reduced,
   x0:p.x,z0:p.z,h0:p.h,tx:p.x,tz:p.z,th:p.h,x:p.x,z:p.z,h:p.h,
   phase:0,run:0,face:inward,yaw:inward*.73,turn:-Infinity,
   landed:-Infinity,braked:-Infinity,lifted:-Infinity,ground:!airborne,
   drop:0,velocity:0,travelX:0,brakeX:0,guardHP:p.guardHP,braceAt:-Infinity,
   focusX:inward,focusZ:0,twist:0,
   idleSince:time,stagger:0,air:0,ended:null,swingAt:-1,origin:null});
 }
 const dt=reset?0:elapsed;
 const oldX=track.x,oldZ=track.z;
 sample(track,time);
 if(frame!==track.frame){
  // A dropped packet may span several ticks. Catch up in at most one
  // broadcast interval. A stock loss resets the entire track above.
  track.span=Math.min(2,frame-track.frame)/30;
  track.start=time-Math.max(0,elapsed-1/30);
  track.x0=track.x;track.z0=track.z;track.h0=track.h;
  track.tx=p.x;track.tz=p.z;track.th=p.h;
  track.frame=frame;
  sample(track,time);
 }
 track.clock=time;
 track.replay=!!cut;
 if(reduced){track.x=p.x;track.z=p.z;track.h=p.h;}
 if(over&&track.ended==null)track.ended=time;
 const sinceFinish=over?time-track.ended:0;
 const live=!over&&!reduced;
 const speed=Math.hypot(p.vx,p.vz);
 const running=live&&!p.stun&&!airborne&&!p.charge&&!p.cast&&p.pulse<=15?unit(speed/.146):0;
 if(running>.21)track.idleSince=time;
 let next=track.face;
 if(live){
  // Ignore tiny lateral oscillations and keep facing the hit during recoil.
  if((p.charge||p.cast||p.pulse>13)&&!p.stun&&Math.abs(p.aimX)>.18)next=Math.sign(p.aimX);
  else if(Math.abs(p.vx)>.059&&!p.stun&&!p.charge)next=Math.sign(p.vx);
  else if(!airborne&&!p.stun&&time-track.idleSince>.46&&Math.abs(p.x)>1.25)next=inward;
  if(next!==track.face&&time-track.turn>.115){
   track.face=next;track.turn=time;
   if(!airborne)track.braked=time;
  }
  if(track.ground&&airborne)track.lifted=time;
  if(!track.ground&&!airborne){
   track.landed=time;
   track.drop=unit(-track.velocity/.48);
  }
  if(track.run>.59&&running<.28&&!airborne&&!p.stun)track.braked=time;
 }
 if(track.braked===time)track.brakeX=Math.tanh(track.travelX*6);
 track.velocity=p.vy;track.travelX=p.vx;
 track.ground=!airborne;
 const heading=running>.38?Math.atan2(p.vx,Math.abs(p.vz)+.035):track.face*.73;
 track.yaw=approach(track.yaw,heading,dt,.066);
 track.run=approach(track.run,running,dt,running>track.run?.039:.078);
 track.air=approach(track.air,live&&airborne?1:0,dt,.047);
 // The replay clock holds on contact. Select the hurt exposure before
 // that hold, even when no presentation time has elapsed yet.
 const freshHit=live&&p.stun&&p.hitAt===frame;
 track.stagger=freshHit?1:approach(track.stagger,live?unit(p.stun/4):0,dt,p.stun?.019:.061);
 const travel=Math.hypot(track.x-oldX,track.z-oldZ);
 if(live&&!p.stun&&!airborne)track.phase=(track.phase+travel/strides[formOf(p.gear)])%1;
 track.step=Math.cos(track.phase*tau)*track.run;
 track.swing=Math.sin(track.phase*tau)*track.run;
 track.stepUp=track.run*(.5-.5*Math.cos(track.phase*tau*2));
 track.airborne=airborne;
 track.falling=p.vy<-.075;
 track.launchAge=time-track.lifted;
 track.landAge=time-track.landed;
 track.land=live?1-soft(track.landAge/.177):0;
 track.skid=live?1-soft((time-track.braked)/.14):0;
 // Spawn protection has its own shield. Keep the running pose readable
 // under that shield, reserving the bracing gesture for an active guard.
 track.guard=live&&(frame-p.techAt<5||p.blocking||p.guard)?1:0;
 if(track.guard&&p.blocking&&track.guardHP-p.guardHP>4)track.braceAt=time;
 track.guardHP=p.guardHP;
 if(!p.blocking)track.braceAt=-Infinity;
 const sinceBrace=time-track.braceAt;
 track.parry=track.guard&&p.blocking&&p.counter?unit(p.counter/defense.window):0;
 track.brace=track.guard?peak(sinceBrace,-.041,.025,.184):0;
 const kit=kitFor(p);
 track.feature=live&&p.lives&&!p.stun&&!p.evade&&!p.blocking?liveFeature(p,track,windup,kit,cut,blow):null;
 track.diving=live&&p.diving;
 // Sample the follow-through between room ticks. Load the next paw only
 // for a confirmed, queued link. Recovery never adds a new hit window.
 const active=live&&!p.stun&&!p.blocking&&!p.evade;
 const charge=p.charge||p.cast,duration=p.cast?kit.super.windup:windup;
 const fraction=Math.min(track.span*30,Math.max(0,(time-track.start)*30));
 // Pulse and evade are room ticks. The release phase, including the
 // disappearing dodge, should be continuous between packets.
 track.dash=live?soft(((p.evade||0)-fraction)/5):0;
 track.slip=live&&p.evade?peak((defense.dodge-p.evade+fraction)/defense.dodge,-.08,.41,1):0;
 // Render the resolved dodge, including an upward or diving platform
 // save. Velocity already accounts for blocked and exhausted air jumps.
 const slide=track.dash/Math.max(.19,Math.hypot(p.vx,p.vz,airborne?p.vy:0));
 track.dodgeX=slide*p.vx;
 track.dodgeZ=slide*p.vz;
 track.dodgeY=airborne?slide*p.vy:0;
 const age=p.pulse&&active&&!charge?21-p.pulse+(p.freeze?0:fraction):Infinity;
 const ready=p.echo?p.echo:linkGap(p)-age;
 const preload=p.echo||((canLink(p)||p.hooked)&&(p.queued||p.buffer));
 const link=active&&!charge&&preload?soft(1-ready/3.65):0;
 const stage=p.swing>=7&&p.swing<=9?p.swing-6:p.swing;
 const end=stage===1?6.6:stage===2?6.1:9.5;
 const gesture=age<end+3?formMove(kit,p.swing)?.pose:null;
 track.pose=age<end?gesture:null;
 track.wind=active&&charge?soft((duration-charge+1+fraction)/(.66*duration)):link;
 track.strike=(1-soft((age-1.6)/(end-1.6)))*(1-link);
 track.recover=active?soft((age-2.7)/3.4)*(1-soft((age-6.8)/3.7))*(1-link):0;
 const cross=stage===2||p.swing===6;
 // Preserve the launch direction during recovery. A hit aimed across
 // the platform must not lunge sideways.
 if(live&&(charge||p.pulse&&age<end)){
  const mag=Math.hypot(p.aimX,p.aimZ);
  track.focusX=mag>.01?p.aimX/mag:track.face;
  track.focusZ=mag>.01?p.aimZ/mag:0;
 }else if(!live||!gesture){
  track.focusX=track.face;track.focusZ=0;
 }
 track.carry=active&&!track.feature?followThrough(formOf(p.gear),gesture,age/(end+3),cross,1-link):null;
 // Catch a change of heading at the shoulders. The face itself still
 // follows the authoritative move, including a same-tick counter.
 const stance=track.carry;
 const target=live&&!p.stun?(stance?.bank||0)+.16*track.slip-.20*track.wind+.13*track.step:0;
 track.twist=live&&!p.stun?approach(track.twist,target,dt,.027):0;
 const low=track.pose==='slam',up=track.pose==='rise',fast=track.pose==='dash';
 const follow=track.strike*(.75+.25*soft(age/1.44));
 const wind=track.wind*(p.cast||p.charge?1:.76);
 track.extend=(fast?.37:low?.234:cross?.291:.211)*follow-.137*wind;
 track.heave=(up?.19:low?-.093:cross?.069:.022)*follow-.071*wind;
 track.torque=(low?-.3:up?.166:cross?-.159:fast?-.112:.041)*follow+.103*wind;
 track.cross=cross?follow:0;
 // Recoil is directional even when the victim was facing away. Never
 // carry a reaction across a stock reset, guard or dodge.
 const struck=live&&p.stun&&p.hitAt>=0&&p.hitAt<=frame;
 const recoil=struck?(1-soft((frame-p.hitAt+fraction-1)/7))*unit(p.stun/2):0;
 track.snap=recoil*Math.tanh(p.vx*4.6);
 track.snapZ=recoil*Math.tanh(p.vz*4.6);
 // Give airborne launches a rolling shoulder, then unwind before landing.
 const flight=live&&airborne&&p.last>=0&&p.hitAt>=0&&p.hitAt<=frame?
  soft(p.h/.8)*(1-soft((frame-p.hitAt-5)/10)):0;
 track.roll=flight*Math.tanh(p.vx*2.7)*(.37+.19*Math.tanh(p.vy*4));
 track.torque-=track.roll;
 // Let the legs catch a fall and the ears and paws follow. Use the
 // incoming vertical velocity because the room zeros it on landing.
 // Recovery never delays a move or survives an interruption.
 const grounded=active&&!cut&&!track.guard&&!airborne&&!track.wind&&!track.strike&&!track.recover;
 const load=grounded?track.drop*(1-soft(track.landAge/.15)):0;
 const lift=grounded?track.drop*soft((track.landAge-.044)/.1)*(1-soft((track.landAge-.145)/.12)):0;
 track.compression=load-.37*lift;
 track.residual=lift;
 track.brake=grounded?track.skid*track.brakeX:0;
 track.won=won;
 track.win=won?(reduced?1:soft(sinceFinish/.28)):0;
 track.down=over&&!won?(reduced?1:soft(sinceFinish/.31)):0;
 track.cheer=track.win&&!reduced?Math.max(0,Math.sin(sinceFinish*6.86))**2:0;
 return track;
}

// Both ink and HD use the same local gesture and facing.
export function liveGesture(m,kind,body,k,still){
 const {run,step,swing,phase,air,skid,wind,dash,land,stagger,win,down,recover}=m;
 const live=!still&&m.ended==null;
 const launch=live&&!m.pose&&m.airborne&&!m.falling&&m.launchAge<.126;
 const strike=m.strike*(1-stagger);
 const gesture={
  idle:still?0:Math.sin(k*3.47)*.42,step,phase,run,skid,land,recover,
  upper:launch||strike>.3&&m.pose==='rise',
  blink:live&&(k+body*.61)%4.59<.105,
  wind,air:m.airborne,fall:m.falling,tuck:.58*air,rush:dash>.11,
  strike,action:m.pose,kick:m.pose?m.pose==='kick'?1.32:.19:kind===1?1.26:kind===5?.84:.24,
  flap:(still?0:.22*Math.sin(k*3.47))+.6*strike+dash-.48*air+.23*swing,
  hurt:stagger,block:m.guard,win,down,twist:.32*dash-.12*wind+.12*swing,
  lift:Math.max(.79*air,wind)
 };
 if(live&&m.diving)Object.assign(gesture,{action:'slam',fall:true,strike:.87,upper:false,twist:.28,tuck:.87,flap:-.93});
 else if(live&&Math.abs(m.dodgeY)>.56)Object.assign(gesture,{
  upper:m.dodgeY>0,fall:m.dodgeY<0,rush:false,air:true,tuck:.89
 });
 return live&&m.feature?exposureForForm(gesture,body,m.feature.q,m.feature.ult):gesture;
}

// The finish tape contains at most five frames of windup. Reframe the same
// recorded strike on the longer replay clock without synthesizing inputs.
function liveFeature(p,pose,windup,kit,cut,blow){
 if(cut){
  if(!blow||![4,5,6].includes(blow.move))return null;
  const q=cut.ms<=contactMs?cut.ms/contactMs:1+(cut.ms-contactMs)/2080;
  return q<1.53?{q,ult:blow.move===5}:null;
 }
 const wind=p.charge||p.cast;
 const span=p.charge?windup:kit.super.windup;
 const age=p.freeze?0:Math.min(1.8,Math.max(0,(pose.clock-pose.start)*30));
 if(wind)return {q:Math.min(.978,1-(wind-age)/span),ult:!!p.charge};
 if(p.pulse&&[4,5,6].includes(p.swing)){
  const q=1+(21-p.pulse+age)/(p.swing===5?29:19);
  if(q<1.53)return {q,ult:p.swing===5};
 }
 return null;
}
const rise=(x,a,b)=>soft((x-a)/(b-a));
const peak=(x,a,b,c)=>rise(x,a,b)*(1-rise(x,b,c));
export function exposureForForm(state,form,q,ult){
 const wind=peak(q,.03,.29,.55),attack=rise(q,.54,.88)*(1-rise(q,1.09,1.31));
 const active=q>.41&&q<1.38;
 const claw=form===2&&q>.48&&q<.77;
 const riseUp=(form===0&&q>.49&&q<1.07||form===3&&q>.37&&q<.81||form===6&&q>.56&&q<1.16||
  form===8&&q>.68&&q<1.19||form===9&&q>.34&&q<.62);
 const kick=ult?(form===1||form===2||form===5)&&q>.81:form===1&&q>.84;
 state.wind=wind;
 state.strike=Math.max(attack,claw?1:0);
 state.rush=active&&((form===1||form===5)&&q<.81||form===7&&q<.71||form===2&&q>.77&&q<.85);
 state.upper=riseUp;
 if(!ult&&form===5&&q>.62&&q<1.2)state.rush=true;
 if(form===8&&q>.24&&q<=.68)state.wind=1;
 if(form===9&&q>=.62&&q<.86)state.rush=true;
 const move=ult?kits[form].ultimate:kits[form].super;
 state.action=state.rush?'dash':kick?'kick':move.pose;
 state.air=active&&q<.91&&form!==4;
 state.fall=q>.81;state.lift=riseUp?1:0;
 state.land=peak(q,1.15,1.29,1.47);
 state.kick=kick?1.66:0;
 return state;
}

// Slots 0–5 are combat, 6–11 movement, 12–17 transitional actions.
// Art loads independently. Every partial set has playable fallback poses.
export function exposure(p,kind,movement,actions){
 if(p.down>.49)return actions?17:4;
 if(p.win>.18)return movement?11:2;
 if(p.hurt>.27)return 4;
 if(p.block>.23)return 5;
 if(p.upper&&actions)return 15;
 if(p.strike>.3&&p.action==='dash'&&actions)return 14;
 if(p.strike>.3&&p.action==='slam'&&movement)return 10;
 if(p.strike>.3&&p.action)return p.action==='kick'?3:2;
 if(p.strike>.3)return p.kick>.7||kind===4&&p.tuck>.24?3:2;
 if(p.wind>.14)return 1;
 if(p.rush&&actions)return 14;
 if(p.air||p.tuck>.43)return p.fall&&actions?16:movement?9:3;
 if(p.land>.26||p.skid>.42||p.recover>.41)return movement?10:1;
 if(movement&&(p.rush||p.run>.21)){
  if(actions&&p.phase!=null)return [7,12,8,13][Math.floor((p.phase*4+.5)%4)];
  return p.step<0?8:7;
 }
 if(movement&&p.blink)return 6;
 return p.rush?1:0;
}
