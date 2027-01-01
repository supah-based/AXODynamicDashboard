import {createHmac,randomInt,timingSafeEqual} from 'node:crypto';
import {isSecureAxoRequest,publicOrigin} from './axo-request-origin.mjs';
import {check,id} from './axo-community-store.mjs';

// A deployment can keep the market publisher on its existing bot. A malformed
// dedicated credential must never redirect Raids through the publisher.
function credentials(env){
 const alias=String(env.RAID_TG_BOT||env.raid_tg_bot||'').trim();
 const dedicated=String(env.AXO_RAID_TELEGRAM_BOT_TOKEN||'').trim()||(alias.includes(':')?alias:'');
 if(!dedicated)return {token:env.AXO_TELEGRAM_BOT_TOKEN||''};
 const match=/^([1-9]\d{0,15}):[\w-]{25,256}$/.exec(dedicated);
 return match&&Number.isSafeInteger(Number(match[1]))?{token:dedicated,botId:match[1]}:{token:''};
}

export function raidBot({env=process.env,now=Date.now,fetchImpl=fetch}={}){
 const {token,botId}=credentials(env),chat=String(env.AXO_RAID_CHAT_ID||'').trim();
 const username=String(env.AXO_RAID_BOT_USERNAME||'').trim().replace(/^@/,'').toLowerCase();
 const secret=env.AXO_RAID_WEBHOOK_SECRET||'';
 const configured=!!token&&/^[\w-]{32,256}$/.test(secret)&&(!username||/^[a-z]\w{2,31}$/.test(username));
 const enabled=configured&&env.AXO_RAIDS_ENABLED==='1'&&/^-\d{5,18}$/.test(chat);
 const projectEnabled=configured&&env.AXO_PROJECT_RAIDS_ENABLED==='1';
 const members=new Map(),links=new Map(),seen=new Map();
 const alias=n=>createHmac('sha256',token).update('room:'+chat+':'+n).digest('hex').slice(0,20);
 let ready,identityUntil=0,checking;
 async function call(method,data={}){
  check(enabled||projectEnabled,'Community bot is offline.',503);
  // Both the pilot and Projects use this transport. Cover direct commands and
  // scheduled edits too, even if they precede the first pairing request.
  if((botId||username)&&method!=='getMe'&&identityUntil<=now()){
   checking??=call('getMe').finally(()=>{checking=null;});
   await checking;
  }
  let result;
  try{
   const r=await fetchImpl('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',redirect:'error',
    headers:{'content-type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(7000)});
   if(r.ok)result=await r.json();
  }catch{}
  check(result?.ok,'Telegram could not confirm this request. Check the bot and its group permissions.',503);
  if(method==='getMe'&&(botId||username)){
   const user=result.result;
   identityUntil=0;
   check(user?.is_bot===true&&Number.isSafeInteger(user.id)&&(!botId||String(user.id)===botId)&&
    (!username||user.username?.toLowerCase()===username),'Telegram bot identity does not match the Raids configuration.',503);
   identityUntil=now()+300000;
  }
  return result.result;
 }
 async function setup(){
  if(ready&&ready.until>now())return ready;
  const user=await call('getMe'),group=await call('getChat',{chat_id:chat});
  check(user?.is_bot===true&&Number.isSafeInteger(user.id)&&user.id>0&&/^[a-z]\w{2,31}$/i.test(user.username||'')&&
   Number.isSafeInteger(group?.id)&&String(group.id)===chat&&['supergroup','group','channel'].includes(group.type),'Check the configured AXO group.',503);
  const admin=await call('getChatMember',{chat_id:chat,user_id:user.id});
  check(admin?.user?.id===user.id&&admin.user.is_bot===true&&admin.status==='administrator'&&
   (group.type!=='channel'||admin.can_post_messages===true),'Make the bot an administrator with posting permission in the pilot group.',503);
  ready={username:user.username,title:group.title,type:group.type,until:now()+300000};
  return ready;
 }
 async function identity(uid){
  check(Number.isSafeInteger(uid)&&uid>0,'Missing Telegram identity.',403);
  const m=await call('getChatMember',{chat_id:chat,user_id:uid});
  const mod=['creator','administrator'].includes(m.status);
  check(m?.user?.id===uid&&!m.user.is_bot&&(mod||m.status==='member'||m.status==='restricted'&&m.is_member),'Join the AXO Telegram community to use the room.',403);
  return {uid,key:alias(uid),mod,checked:now()};
 }
 function authorize(req){
  const key=Buffer.from(req.headers['x-telegram-bot-api-secret-token']||''),expected=Buffer.from(secret);
  check((enabled||projectEnabled)&&key.length===expected.length&&timingSafeEqual(key,expected)&&
   (!botId||req.headers['x-axo-raid-bot-id']===botId),'Invalid relay.',403);
 }
 function cookie(req,res,key,seconds){
  res.setHeader('Set-Cookie','axo-raid='+key+'; Path=/api/raids/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(isSecureAxoRequest(req)?'; Secure':''));
 }
 const session=req=>/(?:^|; *)axo-raid=([\w-]+)/.exec(req.headers.cookie||'')?.[1];
 function prune(){
  for(const list of [members,links,seen])for(const [k,v] of list)if(v.until<=now())list.delete(k);
 }
 function logout(req,res){
  const k=session(req);members.delete(k);links.delete(k);cookie(req,res,'',0);
 }
 async function link(req,res){
  prune();check(links.size<500,'Too many pending links. Try again shortly.',429);
  const {username,title}=await setup(),key=id(),nonce=id();
  links.delete(session(req));
  links.set(key,{nonce,until:now()+300000,attempts:0});
  cookie(req,res,key,300);
  return {url:'https://t.me/'+username+'?start=rr_'+nonce,title};
 }
 function verify(req,res,code){
  prune();const k=session(req),pending=links.get(k);
  check(pending?.person,'Open the bot and press Start first. Restart linking if five minutes have passed.',401);
  if(++pending.attempts>=5)links.delete(k);
  check(pending.code===code,'Check the six-digit code in your Telegram chat.',401);
  links.delete(k);
  const sid=id();members.set(sid,{...pending.person,until:now()+8*3600000});
  cookie(req,res,sid,8*3600);
 }
 async function member(req,fresh=false){
  prune();const k=session(req),m=members.get(k);
  if(!m)return null;
  if(fresh||now()-m.checked>=30000){
   try{Object.assign(m,await identity(m.uid));}
   catch(e){if(e.status===403)members.delete(k);throw e;}
  }
  return members.has(k)?m:null;
 }
 const home=publicOrigin()+'/raids/';
 const open=(text,q)=>({text,url:home+q});
 async function card(r){
  const hunt=r.type==='hunt',name=hunt?'🦊 Fox Hunt':'📣 Raid Room';
  const text=['AXO · '+name+(r.done?' · Recap':''),r.title,
   r.joined.length+' joined  ·  '+r.items.filter(g=>g.out).length+' / '+r.items.length+(hunt?' drafted':' ready'),
   r.done?'Thanks for teaming up. Find the recap in Streams.':'Ends '+new Date(r.end).toISOString().slice(11,16)+' UTC · '+(hunt?'Bring a question. Help draft one useful answer.':'Choose a role or help someone finish.')].join('\n');
  const buttons=[open(r.done?'See recap':'Open AXO Raids','?round='+r.id)];
  if(!r.done)buttons.unshift({text:'Join',callback_data:'rr:join:'+r.id});
  const args={chat_id:chat,text,link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:[buttons]}};
  if(r.messageId)args.message_id=r.messageId;
  return call(r.messageId?'editMessageText':'sendMessage',args);
 }
 async function receive(data,actions){
  prune();
  if(!Number.isSafeInteger(data.update_id)||seen.has(data.update_id))return;
  seen.set(data.update_id,{until:now()+600000});
  const q=data.callback_query,msg=data.message;
  if(q&&String(q.message?.chat?.id)===chat&&/^rr:join:[\w-]{24}$/.test(q.data||'')&&!q.from?.is_bot){
   let text='Joined. Open Streams to pick a role.';
   try{await actions.join(q.data.slice(8),q.message.message_id,await identity(q.from.id));}
   catch(e){text=e.publicMessage||'Could not join. Open Streams to check.';}
   await call('answerCallbackQuery',{callback_query_id:q.id,text});return;
  }
  if(!msg||msg.from?.is_bot||!msg.from?.id||!Number.isFinite(msg.date)||Math.abs(now()-msg.date*1000)>120000)return;
  const match=/^\/(start|room|raid|foxhunt|wrap|pause|resume|found)(?:@(\w+))?(?:\s+([\s\S]+))?$/i.exec(msg.text||'');
  if(!match)return;
  const [,command,to,args='']=match;
  if(to&&to.toLowerCase()!==(await setup()).username.toLowerCase())return;
  if(command==='start'&&msg.chat?.type==='private'&&msg.chat.id===msg.from.id&&/^rr_[\w-]{24}$/.test(args)){
   const pending=[...links.values()].find(c=>c.nonce===args.slice(3)&&!c.used);
   if(!pending)return;
   pending.used=true;
   try{pending.person=await identity(msg.from.id);}catch(e){
    if(e.status!==403)throw e;
    await call('sendMessage',{chat_id:msg.from.id,text:'Only AXO group members can link. Join the community, then start again in Streams.'});return;
   }
   pending.code=String(randomInt(100000,1000000));
   await call('sendMessage',{chat_id:msg.from.id,text:'AXO Raid Room code · '+pending.code+'\nOnly enter it in the Streams tab where you started. Never share this code.'});return;
  }
  if(String(msg.chat?.id)!==chat||msg.sender_chat||command==='start')return;
  const person=await identity(msg.from.id);
  if(['wrap','pause','resume','found'].includes(command)){
   await actions.command(command,args,person);return;
  }
  if(!['room','raid','foxhunt'].includes(command))return;
  const throttle='command:'+command;
  if(seen.has(throttle))return;
  seen.set(throttle,{until:now()+60000});
  const action=command==='room'?'':command==='raid'?'raid':'hunt';
  await call('sendMessage',{chat_id:chat,text:'AXO · '+({raid:'Set up a raid',foxhunt:'Set up a Fox Hunt',room:'Community rounds'})[command],
   reply_markup:{inline_keyboard:[[open('Open AXO Raids',action?'?create='+action:'?raidTab=raid')]]}});
 }
 return {enabled,projectEnabled,call,setup,authorize,link,verify,member,logout,card,receive,scope:alias('community')};
}

// Read-only operator check. Project-only installs have no pilot chat to query.
export async function checkRaidConfiguration({env=process.env,fetchImpl=fetch,requireDedicated=false}={}){
 const {botId}=credentials(env);
 check(!requireDedicated||botId,'Dedicated Raids token missing or invalid. Shared-bot fallback was not tested.',503);
 const bot=raidBot({env,fetchImpl});
 check(bot.enabled||bot.projectEnabled,'Check Raids feature flags, the bot token, AXO_RAID_CHAT_ID, AXO_RAID_WEBHOOK_SECRET and optional AXO_RAID_BOT_USERNAME.',503);
 check(env.AXO_RAIDS_ENABLED!=='1'||bot.enabled,'The AXO pilot requires a numeric AXO_RAID_CHAT_ID.',503);
 const pilot=bot.enabled?await bot.setup():null;
 const user=pilot||await bot.call('getMe');
 check((pilot||user?.is_bot===true)&&/^[a-z]\w{2,31}$/i.test(user?.username),'Invalid Telegram bot identity.',503);
 return {mode:botId?'dedicated':'shared',username:user.username,projects:bot.projectEnabled,
  pilot:pilot?{title:String(pilot.title||'').replace(/[\p{Cc}\p{Cf}]/gu,'').slice(0,128),type:pilot.type}:null};
}

if(import.meta.main){
 try{
  const {mode,username,projects,pilot}=await checkRaidConfiguration({requireDedicated:process.argv.includes('--dedicated')});
  console.log('Verified '+mode+' Telegram bot @'+username+'.');
  console.log(pilot?'AXO pilot admin verified in '+pilot.title+' ('+pilot.type+').':'AXO pilot disabled.');
  console.log(projects?'Project Raids configured. Verify each chat in the project wizard.':'Project Raids disabled.');
  console.log('No messages sent. Verify receiver forwarding separately.');
 }catch(e){console.error(e.publicMessage||'Telegram check failed.');process.exitCode=1;}
}
