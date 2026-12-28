const CACHE='omni-ads-v4-20261227';
const ASSETS=['./','./index.html','./model.js','./store.js','./app.js','./manifest.webmanifest','./logo-oficial.png','./fundo-oficial.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('omni-ads-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 if(u.pathname.endsWith('/config.js'))return; // always use the current deployed OAuth config; no stale fallback
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok&&(e.request.mode==='navigate'||ASSETS.some(a=>new URL(a,self.registration.scope).pathname===u.pathname))){const c=await caches.open(CACHE);await c.put(e.request,r.clone())}return r}).catch(async()=>await caches.match(e.request)|| (e.request.mode==='navigate'?await caches.match('./index.html'):null)||new Response('Sem conexão',{status:503})))});
