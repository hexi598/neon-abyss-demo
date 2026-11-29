const CACHE_NAME = 'pulse-undercity-v0.6';

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './src/main.js',
  './src/game.js',
  './src/hub.js',
  './src/dungeon.js',
  './src/enemies.js',
  './src/items.js',
  './src/renderer.js',
  './src/sprites.js',
  './src/particles.js',
  './src/audio.js',
  './src/assets.js',
  './src/constants.js',
  './src/storage.js',
  './src/touch.js',
  './src/pwa.js',
  './assets/bg-undercity.jpg',
  './assets/bg-boss.jpg',
  './assets/bg-hub.jpg',
  './assets/hero.png',
  './assets/boss.png',
  './assets/shield-knight.png',
  './assets/sniper.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static images/icons
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for HTML / CSS / JS so updates apply cleanly
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
