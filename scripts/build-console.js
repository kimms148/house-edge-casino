// 관리자 콘솔 앱을 카지노와 다른 주소의 독립 사이트(console-site/)로 만든다.
// 화면은 카지노와 같은 public/app.html 을 쓰고, 카지노 서버(HE_API)에 웹소켓으로 붙는다.
// 주소와 아이콘이 다르므로 브라우저가 카지노 앱 · 알리미 앱과 별개의 앱으로 설치한다.
// 사용: node scripts/build-console.js   (HE_API 로 카지노 서버 주소, CONSOLE_HOST 로 이 사이트 주소를 바꿀 수 있다)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'console-site');
const API = process.env.HE_API || 'house-edge-casino.onrender.com';
const HOST = process.env.CONSOLE_HOST || 'house-edge-console.onrender.com';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });

const body = fs.readFileSync(path.join(root, 'public', 'app.html'), 'utf8').replace('<title>하우스 엣지</title>', '<title>하우스 엣지 콘솔</title>');
const head = '<!doctype html><html lang="ko"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0b1020">' +
  '<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">' +
  '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">' +
  '<meta name="apple-mobile-web-app-title" content="HE 콘솔"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' +
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}img{max-width:100%}[hidden]{display:none!important}</style>' +
  '<script>window.HE_CONSOLE=true;window.HE_API=' + JSON.stringify(API) + ';</script>' +
  '</head><body>';
fs.writeFileSync(path.join(out, 'index.html'), head + body + '</body></html>');

fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({
  id: '/', name: '하우스 엣지 관리자 콘솔', short_name: 'HE 콘솔',
  description: '하우스 엣지 모의 카지노 관리자 전용 콘솔', lang: 'ko',
  start_url: '/', scope: '/', display: 'standalone', orientation: 'any',
  background_color: '#0b1020', theme_color: '#0b1020', categories: ['education', 'productivity'],
  related_applications: [{ platform: 'webapp', url: 'https://' + HOST + '/manifest.webmanifest' }],
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2));

// 방패 아이콘 (scripts/make-console-icons.js)
for (const f of fs.readdirSync(path.join(root, 'public', 'console-icons'))) fs.copyFileSync(path.join(root, 'public', 'console-icons', f), path.join(out, 'icons', f));
fs.copyFileSync(path.join(root, 'public', 'console-icons', 'favicon-32.png'), path.join(out, 'favicon.ico'));

fs.writeFileSync(path.join(out, 'sw.js'), `// 하우스 엣지 관리자 콘솔 서비스 워커: 앱 설치 + 오프라인 시 마지막 화면
const CACHE = 'he-console-v1';
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/', '/manifest.webmanifest', '/icons/icon-192.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname === '/sw.js') return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req, { cache: 'no-store' }).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('/', c)); return res; }).catch(() => caches.match('/'))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
`);
console.log('console-site/ built (API: ' + API + ')');
