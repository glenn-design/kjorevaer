// Lar siden åpnes uten dekning. Kartbilder hentes fra mobilen når de er sett før.
const V='kjorevaer-15',F=['./','index.html','app.js','logikk.js','ulykker.js','alarm.js','vei.js','pause.js','grok.js','mik.js','steder.json','leaflet.js','leaflet.css','bilder.js','vekt.js','hendelser.js','engelsk.js','status.js','bilder/sno.jpg','bilder/sludd.jpg','bilder/fokk.jpg','bilder/is.jpg','bilder/take.jpg','bilder/regn.jpg','bilder/sol.jpg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('kjorevaer-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if(['cache.kartverket.no','tiles.maps.eox.at'].includes(u.hostname))e.respondWith(caches.open('kart').then(async c=>await c.match(u.href)||fetch(u.href).then(r=>{if(r.ok)c.put(u.href,r.clone());return r})));
  else if(u.origin===location.origin)e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(V).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
