// Combat, daily duels and the wardrobe can load this module independently.
export const traits=[
 ['Buy the Dip','Recover 12 damage after crossing 75%.',18],
 ['Front Run','A timed dodge recharges your dash.',10],
 ['Nine Lives','Recover an air jump by hitting an aerial finisher.',9],
 ['Pack Rally','End a ground combo to restore 25 guard.',9],
 ['Spring Loaded','After a slam, your next jump goes higher.',10],
 ['Black Ice','Land Ice Slide for extra horizontal knockback.',12],
 ['Deep Breaths','Stay still for two seconds to shed 8 damage.',14],
 ['Finders Fee','Hit with a thrown lid to recharge Loot Swipe faster.',9],
 ['Spotter','Land a counter to restore 20 guard.',10],
 ['Branch Out','Land a ground lift to refresh a spent dash.',10]
];
export function tickTraits(g){
 for(const [i,p] of g.players.entries()){
  if(!p.lives)continue;
  const body=p.gear?.form,form=Number.isInteger(body)&&traits[body]?body:0;
  p.calm=!p.h&&!p.stun&&!p.blocking&&!p.charge&&!p.cast&&!p.pulse&&!p.evade&&Math.hypot(p.vx,p.vz)<.022?(p.calm||0)+1:0;
  if(g.frame<(p.traitReady||0)||g.frame<30)continue;
  const impact=g.impacts.find(e=>e.i===i&&e.kind==='hit'&&e.at===g.frame);
  let triggered=true;
  if(form===0&&p.damage>=75&&g.impacts.some(e=>e.j===i&&e.kind==='hit'&&g.frame===e.at&&p.damage-e.damage<75))p.damage-=12;
  else if(form===1&&p.evade&&p.counter&&p.dash)p.dash=0;
  else if(form===2&&impact?.move===9&&p.airUsed>0)p.airUsed--;
  else if(form===3&&impact?.move===3&&p.guardHP<100)p.guardHP=Math.min(100,p.guardHP+25);
  else if(form===4&&p.struckAt===g.frame&&p.swing===13)p.springJump=true;
  else if(form===5&&impact?.move===4){const q=g.players[impact.j];q.vx+=impact.dx*.124;q.vz+=impact.dz*.124;}
  else if(form===6&&p.calm>=60&&p.damage>0)p.damage=Math.max(0,p.damage-8);
  else if(form===7&&impact?.move===11&&p.petCool>0)p.petCool=Math.max(0,p.petCool-60);
  else if(form===8&&impact?.move===10&&p.guardHP<100)p.guardHP=Math.min(100,p.guardHP+20);
  else if(form===9&&impact?.move===12&&p.dash>0)p.dash=0;
  else triggered=false;
  if(triggered){p.traitAt=g.frame;p.traitReady=g.frame+traits[form][2]*30;}
 }
}

// Body passives above are separate from the hatch roll. The wheel is
// reciprocal: every trait has two strengths, two weaknesses and four draws.
export const birthTraits=[
 ['Surge','Overcharge','#6eeafa','Deal extra damage.'],
 ['Bastion','Kinetic Guard','#ffbb61','Recover guard.'],
 ['Venom','Corrosive Kiss','#baff68','Drain the target’s guard.'],
 ['Phantom','Ghost Step','#d7a4ff','Recharge a spent dash faster.'],
 ['Bloom','Regrowth','#ff8eb6','Recover damage.'],
 ['Static','Quick Charge','#fff287','Recharge your pet skill faster.'],
 ['Frost','Cold Snap','#95d2ff','Delay the target’s dash.'],
 ['Solar','Flare Drive','#ff9366','Add force to a launch or pull.']
].map(([name,ability,color,text],id)=>({
 name,ability,color,text,strong:[(id+1)%8,(id+2)%8],weak:[(id+7)%8,(id+6)%8]
}));
const validTrait=id=>Number.isInteger(id)&&id>=0&&id<birthTraits.length;
export function matchup(id,other){
 if(!validTrait(id)||!validTrait(other))return 0;
 const {strong,weak}=birthTraits[id];
 return strong.includes(other)?1:weak.includes(other)?-1:0;
}
export function powerRank(level){
 if(!Number.isInteger(level))return 1;
 return level>=20?4:level>=10?3:level>=5?2:1;
}
// All durations in the simulation are ticks at 30 Hz.
const power=(id,r)=>[r+1,8+r*4,8+r*4,3+r*3,r+1,8+r*4,3+r*3,2+r*2][id];
export function abilityText(id,level){
 if(!validTrait(id))return '';
 const n=power(id,powerRank(level));
 return 'First pet skill hit · '+[
  '+'+n+' damage','Recover '+n+' guard','Drain '+n+' guard','Dash recharges '+n/30+'s sooner',
  'Recover '+n+' damage','Pet skill recharges '+(n/30).toFixed(2)+'s sooner',
  'Delay rival dash for '+n/30+'s after stun','+'+n+'% launch or pull force'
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
export function hitEffects(p,q,move,first){
 const kind=attackKinds[move],edge=kind==='power'?matchup(p.trait,q.trait):0;
 const gear=bonus(weapons,p.gear?.tool,kind)-bonus(protections,q.gear?.float,kind);
 const birth=move===4&&first&&validTrait(p.trait)?p.trait:null;
 const n=birth===null?0:power(birth,powerRank(p.level));
 return {birth,n,edge,gear,hit:gear+edge*2+(birth===0?n:0),force:birth===7?1+n/100:1};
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
 let hit=bonus(weapons,b.gear?.tool,kind),shield=move==='vault'?0:bonus(protections,b.gear?.float,incoming);
 if(kind==='power')hit+=matchup(b.trait,b.foeTrait)*2;
 if(move==='pet'&&validTrait(b.trait)){
  const rank=powerRank(b.level);
  if([0,2,5,7].includes(b.trait))hit+=rank;
  else shield+=rank;
 }
 return {hit,shield};
}
