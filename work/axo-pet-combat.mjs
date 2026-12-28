// Fighter identity and lineage are independent. Changing clothes or XP never
// changes a move. This file is shared by the authoritative server and the UI.
export const formOf=gear=>Number.isInteger(gear?.form)&&gear.form>=0&&gear.form<5?gear.form:0;
const blow=(name,pose,hit,range,power,launch=0)=>({name,pose,hit,range,power,launch});
export const kits=[
 {name:'AXO',color:'#55f8ff',gap:8,combo:[
   blow('Bubble jab','jab',18,2.7,.12),blow('Fin sweep','kick',12,2.88,.113),blow('Rip current','rise',22,3.07,.395,.245)],
  super:{...blow('Geyser','rise',21,3.63,.4,.37),windup:7,cool:135,text:'Pop nearby rivals high into the air.'}},
 {name:'Runner',color:'#b8ff47',gap:9,combo:[
   blow('Quick byte','dash',13,2.79,.105),blow('Crosswire','jab',14,2.82,.095),blow('Flash kick','kick',22,3.19,.44,.162)],
  super:{...blow('Overclock','dash',19,2.68,.431,.14),windup:5,cool:129,text:'Dash through danger and kick. Aim with movement.'}},
 {name:'Cat',color:'#ff6997',gap:8,combo:[
   blow('Paw tap','jab',11,2.55,.09),blow('High claw','rise',12,2.8,.103,.119),blow('Nine lives','kick',22,2.95,.405,.206)],
  super:{...blow('Double cut','jab',9,2.93,.074),windup:4,cool:123,text:'Rake twice. The second cut launches.'},
  echo:blow('Return cut','rise',15,3.18,.368,.236)},
 {name:'Shiba',color:'#ffc04a',gap:11,combo:[
   blow('Paw hook','jab',18,2.66,.136),blow('Coin toss','rise',16,2.97,.11,.128),blow('Bull run','dash',24,3.14,.472,.171)],
  super:{...blow('Vault crush','slam',27,2.68,.548,.19),windup:12,cool:156,text:'Brace for a hit, then slam at close range.'}},
 {name:'Frog',color:'#abff7a',gap:7,combo:[
   blow('Bog slap','kick',15,2.92,.109),blow('Heel pop','jab',14,2.94,.085),blow('Lily drop','slam',22,3.03,.5,.281)],
  super:{...blow('Tongue snap','pull',14,4.86,-.26,.104),windup:8,cool:120,stun:8,text:'Reel in the nearest rival for a follow-up.'}}
];
export const kitFor=p=>kits[formOf(p.gear)];
export const formMove=(kit,move)=>move===4?kit.super:move===6?kit.echo:kit.combo[move-1];
export function canLink(p){
 return p.chain>0&&p.chain<3&&p.follow>0;
}
export function readyToStrike(p){
 if(!p.pulse)return true;
 const elapsed=21-p.pulse;
 return p.hooked?elapsed>=9:canLink(p)&&elapsed>=kitFor(p).gap;
}
// Daily matches snapshot the fighter at entry. The same prices and hits drive the HUD and resolution.
export const dailyKit=b=>kits[formOf(b)];
export function dailyPulse(b){
 const combo=dailyKit(b).combo;
 const n=b.combo===1||b.combo===2?b.combo:0;
 return {...combo[n],stage:n+1,hit:[17,19,23][n]};
}

export function dailySpecial(b){
 const k=dailyKit(b),form=formOf(b);
 const hit=k.super.hit+(k.echo?.hit||0);
 const shield=[6,9,0,9,0][form],cost=form===4?0:1;
 return {hit,shield,cost,description:(k.echo?'Two cuts · ':'')+hit+' hit'+(shield?', shield '+shield:'')};
}
