// No fetch interception or caching. Private details are only loaded in the signed app.
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('AXO Sentinel',{
  body:'A monitored setup changed. Open your private briefing to review it.',
  tag:'axo-sentinel',renotify:false
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  for(const tab of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
   const url=new URL(tab.url);
   if(url.origin===self.location.origin&&['/','/index.html'].includes(url.pathname)){
    tab.postMessage({type:'axo:sentinel'});await tab.focus();return;
   }
  }
  await self.clients.openWindow('/?view=compact-intel&sentinel=1');
 })());
});
