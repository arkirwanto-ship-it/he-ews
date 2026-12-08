/* TAPAK SR BENGKULU Service Worker — app shell instan + aman untuk data API.
 * Naikkan VERSI setiap rilis frontend agar pengguna mendapat versi baru. */
const VERSI = 'heews-v1.5.0';
const SHELL = ['./', './index.html', './css/style.css', './js/config.js', './js/app.js', './js/views.js', './js/ekspor.js',
  './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './img/logo-kso.png', './img/tapak.svg', './icons/apple-180.png'];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', e => {
  // cache:'reload' → ambil langsung dari server, BUKAN dari cache HTTP browser (GitHub Pages max-age 10 menit)
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // 1) API Google Apps Script TIDAK PERNAH di-cache oleh SW (data & token sesi)
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com') || req.method !== 'GET') return;
  // 2) Pustaka CDN & font: cache-first (versi terkunci di URL)
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(VERSI).then(c => c.put(req, cp)); }
      return res;
    })));
    return;
  }
  // 3) App shell (same-origin): stale-while-revalidate → tampil instan, diperbarui di latar
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSI).then(c => c.match(req, { ignoreSearch: true }).then(cached => {
      const net = fetch(req, { cache: 'no-cache' }).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => cached);
      return cached || net;
    })));
  }
});
