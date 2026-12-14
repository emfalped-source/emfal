// Guarda a casca do super app para abrir mais rápido. O Caderno de Notas também fica guardado,
// para o professor lançar notas sem internet (as notas ficam no aparelho e sobem quando a rede volta).
var CACHE = 'superapp-v12';
var CASCA = ['./', 'index.html', 'manifest.webmanifest', 'tema.css', 'icone-192.png?v=3', 'icone-512.png?v=3', 'caderno/', 'caderno/index.html', 'caderno/config.js?v=2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CASCA); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0) return;
  // rede primeiro (sempre a versão nova); sem internet, usa a cópia guardada
  e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    var c = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, c); }); return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
