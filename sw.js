/* Bloom service worker. Pages you open are kept for offline use.
   index.html is always fetched fresh when you are online, so replacing the file on your host
   updates the app on the next open. Bump VERSION only if you ever change this file. */
const VERSION = 'bloom-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'bloom-192.png', 'bloom-512.png', 'bloom-maskable-512.png', 'bloom-apple-touch.png'];
const PRECACHE_CDN = ['https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js'];
const CDN = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all([...CORE.map(u => c.add(u).catch(() => {})), ...PRECACHE_CDN.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {}))])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), same = url.origin === self.location.origin;
  if (!same && !CDN.includes(url.hostname)) return; /* Google sign-in and Drive always go straight to the network */
  if (same && (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/exams.json') || url.pathname.endsWith('/'))) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; })
      .catch(() => caches.match(req).then(m => m || (req.mode === 'navigate' ? caches.match('index.html') || caches.match('./') : Response.error()))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
