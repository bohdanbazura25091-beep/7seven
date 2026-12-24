const C='7test-v120';
const F=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png','html2canvas.min.js','brand-logo.png','brand-logo-doc.png','lightlines.js','catalog.json','three.min.js','room3d.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('7test')).map(x=>caches.delete(x)))));self.clients.claim()});
/* Спершу інтернет, щоб версія була свіжа. Але якщо файл не прийшов ПОВНІСТЮ за 3 с — відкриваємо збережену копію, а свіжа докачується на наступний раз */
const T=3000;
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||/script\.google\.com|googleusercontent\.com|supabase\.co/.test(e.request.url))return;
 const u=new URL(e.request.url),same=u.origin===location.origin;if(same&&/\/sw\.js$/.test(u.pathname))return;
 const find=()=>caches.match(e.request,{ignoreSearch:true});
 const net=(async()=>{const r=await(same?fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}):fetch(e.request));
  if(same&&e.request.mode==='navigate'&&r.redirected)return Response.redirect(r.url,302);
  if(r.ok){const cp=r.clone();if(same)await r.clone().arrayBuffer();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{}))}return r})()
  .catch(()=>find().then(r=>r||caches.match('index.html')));
 const late=new Promise(z=>setTimeout(z,T)).then(find).then(r=>r||net);
 e.waitUntil(net.catch(()=>{}));e.respondWith(Promise.race([net,late]))});
