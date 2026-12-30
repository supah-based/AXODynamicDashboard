// Private competitions run one active bout at a time. Seats are stable across
// bouts and reconnections. Public snapshots never contain owners or sockets.
import {modes,modeOf,capacity,fighter,reef,advance} from './axo-pet-reef.mjs';
export const formats={
 match:{name:'Match',detail:'One round. Vote for a rematch.'},
 challenge:{name:'Challenge',detail:'Two rivals. First to two wins.'},
 cup:{name:'Tournament',detail:'Four pets. Two semifinals and a final. Watch between your bouts.'}
};
export function settings(mode,style='match',ante=0){
 if(mode!==modeOf(mode)||!Object.hasOwn(formats,style)||typeof style!=='string')return null;
 if(!Number.isSafeInteger(ante)||ante<0||ante>1000000000)return null;
 if(style!=='match'&&modes[mode].min===4)return null;
 const max=style==='cup'?4:style==='challenge'?2:capacity(mode);
 return {style,ante,max,min:style==='match'?modes[mode].min||2:max};
}
export function eventState(r){
 if(r.style==='match')return;
 return {style:r.style,pair:r.pair||[],round:r.round||0,history:r.history||[],score:r.score||[],winner:r.champion,
  finished:!!r.finished,next:r.pause==null?null:Math.ceil(r.pause/30),
  lineup:r.seats.map(s=>({species:s.fighter.species,gear:{form:s.fighter.gear.form||0},online:!!s.socket}))};
}
export function startBout(r){
 r.score??=[0,0];r.history??=[];r.round??=0;
 const bracket=r.style==='cup';
 r.pair=bracket?(r.round===0?[0,1]:r.round===1?[2,3]:[r.history[0].winner,r.history[1].winner]):r.seats.map((_,i)=>i);
 const ps=r.pair.map(i=>{
  const seat=r.seats[i],old=seat.fighter;
  seat.fighter=fighter(old.species,old.gear,old.level,old.trait,old.passive,old.styleRoll);seat.pending=null;seat.input={};
  return seat.fighter;
 });
 r.game=reef(ps,r.mode,r.arcade);r.pause=null;
}
export function stepRoom(r,inputs,now){
 if(r.finished)return;
 if(r.pause!=null){
  if(--r.pause===0)startBout(r);
  return;
 }
 const g=r.game;
 for(const [j,i] of r.pair.entries()){
  const seat=r.seats[i];
  if(!seat.socket&&now-seat.left>15000){
   g.players[j].lives=0;g.players[j].forfeit=true;
  }
 }
 advance(g,r.pair.map(i=>inputs[i]||{}));
 if(!g.over)return;
 for(const i of r.pair){
  const s=r.seats[i];s.participation=(s.participation||0)+s.fighter.active;
 }
 if(r.style==='match'){r.finished=true;return;}
 const winner=g.winner==null?null:r.pair[g.winner];
 // A disconnected fighter cannot claim a round. A genuine tie replays the
 // same pairing. No random promotion in a tied semifinal.
 const abandoned=r.pair.every(i=>r.seats[i].fighter.forfeit);
 if(abandoned){r.finished=true;r.champion=null;return;}
 if(winner!=null){
  r.history.push({pair:r.pair,winner});
  if(r.style==='challenge')r.score[winner]++;
  r.round++;
  if(r.style==='cup'?r.round===3:r.score[winner]===2){
   r.champion=winner;r.finished=true;return;
  }
 }
 r.pause=8*30;
}
