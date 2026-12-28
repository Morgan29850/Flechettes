// Hors connexion : réseau d'abord, copie locale sinon.
const C = 'flechettes-15', F = ['./', 'index.html', 'engine.js', 'vision.js', 'app.js', 'robot.js', 'tournoi.js', 'tournoi-ui.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'barlow-500.woff2', 'barlow-600.woff2', 'barlow-700.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;      // jamais les scores en direct
  e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)).catch(() => {}); return r; }).catch(() => caches.match(e.request, {ignoreSearch:true})));
});
