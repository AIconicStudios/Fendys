// Fendy's Lux service worker: makes the site installable and load fast/offline.
// Bump VERSION whenever you change the site files so customers get the update.
const VERSION = 'fl-v2';
const SHELL = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/api.js',
  'js/ui.js',
  'js/store.js',
  'js/config.js',
  'js/demo-data.js',
  'assets/logo.png',
  'assets/icons/icon-192.png',
  'fonts/playfair-display-latin-600-normal.woff2',
  'fonts/dm-sans-latin-400-normal.woff2',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;

  // Product photos from Supabase Storage: cache-first (they never change).
  if (url.pathname.includes('/storage/v1/object/public/')) {
    e.respondWith(
      caches.open(`${VERSION}-img`).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Everything else from other sites (database, Paystack) goes straight to the network.
  if (url.origin !== location.origin) return;

  // Own files: network first so updates show immediately, cache as offline fallback.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html'))),
  );
});
