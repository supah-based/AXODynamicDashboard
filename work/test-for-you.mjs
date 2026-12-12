import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import D from './axo-trading-desk-model.cjs';
import M from './axo-for-you-model.cjs';
import {normalizeWorkspace,emptyWorkspace} from './axo-personal-model.mjs';
import {createPersonalApi} from './axo-personal-api.mjs';
import {createTelegramReporter,communityDigest,majorEvents} from './axo-telegram.mjs';

let at=Date.now();
const hex=n=>'0x'+String(n).padStart(40,'0');
const row=(n,chain='base')=>({quality:'current',activity:{pace:2,trades5:20,sustained:true},
 project:{chain,address:hex(n),pair:hex(n+100),symbol:'TEST'+n,provider:'GeckoTerminal',seenAt:at,price:2,liquidity:120000,
  volume24:230000,volume1:10000,change1:3,change24:5,changes:{m5:3},createdAt:at-86400001}});
const rows=Array.from({length:12},(_,i)=>row(i+1,i<9?'base':'bsc'));
const options={at,prefs:{chains:['base'],explore:1},events:[],rating:()=>({value:50,conviction:43})};
const before=JSON.stringify(rows),picks=M.picks(rows,options);
assert.equal(picks.result[4].row.project.chain,'bsc');assert(picks.result[4].explore&&picks.result[9].explore);
assert.equal(new Set(picks.result.map(r=>r.key)).size,10);assert.equal(JSON.stringify(rows),before);
assert(M.picks(rows,{...options,chain:'base'}).result.every(r=>r.row.project.chain==='base'));
const old={...row(23),quality:'stale'},risk={...row(24),risk:{status:'warning'}};
assert.equal(M.picks([old,risk,{...row(26),promoted:true},{...row(27),execution:{status:'restriction'}}],options).total,0);
const personal=M.picks(rows,{...options,watch:[rows[3].project],feedback:{dislikes:[{project:rows[1].project}]}});
assert.equal(personal.result[0].reason,'Watchlist');assert(!personal.result.some(r=>r.row===rows[1]));
const events=['Chain bsc','Tool hatchery','Chain bsc'].map((text,i)=>({kind:'inferred',text,at:at-i*600000}));
assert.equal(M.picks(rows,{...options,events,prefs:{}}).result[0].row.project.chain,'bsc');
assert.equal(M.picks(rows,{...options,events,prefs:{adapt:false}}).result[0].row.project.chain,'base');
assert.equal(M.habits(events,at).tools[0],'hatchery');assert.equal(M.habits(events,at+31*86400000).tools[0],'positions');
const rally=row(20);rally.project.change24=-22;rally.project.createdAt=at-4000000;
assert(M.matchStyle(rally,'rebound',at)&&M.matchStyle(rally,'launch',at)&&M.matchStyle(rally,'scalp',at));
assert(M.matchStyle(rows[0],'swing',at));assert.equal(M.matchStyle(rally,'swing',at),'');
const alerts=['bounce','market','contract','market','bounce'].map((type,i)=>({type,at:at-i*1000,feedback:[null,null,null,'useful','noise'][i]}));
assert.equal(M.alerts(alerts,true,at)[0].type,'contract');assert.equal(M.alerts(alerts,true,at)[1].type,'market');
assert.equal(M.alerts(alerts,false,at)[0].type,'bounce');
const contract={type:'evidence-change',kind:'contract',at:at-3000};
assert.equal(M.alerts([alerts[0],contract],true,at)[0],contract);
const change=()=>({kind:'project',metric:'price',chain:'base',address:hex(1),pool:hex(101),source:'GeckoTerminal',from:1,to:2,fromAt:at-600000,toAt:at,change:100});
const sample={rows,changes:[change()]};
assert.equal(M.briefing(sample,{since:at-10000,at,prefs:options.prefs}).rows.length,1);
assert.equal(M.briefing(sample,{since:at,at,prefs:options.prefs}).rows.length,0);

let workspace=emptyWorkspace();
const api=createPersonalApi({session:()=>({address:hex(42)}),authorize:async()=>{},repository:{
 read:async()=>({value:workspace}),save:async(k,revision,data)=>({value:workspace=normalizeWorkspace(data)})}});
async function save(body){
 const req=Readable.from([Buffer.from(JSON.stringify(body))]);
 Object.assign(req,{method:'POST',headers:{origin:'https://streams.axo.vision','content-type':'application/json','x-axo-request':'1'}});
 const res={writeHead(status){this.status=status;},end(){}};
 await api.handle(req,res,new URL('https://streams.axo.vision/api/personal-workspace'));
 return res.status;
}
assert.equal(await save({op:'enable-telegram'}),400);
workspace.preferences.communitySharing=true;workspace.preferences.dashboard={style:'rebound',chains:['base','unknown']};
await save({value:{...workspace,preferences:{...workspace.preferences,telegramSince:1}}});
assert.equal(workspace.preferences.telegramSince,undefined);assert.deepEqual(workspace.preferences.dashboard.chains,['base']);
assert.equal(await save({op:'enable-telegram'}),200);
const consent=workspace.preferences.telegramSince;assert(consent>1);
await save({op:'revoke-memory'});assert.equal(workspace.preferences.telegramSince,consent);
await save({op:'revoke-telegram'});assert.equal(workspace.preferences.telegramSince,undefined);
await save({op:'enable-telegram'});await save({op:'revoke-community'});assert.equal(workspace.preferences.telegramSince,undefined);

const store={query:async(sql,params)=>{
 assert.match(sql,/COUNT\(DISTINCT c.owner_key\)/);assert.match(sql,/withdrawn_at IS NULL/);assert.match(sql,/telegramSince/);
 assert.equal(params[1]-params[0],3600000);
 return {rows:[{kind:'watch',members:7},{kind:'note',members:4},{kind:'holding',members:80}]};
}};
const report=await communityDigest(store,at);
assert.match(report.text,/7 accounts/);assert.doesNotMatch(report.text,/4 accounts|holding|note/);
assert.equal(majorEvents(sample,[change()],at).length,1);
for(const edits of [{fromAt:at},{toAt:at+10},{to:1.04},{pool:hex(111)},{source:'Other'},{toAt:at-700000}]){
 assert.equal(majorEvents(sample,[{...change(),...edits}],at).length,0);
}
assert.equal(majorEvents({rows:[{...rows[0],promoted:true}]},[change()],at).length,0);
const chainMove={kind:'chain',chain:'base',metric:'chainVolume',from:2000000,to:2600000,fromAt:at-900000,toAt:at};
assert.equal(majorEvents(sample,[chainMove],at).length,0);
assert.match(majorEvents(sample,[{...chainMove,source:'DefiLlama'}],at)[0].text,/30\.0%/);
const screened={...rows[0],risk:{status:'screened',fresh:true}};
const setup={...change(),key:D.poolKey(screened.project),observedAt:at,issuedAt:at,provider:'GeckoTerminal',expiresAt:at+60000,stage:'review'};
const signals=conviction=>majorEvents({rows:[screened],signals:{lastScan:at,live:[{...setup,conviction}]}},[],at);
assert.equal(signals(74).length,0);assert.equal(signals('95').length,0);assert.equal(signals(75).length,1);
const directory=await mkdtemp(path.join(tmpdir(),'axo-tg-'));
try{
 const file=path.join(directory,'log.json'),messages=[],prepared=[];
 const env={AXO_TELEGRAM_BOT_TOKEN:'123456789:'+'x'.repeat(26),AXO_TELEGRAM_ENABLED:'1',AXO_TELEGRAM_CHAT_ID:'@fixture'};
 let grant=true,flood=false,calls=0;
 const request=async(url,spec)=>{
  calls++;const method=url.split('/').at(-1);
  if(method==='sendPhoto'){
   assert(spec.body instanceof FormData);
   assert.equal(spec.body.get('parse_mode'),'HTML');
   assert.equal(spec.body.get('photo').type,'image/jpeg');
   assert(spec.body.get('photo').size>10000);
   assert(spec.body.get('caption').includes('Why it matters'));
   if(flood)return {ok:false,status:429,json:async()=>({ok:false,parameters:{retry_after:120}})};
   messages.push({chat_id:Number(spec.body.get('chat_id')),text:spec.body.get('caption'),reply_markup:JSON.parse(spec.body.get('reply_markup'))});
  }
  return {ok:true,json:async()=>({ok:true,result:{
   getMe:{is_bot:true,id:99},getChat:{id:-100123456,type:'channel',username:'fixture'},
   getChatMember:{user:{id:99},status:'administrator',can_post_messages:grant},
   sendPhoto:{message_id:7,chat:{id:-100123456}}}[method]})};
 };
 const create=(config=env)=>createTelegramReporter({env:config,file,now:()=>at,request,store,prepare:async evt=>{prepared.push(evt.project);}});
 await create({}).tick(sample,[change()]);assert.equal(calls,0);
 const probe=await create({...env,AXO_TELEGRAM_ENABLED:'0'}).check();
 assert.equal(probe.ok,true);assert.equal(calls,3);assert.equal(messages.length,0);
 grant=false;await create().tick(sample,[change()]);assert.equal(messages.length,0);
 grant=true;flood=true;const sender=create();await sender.tick(sample,[change()]);
 assert.equal(sender.status().state,'rate-limited');flood=false;
 await sender.tick(sample,[change()]);assert.equal(messages.length,0);
 at+=121000;rows[0].project.seenAt=at;
 await Promise.all([sender.tick(sample,[change()]),sender.tick(sample,[change()])]);
 assert.equal(messages.length,1);assert.equal(messages[0].chat_id,-100123456);
 assert.match(messages[0].reply_markup.inline_keyboard[0][0].url,/stream=project&chain=base&address=/);
 const keys=messages[0].reply_markup.inline_keyboard;
 assert.equal(keys[1][0].url,'https://dexscreener.com/base/'+hex(101));
 assert.equal(keys[1][1].url,'https://matcha.xyz/tokens/base/'+hex(1));
 assert.deepEqual(prepared.at(-1),{chain:'base',address:hex(1),pool:hex(101)});
 const id=new URL(keys[0][0].url).searchParams.get('report');
 assert.match(id,/^[a-f0-9]{64}$/);
 const reboot=create();await reboot.restore();
 function reportFor(id){
  const res={writeHead(code){this.code=code;},end(body){this.data=JSON.parse(body);}};
  reboot.handle({method:'GET'},res,new URL('https://streams.axo.vision/api/telegram/report?id='+id));
  return res;
 }
 assert.equal(reportFor(id).code,200);assert.deepEqual(reportFor(id).data.project,prepared.at(-1));
 assert.equal(reportFor('no').code,404);
 await reboot.tick(sample,[change()]);assert.equal(messages.length,1);
 assert(!JSON.stringify(sender.status()).includes(env.AXO_TELEGRAM_BOT_TOKEN));
 assert(!(await readFile(file,'utf8')).includes(env.AXO_TELEGRAM_BOT_TOKEN));
 at=Math.ceil(at/3600000)*3600000+11*60000;
 await create({...env,AXO_TELEGRAM_COMMUNITY:'1'}).tick({rows:[]},[]);
 assert.equal(messages.length,2);assert.match(messages[1].text,/7 accounts/);assert.doesNotMatch(messages[1].text,/0x|TEST|wallet/);
 assert.equal(messages[1].reply_markup.inline_keyboard.length,1);
 at+=86400000;assert.equal(reportFor(id).code,404);
}finally{await rm(directory,{force:true,recursive:true});}
console.log('PASS preference fit, exploration, alerts, private consent, Telegram filtering, permissions, backoff and restart deduplication. No live messages.');
