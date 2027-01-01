export function raidHub({button,esc,icon,date,number,networks}){
  const kpi=(title,v,sub='')=>`<div><small>${title}</small><strong>${number(v)}</strong>${sub?`<span>${sub}</span>`:''}</div>`;
  const roomLink=(p,tab,item='')=>'/raids/?'+esc(String(new URLSearchParams({raidTab:tab,communityId:p.id,...(item?{activity:item}:{})})));
  const art=(p,key)=>'/api/raids/projects/art/'+encodeURIComponent(p.id)+'/'+key+'?v='+encodeURIComponent(p.brand.updatedAt);
  const mark=p=>p.brand?.logo?`<img class="rhLogo" alt="" src="${art(p,'logo')}">`:`<span aria-hidden="true" class="rhLogo">${esc(p.symbol.slice(0,2).toUpperCase())}</span>`;
  const heading=p=>`<div class="rhName">${mark(p)}<div><small>${esc(networks[p.chain])} · ${esc(p.symbol)}</small><h3>${esc(p.name)}</h3></div></div>`;
  const status=p=>p.managed&&p.lock?.unlockAt<=Date.now()?'Expired':p.paused?'Paused':p.managed?'Manage':'Open';
  function card(p){
   return `<button type="button" class="rhCard" data-room="${esc(p.id)}">${heading(p)}
    <div><span>${number(p.activity?.posts)} posts · 7d</span><b>${status(p)} ${icon('arrow')}</b></div></button>`;
  }
  function pilot(v){
   const status=!v?'Checking AXO…':v.paused?'Paused':!v.enabled?'Offline':v.ready?'Checks passed':'Checks unavailable';
   return `<section class="rhPilot">
    <img alt="" src="/raids/rally.webp"><div class="rhLines"></div>
    <div class="rhPilotInside">
     <small><i class="rhDot ${v?.ready?'ok':''}"></i> AXO community pilot · ${status}</small>
     <h3>AXO<span>_</span> home room</h3>
     <p>${v?.ready?`${number(v.liveRaids)} active raids　·　${number(v.liveHunts)} live Fox Hunts`:'Explore the original AXO room and Fox Hunts.'}</p>
     <div class="row"><a class="btn primary" href="/raids/?raidTab=raid">${icon('horn')} Open AXO room</a><a class="btn rhClear" href="/raids/?raidTab=hunt">Fox Hunt ${icon('arrow')}</a><a href="/raids/?projectRaid=pilot" class="btn rhClear">Admin test</a></div>
     <details><summary>Connection checks</summary><p>Telegram admin · ${esc(v?.telegram||'unconfirmed')}　/　AXO token · ${esc(v?.token||'unconfirmed')}</p>
      <p>${v?.checkedAt?date(v.checkedAt)+' · ':''}Read only. Message delivery requires a separate test.</p></details>
    </div>
   </section>`;
  }
 function directory(data,pilotData,draft,missing){
   const t=data.totals||{},rows=[...data.projects].sort((a,b)=>Number(b.managed)-Number(a.managed)||Number(a.paused)-Number(b.paused)||(b.activity?.posts||0)-(a.activity?.posts||0));
   return `<div class="rhDirectory">
    ${missing?'<p class="amber">That project isn’t currently listed. Check your invite or choose another community.</p>':''}
    <div class="rhLead">${pilot(pilotData)}
     <section class="rhStats box"><div class="between"><h3>Project network</h3>${button('refresh','Refresh projects','clock','small')}</div>
      <div class="rhKpis">${kpi('Active communities',t.active)}${kpi('AXO in registered locks',t.locked)}
      ${kpi('Confirmed posts · 7d',t.posts)}${kpi('Contributors · 7d',t.contributors)}</div>
      <details><summary>How totals work</summary><p>Registered project rooms only. Paused rooms count toward locked AXO until expiry. Amounts reflect each lock’s last verification. Each contributor counts once per room.${t.oldestCheck?' Oldest lock check · '+date(t.oldestCheck):''}</p></details>
     </section>
    </div>
    <div class="rhListHead"><h3>Communities <small>${rows.length}</small></h3>
     ${rows.length?`<input type="search" data-room-search placeholder="Find a project or token" aria-label="Find a project or token" maxlength="80">`:''}
    </div>
    ${rows.length?`<div class="rhCards">${rows.map(card).join('')}</div><p data-no-match hidden>No matching projects.</p>`:
    `<div class="rhBlank"><div><h3>${data.enabled?'No projects listed yet':'Project raids are offline'}</h3>
    <p>${data.enabled?'Set up a Telegram room for your holders. Check the token, bot and posting rules before locking '+number(data.lock?.amount)+' AXO for 30 days.':'Registration is offline. Wait to lock AXO.'}</p></div>
    </div>`}
   </div>`;
 }
 function banner(p){
   const a=p.activity||{},count=(val,name)=>number(val)+' '+name+(val===1?'':'s');
   return `<section class="rhBanner">${p.brand?.banner?`<img src="${art(p,'banner')}" alt="">`:''}
    <div class="rhLines"></div><div class="rhCover">${heading(p)}
    ${p.brand?.tagline?`<p>${esc(p.brand.tagline)}</p>`:''}
    <div class="rhCounts"><span>${count(a.posts,'post')} · 7d</span><span>${count(a.contributors,'contributor')} · 7d</span><span>${count(a.events,'event')}</span><span>${count(a.polls,'poll')}</span></div></div>
   </section>`;
 }
 function management(p,diag,edit){
   const delta=p.lock.unlockAt-Date.now(),days=Math.ceil(delta/86400000);
   const term=delta<=0?'Expired':delta<86400000?'Under 24h left':days+' days left';
   const stats=p.stats;
   const reminder=days<=7&&delta>0?'<p class="rhWarning">Renew soon to keep sharing. Extend the original lock in GemPad, then recheck it here.</p>':'';
   const result=(label,val)=>`<li><b>${label}</b><span class="${val===true?'rhOk':'amber'}">${val===true?'Verified':esc(val||'Unavailable')}</span></li>`;
   return `<section class="rhManage">
    <div class="rhLock"><b>${icon('lock')} ${number(p.lock.amount)} AXO</b><span class="${days<=7?'amber':''}">${term}</span></div>
    ${reminder}
    ${edit?`<div class="row">${button('diagnostics','Check connections','check','small')}${delta>0?button('renew','Recheck extended lock','clock','small'):''}<a class="inline" href="https://gempad.app/locks" target="_blank" rel="noopener noreferrer">Manage on GemPad ↗</a></div>
    ${diag?`<div class="rhCheck"><ul>${result('Telegram + bot admin',diag.telegram)}${result('Token',diag.token)}${result('GemPad lock',diag.gem)}</ul>
     <small>${date(diag.checkedAt)} · No message sent</small>
     ${diag.unlockAt>p.lock.unlockAt?'<p>New unlock date detected. Recheck the extended lock to update access.</p>':''}</div>`:''}`:'<p>Link your Telegram admin account to run connection checks.</p>'}
    ${stats?`<div class="rhKpis">${kpi('Eligible · 7d',stats.eligible,'of '+number(stats.reviewed)+' members checked')}${kpi('Unconfirmed · 7d',stats.uncertain,'Check your Telegram chat')}</div>`:''}
    ${edit&&delta>0?`<details class="rhCustomize"><summary>Customize public room</summary>
     <form data-project-form="brand" class="rhBrand">
      <label>Tagline<input name="tagline" maxlength="96" placeholder="What brings your community together?" value="${esc(p.brand?.tagline||'')}"></label>
      ${['logo','banner'].map(k=>`<label>${k==='logo'?'Logo · square':'Banner · 3:1'}<input type="file" name="${k}" accept="image/png,image/jpeg,image/webp"><img data-look="${k}" alt="Preview" hidden></label>${p.brand?.[k]?`<label class="rhRemove"><input type="checkbox" name="remove-${k}"> Remove ${k}</label>`:''}`).join('')}
      <small>Images are cropped to fit. You can change them at any time.</small><button type="submit" class="primary">Save public room</button>
     </form></details>`:''}
   </section>`;
 }
 function board(p,s){
   const links=`<div class="row"><a class="btn small" href="${roomLink(p,'events')}">Events ${icon('arrow')}</a><a class="btn small" href="${roomLink(p,'polls')}">Polls ${icon('arrow')}</a></div>`;
   if(!s)return `<div class="rhBlank"><p>Verify access to see contributor rankings, upcoming events and open polls.</p>${links}</div>`;
   const max=Math.max(...s.daily,1);
   const events=s.upcoming.map(a=>`<a class="rhEvent" href="${roomLink(p,a.kind==='poll'?'polls':'events',a.id)}">
     <small>${a.kind==='poll'?'Vote by':'Event'} · ${date(a.when)}</small><b>${esc(a.title)} ${icon('arrow')}</b>
     <span>${number(a.count)} ${a.kind==='poll'?'votes':'attending'}</span></a>`).join('');
   return `<div class="rhBoards">
    <section class="box"><h3>Confirmed posts</h3><div class="rhPlot" aria-label="Posts per 24 hours, oldest first">${s.daily.map((n,i)=>`<div><b>${number(n)}</b><i style="height:${Math.round(52*n/max)}px"></i><small>${i===6?'24h':'−'+(6-i)+'d'}</small></div>`).join('')}</div>
    <p>Last 7 days · ${date(s.asOf)}</p></section>
    <section class="box"><h3>Top contributors</h3>
     <ol class="rhRanks">${s.leaders.map(r=>`<li><span>${r.me?'You · ':''}${esc(r.alias)}</span><b>${number(r.count)}</b></li>`).join('')}</ol>
     <p>${!s.leaders.length?'No confirmed posts yet.':(s.mine>5?'Your rank · '+s.mine+'　':'')+'Confirmed posts · 7d'}</p></section>
    <section class="box"><h3>Happening here</h3>${events?`<div class="rhUpcoming">${events}</div>`:'<p>No open polls or upcoming events.</p>'}${links}</section>
   </div>`;
 }
 return {directory,banner,management,board,pilot};
}

// Some canvas encoders add their own color profile or device metadata.
// The bitmap has already been drawn in sRGB. Keep only the JPEG scan and tables.
function stripMetadata(image){
 const bytes=atob(image.slice(image.indexOf(',')+1)),byte=i=>bytes.charCodeAt(i);
 let out=bytes.slice(0,2);
 for(let i=2;i+4<bytes.length&&byte(i)===255;){
  const marker=byte(i+1),len=byte(i+2)*256+byte(i+3);
  if(marker===218)return 'data:image/jpeg;base64,'+btoa(out+bytes.slice(i));
  if(len<2)break;
  if(marker<225||marker>239&&marker!==254)out+=bytes.slice(i,i+2+len);
  i+=2+len;
 }
 throw Error('Try a different image.');
}
export async function roomPhoto(file,key){
  if(!file?.size)return;
  if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP under 8 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>null);
  if(!bitmap)throw Error('Could not read the image. Choose a different file.');
  try{
   const logo=key==='logo',canvas=document.createElement('canvas');
   const w=canvas.width=logo?192:960,h=canvas.height=logo?192:320;
   const scale=Math.max(w/bitmap.width,h/bitmap.height);
   const cx=canvas.getContext('2d',{alpha:false});
   cx.fillStyle='#241728';cx.fillRect(0,0,w,h);
   cx.drawImage(bitmap,(w-bitmap.width*scale)/2,(h-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);
   for(const q of [.9,.78,.62,.48,.32]){
    const image=canvas.toDataURL('image/jpeg',q);
    if(image.startsWith('data:image/jpeg;')&&image.length<(logo?43690:174760))return stripMetadata(image);
   }
   throw Error('Try a less detailed image.');
  }finally{bitmap.close();}
 }
