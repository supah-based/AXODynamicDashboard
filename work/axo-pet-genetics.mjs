// Roll tables are versioned with the hatch. Preserve order and weights
// when adding new editions so a refreshed passport cannot change its rolls.
export const rarities=[
 {name:'Common',odds:60,color:'#a8d1dc'},
 {name:'Uncommon',odds:30,color:'#adfb6a'},
 {name:'Rare',odds:10,color:'#e4a6ff'}
];
export const validRoll=id=>Number.isInteger(id)&&id>=0&&id<10;
export const rarity=id=>validRoll(id)?rarities[id<5?0:id<8?1:2]:null;
// Five common traits at 12% each, three uncommon at 10%, two rare at 5%.
function weighted(n){
 return n<60?Math.floor(n/12):n<90?5+Math.floor((n-60)/10):8+Math.floor((n-90)/5);
}
const tickets=10*100*100*100;
function draw(n){
 return {version:2,form:n%10,trait:weighted(Math.floor(n/10)%100),
  passive:weighted(Math.floor(n/1000)%100),styleRoll:weighted(Math.floor(n/100000)%100)};
}
export function hatchRoll(id){
 if(typeof id!=='string'||!/^AXO-[0-9A-F]{10}$/.test(id))throw Error('Invalid AXO.pet origin.');
 // Use all 40 bits of the original random ID. Each of the 10 million
 // tickets has either 109951 or 109952 possible source IDs.
 return draw(parseInt(id.slice(4),16)%tickets);
}
// Only the signed AXO.pet snapshot supplies this selection. The original
// genesis ticket still determines every combat roll, including older pets.
export function lockedCharacterForm(original){
 const c=original?.character;
 return c?.locked===true&&validRoll(c.form)&&(c.source==='legacy'||c.source==='hatch')&&
  typeof c.genesisId==='string'&&/^AXO-[0-9A-F]{10}$/.test(c.genesisId)&&c.genesisId===original.genesisId?c.form:null;
}
export function hatchRollFor(original){
 const roll=hatchRoll(original?.genesisId);
 roll.form=lockedCharacterForm(original)??roll.form;
 return roll;
}
export function trialRoll(){
 const sample=new Uint32Array(1);
 do{crypto.getRandomValues(sample);}while(sample[0]>=Math.floor(2**32/tickets)*tickets);
 return draw(sample[0]%tickets);
}

// A style's upside and downside are equal. Damage is measured immediately
// before contact. In daily mode this is missing HP, not remaining HP.
export const tradeStyles=[
 ['Early Buyer','light',false,1],['Dip Scalper','light',true,1],
 ['Block Bid','heavy',false,1],['Margin Call','heavy',true,1],
 ['Gas Sniper','toss',false,1],['Rug Catcher','toss',true,1],
 ['Mint Rush','skill',false,2],['Short Squeeze','skill',true,2],
 ['Genesis Block','ultimate',false,3],['Liquidator','ultimate',true,3]
].map(([name,kind,late,n])=>({name,kind,late,n,
 text:kind[0].toUpperCase()+kind.slice(1)+' hits · +'+n+' '+(late?'at 50% or more':'below 50%')+' rival damage, −'+n+' otherwise.'}));
const attack=[null,'light','light','heavy','skill','ultimate',null,'light','light','heavy','heavy','toss','heavy','heavy'];
const daily={pulse:'light',heavy:'heavy',skill:'toss',pet:'skill',burst:'ultimate'};
export function styleValue(style,damage){
 if(!style||!Number.isFinite(damage))return 0;
 return (damage>=50)===style.late?style.n:-style.n;
}
export function styleHit(id,move,damage){
 if(!validRoll(id))return 0;
 const style=tradeStyles[id],kind=typeof move==='string'?daily[move]:attack[move];
 return kind===style.kind?styleValue(style,damage):0;
}
