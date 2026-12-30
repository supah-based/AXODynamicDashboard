const tools=[
 ['new','Project setup','plus','register lock telegram bot'],
 ['projects','Find my project','team','browse directory holders'],
 ['studio','X Studio','x','publish drafts'],
 ['hunt','Fox Hunt','fox','hunt'],
 ['raid','AXO room','horn','raids'],
 ['events','Community events','events','calendar'],
 ['polls','Holder polls','recap','vote'],
 ['packt','PACKT','packt','partner groups']
];
const chains={robinhood:'Robinhood',base:'Base',bsc:'BNB Chain',ethereum:'Ethereum',arc:'Arc'};
let sequence=0;
const normalize=value=>String(value??'').trim().toLowerCase().replace(/^\$/,'');

// Search only the directory already supplied to the home view.
function suggestions(projects,text){
 const commands=text.trim().startsWith('/');
 const query=normalize(commands?text.trim().slice(1):text);
 const actions=tools.filter(([,label,,keywords])=>normalize(label+' '+keywords).includes(query))
  .map(([route,label,glyph])=>({route,label,glyph}));
 if(commands||!query)return actions;
 const matches=[];
 for(const p of projects){
  if(!p?.id||!p.name)continue;
  const symbol=normalize(p.symbol),name=normalize(p.name),token=normalize(p.token);
  const fields=[name,symbol,token];
  if(!fields.some(value=>value.includes(query)))continue;
  const rank=fields.includes(query)?0:fields.some(value=>value.startsWith(query))?1:2;
  const address=token.length>14?token.slice(0,6)+'…'+token.slice(-4):token;
  const detail=[p.symbol,chains[p.chain]||p.chain,address,p.paused?'Paused':''].filter(Boolean).join(' · ');
  matches.push({rank,route:'projects',id:p.id,label:p.name,detail,glyph:'tg'});
 }
 return matches.sort((a,b)=>a.rank-b.rank).concat(actions);
}

export function mountFinder({host,projects=[],visit,icon,esc,signal}){
 const lifetime=new AbortController(),on={signal:lifetime.signal};
 const id='arf-list-'+(++sequence);
 host.classList.add('arf');
 host.innerHTML=`<div class="arfBar">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 5 7 7-7 7m9 0h7"/></svg>
  <input role="combobox" aria-label="Find a project by name, ticker or contract, or search Raids tools" aria-controls="${id}" aria-autocomplete="list" aria-expanded="false" placeholder="Find a project or type /" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="off" enterkeyhint="search" maxlength="120">
  <button type="button" class="arfGo" aria-label="Show suggestions" aria-controls="${id}">${icon('arrow')}</button>
 </div>
 <div class="arfPanel" hidden><div id="${id}" role="listbox" aria-label="Projects and tools"></div>
 <div class="arfNone" hidden>No matches. Try a ticker, contract or / for tools.</div></div>
 <span class="arfStatus" role="status"></span>`;
 const input=host.querySelector('input'),go=host.querySelector('.arfGo');
 const panel=host.querySelector('.arfPanel'),list=panel.firstElementChild,empty=panel.lastElementChild;
 const status=host.querySelector('.arfStatus');
 let options=[],active=-1;
 function fit(){
  if(!panel.hidden){
   const room=host.getBoundingClientRect().top-(window.visualViewport?.offsetTop||0)-18;
   panel.style.maxHeight=Math.max(96,Math.floor(room))+'px';
  }
 }
 function close(){
  panel.hidden=true;
  input.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant');
  go.setAttribute('aria-label','Show suggestions');
  status.textContent='';
  active=-1;
 }
 function draw(){
  options=suggestions(projects,input.value);
  active=-1;
  input.removeAttribute('aria-activedescendant');
  list.innerHTML=options.map(({route,label,detail,glyph},index)=>`<div role="option" aria-selected="false" id="${id}-${index}" data-route="${route}" data-index="${index}">
   ${icon(glyph)}<span>${esc(label)}${detail?' <small>'+esc(detail)+'</small>':''}</span>${icon('arrow')}
  </div>`).join('');
  empty.hidden=options.length>0;
  panel.hidden=false;
  fit();
  list.scrollTop=0;
  input.setAttribute('aria-expanded','true');
  go.setAttribute('aria-label',options.length===1?'Open '+options[0].label:'Select a suggestion');
  status.textContent=options.length?options.length+' suggestion'+(options.length===1?'':'s')+'. Use arrow keys and Enter.':empty.textContent;
 }
 function highlight(index){
  if(!options.length)return;
  list.children[active]?.setAttribute('aria-selected','false');
  active=(index+options.length)%options.length;
  const item=list.children[active];
  item.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant',item.id);
  go.setAttribute('aria-label','Open '+options[active].label);
  // Only scroll the list. Moving the page would shift the input under the dock.
  const row=item.getBoundingClientRect(),box=list.getBoundingClientRect();
  if(row.top<box.top)list.scrollTop+=row.top-box.top;
  else if(row.bottom>box.bottom)list.scrollTop+=row.bottom-box.bottom;
 }
 function choose(index){
  const item=options[index];
  if(!item||panel.hidden)return;
  close();
  if(item.id)visit(item.route,item.id);
  else visit(item.route);
 }
 function confirm(){
  const wasOpen=!panel.hidden;
  input.focus({preventScroll:true});
  if(!wasOpen){if(panel.hidden)draw();return;}
  if(active>=0)choose(active);
  else if(options.length===1)choose(0);
  else highlight(0);
 }
 input.addEventListener('focus',()=>{if(panel.hidden)draw();},on);
 input.addEventListener('click',()=>{if(panel.hidden)draw();},on);
 input.addEventListener('input',draw,on);
 host.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();close();return;}
  if(e.target!==input)return;
  if(e.key==='Enter'){e.preventDefault();if(!e.repeat)confirm();return;}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  e.preventDefault();
  if(panel.hidden)draw();
  highlight(e.key==='ArrowDown'?active+1:active<0?options.length-1:active-1);
 },on);
 go.addEventListener('mousedown',e=>e.preventDefault(),on);
 go.addEventListener('click',confirm,on);
 list.addEventListener('mousedown',e=>e.preventDefault(),on);
 list.addEventListener('click',e=>{
  const item=e.target.closest('[role=option]');
  if(item)choose(Number(item.dataset.index));
 },on);
 host.addEventListener('focusout',e=>{if(!host.contains(e.relatedTarget))close();},on);
 host.ownerDocument.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!e.composedPath().includes(host))close();
 },{...on,capture:true});
 window.addEventListener('resize',fit,on);
 window.addEventListener('scroll',fit,{...on,passive:true});
 window.visualViewport?.addEventListener('resize',fit,on);
 window.visualViewport?.addEventListener('scroll',fit,on);
 function dispose(){
  if(lifetime.signal.aborted)return;
  lifetime.abort();
  signal?.removeEventListener('abort',dispose);
  host.replaceChildren();
  host.classList.remove('arf');
 }
 if(signal?.aborted)dispose();
 else signal?.addEventListener('abort',dispose,{once:true});
 return dispose;
}
