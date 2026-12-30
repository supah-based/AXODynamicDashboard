import assert from 'node:assert/strict';
import {advance,capacity,cpu,fighter,modes,reef,ticks} from './axo-pet-reef.mjs';
import {blocked,collect,crack,fieldTick,grant,powers,supplyGoal} from './axo-pet-field.mjs';
import {skyTick} from './axo-pet-sky.mjs';
import {defense} from './axo-pet-combat.mjs';

function room(mode='duel'){
 const ps=Array.from({length:capacity(mode)},(_,j)=>fighter(j,{form:j}));
 const g=reef(ps,mode);
 g.frame=0;
 for(const [j,p] of ps.entries())Object.assign(p,{x:j*1.89,z:0,inv:0});
 return g;
}
function play(g,n,a={},b={}){
 for(let f=0;f<n;f++)advance(g,[a,b]);
}
const capsule=(kind,x=0)=>({kind,x,z:0,ready:0,until:300});

// Every mode has a complete cycle, regardless of whether a player picks
// up the previous capsule. Moving pads carry the item at all times.
for(const mode of Object.keys(modes)){
 const g=room(mode),cycle=new Set();
 for(g.frame=0;g.frame<45*ticks;g.frame++){
  if(g.sky)skyTick(g);
  fieldTick(g);
  for(const d of g.field.drops){
   if(g.frame===d.ready)cycle.add(d.kind);
   if(d.pad==null)continue;
   const o=(g.sky?.pads||g.field.props)[d.pad];
   assert.equal(d.h,o.h);
   assert.equal(d.x,o.x);
   if(g.vault)assert(![3,4].includes(d.pad));
   assert.notEqual(d.pad,g.sky?.beacon?.pad);
  }
 }
 assert.deepEqual(cycle,new Set(Object.keys(powers)),mode);
}
{
 // Striking a box does not attack through it. Resolve all such contacts
 // against intact cover, then allow both chests and regular loot at once.
 const g=room(),[a]=g.players,[left,right]=g.field.props;
 Object.assign(left,{x:1.2,z:0});Object.assign(right,{x:2.55,z:0});
 const hit={i:0,move:4,skill:{range:4}};
 assert(!blocked(g,a,left));assert(blocked(g,a,right));
 crack(g,[hit]);assert.equal(left.hp,0);assert.equal(right.hp,2);
 assert.equal(g.field.drops.length,1);
 crack(g,[hit]);assert.equal(right.hp,0);
 assert.equal(g.field.drops.length,2);
 assert.equal(g.field.drops[0].kind,g.field.drops[1].kind);
 g.frame=2*ticks;fieldTick(g);
 assert.equal(g.field.drops.length,3);
}
{
 // Ties remain on the field. Another player may claim a capsule while a
 // charged rival guards it. An instant effect doesn't discard a charge.
 const g=room(),[a,b]=g.players;
 a.x=-.8;b.x=.82;
 g.field.drops=[capsule('blink')];collect(g);
 assert.equal(g.field.lastPickup,null);
 b.x=.89;collect(g);
 assert.deepEqual(g.field.lastPickup,{at:0,i:0,kind:'blink',x:0,z:0,h:0});
 g.field.drops=[capsule('pump')];collect(g);
 assert.equal(a.buff,'blink');assert.equal(b.buff,'pump');
 a.damage=50;g.field.drops=[capsule('heal')];collect(g);
 assert.equal(a.buff,'blink');assert.equal(a.damage,14);
 g.field.drops=[capsule('buyback')];collect(g);
 assert.equal(g.field.drops.length,1);
 a.left=1;g.frame++;fieldTick(g);collect(g);
 assert.equal(a.buff,'buyback');
}
{
 const g=room(),[a]=g.players;
 grant(a,'blink');
 play(g,10,{dash:true,x:-1});
 assert.equal(a.buff,'blink','Holding the first dodge saves the charge.');
 play(g,1);play(g,1,{dash:true,x:1});
 assert.equal(a.buff,null);
 assert.equal(a.spent.kind,'blink');assert.equal(a.spent.at,g.frame);
 assert.equal(a.dash,defense.cool);assert(a.vx>0);
 play(g,9);play(g,1,{dash:true,x:-1});
 assert.equal(a.dash,defense.cool-10,'No third dash.');
}
{
 // Buffer a fresh press near the end of recovery. The normal dodge is
 // available before the tap expires, so the charge should be preserved.
 const g=room(),[a]=g.players;
 grant(a,'blink');a.dash=4;play(g,1,{dash:true,x:-1});play(g,3);
 assert.equal(a.dash,defense.cool);assert.equal(a.buff,'blink');
 a.left=1;play(g,1);assert.equal(a.buff,null);
}
for(const type of ['normal','gold','air','dodge','block','miss','counter','cap']){
 const g=room(),[a,b]=g.players;
 a.damage=type==='cap'?16:62;grant(a,'buyback');
 const attack={pulse:true};
 if(type==='counter'){
  play(g,1,{block:true},attack);play(g,1,attack);
  assert.equal(g.impacts.at(-1).move,10);
 }else{
  const air=type==='air',gap=air?7:8;
  play(g,1,{jump:air,...attack});play(g,gap,attack);
  assert.equal(a.chain,2);assert.equal(a.buff,'buyback');
  play(g,gap-1,type==='gold'?{}:attack);
  if(type==='miss')b.x=5;
  play(g,1,attack,{dash:type==='dodge',block:type==='block'});
 }
 if(['block','miss','dodge'].includes(type)){
  assert.equal(a.buff,'buyback',type);assert.equal(a.damage,62);continue;
 }
 assert.equal(a.buff,null,type);
 const amount=type==='cap'?16:['gold','counter'].includes(type)?48:36;
 assert.equal(a.spent.amount,amount,type);assert.equal(a.damage,type==='cap'?0:62-amount,type);
}
{
 // A bot declines a wasted heal and a disappearing capsule, then uses a
 // second dodge against a visible target with exactly the human cooldown.
 const g=room(),[a,b]=g.players;
 const heal=capsule('heal',1);
 g.field.drops=[heal,{...capsule('moon',3),until:2}];
 assert.equal(supplyGoal(g,a,4),undefined);
 a.damage=58;assert.equal(supplyGoal(g,a,4),heal);
 g.field.drops=[];a.x=-2;b.x=2;a.dash=18;grant(a,'blink');
 advance(g,[cpu(g,0)]);
 assert.equal(a.spent?.kind,'blink');
 assert.equal(a.dash,defense.cool);
}
console.log('PASS Supply cycles across all games, reserved objectives, crate cover, contested charges, Flash loan, Buyback and bot use.');
