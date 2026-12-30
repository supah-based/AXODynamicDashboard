// Shared wardrobe and match attachment data. IDs are saved in pet profiles.
// Append new designs at the end of their slot to preserve old loadouts.
// Each sprite has an atlas crop, highlight, pivot in crop pixels and painted
// height in the 512px fighter cell. A weapon's pivot is the middle of its grip.
export const fittings={
 head:[
  {name:'Sky crown',sheet:'gear',box:[13,7,299,272,'#ffc347'],pivot:[150,272],height:91,float:true},
  {name:'Signal band',sheet:'gear',box:[326,55,289,210,'#68f3ff'],pivot:[144,52],height:112},
  {name:'Gem cap',sheet:'extras',box:[82,54,502,418,'#bcff31'],pivot:[248,310],height:140},
  {name:'Raid wrap',sheet:'extras',box:[620,187,634,290,'#fc6449'],pivot:[196,89],height:107}
 ],
 tool:[
  {name:'Crystal staff',sheet:'gear',box:[87,586,144,311,'#c493ff'],pivot:[72,201],height:244},
  {name:'Pulse rod',sheet:'gear',box:[403,583,139,308,'#ffd250'],pivot:[67,200],height:238},
  {name:'Gem hammer',sheet:'extras',box:[83,515,494,697,'#67ffaf'],pivot:[245,473],height:224,lean:35},
  {name:'Axo saber',sheet:'extras',box:[802,480,222,732,'#fc6cc6'],pivot:[112,584],height:250}
 ]
};
export const attachment=(gear,slot)=>fittings[slot]?.[gear?.[slot]-1];
// Automatic marks are presentation only. Their rank comes from the same
// progression ledger as the passport. They never enter the saved gear slots.
export const floaties=[
 {name:'Star halo',rank:10,box:[13,202,603,300,'#ffd250'],height:66},
 {name:'Winged heart',rank:13,box:[631,138,622,382,'#68eaff'],height:82},
 {name:'Orbit moon',rank:16,box:[14,726,598,421,'#db94ff'],height:86},
 {name:'Emerald diadem',rank:20,box:[629,750,625,367,'#bafa53'],height:88}
].map(item=>({...item,sheet:'floats',float:true,pivot:[item.box[2]/2,item.box[3]]}));
export const growthMark=rank=>floaties.findLast(item=>rank>=item.rank);
// Stable identities let the renderer cache each cutout across matches.
const marksFor=(scale)=>floaties.map(item=>({...item,tactical:true,height:Math.round(item.height*scale)}));
const junior=marksFor(.82),adult=marksFor(1);
export function wornParts(gear,level=1){
 const head=attachment(gear,'head'),tool=attachment(gear,'tool');
 const choice=(level<10?junior:adult)[gear?.float-1];
 const mark=choice||(!head?.float&&growthMark(level));
 const parts=[];
 if(head)parts.push(['head',head]);
 if(tool)parts.push(['tool',tool]);
 if(mark)parts.push(['float',mark]);
 return parts;
}
// Untrimmed cells, ordered as six poses per sheet (arena, motion, action).
// [head x, head y, paw x, paw y, head tilt, weapon tilt], clockwise degrees.
// Positions are stepped on the very same exposure as the moving fighter.
export const sockets={
 axo:[
  [278,54,199,278,-1,-36],[306,107,145,299,7,-38],[310,77,459,249,10,74],[252,48,402,168,4,62],[181,64,162,256,-15,-38],[309,106,357,292,2,83],
  [274,61,197,277,0,-36],[305,80,142,271,8,-49],[309,81,132,262,8,-46],[252,42,177,219,-3,-36],[315,141,146,314,6,-44],[280,63,153,194,-5,-22],
  [313,56,151,257,4,-42],[308,64,133,250,6,-49],[374,111,163,246,14,-78],[265,37,404,65,-6,32],[268,61,101,227,6,-49],[249,100,148,429,-14,-65]
 ],
 runner:[
  [272,67,200,277,-1,-40],[278,109,99,290,8,-40],[249,70,452,230,-3,75],[208,64,104,286,0,-36],[187,69,166,268,-15,-40],[295,104,345,291,4,87],
  [270,62,203,281,-1,-40],[297,75,82,265,7,-54],[285,65,142,276,6,-52],[257,56,201,276,-6,-37],[286,110,120,314,7,-43],[242,60,126,177,-8,-24],
  [295,68,106,258,8,-53],[309,70,134,249,8,-54],[361,130,122,218,16,-75],[264,42,405,63,-7,31],[294,57,90,194,12,-51],[244,114,124,444,-6,-66]
 ],
 cat:[
  [267,60,213,273,1,-49],[298,138,133,296,-3,-43],[261,63,461,212,-1,76],[230,51,159,230,8,-39],[158,65,215,275,-16,-48],[303,107,374,274,1,84],
  [267,61,216,267,1,-49],[289,73,137,277,-4,-54],[289,70,169,299,-3,-50],[244,55,192,237,2,-44],[330,139,135,291,2,-45],[237,53,122,139,-6,-27],
  [321,80,144,277,6,-54],[292,78,127,275,6,-54],[357,143,147,297,9,-78],[242,39,423,59,-5,34],[305,71,100,226,8,-47],[240,89,155,441,-12,-64]
 ],
 pup:[
  [279,65,215,223,2,-54],[305,109,133,264,16,-56],[285,78,464,204,3,68],[179,56,66,235,6,-18],[142,58,139,249,-18,-67],[292,83,292,218,10,108],
  [279,65,216,224,2,-54],[333,98,109,255,13,-46],[327,78,158,270,10,-41],[255,56,175,236,10,-46],[337,161,99,233,12,-61],[251,63,105,95,-8,-32],
  [322,79,141,238,14,-45],[297,82,120,246,15,-52],[390,162,130,263,18,-49],[241,55,155,234,-10,-39],[269,67,74,198,16,-57],[245,96,109,445,-17,-24]
 ],
 frog:[
  [277,19,204,182,7,-64],[306,97,81,224,14,-37],[328,29,467,182,16,71],[214,18,49,149,11,-24],[116,46,95,258,-22,-55],[295,86,315,208,10,106],
  [275,21,210,182,7,-64],[331,64,73,203,13,-37],[325,54,91,224,12,-34],[268,10,123,170,7,-46],[327,120,96,203,14,-41],[255,21,92,86,0,-34],
  [331,57,86,198,12,-43],[336,59,99,192,18,-49],[413,120,82,209,21,-53],[268,3,403,34,-2,32],[301,38,87,152,20,-42],[284,89,106,421,-13,-37]
 ],
 penguin:[
  [245,46,206,265,8,-55],[304,98,90,255,16,-44],[285,44,458,233,12,65],[197,45,65,251,9,-24],[150,56,123,296,-21,-55],[285,74,292,270,12,110],
  [245,46,206,265,8,-55],[264,46,87,248,8,-36],[262,46,102,245,8,-36],[230,38,138,258,-2,-43],[304,118,92,254,15,-42],[261,44,91,143,-4,-27],
  [288,60,104,286,11,-46],[285,57,93,281,11,-47],[367,121,119,283,15,-46],[216,36,383,66,-7,25],[287,52,94,211,12,-46],[242,103,102,446,-7,-34]
 ],
 capy:[
  [235,58,188,234,7,-57],[295,123,66,280,14,-27],[276,59,462,218,10,57],[171,48,81,203,10,-33],[124,70,183,276,-27,-48],[287,110,278,242,14,-94],
  [236,69,197,245,6,-57],[317,80,86,249,13,-46],[307,78,111,215,12,-39],[201,57,199,221,-15,-40],[346,157,90,253,17,-52],[221,43,101,103,-13,-18],
  [313,64,80,229,10,-41],[308,67,84,232,11,-38],[365,130,68,243,13,-75],[208,38,188,208,-20,-42],[304,62,65,171,21,-45],[214,113,65,453,-15,-24]
 ],
 bandit:[
  [295,54,252,272,4,-54],[313,111,90,248,10,-44],[324,61,464,250,10,69],[228,51,86,212,7,-34],[154,46,256,309,-25,55],[316,88,349,252,6,102],
  [295,59,256,274,4,-54],[326,82,158,310,9,-45],[316,81,108,234,11,-54],[260,45,130,195,5,-36],[343,172,107,271,8,-49],[238,43,86,140,-9,-24],
  [333,65,136,278,10,-49],[329,60,382,274,9,77],[387,129,143,258,8,-73],[232,27,213,251,-9,-41],[287,49,86,213,10,-52],[206,69,117,426,-25,-31]
 ],
 chad:[
  [283,69,241,269,-1,-64],[328,141,75,264,13,-44],[269,70,460,239,8,74],[244,79,102,233,10,-37],[149,78,250,316,-16,48],[305,117,379,250,9,83],
  [269,74,237,270,-1,-64],[310,86,62,249,13,-43],[303,87,425,285,12,66],[255,89,145,217,5,-45],[320,137,54,248,13,-51],[255,62,79,132,-4,-27],
  [303,79,100,308,10,-48],[311,81,91,273,10,-49],[368,167,127,254,15,-75],[228,68,398,45,-8,32],[245,79,99,237,12,-47],[222,105,73,453,-15,-39]
 ],
 ape:[
  [265,81,215,271,6,-45],[342,170,80,254,12,-47],[227,83,454,239,8,81],[192,87,127,272,11,-52],[139,93,223,309,-24,-42],[269,105,369,257,5,76],
  [262,81,221,276,6,-45],[311,110,81,256,12,-50],[296,83,433,254,10,69],[245,83,119,88,-6,-37],[312,184,250,448,11,-52],[239,72,429,118,-6,39],
  [302,94,261,292,7,-51],[306,138,97,262,9,-45],[357,158,415,397,12,74],[220,72,362,44,-9,34],[262,109,80,184,19,-47],[292,149,216,440,16,-56]
 ]
};
// Pixel heights from the forehead pivot to the ears, gills or hood.
const earRoom={axo:42,runner:62,cat:60,pup:65,frog:25,penguin:39,capy:52,bandit:54,chad:72,ape:98};
export function placement(coat,index,slot,item,frame=0,hat){
 const [x,y,px,py,tilt,swing]=sockets[coat][index];
 if(item?.float){
  const clearance=Math.max(earRoom[coat],hat&&!hat.float?hat.height*hat.pivot[1]/hat.box[3]+9:0);
  const phase=frame*Math.PI/60;
  // A manually selected guard can orbit above the floating crown too.
  const stack=slot==='float'&&hat?.float?hat.height+14:0;
  return [x,y-clearance-stack-29-8*Math.sin(phase),tilt*.18+Math.sin(phase*2)*2];
 }
 return slot==='head'?[x,y,tilt]:[px,py,swing];
}
// Split handles across the fist to show the paw in front of the grip. Both
// the WebGL mesh and the 2D preview use these same local coordinates.
export function slices(item,slot){
 const [x,y,w,h]=item.box,[u,v]=item.pivot,scale=item.height/h;
 const gap=11/scale;
 return (slot==='tool'?[[0,v-gap],[v+gap,h]]:[[0,h]]).map(([a,b])=>
  [x,y+a,w,b-a,-u*scale,(a-v)*scale,w*scale,(b-a)*scale]);
}
export function paintFitting(ctx,image,item,slot,[x,y,angle],scale=1){
 ctx.save();
 ctx.translate(x,y);
 ctx.rotate(angle*Math.PI/180);
 ctx.scale(scale,scale);
 for(const rect of slices(item,slot))ctx.drawImage(image,...rect);
 ctx.restore();
}
// Pixel baselines of the six poses. They share the same world foot position.
// Slightly different row breaks keep tall ears within their own frame.
const baselines=[
 [477,477,479,474,486,477],
 [478,470,480,451,481,479],
 [491,482,489,422,486,479],
 [484,481,478,417,486,485],
 [474,472,473,442,476,477],
 [488,489,488,472,486,490],[478,478,478,430,488,489],[491,482,491,473,500,491],
 [496,493,500,478,499,499],[486,483,486,452,489,487]
];
const motionFeet=[
 [478,470,474,453,480,478],[479,481,486,434,478,480],
 [491,473,486,401,468,480],[484,476,475,426,476,488],
 [474,464,467,413,470,470],
 [489,476,478,431,488,490],[480,473,472,421,476,489],[492,474,472,464,491,497],
 [498,491,490,450,495,497],[486,473,475,455,486,488]
];
const actionFeet=[
 [466,468,437,480,468,463],[464,462,433,474,464,479],
 [483,483,457,489,486,483],[484,484,470,488,482,477],
 [467,468,408,489,470,469],
 [471,468,442,482,470,481],[467,467,420,489,456,481],[479,472,438,498,456,460],
 [482,482,450,503,453,490],[472,470,438,489,456,486]
];
export const feet=[baselines,motionFeet,actionFeet];
// Some long ears and one outstretched toe cross a 512 px cell boundary.
export function region(sheet,form,pose){
 const lower=pose>=3,col=pose%3;
 let split=512,x0=col*512+1,x1=(col+1)*512-1;
 if(form===6){
  if(!lower&&sheet!==1&&col>0){
   if(col===1)x1-=16;else x0-=16;
  }
  split=sheet===1?492:sheet===0?497:492;
 }else if(form===7){
  split=sheet===2?486:501;
 }
 if(sheet===0){
  if(col===0&&(form===2||form===3))split=501;
  if(form===4&&!lower&&col===2)x0-=19;
  if(form===4&&!lower&&col===1)x1-=21;
  if(form===0&&lower&&col===1)x0-=9;
  if(form===0&&lower&&col===0)x1-=16;
 }else if(sheet===1){
  if(form===4&&col===0)split=496;
 }else{
  if(form===1&&col<2||form===4&&col===0)split=488;
  if(form===4&&!lower&&col===2)x0-=18;
  if(form===4&&!lower&&col===1)x1-=18;
 }
 return {x0,x1,y0:lower?split:1,y1:lower?1023:split-1};
}
