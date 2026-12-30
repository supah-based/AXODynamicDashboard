// Fit the heads, feet and objective in perspective, not just ground X/Z.
// Ease inward slowly. Outward movement can outrun easing during a launch,
// so require a smaller instantaneous safety margin as well.
import {skyWidth,goalX,goalY} from './axo-pet-sky.mjs';
const slope=Math.tan(33*Math.PI/360);
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
const follow=(a,b,ms,lag)=>a+(b-a)*(1-Math.exp(-ms/lag));
// Portrait players see a close follow shot. Give them one navigable target
// from the current rules, without drawing a pointer toward a hazard.
export function routeTarget(g,seat){
 const pilot=g.players[seat];
 if(!pilot?.lives||g.over||g.tour||g.frame<0)return null;
 const {ball,wallet,beacon,pads}=g.sky||{};
 const marker=(p,label,rise=0)=>p&&({x:p.x,h:(p.h??0)+rise,z:p.z??0,label});
 if(g.vault){
  const v=g.vault;
  if(v.wait)return null;
  return v.carrier===seat?marker(pads[v.target],'BANK',.6):marker(v,'GEM');
 }
 if(ball)return ball.wait?null:marker(ball,'BALL');
 if(beacon)return marker(pads[beacon.pad],'GOLD',.6);
 if(wallet&&wallet.owner!=null&&wallet.owner!==seat)return marker(g.players[wallet.owner],'HOT',1);
 if(g.hunt&&g.hunt.turn!==seat)return marker(g.players[g.hunt.turn],'WHALE',1);
 if(g.mode==='diamond'||g.mode==='bags')return marker(g.event,g.mode==='bags'?'COIN':'ZONE',.5);
 if(g.players.length===2){
  const rival=g.players[1-seat];
  if(rival?.lives)return marker(rival,'RIVAL',.9);
 }
 return null;
}
export function framing(state,g,aspect,dt,fixed=false,focusSeat=-1){
 const sky=!!g.sky,wide=fixed||g.over||g.frame<0;
 // The lab needs a close, side-on look at both fighters. A stationary
 // reduced-motion view keeps its centre fixed on the reset positions.
 if(g.lab&&fixed)return {x:0,y:1.28,z:0,pitch:.39,distance:Math.max(9.8,9.3/aspect)};
 const pts=[];
 const pilot=g.players[focusSeat];
 // A vertical phone cannot frame two distant ledges at a readable scale.
 // Keep a full first look, then track the player with a little travel lead.
 // The tactical map still covers the full arena. Eliminations return to wide.
 const followPet=!g.lab&&!wide&&pilot?.lives&&aspect<1.12;
 const add=(x,h,z,r=0)=>{pts.push([x-r,h-r,z],[x+r,h+r,z]);};
 const useStatic=fixed;
 for(const p of g.players)if(p.lives&&!useStatic&&(!followPet||p===pilot)){
  add(p.x,p.h+(g.hunt&&p.side?1.52:.89),p.z,g.hunt&&p.side?2.02:1.32);
  add(p.x+p.vx*2.9,p.h+Math.max(p.vy,0)*3+1.6,p.z+p.vz*2.9,.55);
 }
 if(wide||!pts.length){
  if(sky){add(-skyWidth-.22,-.3,0,.7);add(skyWidth+.22,7.88,0,.85);}
  else for(let j=0;j<12;j++){
   const k=j*Math.PI/6;
   add(g.stretch*g.radius*Math.cos(k),.82,g.radius*Math.sin(k),1.04);
  }
 }else if(followPet){
  if(sky){
   const edge=clamp(pilot.x,-skyWidth+4.4,skyWidth-4.4);
   add(edge,0,0);add(edge,8,0);
  }
 }else{
  const {ball,beacon,pads}=g.sky||{};
  if(g.sky?.wallet?.owner!=null){const p=g.players[g.sky.wallet.owner];add(p.x,p.h+2.39,.45,.83);}
  if(g.vault){
   const v=g.vault,d=pads[v.target];add(v.x,v.h,0,.72);add(d.x,d.h+1,0,1.36);
  }
  if(g.rugs){add(-skyWidth,-.2,0,.36);add(skyWidth,-.2,0,.36);}
  if(ball){
   add(ball.x,ball.h,0,.73);
   // Leave the scoring lanes in frame. Pull in gently on an active drive.
   const dir=ball.wait?ball.side:Math.abs(ball.vx)>.13?Math.sign(ball.vx):0;
   for(const side of [-1,1])if(!dir||dir===side)add(side*goalX,goalY,0,1.63);
  }
  if(beacon){
   const a=pads[beacon.pad];
   add(a.x-a.w,a.h,0,.21);add(a.x+a.w,a.h,0,.21);
   add(a.x,a.h+1,0,1.01);
   if(beacon.upcoming!=null){
    const dest=pads[beacon.upcoming];add(dest.x,dest.h+.44,0,1);
   }
  }
  if(g.event)add(g.event.x,.65,g.event.z,g.event.radius||.76);
  // Keep the bottom warning strip visible without chasing every pickup.
  if(g.sky?.storm)add(0,.1,0,.48);
 }
 const bounds=k=>[Math.min(...pts.map(v=>v[k])),Math.max(...pts.map(v=>v[k]))];
 const [left,right]=bounds(0),[bottom,top]=bounds(1),[back,front]=bounds(2);
 const ms=clamp(dt,0,80),lag=187;
 const limit=sky?skyWidth-4.1:g.radius*g.stretch;
 const x=followPet?clamp(pilot.x+clamp(pilot.vx*4.6,-1.3,1.3),-limit,limit):wide?0:clamp((left+right)*.44,-5.7,5.7);
 const y=sky?wide?3.5:Math.max(1.96,(bottom+top)*.5):wide?.78:Math.max(.7,(bottom+top)*.38);
 const z=wide?0:(back+front)*.39;
 const spread=(right-left)/Math.max(1.1,aspect);
 const pitch=g.lab?.39:sky?.158:wide?.73:clamp(.556+.019*spread+.014*(front-back),.6,.79);
 const fresh=state.frame==null||state.frame>g.frame||state.fixed!==fixed;
 for(const [key,goal] of Object.entries({x,y,z,pitch})){
  state[key]=fresh||fixed?goal:follow(state[key],goal,ms,followPet?130:lag);
 }
 const cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
 const required=factor=>{
  let d=0;
  for(const [cx,cy,cz] of pts){
   const h=cy-state.y,depth=cz-state.z;
   const field=Math.max(Math.abs(cx-state.x)/aspect,Math.abs(h*cp-depth*sp));
   d=Math.max(d,h*sp+depth*cp+field*factor/slope);
  }
  return d;
 };
 const minimum=g.lab?Math.max(8.7,7.8/aspect):followPet?Math.max(sky?17:15,(sky?10.3:9.6)/aspect):sky?Math.max(14.5,17/aspect):Math.max(14.1,14.4/aspect);
 const desired=Math.max(minimum,required(1.18));
 const zoom=fresh||fixed?desired:follow(state.distance,desired,ms,desired>state.distance?96:496);
 state.distance=Math.max(zoom,required(1.032));
 state.frame=g.frame;state.fixed=fixed;
 return state;
}
