// Keep a short visual history off the wire. Only a deciding ring-out
// publishes a two-fighter replay, after the room has settled the result.
const history=new WeakMap();
const keys=['x','h','z','vx','vy','vz','deck','stun','pulse','swing','cast','charge','burst','struckAt','hitAt','aimX','aimZ','blocking','evade','inv','guard'];
const smooth=x=>x*x*(3-2*x);
const unit=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,t)=>a+(b-a)*t;
function pack(p){
 return keys.map(k=>Math.round((p[k]||0)*1000)/1000||0);
}
export function recordFinish(g,remaining){
 if(!g.players.some(p=>p.lives<=1))return;
 let tape=history.get(g);
 if(!tape){tape=[];history.set(g,tape);}
 tape.push({at:g.frame,poses:g.players.map(pack),hits:g.impacts.filter(e=>e.at===g.frame&&e.kind==='hit')});
 if(tape.length>32)tape.shift();
 if(!g.over)return;
 history.delete(g);
 if(remaining!==1||g.winner==null||tape.length<3)return;
 const out=g.impacts.findLast(e=>e.kind==='out'&&e.at===g.frame&&!g.players[e.j].lives);
 if(!out)return;
 const v=out.j,a=g.winner;
 const hit=g.sky?.wallet?.burnAt===g.frame?null:tape.flatMap(f=>f.hits).findLast(e=>e.i===a&&e.j===v&&g.players[v].hitAt===e.at);
 // A fall still gets a short send-off. Never credit an unrelated attack.
 const frames=tape.filter(f=>f.at>=(hit?hit.at-5:g.frame-12));
 g.finish={a,v,hit:hit||null,start:frames[0].at,poses:frames.map(f=>[f.poses[a],f.poses[v]])};
}
export const cutMs=2360;
export const contactMs=380;
export const outMs=1780;

// Interpolate actual positions on a playback clock. No extra physics, inputs,
// damage, progress, room clock changes or XP can be produced by this view.
export function finishFrame(game,ms){
 const {a,v,start,poses,hit}=game.finish;
 const end=poses.length-1,contact=hit?hit.at-start:Math.floor(end*.28);
 const linger=contact+Math.min(2.9,(end-contact)*.45);
 const u=unit((ms-contactMs)/560),fly=unit((ms-940)/(outMs-940));
 const frame=ms<contactMs?mix(0,contact,unit(ms/contactMs)):
  ms<940?mix(contact,linger,u):mix(linger,end,.4*fly+.6*fly*fly);
 const index=Math.floor(frame),left=poses[index],right=poses[Math.min(end,index+1)];
 const players=game.players.map((p,i)=>{
  if(i!==a&&i!==v)return {...p,lives:0};
  const b=i===a?0:1,body={...p,lives:1};
  keys.forEach((key,k)=>{body[key]=k<6?mix(left[b][k],right[b][k],frame-index):left[b][k];});
  return body;
 });
 const show=hit&&frame>=contact;
 const t=unit(ms/cutMs);
 return {...game,frame:start+index,over:false,players,serial:show?hit.id:0,impacts:show?[hit]:[],
  cut:{ms,t,a,v,focus:hit?mix(.49,.82,smooth(fly)):1,
   close:smooth(unit(ms/310))*(1-smooth(unit((ms-outMs-130)/450))),
   time:(start+frame)/30}};
}

// The turn duel stretches the instant of the decisive blow. Positions,
// the damage display and audio all share the same impact marks.
export function duelClock(original,last,battle){
 if(!last||!battle||battle.hp>0&&battle.enemy>0)return original;
 const at=battle.enemy?original.counter:original.impact;
 const contact=original.ms*at,tail=original.ms-contact;
 const hold=660,ms=original.ms+hold;
 return {...original,ms,impact:original.impact*original.ms/ms,counter:(original.counter*original.ms+(battle.enemy?0:hold))/ms,
  beat:elapsed=>{
   if(elapsed<=contact)return elapsed/original.ms;
   if(elapsed<=contact+hold)return at+.067*(elapsed-contact)/hold;
   return at+.067+(1-at-.067)*(elapsed-contact-hold)/tail;
  }};
}
