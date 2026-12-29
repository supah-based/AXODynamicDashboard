// Shared by the native Hatchery handoff, the Streams research queue and the signed receipt reader.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.AxoHatcheryNetworks=factory();
})(globalThis,function(){
 const solanaNetwork='solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';
 const networks={
  robinhood:{name:'Robinhood',id:4663,host:'robinhoodchain.blockscout.com'},
  base:{name:'Base',id:8453,host:'basescan.org'},
  arc:{name:'Arc',id:5042,host:'arc-scan.org'},
  bsc:{name:'BNB Chain',id:56,host:'bscscan.com'},
  solana:{name:'Solana',id:null,host:'solscan.io'},
  ethereum:{name:'Ethereum',id:1,host:'etherscan.io'}
 };
 const keys=Object.keys(networks);
 const chainFor=id=>keys.find(k=>networks[k].id!==null&&String(networks[k].id)===String(id))||null;
 function resolve(row,fallback=null){
  const chain=row?.chain,chainId=row?.chainId;
  if(chainId==null&&chain==null)return fallback;
  if(chain!=null&&!Object.hasOwn(networks,chain))return null;
  if(chainId==null)return chain;
  const name=chainFor(chainId);
  return chain&&name!==chain?null:name;
 }
 const base58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
 function mint(a){
  if(typeof a!=='string'||a.length<32||a.length>44)return false;
  let value=0n;
  for(const char of a){
   const digit=base58.indexOf(char);
   if(digit<0)return false;
   value=value*58n+BigInt(digit);
  }
  const bytes=value===0n?0:Math.ceil(value.toString(2).length/8);
  return bytes+(a.match(/^1*/)?.[0].length||0)===32;
 }
 function exact(chain,value){
  if(!Object.hasOwn(networks,chain)||typeof value!=='string')return null;
  if(chain==='solana')return mint(value)?{chain,address:value}:null;
  if(!/^0x[0-9a-f]{40}$/i.test(value))return null;
  return {chain,address:value.toLowerCase()};
 }
 function reference(input,selected=''){
  const value=String(input??'').trim();
  if(!value||value.length>500)throw Error('Enter one token address or explorer link.');
  if(selected&&!Object.hasOwn(networks,selected))throw Error('Choose a supported network.');
  let chain=selected,a=value;
  const bound=/^eip155:(\d+):(0x[0-9a-f]{40})$/i.exec(value);
  if(value.startsWith(solanaNetwork+':')){chain='solana';a=value.slice(solanaNetwork.length+1);}
  else if(bound){chain=chainFor(bound[1]);a=bound[2];}
  else if(/^https:\/\//i.test(value)){
   const u=new URL(value),match=/^\/(?:address|token|account)\/([a-z0-9]+)\/?$/i.exec(u.pathname);
   chain=u.hostname==='explorer.solana.com'?'solana':keys.find(k=>networks[k].host===u.hostname);
   if(chain==='solana'&&(u.search||u.hash))throw Error('Use a mainnet Solana mint or unqualified mainnet explorer link.');
   if(!chain||!match||u.port||u.username||u.password)throw Error('Use an exact mainnet token or contract link.');
   a=match[1];
  }else if(!selected&&mint(a))chain='solana';
  if(!chain)throw Error('Choose the network for this contract.');
  if(selected&&chain!==selected)throw Error('The address and selected network disagree.');
  const project=exact(chain,a);
  if(!project)throw Error(chain==='solana'?'Enter an exact Solana mint.':'Enter an exact EVM token address.');
  return project;
 }
 function handoff(project,solanaEnabled=false){
  const p=exact(project?.chain,project?.address);
  if(!p||p.chain==='solana'&&solanaEnabled!==true)return null;
  const bound=(p.chain==='solana'?solanaNetwork:'eip155:'+networks[p.chain].id)+':'+p.address;
  return 'https://axo.pet/hatchery?'+new URLSearchParams({view:'quests',contract:bound})+'#quest-feed-contract';
 }
 function explorer(p){
  if(!exact(p?.chain,p?.address))return null;
  return 'https://'+networks[p.chain].host+(p.chain==='solana'?'/token/':'/address/')+p.address;
 }
 return {networks,keys,chainFor,resolve,exact,reference,handoff,explorer,solanaNetwork};
});
