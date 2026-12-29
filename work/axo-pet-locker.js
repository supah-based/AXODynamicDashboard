import {day} from './battle.js';

// Static enamel icons for the two choices in each cosmetic slot.
// Each item has a silhouette, shadow facets, colored insert and highlight.
const gold='#ffbd48',ice='#55eaff',rose='#ff6557',violet='#ac86ff';
const pieces={
 head1:[gold,'M10 19 24 30 33 11 42 30 56 19 51 49 15 49Z','M10 19 23 37 15 47ZM33 11V31L23 37ZM56 19 51 49 40 37ZM15 42H51V45H15Z','M33 25 40 35 33 44 26 35Z','M15 38 13 26M29 34 33 29 36 34M19 46H28'],
 head2:[ice,'M6 24Q30 8 58 23L54 43Q29 32 10 46Z','M8 32Q28 19 57 30L54 43Q31 32 10 46Z','M15 27Q33 18 51 26L49 35Q32 29 16 37Z','M27 27V33M32 24V31M37 26V32M20 22 26 20'],
 face1:[ice,'M4 20 24 16 32 19 41 16 60 20 54 42 39 47 32 37 24 47 10 43Z','M10 35 32 29 55 36 39 47 32 37 24 47 10 43Z','M10 24H54L49 38 40 40 32 31 24 41 15 38Z','M16 33 22 26M21 34 28 26M42 34 48 27'],
 face2:['#ff9661','M4 19 22 17 32 21 41 17 60 19 55 38 48 45 38 43 32 35 26 43 15 45 8 39Z','M7 25 57 24 54 39 48 45 38 43 32 34 25 43 15 45 8 39Z','M10 24 29 24 24 39 15 40ZM35 24H54L49 40 40 38Z','M14 30 19 25M17 33 25 25M41 32 47 26'],
 body1:[rose,'M7 21 32 29 56 17 54 32 35 48 19 43 9 35ZM9 35 2 50 9 49 9 56 24 42Z','M7 21 34 35 55 22 50 14 29 18 14 14ZM12 31 33 39 47 34 35 48 19 43Z','M16 30 27 35 21 44 12 38Z','M12 25 30 31M37 30 49 24'],
 body2:['#65dfb9','M18 10 32 16 46 10 57 22 48 29 51 49 32 55 13 49 16 29 7 22Z','M18 10 32 16 46 10 32 36ZM12 48 18 26 32 36 46 26 52 48 32 55Z','M19 35 32 41 45 35 44 46 32 51 20 46Z','M13 21 19 16 26 23M37 23 44 16M28 37 32 33 36 37 32 41Z'],
 back1:[ice,'M4 11 24 20 32 31 41 20 60 11 54 31 48 32 52 35 44 44 38 43 32 52 26 43 20 44 12 35 16 32 10 31Z','M4 11 22 25 32 37 42 25 60 11 44 44 32 52 20 44Z','M24 32 32 27 40 32 32 49Z','M9 19 21 28M13 28 20 33M56 19 43 28M50 29 44 33'],
 back2:['#ff7941','M4 9 22 18 32 34 42 18 60 9 55 34 48 30 45 45 40 42 32 53 24 42 19 45 16 30 9 34Z','M10 17 31 40 54 17 44 44 32 53 19 45Z','M21 19 27 16 32 32 37 16 43 19 36 44 28 44Z','M10 16 16 25M54 16 48 25M23 23 27 34M41 23 37 34'],
 tool1:[violet,'M6 54 33 26 29 15 42 5 57 7 59 22 48 35 38 32 11 59Z','M11 59 6 54 37 29 57 7 59 22 48 35 38 32Z','M34 16 42 9 54 10 54 20 47 29 37 26Z','M38 17 45 12 50 13M34 24 41 31M19 46 29 36'],
 tool2:[gold,'M7 51 26 30 22 24 33 12 39 18 53 4 60 11 46 25 52 31 40 42 34 38 14 58Z','M13 58 37 29 60 11 46 25 52 31 40 42 34 38Z','M25 25 34 16 48 30 39 39Z','M15 48 26 37M43 19 54 9M32 25 39 32'],
 charm1:[violet,'M32 5 40 21 59 24 45 38 49 57 32 48 15 57 19 38 5 24 24 21Z','M32 32 32 5 40 21ZM32 32 59 24 45 38ZM32 32 49 57 32 48ZM32 32 15 57 19 38ZM32 32 5 24 24 21Z','M32 21 41 33 32 43 23 33Z','M27 32 32 26 36 31'],
 charm2:[gold,'M32 3 39 12 51 10 53 23 62 32 52 39 51 53 39 51 32 61 24 51 11 54 11 40 3 32 12 24 11 11 25 12Z','M10 32A22 22 0 1 1 54 32A22 22 0 1 1 10 32Z','M16 32A16 16 0 1 1 48 32A16 16 0 1 1 16 32Z','M32 20V44M25 25H36Q43 30 36 32Q45 36 36 40H25M28 25V40M28 32H36'],
 companion1:[ice,'M3 19 19 23Q32 5 45 23L61 19 54 35 39 42Q28 56 47 51Q31 62 27 43L10 35Z','M3 19 23 33 42 33 61 19 54 35 39 42 27 43 10 35Z','M16 28Q33 21 47 28Q47 43 31 43Q14 42 16 28Z','M24 31V35M38 31V35M29 37Q31 39 34 37'],
 companion2:[gold,'M17 16 32 13 47 16 55 30 49 47 32 52 15 47 9 30ZM31 15 28 7 34 7 33 16Z','M12 34 32 42 52 34 49 47 32 52 15 47Z','M16 26 32 22 48 26 46 36 32 42 18 36Z','M25 29V34M39 29V34M15 21 23 17M3 26V35M61 26V35'],
 habitat1:[violet,'M6 35 15 22 28 32 38 24 58 34 57 45 32 56 6 45ZM40 7 43 13 50 16 43 18 40 25 37 18 31 16 37 13Z','M6 35 32 45 58 34 57 45 32 56 6 45Z','M10 35 31 30 53 35 31 43Z','M18 36 23 35 31 37 39 35M17 10V16M14 13H20'],
 habitat2:['#ff9861','M5 38 23 15 35 30 46 19 59 38 57 46 32 55 7 46ZM35 14A9 9 0 1 1 53 14A9 9 0 1 1 35 14Z','M5 38 32 45 59 38 57 46 32 55 7 46ZM23 15 26 35 35 30Z','M13 37 31 34 48 36 32 41Z','M16 28 23 19 26 24M45 25 49 30']
};
function icon(key){
 const [tone,outline,shade,gem,light]=pieces[key],id='kit-'+key;
 return `<svg aria-hidden="true" focusable="false" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round">
 <defs><linearGradient id="${id}" x2=".28" y2="1"><stop stop-color="#fffdd5"/><stop offset=".34" stop-color="${tone}"/><stop offset="1" stop-color="#402665"/></linearGradient></defs>
 <path d="${outline}" fill="url(#${id})" stroke="#010d20" stroke-width="4"/>
 <path d="${shade}" fill="#151140" opacity=".54"/><path d="${outline}" stroke="${tone}" stroke-width="1.5" fill="none"/>
 <path d="${gem}" fill="#153653" stroke="${tone}" stroke-width="1.6"/>
 <path d="${light}" stroke="#edffff" stroke-width="2.3" fill="none"/></svg>`;
}
function wardrobe(closet){
 const equipped=closet.querySelectorAll('[aria-pressed=true]').length;
 const summary=document.createElement('span');
 summary.className='loadoutCount';summary.textContent=equipped+' / '+closet.children.length+' equipped';
 const title=closet.parentElement.querySelector('h2');
 title.after(summary);
 closet.previousElementSibling.textContent='Select once to equip, again to remove. HD switches to 3D for fittings.';
 for(const row of closet.children){
  row.setAttribute('role','group');row.setAttribute('aria-label',row.querySelector('label').textContent);
 }
 for(const piece of closet.querySelectorAll('[data-slot]')){
  const key=piece.dataset.slot+piece.dataset.choice;
  if(!Object.hasOwn(pieces,key))continue;
  piece.style.setProperty('--enamel',pieces[key][0]);
  piece.insertAdjacentHTML('afterbegin',icon(key));
 }
}
function passport(steps){
 const reached=steps.querySelectorAll('.reached');
 const current=reached[reached.length-1];
 const h=document.createElement('h3');
 h.textContent='Hatchery levels';
 const label=document.createElement('span');
 label.textContent=current?'Level '+reached.length+' / '+steps.children.length:'XP requirements';
 h.className='rankHeading';h.append(label);
 steps.before(h);
 if(current)current.setAttribute('aria-current','step');
}
// Scout Rush contributes to game progress on the signed Streams pet.
// Keep it separate from the verified Hatchery level and epoch.
function scoutRecord({owner,pet,now}){
 const panel=document.createElement('section');
 panel.className='scoutRecord';
 panel.setAttribute('aria-labelledby','scoutRecordTitle');
 panel.innerHTML='<header><h3 id="scoutRecordTitle">Scout <em>Rush</em></h3>'+
  '<button type="button" data-nav="log">Play Scout Rush <span aria-hidden="true">›</span></button></header>';
 if(!owner){
  panel.insertAdjacentHTML('beforeend','<p>Sign in to challenge friends, track your record and earn pet play XP.</p>');
  return panel;
 }
 const record=pet?.rush;
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const earned=Number.isFinite(now)&&record?.day===day(now)?Math.min(count(record.earned),24):0;
 const stats=[['Duels',record?.games],['Wins',record?.wins],['Correct reads',record?.correct]];
 panel.insertAdjacentHTML('beforeend','<div class="scoutProgress"><dl aria-label="Lifetime record">'+
  stats.map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+count(n).toLocaleString()+'</dd></div>').join('')+
  '</dl><div class="scoutDaily"><div><strong>'+earned+' / 24</strong> play XP today</div>'+
  '<meter aria-label="Scout Rush play XP today" min="0" max="24" value="'+earned+'"></meter>'+
  '<small>Resets at 00:00 UTC</small></div></div>');
 return panel;
}
// Fitting or changing a lineage rebuilds the panel. Keep keyboard
// navigation on the chosen item after a refresh, including slider steps.
let restore;
function keyboard(layout){
 const targets='[data-slot],.lineup button,.schools button,.renderSetting button,#level';
 const choices=[...layout.querySelectorAll(targets)];
 if(restore?.screen===document.body.dataset.screen&&performance.now()-restore.when<1800&&document.activeElement===document.body)
  choices[restore.index]?.focus({preventScroll:true});
 restore=null;
 const keep=e=>{
  const control=e.target.closest(targets);
  if(control?.matches(':focus-visible'))
   restore={screen:document.body.dataset.screen,when:performance.now(),index:choices.indexOf(control)};
 };
 layout.addEventListener('click',keep);
 layout.addEventListener('change',keep);
}
export function dressLocker(state={}){
 const layout=document.querySelector('#content .layout');
 if(!layout||layout.classList.contains('petLocker'))return;
 const closet=layout.querySelector('.closet'),steps=layout.querySelector('.steps');
 if(!closet&&!steps)return;
 layout.classList.add('petLocker');
 const den=layout.querySelector('.den');
 const hero=document.createElement('div');hero.className='kitStage';
 const scene=den.querySelector('#habitat');
 den.prepend(hero);hero.append(den.querySelector('.between'),scene);
 const controls=document.createElement('section');controls.className='kitControls';
 controls.append(...Array.from(den.children).slice(1));den.append(controls);
 if(closet)wardrobe(closet);
 if(steps){
  passport(steps);
  hero.after(scoutRecord(state));
 }
 keyboard(layout);
}
