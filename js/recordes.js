// Os recordes da mesa: as contas sobre as partidas que terminaram. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});
  const MIN_ANTES = 3; // com menos partidas do que isso, quase toda seria recorde

  // "Magda", "magda" e "Mágda" são a mesma pessoa.
  const chave = (nome) => nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const emOrdem = (partidas) => [...partidas].sort((a, b) => a.quando - b.quando);

  // Com cinco dados, cada cartela tem os seus recordes, porque a completa tem mais casas. Com dez a cartela é uma só, e as poucas
  // partidas de antes das duplas entram junto.
  P.mesaDe = (p) => (P.quantosDados(p) === 5 ? `5-${p.cartela}` : `${P.quantosDados(p)}`);
  P.mesas = (partidas) => {
    const cartelas = new Set(partidas.filter((p) => P.quantosDados(p) === 5).map((p) => p.cartela));
    const ordem = [...Object.keys(P.CARTELAS).filter((id) => !P.CARTELAS[id].dados).map((cartela) => ({ cartela, dados: 5 })), { cartela: P.cartelaPara(10), dados: 10 }];
    return ordem.map((m) => ({
      id: P.mesaDe(m),
      nome: P.nomeDoJogo(m, cartelas.size > 1),
      partidas: partidas.filter((p) => P.mesaDe(p) === P.mesaDe(m)),
    })).filter((m) => m.partidas.length);
  };
  // "5 dados, Clássica" ou, com dez, só "10 dados".
  P.nomeDoJogo = (p, comCartela = true) => `${P.quantosDados(p)} ${P.t('dados', 'dice')}${comCartela && P.quantosDados(p) === 5 ? `, ${P.CARTELAS[p.cartela].nome}` : ''}`;

  // Recebe as partidas de uma mesa só. Quem empata em primeiro ganha uma vitória cada, como na cartela. Recorde igualado
  // continua com quem fez primeiro. Partida que terminou toda no zero não tem ganhador.
  P.recordes = (lista) => {
    const partidas = emOrdem(lista);
    const pessoas = new Map();
    let maior = null;
    const decididas = [];
    for (const p of partidas) {
      const { lideres, vantagem } = P.lideranca(p);
      const generais = P.casas(p).filter((c) => /^general/.test(c.id)); // o normal e, com dez dados, o duplo
      p.jogadores.forEach((j, i) => {
        const x = pessoas.get(chave(j.nome)) ?? { jogos: 0, vitorias: 0, seguidas: 0, generais: 0, duplos: 0, deMao: 0, riscadas: 0, casas: new Map() };
        pessoas.set(chave(j.nome), x);
        const ganhou = lideres.some((l) => l.i === i);
        Object.assign(x, { nome: j.nome, lugar: i, jogos: x.jogos + 1, vitorias: x.vitorias + ganhou, seguidas: ganhou && lideres.length === 1 ? x.seguidas + 1 : 0 });
        generais.filter((c) => j.marcas[c.id]).forEach((c) => { x.generais++; if (c.dupla) x.duplos++; if (j.marcas[c.id] > P.valor(p, c)) x.deMao++; });
        P.casas(p).filter((c) => j.marcas[c.id] === 0).forEach((c) => { x.riscadas++; x.casas.set(c.id, { casa: c, vezes: (x.casas.get(c.id)?.vezes ?? 0) + 1 }); });
      });
      if (!lideres.length) continue;
      if (lideres[0].total > (maior?.total ?? 0)) maior = { nome: P.juntarNomes(lideres.map((l) => l.nome)), lugar: lideres[0].i, total: lideres[0].total, quando: p.quando };
      if (vantagem) decididas.push({ nome: lideres[0].nome, lugar: lideres[0].i, vantagem, quando: p.quando, sobre: P.juntarNomes(P.classificacao(p).filter((x) => x.lugar === 2).map((x) => x.nome)) });
    }
    const turma = [...pessoas.values()].map(({ casas, ...x }) => {
      const pior = [...casas.values()].sort((a, b) => b.vezes - a.vezes)[0];
      return { ...x, porPartida: x.riscadas / x.jogos, risca: pior?.vezes > 1 ? pior.casa : null }; // uma vez só não é costume
    }).sort((a, b) => b.vitorias - a.vitorias || a.jogos - b.jogos);
    const melhorDe = (itens, valor) => itens.reduce((m, x) => (!m || valor(x) > valor(m) ? x : m), null);
    const azar = melhorDe(turma, (x) => x.porPartida);
    const embalado = melhorDe(turma, (x) => x.seguidas);
    return {
      jogos: partidas.length, turma, maior,
      surra: melhorDe(decididas, (x) => x.vantagem),
      aperto: decididas.length > 1 ? melhorDe(decididas, (x) => -x.vantagem) : null, // com uma só, seria a mesma da surra
      embalado: embalado?.seguidas > 1 ? embalado : null,
      azar: azar?.riscadas && turma.filter((x) => x.porPartida === azar.porPartida).length === 1 ? azar : null,
    };
  };

  // A partida passou a maior pontuação de todas as de antes dela, na mesma mesa? Devolve o recorde novo e o que caiu, ou null.
  P.recordeNovo = (partidas, partida) => {
    if (!P.acabou(partida)) return null;
    const quando = partidas.find((x) => x.id === partida.id)?.quando ?? Infinity;
    const antes = partidas.filter((x) => x.id !== partida.id && x.quando < quando && P.mesaDe(x) === P.mesaDe(partida));
    const { lideres } = P.lideranca(partida);
    const { maior } = P.recordes(antes);
    return antes.length >= MIN_ANTES && lideres.length && lideres[0].total > (maior?.total ?? 0) ? { total: lideres[0].total, caiu: maior } : null;
  };
})();
