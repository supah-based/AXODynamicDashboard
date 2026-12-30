// Run from the existing bot's update handler on the VPS. This module never polls
// Telegram, registers a webhook, reads chat history or sends a Telegram message.
// For a dedicated bot, supply botId from getMe on that authenticated receiver.
// Do not accept the receiver ID from an incoming update or any request header.
export function createRaidForwarder({env=process.env,fetchImpl=fetch,botId}={}){
 const group=String(env.AXO_RAID_CHAT_ID||'').trim();
 const secret=env.AXO_RAID_WEBHOOK_SECRET;
 const receiver=botId==null?'':String(botId);
 if(botId!=null&&(!/^[1-9]\d{0,15}$/.test(receiver)||!Number.isSafeInteger(Number(receiver))))throw Error('Use the Telegram receiver’s numeric bot ID.');
 return async function forward(update){
  const pilot=env.AXO_RAIDS_ENABLED==='1'&&/^-\d{5,18}$/.test(group);
  if(!/^[\w-]{32,256}$/.test(secret||''))return false;
  const m=update?.message,q=update?.callback_query;
  const projectStart=env.AXO_PROJECT_RAIDS_ENABLED==='1'&&m?.chat?.type==='private'&&/^\/start(?:@\w+)? pr_[\w-]{24}$/.test(m.text||'');
  const privateStart=m?.chat?.type==='private'&&/^\/start(?:@\w+)? rr_[\w-]{24}$/.test(m.text||'');
  const roomCommand=String(m?.chat?.id)===group&&/^\/(?:room|raid|foxhunt|wrap|found|pause|resume)(?:@\w+)?(?:\s|$)/.test(m?.text||'');
  const callback=String(q?.message?.chat?.id)===group&&/^rr:join:[\w-]{24}$/.test(q?.data||'');
  if(!projectStart&&(!pilot||!privateStart&&!roomCommand&&!callback))return false;
  if(callback&&receiver&&String(q.message.from?.id)!==receiver)return false;
  const person=from=>({id:from?.id,is_bot:from?.is_bot});
  const payload={update_id:update.update_id};
  // Keep unrelated Telegram data and quoted messages out of Streams.
  if(pilot&&callback&&!projectStart)payload.callback_query={id:q.id,from:person(q.from),data:q.data,message:{chat:{id:q.message.chat.id},message_id:q.message.message_id}};
  else payload.message={from:person(m.from),chat:{id:m.chat.id,type:m.chat.type},date:m.date,text:m.text,sender_chat:!!m.sender_chat};
  const r=await fetchImpl('http://127.0.0.1:43187/api/raids/telegram',{method:'POST',redirect:'error',
   signal:AbortSignal.timeout(20000),headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':secret,
    ...(receiver?{'x-axo-raid-bot-id':receiver}:{})},
   body:JSON.stringify(payload)});
  if(!r.ok)throw Error('Streams rejected the raid update ('+r.status+').');
  return true;
 };
}
