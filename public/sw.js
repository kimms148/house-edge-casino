// 하우스 엣지 서비스 워커: 앱 설치 + 오프라인 시 마지막으로 받은 화면 표시
// 페이지는 항상 네트워크를 먼저 시도해 최신 버전을 받고, 실패할 때만 캐시를 쓴다.
// 화면(HTML)은 항상 서버에서 새로 받으므로, 배포하면 설치한 앱에도 바로 반영된다.
const CACHE = 'house-edge-v3';
const SHELL = ['/', '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || ['/ws', '/healthz', '/version', '/sw.js'].includes(url.pathname)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(res => {
      const key = url.pathname.startsWith('/notify') ? '/notify' : '/'; const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy));
      return res;
    }).catch(() => caches.match(url.pathname.startsWith('/notify') ? '/notify' : '/')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});

// 관리자 알리미: 서버가 보낸 웹 푸시를 알림으로 띄운다
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: '하우스 엣지', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '하우스 엣지 알리미', {
    body: d.body || '', tag: d.tag || 'he', renotify: true, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: d.url || '/notify' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const target = (e.notification.data && e.notification.data.url) || '/notify';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (new URL(c.url).pathname.startsWith(target) && 'focus' in c) return c.focus();
    return self.clients.openWindow(target);
  }));
});
