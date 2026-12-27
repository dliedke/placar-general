// Deixa o placar funcionar sem internet: busca a versão nova na rede e usa a cópia guardada se não houver.
const CACHE = 'placar-general-1';
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/placar.css', 'js/regras.js', 'js/estado.js', 'js/voz.js', 'js/app.js',
  'fontes/barlow-500.woff2', 'fontes/barlow-700.woff2', 'fontes/barlow-800.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('placar-general-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await cache.match('index.html'))) || Response.error();
    }
  })());
});
