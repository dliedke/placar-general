// Junta o placar de dois aparelhos da mesma conta do Google. Não toca no DOM, porque os testes carregam no Node.
// Vão para a nuvem: as partidas terminadas, as que foram tiradas da lista e a partida em andamento, que leva os nomes, o jeito de
// falar cada um e as vitórias. Microfone, tema e chaves são de cada aparelho.
(() => {
  const P = (globalThis.Placar ??= {});
  const hora = (v) => (Number.isFinite(v) && v > 0 && v < 8e15 ? v : 0);
  const MAX_TIRADAS = 100;

  // `limpo` é quando limparam a lista inteira. `ids` diz quando cada partida saiu sozinha, por desfazer o fim.
  P.completarTiradas = (d) => {
    const ids = d?.ids && typeof d.ids === 'object' ? Object.entries(d.ids) : [];
    const limpo = hora(d?.limpo);
    return { limpo, ids: Object.fromEntries(ids.filter(([id, em]) => /^\d{1,16}$/.test(id) && hora(em) > limpo).sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(-MAX_TIRADAS)) };
  };
  // O que vem de fora é refeito campo por campo.
  P.completarNuvem = (d) => ({ partidas: P.completarPartidas(d?.partidas), tiradas: P.completarTiradas(d?.tiradas), partida: P.completar(d?.partida) });

  // As chaves em ordem, para dar para comparar.
  const texto = (x) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((c) => [c, v[c]])) : v));
  P.mesmaNuvem = (a, b) => texto(a) === texto(b);
  // A mudada por último. Na mesma hora, qualquer uma serve, desde que os dois aparelhos escolham a mesma.
  const maisNova = (a, b) => (!a || !b ? a ?? b : a.em !== b.em ? (a.em > b.em ? a : b) : texto(a) > texto(b) ? a : b);

  // Juntar de novo o que já foi junto não muda nada. `primeira`: este aparelho acabou de entrar na conta. As partidas dele
  // nunca foram apagadas por lá, então ficam, e o que ele limpou antes de entrar não apaga as da conta.
  P.juntar = (daqui, nuvem, primeira = false) => {
    const a = P.completarNuvem(daqui);
    const b = P.completarNuvem(nuvem);
    if (primeira) {
      a.tiradas = { limpo: 0, ids: {} };
      a.partidas.forEach((p) => { p.em = Math.max(p.em, b.tiradas.limpo + 1); });
    }
    const ids = { ...a.tiradas.ids };
    for (const [id, em] of Object.entries(b.tiradas.ids)) ids[id] = Math.max(em, ids[id] ?? 0);
    const tiradas = P.completarTiradas({ limpo: Math.max(a.tiradas.limpo, b.tiradas.limpo), ids });
    const partidas = new Map();
    for (const p of [...a.partidas, ...b.partidas]) partidas.set(p.id, maisNova(partidas.get(p.id), p));
    const ficam = [...partidas.values()].filter((p) => p.em > tiradas.limpo && p.em > (tiradas.ids[p.id] ?? 0)).sort((x, y) => x.quando - y.quando || x.id - y.id);
    return { partidas: P.completarPartidas(ficam), tiradas, partida: maisNova(a.partida, b.partida) };
  };

  // Este aparelho troca a partida dele pela da conta? Só pela mais nova, e nunca quando está no meio de outra: essa não pode sumir.
  P.trocaPartida = (minha, outra) => Boolean(outra) && (!minha || (outra.em > minha.em
    && (outra.id === minha.id || P.acabou(minha) || !minha.jogadores.some((j) => P.marcadas(j)))));
})();
