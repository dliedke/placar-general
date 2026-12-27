// Deixa o placar funcionar sem internet: busca a versão nova na rede e usa a cópia guardada se não houver.
// O GitHub Pages manda o navegador guardar tudo por 10 minutos. Por isso toda busca aqui confere com o
// servidor ('reload' e 'no-cache'): sem isso, a versão velha continua aparecendo depois de publicar.
// Ao publicar uma mudança, aumente VERSAO aqui e o ?v= dos arquivos no index.html: os testes conferem se batem.
const VERSAO = 17;
const CACHE = `placar-general-${VERSAO}`;
const ARQUIVOS = [
  './', 'index.html',
  ...['manifest.webmanifest', 'css/placar.css', 'js/tema.js', 'js/regras.js', 'js/perguntas.js', 'js/estado.js', 'js/voz.js', 'js/ouvido.js', 'js/app.js'].map((a) => `${a}?v=${VERSAO}`),
  'fontes/barlow-500.woff2', 'fontes/barlow-700.woff2', 'fontes/barlow-800.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const velhas = (await caches.keys()).filter((k) => k.startsWith('placar-general-') && k !== CACHE);
  await Promise.all(velhas.map((k) => caches.delete(k)));
  await self.clients.claim();
  if (!velhas.length) return;
  // Trocou de versão: recarrega o que está aberto. A partida está salva. Não espere aqui, porque a página
  // só carrega depois que esta ativação termina.
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate?.(c.url).catch(() => {});
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await cache.match('index.html'))) || Response.error();
    }
  })());
});
