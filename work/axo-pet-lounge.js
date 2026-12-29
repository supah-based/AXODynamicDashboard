import {formats,settings} from './axo-pet-club.mjs';
import {modes,venues} from './reef.js';
const $=id=>document.getElementById(id);
const premium={
 vault:['02 × 02','Carry the diamond. Trust your exit liquidity.','#90ffb5'],
 rugfall:['2–4 pets','Liquidity locked. Floor sold separately.','#ff8fcc'],
 whale:['01 × 03','One whale. Three very angry shrimps.','#77e8ff']
};
const badge={
 vault:'M6 4h12l4 6-10 11L2 10zM2 10h20M12 21l-4-11 4-6 4 6-4 11',
 rugfall:'M2 4h7l-2 4 4 3-4 5H2zm20 0h-8l-1 5 4 2-4 7h9zM3 19v2m3-2v2m11-1v2m4-2v2',
 whale:'M2 8q6-5 12 3 4 4 5-1-3-1-3-4 4 0 4 2 0-3 3-3v4l-2 2q-1 9-12 8-7-1-7-11Zm4 4h1'
};
const mark=k=>'<svg width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" viewBox="0 0 24 24"><path d="'+badge[k]+'"/></svg>';
export const venue=k=>modes[k].title||venues[k]||venues[modes[k].venue];
export const practice=(k,style)=>style==='cup'?'Practice tournament':style==='challenge'?'Practice challenge':settings(k).max===2?'Practice vs 1 bot':'Practice vs 3 bots';
export const games=['vault','rugfall','whale','climb','duel','ball','wallet','diamond','rug','classic','bags'];
const lead={climb:'axo',wallet:'penguin',ball:'pup',duel:'cat',classic:'frog',rug:'capy',bags:'bandit',diamond:'runner'};
const shade={reef:'#6cfad7',tank:'#91cfff',launch:'#ffc364'};
const number=i=>String(i+1).padStart(2,'0');
export function districts(key){
 return '<div class="districts" role="group" aria-label="Choose a stage">'+games.map((k,i)=>{
  const m=modes[k],extra=!premium[k];
  const [tag,saying,color]=premium[k]||[m.title?'Platform':k==='duel'?'Duel':'Brawl',m.goal,shade[m.venue]];
  const art=m.venue==='reef'?'/pet/tidefall.png':'/pet/venue-'+m.venue+'.webp';
  return `<button type="button" class="scene-${k}" style="--scene-tone:${color};${extra?'--art:url('+art+')':''}" aria-pressed="${k===key}" data-mode="${k}" title="${saying}">
   ${extra?'<img alt="" loading="lazy" src="/pet/arena-'+lead[k]+'-idle.webp">':''}
   <span>${extra?number(i):mark(k)} ${tag}</span><b>${m.name}</b></button>`;
 }).join('')+'</div>';
}
export function showStage(key){
 const rail=document.querySelector('.districts'),i=games.indexOf(key);
 if(!rail||i===-1)return;
 const item=rail.children[i];
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const jump=rail.dataset.ready;
 rail.dataset.ready='true';
 const left=item.offsetLeft+item.offsetWidth/2-rail.clientWidth/2;
 rail.scrollTo({left,behavior:jump&&motion?'smooth':'instant'});
 $('stageIndex').textContent=number(i)+' / '+games.length;
 const title=$('playName'),words=modes[key].name.split(' ');
 title.replaceChildren();
 if(words.length>1){
  const ending=document.createElement('em');ending.textContent=words.pop();
  title.append(words.join(' ')+' ',ending);
 }else title.textContent=modes[key].name;
 if(jump&&motion){
  document.querySelector('.selectIntro').animate([{opacity:.55,translate:'-13px 0'},{opacity:1,translate:'0 0'}],{duration:270,easing:'ease-out'});
 }
}
export function eventControls({format,ante,signed,invite}){
 return '<section class="queue">'+
 '<div class="contest"><div role="group" aria-label="Room format">'+Object.entries(formats).map(([k,v])=>'<button data-format="'+k+'" aria-pressed="'+(format===k)+'">'+v.name+'</button>').join('')+'</div><p id="formatDescription">'+formats[format].detail+'</p></div>'+
 '<div class="buyIn"><label for="ante">Entry</label><select aria-label="Entry preview" id="ante">'+[0,100,1000,10000,-1].map(n=>'<option value="'+n+'" '+(n===ante||n===-1&&![0,100,1000,10000].includes(ante)?'selected':'')+'>'+(n===0?'Free play':n===-1?'Custom preview':n.toLocaleString('en-US')+' AXO preview')+'</option>').join('')+'</select><input id="customAnte" type="number" step="1" min="1" max="1000000000" value="'+(ante||'')+'" placeholder="AXO per seat" aria-label="Preview AXO per seat" hidden><small id="estimate" role="status">No tokens required</small></div></section>'+
 (invite?'<div class="joinBar"><b>Private invitation</b><button class="go" data-action="'+(signed?'invite':'wallet')+'">'+(signed?'Join invite':'Sign in to join')+' →</button></div>':'');
}
export function updateFormat(k,style,signed){
 const spec=settings(k,style);
 const longest=Math.max(...modes[k].name.split(' ').map(word=>word.length));
 if(longest>7)$('playName').dataset.long=String(longest);
 else delete $('playName').dataset.long;
 const tone=premium[k]?.[2]||'#c2ff54';
 const env=premium[k]?k:modes[k].venue;
 const hero=$('gameShell');
 hero.dataset.map=env;hero.style.setProperty('--tone',tone);
 $('tagline').textContent=premium[k]?.[1]||({classic:'Only one bag survives.',diamond:'Paper hands get nothing.',ball:'Someone else pays the gas.',duel:'Settle the FUD.',climb:'The only chart you can climb.',rug:'Audited by the dev’s cousin.',bags:'Buy low. Run fast.',wallet:'Cold storage was sold out.'})[k];
 $('sizeTag').textContent=spec.min===4&&style==='match'?(k==='vault'?'2 vs 2':'1 vs 3'):spec.min===spec.max?spec.min+' players':'2–4 players';
 for(const b of document.querySelectorAll('[data-format]'))b.setAttribute('aria-pressed',String(b.dataset.format===style));
 $('formatDescription').textContent=spec.min===4&&style==='match'?'Four seats. '+(k==='vault'?'Mint vs Rose, alternating seats.':'One turn as the whale per player.'):formats[style].detail;
 for(const b of document.querySelectorAll('[data-action="practice"],[data-launch="practice"]'))b.textContent=practice(k,style);
 if(signed)for(const b of document.querySelectorAll('[data-action="host"],[data-launch="host"]'))b.textContent=style==='match'?'Host match':style==='challenge'?'Host challenge':'Host tournament';
 const amount=readAnte();
 $('customAnte').hidden=$('ante').value!=='-1';
 $('estimate').textContent=amount?spec.max+' seats · '+(amount*spec.max).toLocaleString('en-US')+' AXO preview · No transfers':amount===0?'No tokens required':'Preview only · Enter 1 to 1B AXO';
}
export function readAnte(){
 const val=Number($('ante').value),n=val===-1?Number($('customAnte').value):val;
 return val===0?0:Number.isSafeInteger(n)&&n>=1&&n<=1000000000?n:null;
}
