import {contactMs} from './axo-pet-finish.mjs';
import {strides} from './axo-pet-acting.mjs';
import {formOf,kitFor,formMove,kits} from './axo-pet-combat.mjs';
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
 const running=live&&!p.stun&&!airborne&&!p.charge&&!p.cast?unit(speed/.146):0;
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
  if(!track.ground&&!airborne)track.landed=time;
  if(track.run>.59&&running<.28&&!airborne&&!p.stun)track.braked=time;
 }
 track.ground=!airborne;
 const heading=running>.38?Math.atan2(p.vx,Math.abs(p.vz)+.035):track.face*.73;
 track.yaw=approach(track.yaw,heading,dt,.066);
 track.run=approach(track.run,running,dt,running>track.run?.039:.078);
 track.air=approach(track.air,live&&airborne?1:0,dt,.047);
 track.stagger=approach(track.stagger,live?unit(p.stun/4):0,dt,p.stun?.019:.061);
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
 track.dash=live?soft((p.evade||0)/5):0;
 track.guard=live&&(frame-p.techAt<5||p.blocking||p.guard||p.inv>9&&!p.charge&&!p.cast&&!(p.pulse>9))?1:0;
 const kit=kitFor(p);
 track.feature=live&&p.lives?liveFeature(p,track,windup,kit,cut,blow):null;
 track.diving=live&&p.diving;
 track.pose=live&&p.pulse&&!p.blocking&&!p.evade?formMove(kit,p.swing)?.pose:null;
 const charge=p.charge||p.cast,duration=p.cast?kit.super.windup:windup;
 track.wind=live&&charge?soft((duration-charge+1)/(.66*duration)):0;
 // The server resolves an attack on tick 21. Show the extended pose on
 // contact, then recover to a balanced stance through a second exposure.
 const age=p.pulse?21-p.pulse:Infinity;
 track.strike=live&&!p.blocking&&!p.evade?1-soft((age-2)/(p.burst?8:6)):0;
 track.recover=live?soft((age-3)/4)*(1-soft((age-7)/4)):0;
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
  upper:launch||strike>.3&&m.pose==='rise'||wind>.84&&(kind===2||kind===4),
  blink:live&&(k+body*.61)%4.59<.105,
  wind,air:m.airborne,fall:m.falling,tuck:.58*air,rush:dash>.11,
  strike,action:m.pose,kick:m.pose?m.pose==='kick'?1.32:.19:kind===1?1.26:kind===5?.84:.24,
  flap:(still?0:.22*Math.sin(k*3.47))+.6*strike+dash-.48*air+.23*swing,
  hurt:stagger,block:m.guard,win,down,twist:.32*dash-.12*wind+.12*swing,
  lift:Math.max(.79*air,wind)
 };
 if(live&&m.diving)Object.assign(gesture,{action:'slam',fall:true,strike:.87,upper:false,twist:.28,tuck:.87,flap:-.93});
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
 const age=Math.min(1.8,Math.max(0,(pose.clock-pose.start)*30));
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
 const riseUp=(form===0&&q>.49&&q<1.07||form===3&&q>.37&&q<.81||form===6&&q>.56&&q<1.16);
 const kick=(form===1||form===2||form===5)&&ult&&q>.81;
 state.wind=wind;
 state.strike=Math.max(attack,claw?1:0);
 state.rush=active&&((form===1||form===5)&&q<.81||form===7&&q<.71||form===2&&q>.77&&q<.85);
 state.upper=riseUp;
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
