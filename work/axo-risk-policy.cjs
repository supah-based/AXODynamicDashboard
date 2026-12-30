/* Source flags, not verdicts. Shared pure policy; never treats price/volume as rug proof. */
(function(root){
const eq=(a,b,c)=>typeof a==='string'&&typeof b==='string'&&(c==='solana'?a===b:a.toLowerCase()===b.toLowerCase());
function evaluate(p,d,now=Date.now()){
 const exact=d?.chain===p.chain&&eq(d.address,p.address,p.chain)&&d.source==='GoPlus',at=exact?d.receivedAt:null,fresh=exact&&d.status==='available'&&Number.isFinite(at)&&at>0&&at<=now&&now-at<=300000;
 const checks=exact&&Number.isFinite(at)&&at>0&&at<=now&&d.status==='available'?d.checks||[]:[],positive=checks.filter(c=>c.value==='1'),severe=positive.filter(c=>c.key==='is_honeypot'||p.chain==='solana'&&c.key==='non_transferable'),warnings=positive.filter(c=>!severe.includes(c));
 const required=p.chain==='solana'?['non_transferable','mintable','freezable']:['is_honeypot','cannot_sell_all','owner_change_balance'],missing=required.filter(k=>!checks.some(c=>c.key===k&&['0','1'].includes(c.value))),known=checks.some(c=>c.value==='0'||c.value==='1'),complete=missing.length===0,status=severe.length?'excluded':!fresh?'unknown':warnings.length?'warning':complete?'screened':'unknown';
 return {chain:p.chain,address:p.address,status,excluded:status==='excluded',fresh,stale:!!at&&!fresh,observedAt:at||null,source:exact?'GoPlus':null,sourceUrl:exact?d.sourceUrl:null,coverage:{known:checks.filter(c=>['0','1'].includes(c.value)).length,total:checks.length,criticalComplete:complete,missing},confidence:severe.length?'Explicit provider flag; not independently proven':known?'Provider observation; incomplete coverage':'Unknown',reasons:(severe.length?severe:warnings).map(c=>({key:c.key,label:c.label})),label:severe.length?(fresh?'Severe source flag':'Severe flag · dated'):!fresh?'Risk unknown':warnings.length?'Risk flags':complete?'Core checks observed':'Checks incomplete'};
}
function origin(p){const e=p.originEvidence;if(!e||e.chain!==p.chain||!eq(e.address,p.address,p.chain)||!Number.isFinite(e.observedAt)||e.observedAt<=0||e.observedAt>Date.now()||!/^https:\/\//.test(e.url||'')||!e.source)return {label:'Origin unverified'};return e.kind==='launchpad'&&e.name?{...e,label:e.name}:e.kind==='custom'&&e.deploymentVerified===true?{...e,label:'Custom contract'}:{label:'Origin unverified'}}
// This stricter research gate is separate from the existing discovery policy.
// Only subtract an exact pool account or a known sink, never a provider tag.
function sniper(p,d,now=Date.now()){
 const base=evaluate(p,d,now),sol=p.chain==='solana';
 const checks=new Map((d?.checks||[]).map(c=>[c.key,c.value]));
 const result={at:base.observedAt,source:base.source,share:null,largest:null,excludedAccounts:0,
  buyTax:null,sellTax:null,creatorShare:null,ownerShare:null};
 const verdict=(status,reason)=>({...result,status,reason});
 if(!base.source)return verdict('insufficient','No exact token security report');
 if(base.excluded)return verdict('rejected',base.label);
 if(!base.fresh)return verdict(base.observedAt?'stale':'insufficient','Current token screening required');
 const controls=d.controls||{};
 const hard=sol?['non_transferable','mintable','freezable','balance_mutable_authority']:
  ['is_honeypot','cannot_sell_all','owner_change_balance','is_blacklisted','hidden_owner','can_take_back_ownership'];
 if(hard.some(k=>checks.get(k)==='1')||controls.cannotBuy==='1'||controls.selfDestruct==='1')return verdict('rejected','Transfer, ownership or authority restriction');
 if(base.status==='warning'||['personalTax','cooldown','antiWhaleChanges','whitelist','externalCall','creatorHoneypot'].some(k=>controls[k]==='1'))
  return verdict('warning',base.reasons[0]?.label||'Additional transfer or tax controls');
 const req=hard.concat(sol?['closable','transfer_fee_upgradable','transfer_hook_upgradable']:
  ['is_proxy','is_mintable','transfer_pausable','slippage_modifiable']);
 if(req.some(k=>checks.get(k)!=='0'))return verdict('insufficient','Missing '+req.find(k=>checks.get(k)!=='0')+' check');
 if(!sol){
  if(d.verification!=='1')return verdict(d.verification==='0'?'warning':'insufficient','Source availability not verified');
  if(['cannotBuy','personalTax','selfDestruct'].some(k=>controls[k]!=='0'))return verdict('insufficient','Buy controls or privileged function checks missing');
  if(![d.buyTax,d.sellTax].every(n=>Number.isFinite(n)&&n>=0&&n<=1))return verdict('insufficient','Tax readings unavailable');
  result.buyTax=d.buyTax*100;result.sellTax=d.sellTax*100;
  if(Math.max(result.buyTax,result.sellTax)>2)return verdict('warning','Reported buy or sell tax exceeds 2%');
  result.creatorShare=controls.creatorShare??d.creator?.share??null;
  result.ownerShare=controls.ownerShare??null;
  if(result.creatorShare>.1||result.ownerShare>.1)return verdict('warning','Creator or owner holds more than 10%');
 }
 const holders=d.holders;
 if(!Array.isArray(holders)||!holders.length||d.concentration?.addresses!==holders.length||
    holders.some(h=>!Number.isFinite(h.share)||h.share<0||h.share>1))return verdict('insufficient','Holder shares unavailable');
 const counted=holders.filter(h=>!eq(h.address,p.pool||p.pair,p.chain)&&
  (sol||!/^0x0{36}(0000|dead)$/i.test(h.address)&&!controls.pools?.some(a=>eq(a,h.address,p.chain))));
 result.excludedAccounts=holders.length-counted.length;
 if(!counted.length)return verdict('insufficient','No holder sample beyond known pool or burn accounts');
 result.share=counted.reduce((sum,h)=>sum+h.share,0);
 result.largest=Math.max(...counted.map(h=>h.share));
 if(result.share>=.5||result.largest>=.2)return verdict('warning','Large reported holder concentration');
 return verdict('passed',sol?'Mint controls and holder sample screened':'Source, core controls, taxes and holder sample screened');
}
const api={evaluate,origin,eq,sniper};root.AxoRiskPolicy=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
