// 저장해 둔 화면을 먼저 보여 주고, 뒤에서 새 버전을 받아 다음에 열 때 쓴다
const C = 'simbang-card-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'fonts/PretendardVariable.woff2', 'vendor/firebase.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), key = u.origin + u.pathname, hit = await c.match(key);
    if (hit && u.pathname.includes('/fonts/')) return hit;
    const net = fetch(key, { cache: 'no-cache' }).then(r => { if (r.ok) return c.put(key, r.clone()).then(() => r); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return hit;
  })());
});
