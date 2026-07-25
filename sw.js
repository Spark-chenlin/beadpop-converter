// BeadPop service worker — offline support for a fully static app.
// Strategy: precache the app shell, then serve cache-first for our own
// assets (they're versioned by CACHE name) and network-first for nothing
// else — there is no backend. Bump CACHE on every release.
const CACHE = 'beadpop-v1';

const ASSETS = [
  './',
  './index.html',
  './css/main.css',
  './js/main.js',
  './js/state.js',
  './js/palette.js',
  './js/palettes.js',
  './js/engine.js',
  './js/convert.js',
  './js/render.js',
  './js/editor.js',
  './js/history.js',
  './js/legend.js',
  './js/guide.js',
  './js/export.js',
  './js/print.js',
  './js/project.js',
  './js/autosave.js',
  './js/mypalette.js',
  './js/ui.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // Individual failures shouldn't abort the whole install
      .then(c => Promise.allSettled(ASSETS.map(a => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // let fonts etc. hit the network

  e.respondWith(
    caches.match(req).then(hit => {
      if (hit) {
        // Refresh in the background so the next load gets updates
        fetch(req).then(res => {
          if (res && res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html')); // offline navigation fallback
    })
  );
});
