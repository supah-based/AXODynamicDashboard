// Objective state is owned by the match clock, both offline and in signed rooms.
// Ante previews never enter the simulation. Gems are just team points.
import {ticks,hasShield} from './axo-pet-field.mjs';

export const vaultGoal=5,whaleLimit=25*ticks,segments=9,waveRadius=5.8;
export const teamNames=['Mint','Rose'];
export const teamColors=['#67ffbe','#ff85ba'];
export const hostile=(p,q)=>p!==q&&(p.side==null||p.side!==q.side);
export const wins=(g,i)=>g.winners?.includes(i)??g.winner===i;
export const floorSlot=(x,width)=>Math.min(segments-1,Math.max(0,Math.floor((x/width+1)*segments/2)));
export const hole=(tile,frame)=>!!tile&&tile.fall>0&&frame>=tile.fall&&frame<tile.returnAt;
export const warning=(tile,frame)=>tile.fall>frame;
export function startHeist(g){
 if(g.mode==='vault'){
  g.players.forEach((p,i)=>{p.side=i%2;});
  g.vault={score:[0,0],target:3,carrier:null,x:0,h:1.04,vx:0,vy:0,wait:0,pickup:0,scored:-200,loose:-200,flight:null,relay:null,assist:null};
 }
 if(g.mode==='rugfall')g.rugs=Array.from({length:segments},()=>({fall:0,returnAt:0}));
 if(g.mode==='whale'){
  g.hunt={turn:0,at:0,elapsed:0,wave:null,cancelled:-100,survival:g.players.map(()=>0),dealt:g.players.map(()=>0)};
  setRoles(g);
 }
}
export function throwGem(g,p,x){
 const v=g.vault;
 if(!v||g.players[v.carrier]!==p)return;
 const ally=g.players.find(q=>q!==p&&q.side===p.side&&q.lives);
 const dir=Math.sign(x)||Math.sign(ally?ally.x-p.x:p.aimX)||1;
 const lead=ally&&dir*(ally.x-p.x)>0&&Math.abs(ally.x-p.x)<11;
 // Aim once. A running partner can meet the pass or dodge out of its path,
 // and a rival can always intercept. Never steer through walls in flight.
 const dx=lead?ally.x-p.x+Math.max(-.61,Math.min(.61,ally.vx*3)):0;
 const time=lead?Math.max(9,Math.ceil(Math.abs(dx)/.47)):17;
 const vx=lead?dx/time:dir*.48;
 const vy=lead?Math.min(.5,(ally.h-p.h-.29)/time+.014*(time-1)):.263;
 Object.assign(v,{flight:{time},relay:null,pass:g.frame,last:v.carrier,carrier:null,x:p.x,h:p.h+1.15,vx,vy,pickup:g.frame+3});
}
export function dropGem(g,i){
 const v=g.vault;if(!v||v.carrier!==i)return;
 const p=g.players[i];
 Object.assign(v,{flight:null,relay:null,last:i,carrier:null,x:p.x,h:p.h+1,vx:-p.vx*.29,vy:.24,pickup:g.frame+4,loose:g.frame});
}
const heavy=e=>e.kind==='hit'&&(e.damage>=18||[3,5,9,13].includes(e.move));
function vaultTick(g,width){
 const v=g.vault,pad=g.sky.pads[v.target];
 if(v.wait){v.wait--;return;}
 const p=g.players[v.carrier];
 if(p){
  if(!p.lives||g.impacts.some(e=>e.at===g.frame&&e.j===v.carrier&&heavy(e)))dropGem(g,v.carrier);
  else{
   v.x=p.x;v.h=p.h+2.36;
   if(p.deck===v.target&&Math.abs(pad.x-p.x)<pad.w+.09&&!p.stun){
    v.score[p.side]++;p.bags++;
    const assist=v.relay?.to===v.carrier?v.relay.from:null;
    Object.assign(v,{assist,relay:null,scored:g.frame,by:p.side,target:v.target===3?4:3,carrier:null,wait:31,x:0,h:.87,vx:0,vy:0,last:null});
   }
   return;
  }
 }
 const before=v.h;
 v.x+=v.vx;v.h+=v.vy;v.vy-=.028;
 if(v.vy<=0)for(const d of g.sky.pads){
  if(Math.abs(v.x-d.x)<d.w&&before>=d.h+.51&&v.h<d.h+.51){v.h=d.h+.51;v.vy=0;v.vx*=.85;v.flight=null;}
 }
 if(v.h<.52){v.h=.52;v.vy=0;v.vx*=.8;v.flight=null;}
 if(Math.abs(v.x)>width+.36){Object.assign(v,{flight:null,x:0,h:.84,vx:0,vy:0,wait:15,last:null});return;}
 if(g.frame<v.pickup)return;
 const options=g.players.map((a,i)=>({i,a,d:Math.hypot(a.x-v.x,a.h+.86-v.h)}))
  .filter(({i,a,d})=>a.lives&&!a.stun&&d<1.17&&(i!==v.last||g.frame>=v.pickup+8)).sort((a,b)=>a.d-b.d);
 // No seat priority on a genuinely simultaneous touch.
 if(!options.length||options[1]&&options[1].d-options[0].d<=.001)return;
 const {i,a}=options[0],sender=g.players[v.last];
 // A direct catch primes a single grounded jump. The same boolean already
 // powers Spring Loaded, so relays cannot stack or refresh an air recovery.
 if(v.flight&&sender?.lives&&sender!==a&&sender.side===a.side){
  v.relay={at:g.frame,from:v.last,to:i};
  a.springJump=true;
 }
 v.carrier=i;v.flight=null;
 v.x=a.x;v.h=a.h+2.36;v.vx=v.vy=0;
}
function crack(g,index){
 const tile=g.rugs[index];
 if(tile.returnAt>g.frame||g.rugs.filter(t=>t.returnAt<=g.frame).length<=2)return;
 tile.fall=g.frame+ticks;tile.returnAt=tile.fall+5*ticks;
}
export function rugTick(g,width){
 for(const p of g.players){
  if(!p.lives||p.struckAt!==g.frame||p.swing!==13)continue;
  const k=floorSlot(p.x,width);crack(g,k);p.cracked=g.frame;
 }
 // The anonymous team also pulls a rug every few seconds, even if everyone camps.
 if(g.frame>=90&&g.frame%(g.frame<900?78:48)===0){
  const ps=g.players.filter(p=>p.lives);
  if(!ps.length)return;
  const k=floorSlot(ps[Math.floor(g.frame/48)%ps.length].x,width);
  for(let n=0;n<segments;n++){
   const j=(k+n*5)%segments;
   if(g.rugs[j].returnAt<=g.frame){crack(g,j);break;}
  }
 }
}
function setRoles(g){
 const h=g.hunt;
 g.players.forEach((p,i)=>{p.side=i===h.turn?1:0;});
 h.wave=null;h.elapsed=0;h.at=Math.max(0,g.frame);h.cancelled=-100;
}
function huntTick(g,restart){
 const h=g.hunt,lead=g.players[h.turn];
 const elapsed=g.frame-h.at;
 const hits=g.impacts.filter(e=>e.kind==='hit'&&e.at===g.frame);
 for(const e of hits)h.dealt[e.i]+=e.damage;
 h.elapsed=Math.min(elapsed,whaleLimit);
 h.survival[h.turn]=h.elapsed;
 if(!lead.lives||h.elapsed>=whaleLimit){
  if(lead.lives)lead.lives=2;
  do{h.turn++;}while(h.turn<g.players.length&&g.players[h.turn].forfeit);
  if(h.turn>=g.players.length){
   h.turn=g.players.length-1;h.wave=null;g.over=true;
   const ranking=g.players.map((_,i)=>i).filter(i=>!g.players[i].forfeit);
   const cmp=(i,j)=>h.survival[j]-h.survival[i]||h.dealt[j]-h.dealt[i];
   ranking.sort(cmp);g.winner=ranking.length&&(ranking.length===1||cmp(ranking[0],ranking[1]))?ranking[0]:null;
   return;
  }
  setRoles(g);restart();return;
 }
 if(elapsed%153===79)h.wave={x:lead.x,z:lead.z,at:g.frame+38};
 const w=h.wave;if(!w)return;
 if(g.frame<w.at&&hits.some(e=>e.j===h.turn&&heavy(e))){h.cancelled=g.frame;h.wave=null;return;}
 if(g.frame===w.at)for(const p of g.players){
  if(p===lead||!p.lives||p.inv||p.h>.73)continue;
  const dx=p.x-w.x,dz=p.z-w.z,d=Math.hypot(dx,dz);
  if(d>waveRadius||hasShield(p))continue;
  const force=p.blocking?.14:.44;
  p.vx=force*(d?dx/d:1);p.vz=d?force*dz/d:0;p.vy=.23;
  p.last=h.turn;p.hitAt=g.frame;p.inv=10;p.stun=5;p.damage+=14;h.dealt[h.turn]+=14;
 }
 if(g.frame>w.at+13)h.wave=null;
}
export function finishHeist(g,width,restart){
 if(g.hunt){huntTick(g,restart);return true;}
 if(!g.vault)return false;
 vaultTick(g,width);
 const v=g.vault,alive=[0,1].map(s=>g.players.some(p=>p.side===s&&p.lives));
 if(!alive.every(Boolean)||Math.max(...v.score)>=vaultGoal||g.frame>=ticks*90){
  g.over=true;
  const diff=Number(alive[0])-Number(alive[1])||v.score[0]-v.score[1];
  v.winner=diff>0?0:diff<0?1:null;
  g.winners=g.players.flatMap((p,i)=>p.side===v.winner&&p.lives?[i]:[]);
  g.winner=g.winners[0]??null;
 }
 return true;
}
