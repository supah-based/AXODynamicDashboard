// Test-only signed legacy passport and disposable Arena save. No real wallet.
import assert from 'node:assert/strict';
import {createPet,play,feed} from './axo-pet-battle.mjs';
export const wallet='0x'+'b'.repeat(40);
export function passport(owner=wallet,pet={}){
 const genesisId=pet.genesisId||'AXO-0000000009';
 return {wallet:owner,connected:true,hatched:true,petAccess:true,checkedAt:Date.now(),passportReady:true,
  passport:{x:true,telegram:true},pet:{name:'Pip',lineage:'Sapphire Chain Courier',lineageId:'sapphire_tide',
   level:1,xp:0,epochXp:0,nft:{status:'unminted'},actions:{},vitals:{},...pet,genesisId,
   character:pet.character||{genesisId,form:9,source:'legacy',locked:false,canChoose:true,identityVerified:true}}};
}
export function cachedPassport(req,owner,mode){
 return mode==='play'?passport(owner).pet:null;
}
export async function signedArena(page,{owner=wallet,pet=createPet(),candidates=[],native={}}={}){
 const state=()=>({now:Date.now(),owner,pet,calls:[],candidates});
 await page.route('**/api/pet/state',r=>r.fulfill({json:state()}));
 await page.route('**/api/hatchery-heat*',r=>r.fulfill({json:passport(owner,native)}));
 await page.route('**/api/pet/action',r=>{
  const d=r.request().postDataJSON();assert.equal(d.owner,owner);
  if(d.action==='feed')feed(pet,candidates.find(c=>c.key===d.key),d,Date.now());
  else play(pet,d,Date.now());
  return r.fulfill({json:state()});
 });
 return pet;
}
