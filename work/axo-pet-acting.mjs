// Acting is sampled, never queued. A new snapshot can replace a flourish with
// a combat pose immediately. These offsets never get written back to the room.
const tau=Math.PI*2;
const unit=x=>Math.min(1,Math.max(0,x));
const rise=(x,a,b)=>{const u=unit((x-a)/(b-a));return u*u*(3-2*u);};
const beat=(u,a,b,c)=>rise(u,a,b)*(1-rise(u,b,c));
const arc=(u,a,b)=>{const k=unit((u-a)/(b-a));return 4*k*(1-k);};
const gate=(u,a,b,c,d)=>rise(u,a,b)*(1-rise(u,c,d));
// Metres per complete left/right cycle. Use actual travel so the paws
// stay in phase on a slow approach, a moving deck or a sprint.
export const strides=[1.76,1.43,1.98,1.62,2.26,1.54,2.04,1.86,1.67,2.19];
const breath=[3.55,5.9,2.31,4.76,2.82,3.8,1.89,3.22,2.65,4.45];
const tempo=[2.6,1.72,3.1,2.16,2.78,2.24,3.48,2.39,2.76,2.19];
const neutral=Object.freeze({x:0,y:0,tilt:0,turn:0,nod:0,ears:0,wag:0,paw:0,open:0,blink:false,show:0,pose:null});
// Shoulder travel, vertical arc, rotation, delayed return and spring.
// The pet determines the weight of the movement, even with a new lineage.
const footwork=[
 [.205,.10,.17,.73,.11], // AXO rolls through the shoulders
 [.282,.04,.22,.59,.06], // Runner stays low
 [.146,.18,.27,.54,.145],// Cat springs onto one paw
 [.205,.14,.12,.89,.16], // Shiba bounds and rebounds
 [.135,.23,.15,.78,.20], // Frog uncoils
 [.287,.025,.13,.98,.04],// Penguin glides through
 [.132,.055,.10,1,.045], // Capy plants late
 [.186,.13,.31,.66,.13], // Bandit twists away
 [.168,.21,.115,.99,.08],// Chad drives vertically
 [.243,.155,.33,.79,.18] // Ape swings through
];
// The strike has already resolved. Carry the shoulders through contact,
// exchange the planted foot on link two, then settle the hips. Both the
// turn-based and the real-time games use the same normalized local clock.
export function followThrough(form,pose,u,cross=false,strength=1){
 if(!pose||!(u>=0&&u<1))return null;
 const [stride,arcHeight,yaw,weight,spring]=footwork[form];
 const hit=gate(u,0,.17,.21,.53+.26*weight)*strength;
 const turn=beat(u,0,.18+.14*weight,.86)*strength;
 const sink=beat(u,.32,.49+.18*weight,.87)*strength;
 const recover=beat(u,.62,.81,1)*strength;
 const high=pose==='rise',low=pose==='slam',kick=pose==='kick',fast=pose==='dash';
 const reach=fast?1.18:low?.43:high?.52:kick?.84:.74;
 const lift=low?-.27:high?1.4:kick?.86:fast?.21:.303;
 return {
  step:stride*reach*(hit-.31*recover),
  hop:arcHeight*lift*hit+spring*.34*recover,
  bank:(cross?-1:1)*yaw*(turn-.31*recover),
  coil:(low?1.4:high?.9:.7)*sink,
  lag:turn-.83*sink-.29*recover
 };
}
// In the Den the eyes lead the head and the ears keep moving briefly
// after the body stops. Notice, respond, then settle.
// The same samples drive the painted exposures and the skeleton.
const habits=[
 // gaze, greeting, jump height, delayed tilt, bites, shake cycles
 [.53,'reach',.085,-.16,2,1.5], // AXO checks the visitor
 [-.28,'feet',.114,-.17,3,2],   // Runner shuffles ahead
 [.46,'rest',0,.19,1,1],         // Cat accepts a scratch
 [-.47,'yay',.16,.16,3,2.5],    // Shiba offers a high paw
 [.21,'up',.31,-.08,1,1.5],     // Frog springs from a crouch
 [-.33,'feet',.045,.24,2,2],    // Penguin balances on one foot
 [.16,'rest',0,-.116,1,.5],     // Capy leans into the touch
 [-.54,'reach',.13,.18,2,2],    // Bandit checks both sides
 [.35,'yay',.069,-.075,4,2],   // Chad braces and flexes
 [-.43,'up',.26,.24,3,3]       // Ape jumps for a high five
];
export function companion(form,cue,u){
 if(!(u>=0&&u<1))return null;
 const [look,hello,lift,tilt,bites,cycles]=habits[form];
 const preload=beat(u,0,.138,.31),settle=beat(u,.6,.734,.968);
 const response=gate(u,.12,.333,.54,.82),lag=gate(u,.27,.5,.645,.97);
 const gaze=beat(u,0,.218,.622),sway=Math.sin(u*tau*cycles);
 const r={...neutral,pose:'rest',u,turn:look*gaze,tilt:tilt*response,
  ears:-.31*preload+.35*lag-.16*settle,nod:.21*preload-.2*response+.18*settle,
  wag:lag*sway*(form===3?1.38:.48),focus:look*beat(u,0,.09,.43),
  sink:.086*preload+.063*settle,smile:0};
 switch(cue){
  case 'hello':case 'train':{
   const leap=arc(u,.195,.673);
   r.y=lift*leap;
   r.x=(form===5?.21*sway:form===1?.203:form===7?-.153:.048)*response;
   r.paw=(form===0||form===7?1.63:1.04)*response;
   r.open=(form===5?1.25:.43)*response;
   r.smile=9*response;
   if(preload>.56||settle>.63&&lift>.13)r.pose='dip';
   if(response>.3)r.pose=cue==='train'?'yay':hello;
   if(form===4&&u>.458&&leap>.18&&cue==='hello')r.pose='fall';
   r.blink=(form===2||form===6)&&response>.67;
   break;
  }
  case 'snack':case 'yum':{
   const chew=gate(u,.082,.186,.52,.684);
   const bite=chew*(.5-.5*Math.cos(tau*bites*unit((u-.1)/.54)));
   const savor=beat(u,.49,.728,.972);
   r.focus=-.24*chew;r.turn*=.24;r.tilt=tilt*savor+.042*bite;
   r.nod=.24*chew+.35*bite-.31*savor;
   r.smile=8*savor-5*bite;r.sink=.059*bite;
   r.paw=1.39*chew;r.open=-.22*chew;
   r.blink=chew>.73&&bite>.36||cue==='snack'&&savor>.53;
   if(gaze>.7)r.pose='dip';
   if(cue==='yum'&&savor>.37){r.pose='yay';r.open=.97*savor;r.y=.104*arc(u,.55,.909);}
   break;
  }
  case 'splash':case 'care':{
   const happy=cue==='care',shake=sway*response;
   r.turn+=shake*.42;r.tilt+=shake*(form===3?.274:.145);
   r.ears-=.57*shake;r.wag+=.82*shake;r.open=response*(happy?.85:.57);
   r.blink=preload>.28||response>.55;r.smile=6*lag;
   if(happy&&lag>.71)r.pose='yay';
   break;
  }
  case 'light':case 'rest':{
   const sleepy=cue==='rest';
   r.nod+=(sleepy?.52:-.31)*response;
   r.blink=(sleepy?lag:settle)>.41;
   if(!sleepy){r.paw=1.8*response;if(response>.3)r.pose='reach';}
   else r.sink+=.14*response;
   break;
  }
  default:return null;
 }
 return r;
}
export function routine(form,u,win=false){
 const r={...neutral,show:gate(u,.03,.13,.86,.968),u,pose:'rest'};
 const up=beat(u,.06,.17,.27),down=beat(u,.65,.76,.9),moment=gate(u,.16,.32,.6,.81);
 const parade=win?1.18:1;
 r.y=-.065*(up+down);
 r.nod=.24*up+.15*down;
 r.ears=.24*moment-.32*down;
 r.open=moment*.55;
 const flight=arc(u,.21,.705);
 switch(form){
  case 0:{ // A bubble spirals away. Track, stretch and pop it.
   const reach=beat(u,.31,.565,.72),pop=beat(u,.565,.64,.78);
   r.turn=.56*Math.sin(7*u)*moment;r.nod+=-.46*reach+.28*pop;
   r.x=.145*reach-.082*pop;r.y+=.32*arc(u,.385,.723)*parade;
   r.tilt=.18*pop-.173*reach;r.paw=reach*1.67;r.blink=pop>.71;
   if(reach>.46)r.pose='reach';
   break;
  }
  case 1:{ // Three impatient little starts, then a short skid.
   const dart=beat(u,.42,.611,.856),brake=beat(u,.602,.7,.84);
   r.x=-.19*moment+.51*dart;r.tilt=-.29*dart+.12*brake;
   r.y+=.117*moment*Math.abs(Math.sin(u*tau*4))+.09*dart;
   r.wag=Math.sin(u*tau*4)*moment*.68;r.ears-=dart*.89;r.open+=.45*dart;
   r.turn=.42*brake;r.paw=-.87*dart;
   if(moment>.1)r.pose=dart>.47?'dash':'feet';
   if(brake>.54)r.pose='dip';
   break;
  }
  case 2:{ // Delayed royal bow and a long blink under a tilted crown.
   const bow=gate(u,.27,.46,.58,.808);
   r.x=.083*bow;r.tilt=-.27*bow+.114*up;r.turn=.37*moment;
   r.nod+=.53*bow-.17*up;r.y-=.088*bow;r.blink=bow>.6;
   r.paw=.98*moment;r.wag=.51*Math.sin(u*tau);r.open=-.14*bow;
   break;
  }
  case 3:{ // Catch a biscuit in mid-air, then shake and bounce back.
   const jump=arc(u,.18,.59),again=arc(u,.62,.862);
   r.y+=parade*(.53*jump+.217*again);r.x=.284*jump-.13*again;
   r.tilt=.24*jump-.16*again;r.nod+=-.42*jump+.22*again;
   r.wag=moment*Math.sin(tau*5*u);r.open+=.63*jump;r.paw=1.16*jump;
   if(jump>.18||again>.1)r.pose=jump>.76||again>.41?'yay':'up';
   break;
  }
  case 4:{ // Deep coil, spring up with the lotus, soft landing.
   const squat=beat(u,.01,.17,.28);
   r.y+=.67*flight*parade-.105*squat-.073*down;
   r.nod+=.39*squat-.28*flight;r.turn=Math.sin(tau*u)*flight*.61;
   r.open+=.83*flight;r.tilt=.218*flight*Math.sin(tau*u);r.paw=.6*flight;
   if(squat>.46||down>.47)r.pose='dip';
   if(flight>.11)r.pose=u<.5?'up':'fall';
   break;
  }
  case 5:{ // Check both angles, skate a figure eight, stop on a dime.
   const line=Math.sin((u-.34)*tau*1.5)*moment;
   r.x=.377*line;r.y+=.11*line*line;r.tilt=-.32*line;
   r.turn=.57*line;r.open=1.23*moment;r.nod-=.29*line;
   if(moment>.34)r.pose=line>.43?'dash':'feet';
   if(down>.46)r.pose='dip';
   break;
  }
  case 6:{ // Slow exhale with eyes shut, balance a mandarin.
   const float=gate(u,.089,.42,.54,.88);
   r.y=.22*float*parade;r.nod=-.245*float;r.ears=-.24*float;
   r.open=1.12*float;r.blink=float>.56;r.wag=.31*float;
   r.tilt=.112*Math.sin(tau*u)*float;r.x=.086*float;
   break;
  }
  case 7:{ // Watch the coin, catch it, glance over a shoulder, pocket it.
   const flip=arc(u,.22,.635),catching=beat(u,.5,.677,.757),hide=beat(u,.61,.786,.951);
   r.x=.15*catching-.201*hide;r.y+=.187*flip-.059*hide;
   r.tilt=.19*flip-.27*catching+.105*hide;r.turn=-.56*flip+.63*hide;
   r.paw=1.55*catching+.9*flip;r.nod+=-.43*flip+.31*hide;r.wag=-.69*hide;
   if(catching>.44)r.pose='reach';
   if(hide>.5)r.pose='dip';
   break;
  }
  case 8:{ // Bend the knees, clean the weight, then hold a double flex.
   const dip=beat(u,.06,.24,.41),press=gate(u,.28,.45,.69,.79);
   const flex=Math.sin(tau*u*4)*press;
   r.x=.067*press;r.y+=.138*press*parade-.083*dip+.022*flex;
   r.tilt=.088*dip-.066*press+.034*flex;r.turn=.21*flex;
   r.nod+=.38*dip-.25*press;
   if(dip>.46||down>.71)r.pose='dip';
   if(press>.16)r.pose=u<.41?'reach':'yay';
   break;
  }
  case 9:{ // Follow the banana, grab it overhead, bounce off the landing.
   const jump=arc(u,.205,.664),rebound=arc(u,.686,.856);
   r.x=.23*jump*Math.sin(u*tau)-.099*rebound;
   r.y+=parade*(.478*jump+.14*rebound);
   r.tilt=-.29*jump*Math.cos(u*tau)+.121*rebound;r.turn=.62*jump*Math.sin(tau*u);
   r.nod+=-.34*jump+.22*down;
   if(up>.58||down>.68)r.pose='dip';
   if(jump>.06)r.pose=u<.376?'up':u<.534?'reach':'fall';
   if(rebound>.37)r.pose='yay';
   break;
  }
 }
 if(win&&r.pose==='rest'&&!r.blink&&r.show<.5)r.pose='yay';
 return r;
}

export function acting(form,m){
 if(m.reduced||m.replay||(m.ended!=null&&!m.won)||m.down)return neutral;
 const time=m.clock;
 if(m.ended!=null)return routine(form,((time-m.ended)/tempo[form])%1,true);
 if(m.frame<0){
  const tick=m.frame+Math.min(1.95,30*(time-m.start));
  const u=(tick+89-form%3*3)/76;
  return u<0||u>=1?neutral:routine(form,u);
 }
 if(m.feature||m.guard||m.wind||m.stagger>.04||m.strike||m.dash||m.diving||m.recover||m.pose)return neutral;
 const r={...neutral};
 const free=1-Math.max(m.air,m.run,m.land,m.skid);
 const wave=Math.sin(breath[form]*time+form);
 const gaze=Math.sin(time*1.56+form)*free;
 const stride=m.step,bound=m.stepUp,air=m.air;
 const beat2=Math.sin(time*7.9+form);
 // Delay the ears and gaze relative to the feet and tail.
 r.ears=.135*wave*free+.22*stride+.21*air-.37*m.land;
 r.wag=.35*stride+.19*gaze;
 r.nod=.09*wave*free-.15*air+.23*m.land;
 r.y=.015*wave*free;
 switch(form){
  case 0:
   r.tilt=.083*gaze-.043*stride;r.turn=.32*gaze;r.paw=.31*free;
   r.ears+=.11*Math.sin(time*5.7);break;
  case 1:
   r.tilt=-.154*m.run+.041*beat2*free-.178*air;
   r.y+=.034*bound+.044*free*Math.abs(beat2);r.paw=-.89*m.run;r.ears-=.52*m.run;break;
  case 2:
   r.tilt=.061*free+.053*m.swing+.21*air;r.nod-=.185*free;
   r.wag+=.47*Math.sin(time*2.7);r.paw=.26*free;r.y+=.062*bound;break;
  case 3:
   r.y+=.097*bound+.056*Math.max(0,wave)*free;r.tilt=.082*stride+.05*wave*free;
   r.wag+=.62*Math.sin(time*15);r.open=.31*air+.16*free;break;
  case 4:
   r.y+=.156*bound-.059*m.land;r.tilt=-.129*m.swing+.16*air;
   r.open=air*.72;r.nod+=.185*(m.run-bound);break;
  case 5:
   r.x=.056*stride;r.tilt=.153*stride-.07*m.run-.12*air;
   r.open=.83*m.run+.32*free;r.turn=Math.round(gaze)*.18;break;
  case 6:
   r.y+=.018*free*wave-.036*bound;r.tilt=.049*wave+.066*stride;
   r.nod-=.112*free;r.blink=free>.94&&wave<-.905;break;
  case 7:
   r.x=.054*gaze;r.tilt=-.083*m.run-.071*gaze+.14*air;
   r.turn=.46*gaze;r.wag+=.3*beat2;r.paw=.34*free+.23*m.run;break;
  case 8:
   r.y+=.025*free*wave-.039*m.land;r.x=.037*stride;
   r.tilt=-.09*m.run+.053*stride;r.turn=.21*gaze;r.nod-=.145*free;break;
  case 9:
   r.x=.086*stride;r.y+=.102*bound+.027*wave*free;
   r.tilt=.16*m.swing-.166*air+.094*gaze;r.turn=-.26*stride;break;
 }
 return r;
}

// The same actions drive separately painted exposures and the ink rig.
export function expression(g,r){
 if(!r.pose){if(r.blink)g.blink=true;return g;}
 const p=r.pose;
 return {idle:r.nod,twist:r.turn,flap:r.ears,lift:r.y,step:Math.cos(r.u*28),
  win:p==='yay'?1:0,blink:r.blink,phase:(r.u*4)%1,run:p==='feet'?1:0,
  land:p==='dip'?1:0,rush:p==='dash',upper:p==='reach',air:p==='up'||p==='fall',fall:p==='fall'};
}
