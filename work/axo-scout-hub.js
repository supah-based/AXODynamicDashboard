import './today-data.js';
import {esc,hero,markets,profile,feed,today,events,pulse} from './scout-views.js';

const first=()=>{try{return localStorage.getItem('axo-today-start')==='yes';}catch{return false;}};
const wallet=()=>typeof axoHolderMatches==='function'&&axoHolderMatches()?axoHolderAccess.wallet.toLowerCase():null;
async function request(path,signal,body,guest=false){
 const r=await fetch(path,{signal:AbortSignal.any([signal,AbortSignal.timeout(14000)]),cache:'no-store',
  credentials:guest?'omit':'same-origin',...(body?{method:'POST',headers:{'x-axo-request':'1','content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const d=await r.json();
 if(!r.ok)throw Error(d.error||'Try again shortly.');
 return d;
}
class ScoutHub extends HTMLElement{
 connectedCallback(){
  if(this.stop&&!this.stop.signal.aborted)return;
  const root=this.shadowRoot||this.attachShadow({mode:'open'});
  this.stop?.abort();
  this.stop=new AbortController();
  const {signal}=this.stop;
  const page=this.dataset.page,params=new URL(location.href).searchParams;
  const state={profile:page==='scout'?params.get('profile'):null,compose:params.get('compose')==='1',
   pickChain:params.get('pickChain'),pickAddress:params.get('pickAddress'),limit:8,filter:'',chain:'',edit:false};
  const find=s=>root.querySelector(s);
  root.innerHTML=`<link rel="stylesheet" href="/scout-hub.css"><div id="status" role="status"></div>
   <div id="body" aria-busy="true"><section>Loading ${page==='today'?'Today':page==='alpha'?'discoveries':'your profile'}…</section></div>
   <dialog aria-labelledby="confirmText"><form method="dialog"><h3 id="confirmText"></h3><div class="row"><button value="cancel" autofocus>Cancel</button><button value="confirm">Confirm</button></div></form></dialog>`;
  const body=find('#body'),status=find('#status'),modal=find('dialog');
  let view=null,owner=wallet(),rev=0,activity='',busy=false,market=null,lastSample=null,marketError='';
  const tell=(text,show=false)=>{
   status.textContent=text;
   if(text&&show)status.scrollIntoView({block:'nearest'});
  };
  const nav=(dest,q)=>window.axoDeskCommunity(dest,q);
  const confirm=(message,action)=>{
   find('#confirmText').textContent=message;
   modal.onclose=()=>{if(modal.returnValue==='confirm'&&!signal.aborted)void change(action);};
   modal.returnValue='cancel';modal.showModal();
  };
  const readMarket=()=>{
   const region=find('#markets');if(!region)return;
   const ticker=find('#pulse');
   if(ticker)ticker.innerHTML=pulse(window.axoDeskSnapshot?.()?.sample);
   try{
    market=window.AxoTodayData.read();
    region.innerHTML=markets(market,marketError);
   }catch{region.innerHTML='<section>Market data unavailable. <button data-page="markets">Open Markets</button></section>';}
  };
  this.updateMarket=(sample,error)=>{
   if(lastSample===sample&&error===marketError)return;
   lastSample=sample;marketError=error;
   readMarket();
  };
  function render(saved){
   const fields=new Map();
   for(const form of body.querySelectorAll('form[data-form]')){
    if(saved?.action===form.dataset.form&&saved?.post===form.dataset.post)continue;
    fields.set(form.dataset.post||form.dataset.form,new FormData(form));
   }
   const opened=[...root.querySelectorAll('details[open][data-discussion]')].map(e=>e.dataset.discussion);
   body.innerHTML=page==='scout'?profile(view,state):hero(page,view,first())+
    (page==='today'?today(view,activity):feed(view,state));
   for(const form of body.querySelectorAll('form[data-form]')){
    const draft=fields.get(form.dataset.post||form.dataset.form);
    if(!draft)continue;
    for(const input of form.elements)if(input.name){
     if(input.type==='checkbox')input.checked=draft.has(input.name);
     else if(draft.has(input.name))input.value=draft.get(input.name);
    }
   }
   for(const node of root.querySelectorAll('details[data-discussion]'))if(opened.includes(node.dataset.discussion))node.open=true;
   if(page==='today')readMarket();
  }
  async function agenda(ticket){
   const active=request('/api/raids/state',signal).then(r=>r.rooms||[]).catch(()=>[]);
   const calendar=[];
   if(owner){
    const projects=await request('/api/raids/projects',signal).catch(()=>null);
    if(projects?.enabled&&projects.linked&&projects.signed&&projects.owner===owner&&rev===ticket){
     const project=projects.projects.find(p=>p.managed&&!p.paused)||projects.projects.find(p=>!p.paused);
     if(project){
      const res=await request('/api/raids/projects/community/list',signal,{owner,id:project.id}).catch(()=>null);
      if(res?.items)calendar.push(...res.items.map(a=>({...a,projectId:project.id})));
     }
    }
   }
   const rooms=await active;
   if(ticket!==rev||signal.aborted)return;
   activity=events(rooms,calendar);
   if(find('#rounds'))find('#rounds').innerHTML=activity;
  }
  async function change(action){
   if(busy)return;
   if(action&&(!owner||owner!==view?.owner||owner!==wallet())){
    tell('Verify your current wallet before continuing.',true);return;
   }
   const ticket=++rev;
   busy=true;
   body.setAttribute('aria-busy','true');
   body.inert=true;
   try{
    const query=state.profile?'?profile='+encodeURIComponent(state.profile):'';
    const result=await request('/api/pet/community'+query,signal,action?{...action,owner}:null,!owner);
    if(ticket!==rev||signal.aborted||wallet()!==owner)return;
    if(result.owner!==owner){
     if(!result.owner&&owner)throw Error('Your session expired. Verify your wallet again.');
     throw Error('Wallet changed. Refresh to continue.');
    }
    view=result;
    if(action?.action==='profile')state.edit=false;
    if(action?.action==='publish'){state.compose=false;state.chain='';state.filter='';clearTarget();}
    const msg={profile:state.compose?'Profile saved. Review your discovery before publishing.':'Profile saved.',publish:'Discovery published. Tracking started.',withdraw:'Discovery withdrawn. Its results stay in your record.',note:'Research note added.','remove-note':'Note withdrawn.',report:'Reported and hidden from your view.'};
    render(action);
    tell(msg[action?.action]||'',!!action&&!action.post);
    if(action?.post)find('[data-entry="'+CSS.escape(action.post)+'"]')?.scrollIntoView({block:'nearest'});
    if(page==='today')void agenda(ticket);
   }catch(e){
    if(signal.aborted||ticket!==rev)return;
    tell(e.message||'Unable to load research.',true);
    if(!view){
     if(page==='today'){
      body.innerHTML=hero('today',null,first())+'<div id="markets" class="stack"></div>';
      readMarket();
     }else body.innerHTML='<section>Scout data unavailable. <button data-act="refresh">Retry</button> <button data-act="sign">Verify wallet</button></section>';
    }
   }finally{
    if(ticket===rev){busy=false;body.inert=false;body.setAttribute('aria-busy','false');}
   }
  }
  const clearTarget=()=>{
   const url=new URL(location.href);
   for(const key of ['compose','pickAddress','pickChain'])url.searchParams.delete(key);
   history.replaceState(history.state,'',url);
   state.pickAddress=state.pickChain=null;
  };
  const reset=()=>{
   if(owner===wallet())return;
   owner=wallet();++rev;busy=false;view=null;market=null;activity='';modal.close();tell('');
   state.edit=false;state.filter='';
   body.textContent='Refreshing account…';
   void change();
  };
  for(const name of ['axo:holder-access','axo:wallet-state','axo:account-changed'])window.addEventListener(name,reset,{signal});
  window.addEventListener('axo:personal-ready',readMarket,{signal});
  root.addEventListener('error',e=>{if(e.target.matches?.('img'))e.target.hidden=true;},{capture:true,signal});
  body.onchange=e=>{if(e.target.id==='chain'){state.chain=e.target.value;state.limit=8;render();}};
  body.onsubmit=e=>{
   e.preventDefault();
   const form=e.target,f=Object.fromEntries(new FormData(form)),action=form.dataset.form;
   if(action==='profile')f.public=f.public==='on';
   if(action==='note')f.post=form.dataset.post;
   void change({action,...f});
  };
  body.onclick=async e=>{
   const button=e.target.closest('button');
   if(!button||busy)return;
   const b=button.dataset;
   if(b.network)return axoGoStream({type:'chain',chain:b.network});
   if('profile'in b)return nav('scout',{profile:b.profile});
   if('page'in b){
    if(['watchlist','paper'].includes(b.page))return axoGoStream({type:b.page});
    if(b.page==='compose')return nav('alpha',{compose:true});
    if(['alpha','scout','today'].includes(b.page))return nav(b.page);
    return this.closest('[data-trading-desk]')?.querySelector('[data-desk-page="'+b.page+'"]')?.click();
   }
   if(b.market)return window.AxoTodayData.open(market[b.market][Number(b.index)]);
   if('filter'in b){state.filter=b.filter;state.limit=8;render();find('[data-filter="'+b.filter+'"]')?.focus({preventScroll:true});return;}
   switch(b.act){
    case 'refresh':
     if(page==='today')this.closest('[data-trading-desk]')?.querySelector('[data-desk-refresh]')?.click();
     return change();
    case 'pin':
     try{
      if(first())localStorage.removeItem('axo-today-start');else localStorage.setItem('axo-today-start','yes');
      button.setAttribute('aria-pressed',String(first()));
      button.lastChild.textContent=first()?'Home view':'Start here';
      tell(first()?'Today will open first in this browser.':'Your previous Home view is restored.');
     }catch{tell('Your browser blocked saving this preference.');}
     return;
    case 'sign': return axoHolderPanel();
    case 'copy':{
     const id=state.profile||view.mine?.id;
     const link=location.origin+'/?view=compact-intel&stream=home&room=scout&profile='+encodeURIComponent(id);
     try{await navigator.clipboard.writeText(link);tell('Public profile link copied.');}catch{tell(link);}
     return;
    }
    case 'edit':case 'compose':
     if(b.act==='edit')state.edit=true;else state.compose=true;
     render();find('form[data-form] :is(input,textarea,select)')?.focus({preventScroll:true});
     find('form[data-form]')?.scrollIntoView({block:'nearest'});return;
    case 'cancel':if(state.compose)clearTarget();state.compose=false;state.edit=false;break;
    case 'reset':state.chain=state.filter='';state.limit=8;break;
    case 'more':state.limit+=8;break;
    case 'report':case 'remove-note':case 'withdraw':
     return confirm(b.act==='report'?'Report and hide this contribution?':b.act==='withdraw'?'Withdraw this discovery? Results stay in the 90-day totals.':'Withdraw this note?',{action:b.act,post:b.post,note:b.note});
    default:return;
   }
   render();
  };
  void change();
 }
 disconnectedCallback(){queueMicrotask(()=>{if(!this.isConnected){this.stop?.abort();this.updateMarket=null;this.shadowRoot?.replaceChildren();}});}
}
if(!customElements.get('axo-scout-hub'))customElements.define('axo-scout-hub',ScoutHub);
