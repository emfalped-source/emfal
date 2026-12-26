// Guarda o Operação SAEB no aparelho para treinar sem internet. Com rede, busca sempre a versão nova.
var CACHE = 'operacao-saeb-v1';
var CASCA = ['./', 'index.html', 'questoes.js', 'questoes-elevado.js', 'geradores.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CASCA); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('operacao-saeb-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0) return;
  e.respondWith(fetch(u.href, { cache: 'no-cache' }).then(function (r) {
    if (r.ok) { var c = r.clone(); caches.open(CACHE).then(function (k) { k.put(e.request, c); }); }
    return r;
  }).catch(function () { return caches.open(CACHE).then(function (k) { return k.match(e.request, { ignoreSearch: true }).then(function (r) { return r || k.match('index.html'); }); }); }));
});
