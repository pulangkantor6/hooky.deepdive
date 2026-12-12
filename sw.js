// Service worker: cache-first untuk aset statis, network-first untuk HTML. Naikkan VERSION saat rilis.
const VERSION = 'hooky-v1.0.0';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/main.js', 'js/game.js', 'js/state.js', 'js/data.js', 'js/ui.js', 'js/audio.js', 'js/assets.js',
  'js/scene.js', 'js/models.js', 'js/entities.js',
  'js/vendor/three.module.js', 'js/vendor/three.core.js',
  'js/vendor/jsm/loaders/GLTFLoader.js', 'js/vendor/jsm/utils/BufferGeometryUtils.js', 'js/vendor/jsm/utils/SkeletonUtils.js',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isDoc = req.mode === 'navigate';
  e.respondWith(isDoc
    ? fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return r; }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
    : caches.match(req).then(hit => hit || fetch(req).then(r => {
        if (r.ok && r.headers.get('content-type') && !/text\/html/.test(r.headers.get('content-type'))) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
        return r;
      })));
});
