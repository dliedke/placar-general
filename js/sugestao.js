// A melhor opção para quem jogou: a que deixa a maior soma esperada até o fim da partida. São os pontos de agora mais o que as casas que
// sobram ainda rendem, em média, para quem joga bem os três lances. Por isso às vezes ela manda riscar o um em vez de gastar o seis com
// um dado só. Não olha o placar dos outros. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});

  // Todos os jeitos de separar de 0 a 5 dados, sem ligar para a ordem, dos menores para os maiores.
  const MONTES = [[]];
  for (let i = 0; i < MONTES.length; i++) if (MONTES[i].length < 5) for (let f = MONTES[i].at(-1) ?? 1; f <= 6; f++) MONTES.push([...MONTES[i], f]);
  const TODOS = MONTES.length;
  const COMPLETOS = MONTES.findIndex((m) => m.length === 5); // daqui em diante são os de cinco dados
  const onde = new Map(MONTES.map((m, i) => [m.join(''), i]));
  // De cada monte, os seis com um dado a mais, em fila. E os pares [monte, o mesmo com um dado a menos], também em fila.
  const MAIS = Int16Array.from(MONTES.slice(0, COMPLETOS).flatMap((m) => [1, 2, 3, 4, 5, 6].map((f) => onde.get([...m, f].sort().join('')))));
  const MENOS = Int16Array.from(MONTES.flatMap((m, i) => [...new Set(m)].flatMap((f) => { const k = m.indexOf(f); return [i, onde.get([...m.slice(0, k), ...m.slice(k + 1)].join(''))]; })));

  // Quanto vale, em média, ficar com cada monte e jogar o resto. Entra com o valor dos montes de cinco já nos lugares.
  const jogarResto = (vale) => {
    for (let i = COMPLETOS - 1, k = 6 * i; i >= 0; i--, k -= 6) vale[i] = (vale[MAIS[k]] + vale[MAIS[k + 1]] + vale[MAIS[k + 2]] + vale[MAIS[k + 3]] + vale[MAIS[k + 4]] + vale[MAIS[k + 5]]) / 6;
  };
  // Com estes cinco na mesa, o melhor é guardar alguns e jogar o resto, ou ficar com todos.
  const escolherGuardados = (vale) => { for (let k = 0; k < MENOS.length; k += 2) if (vale[MENOS[k + 1]] > vale[MENOS[k]]) vale[MENOS[k]] = vale[MENOS[k + 1]]; };

  // As contas valem para a partida inteira, porque só dependem dos pontos da cartela. Trocou de cartela, começa de novo.
  let contas = null;
  const contasDe = (partida) => {
    const casas = P.casas(partida);
    const chave = JSON.stringify([partida.cartela, partida.boca, casas.map((c) => (c.tipo === 'fixa' ? P.valor(partida, c) : 0))]);
    if (contas?.chave === chave) return contas;
    const pontos = casas.map((c) => Float64Array.from(MONTES, (m) => (m.length === 5 ? P.pontosCom(partida, c, m) : 0)));
    contas = { chave, casas, pontos, mao: casas.map((c) => (c.tipo === 'fixa' ? partida.boca : 0)), rende: new Float64Array(1 << casas.length).fill(NaN) };
    contas.rende[0] = 0;
    return contas;
  };

  // Quanto estas casas ainda rendem. Cada conjunto de casas é um número, com um bit por casa.
  const vale = new Float64Array(TODOS);
  const quantoRende = (c, conjunto) => {
    if (!Number.isNaN(c.rende[conjunto])) return c.rende[conjunto];
    const uma = c.casas.map((_, k) => k).filter((k) => conjunto & (1 << k));
    const depois = uma.map((k) => quantoRende(c, conjunto & ~(1 << k)));
    vale.fill(0);
    uma.forEach((k, n) => { const pontos = c.pontos[k]; const d = depois[n]; for (let i = COMPLETOS; i < TODOS; i++) if (pontos[i] + d > vale[i]) vale[i] = pontos[i] + d; });
    for (let lance = 0; lance < 2; lance++) { jogarResto(vale); escolherGuardados(vale); }
    // No primeiro lance, a jogada pronta leva o prêmio de mão.
    uma.forEach((k, n) => { if (c.mao[k]) for (let i = COMPLETOS; i < TODOS; i++) if (c.pontos[k][i]) vale[i] = Math.max(vale[i], c.pontos[k][i] + c.mao[k] + depois[n]); });
    jogarResto(vale);
    return (c.rende[conjunto] = vale[0]);
  };
  const conjuntoDe = (c, casas) => casas.reduce((s, x) => s | (1 << c.casas.indexOf(x)), 0);

  P.quantoRende = (partida, casas) => { const c = contasDe(partida); return quantoRende(c, conjuntoDe(c, casas)); };

  // A casa para marcar, ou para riscar, com `pontos` zero. A de mão não entra na escolha, porque só a pessoa sabe se foi no primeiro lance.
  P.melhorOpcao = (partida, casas, dados) => {
    const c = contasDe(partida);
    const todas = conjuntoDe(c, casas);
    return casas.map((casa) => {
      const pontos = P.pontosCom(partida, casa, dados);
      return { casa, pontos, soma: pontos + quantoRende(c, todas & ~(1 << c.casas.indexOf(casa))) };
    }).reduce((a, b) => (b.soma > a.soma + 1e-9 || (Math.abs(b.soma - a.soma) <= 1e-9 && b.pontos > a.pontos) ? b : a));
  };
})();
