// 入院加算アプリ：一度開いたら端末に保存して、次からすぐ開く（電波がなくても開ける）
// 新しい版は裏で取りに行き、次に開いたときに切りかわる
const CACHE='nyuin-v2';
const FILES=['./','index.html','manifest.webmanifest','icon-v2.png','icon-v2-192.png','icon-v2-512.png',
'fonts/mpr-500.woff2','fonts/mpr-700.woff2','fonts/mpr-800.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('nyuin-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(r,{ignoreSearch:true});
    const net=fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok)c.put(r,res.clone());return res}).catch(()=>hit);
    if(hit){e.waitUntil(net);return hit}
    return net;
  }));
});
