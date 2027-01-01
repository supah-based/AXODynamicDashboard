/* Shared AXO product navigation. Serve this file unchanged on both hosts.
   OS uses the public Streams origin. The other products stay local. */
(()=>{
 'use strict';
 if(customElements.get('axo-products'))return;
 const products=[
  ['os','OS','axoOS','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
  ['streams','Streams','backStreams','M3 17h3V6H3z M11 21h3V3h-3z M19 15h3V8h-3z'],
  ['arena','Arena','axoPlay','M7 6h10c2 0 3 2 4 6l1 5q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-5q1-6 4-6ZM6 11h4m-2-2v4m7-2v.1m2-2v.1'],
  ['hatchery','Hatchery','axoHatchery','M19.5 14a7.5 7.5 0 0 1-15 0c0-5.8 4.4-12 7.5-12s7.5 6.2 7.5 12ZM8 14l3-3 2 3 2-2'],
  ['raids','Raids','axoRaids','M3 9h5l11-5v16L8 15H3z M6 15l2 6h4l-2-5 M8 9v6 M22 10v4']
 ];
 const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
 const markup=products.map(([key,label,id,path])=>
  `<a id="${id}" data-app="${key}" aria-label="AXO ${label}" title="AXO ${label}">${svg(path)}<span>${label}</span></a>`).join('');
 const template=document.createElement('template');
 template.innerHTML=`<style>
  :host{display:inline-flex;flex:none;vertical-align:middle;align-items:center;
   --size:var(--axo-product-size,38px);--gap:var(--axo-product-gap,6px);
   --fg:var(--axo-product-color,currentColor);--surface:var(--axo-product-bg,transparent);
   --edge:var(--axo-product-border,#9c8baf66);--accent:var(--axo-product-accent,#ff5c9f)}
  :host([active=os]){
   --axo-product-color:#2b1f35;--axo-product-bg:#fff;--axo-product-accent:#d10c58;
   --axo-product-border:#e5dbe6;--axo-product-menu:#fff;--axo-product-size:36px
  }
  @media(max-width:680px){:host([active=os]){--axo-product-size:31px}}
  @media(max-width:375px){:host([active=os]){--axo-product-size:28px}}
  *{box-sizing:border-box}
  nav{display:flex;gap:var(--gap);align-items:center}
  a,button{box-sizing:border-box;position:relative;display:grid;place-items:center;flex:none;
   font:600 12px/1.2 system-ui,sans-serif;letter-spacing:normal;color:var(--fg);
   padding:0;margin:0;text-decoration:none;background:var(--surface);
   border:1px solid var(--edge);border-radius:calc(var(--size)*.28);cursor:pointer;
   width:var(--size);height:var(--size);-webkit-tap-highlight-color:transparent;touch-action:manipulation}
  svg{display:block;width:min(19px,55%);aspect-ratio:1}
  a[aria-current],a:hover,button:hover,button:has(+ :popover-open){color:var(--accent);border-color:var(--accent);
   background:color-mix(in srgb,var(--accent) 12%,var(--surface))}
  a[aria-current]::after{content:'';position:absolute;bottom:2px;height:2px;width:25%;background:currentColor;border-radius:4px}
  :is(a,button):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  span,button,#picker:not(:popover-open){display:none}
  #picker{position:fixed;inset:auto;margin:0;padding:8px;gap:4px;grid-template-columns:repeat(5,minmax(0,1fr));
   width:min(calc(100vw - 20px),340px);border:1px solid var(--edge);border-radius:16px;
   background:var(--axo-product-menu,#201a2a);box-shadow:0 10px 24px #0004;color:inherit}
  #picker:popover-open{display:grid}
  #picker a{width:100%;height:62px;padding:8px 0;gap:6px;font-size:clamp(10px,3vw,11px)}
  #picker svg{width:19px}
  #picker span{display:block}
  #picker a:after{display:none}
  @media(max-width:680px){:host{--size:var(--axo-product-size,33px)}}
  @media (max-width:999px) and (orientation:landscape),(min-width:831px) and (max-width:999px){
   :host([fold=arena]) button{display:grid}:host([fold=arena]) nav{display:none}
  }
  @media(max-width:1050px){:host([fold=os]) button{display:grid}:host([fold=os]) nav{display:none}}
  @media(max-width:590px){:host([fold]) button{display:grid}:host([fold]) nav{display:none}}
 </style>
 <nav aria-label="AXO products">${markup}</nav>
 <button type="button" aria-label="Switch AXO product" title="AXO products" popovertarget="picker">${svg('M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5')}</button>
 <div popover="auto" role="navigation" aria-label="AXO products" id="picker"></div>`;
 function backToStreams(active){
  if(['arena','raids','hatchery'].includes(active)){
   try{
    const path=sessionStorage.getItem('axo-'+active+'-return');
    if(path?.startsWith('/?')){
     const from=new URL(path,location.origin);
     const query=new URLSearchParams({view:'compact-intel'});
     for(const k of ['stream','chain','section','id','address','pool','sniper'])
      if(from.searchParams.has(k))query.set(k,from.searchParams.get(k));
     return '/?'+query;
    }
   }catch{}
  }
  return '/?view=compact-intel';
 }
 customElements.define('axo-products',class extends HTMLElement{
  connectedCallback(){
   if(this.shadowRoot)return;
   const root=this.attachShadow({mode:'open'});
   root.append(template.content.cloneNode(true));
   const active=this.getAttribute('active');
   const origin=active==='os'?'https://streams.axo.vision':'';
   const links={os:'https://www.axo.vision/',streams:origin+backToStreams(active),arena:origin+'/arena/',raids:origin+'/raids/',hatchery:origin+'/hatchery/'};
   const picker=root.getElementById('picker');
   if(this.hasAttribute('fold')){
    picker.innerHTML=markup;
    for(const a of picker.children)a.removeAttribute('id');
    let width,height;
    const dismiss=()=>{
     if(picker.matches(':popover-open')&&(innerWidth!==width||innerHeight!==height))picker.hidePopover();
    };
    picker.addEventListener('beforetoggle',e=>{
     window.removeEventListener('resize',dismiss);
     if(e.newState!=='open')return;
     // Bind before the next frame. The async toggle event can follow a phone rotation.
     width=innerWidth;height=innerHeight;
     window.addEventListener('resize',dismiss);
     const r=this.getBoundingClientRect();
     picker.style.left=Math.max(10,Math.min(innerWidth-350,r.right-340))+'px';
     picker.style.top=Math.max(8,Math.min(innerHeight-92,r.bottom+10))+'px';
    });
   }
   for(const a of root.querySelectorAll('a')){
    const key=a.dataset.app;
    a.href=links[key];
    if(key===active)a.setAttribute('aria-current','page');
    a.addEventListener('click',e=>{
     if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
     if(!['arena','raids','hatchery'].includes(key))return;
     if(active==='streams'){
      const launch=key==='hatchery'?window.axoOpenHatchery:key==='raids'?window.axoOpenRaids:window.axoOpenArena;
      if(typeof launch==='function'){e.preventDefault();launch();}
     }else if(active!==key&&active!=='os'){
      // Keep the original stream when switching between tools.
      try{sessionStorage.setItem('axo-'+key+'-return',links.streams);}catch{}
     }
    });
   }
  }
 });
 // Opt-in hook for the separate AXO OS host. The site moves this header
 // into its navigation at startup. The element moves with it.
 if(document.currentScript?.hasAttribute('data-axo-os')){
  const mount=()=>{
   const controls=document.querySelector('[data-os-top]');
   if(!controls||controls.querySelector('axo-products'))return;
   // Preserve the OS feed inspector, wallet and menu on small phones.
   const compact=document.createElement('style');
   compact.textContent=`@media(min-width:781px) and (max-width:825px){
    [data-os-top]:has(axo-products){gap:7px!important}
   }
   @media(max-width:390px){
    [data-os-top]:has(axo-products) .os-brand b{display:none!important}
    [data-os-top]:has(axo-products) .os-brand svg{width:44px!important}
    [data-os-top]:has(axo-products){gap:3px!important}
   }`;
   document.head.append(compact);
   const switcher=document.createElement('axo-products');
   switcher.setAttribute('active','os');switcher.setAttribute('fold','os');
   const motion=controls.querySelector('[data-motion]');
   if(motion)motion.after(switcher);else controls.append(switcher);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
 }
})();
