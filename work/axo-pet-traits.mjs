import {formOf} from './axo-pet-combat.mjs';
export const traits=[
 ['Buy the Dip','Recover 12 damage after crossing 75%.',18],
 ['Front Run','A timed dodge recharges your dash.',10],
 ['Nine Lives','Recover an air jump by hitting an aerial finisher.',9],
 ['Pack Rally','End a ground combo to restore 25 guard.',9],
 ['Spring Loaded','After a slam, your next jump goes higher.',10],
 ['Black Ice','Land Ice Slide for extra horizontal knockback.',12],
 ['Deep Breaths','Stay still for two seconds to shed 8 damage.',14],
 ['Finders Fee','Hit with a thrown lid to recharge Loot Swipe faster.',9]
];
export function tickTraits(g){
 for(const [i,p] of g.players.entries()){
  if(!p.lives)continue;
  const form=formOf(p.gear);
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
  else triggered=false;
  if(triggered){p.traitAt=g.frame;p.traitReady=g.frame+traits[form][2]*30;}
 }
}
