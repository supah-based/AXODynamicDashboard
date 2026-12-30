// The body determines the move set. Birth traits and tactical gear modify
// confirmed hits independently. The server and HUD share these base values.
export const formOf=gear=>Number.isInteger(gear?.form)&&gear.form>=0&&gear.form<kits.length?gear.form:0;
const blow=(name,pose,hit,range,power,launch=0)=>({name,pose,hit,range,power,launch});
export const kits=[
 {name:'AXO',color:'#55f8ff',gap:8,combo:[
   blow('Bubble jab','jab',18,2.7,.12),blow('Fin sweep','kick',12,2.88,.113),blow('Rip current','rise',22,3.07,.395,.245)],
  super:{...blow('Whale Bid','rise',21,3.63,.4,.37),windup:7,cool:135,text:'Pop nearby rivals high into the air.'}},
 {name:'Runner',color:'#b8ff47',gap:9,combo:[
   blow('Quick byte','dash',13,2.79,.105),blow('Crosswire','jab',14,2.82,.095),blow('Flash kick','kick',22,3.19,.44,.162)],
  super:{...blow('Gas Boost','dash',18,2.64,.412,.14),windup:5,cool:136,text:'Dash through danger and kick. Aim with movement.'}},
 {name:'Cat',color:'#ff6997',gap:8,combo:[
   blow('Paw tap','jab',11,2.55,.09),blow('High claw','rise',12,2.8,.103,.119),blow('Nine lives','kick',22,2.95,.405,.206)],
  super:{...blow('Bear Trap','jab',9,2.93,.074),windup:4,cool:123,text:'Rake twice. The second cut launches.'},
  echo:blow('Return cut','rise',16,3.24,.389,.24)},
 {name:'Shiba',color:'#ffc04a',gap:11,combo:[
   blow('Paw hook','jab',18,2.66,.136),blow('Coin toss','rise',16,2.97,.11,.128),blow('Bull run','dash',24,3.14,.472,.171)],
  super:{...blow('Diamond Paws','slam',27,2.68,.52,.19),windup:12,cool:156,text:'Brace for a hit, then slam at close range.'}},
 {name:'Frog',color:'#abff7a',gap:7,combo:[
   blow('Bog slap','kick',15,2.92,.109),blow('Heel pop','jab',14,2.94,.085),blow('Lily drop','slam',22,3.03,.5,.281)],
  super:{...blow('Liquidity Grab','pull',14,4.86,-.26,.104),windup:8,cool:120,stun:8,text:'Reel in the nearest rival for a follow-up.'}},
 {name:'Penguin',color:'#81eaff',gap:8,combo:[
   blow('Flipper bid','jab',12,2.7,.11),blow('Slush cut','kick',14,2.92,.1),blow('Cold close','dash',23,3.11,.43,.183)],
  super:{...blow('Ice Slide','dash',21,2.67,.448,.135),windup:6,cool:138,text:'Skate forward low. Steer first to chase a retreating rival.'}},
 {name:'Capy',color:'#ff9d38',gap:10,combo:[
   blow('Chill check','jab',17,2.71,.12),blow('Spa slap','jab',14,2.87,.108),blow('Full soak','slam',23,3.01,.473,.206)],
  super:{...blow('Zen Reserve','rise',17,3.18,.29,.315),windup:10,cool:155,text:'Refill 45 guard and bounce nearby rivals upward.'}},
 {name:'Bandit',color:'#d99aff',gap:7,combo:[
   blow('Penny pinch','jab',11,2.64,.091),blow('Tail spin','kick',13,2.82,.096),blow('Exit scam','kick',22,3.12,.389,.24)],
  super:{...blow('Loot Swipe','jab',18,3.24,.311,.174),windup:5,cool:144,text:'Steal the first unguarded rival’s active power-up on hit.'}},
 {name:'Chad',color:'#ff975f',gap:9,combo:[
   blow('Whey jab','jab',17,2.69,.122),blow('Spot me','rise',15,2.94,.104,.116),blow('Max rep','slam',24,3.09,.466,.219)],
  super:{...blow('Proof of Lift','rise',22,2.84,.186,.48),windup:10,cool:147,text:'Lift nearby rivals. Jump and tap attack to chase them upward.'}},
 {name:'Ape',color:'#ffdb65',gap:8,combo:[
   blow('Knuckle bid','jab',14,2.75,.11),blow('Swing trade','kick',14,2.93,.107),blow('Floor sweep','dash',22,3.15,.42,.196)],
  super:{...blow('Vine Swing','slam',20,2.75,.438,.23),windup:8,cool:142,text:'Swing forward into a slam. Steer at takeoff and watch for counters.'}}
];
// Every body has one finisher. Lineage still determines its live range,
// timing and combat effect, even when two players pick the same body.
const ultimates=[
 ['Whale Wake','Whale alert','rise'],
 ['Gas Wars','Max priority','dash'],
 ['Short Squeeze','Bears liquidated','kick'],
 ['Much Moon','Such gains','slam'],
 ['Rug Pull','Liquidity removed','pull'],
 ['Cold Storage','Accounts frozen','kick'],
 ['Chill Yield','Zero stress','rise'],
 ['Dumpster Dive','Trash to cash','slam'],
 ['Gigapump','New personal best','rise'],
 ['Ape In','Bananas all in','slam']
];
for(const [i,[name,tag,pose]] of ultimates.entries())kits[i].ultimate={name,tag,pose};
// The opener lifts, the follow-up sustains flight, the finisher spikes down.
const airSets=[
 ['Bubble lift','Tide kick','Riptide drop','Reversal',.42,.455],
 ['Jet step','Flash knee','Comet heel','Slipstream',.46,.375],
 ['Sky claw','Paw twist','Meteor paw','Claw back',.405,.53],
 ['Rising paw','Gold rush','Vault drop','Payback',.51,.42],
 ['Leap strike','Lily twist','Pond dive','Snap back',.465,.57],
 ['Polar pop','Frost bite','Ice break','Thin ice',.444,.422],
 ['Steam rise','Citrus twist','Cannonball','No stress',.508,.389],
 ['Bin hop','Trash flip','Lid slam','Chargeback',.416,.535],
 ['Clean lift','Flex check','Plate drop','No spotter',.509,.424],
 ['Branch hop','Canopy kick','Primate plunge','Monkey business',.468,.474]
];
// R throws a pet-specific piece of bad advice. C changes with altitude.
export const stunt={toss:65,smash:47};
const payloads=['Whale FUD','Gas bill','Dead cat bounce','Shill coin','Paper hands','Iceberg order','Rolling yield','Cashback','Protein bag','Banana split'];
export const defense={max:100,parry:5,window:16,dodge:7,cool:36};
for(const [i,k] of kits.entries()){
 const [up,mid,down,reply,power,counterPower]=airSets[i];
 k.air=[
  blow(up,'rise',10+(i===3?4:0),k.combo[0].range+.09,.07,.29),
  blow(mid,['kick','dash','jab','kick','kick','dash','jab','kick','jab','kick'][i],12,k.combo[1].range+.1,.065,.185),
  blow(down,'slam',i===3?26:22,k.combo[2].range+.08,power,-.43)
 ];
 k.toss={...blow(payloads[i],'jab',[12,11,13,9,10,10,12,10,14,11][i],.62,[.256,.214,.193,.162,.178,.204,.233,.21,.252,.198][i],[.14,.14,.26,.12,.19,.155,.237,.17,.176,.24][i]),
  speed:[.34,.22,.355,.49,.365,.429,.293,.407,.286,.376][i],duration:[36,30,36,21,34,27,42,38,28,30][i],
  tip:['A heavy bubble knocks rivals back.','An accelerating gas bill catches runners.','Lob a bouncing shot over low cover.','A fast coin interrupts nearby rivals.','A fluttering slip catches jumping rivals.',
   'A shard skims low across your lane.','A tangerine skips in a low arc.','A missed lid turns back for a second chance.',
   'A heavy protein bag drops and slides a short distance.','A banana rebounds high after a low first skip.'][i]};
 k.launch=blow('Pump it','rise',14,2.52,.184,.474);
 k.dive=blow('Panic sell','slam',21,2.74,.417,.212);
 k.counter=blow(reply,i===1||i===2?'kick':'rise',24,3.54,counterPower,.206);
}
export const kitFor=p=>kits[formOf(p.gear)];
export function formMove(kit,move){
 if(move===11)return kit.toss;
 if(move===12)return kit.launch;
 if(move===13)return kit.dive;
 if(move===10)return kit.counter;
 if(move===5)return kit.ultimate;
 if(move>=7)return kit.air[move-7];
 return move===4?kit.super:move===6?kit.echo:kit.combo[move-1];
}
export const airborne=p=>p.h>.015&&p.deck<0;
export const stageOf=move=>move>=7&&move<=9?move-6:move<=3?move:0;
export function canLink(p){
 return p.chain>0&&p.chain<3&&p.follow>0;
}
export const linkGap=p=>p.hooked?9:p.airChain?7:kitFor(p).gap;
// Relative to the pet's normal cadence. The first fresh tap after link
// two chooses the finisher; neither holding nor mashing can reroll it.
export function precisionWindow(p){
 if(p.chain!==2||p.follow<2||!p.pulse||p.freeze||p.stun||p.precisionTap||p.airChain&&!airborne(p))return false;
 // Match the HUD at the end of one frame to the tap read on the next.
 const nextAge=21-p.pulse+1;
 const until=linkGap(p)-nextAge;
 return until<=4&&until>=-1;
}
export function readyToStrike(p){
 if(!p.pulse)return true;
 const elapsed=21-p.pulse;
 return (p.hooked||canLink(p))&&elapsed>=linkGap(p);
}
// Daily matches snapshot the fighter at entry. The same prices and hits drive the HUD and resolution.
export const dailyKit=b=>kits[formOf(b)];
export function dailyPulse(b){
 const k=dailyKit(b);
 if(b.reply)return {...k.counter,stage:0,move:10};
 const combo=b.flight?k.air:k.combo;
 const n=b.combo===1||b.combo===2?b.combo:0;
 return {...combo[n],stage:n+1,move:(b.flight?7:1)+n,hit:b.flight?[10,21,28][n]:[17,19,23][n]};
}

export function dailySpecial(b){
 const k=dailyKit(b),form=formOf(b);
 const hit=k.super.hit+(k.echo?.hit||0);
 const shield=[6,9,0,9,0,6,14,5,6,8][form],cost=form===4?0:1;
 return {hit,shield,cost,description:(k.echo?'Two cuts · ':'')+hit+' hit'+(shield?', shield '+shield:'')};
}
