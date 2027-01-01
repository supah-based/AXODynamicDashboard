// Shared, deterministic free-play rules. Server owns signed battles. Guest copies stay on device.
import {formOf,kits,dailyPulse,dailyKit,dailySpecial} from './axo-pet-combat.mjs';
import {hatchRoll,hatchRollFor,lockedCharacterForm,validRoll} from './axo-pet-genetics.mjs';
export {hatchRoll,hatchRollFor,trialRoll} from './axo-pet-genetics.mjs';
import {birthTraits,dailyEffects} from './axo-pet-traits.mjs';
import {befriend} from './axo-pet-friends.mjs';
import {fittings} from './axo-pet-attachments.mjs';
export {formOf};
export const pets=[
 {name:'Sapphire',affinity:'Chain Courier',color:'#57efd6',talent:'Ripple',skill:'Heal 14 and deal 11'},
 {name:'Solar',affinity:'Momentum Racer',color:'#ff9d67',talent:'Comet',skill:'Deal 29 damage'},
 {name:'Emerald',affinity:'Protocol Builder',color:'#c6fb66',talent:'Bramble',skill:'Deal 15 and shield 16'},
 {name:'Amethyst',affinity:'Ghost Crew',color:'#bc92ff',talent:'Phase',skill:'Deal 22 and shield 9'},
 {name:'Rose',affinity:'Signal Riot',color:'#ff91b7',talent:'Blossom',skill:'Heal 20 and deal 8'},
 {name:'Midnight',affinity:'White-Hat Unit',color:'#89b6ff',talent:'Echo',skill:'Deal 19 and shield 12'}
];
// The form picks the combo and finisher. Lineage sets its elemental effect.
export const forms=kits.map(k=>k.name);
export const coats=['axo','runner','cat','pup','frog','penguin','capy','bandit','chad','ape'];
export const sheetPath=(gear,portrait=false)=>'/pet/arena-'+coats[formOf(gear)]+(portrait?'-idle':'')+'.webp';
export const portraitPath=(species,gear,look='hd')=>{
 const i=Number.isInteger(species)&&pets[species]?species:0;
 if(look==='ink'&&formOf(gear)<8)return '/pet/ink/'+coats[formOf(gear)]+'-'+i+'.webp';
 return sheetPath(gear,true);
};
export const styles=[
 {name:'Tide dancer',motion:'Water wheel',ultimate:'Tidal spiral',mark:'≋'},
 {name:'Sun striker',motion:'Blazing kick',ultimate:'Solar dive',mark:'☀'},
 {name:'Grove guardian',motion:'Root slam',ultimate:'Thorn crown',mark:'❧'},
 {name:'Rift walker',motion:'Blink slash',ultimate:'Rift storm',mark:'◇'},
 {name:'Petal dancer',motion:'Bloom spin',ultimate:'Petal nova',mark:'✿'},
 {name:'Moon hunter',motion:'Twin crescents',ultimate:'Lunar eclipse',mark:'☾'}
];
// Visual timing belongs to the confirmed turn. Both the HUD and 3D view
// consume these same marks, regardless of rendering speed.
export function timing(move){
 const burst=move==='burst',special=move==='skill'||move==='vault';
 return {ms:burst?2880:move==='pet'?1610:special?1830:move==='guard'?1110:1290,
  impact:burst ? .46:move==='pet' ? .414:special ? .436:.355,counter:move==='guard' ? .58:.775};
}
const rivals=['Current','Cinder','Thistle','Nebula','Petal','Eclipse'];
export const day=t=>new Date(t).toISOString().slice(0,10);
export const createPet=()=>({species:0,feeds:0,history:[],wins:0,played:0,battle:null,best:null});
export const daily=t=>Math.floor(t/86400000)%6;
export function begin(p,t){
 const foe=daily(t),date=Math.floor(t/86400000),form=formOf(p.gear);
 // Rotate all nine other pets. The rival's trait slots have independent
 // schedules, so seeing a familiar face doesn't guarantee the same build.
 const foeForm=(form+1+date%(forms.length-1))%forms.length;
 return {day:day(t),foe,foeForm,name:rivals[foe],turn:1,hp:100,enemy:100,power:1,guarded:false,
  trait:p.birth?.trait,passive:p.birth?.passive,styleRoll:p.birth?.styleRoll,
  foeTrait:date%birthTraits.length,foePassive:Math.floor(date/birthTraits.length)%birthTraits.length,
  level:arenaProgress(p).rank,
  gear:{tool:p.gear?.tool||0,float:p.gear?.float||0},
  species:p.species,form,combo:0,stage:level(previewXP(p)),log:[],result:null};
}
export function intent(b){
 const attack=[0,1,0,2,1,2,0][(b.turn-1+2*b.foe)%7];
 return [{name:'Swipe',damage:15,shield:0},{name:'Shell',damage:8,shield:13},{name:'Surge',damage:31,shield:0}][attack];
}
export function moves(b){
 const pet=pets[b.species],next=dailyPulse(b),kit=dailyKit(b),special=dailySpecial(b);
 return [
  ['pulse',next.name,(b.reply?'Counter ':b.flight?'Air ':'')+next.hit+' hit · +1 energy',true],
  ['guard','Guard','Block 25 · +2 energy',!b.guarded],
  ['skill',pet.talent,pet.skill+' · −2',b.power>=2],
  ['burst',kit.ultimate.name,'43 hit · −4',b.power>=4],
  ['pet',kit.super.name,special.description,b.power>=special.cost&&!b.spent],
  ['vault','Air dodge','Evade + 10 hit · −1',!b.guarded&&b.power>=1]
 ].map(row=>{
  const {hit,shield}=dailyEffects(b,row[0],intent(b));
  const delta=n=>n>0?'+'+n:String(n);
  if(hit)row[2]+=' · '+delta(hit)+' hit';
  if(shield)row[2]+=' · '+delta(shield)+' block';
  return row;
 });
}
export function step(b,move){
 if(b.result||!moves(b).some(m=>m[0]===move&&m[3]))throw Error('Choose an available move.');
 const foe=intent(b),before=b.hp,link=dailyPulse(b);
 let hit=0,shield=0,heal=0;
 switch(move){
 case 'pulse':hit=link.hit;b.power++;break;
 case 'pet':{
  const special=dailySpecial(b);
  hit=special.hit;shield=special.shield;b.power-=special.cost;break;
 }
 case 'vault':shield=foe.damage;hit=10;b.power--;break;
 case 'guard':shield=25;b.power+=2;break;
 case 'skill':[hit,shield,heal]=kit(b.species);b.power-=2;break;
 case 'burst':hit=43;b.power-=4;break;
 }
 const modifiers=dailyEffects(b,move,foe);
 hit=Math.max(0,hit+modifiers.hit);
 shield+=modifiers.shield;
 const strike=move==='vault'?7:move==='pulse'?link.move:0;
 b.combo=move==='vault'?1:move==='pulse'?link.stage%3:0;
 b.flight=strike===7||strike===8;
 b.reply=move==='guard'&&shield>=foe.damage;
 b.spent=move==='pet';
 b.guarded=move==='guard'||move==='vault';
 b.power=Math.min(4,b.power);
 const dealt=Math.min(b.enemy,Math.max(0,hit-foe.shield));
 b.enemy-=dealt;
 b.hp=Math.min(100,b.hp+heal);
 if(b.enemy)b.hp=Math.max(0,b.hp-Math.max(0,foe.damage-shield));
 b.log.unshift({turn:b.turn,move,strike,stage:move==='vault'?1:move==='pulse'?link.stage:0,enemy:foe.name,dealt,delta:b.hp-before});
 b.result=!b.enemy?'won':!b.hp||b.turn===12?'lost':null;
 b.turn++;return b;
}
export function play(p,d,t){
 if(d.action==='bond'){
  befriend(p,d,formOf(p.gear),day(t),exercise(t).answer);
  if(d.kind!=='snack'&&p.routine?.[d.kind]?.day!==day(t))routine(p,{action:d.kind,answer:d.answer},t);
  return;
 }
 if(d.action==='name'){
  const name=typeof d.name==='string'?d.name.trim():'';
  if(!/^[\p{L}\p{M}\d '’-]{1,18}$/u.test(name))throw Error('Use 1–18 letters, digits or spaces.');
  p.nicknames??={};p.nicknames[formOf(p.gear)]=name;
  p.nickname=name;return;
 }
 if(Object.hasOwn(routines,d.action)||d.action==='gear')return routine(p,d,t);
 if(d.action==='select'){
  if(!Number.isInteger(d.species)||!pets[d.species]||p.battle&&!p.battle.result)throw Error('Finish this battle before switching pets.');
  if(p.birth){
   if(p.birth.species!==d.species)throw Error('Your hatch lineage is locked to this passport.');
   p.companion=true;p.species=d.species;return;
  }
  if(d.companion===true)routine(p,{action:'gear',slot:'form',choice:0},t);
  p.companion=d.companion===true;p.species=d.species;return;
 }
 if(d.action==='begin'){
  if(p.battle&&!p.battle.result)throw Error('A match is in progress.');
  p.battle={...begin(p,t),number:p.played+1};return;
 }
 const b=p.battle;
 if(d.action!=='move'||!b||b.number!==d.number||b.turn!==d.turn)throw Error('Match changed. Refresh and retry.');
 // Resume pre-combo duels with the equipped fighter.
 b.form??=formOf(p.gear);
 step(b,d.move);
 if(b.result){
  p.played++;
  if(b.result==='won'){
   p.wins++;
   if(!p.best||p.best.day!==b.day||p.best.turns>b.turn-1)p.best={day:b.day,turns:b.turn-1};
  }
 }
}
export function feed(p,s,d,t){
 const recent=p.history.filter(h=>day(h.at)===day(t));
 if(recent.length>=3)throw Error('Three feeds complete. Come back after 00:00 UTC.');
 if(recent.some(h=>h.chain===s.chain&&h.address===s.address))throw Error('Already fed this token today. Pick another project.');
 if(!['price','liquidity','volume1'].includes(d.metric)||!Number.isFinite(s[d.metric])||s[d.metric]<=0||
   !['higher','lower'].includes(d.call))throw Error('Choose a measured signal and direction.');
 p.history.unshift({at:t,chain:s.chain,address:s.address,pool:s.pool,symbol:s.symbol,observed:s.seenAt,metric:d.metric,
  value:s[d.metric],call:d.call,share:d.share===true});
 p.history=p.history.slice(0,42);
 p.feeds++;
}

export const lineageKeys=['sapphire_tide','solar_peach','emerald_sprout','amethyst_dream','rose_bloom','midnight_mint'];
// Pre-v2 hatches have an enduring skill. Fill only missing
// slots, using the original ID even when no fresh Hatchery session exists.
export function withBirthRolls(p){
 const b=p?.birth;
 if(!b||!b.genesisId||validRoll(b.passive)&&validRoll(b.styleRoll))return p;
 const roll=hatchRoll(b.genesisId);
 return {...p,birth:{...b,passive:validRoll(b.passive)?b.passive:roll.passive,
  styleRoll:validRoll(b.styleRoll)?b.styleRoll:roll.styleRoll}};
}
// Old Arena saves may predate the one-time character choice. A read or
// room join can display it before the next authenticated write persists it.
// Never edit the stored save, a guest, another passport or an active duel.
export function hatchView(p,original,t){
 const current=withBirthRolls(p),b=current.birth,form=lockedCharacterForm(original);
 if(!b||form===null||p.battle&&!p.battle.result||b.genesisId!==original.genesisId||
    b.species!==lineageKeys.indexOf(original.lineageId)||!Number.isSafeInteger(original.xp)||original.xp<0||
    b.formLocked&&b.form===form&&formOf(p.gear)===form)return current;
 const next={...current,birth:{...b},gear:{...p.gear}};
 bindHatch(next,original,t);
 return next;
}
export function bindHatch(p,original,t){
 const species=lineageKeys.indexOf(original?.lineageId);
 if(species<0||!Number.isSafeInteger(original?.xp)||original.xp<0)throw Error('Refresh your AXO.pet passport before revealing.');
 const {genesisId,xp}=original,selected=lockedCharacterForm(original);
 if(p.birth){
  if(p.birth.genesisId!==genesisId||p.birth.species!==species)throw Error('This wallet already has a different hatch. Check your passport.');
  const prior=formOf(p.gear);
  if(p.battle&&!p.battle.result&&selected!==null&&(selected!==p.birth.form||selected!==prior))
   throw Error('Finish this duel before syncing your fighter.');
  p.birth=withBirthRolls(p).birth;
  p.birth.xp=xp;
  if(selected!==null){
   p.birth.form=selected;p.birth.formLocked=true;
   p.species=species;p.companion=true;
   if(prior!==selected){
    // Same pet, new artwork. Carry existing Den progress and daily limits
    // over without replacing any unrelated practice records.
    const active=p.friends?.[prior],target=p.friends?.[selected];
    if(active){
     const today=day(t);
     const done=[active,target].flatMap(f=>f?.day===today?f.done:[]);
     p.friends={...p.friends,[selected]:{...active,...target,day:today,done:[...new Set(done)],
      hearts:Math.max(active.hearts,target?.hearts||0),favorite:!!(active.favorite||target?.favorite)}};
    }
    if(p.nickname)p.nicknames={...p.nicknames,[selected]:p.nickname};
    p.gear={...p.gear,form:selected};
   }
  }else if(!canWear(p,prior))routine(p,{action:'gear',slot:'form',choice:p.birth.form},t);
  return;
 }
 if(p.battle&&!p.battle.result)throw Error('Finish this duel before revealing your fighter.');
 const roll=hatchRollFor(original);
 p.birth={...roll,genesisId,species,xp};
 if(selected!==null)p.birth.formLocked=true;
 p.species=species;p.companion=true;
 routine(p,{action:'gear',slot:'form',choice:roll.form},t);
}
export const formLevels=forms.map(()=>1);
export function legacyFormLevel(p,i){
 if(!p.birth||p.birth.formLocked||(p.birth.version??1)!==1||i===p.birth.form)return 0;
 return i===8?5:i===9?10:0;
}
export function canWear(p,i,rank=arenaProgress(p).rank){
 if(!Number.isInteger(i)||!forms[i])return false;
 if(!p.birth||p.birth.form===i)return true;
 const legacy=legacyFormLevel(p,i);
 return legacy>0&&rank>=legacy;
}
export const levels=[0,40,100,180,280,400,550,730,940,1200];
// The original Hatchery retains its ten-level ledger. Additional XP unlocks
// practice powers only. Never sum two ledgers that can credit the same activity.
export const arenaSteps=[...levels,1300,1420,1560,1720,1900,2100,2320,2560,2820,3100];
export const supplyPath=['gas','moon','cover','pump','whale','refund','heal','blink','buyback','cycle'];
export const petAge=n=>n>=10?3:n>=7?2:n>=4?1:0;
export const ageNames=['Baby','Kid','Teen','Grown'];
export function arenaProgress(p,original){
 if(p.birth&&original?.genesisId!==p.birth.genesisId)original=p.birth;
 const raw=previewXP(p),play=Number.isSafeInteger(raw)&&raw>=0?raw:0;
 const verified=Number.isSafeInteger(original?.xp)&&original.xp>=0?original.xp:null;
 const score=verified===null?play:verified<levels.at(-1)?verified:Math.max(verified,play);
 const rank=arenaSteps.filter(n=>score>=n).length;
 return {rank,age:petAge(rank),play,verified,score,next:arenaSteps[rank]??null,
  progress:rank===20?100:Math.floor(100*(score-arenaSteps[rank-1])/(arenaSteps[rank]-arenaSteps[rank-1])),
  unlocked:supplyPath.slice(0,Math.max(0,rank-10))};
}
export const slots=[
 ['head',...fittings.head.map(g=>g.name)],['tool',...fittings.tool.map(g=>g.name)],
 ['face','Glacier visor','Sun shades'],['charm','Orbit star','Sun disk'],
 ['body','Flight scarf','Reef suit'],['back','Wing fins','Jet fins'],
 ['companion','Mini Ray','Byte light'],['habitat','Star lagoon','Solar ridge']
];
export const routines={care:'Cuddle',train:'Train',rest:'Rest'};
export function previewXP(p){return (p.playXP||0)+p.feeds*20+Object.values(p.routine||{}).reduce((s,n)=>s+n.count*5,0);}
export const level=x=>levels.filter(n=>n<=x).length;
export function routine(p,d,t){
 if(d.action==='gear'){
  if(d.slot==='form'){
   if(!Number.isInteger(d.choice)||!forms[d.choice])throw Error('Choose a play form.');
   if(!canWear(p,d.choice))throw Error('That pet belongs to a different hatch.');
   if(p.battle&&!p.battle.result&&formOf(p.gear)!==d.choice)throw Error('Finish this duel before switching fighters.');
   // Claim an older single-name save for the form it was last played with.
   if(p.nickname){p.nicknames??={};p.nicknames[formOf(p.gear)]=p.nickname;}
   if(p.nicknames?.[d.choice])p.nickname=p.nicknames[d.choice];
   else delete p.nickname;
   p.gear??={};p.gear.form=d.choice;return;
  }
  if(['float','tool'].includes(d.slot)&&p.battle&&!p.battle.result)throw Error('Change battle gear between duels.');
  if(d.slot==='float'&&Number.isInteger(d.choice)&&d.choice>=0&&d.choice<=4){
   p.gear??={};p.gear.float=d.choice;return;
  }
  if(!Number.isInteger(d.choice)||d.choice<0||!slots.some(([k,...names])=>k===d.slot&&d.choice<=names.length))throw Error('Choose a fitting.');
  p.gear??={};p.gear[d.slot]=d.choice;return;
 }
 if(!Object.hasOwn(routines,d.action))throw Error('Unknown routine.');
 p.routine??={};
 const before=p.routine[d.action];
 if(before?.day===day(t))throw Error('Already done today.');
 if(d.action==='train'&&d.answer!==exercise(t).answer)throw Error('Try again. Pick the best move for the situation.');
 p.routine[d.action]={day:day(t),at:t,count:(before?.count||0)+1};
}
export function exercise(t){
 return [
  {q:'A 31 damage surge is coming. Which move blocks 25?',answer:'guard'},
  {q:'Your opponent has 40 HP and you have full energy. Which move finishes the duel?',answer:'burst'},
  {q:'You have no energy. Which attack earns one?',answer:'pulse'}
 ][daily(t)%3];
}
export const kit=kind=>[[11,0,14],[29,0,0],[15,16,0],[22,9,0],[8,0,20],[19,12,0]][kind];
