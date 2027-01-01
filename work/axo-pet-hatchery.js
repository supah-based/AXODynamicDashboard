// AXO.pet owns identity, vitals and ritual receipts. AXO.vision supplies the
// public epoch. None of those values are inferred from the arcade save.
import {pets,formOf,lineageKeys,hatchRollFor} from './battle.js';
import {lockedCharacterForm} from './axo-pet-genetics.mjs';
import {stageMarkup} from './stages.js';
const $=id=>document.getElementById(id);
const home='https://axo.pet/hatchery';
const kinds={snack:'play',care:'cuddle',train:'train',rest:'rest'};
const labels={play:'Play',cuddle:'Cuddle',train:'Train',rest:'Rest'};
const number=v=>Number.isSafeInteger(v)&&v>=0?v.toLocaleString():'—';
const date=t=>t?new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const lineage=p=>pets.findIndex(x=>p?.lineage===x.name+' '+x.affinity);
const changed=()=>Error('Your wallet changed. Check your connection before continuing.');

export function createHatchery({read,esc,link,access,draw,notice,onSnapshot}){
 let data=null,epoch=null,job=null,epochAt=0,revision=0;
 const wallet=()=>read()?.owner;
 const current=()=>data?.wallet===wallet()&&data?.connected?data:null;
 const reset=()=>{data=null;revision++;onSnapshot?.(null);};
 function accept(next,event='sync'){
  data=next;
  return onSnapshot?.(next,event);
 }
 function active(p){
  const linked=current()?.pet;
  return linked&&p.companion&&(p.birth?p.birth.genesisId===linked.genesisId:lockedCharacterForm(linked)===null&&formOf(p.gear)===0)&&p.species===lineage(linked)?linked:null;
 }
 async function request(route='',payload){
  const r=await fetch('/api/hatchery-heat'+route,{cache:'no-store',signal:AbortSignal.timeout(route==='/hatch'||route.startsWith('/scout')?85000:route?35000:5000),
    ...(payload?{method:'POST',headers:{'x-axo-request':'1','Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  const result=await r.json();
  if(!r.ok)throw Object.assign(Error(result.error||'AXO.pet is unavailable. Check your passport.'),{code:result.code});
  return result;
 }
 async function resume(force=false){
  const owner=wallet(),rev=++revision;
  if(!owner){reset();return;}
  try{
   const next=await request(force?'?refresh=1':'');
   if(rev!==revision||owner!==wallet())return;
   if(next.wallet!==owner)throw changed();
   return accept(next);
  }catch(e){if(rev===revision)data=null;if(force)throw e;}
 }
 async function connect(){
  const owner=wallet();
  if(!owner)return access.open();
  if(parent!==window&&parent.AxoHatcheryHeat?.connect){
   await parent.AxoHatcheryHeat.connect();
  }else{
   const provider=window.ethereum;
   if(!provider?.request)throw Error('Use the Streams wallet or an injected wallet to sign in to AXO.pet.');
   const c=await request('/challenge',{});
   if(c.origin!=='https://axo.pet'||c.chainId!==4663||typeof c.message!=='string'||
     !c.message.toLowerCase().startsWith('axo.pet wants you to sign in with your ethereum account:\n'+owner+'\n')||
     !c.message.includes('Sign in to AXO. This does not submit a transaction or grant token approval.'))throw Error('Invalid AXO.pet sign-in.');
   const account=async()=>(await provider.request({method:'eth_accounts'}))[0]?.toLowerCase();
   if(owner!==wallet()||await account()!==owner)throw changed();
   const hex='0x'+Array.from(new TextEncoder().encode(c.message),v=>v.toString(16).padStart(2,'0')).join('');
   const signature=await provider.request({method:'personal_sign',params:[hex,owner]});
   if(owner!==wallet()||await account()!==owner)throw changed();
   const next=await request('/verify',{signature});
   if(owner!==wallet()||next.wallet!==owner||!next.connected)throw changed();
   accept(next);
  }
  if(owner!==wallet())throw changed();
  await resume();
  if(!current())throw Error('Hatchery sign-in was not completed.');
 }
 async function save(kind){
  const action=kinds[kind],owner=wallet(),rev=++revision;
  if(!owner||!action||!current()?.pet?.actions?.[action]?.available)throw Error('Refresh your AXO.pet passport before saving.');
  try{
   const next=await request('/care',{owner,action});
   if(rev!==revision||owner!==wallet()||next.wallet!==owner)throw changed();
   if(next.careReceipt?.action!==action||!next.pet||!next.connected)throw Error('Check AXO.pet for confirmation.');
   accept(next);draw();notice(labels[action]+' saved on AXO.pet · '+number(next.pet.xp)+' verified pet XP');
  }catch(e){
   if(rev===revision){data=null;await resume();draw();}
   throw e;
  }
 }
 function epochText(){
  if(!epoch)return job?'Checking AXO.vision…':'Weekly standings unavailable';
  const live=epoch.startsAt<=Date.now()&&epoch.endsAt>Date.now()&&Number.isFinite(epochAt)&&Math.abs(Date.now()-epochAt)<900000;
  return `${esc(epoch.id)} · ${live?number(epoch.participants)+' players · '+number(epoch.xp)+' crew XP':'Check the latest standings'}`;
 }
 async function publicBoard(){
  if(!$('epochNow'))return;
  if(!job&&Date.now()-epochAt>300000){
   job=fetch('/api/axo-ecosystem',{cache:'no-store',signal:AbortSignal.timeout(26000)})
    .then(r=>r.ok?r.json():null).then(d=>{
     if(/^AXO-\d{4}-W\d{2}$/.test(d?.currentEpoch?.id)){
      epoch=d.currentEpoch;epochAt=d.asOf;
     }
    }).catch(()=>{}).finally(()=>{job=null;});
   $('epochNow').textContent='Checking AXO.vision…';
  }
  await job;
  if($('epochNow'))$('epochNow').textContent=epochText();
 }
 function vitalBars(p){
  return `<div class="genMeters">${['happiness','energy','curiosity','bond'].map(k=>[k,p.vitals?.[k]]).map(([k,n])=>`<div><span>${esc(k)}</span><b>${n==null?'—':number(n)+'%'}</b><i><em style="width:${Number(n)||0}%"></em></i></div>`).join('')}</div>`;
 }
 function panel(){
  const s=current(),p=s?.pet,i=lineage(p);
  const connect=wallet()?'Sign in to AXO.pet':'Connect wallet';
  const playing=read()?.pet&&active(read().pet);
  const birth=read()?.pet?.birth;
  const portrait=/^AXO-[0-9A-F]{10}$/.test(p?.genesisId)?
   stageMarkup({form:birth?.genesisId===p.genesisId?birth.form:hatchRollFor(p).form,rank:p.level},false):
   i>=0?`<img src="/pet/art/${lineageKeys[i]}.webp" alt="">`:'';
  const head=!p?`<div class="genIntro"><b>One wallet · One original AXO</b><p>${s?'Connect X and Telegram in Hatchery, then name and hatch your pet.':'Bring your pet’s name, lineage and verified progress into the treehouse. Sign in with the same wallet on Streams and AXO.pet. No spending approval.'}</p>
   <button class="go" data-hatch="${s?'refresh':'connect'}">${s?'Refresh Hatchery':connect}</button> <button data-nav="passport">Pet passport ›</button></div>`:
   `<div class="genTitle">${portrait}<div><small>${esc(p.lineage)}</small><h2>${esc(p.name)}</h2><strong>Lv ${p.level} · ${number(p.xp)} pet XP</strong></div></div>
    ${vitalBars(p)}
    <div class="genLine"><strong>${number(p.streak)} day streak</strong><span>${p.epoch?esc(p.epoch)+' · ':''}${number(p.epochXp)} epoch XP</span></div>
    <div class="genRitual">${Object.entries(kinds).map(([k,a])=>{
      const v=p.actions?.[a],ready=i>=0&&v?.available;
      return `<button data-ritual="${k}" ${ready?'':'disabled'}><b>${labels[a]}</b><span>${v?.done?'Done ✓':v?.uncertain?'Check':ready?'Start ›':'Locked'}</span></button>`;
     }).join('')}</div>
    <p>${s.passportReady?'Play tosses a treat. Cuddle uses bubbles. Finish the activity and choose Save to record it on AXO.pet.':'Finish your AXO.pet passport for XP activities. Cuddles are available when ready.'}</p>
    <p>Checked ${date(s.checkedAt)}${p.reset?' · Resets '+date(p.reset):''}</p>
    <div class="genLine">${read()?.pet?.birth?'<button data-nav="passport">Fighter traits ›</button>':i>=0?playing?'<button class="go" data-hatch="arcade">Use arcade pet</button>':'<button class="go" data-hatch="join">Play as '+esc(p.name)+' →</button>':''}<button data-hatch="refresh">Refresh</button></div>`;
  return `<section class="genPet">${head}<div class="genLinks">${link(home+'?view=pet','My AXO')+link(home+'?view=quests','Quests')+link(home+'?view=wardrobe','Gear')+link(home+'?view=nft','NFT')}</div>
    <div class="genEpoch"><b>AXO.vision · Weekly epoch</b><p id="epochNow">${epochText()}</p>${link('https://www.axo.vision/epoch','Open standings')}</div>
    <p>Arcade XP and crew hearts stay in Streams. Only AXO.pet confirms original pet XP and weekly progress.</p></section>`;
 }
 function saveKey(p,kind){
  const a=kinds[kind];
  if(!a||!active(p)?.actions?.[a]?.available)return '';
  return `<button data-save-ritual="${kind}" class="denTrick nativeSave">Save ${labels[a]} on AXO.pet →</button>`;
 }
 async function submit(route,input){
  const owner=wallet(),rev=revision;
  if(!owner)throw changed();
  const next=await request(route,{owner,...input});
  if(rev!==revision||owner!==wallet()||next.wallet!==owner)throw changed();
  if((next.receipt||route==='/hatch')&&next.connected){
   const first=route==='/hatch'&&current()?.hatched===false&&next.hatched===true;
   accept(next,first?'hatch':'sync');
  }
  return next;
 }
 return {reset,current,active,resume,connect,save,saveKey,panel,publicBoard,vitalBars,lineage,scout:submit,hatch:name=>submit('/hatch',{name})};
}
