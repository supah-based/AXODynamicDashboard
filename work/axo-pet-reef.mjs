// Tidefall • continuous authoritative physics at 30 Hz, with two lives and a shrinking reef.
export const ticks=30;
export const clamp=(n,max=1)=>Number.isFinite(n)?Math.min(max,Math.max(-max,n)):0;
export function fighter(species,gear={}){
 return {species,gear,x:0,z:0,vx:0,vz:0,h:0,vy:0,damage:0,lives:2,ko:0,guard:0,pulse:0,dash:0,inv:0,stun:0,last:-1,hitAt:-1000,active:0};
}
function spawn(p,i,n){
 const angle=Math.PI*2*i/n+Math.PI;
 Object.assign(p,{x:Math.cos(angle)*2.8,z:Math.sin(angle)*2.8,vx:0,vz:0,h:0,vy:0,damage:0,inv:30,last:-1,stun:0,guard:0,dash:0,pulse:0});
}
export function reef(players){
 players.forEach((p,i)=>spawn(p,i,players.length));
 return {players,frame:-90,radius:6,over:false,winner:null};
}
export function cpu(game,i){
 const p=game.players[i],targets=game.players.filter(x=>x!==p&&x.lives);
 targets.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 const q=targets[0];if(!q)return {};
 const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z)||1,theta=game.frame*.06+i;
 const close=d<2.1,danger=Math.hypot(p.x,p.z)>game.radius*.70;
 return {x:danger?-p.x:x/d*.8+Math.cos(theta)*.4,z:danger?-p.z:z/d*.8+Math.sin(theta)*.4,
  pulse:close&&Math.sin(theta)>.1,dash:danger&&p.damage>0,jump:close&&Math.sin(theta*1.6)>.92};
}
export function advance(g,inputs){
 if(g.over||++g.frame<0)return;
 const ps=g.players;
 g.radius=6-Math.max(0,g.frame-45*ticks)/(45*ticks)*2.6;
 const attacks=[];
 for(const [i,p] of ps.entries()){
  if(!p.lives)continue;
  const u=inputs[i]||{},x=clamp(u.x),z=clamp(u.z),mag=Math.max(1,Math.hypot(x,z));
  for(const k of ['dash','pulse','stun','inv'])if(p[k]>0)p[k]--;
  if(!p.stun){
   if(x||z||u.pulse||u.jump||u.dash)p.active++;
   if(u.jump&&p.h===0)p.vy=.30;
   if(u.dash&&!p.dash&&(x||z)){
    p.vx=.52*x/mag;p.vz=.52*z/mag;p.dash=60;p.inv=Math.max(p.inv,7);
   }
   if(u.pulse&&!p.pulse){
    p.pulse=21;
    for(const [j,q] of ps.entries()){
     if(i===j||!q.lives||q.inv||q.h>p.h+1)continue;
     const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
     if(d<2.7)attacks.push({i,j,dx:d?dx/d:1,dz:d?dz/d:0});
    }
   }
   p.vx+=x/mag*.038;p.vz+=z/mag*.038;
  }
 }
 for(const {i,j,dx,dz} of attacks){
  const q=ps[j],force=.34+q.damage*.0065;
  q.vx=q.vx*.3+dx*force;q.vz=q.vz*.3+dz*force;
  q.stun=7;q.last=i;q.hitAt=g.frame;q.damage+=18;q.inv=9;
 }
 for(const [i,p] of ps.entries()){
  if(!p.lives)continue;
  p.h=Math.max(0,p.h+p.vy);p.vy=p.h?p.vy-.044:0;
  p.x+=p.vx;p.z+=p.vz;
  const drag=p.stun ? .94 : .80;p.vx*=drag;p.vz*=drag;
  if(Math.hypot(p.x,p.z)>g.radius+.18&&p.h===0){
   if(p.last>=0&&g.frame-p.hitAt<65)ps[p.last].ko++;
   p.lives--;if(p.lives)spawn(p,i,ps.length);
  }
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
 const live=ps.map((p,i)=>({...p,i})).filter(p=>p.lives).sort((a,b)=>b.lives-a.lives||b.ko-a.ko||a.damage-b.damage);
 if(live.length<=1||g.frame>=90*ticks){
  g.over=true;
  const [a,b]=live;
  if(a&&(!b||a.lives!==b.lives||a.ko!==b.ko||a.damage!==b.damage))g.winner=a.i;
 }
}
