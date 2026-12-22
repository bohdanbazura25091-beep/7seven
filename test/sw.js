const C='7test-v102';
const F=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png','html2canvas.min.js','brand-logo.png','brand-logo-doc.png','lightlines.js','catalog.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('7test')).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/script\.google\.com|googleusercontent\.com|supabase\.co/.test(e.request.url))return;
 const same=new URL(e.request.url).origin===location.origin;
 const net=same?fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}):fetch(e.request);
 e.respondWith(net.then(r=>{if(same&&e.request.mode==='navigate'&&r.redirected)return Response.redirect(r.url,302);if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
