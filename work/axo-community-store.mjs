import {coats} from './axo-pet-battle.mjs';
import fs from 'node:fs/promises';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {isAxoOrigin} from './axo-request-origin.mjs';

export const id=()=>randomBytes(18).toString('base64url');
export function check(ok,message,status=400) {
 if(!ok)throw Object.assign(Error(message),{status,publicMessage:message});
}
export function line(raw,max,min=3) {
 const text=typeof raw==='string'?raw.trim().replace(/\s+/g,' '):'';
 check(text.length>=min&&text.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(text),'Use '+min+'–'+max+' characters of plain text.');
 return text;
}
export async function body(req,bot=false,maxBytes=8192){
 check(req.method==='POST','Use POST.',405);
 if(!bot)check(isAxoOrigin(req)&&req.headers['x-axo-request']==='1','Open this page in Streams.',403);
 check(/^application\/json(?:;|$)/i.test(req.headers['content-type']||''),'Expected JSON.',415);
 const chunks=[];let size=0;
 for await(const chunk of req){
  size+=chunk.length;
  check(size<=(bot?65536:maxBytes),'Too large.',413);chunks.push(chunk);
 }
 let data;
 try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{}
 check(data&&typeof data==='object'&&!Array.isArray(data),'Invalid data.');
 return data;
}
export function send(res,data,status=200){
 res.writeHead(status,{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify(data));return true;
}
export function fail(res,e){
 return send(res,{error:e.publicMessage||'Temporarily unavailable. Please try again.'},e.publicMessage?e.status:503);
}

// One process owns the pilot store. Commit a complete snapshot before publishing it.
export function store(file,initial){
 let state,queue=Promise.resolve();
 async function read(){
  if(!state){
   try{state=JSON.parse(await fs.readFile(file,'utf8'));}
   catch(e){if(e.code!=='ENOENT')throw e;state=initial();}
   check(state.version===1,'Unsupported community data version.',503);
  }
  return state;
 }
 function update(fn){
  const next=queue.then(async()=>{
   const value=structuredClone(await read()),result=await fn(value);
   if(result===false)return;
   await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
   const tmp=file+'.tmp';
   await fs.writeFile(tmp,JSON.stringify(value),{mode:0o600});
   await fs.rename(tmp,file);state=value;return result;
  });
  queue=next.catch(()=>{});return next;
 }
 return {read,update};
}

// Both model sizes are immutable for this release. Share the compression
// work across concurrent loads, and permit retry after a transient disk error.
const compress=promisify(gzip), packed=new Map();
async function modelPayload(filename){
 if(!packed.has(filename)){
  packed.set(filename,fs.readFile(filename).then(bytes=>compress(bytes,{level:5})).catch(error=>{
   packed.delete(filename);throw error;
  }));
 }
 return packed.get(filename);
}
const assets={
 '/scout-hub.js':'work/axo-scout-hub.js','/scout-views.js':'work/axo-scout-views.js',
 '/scout-hub.css':'work/axo-scout-hub.css','/today-data.js':'work/axo-today-data.js',
 '/pet/app.webmanifest':'work/axo-pet.webmanifest','/pet/axo-192.png':'outputs/axo-pet/axo-192.png','/pet/axo-512.png':'outputs/axo-pet/axo-512.png',
 '/pet/scout.js':'work/axo-pet-scout-ui.js',
 '/pet/access.js':'work/axo-pet-access.js','/pet/hatchery.js':'work/axo-pet-hatchery.js',
 '/pet/axo-pet-friends.mjs':'work/axo-pet-friends.mjs','/pet/den-bonus.webp':'outputs/axo-pet/den-bonus.webp','/pet/den.js':'work/axo-pet-den.js','/pet/den.css':'work/axo-pet-den.css',
 '/pet/hud.css':'work/axo-pet-hud.css','/pet/pad.js':'work/axo-pet-pad.js',
 ...Object.fromEntries(['lookout','treasures','dreams'].map(key=>['/pet/den-'+key+'.webp','outputs/axo-pet/den-'+key+'.webp'])),
 '/pet/lab.js':'work/axo-pet-lab.js','/pet/lab.css':'work/axo-pet-lab.css',
 '/pet/rewards.js':'work/axo-pet-rewards.js','/pet/rewards.css':'work/axo-pet-rewards.css',
 '/pet/ranks.js':'work/axo-pet-ranks.js','/pet/ranks.css':'work/axo-pet-ranks.css',
 '/pet/duel.js':'work/axo-pet-duel.js','/pet/duel.css':'work/axo-pet-duel.css',
 '/pet/rush.js':'work/axo-pet-rush.js','/pet/rush.css':'work/axo-pet-rush.css',
 ...Object.fromEntries(['places','squad1','squad2','gear','ages','extras','floats'].map(key=>['/pet/kit-'+key+'.webp','outputs/axo-pet/kit-'+key+'.webp'])),
 '/pet/locker.js':'work/axo-pet-locker.js','/pet/locker.css':'work/axo-pet-locker.css',
 '/pet/console.css':'work/axo-pet-console.css','/pet/scout-rush.webp':'outputs/axo-pet/scout-rush.webp',
 '/pet/lounge.js':'work/axo-pet-lounge.js','/pet/lounge.css':'work/axo-pet-lounge.css',
 '/pet/axo-pet-reef.mjs':'work/axo-pet-reef.mjs',
 '/pet/axo-pet-traits.mjs':'work/axo-pet-traits.mjs',
 '/pet/axo-pet-club.mjs':'work/axo-pet-club.mjs',
 '/pet/axo-pet-practice.mjs':'work/axo-pet-practice.mjs',
 '/pet/axo-pet-heists.mjs':'work/axo-pet-heists.mjs',
 ...Object.fromEntries(['vault','rugfall','whale'].map(key=>['/pet/venue-'+key+'.webp','outputs/axo-pet/venue-'+key+'.webp'])),
 '/pet/axo-pet-sky.mjs':'work/axo-pet-sky.mjs','/pet/skyline.js':'work/axo-pet-skyline.js',
 '/pet/axo-pet-tracking.mjs':'work/axo-pet-tracking.mjs',
 '/pet/ultimate.js':'work/axo-pet-ultimate.js','/pet/ultimate-fx.wav':'outputs/axo-pet/ultimate-fx.wav',
 '/pet/axo-pet-finish.mjs':'work/axo-pet-finish.mjs',
 '/pet/axo-pet-combat.mjs':'work/axo-pet-combat.mjs','/pet/axo-pet-melee.mjs':'work/axo-pet-melee.mjs',
 '/pet/impacts.js':'work/axo-pet-impacts.js','/pet/sound.js':'work/axo-pet-sound.js',
 '/pet/arena-fx.wav':'outputs/axo-pet/arena-fx.wav',
 '/pet/arena-strikes.wav':'outputs/axo-pet/arena-strikes.wav','/pet/arena-places.wav':'outputs/axo-pet/arena-places.wav',
 '/pet/animation.js':'work/axo-pet-animation.mjs',
 ...Object.fromEntries(coats.map(key=>['/pet/action-'+key+'.webp','outputs/axo-pet/action-'+key+'.webp'])),
 '/pet/world.js':'work/axo-pet-world.js',
 '/pet/keepsakes.js':'work/axo-pet-keepsakes.js',
 '/pet/axo-pet-acting.mjs':'work/axo-pet-acting.mjs',
 '/pet/axo-pet-field.mjs':'work/axo-pet-field.mjs','/pet/props.js':'work/axo-pet-props.js',
 '/pet/axo-pet-genetics.mjs':'work/axo-pet-genetics.mjs',
 '/pet/axo-pet-attachments.mjs':'work/axo-pet-attachments.mjs',
 '/pet/beams.js':'work/axo-pet-beams.js','/pet/energy.js':'work/axo-pet-energy.js',
 '/pet/decals.js':'work/axo-pet-decals.js','/pet/sprites.js':'work/axo-pet-sprites.js',
 ...Object.fromEntries(coats.map(key=>['/pet/motion-'+key+'.webp','outputs/axo-pet/motion-'+key+'.webp'])),
 ...Object.fromEntries(coats.flatMap(key=>['','-idle'].map(suffix=>{
  const filename='arena-'+key+suffix+'.webp';
  return ['/pet/'+filename,'outputs/axo-pet/'+filename];
 }))),
 ...Object.fromEntries(coats.slice(0,8).flatMap(key=>
  Array.from({length:6},(_,i)=>['/pet/ink/'+key+'-'+i+'.webp','outputs/axo-pet/ink-'+key+'-'+i+'.webp']))),
 '/pet/pals.glb':'outputs/axo-pet/pals.glb','/pet/pals-lite.glb':'outputs/axo-pet/pals-lite.glb',
 '/pet/choreography.js':'work/axo-pet-choreography.js','/pet/elements.js':'work/axo-pet-elements.js',
 ...Object.fromEntries(Array.from({length:6},(_,i)=>['/pet/axo-'+i+'.webp','outputs/axo-pet/axo-'+i+'.webp'])),
 ...Object.fromEntries(['cat','pup','frog'].map(key=>['/pet/'+key+'.webp','outputs/axo-pet/'+key+'.webp'])),
 ...Object.fromEntries(Array.from({length:6},(_,i)=>['/pet/runner-'+i+'.webp','outputs/axo-pet/runner-'+i+'.webp'])),
 '/pet/venue-launch.webp':'outputs/axo-pet/venue-launch.webp','/pet/venue-tank.webp':'outputs/axo-pet/venue-tank.webp',
 '/pet/gate.webp':'outputs/axo-pet/gate.webp','/pet/floor.webp':'outputs/axo-pet/floor.webp',
 '/pet/skills.webp':'outputs/axo-pet/skills.webp','/pet/temple.js':'work/axo-pet-temple.js',
 '/pet/fx.js':'work/axo-pet-fx.js','/pet/combat.css':'work/axo-pet-combat.css',
 '/pet/tidefall.png':'outputs/axo-pet/tidefall.png','/pet/model.js':'work/axo-pet-model.js',
 ...Object.fromEntries(["sapphire_tide","solar_peach","emerald_sprout","amethyst_dream","rose_bloom","midnight_mint"].map(k=>['/pet/art/'+k+'.webp','outputs/axo-pet/'+k+'.webp'])),
 '/pet/three.module.js':'node_modules/three/build/three.module.js','/pet/three.core.js':'node_modules/three/build/three.core.js',
 '/pet/runner.glb':'outputs/axo-pet/runner.glb','/pet/runner-lite.glb':'outputs/axo-pet/runner-lite.glb',
 '/pet/addons/loaders/GLTFLoader.js':'node_modules/three/examples/jsm/loaders/GLTFLoader.js',
 '/pet/addons/utils/BufferGeometryUtils.js':'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js',
 '/pet/addons/utils/SkeletonUtils.js':'node_modules/three/examples/jsm/utils/SkeletonUtils.js',
 '/pet/scene.js':'work/axo-pet-three.js','/pet/reef.js':'work/axo-pet-reef.mjs','/pet/arena.js':'work/axo-pet-arena.js',
 '/raid-services.js':'work/axo-raid-services.js','/raid-services.css':'work/axo-raid-services.css',
 '/x-studio.js':'work/axo-x-studio.js','/x-studio.css':'work/axo-x-studio.css',
 '/packt.js':'work/axo-packt.js','/packt.css':'work/axo-packt.css',
 '/community/beacon.jpg':'outputs/axo-telegram/beacon.jpg','/community/sail.jpg':'outputs/axo-telegram/sail.jpg',
 '/community/glider.jpg':'outputs/axo-telegram/glider.jpg','/community/treasure.jpg':'outputs/axo-telegram/treasure.jpg',
 '/community/lighthouse.jpg':'outputs/axo-telegram/lighthouse.jpg','/community/meteor.jpg':'outputs/axo-telegram/meteor.jpg',
 '/raid-gempad.js':'work/axo-raid-gempad.js',
 '/raid-onboard.css':'work/axo-raid-onboard.css','/raid-hub.css':'work/axo-raid-hub.css','/raid-hub.js':'work/axo-raid-hub.js',
 '/project-raids-ui.js':'work/axo-project-raids-ui.js','/project-raids.css':'work/axo-project-raids.css',
 '/pet/league.js':'work/axo-pet-league.js','/pet/league.css':'work/axo-pet-league.css',
 '/pet/radar.js':'work/axo-alpha-radar.js','/pet/radar.css':'work/axo-alpha-radar.css',
 '/axo-products.js':'work/axo-products.js',
 '/raids/logo.webp':'outputs/assets/axo-square-logo-v2.webp','/raids/ghost.js':'work/axo-raid-ghost.js',
 '/raids/desktop.css':'work/axo-raid-desktop.css','/raids/desktop.js':'work/axo-raid-desktop.js',
 '/raids/os.css':'work/axo-raid-os.css','/raids/finder.js':'work/axo-raid-finder.js','/raids/finder.css':'work/axo-raid-finder.css',
 ...Object.fromEntries(['dispatch','scribe','rally','hunt','packt'].map(key=>['/raids/'+key+'.webp','outputs/assets/raids-'+key+'-v1.webp'])),
 '/raids/streams-grotesk.woff2':'outputs/assets/streams-grotesk.woff2',
 '/raids/':'work/axo-raids.html','/raids/login.js':'work/axo-raids-login.js','/raids/main.css':'work/axo-raids.css',
 '/raid-room.js':'work/axo-raid-room.js','/raid-room.css':'work/axo-raid-room.css',
 '/hatchery/':'work/axo-hatchery.html','/hatchery/main.css':'work/axo-hatchery.css',
 '/hatchery/items.js':'work/axo-hatchery-items.js','/hatchery/items.css':'work/axo-hatchery-items.css',
 '/hatchery/reveal.js':'work/axo-hatchery-reveal.js','/hatchery/reveal.css':'work/axo-hatchery-reveal.css',
 '/hatchery/reveal-scene.js':'work/axo-hatchery-reveal-scene.js','/hatchery/sound.js':'work/axo-hatchery-sound.js',
 '/hatchery/egg.js':'work/axo-hatchery-egg.js',
 '/hatchery/play.js':'work/axo-hatchery-play.js','/hatchery/play.css':'work/axo-hatchery-play.css',
 '/hatchery/daily.js':'work/axo-hatchery-daily.js','/hatchery/daily.css':'work/axo-hatchery-daily.css',
 '/hatchery/app.js':'work/axo-hatchery.js','/hatchery/client.js':'work/axo-hatchery-client.js',
 '/pet/stages.js':'work/axo-pet-stages.js',
 '/arena/':'work/axo-pet.html','/pet/play.css':'work/axo-pet-play.css',
 '/pet/':'work/axo-pet.html','/pet/pet.js':'work/axo-pet-ui.js','/pet/pet.css':'work/axo-pet.css',
 '/pet/art.js':'work/axo-pet-art.js','/pet/battle.js':'work/axo-pet-battle.mjs',
 '/community/relay.jpg':'outputs/axo-telegram/relay.jpg','/community/compass.jpg':'outputs/axo-telegram/compass.jpg',
 '/community/logo.png':'outputs/assets/axo-logo-still.png'
};
export async function communityAsset(root,req,res,u){
 if(req.method!=='GET')return false;
 if(['/raids','/raid-room','/raid-room/'].includes(u.pathname)||
    (u.pathname==='/'||u.pathname==='/index.html')&&u.searchParams.get('room')==='raid'){
  const q=new URLSearchParams();
  for(const key of ['raidTab','projectRaid','communityId','activity','packt','xResult','round','quest','create']){
   if(u.searchParams.has(key))q.set(key,u.searchParams.get(key));
  }
  res.writeHead(302,{location:'/raids/'+(q.size?'?'+q:''),'cache-control':'no-store'});res.end();return true;
 }
 if(u.pathname==='/arena'||u.pathname==='/hatchery'){
  res.writeHead(302,{location:u.pathname+'/'+u.search});res.end();return true;
 }
 if(u.pathname==='/pet'){
  res.writeHead(302,{location:'/pet/'+u.search});res.end();return true;
 }
 if(!Object.hasOwn(assets,u.pathname))return false;
 const file=assets[u.pathname],ext=path.extname(file);
 const headers={'content-type':{'.woff2':'font/woff2','.webmanifest':'application/manifest+json','.wav':'audio/wav','.glb':'model/gltf-binary','.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[ext],
 'x-content-type-options':'nosniff','cache-control':file.startsWith('outputs/')?'public, max-age=86400':'no-store'};
 if(ext==='.html')headers['content-security-policy']="default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
 const filename=path.join(root,file);
 let content;
 if(ext==='.glb')headers.vary='Accept-Encoding';
 if(ext==='.glb'&&/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')){
  content=await modelPayload(filename);
  headers['content-encoding']='gzip';
 }else content=await fs.readFile(filename);
 // Resolve the three allowlisted ES modules locally under the pet page's self-only CSP.
 if(file.startsWith('node_modules/three/examples/jsm/')){
  content=content.toString('utf8').replaceAll("from 'three';","from '/pet/three.module.js';");
 }
 headers['content-length']=Buffer.byteLength(content);
 res.writeHead(200,headers);res.end(content);return true;
}
