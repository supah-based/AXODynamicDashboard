import {styleHit} from './axo-pet-genetics.mjs';
export const traits=[
 ['Buy the Dip','Recover 12 damage after crossing 75%.',18],
 ['Gas War','A timed dodge recharges your dash.',10],
 ['Dead Cat Bounce','Recover an air jump by hitting an aerial finisher.',9],
 ['Pack Pump','End a ground combo to restore 25 guard.',9],
 ['Liquidity Spring','After a slam, your next jump goes higher.',10],
 ['Frozen Assets','Land your pet skill for extra horizontal push or pull.',12],
 ['Passive Yield','Stay still for two seconds to shed 8 damage.',14],
 ['Airdrop Heist','Land a toss to recharge your pet skill 2 seconds sooner.',9],
 ['Proof of Gains','Land a counter to restore 20 guard.',10],
 ['Ape Escape','Land a ground lift to refresh a spent dash.',10]
];
export function tickTraits(g){
 for(const [i,p] of g.players.entries()){
  if(p.breakout?.until<=g.frame)p.breakout=null;
  if(p.hodl?.until<=g.frame)p.hodl=null;
  const passive=p.passive;
  if(!p.lives||!validPassive(passive))continue;
  p.calm=!p.h&&!p.stun&&!p.blocking&&!p.charge&&!p.cast&&!p.pulse&&!p.evade&&Math.hypot(p.vx,p.vz)<.022?(p.calm||0)+1:0;
  if(g.frame<(p.traitReady||0)||g.frame<30)continue;
  const impact=g.impacts.find(e=>e.i===i&&e.kind==='hit'&&e.at===g.frame);
  let triggered=true;
  if(passive===0&&p.damage>=75&&g.impacts.some(e=>e.j===i&&e.kind==='hit'&&g.frame===e.at&&p.damage-e.damage<75))p.damage-=12;
  else if(passive===1&&p.evade&&p.counter&&p.dash)p.dash=0;
  else if(passive===2&&impact?.move===9&&p.airUsed>0)p.airUsed--;
  else if(passive===3&&impact?.move===3&&p.guardHP<100)p.guardHP=Math.min(100,p.guardHP+25);
  else if(passive===4&&p.struckAt===g.frame&&p.swing===13)p.springJump=true;
  else if(passive===5&&impact?.move===4){
   const q=g.players[impact.j],force=impact.pull?-.124:.124;
   q.vx+=impact.dx*force;q.vz+=impact.dz*force;
  }
  else if(passive===6&&p.calm>=60&&p.damage>0)p.damage=Math.max(0,p.damage-8);
  else if(passive===7&&impact?.move===11&&p.petCool>0)p.petCool=Math.max(0,p.petCool-60);
  else if(passive===8&&impact?.move===10&&p.guardHP<100)p.guardHP=Math.min(100,p.guardHP+20);
  else if(passive===9&&impact?.move===12&&p.dash>0)p.dash=0;
  else triggered=false;
  if(triggered){p.traitAt=g.frame;p.traitReady=g.frame+traits[passive][2]*30;}
 }
}

// The two random hatch rolls have independent wheels. Both are
// reciprocal: two strengths, two weaknesses and six draws including self.
function counterWheel(order){
 const length=order.length;
 const edges=[];
 order.forEach((id,i)=>{
  const at=d=>order[(i+length+d)%length];
  edges[id]={strong:[at(1),at(2)],weak:[at(-1),at(-2)]};
 });
 return edges;
}
function compare(edges,id,other){
 if(!Number.isInteger(id)||!Number.isInteger(other)||!edges[id]||!edges[other])return 0;
 const {strong,weak}=edges[id];
 return strong.includes(other)?1:weak.includes(other)?-1:0;
}
export const passiveEdges=counterWheel([2,3,0,6,1,7,4,5,9,8]);
const validPassive=id=>Number.isInteger(id)&&id>=0&&id<traits.length;
export const passiveMatchup=(id,other)=>compare(passiveEdges,id,other);
const traitEdges=counterWheel([0,1,2,3,4,5,6,7,8,9]);
export const birthTraits=[
 ['Gas Surge','Overcharge','#6eeafa','Deal extra damage.'],
 ['Vault Bastion','Kinetic Guard','#ffbb61','Recover guard.'],
 ['Rug Venom','Corrosive Kiss','#baff68','Drain the target’s guard.'],
 ['Phantom Bid','Ghost Step','#d7a4ff','Recharge a spent dash faster.'],
 ['Yield Bloom','Regrowth','#ff8eb6','Recover damage.'],
 ['MEV Static','Quick Charge','#fff287','Recharge your pet skill faster.'],
 ['Token Frost','Cold Snap','#95d2ff','Delay the target’s dash.'],
 ['Solar Pump','Flare Drive','#ff9366','Add force to a launch or pull.'],
 ['Moonshot','Breakout','#bdff36','Boost your next heavy hit within 3 seconds.'],
 ['Diamond','HODL Shield','#63fff2','Reduce damage from the next hit within 3 seconds.']
].map(([name,ability,color,text],id)=>({name,ability,color,text,...traitEdges[id]}));
const validTrait=id=>Number.isInteger(id)&&id>=0&&id<birthTraits.length;
export const matchup=(id,other)=>compare(traitEdges,id,other);
export const dailyBonus=id=>[0,2,5,7,8].includes(id)?'damage':'block';
export function powerRank(level){
 if(!Number.isInteger(level))return 1;
 return level>=20?4:level>=10?3:level>=5?2:1;
}
// All durations in the simulation are ticks at 30 Hz.
const power=(id,r)=>[r+1,8+r*4,8+r*4,3+r*3,r+1,8+r*4,3+r*3,2+r*2,r+1,r+1][id];
export function abilityText(id,level){
 if(!validTrait(id))return '';
 const n=power(id,powerRank(level));
 return 'First pet skill hit · '+[
  '+'+n+' damage','Recover '+n+' guard','Drain '+n+' guard','Dash recharges '+n/30+'s sooner',
  'Recover '+n+' damage','Pet skill recharges '+(n/30).toFixed(2)+'s sooner',
  'Delay rival dash for '+n/30+'s after stun','+'+n+'% launch or pull force',
  '+'+n+' on your next heavy hit within 3s','Absorb '+n+' from the next hit within 3s'
 ][id];
}

// Gear ids match the sprite sheets. A missing slot is a neutral loadout.
// One point on each of two setup taps equals two on a single heavier hit.
export const weapons=[null,
 {name:'Crystal staff',color:'#c493ff',text:'+2 skill & ultimate · −1 light',power:2,light:-1},
 {name:'Pulse rod',color:'#ffd250',text:'+2 toss · −2 heavy',toss:2,heavy:-2},
 {name:'Gem hammer',color:'#67ffaf',text:'+2 heavy · −2 skill & ultimate',heavy:2,power:-2},
 {name:'Axo saber',color:'#fc6cc6',text:'+1 light · −2 toss',light:1,toss:-2}
];
export const protections=[null,
 {name:'Star halo',color:'#ffd250',text:'Take 1 less from light · 2 more from skills & ultimates',light:1,power:-2},
 {name:'Winged heart',color:'#68eaff',text:'Take 2 less from skills & ultimates · 2 more from heavy',power:2,heavy:-2},
 {name:'Orbit moon',color:'#db94ff',text:'Take 2 less from heavy · 2 more from tosses',heavy:2,toss:-2},
 {name:'Emerald diadem',color:'#bafa53',text:'Take 2 less from tosses · 1 more from light',toss:2,light:-1}
];
const bonus=(items,id,kind)=>Number.isInteger(id)?items[id]?.[kind]??0:0;
const attackKinds=[null,'light','light','heavy','power','power',null,'light','light','heavy','heavy','toss','heavy','heavy'];
// The skill's echo (6) never reapplies bonuses. The elemental matchup
// applies to each rival but a hatch ability only fires on the first contact.
export function hitEffects(p,q,move,first,frame,openingDamage=q.damage){
 const kind=attackKinds[move],edge=kind==='power'?matchup(p.trait,q.trait):0;
 const passiveEdge=kind==='heavy'?passiveMatchup(p.passive,q.passive):0;
 const gear=bonus(weapons,p.gear?.tool,kind)-bonus(protections,q.gear?.float,kind);
 const birth=move===4&&first&&validTrait(p.trait)?p.trait:null;
 const n=birth===null?0:power(birth,powerRank(p.level));
 const breakout=kind==='heavy'&&p.breakout?.until>frame?p.breakout.amount:0;
 const hodl=q.hodl?.until>frame?q.hodl.amount:0;
 const style=styleHit(p.styleRoll,move,openingDamage);
 const hit=style+gear+edge*2+passiveEdge+breakout-hodl+(birth===0?n:0);
 return {birth,n,edge,passiveEdge,gear,style,breakout,hodl,hit,force:birth===7?1+n/100:1};
}
// Deferred until both sides of a trade have settled. An empty guard is
// not itself a break and multiple freezes don't stack into a longer lock.
export function settleAbility(p,q,effect,frame){
 const {birth,n}=effect;
 if(birth===null)return;
 p.birthAt=frame;
 switch(birth){
 case 1:p.guardHP=Math.min(100,p.guardHP+n);break;
 case 2:q.guardHP=Math.max(0,q.guardHP-n);q.guardRest=Math.max(q.guardRest,20);break;
 case 3:p.dash=Math.max(0,p.dash-n);break;
 case 4:p.damage=Math.max(0,p.damage-n);break;
 case 5:p.petCool=Math.max(0,p.petCool-n);break;
 case 6:q.dash=Math.max(q.dash,q.stun+n);break;
 case 8:p.breakout={until:frame+90,amount:n};break;
 case 9:p.hodl={until:frame+90,amount:n};break;
 }
}

// The daily rival's two Surges in each seven-turn cycle have different
// attack classes so every floatie protects against one move at a cost.
export function dailyAttackKind(b,foe){
 if(foe?.damage===15)return 'light';
 if(foe?.damage===8)return 'toss';
 if(foe?.damage===31)return (b.turn-1+2*b.foe)%7===3?'heavy':'power';
 return null;
}
// Daily duels have no physics or cooldowns. Convert the pet skill's
// offensive effects to extra damage and its defensive effects to shielding.
export function dailyEffects(b,move,foe){
 const kind=move==='pulse'?(b.reply||b.combo===2?'heavy':'light'):
  move==='pet'||move==='burst'?'power':move==='skill'?'toss':null;
 const incoming=dailyAttackKind(b,foe);
 let hit=bonus(weapons,b.gear?.tool,kind)+styleHit(b.styleRoll,kind==='heavy'?'heavy':move,100-b.enemy);
 let shield=move==='vault'?0:bonus(protections,b.gear?.float,incoming);
 const passiveEdge=passiveMatchup(b.passive,b.foePassive);
 if(kind==='heavy')hit+=passiveEdge;
 if(move!=='vault'&&incoming==='heavy')shield+=passiveEdge;
 if(kind==='power')hit+=matchup(b.trait,b.foeTrait)*2;
 if(move==='pet'&&validTrait(b.trait)){
  const rank=powerRank(b.level);
  if(dailyBonus(b.trait)==='damage')hit+=rank;
  else shield+=rank;
 }
 return {hit,shield};
}
