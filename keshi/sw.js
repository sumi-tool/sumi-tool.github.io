// ケシモジ：オフラインでも開けるようにする（文章・音声はどこにも送らない）
// あわせて、文字起こしを複数のCPUで速く動かせるように、ページに必要な設定（ヘッダー）をつける
const C='keshimoji-v17';
const FILES=['./','index.html','stt.js','manifest.webmanifest','icon.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
// 古いアプリの保存だけ消す（文字起こしの部品 transformers-cache は消さない）
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('keshimoji-')&&k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
const iso=r=>{if(!r||r.status===0)return r;const h=new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','credentialless');
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const req=e.request.mode==='navigate'?'index.html':e.request;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return iso(r)}).catch(()=>caches.match(req).then(iso)));
});
