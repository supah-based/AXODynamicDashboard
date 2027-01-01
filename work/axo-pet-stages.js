// Portrait rig shared by Arena and Hatchery. IDs, growth thresholds and
// earned emblems come from the game. A preview never modifies a pet.
import {ageNames,formOf,forms,petAge,portraitPath} from './battle.js';
import {growthMark} from './axo-pet-attachments.mjs';

// Coordinates in the idle art's 250 × 250 design space, in form order.
// head centre, brow, eye line, chin, front paw x/y, face width
const anchors=[
 [137,32,79,119,182,142,101],[135,39,85,121,178,138,103],
 [137,29,71,112,178,148,104],[131,32,58,107,197,109,96],
 [126,10,37,85,175,102,126],[124,23,71,113,180,144,122],
 [113,29,53,102,174,128,100],[139,27,73,116,188,140,104],
 [139,32,65,112,202,138,98],[137,44,80,124,186,141,100]
];
const colors=['#ff98bc','#c4ff63','#85eaff','#ffd053'];
const length=[.69,.80,.91,1];
export function stageInfo(input={}){
 const form=formOf(input),name=forms[form];
 const rank=Number.isInteger(input.rank)?Math.max(1,Math.min(input.rank,20)):1;
 const age=petAge(rank);
 return {name,form,rank,age,label:ageNames[age],src:portraitPath(0,{form}),color:colors[age]};
}
export function growthRig(form,rank,brow,feet){
 const [,,,chin]=anchors[form];
 const ratio=length[petAge(rank)];
 const collar=brow+(feet-brow)*(chin-anchors[form][1])/(239-anchors[form][1]);
 const y=n=>n+(feet-Math.max(n,collar))*(1-ratio);
 return {collar,y};
}

// Scale from the collar down, preserving the original face and gills.
// The very same transform maps gear anchors into the new proportions.
export function portraitRig(input){
 const info=stageInfo(input),[cx,brow,eyes,chin,px,py,wide]=anchors[info.form];
 const ratio=length[info.age],height=chin+(250-chin)*ratio;
 const y=n=>n<=chin?n:chin+(n-chin)*ratio;
 const raw=info.src;
 const art=ratio===1?`<image href="${raw}" width="250" height="250"/>`:
  `<svg width="250" height="${chin+.35}" overflow="hidden"><image href="${raw}" width="250" height="250"/></svg>
   <svg y="${chin}" width="250" height="${height-chin}" viewBox="0 ${chin} 250 ${250-chin}" preserveAspectRatio="none" overflow="hidden"><image href="${raw}" width="250" height="250"/></svg>`;
 return {...info,art,cx,brow,eyes,chin,wide,px,py:y(py),height};
}

let next=0;
const star=(x,y,k=1)=>`<path transform="translate(${x} ${y}) scale(${k})" fill="#ffffec" d="M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12"/>`;
function egg(id){
 return `<defs>
  <radialGradient id="${id}-shell" cx=".28" cy=".14" r=".8">
   <stop stop-color="#fffdec"/><stop offset=".37" stop-color="#ffebfa"/><stop offset=".72" stop-color="#f6afcf"/><stop offset=".92" stop-color="#996199"/><stop offset="1" stop-color="#fc98ce"/>
  </radialGradient>
  <linearGradient id="${id}-crystal" x2=".28" y2="1">
   <stop stop-color="#fff"/><stop offset=".27" stop-color="#f8a9b5"/><stop offset=".55" stop-color="#ff5998"/><stop offset="1" stop-color="#711562"/>
  </linearGradient>
 </defs>
 <path fill="url(#${id}-shell)" stroke="#fff4e8" stroke-width="1.3" stroke-linejoin="round" d="M43 198L73 213L84 196L110 219L139 202L160 213L187 191L199 202L237 187C231 281 61 290 43 198Z"/>
 <path fill="#fff9ee" d="M45 199L73 213 84 196 110 219 139 202 160 213 187 191 199 202 236 188 197 207 186 197 161 219 139 208 109 224 84 201 73 218Z"/>
 <path fill="#b13f69" opacity=".44" d="M199 218l8 -6 6 3 -8 6Z M89 234l5 -2 6 6 -4 3Z M181 238l8 -9 5 2 -7 8Z"/>
 <g transform="translate(139 231)" stroke-linejoin="round">
  <path d="M0 -14L13 -3L0 15L-13 -3Z" fill="url(#${id}-crystal)" stroke="#fffde1" stroke-width="2"/>
  <path d="M0 -14L-4 -1 0 15 -13 -3Z" fill="#ff508e"/><path d="M-13 -3L-4 -1 4 -1 13 -3 0 2Z" fill="#fffbea"/>
 </g>${star(74,215,.6)}${star(145,223,.52)}`;
}
function marks({age,cx,rank},id){
 if(age===0)return egg(id);
 if(age===1)return `<g transform="translate(50 98) rotate(-17)">
  <path d="M0 -26 9 -9 27 -6 14 7 17 26 0 17 -17 26 -14 7 -27 -6 -9 -9Z" stroke="#faffb8" stroke-width="2" stroke-linejoin="round" fill="#b9fb39"/>
  <path d="M0 -26 0 1 -9 -9Z M27 -6 14 7 0 1Z M0 17 -17 26 0 1Z" fill="#fdffb8"/>
  <path d="M-17 26 -14 7 0 1 17 26 0 17Z" fill="#4d932b"/>
 </g>${star(31,83,.68)}${star(216,155,.78)}`;
 if(age===2)return `<path fill="#87edff" stroke="#cbfaff" stroke-width="1.4" d="M25 67 61 45 45 73 65 67 19 124 35 87 15 94Z M260 171 237 187 246 172 233 178 262 143 251 162 264 155Z"/>
 <path d="M15 94L45 73 19 124 35 87Z" fill="#337deb"/>${star(54,50,.68)}${star(249,194,.58)}`;
 const [x,y,w,h]=growthMark(rank).box,wide=47*w/h;
 return `<svg class="floatie" x="${cx-wide/2}" y="5" width="${wide}" height="47" viewBox="${x} ${y} ${w} ${h}" overflow="hidden"><image href="/pet/kit-floats.webp" width="1254" height="1254"/></svg>${star(49,92,.85)}${star(233,196,.72)}`;
}

// Use scoped IDs so the same pet at four different stages can be displayed
// side by side. The body stays still, the earned emblem and sparks hover.
export function stageMarkup(input,animate=true){
 const rig=portraitRig(input),{name,age,form,label,art,cx,height,color}=rig;
 const id='axo-stage-'+(++next),s=[1,.94,.94,.85][age];
 const left=140-125*s,top=age===0?132-rig.chin*.45:266-height*s;
 const motion=animate?' class="axoStageHover"':'';
 return `<svg class="axoPetStage" data-pet-age="${age}" data-pet-form="${form}" width="100%" viewBox="0 0 280 280" role="img" aria-label="${label} ${name}" xmlns="http://www.w3.org/2000/svg">
 ${animate?'<style>@media(prefers-reduced-motion:no-preference){.axoPetStage .axoStageHover{animation:axoStageDrift 3.4s ease-in-out infinite}@keyframes axoStageDrift{50%{transform:translateY(-4px)}}}</style>':''}
 <defs><radialGradient id="${id}"><stop stop-color="${color}" stop-opacity=".36"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
 <ellipse cx="140" cy="254" rx="90" ry="12" fill="#050612" opacity=".55"/>
 <circle cx="140" cy="143" r="137" fill="url(#${id})"/>
 ${age===0?'<clipPath id="'+id+'-egg"><path d="M0 0H280V209L204 210L138 241L69 222L0 209Z"/></clipPath>':''}
 <g${age===0?' clip-path="url(#'+id+'-egg)"':''}><g transform="translate(${left} ${top}) scale(${s})">${art}</g></g>
 <g${age===0?'':motion}>${marks({...rig,cx:left+cx*s},id)}</g>
 ${age===0?'<g'+motion+'>'+star(49,131,.7)+star(217,85)+star(68,70,.46)+'</g>':''}
 </svg>`;
}
