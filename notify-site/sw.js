// 하우스 엣지 알리미 서비스 워커: 앱 설치 + 웹 푸시 알림
const CACHE = 'he-notify-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/', '/manifest.webmanifest', '/icons/bell-icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname === '/sw.js') return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req, { cache: 'no-store' }).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('/', c)); return res; }).catch(() => caches.match('/'))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '하우스 엣지 알리미', { body: d.body || '', tag: d.tag || 'he', renotify: true, icon: '/icons/bell-icon-192.png', badge: '/icons/bell-icon-192.png' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => { for (const c of list) if ('focus' in c) return c.focus(); return self.clients.openWindow('/'); }));
});
