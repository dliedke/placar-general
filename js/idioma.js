// Português ou inglês. Carrega antes de todos os outros, no <head>, porque os textos são montados quando cada arquivo abre.
// Para pôr um texto na tela ou na voz, use P.t('em português', 'in English').
(() => {
  const P = (globalThis.Placar ??= {});
  const CHAVE = 'placar-general:idioma';
  // No inglês vale o do aparelho, se for um destes: muda o sotaque da voz, o que o microfone espera e o jeito de escrever a data.
  const LINGUAS = { pt: ['pt-BR'], en: ['en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN', 'en-IE', 'en-NZ', 'en-ZA'] };
  const naPagina = typeof document !== 'undefined'; // nos testes, sem página, vale o português
  // Aparelho em português abre em português. Em qualquer outra língua, abre em inglês.
  const doAparelho = !naPagina || /^pt/i.test(navigator.language || 'pt') ? 'pt' : 'en';
  let escolhido = null;
  if (naPagina) try { escolhido = localStorage.getItem(CHAVE); } catch { /* navegação privada */ }

  P.idioma ??= Object.hasOwn(LINGUAS, escolhido ?? '') ? escolhido : doAparelho;
  P.ingles = P.idioma === 'en';
  P.lingua = LINGUAS[P.idioma].find((l) => naPagina && l === navigator.language) ?? LINGUAS[P.idioma][0];
  P.t = (pt, en) => (P.ingles ? en : pt);

  // Trocar na mão recarrega a página, para refazer todos os textos. Escolher a língua do aparelho volta ao automático:
  // se um dia o aparelho mudar de língua, o placar muda junto. Devolve se deu para guardar.
  P.trocarIdioma = () => {
    const novo = P.ingles ? 'pt' : 'en';
    try {
      if (novo === doAparelho) localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, novo);
    } catch { return false; }
    location.reload();
    return true;
  };

  if (!naPagina) return;
  document.documentElement.lang = P.lingua;
  // O que já vem escrito no HTML está em português, com o inglês ao lado, em data-en.
  if (P.ingles) document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-en]').forEach((e) => { e.textContent = e.dataset.en; });
    const manifesto = document.querySelector('link[rel=manifest]');
    manifesto?.setAttribute('href', manifesto.getAttribute('href').replace('manifest.', 'manifest-en.'));
  });
})();
