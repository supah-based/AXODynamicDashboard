import {hatchRoll,validRoll} from './axo-pet-genetics.mjs';

// Only accept the private AXO.pet projection. Never infer ownership from a
// display handle or expose the provider IDs / uniqueness registry to clients.
export function enrollment(d) {
 const v=d?.enrollment;
 if(d?.hatched!==false||v?.version!==2)return null;
 return {x:v.x===true,telegram:v.telegram===true,canHatch:v.canHatch===true&&v.x===true&&v.telegram===true};
}

export function characterView(identity,d,passport) {
 const id=identity.genesisId,v=d?.pet?.arena;
 if(!id||!identity.lineageId||!v||id!==v.genesisId||!validRoll(v.form)||
    !['legacy','random'].includes(v.selection)||typeof v.locked!=='boolean'||
    typeof v.identityVerified!=='boolean'||typeof v.canChoose!=='boolean')return null;
 const roll=hatchRoll(id),legacy=v.selection==='legacy';
 if(['version','trait','passive','styleRoll'].some(k=>v[k]!==roll[k])||
    (!legacy&&!v.locked)||((!legacy||!v.locked)&&v.form!==roll.form)||
    (v.canChoose&&(!v.identityVerified||v.locked)))return null;
 // A temporary disconnect must not change an already locked fighter.
 const identityVerified=v.identityVerified&&passport.x===true&&passport.telegram===true;
 return {genesisId:id,form:v.form,source:legacy?'legacy':'hatch',locked:v.locked,identityVerified,
  canChoose:identityVerified&&v.canChoose&&identity.nft.status!=='unknown'};
}

const error=(code,message,status=409)=>Object.assign(Error(message),{code,status});
export async function chooseCharacter(input,read,save) {
 const {form,genesisId}=input;
 if(Object.keys(input).some(k=>!['owner','form','genesisId'].includes(k))||!validRoll(form)||
    typeof genesisId!=='string'||!/^AXO-[0-9A-F]{10}$/.test(genesisId))
  throw error('invalid_request','Select one Arena character.',400);
 const before=await read();
 if(before?.genesisId!==genesisId||!before.character?.canChoose)
  throw error('character_locked','Refresh your passport. Only verified original pets can choose once.');
 try{await save({form});}
 catch(e){if(e.status<500&&e.status!==409)throw e;}
 // Reconcile an interrupted write once with a fresh authenticated GET.
 // A retry never submits a second write when a selection has already won.
 const pet=await read(),c=pet?.character;
 if(!c?.locked||!c.identityVerified||c.source!=='legacy'||c.form!==form||c.genesisId!==genesisId||
    pet.lineageId!==before.lineageId||pet.nft.status!==before.nft.status||
    pet.nft.contractAddress!==before.nft.contractAddress||pet.nft.tokenId!==before.nft.tokenId||
    pet.xp<before.xp)
  throw error('character_unconfirmed','Choice unconfirmed. Refresh AXO.pet before trying again.',502);
}
