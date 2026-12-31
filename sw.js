// Simple offline cache for static assets (PWA / mini-app friendly).
// Bump CACHE_NAME when releasing a new version.
const CACHE_NAME = 'durak-v1.0.4';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './vendor/phaser.min.js',
  './manifest.webmanifest',
  './src/main.js',
  './src/config.js',
  './src/game/cards.js',
  './src/game/engine.js',
  './src/game/ai.js',
  './src/scenes/BootScene.js',
  './src/scenes/MenuScene.js',
  './src/scenes/GameScene.js',
  './src/ui/storage.js',
  './src/ui/sfx.js',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache what we can; don't fail install if an optional asset is missing.
      await Promise.allSettled(APP_SHELL.map((url) => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Network-first for CDN (phaser), cache-first for own assets.
  const isOwn = url.origin === self.location.origin;
  if (isOwn) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match('./index.html')))
    );
  } else {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
  }
});

