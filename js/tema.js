// Claro ou escuro. Carrega no <head>, antes de a tela aparecer, para não piscar na cor errada.
(() => {
  const P = (globalThis.Placar ??= {});
  const CHAVE = 'placar-general:tema';
  const BARRA = { claro: '#ffcb2e', escuro: '#0d1336' }; // a cor de --fundo, para a barra do navegador
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  let escolhido = null;
  try { escolhido = localStorage.getItem(CHAVE); } catch { /* navegação privada */ }

  // Enquanto ninguém mexe no botão, vale o tema do aparelho.
  P.tema = () => (Object.hasOwn(BARRA, escolhido ?? '') ? escolhido : sistema.matches ? 'escuro' : 'claro');

  const aplicar = () => {
    const tema = P.tema();
    document.documentElement.dataset.tema = tema;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', BARRA[tema]);
    document.querySelectorAll('.tema').forEach((b) => b.setAttribute('aria-checked', String(tema === 'escuro')));
  };

  P.trocarTema = () => {
    escolhido = P.tema() === 'escuro' ? 'claro' : 'escuro';
    try { localStorage.setItem(CHAVE, escolhido); } catch { /* vale só até fechar */ }
    aplicar();
  };

  sistema.addEventListener?.('change', aplicar);
  aplicar();
})();
