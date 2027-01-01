// Fixed public values for Robinhood only. No user or server-supplied recipient,
// spender, transaction, token, amount or network is forwarded to the wallet.
const token='0x219b75d4068253cee3e83b8ad97ac8393d76fb1d';
const locker='0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682';
const chain='0x1237',amount=5000000n*10n**18n,term=30*86400000;
const added='0x0a7da39a744acdb98c38712484e91c87d7633c3f2e3129a1535a756e43facb70';
const explorer='https://robinhoodchain.blockscout.com/';
const hashOK=h=>/^0x[0-9a-f]{64}$/i.test(h);
const wei=v=>/^(0|[1-9]\d{0,77})$/.test(v)&&BigInt(v)<2n**256n;
const qty=n=>'0x'+BigInt(n).toString(16);
const word=n=>BigInt(n).toString(16).padStart(64,'0');
const check=(ok,message)=>{if(!ok)throw Error(message);};
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const validTime=t=>Number.isSafeInteger(t)&&t%1000===0&&Date.now()-t<90000&&t-Date.now()<=15000;
const ether=v=>{const s=String(v).padStart(19,'0');return (s.slice(0,-18)+'.'+s.slice(-18)).replace(/\.?0+$/,'');};
const digits=n=>Number(BigInt(n)/10n**18n).toLocaleString('en-US');
export const raidTerms=c=>c?.enabled===true&&c.chainId===4663&&c.amount==='5000000'&&c.days===30&&
 same(c.contract,locker)&&same(c.token,token);

// Match the simulated ethers ABI encoding byte-for-byte, independently of the
// server. Exactly one owner, one normal lock, no vesting, metadata or referrer.
function lockCall(owner,quote){
 const create=quote.action==='lock';
 const data=create?'0x4a92715a'+[288,token,0,352,quote.unlockAt/1000,416,480,token,0,
  1,owner,1,amount,9].map(word).join('')+'41584f205261696473'.padEnd(64,'0')+word(0):
  '0x095ea7b3'+word(locker)+word(quote.action==='reset'?0:amount);
 check(quote.calldata===data,'The simulation differs from the fixed GemPad terms. Refresh and retry.');
 return {from:owner,to:create?locker:token,chainId:chain,data,value:create?qty(quote.feeWei):'0x0'};
}
function validate(q,owner,stamp){
 check(q&&q.owner===owner&&/^0x[0-9a-f]{40}$/.test(owner)&&validTime(q.blockAt)&&
  (stamp==null||q.blockAt===stamp)&&q.unlockAt===q.blockAt+term&&
  [q.balance,q.nativeWei,q.allowance,q.feeWei].every(wei),'The lock preview expired or changed. Review it again.');
 if(['fund','gas'].includes(q.action))return q;
 check(wei(q.gasWei)&&BigInt(q.gasWei)>0n&&BigInt(q.nativeWei)>=BigInt(q.gasWei)+BigInt(q.feeWei)&&
  BigInt(q.balance)>=amount&&q.action===(BigInt(q.allowance)>=amount?'lock':BigInt(q.allowance)>0n?'reset':'approve'),
  'Unable to confirm your wallet balance or approval. Check again.');
 lockCall(owner,q);
 return q;
}

export function gemPadFlow({button,esc,short,request,provider,notify}){
 let quote=null,switchChain=false,addChain=false,record=null;
 const key=owner=>'axo.raids.gempad.4663.'+owner;
 const forget=()=>{quote=null;switchChain=addChain=false;};
 // Only a pending public transaction reference in this tab, never a signature.
 function pending(owner){
  if(record?.owner===owner)return record;
  try{
   const stored=JSON.parse(sessionStorage.getItem(key(owner)));
   if(stored?.owner===owner&&['approve','reset','lock'].includes(stored.action)&&
    (stored.hash===null||hashOK(stored.hash))&&Number.isSafeInteger(stored.unlockAt))return stored;
  }catch{}
 }
 function remember(owner,row){
  record=row;
  try{
   if(row)sessionStorage.setItem(key(owner),JSON.stringify(row));
   else sessionStorage.removeItem(key(owner));
  }catch{}
 }
 function panel(owner){
  const tx=pending(owner),q=quote?.owner===owner?quote:null;
  const btn=(name,label,style='primary')=>button('gem-'+name,label,'',style);
  const review=btn('review','Review new lock');
  const links=`<details class="gemContracts"><summary>Contract details</summary>${[['Owner',owner],['AXO token',token],['GemPad',locker]].map(([label,a])=>
   `<a href="${explorer}address/${esc(a)}" target="_blank" rel="noopener noreferrer">${label} ↗<code>${esc(a)}</code></a>`).join('')}</details>`;
  let body;
  if(!provider()?.request)body=`<p>Reconnect ${esc(short(owner))} to use your wallet here.</p>${btn('connect','Reconnect wallet')}`;
  else if(addChain)body=`<p>Robinhood Chain is missing from your wallet. Add mainnet 4663 with its official RPC.</p>${btn('add','Add Robinhood Chain')}`;
  else if(switchChain)body=`<p>Use Robinhood Chain to lock AXO. Your project token can stay on its own network.</p>${btn('switch','Switch to Robinhood')}`;
  else if(tx){
   body=`<p>${tx.hash?'Check your submitted '+(tx.action==='lock'?'lock':'approval')+'.':'Your wallet may have submitted a transaction.'} Check your wallet history before trying again.</p>
    ${tx.hash?`<a href="${explorer}tx/${tx.hash}" target="_blank" rel="noopener noreferrer">Transaction ${short(tx.hash)} ↗</a><div class="row">${btn('receipt','Check confirmation')}</div>`:''}
    <details class="gemContracts"><summary>Transaction dropped or replaced?</summary><p>First check your wallet and use Find my locks. Creating a second lock commits another 5,000,000 AXO.</p>${btn('clear','I checked · clear pending status','small')}</details>`;
  }else if(!q)body=`<p>Simulate the deposit before signing. The verified wallet owns the lock and can withdraw through GemPad after expiry.</p>${review}`;
  else if(q.action==='fund'||q.action==='gas')body=`<p>${q.action==='fund'?'You have '+digits(q.balance)+' whole AXO on Robinhood. You need 5,000,000.':'You need more ETH on Robinhood to cover gas and any GemPad fee.'}</p>${btn('review','Check again')}`;
  else{
   const create=q.action==='lock',reset=q.action==='reset';
   const label=create?'Lock 5,000,000 AXO':reset?'Reset approval to zero':'Approve 5,000,000 AXO';
   const help=create?'The deposit is locked until the time shown. If confirmation takes over 10 minutes, you may need to extend the lock in GemPad.':
     reset?'Reset the smaller allowance first. Then approve exactly 5,000,000 AXO. Each step needs separate confirmation.':
     'Approve GemPad to spend exactly 5,000,000 AXO. You’ll confirm the deposit separately. Approval remains until spent or revoked.';
   const line=(name,value)=>`<div><dt>${name}</dt><dd>${value}</dd></div>`;
   body=`<div class="gemReady">✓ Deposit simulated · ${esc(short(owner))}</div>
    <dl>${line('Wallet balance',digits(q.balance)+' AXO')}${line('GemPad fee',ether(q.feeWei)+' ETH')}${line('Est. network fees',ether(q.gasWei)+' ETH')}
    ${create?line('Unlocks',new Date(q.unlockAt).toISOString().replace('T',' ').replace('.000Z',' UTC')):''}</dl>
    <p>${help}</p>${BigInt(q.allowance)>amount?'<p>Your existing approval exceeds this deposit. The remainder stays active.</p>':''}
    <div class="row">${btn(q.action,label)}${btn('review','Refresh','inline')}</div>`;
  }
  return `<section class="gemBox">
   <div class="gemTerms"><span><small>AXO · Robinhood</small><b>5,000,000</b></span><span><small>Fixed term</small><b>30 days</b></span></div>
   ${body}${links}</section>`;
 }
async function run(action,{owner,id,active}){
  const wallet=provider();
  const guard=()=>check(active()&&provider()===wallet,'Wallet or setup changed. Check your project again.');
  async function network(){
   const [addresses,net]=await Promise.all(['eth_accounts','eth_chainId'].map(method=>wallet.request({method})));
   guard();
   check(same(addresses?.[0],owner),'Reconnect the wallet that verified this project.');
   switchChain=Number(net)!==4663;
   if(switchChain)quote=null;
   return !switchChain;
  }
  async function preview(stamp){
   const {quote:q}=await request('/lock-quote',{id,reviewBlockAt:stamp});
   guard();
   return validate(q,owner,stamp);
  }
  guard();
  if(action==='connect'){
   check(window.axoRaidReconnect,'Reconnect your verified wallet using the wallet menu.');
   await window.axoRaidReconnect();return;
  }
  if(action==='clear'){remember(owner,null);forget();return;}
  check(wallet?.request,'Reconnect your wallet to continue.');
  if(action==='add'&&addChain){
   try{
    await wallet.request({method:'wallet_addEthereumChain',params:[{chainId:chain,chainName:'Robinhood Chain',
     nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18},rpcUrls:['https://rpc.mainnet.chain.robinhood.com'],
     blockExplorerUrls:[explorer]}]});
   }catch{throw Error('Add Robinhood Chain (4663) in your wallet and select it to continue.');}
   addChain=false;await network();return;
  }
  if(action==='switch'){
   try{await wallet.request({method:'wallet_switchEthereumChain',params:[{chainId:chain}]});}
   catch(e){
    if(Number(e.code)===4902){addChain=true;return;}
    throw Error('Select Robinhood Chain (4663) in your wallet, then check again.');
   }
   switchChain=false;return;
  }
  if(!await network())return;
  let tx=pending(owner);
  if(!tx){
   const reviewed=quote;
   quote=null;
   if(action==='review'){
    quote=await preview();
    return;
   }
   check(['approve','lock','reset'].includes(action)&&reviewed?.action===action&&validTime(reviewed.blockAt),
    'Refresh your lock preview before signing.');
   const next=await preview(reviewed.blockAt);
   if(next.action!==action||next.feeWei!==reviewed.feeWei||next.allowance!==reviewed.allowance){
    quote=next;throw Error('Balance, approval or fee changed. Review the updated terms.');
   }
   if(!await network())return;
   const call=lockCall(owner,next);
   guard();
   check(validTime(next.blockAt),'Refresh the lock preview to get a new unlock time.');
   notify('Confirm in your wallet…');
   tx={owner,action,unlockAt:next.unlockAt,hash:null};
   remember(owner,tx);
   let hash;
   try{hash=await wallet.request({method:'eth_sendTransaction',params:[call]});}
   catch(e){
    if(Number(e.code)===4001||e.code==='ACTION_REJECTED'){
     remember(owner,null);
     throw Error('Wallet request declined. No automatic retry.');
    }
    throw Error('Submission uncertain. Check your wallet before trying again.');
   }
   check(hashOK(hash),'Wallet confirmation unavailable. Check your wallet history.');
   tx.hash=hash;remember(owner,tx);
   guard();
  }else if(action!=='receipt'||!tx.hash)return;
  notify('Waiting for Robinhood confirmation…');
  let receipt;
  for(let i=0;i<5;i++){
   guard();
   try{receipt=await wallet.request({method:'eth_getTransactionReceipt',params:[tx.hash]});}
   catch{throw Error('Check the transaction in your wallet. You can also use Find my locks after confirmation.');}
   if(receipt)break;
   if(i<4)await new Promise(resolve=>setTimeout(resolve,1250));
  }
  if(!receipt)return;
  const create=tx.action==='lock';
  guard();
  check(same(receipt.transactionHash,tx.hash)&&same(receipt.to,create?locker:token)&&same(receipt.from,owner),
   'Could not match this transaction to your wallet and contract. Check your wallet history.');
  if(receipt.status==='0x0'){
   remember(owner,null);
   throw Error('Transaction reverted. Network gas may have been charged. Review the lock again.');
  }
  check(receipt.status==='0x1','Check the transaction in your wallet before continuing.');
  if(!create){
   remember(owner,null);
   notify('Checking your new allowance…');
   const fresh=await preview();
   check(fresh.action!==tx.action,'Waiting for the allowance to update. Review again shortly.');
   quote=fresh;return;
  }
  // Recover the numeric ID, including zero, then rely on the server's signed
  // wallet/amount/escrow verification. No receipt alone can activate a room.
  const logs=receipt.logs?.filter(l=>same(l.address,locker)&&!l.removed&&l.topics?.[0]===added);
  check(logs?.length===1&&hashOK(logs[0].topics[1]),'Check your GemPad lock ID with Find my locks.');
  const lockId=BigInt(logs[0].topics[1]).toString();
  notify('Verifying your deposit on Robinhood…');
  const {lock}=await request('/verify-lock',{lockId});
  guard();
  check(lock?.lockId===lockId&&lock.amount==='5000000'&&lock.unlockAt===tx.unlockAt&&lock.unlockAt>Date.now(),
   'Deposit details could not be verified. Check your lock ID before continuing.');
  remember(owner,null);
  return lock;
 }
 return {run,panel,forget};
}
