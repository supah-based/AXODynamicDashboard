// Pose curves are sampled from the settled match clock. A missed render
// frame cannot change a hit, a cooldown, or the progression of a round.
import {acting,companion,expression,followThrough} from './axo-pet-acting.mjs';
import {liveGesture,exposureForForm} from './animation.js';
import {formMove,dailyKit} from './axo-pet-combat.mjs';
import {timing} from './battle.js';
const tau=2*Math.PI;
export const clamp=x=>Math.max(0,Math.min(1,x));
export function ease(x){x=clamp(x);return x*x*(3-2*x);}
export const rise=(t,a,b)=>ease((t-a)/(b-a));
export const peak=(t,a,b,c)=>rise(t,a,b)*(1-rise(t,b,c));
const flight=(t,lo,hi)=>{const u=clamp((t-lo)/(hi-lo));return 4*u*(1-u);};

// Each profile covers a turn from anticipation through recovery. Positive
// advance points at the other player. Angles are in the fighter's local frame.
function style(kind,q,r,power){
 const load=peak(q,.04,.32,.72), swing=rise(q,.35,.98), release=1-rise(r,.041,.219);
 const arc=flight(q,.36,1.05)*release, hit=swing*release;
 const rush=rise(q,.47,.925)*(1-rise(r,.059,.237));
 const spin=rise(q,.38,.992),roll=Math.sin(spin*Math.PI), big=power>1;
 const pose={advance:0,lift:0,turn:0,lean:0,tilt:0,reach:0,offhand:0,kick:0,sink:0,scale:1,twirl:0};
 switch(kind){
 case 0: // Tide dancer. Scoop, vault, then sweep both paws through the crest.
  pose.advance=1.36*rush;
  pose.lift=.71*arc+.23*hit;
  pose.lean=-.27*arc+.26*hit;
  pose.turn=-.59*hit+.47*load;
  pose.tilt=.4*arc-.18*hit;
  pose.reach=1.18*hit+.58*arc;
  pose.offhand=.88*hit;
  pose.kick=.67*arc;
  pose.twirl=big?tau*spin:0;
  break;
 case 1: // Sun striker. Cock the knee, pivot, then snap into a flying kick.
  pose.advance=2.15*rush;
  pose.lift=(big?1.27:.88)*arc+.37*hit;
  pose.kick=1.62*hit+.8*arc;
  pose.turn=-.66*hit+.5*load;
  pose.tilt=.19*roll-.23*hit;
  pose.lean=-.42*hit+.25*load;
  pose.reach=-.65*hit;
  pose.offhand=.4*roll;
  pose.twirl=tau*spin;
  break;
 case 2: // Grove guardian. Feet apart, lift both fists and drive them down.
  pose.advance=.82*rush;
  pose.sink=.21*peak(q,.827,.986,1.24);
  pose.lift=(big?1.07:.54)*flight(q,.26,.958);
  pose.reach=1.48*roll-.34*hit;
  pose.offhand=1.98*roll+.13*hit;
  pose.lean=-.47*roll+.45*hit;
  pose.turn=.15*roll;
  break;
 case 3: // Rift walker. Close the aperture before crossing the gap.
  pose.scale=1-.872*peak(q,.32,.571,.772);
  pose.advance=2.04*rise(q,.51,.671)*(1-rise(r,.024,.195));
  pose.lift=.29*arc+.19*hit;
  pose.turn=.96*load-.74*hit;
  pose.tilt=-.33*hit;
  pose.lean=.29*hit;
  pose.reach=1.15*hit;
  pose.offhand=big ? .73*hit:-.42*hit;
  pose.twirl=big?-tau*rise(q,.44,.908):0;
  break;
 case 4: // Petal dancer. A rising pirouette followed by a two-paw release.
  pose.advance=.61*rush;
  pose.lift=.64*arc+.32*hit;
  pose.reach=1.31*roll+.85*hit;
  pose.offhand=1.66*roll+1.12*hit;
  pose.turn=-.26*hit;
  pose.tilt=.28*arc;
  pose.kick=.79*roll;
  pose.lean=-.23*arc;
  pose.twirl=-tau*spin;
  break;
 case 5: // Moon hunter. Reverse sweep and a second crescent from the off hand.
  pose.advance=1.72*rush;
  pose.lift=.35*arc+.185*hit;
  pose.turn=.94*roll-.61*hit;
  pose.tilt=.24*hit-.26*roll;
  pose.lean=.18*hit;
  pose.reach=1.27*hit;
  pose.offhand=1.49*roll-.44*hit;
  pose.kick=.68*hit;
  pose.twirl=big?tau*spin:0;
  break;
 }
 if(power<1){
  for(const key of ['advance','lift','reach','offhand','kick','lean','tilt','turn','sink'])pose[key]*=power;
  pose.twirl=0;
  pose.scale=1;
 }
 return pose;
}

// The same exposure landmarks drive the illustrated frames and the joint rig.
// q = 1 is confirmed contact. No frame count or pose feeds back into the sim.
function flourish(form,q,ult){
 const load=peak(q,.04,.34,.69);
 const travel=rise(q,.47,.984),snap=rise(q,.78,1);
 const hold=1-rise(q,1.04,1.46),hit=snap*hold;
 const sweep=travel*hold,arc=flight(q,.35,1.15);
 const roll=rise(q,.4,.98),cut=peak(q,.47,.73,.92);
 const p={advance:0,lift:0,turn:0,lean:0,tilt:0,reach:0,offhand:0,kick:0,sink:0,scale:1,twirl:0,spin:0};
 if(form===0){ // Cup both fins, breach, then surf down the crest.
  p.advance=1.16*sweep+.27*arc;
  p.lift=1.22*arc+.2*hit;
  p.tilt=.38*arc-.18*hit;p.lean=.26*load-.41*arc+.4*hit;
  p.turn=.75*load-.6*sweep;p.kick=.8*arc;
  p.reach=1.62*arc+.57*hit;p.offhand=1.73*arc+.45*hit;
  p.spin=.22*arc-.26*hit;
 }else if(form===1){ // Hold the brakes, then fire a heel-first rocket pass.
  const rush=rise(q,.63,.985)*hold;
  p.advance=-.38*load+2.68*rush;p.lift=.44*arc+.43*hit;
  p.lean=.51*load-.36*rush;p.turn=.29*load-.66*hit;
  p.kick=1.89*rush;p.reach=-.81*rush;p.offhand=1.4*load;
  p.twirl=tau*roll;p.spin=-.21*load+.28*rush;
 }else if(form===2){ // Diagonal claw feint, reverse twist and pounce.
  p.advance=1.06*cut+1.97*hit;p.lift=.96*cut+.49*hit;
  p.turn=.57*load-1.11*cut+.93*hit;
  p.lean=.45*load+.15*hit;p.tilt=-.31*cut+.39*hit;
  p.reach=1.64*cut-.72*hit;p.offhand=-.6*cut+1.39*hit;
  p.kick=1.39*hit;p.spin=.23*cut-.36*hit;p.twirl=-tau*roll;
 }else if(form===3){ // Heave the coin overhead and hammer it down.
  const heave=peak(q,.173,.63,.98);
  p.advance=1.46*sweep;p.lift=1.35*flight(q,.305,.977);
  p.sink=.21*peak(q,.88,1.026,1.23);
  p.lean=-.51*heave+.63*hit;p.turn=.44*load-.27*hit;
  p.reach=2.64*heave+.47*hit;p.offhand=2.48*heave+.68*hit;
  p.spin=.18*heave-.34*hit;
 }else if(form===5){ // Tuck into a skid and drive up off the ice.
  p.advance=2.27*sweep-.21*load;p.lift=.53*hit;
  p.sink=.21*cut;p.kick=1.84*hit;p.lean=.88*cut-.47*hit;
  p.offhand=-.8*sweep;p.spin=-.16*cut+.26*hit;
 }else if(form===6){ // Float, then lift with both palms.
  p.advance=.72*sweep;p.lift=.85*arc+.48*hit;
  p.reach=1.84*hit;p.offhand=1.92*hit;
  p.lean=.24*load-.41*hit;p.turn=.68*cut-.34*hit;
 }else if(form===7){ // Vault into a diving somersault.
  p.advance=1.72*sweep;p.lift=1.78*flight(q,.24,.999);
  p.spin=-tau*roll;p.sink=.22*hit;p.lean=.64*hit;
  p.reach=1.65*cut+.71*hit;p.offhand=1.32*cut;p.turn=-.3*load;
 }else if(form===8){ // Lock the stance before driving straight up.
  const press=rise(q,.65,.995)*hold;
  p.advance=.53*sweep+.62*press-.15*load;
  p.lift=1.21*press+.14*flight(q,.69,1.26);
  p.spin=-.138*load+.22*press;p.turn=.29*load-.44*press;
  p.reach=2.1*press;p.offhand=1.16*press;
 }else if(form===9){ // Swing across, drop the shoulders, plant the fist.
  const swing=flight(q,.21,.984);
  p.advance=2.04*sweep+.42*swing-.32*load;p.lift=1.59*swing;
  p.spin=.32*load-.44*cut-.22*hit;p.turn=.51*load-.62*sweep;
  p.reach=1.8*swing+.45*hit;p.offhand=1.22*hit;p.sink=.24*hit;
 }else{ // Lunge for the runner, plant both feet and jerk backwards.
  p.advance=1.26*cut-.28*hit;p.lift=.51*arc+.38*hit;
  p.lean=.65*cut-.57*hit;p.turn=-.54*cut+.66*hit;
  p.reach=1.58*cut-.53*hit;p.offhand=1.29*cut-.33*hit;
  p.kick=.51*hit;p.tilt=.27*hit;p.spin=-.29*cut+.36*hit;
 }
 if(!ult){
  // The quick signatures commit the body earlier, with a shorter recovery.
  const strike=rise(q,.53,.974)*(1-rise(q,1.016,1.32));
  const lunge=peak(q,.206,.694,1.11);
  p.twirl=0;p.tilt*=.48;p.spin*=.52;p.turn*=.56;p.sink*=.42;
  p.advance=[.94*strike,2.29*strike,1.49*strike+.54*lunge,1.49*strike,1.02*lunge,2.24*strike,.66*strike,1.8*strike,.91*strike,1.98*strike][form];
  p.lift=[.81*strike,.19*lunge,.32*strike,.53*lunge,.18*lunge,.066*lunge,.52*strike,.21*strike,.93*strike,.84*lunge][form];
  if(form===0){p.reach=2.21*strike;p.lean=-.48*strike;p.offhand=.79*strike;}
  if(form===1){p.lean=.57*strike;p.reach=1.21*strike;p.kick=.48*strike;}
  if(form===2){p.reach=1.62*lunge;p.offhand=1.51*strike;p.kick=0;p.spin=.18*lunge-.24*strike;}
  if(form===7){p.spin=.21*lunge-.22*strike;p.reach=1.86*strike;}
  if(form===4){p.lean=.69*lunge-.23*strike;p.kick=0;}
 }
 return p;
}
export function timeline(log,battle,beat,i){
 const {impact,counter}=timing(log?.move);
 const guard=log?.move==='guard';
 const active=!!log&&(i?battle.enemy>0:!guard);
 const blocked=!!log&&(i?guard:log.enemy==='Shell');
 const heavy=!!log&&(i?log.enemy==='Surge':log.move==='burst');
 const special=!!log&&(heavy||(!i&&log.move==='skill'));
 const time=i?counter:impact, other=i?impact:counter;
 const start=i?(guard ? .045:impact+.038):0;
 const q=active?(beat-start)/(time-start):-1;
 const after=beat-time;
 const power=heavy?1.28:special?1:.64;
 const danger=i?!guard:!!battle?.enemy;
 const hurt=danger&&log&&(i?log.dealt:log.delta<0);
 const finisher=log?.stage===3||log?.move==='pet'||log?.strike===10;
 const recoil=hurt?peak(beat,other-.015,other+.043,other+.212)*(i&&log.move==='burst'?1.4:i&&finisher?1.35:1):0;
 const formAction=!i?formMove(dailyKit(battle),log?.move==='pet'?4:log?.strike||log?.stage)?.pose:null;
 const cover=!!log&&(i?log.enemy==='Shell':guard);
 const block=cover?rise(beat,i ? .01:.012,i?impact-.086:.26)*(1-rise(beat,other+.035,other+.199)):0;
 const fallen=!!log&&(i?!battle?.enemy:!battle?.hp)?rise(beat,other+.035,other+.215):0;
 const win=!!battle?.result&&(i?battle.result==='lost':battle.result==='won')?rise(beat,.82,1):0;
 const wind=active?peak(q,.015,.345,.76):0;
 const strike=active?rise(q,.46,.969)*(1-rise(after,.034,.186)):0;
 const land=active?peak(after,.051,.157,.234):0;
 return {i,showpiece:!i&&(log?.move==='burst'||log?.move==='pet'),formAction,cross:log?.stage===2,finisher,airMove:log?.strike>=7&&log.strike<=9?log.strike:0,a:i?-1:1,beat,active,blocked,heavy,special,time,other,q,after,power,recoil,block,fallen,win,wind,strike,land};
}

function inkPose(f,b,p,t,still){
 const {a,i,q,after,wind,strike,block,fallen,win,recoil,land}=b;
 const frame=still?1+fallen*2+win:Math.floor(t*(f.painted?60:24));
 const ready=still?0:Math.sin(t*(2.5+.24*f.kind)+i*2);
 const shuffle=rise(q,.3,.78)*(1-rise(after,.027,.194));
 const jump=.74*p.lift+.13*recoil+(still?0:.46*win*Math.pow(Math.max(0,Math.sin(t*5)),3));
 // Turn around the centre of mass so a flip clears the floor.
 const kick=f.kind===1?1.39:f.kind===5 ? .78:.08;
 const spin=p.spin??(f.kind===4||f.kind===1?p.twirl:p.tilt);
 const squint=!!recoil||fallen>.25;
 const hop=jump+.022*ready+.544*(1-Math.cos(spin));
 // Match the upward and descending silhouettes to the actual trajectory.
 const rising=q>.44&&q<.733&&p.lift>.12;
 const diving=q>=.733&&q<.947&&f.kind===2;
 const pose={action:b.formAction,idle:ready*.51,step:still?0:Math.sin(t*12.3)*shuffle,
  upper:b.formAction?b.formAction==='rise'&&strike>.3:rising&&f.kind!==1,fall:diving||after>.055&&jump>.059,
  air:diving,rush:f.kind===3&&q>.5&&q<.75,
  flap:ready*.33-.7*strike+.34*wind,blink:!still&&(t+.67*f.kind+.39*i)%4.8<.104,
  wind,strike,kick,hurt:recoil>.24?1:0,down:fallen,win,block,land,
  tuck:clamp(jump*1.52),lift:clamp(p.offhand*.698),
  scared:!!(b.blocked===false&&recoil>.75),twist:p.turn*.36};
 if(b.showpiece&&!still&&q<1.53)exposureForForm(pose,f.form,q,b.heavy);
 const advance=p.advance+.21*strike;
 f.model.position.set(-a*(2.088+.38*wind+.604*recoil-advance),.887+hop-.057*wind-.043*land-(f.painted?0:.16)*fallen,
    .153-.307*i+.216*shuffle);
 f.model.rotation.set(-.101,a*(.074+.15*wind),a*(spin-.117*strike+.223*recoil+.095*wind+(f.painted?.078:.77)*fallen+.014*ready),'YXZ');
 f.model.scale.setScalar(p.scale*.877);
 f.card.rotation.y=a*(p.pivot||0);
 f.card.material.color.setHex(squint&&recoil>.68?0xffbaac:0xffffff);
 f.paint(frame,pose,a);
 f.anchor.position.set(a*(-.77+.53*block),.5+win*.54,f.painted?.416:.19);
 return jump;
}
// A tap or a completed care action triggers a greeting. Both illustrated
// and skinned pets share its launch, apex and settling beats.
export function greet(f,t,spin,still,progress,cue=''){
 const response=!still&&cue&&companion(f.form,cue,progress);
 if(response){
  if(f.decal){
   f.paint(Math.floor(t*(f.painted?60:22)),expression({},response),1);
   f.model.position.set(0,1.12-.13*response.sink,0);
   f.model.rotation.set(-.085+.24*response.nod,Math.tanh(spin)*.617+.19*response.turn,0);
  }else{
   f.standby(t,spin,false,0,response);
   f.model.position.set(0,0,0);
   f.model.rotation.z=0;
   f.glance.x+=12*response.focus;
   f.acting.x-=response.smile;
   f.hands.forEach((arm,j)=>{
    if(cue==='yum'||cue==='snack'){
     if(!j&&!f.tool)arm.rotation.x-=response.paw;
     f.elbows[j].rotation.x-=.4*response.paw;
    }
    if(response.y>0){
     const squash=Math.min(1,response.y*3);
     f.legs[j].rotation.x-=.38*squash;
     f.knees[j].rotation.x+=.66*squash;
     f.feet[j].rotation.x+=.24*squash;
    }
   });
  }
  accent(f,response,1);
  f.shadow.position.set(response.x,.034,0);
  f.shadow.scale.set(2.45-.83*response.y,1.32-.55*response.y,1);
  return;
 }
 // Every form gets a distinct signature beat between breaths. The tap
 // reaction takes priority and the physics rig stays planted at rest.
 const period=[5.7,4.2,6.1,4.9,4.1,5.4,7.3,4.6,6.44,4.38][f.form];
 const beat=(t+f.form*.61)%period;
 const auto=progress>=1&&beat<1.17&&!still;
 const u=still?2:auto?beat/1.17:progress;
 const wind=peak(u,.004,.098,.225),land=peak(u,.707,.811,.982);
 const leap=flight(u,.148,.774);
 const apex=peak(u,.214,.43,.715),reach=peak(u,.279,.44,.652);
 const idle=still?0:Math.sin(t*3+f.kind*.85);
 const axo=f.form===0,runner=f.form===1,cat=f.form===2,pup=f.form===3,frog=f.form===4;
 const trick=!still&&cue==='trick',trickTurn=trick?Math.sin(2*Math.PI*u)*leap:0;
 const strike=cue==='pulse'||cue==='burst'||trick&&cat,guard=cue==='guard';
 const nodBeat=leap?Math.sin(u*Math.PI*(f.form===6?4:6))*leap:0;
 const bow=guard?.14*apex:0;
 // Reserve room above long ears and under Shiba's turning feet.
 const lift=trick?[.2*leap,.14*leap,.14*reach,.45*leap,.4*leap,.08*leap,.11*leap,.17*reach,.16*reach,.39*leap][f.form]:
  (guard?0:strike?1.14:1)*(auto?[.08,.15,.043,.19,.38,.055,.17,.18,.093,.23]:[.232,.166,.122,.16,.228,.164,.21,.128,.145,.27])[f.form]*leap;
 const penguin=f.form===5,capy=f.form===6,bandit=f.form===7,chad=f.form===8,ape=f.form===9;
 const lean=penguin?.26*apex:capy?-.074*reach:bandit?.227*apex:runner?-.175*apex:cat?.143*reach:pup?.111*apex:frog?.075*leap:chad?.068*nodBeat:ape?.29*trickTurn:0;
 const nod=trick?nodBeat*.74:auto?Math.sin(u*4*Math.PI)*leap:0;
 const sway=trick?trickTurn*[.22,1.04,-.35,.17,.18,-.9,.05,.79,.095,-.51][f.form]:auto?(penguin?.24:bandit?.3:runner?.44:cat?-.14:ape?.24:0)*nod:0;
 if(f.decal){
  const frame=still?0:Math.floor(t*(f.painted?60:20));
  f.paint(frame,{idle:idle*.61,flap:idle*.31+apex,wind,land,
   win:(trick||!cue)&&(axo||capy||chad)?apex:0,block:guard?apex:0,action:strike?(cue==='burst'?'slam':'jab'):undefined,rush:(runner||penguin)&&apex>.31,air:leap>.16,fall:u>.568,
   lift:apex,tuck:.5*leap,upper:(cat||bandit||ape&&!strike)&&apex>.46,
   strike:strike||pup?reach:cat&&!f.painted?reach:0,kick:pup?1.32:0,
   blink:!still&&!leap&&t%5.1<.101},1);
  f.model.position.set(sway+(penguin?.32*apex:runner?.17*apex:0),1.12+.024*idle+lift-.061*(wind+land)-bow*.48,0);
  f.model.rotation.set(-.085+bow,Math.tanh(spin)*.617+(still?0:.081*Math.sin(t*.6))+.235*nod,.022*idle+lean+nod*(axo?.165:capy?.11:.055));
 }else{
  f.standby(t,spin,still,0);
  f.model.rotation.z=0;
  f.model.position.y=lift;f.model.position.x=sway;
  f.head.rotation.y+=nod*(axo?.44:bandit?.7:.21);
  f.head.rotation.z+=nod*(cat?.42:.1);
  f.hips.position.y-=.088*(wind+land);
  f.body.rotation.z+=lean;
  f.body.rotation.x+=.29*runner*apex+.13*(wind+land);
  if(capy)f.head.rotation.z+=.24*apex;
  if(bandit)f.tail.rotation.z=.36*apex;
  f.head.rotation.x+=bow*2+.16*wind-.21*apex+.163*land;
  f.hands.forEach((arm,j)=>{
   const side=j?1:-1;
   arm.rotation.z+=side*apex*(penguin?1.21:capy?1.76:axo?1.65:frog?.97:.49);
   if(guard)arm.rotation.x-=1.65*apex;
   if(strike&&j)arm.rotation.x-=2.2*reach;
   arm.rotation.x+=runner?.78*apex:(cat||bandit)&&j?-1.98*reach:-.41*leap;
   f.legs[j].rotation.x-=pup&&j?1.48*reach:.51*leap;
   f.knees[j].rotation.x+=pup&&j?-.613*reach:.56*leap;
  });
  f.tail.rotation.x=.21*leap-.26*land+nod*(pup?.63:.16);
 }
 if(trick){
  if(pup){
   const rotation=tau*rise(u,.138,.778);
   f.model.rotation[f.decal?'z':'y']+=rotation;
   if(f.painted)f.model.position.y+=.152*(1-Math.cos(rotation));
  }
  if(penguin||runner||bandit)f.model.rotation.z+=trickTurn*(penguin?.39:-.23);
  if(!f.decal){
   f.hands.forEach((arm,j)=>{arm.rotation.x+=(j?-1:1)*nodBeat*1.35;});
   f.head.rotation.y+=.49*trickTurn;
  }
 }
 f.shadow.position.set(sway,.034,0);
 f.shadow.scale.set(2.45-.67*lift,1.32-.46*lift,1);
}
export function poseDuel(f,b,t,still){
 const {a,i,q,after,power,recoil,block,fallen,win,wind,strike,land}=b;
 const p=b.showpiece&&!still?flourish(f.form,q,b.heavy):style(f.kind,q,after,power);
 if(b.formAction&&!b.showpiece){
  const gesture=b.formAction;
  p.advance=(gesture==='dash'?2.27:b.finisher?1.65:1.04)*strike;
  p.kick=gesture==='kick'?1.58*strike:0;
  p.lift=(gesture==='rise'?.57:gesture==='kick'?.29:.08)*strike;
  p.reach=(gesture==='rise'?1.81:gesture==='kick'?-.52:1.34)*strike;
  p.lean=(gesture==='slam'?.57:gesture==='rise'?-.31:.21)*strike;
  p.twirl=0;
  const sweep=!still&&b.active&&followThrough(f.form,gesture,after/.224,b.cross);
  if(sweep){
   p.advance+=sweep.step*(b.blocked?.26:1);
   p.lift+=sweep.hop;p.sink+=.08*sweep.coil;
   p.tilt+=.38*sweep.bank;p.turn+=sweep.bank;
   p.pivot=sweep.bank;p.offhand+=.34*sweep.lag;
  }
 }
 if(!still&&b.airMove){
  if(!i){
   const vault=peak(b.beat,.08,.314,.632);
   p.lift+=vault*(b.airMove===9?1.12:.59);
   if(b.airMove===7){
    const slip=peak(b.beat,.554,.769,.951);
    p.lift+=slip*.83;p.advance-=slip*.64;p.tilt-=slip*.31;
   }
  }else if(recoil)p.lift+=recoil*(b.airMove===9?.14:.74);
 }
 if(f.decal)return inkPose(f,b,p,t,still);
 const k=t+i*2.7;
 const idle=still?0:Math.sin(k*(2.45+.19*f.kind)),live=1-fallen;
 const skip=still?0:win*Math.pow(Math.max(0,Math.sin(k*5)),3);
 const hop=p.lift+.28*skip+.084*recoil;
 const spread=[.04,.02,.14,-.02,.08,.063][f.kind];
 const ready=[.06,.12,.19,.09,-.032,.13][f.kind];
 const settle=.108*wind+.093*land+.068*block+.208*fallen+p.sink;
 f.strike=strike;
 f.model.position.set(-a*(2.096+.26*wind+.613*recoil-p.advance),hop,
     .143-.31*i+.32*strike+.19*p.lift);
 f.model.rotation.y=a*(.908+.046*i+.034*idle+wind*.264+p.twirl);
 f.model.scale.setScalar(p.scale);
 f.hips.position.y=(f.pal ? .804:1.04)+.021*idle-settle;
 f.hips.rotation.set(.076*p.kick,0,-a*.096*wind);
 f.body.rotation.set(ready+.033*idle+p.lean-.31*recoil+.085*block+.35*fallen,
   a*(-.214+.07*idle+.32*wind+p.turn),a*(p.tilt-.083*strike+.127*recoil));
 f.head.rotation.y=a*(-.09+.05*Math.cos(k*1.41)-wind*.30-p.turn*.53-win*.34);
 f.head.rotation.x=-ready*.81+.032*Math.sin(k*1.82)-.143*recoil+.316*fallen-.17*p.lean-.082*skip;
 f.head.rotation.z=.049*a*Math.sin(k*1.35)+.056*i-a*p.tilt*.46+a*(.09*fallen+.039*wind);
 f.acting.x+=14*wind+16*block+9*fallen-8*strike-5*win;
 f.acting.y-=11*recoil+6*fallen;
 f.streamer.rotation.y+=a*(.4+.49*wind);
 f.streamer.rotation.x+=.23*strike;
 f.hands.forEach((arm,j)=>{
  const front=i!==j,side=j?1:-1;
  const reach=front?p.reach:p.offhand;
  const distance=f.pal ? .24:.334;
  f.foot(j,side*(f.pal ? .118:.163),front?distance:-distance,side*(front ? .107:.515));
  if(hop>.005||p.kick>.01){
   const tuck=clamp(hop*2.4);
   f.legs[j].rotation.x+=(front?-p.kick:.56*tuck);
   f.knees[j].rotation.x+=front?-.61*p.kick:.66*tuck;
   if(front)f.feet[j].rotation.x+=.68*p.kick;
  }
  const flex=front?-.687-ready:.188-.197*i-.24*wind;
  arm.rotation.set(flex-.77*reach-.071*Math.sin(k*2.9+j)-.58*block+.41*recoil+.42*fallen,
    a*(front?-.18-.08*reach:.23),side*(.35+spread+.047*idle-.14*block+.13*strike+win*(1.59+.14*idle)),'YXZ');
  f.elbows[j].rotation.x=Math.min(0,(front?-.961-.07*idle-.37*block:-1.38-.12*idle-.38*wind)+.79*reach);
  f.paws[j].rotation.z=side*(.208+.35*wind);
  f.fins[j].rotation.z+=side*(.18*wind-.26*strike-.21*recoil-.29*fallen);
 });
 f.tail.rotation.y=a*(.58+.16*Math.sin(k*2.34)+.18*wind-.31*strike);
 f.tail.rotation.x=.143*Math.sin(2.12*k)+.21*strike;
 f.tip.rotation.y+=a*.29;
 f.glance.set(a*((f.pal?13:9)+.76*idle)*live*(1-win),1+1.1*Math.sin(t*.58)-6*fallen);
 if(fallen||recoil>.55)f.eyes.forEach(eye=>eye.scale.y=.065);
 return hop;
}

// The platform, the stride and the visual recovery each have a separate
// clock. A short jump can interrupt a running cycle without resetting it.
// The same timing curves drive the painted, ink and skeletal casts.
// Body and face accents are relative to the pose reset by motion().
function accent(f,r,face,scale=1){
 const body=f.model;
 // Planted illustrations pivot above the foot. Compensate for a toe
 // dipping through the podium on the bow. Bones already flex at the knee.
 const lift=f.decal&&r.pose?Math.max(r.y,.32*Math.abs(r.tilt)-.014):r.y;
 body.position.y+=lift*scale;
 body.position.x+=r.x*face*scale;
 if(f.decal){body.rotation.z+=r.tilt*face;return;}
 f.body.rotation.z+=.71*r.tilt;
 f.head.rotation.x+=r.nod;
 f.head.rotation.y+=r.turn;
 f.head.rotation.z+=r.tilt*.77;
 f.glance.x+=12*r.turn;f.glance.y-=10*r.nod;
 f.tail.rotation.y+=r.wag;
 f.tip.rotation.y+=.62*r.wag;
 if(r.blink)f.eyes.forEach(e=>e.scale.y=.068);
 f.hands.forEach((arm,j)=>{
  const side=j?1:-1;
  arm.rotation.z+=side*r.open;
  if(j){arm.rotation.x-=r.paw;f.paws[j].rotation.z+=.27*r.paw;}
  f.fins[j].rotation.z+=side*r.ears;
  f.knees[j].rotation.x+=Math.max(0,-r.y)*2.1;
 });
}
export function introduction(f,k,spin,r){
 if(f.decal){
  f.paint(Math.floor(k*(f.painted?60:22)),expression({},r),1);
  f.model.position.set(0,1.12,0);
  f.model.rotation.set(-.085,Math.tanh(spin)*.617+.19*r.turn,0);
 }else{
  f.standby(k,spin,false,0);
  f.model.position.set(0,0,0);
 }
 accent(f,r,1,1.24);
 f.shadow.position.set(r.x,.034,0);
 f.shadow.scale.set(2.45-.67*r.y,1.32-.46*r.y,1);
}
export function poseLive(f,x,k,m,still){
 const role=acting(f.form,m);
 f.role=role;
 const {run,step,swing,stepUp,face,air,skid,wind,dash,land,stagger,win,down,cheer,recover,guard}=m;
 const live=!still&&m.ended==null;
 const charge=live&&(x.charge||x.cast);
 const attack=live&&!x.stun&&!x.evade&&!x.blocking&&x.pulse>9;
 const q=charge?.37*wind:attack?.965+(21-x.pulse)*.065:-1;
 const feature=m.feature;
 const p=feature?flourish(f.form,feature.q,feature.ult):style(f.kind,q,attack?(21-x.pulse)*.025:0,x.burst?1.12:.76);
 const strike=m.strike*(1-stagger);
 const sweep=m.carry;
 const coil=sweep?.coil||0,lag=sweep?.lag||0;
 const drive=m.extend+(sweep?.step||0);
 const shift=drive*m.focusX+.128*m.snap+.089*m.brake-.124*m.dodgeX;
 const torque=m.torque*face-.218*m.snap-.153*m.brake-.087*face*m.compression+
  face*(.26*m.twist+.116*m.brace-.166*m.slip-.067*coil+.31*m.dodgeY);
 // Let the pelvis take the contact impulse first, then catch the weight
 // with the knees. All offsets are relative to the sampled room position.
 f.model.position.z+=m.focusZ*drive+.164*m.snapZ-.124*m.dodgeZ;
 f.model.position.y+=(sweep?.hop||0)+.064*m.parry;
 if(m.pose&&!feature){
  p.turn=(m.pose==='jab'?.4:-.32)*strike;
  p.lean=(m.pose==='dash'?.57:m.pose==='rise'?-.32:.18)*strike;
  p.kick=m.pose==='kick'?1.54*strike:0;
  p.reach=(m.pose==='rise'?1.77:m.pose==='kick'?-.45:1.28)*strike;
  p.offhand=m.pose==='slam'?1.39*strike:0;
  p.tilt=(m.pose==='rise'?.22:m.pose==='kick'?-.18:0)*strike;
 }
 const coiled=Math.max(guard*.66,m.pose==='slam'?strike:0,land,skid*.67,recover*.52,wind*.72);
 // Air attacks rise through the shoulders and fold over the spike.
 const dive=x.swing===9?strike:0,turn=x.swing===8?strike:0,riposte=x.swing===10?strike:0;
 p.lean+=dive*.46+turn*.12-.15*riposte;
 p.turn+=turn*.86-riposte*.41;
 p.tilt+=dive*.34-turn*.17+.16*riposte;
 p.reach+=.31*riposte;
 const bob=still?0:Math.sin(k*3.47);
 const brace=stagger*.415+.112*skid+.096*guard+.079*m.brace;
 const lean=run*.085+.135*dash+.145*strike-.119*wind-brace;
 if(f.decal){
  const n=still?0:Math.floor(k*(f.painted?60:22));
  const frame=expression(liveGesture(m,f.kind,f.form,k,still),role);
  f.paint(n,frame,face);
  const height=f.painted?.91*f.model.scale.x:.514;
  f.model.position.y+=height+.056*stepUp+(role.pose?0:.243*cheer)-.046*coiled+.04*stagger+.24*p.lift-.14*dash-.065*guard;
  f.model.position.x+=m.focusX*(.19*riposte+.12*turn)-face*.085*m.brace+shift;
  f.model.position.y+=m.heave-.044*m.compression+.015*m.residual-.027*coil;
  // The parent faces the camera. Pivot the local shoulder in depth without
  // changing the hand-painted exposure or distorting its aspect ratio.
  f.card.rotation.set(.103*m.snapZ+.06*lag+.18*m.dodgeZ,face*(m.twist+.11*m.brace),0);
  f.model.rotation.z=still?0:face*(.013*bob-lean+(p.spin??p.tilt*.53)+.08*air+.053*cheer);
  f.model.rotation.z+=torque;
  accent(f,role,face);
  return;
 }
 f.model.position.x+=shift;
 f.model.position.y+=m.heave;
 // Weight moves over the planted paw. The other knee bends on the
 // return stroke. Delay head, tail, gills and wrists behind the hips.
 if(feature){f.model.position.y+=p.lift*.24;f.model.rotation.y+=p.twirl;}
 const sink=.103*coiled+.086*dash+.166*down+.113*m.compression+.088*coil+.066*m.brace;
 f.hips.position.y+=.063*stepUp-sink+(role.pose?0:.24*cheer);
 f.hips.rotation.set(.029*run,-.124*step-.13*m.cross+.56*m.twist,.063*swing);
 f.body.rotation.set(.205*run+dash*.58-brace+.28*coiled+.45*down+p.lean,
   p.turn+.218*step-.18*wind-.52*m.cross,p.tilt+.116*stagger-.064*swing+torque);
 f.head.rotation.x+=-.14-.142*run+.19*stagger+.15*down+.142*land-.24*cheer+.145*m.residual;
 f.head.rotation.y+=-.173*step+.11*wind+.27*m.cross-.44*m.twist;
 f.head.rotation.z+=.14*dash-.086*swing+.198*down;
 f.acting.x+=stagger*14-6*strike+9*wind-5*win;
 f.acting.y-=8*stagger+7*down;
 f.hands.forEach((arm,j)=>{
  const side=j?1:-1;
  const gait=step*side,fold=Math.max(0,swing*side);
  const tuck=air*(j?.69:.36);
  const kick=j?p.kick:0;
  f.foot(j,side*(f.pal?.102:.158),-.265*gait+side*.111*(1-run),side*.255);
  f.legs[j].rotation.x-=.4*fold+tuck+kick+.13*skid;
  f.knees[j].rotation.x+=.805*fold+.66*tuck-.48*kick;
  f.feet[j].rotation.x+=-.44*fold+.54*kick+.061*stepUp;
  const swap=m.pose==='jab'||m.pose==='rise'?m.cross:0;
  const power=(j?p.reach:p.offhand)-side*swap*(p.reach-p.offhand);
  arm.rotation.x+=-.39-.78*gait-power-.69*strike+.72*dash+.45*wind-.89*guard+.42*stagger-.58*win;
  arm.rotation.z+=side*(.14+.52*strike+.74*air+.35*stagger-.29*guard+1.86*win+.36*m.compression);
  f.elbows[j].rotation.x+=-.59-.29*run+.72*power+.31*dash+.14*air-.62*guard;
  f.paws[j].rotation.z=side*(.18+.18*step+.21*wind);
  f.fins[j].rotation.z+=side*(.15*wind-.28*strike-.19*stagger-.13*land+.31*m.residual);
 });
 f.streamer.rotation.x+=.76*dash+.31*run+.28*m.residual+.45*lag;
 f.tail.rotation.x=.22*air+.15*swing-.28*land+.4*m.residual;
 f.tail.rotation.y+=.24*step-.18*wind+.41*m.cross-.45*lag;
 f.tip.rotation.y+=.19*swing-.32*coil;
 accent(f,role,face);
 if(stagger>.64||down>.31)f.eyes.forEach(eye=>eye.scale.y=.09);
}

export function directCamera(camera,t,beat,beatInfo,hit,intro){
 const a=beatInfo[0],b=beatInfo[1];
 const swing=beat>0&&beat<1?Math.sin(beat*Math.PI):0;
 const hold=a.special?1:0;
 const focus=hold*a.wind;
 const lift=peak(beat,.12,.43,.69)*hold;
 const shake=hit*(1+hold*.6);
 camera.position.set(.19*Math.sin(t*.279)+.47*swing-1.42*intro-1.31*focus+.61*b.wind+shake*.107*Math.cos(beat*167),
  2.92+.094*Math.sin(t*.41)+1.23*intro-.85*lift+.094*shake*Math.sin(beat*142),
  9.73+.17*swing+1.33*intro-1.24*focus+.22*lift);
 camera.lookAt(.033*Math.sin(t*.44)-.91*focus+.298*b.wind,1.6+.1*swing+.31*lift-.052*hit,0);
 camera.rotateZ(-.038*focus+.045*lift-.022*b.wind);
}

// Shot list in arena space. Follow the actual contact point and restore the
// normal two-shot before the opponent replies. Live steering never uses this.
export function featureCamera(camera,form,m,hit){
 const q=m.q;
 if(q<=0||q>=1.56)return;
 const ult=m.heavy;
 const blend=rise(q,0,.285)*(1-rise(q,1.044,1.56))*(ult?1:.42);
 const push=peak(q,.02,.338,.77),send=rise(q,.39,1.03),whip=rise(q,.68,1.023);
 const end=rise(q,.985,1.33),target=m.blocked?.78:1.43;
 let cx=0,cy=1.65,dx=0,y=2.5,d=9,roll=0;
 if(form===0){ // A waterline crane rises with the breach.
  const crest=peak(q,.31,.758,1.22);
  cx=-1.38*push+.47*whip;cy=1.38+.96*crest;
  dx=-2+3.46*send;y=1.11+3.01*crest;d=9.62-1.87*push;
  roll=.076*crest-.061*whip;
 }else if(form===1){ // Low tracking camera overtaken by the boost.
  cx=-1.84*push+target*.44*whip;cy=1.35+.33*send;
  dx=2.58-4.31*whip;y=1.09+.77*whip;d=9-2.27*push+.83*end;
  roll=-.107+.168*whip;
 }else if(form===2){ // Cross-cut from one paw to the other.
  const reverse=rise(q,.662,.855);
  cx=-1.59*push+.75*whip;cy=1.51+.7*peak(q,.32,.71,1.12);
  dx=-1.93+4.4*reverse;y=3.31-1.94*reverse;d=8.91-1.95*push+.66*end;
  roll=.161-.31*reverse+.13*end;
 }else if(form===3){ // Look up at the toss, then track the falling coin.
  const toss=peak(q,.12,.622,1.023);
  cx=-1.38*push+.59*whip;cy=1.45+1.21*toss;
  dx=2.3-2.88*send;y=2.13-1.7*toss+2.17*whip;d=9.72-1.14*push;
  roll=.086*push-.084*whip;
 }else if(form===5){
  cx=-1.52*push+.52*send;cy=1.12+.65*whip;dx=2.4-4.9*send;
  y=.93+1.6*whip;d=9.19-2.05*push;roll=-.089*push+.128*whip;
 }else if(form===6){
  const float=peak(q,.09,.63,1.19);cx=-1.46*push+.3*whip;
  cy=1.67+.61*float;dx=3.2*Math.sin(q*3.4);d=9.31-1.42*float;y=1.75+2.99*float;
 }else if(form===7){
  const dive=peak(q,.248,.68,1.01);cx=-1.31*push+.48*whip;cy=1.42+1.16*dive;
  dx=-2.3+4.4*send;y=1.73+3.01*dive;d=9.53-1.96*push;roll=.19*dive-.095*whip;
 }else if(form===8){ // Look up from the loaded plates and follow the press.
  cx=-1.52*push+.38*whip;cy=1.18+1.04*whip;
  dx=-1.55+2.84*send;y=1.02+2.68*whip;d=9.56-1.48*push+.68*end;
  roll=-.083*push+.06*whip;
 }else if(form===9){ // Pendulum track with a short bank on release.
  const arc=flight(q,.21,.984);
  cx=-1.35*push+.43*whip;cy=1.42+.86*arc;
  dx=-2.37+4.69*send;y=2.35+1.91*arc;d=9.63-1.34*push;
  roll=.157*arc-.096*whip;
 }else{ // See the rug from above, snap down as the frog yanks it away.
  const high=peak(q,.04,.61,1.14);
  cx=-1.24*push+.36*whip;cy=1.32+.61*whip;
  dx=-2.73+4.69*send;y=2.23+5.05*high;d=9.54-2.71*high;
  roll=-.14*high+.123*whip;
 }
 // Ease from the base framing even across the frozen frames of a KO.
 const a=blend,s=hit*a;
 const aim=camera.getWorldDirection(camera.userData.sight??=camera.position.clone());
 aim.multiplyScalar(-camera.position.z/aim.z).add(camera.position);
 camera.position.x+=(cx+dx-camera.position.x)*a+.089*s*Math.cos(q*91);
 camera.position.y+=(y-camera.position.y)*a+.082*s*Math.sin(q*73);
 camera.position.z+=(d-camera.position.z)*a-.54*s;
 camera.lookAt(aim.x+(cx-aim.x)*a,aim.y+(cy-aim.y)*a,0);
 camera.rotateZ(roll*a);
}
