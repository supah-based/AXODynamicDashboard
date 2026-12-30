import assert from 'node:assert/strict';
import {reef,advance,cpu,fighter} from './axo-pet-reef.mjs';
import {throwGem,finishHeist,dropGem} from './axo-pet-heists.mjs';
import {goalX,goalY,goalRadius,objectives,skyWidth} from './axo-pet-sky.mjs';

function room(mode='vault'){
 const g=reef([0,1,2,3].map(i=>fighter(i,{form:i})),mode,false);
 g.frame=100;
 g.players.forEach((p,i)=>Object.assign(p,{x:[-5,8,4,-8][i],inv:0}));
 if(g.vault)g.vault.carrier=0;
 return g;
}
function receive(){
 const g=room(),v=g.vault;
 advance(g,[{dash:true,x:1}]);
 assert(v.flight);assert.equal(v.carrier,null);
 for(let i=0;i<24&&v.carrier==null;i++)advance(g,[]);
 assert.equal(v.carrier,2);assert.equal(v.flight,null);
 assert.deepEqual(v.relay,{from:0,to:2,at:g.frame});
 return g;
}
function deposit(g,i){
 const {target}=g.vault,d=g.sky.pads[target];
 Object.assign(g.players[i],{x:d.x,h:d.h,deck:target,vy:0});
 finishHeist(g,skyWidth);
}
{
 const g=receive(),a=g.players[2];
 assert(a.springJump);
 advance(g,[{},{},{jump:true}]);
 assert(a.h>.5&&!a.springJump);assert.equal(a.airUsed,0);
 deposit(g,2);
 assert.equal(g.vault.assist,0);assert.equal(g.vault.relay,null);
 assert.deepEqual(g.vault.score,[1,0]);
 assert.equal(g.players[0].bags,0);assert.equal(g.players[2].bags,1);
}
{
 const g=receive();
 dropGem(g,2);
 assert.equal(g.vault.relay,null);
 g.vault.carrier=2;deposit(g,2);
 assert.equal(g.vault.assist,null,'A dropped gem cancels assist credit');
}
{
 const g=room(),[a,b,c]=g.players;
 b.x=0;b.h=1.6;
 throwGem(g,a,1);
 for(let i=0;i<19&&g.vault.carrier==null;i++){g.frame++;finishHeist(g,skyWidth);}
 assert.equal(g.vault.carrier,1,'A rival can intercept the flight');
 assert(!b.springJump&&!c.springJump&&!g.vault.relay);
}
{
 const g=room(),[a,,c]=g.players;
 throwGem(g,a,1);c.x=-8;
 // Let the gem bounce unclaimed, then pick it up beside the landing.
 for(let i=0;i<24;i++){g.frame++;finishHeist(g,skyWidth);}
 assert(!g.vault.flight&&!g.vault.relay);assert.equal(g.vault.carrier,null);
 c.x=g.vault.x;g.frame++;finishHeist(g,skyWidth);
 assert.equal(g.vault.carrier,2);assert(!c.springJump);
}
{
 const g=room(),[a,b,c]=g.players;
 throwGem(g,a,1);b.x=c.x;
 for(let i=0;i<19;i++){g.frame++;finishHeist(g,skyWidth);}
 assert.equal(g.vault.carrier,null,'An exact tie awards neither team the gem');
}
{
 const g=room('ball'),b=g.sky.ball;
 // A keeper at the crossing fires a real ballistic return. No points
 // until the opposite goal is actually reached.
 g.players[1].x=goalX-.43;
 Object.assign(b,{x:goalX-.11,h:goalY,vx:.49,owner:0});
 advance(g,[{},{block:true}]);
 assert(b.save.perfect&&b.save.by===1&&b.vx<-.49&&!g.players[1].perfect);
 assert.equal(b.returns,1);assert.equal(g.players[1].bags,0);
 for(let i=0;i<40&&!b.wait;i++)advance(g,[]);
 assert.equal(b.scorer,1);assert.equal(b.side,-1);
 assert.equal(b.save,null);assert.equal(b.returns,0);
 assert.equal(g.players[1].bags,1);
}
{
 const g=room('ball'),b=g.sky.ball;
 for(let i=0;i<9;i++)advance(g,[{},{block:true}]);
 Object.assign(b,{x:7,h:1,vx:.46,owner:0});
 advance(g,[{},{block:true}]);
 assert.equal(b.save.perfect,false,'Holding guard still saves without a power return');
 assert.equal(b.owner,1);assert(b.vx<0&&Math.abs(b.vx)<.46);
}
{
 const g=room('ball'),b=g.sky.ball;
 // Swept saves follow actual contact order even when the nearest player
 // has a higher seat index. Simultaneous touches are neutral.
 for(const [x,expected] of [[1.48,2],[1.68,null]]){
  Object.assign(g.players[1],{x:1.68,blocking:true});
  Object.assign(g.players[2],{x,blocking:true});
  Object.assign(b,{x:0,h:.86,vx:.56,vy:0,owner:0,rebound:0});
  objectives(g);
  assert.equal(b.owner,expected);assert(b.vx<0);
 }
}
{
 for(const direction of [1,-1]){
  const g=room('ball'),b=g.sky.ball;
  Object.assign(b,{x:direction*(goalX-.05),h:goalY+goalRadius-.06,vx:direction*.56,vy:.3,owner:0});
  objectives(g);assert.equal(b.scorer,0,'The ball crossed inside the gate before rising above it');
  Object.assign(b,{x:direction*(goalX-.05),h:goalY+goalRadius+.06,vx:direction*.56,vy:-.3,owner:1,wait:0});
  objectives(g);assert.equal(g.players[1].bags,0,'Late descent cannot turn a missed shot into a goal');
 }
}
{
 const g=room(),[a,,c]=g.players;
 g.frame=123;a.x=3;c.x=-6;c.h=3;
 const u=cpu(g,0);
 assert(u.dash&&u.x<0,'A clear outlet is worth a pass');
 advance(g,[u]);assert(g.vault.flight);
 const response=cpu(g,2);
 assert.equal(response.x,0,'A receiver stays at the predicted catch point');
}
console.log('PASS Vault relays, interceptions, assist rules, bot lanes, Launchball parries, swept shields and both gate crossings.');
