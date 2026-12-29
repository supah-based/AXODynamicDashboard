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
export const strides=[1.76,1.43,1.98,1.62,2.26,1.54,2.04,1.86];
const breath=[3.55,5.9,2.31,4.76,2.82,3.8,1.89,3.22];
const tempo=[2.6,1.72,3.1,2.16,2.78,2.24,3.48,2.39];
const neutral=Object.freeze({x:0,y:0,tilt:0,turn:0,nod:0,ears:0,wag:0,paw:0,open:0,blink:false,show:0,pose:null});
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

// A travelling cheer originates on the side where the play happened.
// A held score, expired event, or paused frame cannot re-trigger it.
export function reception(g){
 let energy=0,source=0,age=0;
 const react=(at,x,strength)=>{
  if(at==null||at<0)return;
  const seconds=(g.frame-at)/30;
  if(seconds<0||seconds>1.82)return;
  const amp=strength*(1-rise(seconds,.39,1.82));
  if(amp>=energy){energy=amp;source=x;age=seconds;}
 };
 for(const e of g.impacts||[]){
  if(e.kind==='out')react(e.at,e.x,1);
  if(e.kind==='parry'||e.kind==='break')react(e.at,e.x,.74);
  if(e.kind==='hit')react(e.at,e.x,[4,5,6].includes(e.move)?.84:.36);
 }
 const deposit=g.vault?.scored;
 if(deposit>=0)react(deposit,g.sky?.pads[g.vault.target===3?4:3]?.x??0,1);
 react(g.sky?.ball?.goal,g.sky?.ball?.side*10,1);
 react(g.sky?.wallet?.burnAt,0,.9);
 if(g.frame<0)return {energy:.46,source:0,age:(90+g.frame)/30};
 // At the bell the match clock freezes. Let the whole house celebrate,
 // including on a time decision with no recent impact to seed a wave.
 return g.over?{energy:1,source,age:1}:{energy,source,age};
}
