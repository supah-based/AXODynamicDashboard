// Original cut-paper fighters. Paths are authored in pen space, y down.
// Each exposure is redrawn from pose + expression. There is no image tween.
import * as T from './three.module.js';
import {formOf,pets} from './battle.js';

const ink='#201726',cream='#fff0c8',pearl='#fffaf0',pink='#ff8296',gold='#ffd744';
const palette=['#43e5f6','#ff9031','#c4f648','#bb8bff','#ff6396','#82aaff'];
const goldShadow='#c66a2c';
const badges=['GM','SEND','HODL','404','WAGMI','NGMI'];
const sheets=new Map();
const contours=new Map();
function pathFor(key){
 if(!contours.has(key))contours.set(key,new Path2D(key));
 return contours.get(key);
}
function paper(n){
 const c=document.createElement('canvas');c.width=n;c.height=n;return c;
}
function grain(){
 if(sheets.has('grain'))return sheets.get('grain');
 const page=paper(640),c=page.getContext('2d');
 let seed=105;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<8130;i++){
  const x=rand()*640,y=rand()*640;
  c.fillStyle=i%2?'#40152d30':'#fff7dd55';
  c.fillRect(x,y,rand()**8*5+1,rand()*1.8);
 }
 c.fillStyle='#52284133';
 for(let i=0;i<780;i++){
  const x=rand()*640,y=rand()*640;
  c.fillRect(x,y,rand()*37,rand()+.2);
 }
 sheets.set('grain',page);return page;
}

function illustrator(c){
 let backwards=false;
 const brush=(p,fill,line=ink,w=7)=>{
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(line&&w){
   c.lineWidth=w;c.strokeStyle=line;c.stroke(p);
   if(w>=7&&line===ink){
    // Offset pen pass, deliberately broken along the contour.
    c.save();c.translate(-4.3,1.8);c.setLineDash([17,5,7,13,44,21]);
    c.lineWidth=1.65;c.strokeStyle='#201726be';c.stroke(p);c.restore();
   }
  }
 };
 const path=(d,...args)=>brush(pathFor(d),...args);
 const egg=(x,y,w,h,fill,line=ink,weight=6,r=0)=>{
  const p=new Path2D();p.ellipse(x,y,w,h,r,0,Math.PI*2);brush(p,fill,line,weight);
 };
 const dot=(x,y,w,h,color,r=0)=>egg(x,y,w,h,color,null,0,r);
 function part(x,y,a,fn,m=1){
  c.save();c.translate(x,y);c.rotate(a);c.scale(m,1);fn();c.restore();
 }
 function tag(word,x,y,size,fill=ink,a=0){
  part(x,y,a,()=>{
   if(backwards)c.scale(-1,1);
   c.font='bold '+size+'px Arial, sans-serif';
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=c.strokeStyle=fill;
   c.lineWidth=.65;c.fillText(word,0,0);c.strokeText(word,0,0);
  });
 }
 function flush(x,y){
  part(x,y,-.09,()=>{
   dot(0,0,25,11,'#ff838085');
   path('M-16 7l7-15M-7 9L1-7M3 9L12-9M13 8l7-11',null,'#b64461',3);
  });
 }
 function eye(x,y,rx,ry,p,color,side){
  part(x,y,p.hurt ? .22*side:-.085*side,()=>{
   if(p.hurt||p.down){
    path('M-21 -23L19 17M21 -18L-21 22',null,ink,10);
   }else if(p.blink||p.win&&side===1){
    path('M-26 5Q-4 -24 27 3M-25 7L-33 10',null,ink,8);
   }else{
    egg(0,0,rx,ry,pearl,ink,6);
    const shift=p.scared?-4:p.strike?rx*.31:rx*.19;
    const r=p.scared?rx*.25:rx*(p.pupil||.72);
    dot(shift,2,r,r*1.07,ink);
    dot(shift,6,r*.81,r*.84,color);
    dot(shift,-1,r*.69,r*.74,'#18142a');
    dot(shift-r*.24,-r*.45,r*.34,r*.32,pearl);
    dot(shift+r*.44,r*.24,r*.142,r*.16,pearl);
   }
  });
 }
 function mouth(p,wild=false){
  if(p.hurt||p.scared){
   path('M-42 9Q-38 -21 -7 -24Q29 -29 38 3Q43 40 4 41Q-29 43 -42 9Z','#4a1936',ink,6);
   path('M-25 28Q-7 2 24 26Q9 46 -25 28Z',pink,ink,4);
  }else if(p.strike||p.win||wild){
   path('M-52 -9Q-19 2 -1 -4Q21 2 49 -14Q32 37 2 39Q-31 38 -52 -9Z','#581c31',ink,6);
   path('M-21 26Q1 8 24 24Q4 47 -21 26Z',pink,ink,4);
   path('M-40 -5l15 2 -5 11Z M28 -5l9 0 -7 9Z',pearl,ink,3);
  }else{
   path('M-43 -6Q-25 15 0 -2Q19 11 42 -10M-44 -9l-3 7M43 -13l4 4',null,ink,6);
   path('M-8 4Q-4 30 9 20L16 4',pink,ink,4);
  }
 }
 function tongue(p){
  if(p.hurt||p.down){
   path('M-18 17C-45 54 -101 65 -103 37C-92 24 -71 43 -50 24L-35 7Z',pink,ink,6);
  }
 }
 function frills(p){
  for(const side of [-1,1])part(side===1?101:-102,9,side*p.flap,()=>{
   for(let j=0;j<3;j++)part(0,-29+j*29,-.65+.54*j,()=>{
    path('M4 -16Q65 -2 96 -39L110 -38L121 -64L122 -41L139 -58Q146 -36 125 -18L141 -20Q137 -8 112 0L127 3L97 12L103 18Q71 29 21 22Z','#ff8095',ink,7);
    path('M38 10Q102 14 125 -36Q111 -1 78 2L83 9Z','#d42b63',null);
    path('M55 -7L61 -16M67 -13L78 -28M91 -20L98 -34',null,'#fff5b9',4);
   });
  },side);
 }
 function axolotl(p,hood){
  frills(p);
  if(hood){
   path('M-169 50Q-159 -86 -90 -124L-76 -140L-58 -136Q-10 -174 66 -136Q128 -113 157 10Q188 119 74 133L6 154L-120 128Q-177 116 -169 50Z','#302840',ink,9);
   path('M-149 27Q-113 -115 8 -109Q136 -85 145 38',null,p.color,6);
   path('M-113 -45L-108 -68M-100 -59L-93 -80M-82 -73L-74 -96',null,cream,4);
  }
  path('M-146 24Q-146 -64 -72 -86Q-7 -111 57 -83Q119 -68 139 -10Q165 20 153 55Q134 95 59 103Q13 118 -64 102Q-147 90 -146 24Z',cream,ink,9);
  path('M-139 19Q-129 66 -72 84L-99 69Q-28 107 81 94Q31 114 -63 98Q-135 88 -139 19Z','#e7a573',null);
  path('M-115 -28Q-72 -86 5 -87M16 -84L29 -81',null,pearl,10);
  dot(-14,-42,7,5,'#feb085');dot(2,-37,4,3,'#eb9957');dot(18,-41,6,6,'#ffb886');
  flush(-82,57);flush(110,52);
  eye(-56,15,37,43,p,'#00cb85',-1);eye(91,10,31,37,p,'#00cb85',1);
  dot(18,34,4,3,ink,.5);dot(40,33,4,3,ink,-.5);
  part(32,59,-.079,()=>mouth(p));
  path(p.strike||p.wind?'M-98 -43L-24 -20M64 -20L115 -50':'M-94 -28Q-67 -54 -40 -37M76 -35Q91 -50 103 -43',null,ink,6);
  if(hood){
   path('M-38 -144L23 -143L32 -109L-39 -110Z',gold,ink,7);
   dot(-5,-126,14,12,pearl);
  }else{
   path('M-115 -57Q-57 -108 87 -65L118 -42L111 -75Q11 -122 -92 -95Z',p.color,ink,6);
   tag(badges[p.kind],-13,-84,18,ink,.058);
   path('M-132 10l32 -29 11 11 -33 29Z','#ffcb86',ink,3);
   dot(-109,1,2,2,ink);dot(-119,7,2,2,ink);
  }
 }
 function cat(p){
  path('M-143 22L-154 -7L-137 1L-147 -127L-133 -131L-57 -71L-16 -84L-24 -96L30 -79L45 -90L65 -78L126 -129L130 -36L149 -2L137 -2L151 33L134 25L147 60L123 57Q108 107 2 113Q-85 109 -113 81L-143 71L-132 55L-157 57Z','#38374e',ink,8);
  path('M-127 -98L-77 -58L-119 -42Z M111 -101L82 -62L111 -51Z',pink,ink,5);
  path('M-129 46Q-71 65 -14 1L14 -19L34 -3L45 22Q77 48 127 48Q103 101 10 108Q-93 99 -129 46Z',pearl,null);
  path('M-89 6L-66 -3L-30 -3M58 -10L90 -5',null,'#fdbf61',15);
  eye(-53,-8,40,44,{...p,pupil:.4},gold,-1);
  eye(83,-15,37,40,{...p,pupil:.43},gold,1);
  path('M5 19Q8 10 32 14L21 26L14 26Z',pink,ink,4);
  if(p.strike||p.hurt||p.scared||p.win){
   part(19,52,0,()=>mouth({...p,scared:true}));
  }else{
   egg(15,61,28,31,ink,ink,4);
   dot(16,76,15,10,pink);
  }
  path('M-73 29L-183 14M-77 43L-185 54M-55 54L-152 82M104 27L175 14M103 35L177 49M100 45L162 71',null,ink,4);
  path('M-9 -52L16 -64L39 -53M-4 -41L16 -52L28 -46',null,'#9998b9',5);
  path('M-109 -34L-121 2L-107 -2L-107 15L-94 -9L-105 -6Z',p.color,ink,3);
 }
 function shiba(p){
  path('M-125 -20Q-132 -91 -109 -137Q-84 -136 -48 -76Q10 -96 54 -70Q91 -136 119 -123L124 -18Q145 -4 150 56L135 52L118 81Q49 126 -33 112Q-108 107 -142 47L-132 39L-145 23L-130 19Z','#ef9d37',ink,8);
  path('M-116 -51L-107 -111L-66 -66Z M78 -55L105 -104L114 -49Z','#864132',ink,5);
  path('M-126 39Q-102 59 -52 47L39 0Q77 -6 109 30L142 44L121 67Q99 101 30 108Q-76 123 -126 39Z','#ffedb9',null);
  path('M-112 -27L-100 -39M-107 -16L-93 -33M-96 85L-90 72M-80 86L-76 78',null,'#965326',4);
  dot(-44,-36,25,10,cream,-.32);dot(91,-35,19,10,cream,.21);
  const wary=!p.hurt&&!p.strike&&!p.scared&&!p.down;
  eye(-38,1,29,wary?19:31,{...p,pupil:.52},'#bb7343',-1);
  eye(91,-1,22,wary?16:24,{...p,pupil:.51},'#89531e',1);
  if(wary)path('M-78 -17L1 -8M61 -11L116 -19',null,ink,8);
  path('M26 27Q44 13 74 26Q88 40 52 50Q23 50 26 27Z',ink,ink,6);
  dot(44,29,9,4,pearl,.08);
  if(wary){
   path('M52 50L50 64Q32 80 -2 66M51 64Q81 72 102 49M-11 71L0 63M15 87Q42 95 62 84',null,ink,5);
  }else part(49,62,-.13,()=>mouth(p,true));
  flush(-78,46);
 }
 function penguin(p){
  path('M-144 48Q-152 -36 -86 -92L-126 -108L-71 -109L-89 -139L-12 -115Q112 -112 141 9Q168 116 6 118Q-114 119 -144 48Z',p.fur,ink,9);
  path('M-111 3Q-101 -93 20 -41Q112 -87 126 8C188 130 -159 152 -111 3Z',cream,null);
  for(const a of [-1,1]){
   const x=17+a*60;
   eye(x,4,36,37,p,'#20bdf8',a);
   if(!p.scared&&!p.hurt&&!p.win)part(x,-32,a*-.43,()=>path('M-36 0Q-10 -5 38 0',null,ink,13));
  }
  path('M-22 46Q21 5 88 47Q62 76 21 79Q-6 69 -22 46Z','#f39316',ink,6);
  if(p.win||p.strike||p.hurt)part(28,55,.05,()=>mouth(p,true),.77);
  else path('M-20 47Q7 67 86 47',null,ink,5);
 }
 function capy(p){
  for(const a of [-1,1]){
   egg(a*86,-78,33,39,'#9b5525',ink,7,a*.41);
   dot(a*86,-78,20,23,'#552029');
  }
  path('M-144 16Q-136 -112 -44 -104C119 -112 131 -11 163 14Q182 109 34 110Q-119 132 -144 16Z',p.fur,ink,9);
  for(const a of [-1,1]){
   const x=5+a*68;
   eye(x,-11,25,24,p,'#863c15',a);
   if(!p.scared&&!p.hurt&&!p.win)part(x,-24,.043*a,()=>path('M-31 13L34 11Q29 -38 -28 -15Z','#bd7736',ink,5));
  }
  egg(44,55,104,52,'#b0693e',ink,5);
  for(const a of [-1,1])dot(61+a*36,33,14,9,ink,-a*.5);
  if(p.hurt||p.win||p.strike)part(53,63,0,()=>mouth(p,true));
  else path('M-27 71Q70 81 110 67M65 45V75',null,ink,6);
  if(!p.gear.head)part(-12,-123,p.flap*.19,()=>{
   egg(0,0,35,28,'#ff9212',ink,6);egg(22,-30,26,9,'#94bf32',ink,4,-.23);dot(-13,-8,8,4,cream);
  });
 }
 function bandit(p){
  for(const a of [-1,1]){
   egg(a*97,-72,47,63,'#92879f',ink,8,a*.71);
   dot(a*97,-72,31,43,'#3b2744',a*.71);
  }
  egg(139,-85,14,17,gold,ink,4);dot(139,-85,7,9,ink);
  path('M-129 -32Q-14 -145 132 -34L159 -14L143 -8L171 25L141 27L161 52Q14 169 -142 66L-171 39L-145 24L-178 -1Z',p.fur,ink,9);
  path('M-134 54Q26 -1 151 51Q31 156 -134 54Z',pearl,null);
  for(const a of [-1,1]){
   const x=7+a*70;
   egg(x,3,75,47,'#29223b',ink,6,.47*a);
   eye(x,4,33,36,p,'#1edf9a',a);
   if(!p.scared&&!p.hurt&&!p.win)part(x,-41,-.35*a,()=>path('M-42 0Q0 -7 33 0',null,pearl,12));
  }
  dot(15,35,21,14,ink);dot(10,31,6,3,pearl);
  part(15,63,-.16,()=>mouth(p));
 }
 function chad(p){
  for(const a of [-1,1]){
   egg(a*104,-75,38,47,p.fur,ink,8,.35*a);
   dot(a*104,-75,23,29,'#ea8170',.35*a);
  }
  path('M-132 0Q-130 -103 -4 -106Q111 -113 133 1L153 21L143 22Q196 102 73 113Q38 139 -10 115Q-148 124 -155 44L-165 40Z',p.fur,ink,9);
  path('M-148 39Q-105 -12 -15 29Q22 0 59 22Q120 9 151 43Q153 94 102 104Q32 95 -35 105Q-123 120 -148 39Z',cream,null);
  part(-1,-81,.06*p.flap,()=>{
   path('M-90 13Q-120 -6 -131 -59L-95 -40Q-109 -65 -100 -78Q-43 -38 3 -70Q91 -110 126 -54L88 -62Q116 -48 102 -4L74 28Q10 -15 -90 13Z','#292133',ink,8);
   path('M-82 -37Q-32 8 39 -44M9 -11Q53 -28 67 -49',null,'#68546c',8);
  });
  for(const a of [-1,1]){
   const x=22+a*63;
   eye(x,4,29,p.scared?35:22,p,'#00cb85',a);
   if(!p.scared&&!p.hurt&&!p.win)part(x,-18,-.42*a,()=>path('M-40 0Q-8 -7 33 0',null,ink,13));
  }
  path('M11 27Q25 16 46 27L30 39Z',pink,ink,4);
  if(p.strike||p.win||p.scared||p.hurt)part(25,58,-.12,()=>mouth(p,true));
  else{
   path('M-61 36Q16 70 111 33Q18 101 -61 36Z',pearl,ink,6);
   path('M6 54L11 77L45 75L45 53ZM28 56L28 75',pearl,ink,4);
  }
  path('M-12 103Q25 138 75 106M30 98L31 110',null,ink,5);
  path('M-81 17L-136 1M-93 31L-142 35',null,'#ab5c2b',3);
 }
 function ape(p){
  for(const a of [-1,1]){
   egg(a*116,1,39,45,'#d58a65',ink,7);
   dot(a*116,0,20,25,'#99413a');
  }
  path('M-123 -14Q-135 -114 -21 -114Q117 -124 132 -14L126 24L144 45L122 42Q106 108 7 110Q-69 114 -110 69L-139 64L-127 46L-149 37Z',p.fur,ink,8);
  part(-4,-95,p.flap*.12,()=>{
   path('M-97 35L-147 6L-109 -7L-134 -32Q-75 -18 -47 -68L-45 -48Q-5 -96 54 -63L39 -57Q94 -55 98 21Z','#ff6f1c',ink,7);
   path('M-92 0Q-31 -14 10 -54L-3 -27Q43 -58 70 -18Q15 -37 -92 0Z',gold,null);
  });
  if(p.gear.head!==2){
   path('M-115 -45Q-12 -121 110 -70L117 -28L59 -44L36 -69L17 -48L-71 -40L-83 -66Z','#bafa29',ink,7);
   path('M-42 -76L-56 -52M-24 -78L-38 -53M69 -71L62 -55',null,pearl,5);
  }
  path('M-80 -16Q-48 -50 24 -13Q106 -62 115 -3L100 26Q156 103 43 118Q-57 122 -65 62L-52 35Q-97 14 -80 -16Z','#e7a274',ink,5);
  for(const a of [-1,1]){
   const x=22+a*54;
   eye(x,1,27,26,p,'#e78818',a);
   if(!p.hurt&&!p.scared&&!p.win)part(x,-16,-.46*a,()=>path('M-39 1Q-12 -10 35 0',null,ink,14));
   dot(34+a*12,32,8,5,ink,a*.4);
  }
  if(p.win||p.scared||p.strike||p.hurt)part(32,59,-.06,()=>mouth(p,true));
  else{
   path('M-35 47Q25 84 100 48Q40 108 -35 47Z',pearl,ink,5);
   path('M-8 61L3 77L11 64Z',pearl,ink,3);
  }
  egg(-129,38,11,15,gold,ink,4);dot(-129,37,4,7,ink);
 }
 function frog(p){
  path('M-132 12Q-139 -60 -72 -69L17 -58Q109 -78 131 14Q165 17 157 51Q151 73 120 79Q78 116 -15 108Q-98 104 -130 79Q-170 42 -132 12Z','#85c239',ink,9);
  path('M-137 48Q-90 47 17 26Q119 10 151 38Q152 83 92 87Q-57 134 -137 66Z','#deeb84',null);
  for(const a of [-1,1]){
   const x=a*75+8;
   egg(x,-41,57,65,'#85c239','#201726',7);
   eye(x+9,-35,47,50,{...p,pupil:p.scared ? .34:.53},'#f0a421',a);
   if(!p.scared&&!p.hurt&&!p.strike&&!p.win){
    part(x,-37,-a*.18,()=>{
     path('M-50 -9Q-27 -80 27 -47Q47 -33 51 -15L52 7L-50 7Z','#94c939',ink,6);
     path('M-39 -10Q-18 -26 22 -21',null,'#497d28',4);
    });
   }
  }
  path('M-110 16Q-77 27 -41 12M53 11Q92 20 115 10M-99 24L-75 28',null,'#406728',4);
  dot(4,27,5,4,ink);dot(29,24,4,4,ink);
  if(p.hurt||p.strike||p.win||p.scared)part(14,55,-.03,()=>{mouth(p,true);tongue(p);},1.66);
  else{
   path('M-102 54Q-61 83 7 62L79 48L103 57M-115 51L-90 52M-27 79Q23 76 41 68',null,ink,6);
   path('M46 57L57 73L70 51Z',gold,ink,4);
  }
  dot(-133,29,13,9,'#579542');dot(-112,35,6,6,'#579542');
  path('M-42 -81Q-8 -111 55 -88L42 -72L-32 -64Z',p.color,ink,6);
  tag('gm',4,-86,19);
 }
 function paw(x,y,ang,p,swing){
  part(x,y,ang,()=>{
   path('M-42 -13Q-40 -46 -22 -35Q-18 -53 3 -43Q21 -51 28 -31Q51 -31 45 4L34 31Q21 39 -24 34Q-49 27 -42 -13Z',p.fur,ink,8);
   path('M-22 -35L-21 -12M3 -43L4 -17M26 -30L26 -13M-40 1Q-22 -14 2 0L-1 14L-26 10',null,ink,5);
   path('M-39 17Q-5 25 36 13L33 33Q-5 51 -37 32Z',p.color,ink,5);
   if(swing)path('M42 -47L73 -70L62 -31L89 -30L53 -5Z',gold,ink,4);
  });
 }
 function limb(x,y,tx,ty,ang,p,active){
  const kx=(x+tx)*.5-23,ky=(y+ty)*.5+22;
  for(const [w,col] of [[p.form>=8?79:61,ink],[p.form>=8?65:47,p.fur],[14,'#932e4238']]){
   c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(kx,ky,tx,ty);c.stroke();
  }
  if(p.form>=8)part(tx,ty,0,()=>{
   c.scale(1.19,1.19);paw(0,0,ang,{...p,fur:p.form===9?'#d58a65':'#ffa07c'},active);
  });
  else paw(tx,ty,ang,p,active);
 }
 function leg(x,y,turn,p,kick){
  part(x,y,turn,()=>{
   path('M-30 -19L33 0L32 75L-30 89Z',p.fur,ink,8);
   path('M-30 39L33 30L36 54L-34 60Z',p.color,ink,5);
   path('M-33 66Q-62 112 -6 106L65 105Q81 95 68 78L57 74Q57 54 28 62L27 57L-13 62Z',cream,ink,8);
   path('M25 67Q40 75 37 95M56 74L56 97',null,ink,4);
   if(kick)path('M63 63L82 28L91 61L116 45L108 89L80 96Z',gold,ink,5);
  });
 }
 function hat(p){
  const g=p.gear;
  if(!g.head&&p.form<8){
   part(-117,-65,p.idle*.14,()=>{
    if(p.kind===0)path('M-11 0L-24 -49L8 -68L23 -26L8 4Z M16 -14L32 -40L45 -33L26 -4Z',p.color,ink,5);
    if(p.kind===1)path('M-5 12Q-33 -3 -20 -39L-12 -25L8 -69L17 -26L30 -34Q33 2 -5 12Z',gold,ink,6);
    if(p.kind===2)path('M6 4Q-43 -4 -36 -39Q0 -38 5 -10Q23 -58 51 -35Q31 -2 6 4Z',p.color,ink,5);
    if(p.kind===3)path('M-28 1L0 -47L23 2Z M-11 -7L0 -25L8 -7Z',p.color,ink,5);
    if(p.kind===4){
     for(let i=0;i<5;i++)part(0,0,i*1.257,()=>egg(0,-21,14,19,p.color,ink,4));
     egg(0,0,13,13,gold,ink,5);
    }
    if(p.kind===5)path('M-17 -43Q-23 -2 26 -6Q9 23 -20 7Q-44 -9 -17 -43Z',gold,ink,5);
   });
  }
  if(g.head===1&&!p.staged)path('M-46 -138L-60 -175L-29 -158L0 -191L30 -158L57 -175L45 -138Z',gold,ink,6);
  if(g.head===2)path('M-119 -66Q-26 -115 95 -77L103 -52Q-16 -84 -118 -43Z',p.color,ink,7);
  if(g.face)part(14,p.form===4?-29:6,-.035,()=>{
   path('M-132 -16L-30 -15L-15 -6L11 -6L22 -17L123 -19L111 19Q85 54 42 38L17 2L-15 3L-32 35Q-92 59 -119 23Z',
    g.face===2?'#211d36':'#43cff955',ink,8);
   path('M-81 -9L-104 18M-64 -9L-94 26M68 -6L44 25M83 -7L55 29',null,'#feffffa8',6);
  });
  if(p.hurt)path('M96 -121L112 -163L135 -145L172 -156L155 -126L180 -109L128 -100Z',gold,ink,7);
  else if(p.wind||p.scared)path('M141 -86Q186 -45 158 -44Q132 -45 141 -86Z','#58dbf4',ink,6);
  if(p.win)path('M132 -68L146 -97L158 -64L190 -51L159 -39L144 -7L133 -40L101 -55Z',gold,ink,5);
 }
 function torso(p){
  const {color,gear:g}=p;
  path('M-66 -78Q-116 -41 -97 75L-116 88Q-66 132 55 111L99 89L88 71Q100 -39 56 -74Z',p.form===1||g.body===2?'#393247':p.fur,ink,8);
  path('M-57 71Q-68 -9 14 -14Q77 -8 75 73Q25 102 -57 71Z',p.form===1?'#71627e':'#ffedb9',null);
  path('M-114 68Q-29 91 89 60L98 99Q-6 136 -114 95Z','#322942',ink,7);
  path('M-85 81L-86 106M-30 89L-30 111M73 80L75 102',null,color,7);
  path('M-99 -50L-42 -77L-8 -42L-46 60L-110 41Z',g.body===2?color:'#353047',ink,7);
  path('M-73 -14L-83 26L-62 30L-52 0M-36 29L-29 5',null,color,6);
  path('M-110 -73Q-51 -34 86 -71L94 -30L26 13L-84 -22Z',g.body===1?'#ff6043':color,ink,7);
  path('M-98 -55L-51 -38L-8 -34M11 -41L58 -52',null,'#fffada',4);
  part(23,16,-.16,()=>{
   egg(0,0,29,30,g.charm===1?color:gold,ink,6);
   dot(0,1,19,20,goldShadow);tag(g.charm===1?'★':'₿',0,1,27,cream,.17);
  });
  tag(badges[p.kind],20,93,19,color,-.085);
  if(p.level>=3)path('M-71 85l9 8 8-11 M-72 96l10 8 9 -10',null,gold,4);
  if(p.form===3)path('M-97 -10L-171 39L-143 92L-65 57Z','#c28238',ink,6);
  if(p.form===3)tag('$',-116,48,35,cream,-.36);
  if(p.form===4){
   path('M-88 -32L-34 25L-52 60L-82 38L-61 24Z','#d93847',ink,6);
   path('M-96 37L-51 -14',null,'#fd7780',4);
  }
  if(p.form===2)path('M15 5L39 26L30 1L41 -4L18 -9L21 6Z',pearl,ink,3);
  if(g.back)path('M-115 2L-206 -62L-184 -7L-212 -19L-164 34L-131 35Z',g.back===1?'#a0f1ff':'#fe874a',ink,7);
 }
 function fighter(p){
  backwards=p.backwards;
  const {wind:w,strike:s,hurt:h,down:d,win:v,block:b,flap,step}=p;
  const bounce=4*p.idle+15*w+10*h+36*d;
  const legA=step*.66+.34*w-.37*h+.35*p.tuck,legB=-step*.73-.17-s*p.kick;
  part(-18,424+bounce*.38,0,()=>{
   leg(-43,0,.37+legA,p,false);
   leg(60,0,legB,p,p.kick*s>.86);
  });
  part(-13+18*s-21*w-28*h,351+bounce,.11*p.idle-.22*w+.17*s-.29*h-.34*d+p.twist,()=>{
   part(-76,52,.21*flap,()=>{
    if(p.form===0||p.form===1)path('M2 -34Q-96 -5 -168 -94Q-217 -40 -165 4Q-130 64 -23 51Z',pink,ink,7);
    if(p.form===7){
     path('M0 50Q-184 81 -167 -85C-166 -173 -79 -149 -93 -88Q-111 -22 -12 -21Z',p.fur,ink,8);
     path('M-149 -92L-109 -82M-144 -46L-101 -55M-108 4L-78 -29',null,ink,26);
    }
    if(p.form<4){
     path('M1 -20Q-119 47 -190 -64Q-183 44 -105 60Q-41 80 20 34Z',p.fur,ink,8);
     if(p.form===3)egg(-140,0,42,38,cream,ink,7);
     if(p.form===2)path('M-166 -3L-145 -9M-146 17L-128 8M-123 33L-110 19',null,cream,10);
    }
    path('M19 -102Q-46 -119 -112 -96Q-149 -89 -162 -109L-155 -83L-186 -81Q-149 -47 -94 -62Q-48 -80 18 -59Z',p.color,ink,7);
   });
   const strike=s*(p.kick>.9 ? .21:1);
   const backX=120+72*strike-43*w+24*h-48*b;
   const backY=-14-49*strike-64*v-52*b+32*w+35*d-88*p.lift+63*(p.kind===2?s:0);
   limb(54,-31,backX,backY,.34+.61*strike,p,s>.6);
   torso(p);
   if(p.form>=5&&!p.gear.body)path('M-117 -79Q8 -40 108 -89L96 -39L35 -11L-98 -35Z',['#c7fb47','#2cbfbb','#a268ff','#bafa29','#c0c6d6'][p.form-5],ink,7);
   if(p.form===8&&!p.gear.charm)path('M20 -8L0 21L20 21L10 44L49 8L29 8L40 -8Z','#bafa29',ink,4);
   part(11+18*b,-150+15*w+12*d,-.038+.06*p.idle+.18*w-.11*s-.198*h+.19*d+.08*v,()=>{
    if(p.level>=6){
     path('M-174 -117L-163 -132L-155 -116L-141 -112L-156 -103L-163 -90L-169 -104L-181 -109Z',gold,ink,4);
    }
    if(p.form===2)cat(p);
    else if(p.form===3)shiba(p);
    else if(p.form===4)frog(p);
    else if(p.form===5)penguin(p);
    else if(p.form===6)capy(p);
    else if(p.form===7)bandit(p);
    else if(p.form===8)chad(p);
    else if(p.form===9)ape(p);
    else axolotl(p,p.form===1);
    hat(p);
   });
   const tx=-111+84*b-43*w+24*s-13*step,ty=15-95*b-135*v+33*d+23*h+26*step-95*p.lift;
   if(p.gear.tool)part(tx,ty,-.33+.36*s,()=>{
    path('M-8 95L-6 -127L7 -120L7 95Z','#9a5437',ink,5);
    path('M-7 -91L-32 -128L0 -172L32 -133L7 -91Z',p.gear.tool===1?p.color:gold,ink,7);
    path('M0 -159L-3 -102',null,pearl,6);
   });
   limb(-74,-28,tx,ty,-.19-.24*w,p,false);
   if(h||p.scared){
    path('M-161 -162l-29 -14M-169 -136l-46 -2M-156 -113l-22 8',null,ink,7);
    path('M109 -251l7 -30 16 26 28 4 -19 20 4 25 -26 -12 -22 14 2 -25 -19 -15Z',gold,ink,5);
   }
   if(s>.66&&!b){
    path('M-103 55l-49 14M-104 70l-92 20M-104 87l-36 11',null,ink,5);
   }
   if(p.gear.companion)part(184,-139+10*flap,-.26,()=>{
    egg(0,0,35,29,p.gear.companion===1?'#7decff':gold,ink,6);
    dot(-10,-2,4,8,ink);dot(11,-2,4,8,ink);
    path('M-30 -17L-44 -44L-15 -25M16 -24L44 -48L31 -9',p.color,ink,5);
   });
  });
 }
 return fighter;
}

// Paint the white die-cut lip from the actual silhouette. A second offset
// ink edge keeps pale gills readable against the moon and the water.
export function inkFrame(out,raw,draw,form,kind,gear,state){
 const size=out.width,k=size/640,r=raw.getContext('2d'),c=out.getContext('2d');
 r.setTransform(k,0,0,k,size*.5,0);
 r.clearRect(-320,0,640,640);r.lineCap=r.lineJoin='round';
 const pose={idle:0,flap:0,step:0,blink:false,wind:0,strike:0,kick:0,hurt:0,
  down:0,win:0,block:0,twist:0,tuck:0,lift:0,scared:false,...state};
 draw({...pose,form,kind,gear,color:palette[kind],
  fur:[cream,'#473957','#413d59','#f5a444','#94c53e','#292b4d','#d7924c','#887d98','#eb9d45','#4b4358'][form]});
 r.globalCompositeOperation='source-atop';r.drawImage(grain(),-320,0);r.globalCompositeOperation='source-over';
 c.clearRect(0,0,size,size);
 for(let j=0;j<12;j++){
  const t=j*Math.PI/6;
  c.drawImage(raw,Math.round(k*10*Math.cos(t)),Math.round(k*10*Math.sin(t)));
 }
 c.globalCompositeOperation='source-in';c.fillStyle='#fffeee';c.fillRect(0,0,size,size);
 c.globalCompositeOperation='source-over';c.drawImage(raw,0,0);
}
export function decalPortrait(canvas,kind,gear={}){
 const raw=paper(canvas.width);
 inkFrame(canvas,raw,illustrator(raw.getContext('2d')),formOf(gear),kind,gear,{});
}

const plane=new T.PlaneGeometry(1,1);
export function createDecal(parent,kind,gear,small,level=1){
 const form=formOf(gear),n=small?256:512,raw=paper(n),out=paper(n);
 const draw=illustrator(raw.getContext('2d'));
 const texture=new T.CanvasTexture(out);
 texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const material=new T.MeshBasicMaterial({map:texture,alphaTest:.42,side:T.DoubleSide,toneMapped:false});
 const model=new T.Group(),card=new T.Mesh(plane,material);
 const anchor=new T.Group();
 parent.add(model);model.add(card,anchor);
 card.scale.setScalar(4.04);
 card.position.y=.56;
 card.userData.decal=true;
 const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({map:floor(),transparent:true,opacity:.81,depthWrite:false}));
 shadow.userData.contact=true;shadow.rotation.x=-Math.PI*.5;parent.add(shadow);
 let lastFrame,face=1;
 function paint(frame,state,mirror){
  const next=mirror||face;
  if(frame!==lastFrame||face!==next){
   face=next;
   inkFrame(out,raw,draw,form,kind,gear,{...state,backwards:face<0,level,staged:true});texture.needsUpdate=true;
   lastFrame=frame;
  }
  card.scale.x=face*card.scale.y;
 }
 return {kind,form,model,shadow,card,anchor,paint,decal:true,tint:pets[kind].color};
}

let footprint;
export function floor(){
 if(footprint)return footprint;
 const c=paper(96),ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,1,48,48,48);
 g.addColorStop(0,'#00020aff');g.addColorStop(.51,'#000116c9');g.addColorStop(1,'#00061600');
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return footprint=new T.CanvasTexture(c);
}
export function disposeDecals(root){
 root.traverse(o=>{
  if(o.userData.growth)o.geometry.dispose();
  if(o.userData.decal)for(const tex of o.userData.poses||[o.material.map])tex?.dispose();
  if(o.userData.decal||o.userData.contact)o.material.dispose();
 });
}
