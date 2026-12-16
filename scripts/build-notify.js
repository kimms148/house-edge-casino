// 관리자 알리미를 카지노와 다른 주소의 독립 사이트(notify-site/)로 만든다.
// 주소가 다르면 브라우저가 카지노 앱과 알리미 앱을 완전히 별개의 앱으로 본다.
// 사용: node scripts/build-notify.js   (HE_API 환경 변수로 카지노 서버 주소를 바꿀 수 있다)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'notify-site');
const API = process.env.HE_API || 'house-edge-casino.onrender.com';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });

let html = fs.readFileSync(path.join(root, 'public', 'notify.html'), 'utf8');
html = html.replace('<link rel="manifest" href="/notify.webmanifest">', '<link rel="manifest" href="/manifest.webmanifest">\n<script>window.HE_API=' + JSON.stringify(API) + ';</script>');
html = html.split('/notify-icons/').join('/icons/bell-');
fs.writeFileSync(path.join(out, 'index.html'), html);

const mf = JSON.parse(fs.readFileSync(path.join(root, 'public', 'notify.webmanifest'), 'utf8'));
Object.assign(mf, { id: '/', start_url: '/', scope: '/', related_applications: [{ platform: 'webapp', url: 'https://' + (process.env.NOTIFY_HOST || 'house-edge-notify.onrender.com') + '/manifest.webmanifest' }] });
mf.icons = mf.icons.map(i => ({ ...i, src: i.src.replace('/notify-icons/', '/icons/bell-') }));
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(mf, null, 2));

// 알리미 전용 종 아이콘 (scripts/make-notify-icons.js). 이름을 bell-* 로 바꿔 이미 설치된 앱도 새 아이콘을 받게 한다.
for (const f of fs.readdirSync(path.join(root, 'public', 'notify-icons'))) fs.copyFileSync(path.join(root, 'public', 'notify-icons', f), path.join(out, 'icons', 'bell-' + f));

fs.writeFileSync(path.join(out, 'sw.js'), `// 하우스 엣지 알리미 서비스 워커: 앱 설치 + 웹 푸시 알림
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
`);
console.log('notify-site/ built (API: ' + API + ')');
