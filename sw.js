// Lar siden åpnes uten dekning. Kartbilder hentes fra mobilen når de er sett før.
const V='kjorevaer-1',F=['./','index.html','app.js','logikk.js','leaflet.js','leaflet.css'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if(u.hostname==='cache.kartverket.no')e.respondWith(caches.open('kart').then(async c=>await c.match(u.href)||fetch(u.href).then(r=>{if(r.ok)c.put(u.href,r.clone());return r})));
  else if(u.origin===location.origin)e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(V).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
