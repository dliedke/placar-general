// Deixa o placar funcionar sem internet: busca a versão nova na rede e usa a cópia guardada se não houver.
// O GitHub Pages manda o navegador guardar tudo por 10 minutos. Por isso toda busca aqui confere com o
// servidor ('reload' e 'no-cache'): sem isso, a versão velha continua aparecendo depois de publicar.
// Ao publicar uma mudança, aumente VERSAO aqui e o ?v= dos arquivos no index.html, no frases.html e no dados.html: os testes conferem se batem.
const VERSAO = 70;
const CACHE = `placar-general-${VERSAO}`;
// O reconhecedor do microfone sem apito vem de fora e não muda. Fica em um cache à parte, para não baixar de novo a cada
// versão do placar. O mesmo endereço está no js/ouvido-local.js. O modelo, que é o arquivo grande, o próprio Vosk guarda.
const VOSK = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const CACHE_VOSK = 'placar-general-vosk-0.0.8';
const ARQUIVOS = [
  './', 'index.html', 'frases.html',
  ...['manifest.webmanifest', 'manifest-en.webmanifest', 'css/placar.css', 'js/idioma.js', 'js/tema.js', 'js/regras.js', 'js/gracas.js', 'js/gracas-en.js', 'js/perguntas.js', 'js/perguntas-en.js', 'js/estado.js', 'js/recordes.js', 'js/nuvem.js', 'js/voz.js', 'js/ouvido.js', 'js/vocabulario.js', 'js/vocabulario-en.js', 'js/ouvido-local.js', 'js/dados.js', 'js/sugestao.js', 'js/comentarios.js', 'js/ajudante.js', 'js/camera.js', 'js/festa.js', 'js/cartaz.js', 'js/google.js', 'js/app.js', 'js/frases.js'].map((a) => `${a}?v=${VERSAO}`),
  'fontes/barlow-500.woff2', 'fontes/barlow-700.woff2', 'fontes/barlow-800.woff2', 'fontes/shrikhand.woff2',
  'icones/icone.svg', 'icones/icone-192.png', 'icones/icone-512.png',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const velhas = (await caches.keys()).filter((k) => k.startsWith('placar-general-') && k !== CACHE && k !== CACHE_VOSK);
  await Promise.all(velhas.map((k) => caches.delete(k)));
  await self.clients.claim();
  if (!velhas.length) return;
  // Trocou de versão: recarrega o que está aberto. A partida está salva. Não espere aqui, porque a página
  // só carrega depois que esta ativação termina.
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate?.(c.url).catch(() => {});
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.url === VOSK) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_VOSK);
      const guardado = await cache.match(VOSK);
      if (guardado) return guardado;
      const r = await fetch(e.request);
      if (r.ok) await cache.put(VOSK, r.clone()).catch(() => {});
      return r;
    })());
    return;
  }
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
