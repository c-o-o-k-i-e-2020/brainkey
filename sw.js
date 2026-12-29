/* 인터넷이 되면 항상 최신 화면을 받고, 안 되면 저장해 둔 화면을 열어요. */
const CACHE = 'brainkey-1';
const FILES = ['./', 'ui.js', 'bridge.js', 'style.css', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('brainkey-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = e.request.mode === 'navigate' ? './' : e.request;
    const net = fetch(e.request.mode === 'navigate' ? u.pathname : e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    net.catch(() => {});
    const slow = new Promise(f => setTimeout(f, 4000));
    const old = await c.match(key, { ignoreSearch: true });
    if (!old) return net;
    return Promise.race([net.catch(() => old), slow.then(() => old)]);
  })());
});

/* 폰 알림 */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { /* 내용 없는 알림 */ }
  e.waitUntil(self.registration.showNotification(d.title || 'BRAINKEY에 새 소식이 있어요', { body: d.body || '앱을 열어 확인해 주세요.', icon: 'icon-192.png', lang: 'ko' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
