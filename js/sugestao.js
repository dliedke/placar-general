// As melhores opções para quem jogou. A primeira é a que deixa a maior soma esperada até o fim da partida: os pontos de agora mais o que
// as casas que sobram ainda rendem, em média, para quem joga bem os três lances. Por isso às vezes ela manda riscar o um em vez de gastar
// o seis com um dado só. A outra é a de mais pontos agora. Não olha o placar dos outros. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});

  // Todos os jeitos de separar de 0 a `n` dados, sem ligar para a ordem, dos menores para os maiores. Cada monte é quantos dados ele tem de
  // cada face, com quatro bits por face.
  const montar = (n) => {
    const montes = [0]; const ultima = [0]; const onde = new Map([[0, 0]]);
    let inteiros = 0; // daqui em diante são os de `n` dados
    for (let i = 0, ate = 1, tamanho = 0; tamanho < n; tamanho++) {
      inteiros = ate;
      for (; i < inteiros; i++) for (let f = ultima[i]; f < 6; f++) { const m = montes[i] + (1 << (4 * f)); onde.set(m, montes.length); montes.push(m); ultima.push(f); }
      ate = montes.length;
    }
    // De cada monte, os seis com um dado a mais, em fila. E os pares [monte, o mesmo com um dado a menos], também em fila.
    const mais = new Int32Array(6 * inteiros);
    const menos = [];
    montes.forEach((m, i) => { for (let f = 0; f < 6; f++) { if (i < inteiros) mais[6 * i + f] = onde.get(m + (1 << (4 * f))); if ((m >> (4 * f)) & 15) menos.push(i, onde.get(m - (1 << (4 * f)))); } });
    return { inteiros, todos: montes.length, mais, menos: Int32Array.from(menos), vezes: montes.slice(inteiros).map((m) => [0, 1, 2, 3, 4, 5].map((f) => (m >> (4 * f)) & 15)), vale: new Float64Array(montes.length) };
  };
  const mesas = {};

  // Quanto vale, em média, ficar com cada monte e jogar o resto. Entra com o valor dos montes inteiros já nos lugares.
  const jogarResto = ({ vale, mais, inteiros }) => {
    for (let i = inteiros - 1, k = 6 * i; i >= 0; i--, k -= 6) vale[i] = (vale[mais[k]] + vale[mais[k + 1]] + vale[mais[k + 2]] + vale[mais[k + 3]] + vale[mais[k + 4]] + vale[mais[k + 5]]) / 6;
  };
  // Com estes dados na mesa, o melhor é guardar alguns e jogar o resto, ou ficar com todos.
  const escolherGuardados = ({ vale, menos }) => { for (let k = 0; k < menos.length; k += 2) if (vale[menos[k + 1]] > vale[menos[k]]) vale[menos[k]] = vale[menos[k + 1]]; };

  // As contas valem para a partida inteira, porque só dependem dos pontos da cartela e de quantos são os dados. Mudou isso, começa de novo.
  let contas = null;
  const contasDe = (partida) => {
    const casas = P.casas(partida);
    const dados = P.quantosDados(partida);
    const chave = JSON.stringify([partida.cartela, dados, partida.boca, casas.map((c) => (c.tipo === 'fixa' ? P.valor(partida, c) : 0))]);
    if (contas?.chave === chave) return contas;
    const mesa = mesas[dados] ??= montar(dados);
    const pontos = casas.map((c) => Float64Array.from(mesa.vezes, (vezes) => P.pontosDe(partida, c, vezes)));
    contas = { chave, casas, mesa, pontos, mao: casas.map((c) => P.premio(partida, c)), rende: new Float64Array(1 << casas.length).fill(NaN) };
    contas.rende[0] = 0;
    return contas;
  };

  // Quanto estas casas ainda rendem. Cada conjunto de casas é um número, com um bit por casa.
  const quantoRende = (c, conjunto) => {
    if (!Number.isNaN(c.rende[conjunto])) return c.rende[conjunto];
    const uma = c.casas.map((_, k) => k).filter((k) => conjunto & (1 << k));
    const depois = uma.map((k) => quantoRende(c, conjunto & ~(1 << k)));
    const { vale, inteiros } = c.mesa;
    vale.fill(0);
    uma.forEach((k, n) => { const pontos = c.pontos[k]; const d = depois[n]; for (let i = 0, v = inteiros; i < pontos.length; i++, v++) if (pontos[i] + d > vale[v]) vale[v] = pontos[i] + d; });
    for (let lance = 0; lance < 2; lance++) { jogarResto(c.mesa); escolherGuardados(c.mesa); }
    // No primeiro lance, a jogada pronta leva o prêmio de mão.
    uma.forEach((k, n) => { if (c.mao[k]) c.pontos[k].forEach((x, i) => { if (x) vale[inteiros + i] = Math.max(vale[inteiros + i], x + c.mao[k] + depois[n]); }); });
    jogarResto(c.mesa);
    return (c.rende[conjunto] = vale[0]);
  };
  const conjuntoDe = (c, casas) => casas.reduce((s, x) => s | (1 << c.casas.indexOf(x)), 0);

  // A conta exata dobra a cada casa em aberto. Com dez dados, no começo da cartela, ela travaria o celular por vários segundos.
  // Aí vale uma aproximação: a soma do que cada casa rende sozinha.
  const MAIOR_CONTA = 9e6;
  const cabe = (c, quantas) => 2 ** quantas * c.mesa.todos < MAIOR_CONTA;
  const somaDeCadaUma = (c, conjunto) => c.casas.reduce((s, _, k) => (conjunto & (1 << k) ? s + quantoRende(c, 1 << k) : s), 0);
  const rendeAte = (c, conjunto, exata) => (exata ? quantoRende : somaDeCadaUma)(c, conjunto);

  P.quantoRende = (partida, casas) => { const c = contasDe(partida); return rendeAte(c, conjuntoDe(c, casas), cabe(c, casas.length)); };

  // A mesma conta, para o ajudante fazer fora da tela (js/ajudante.js) e a página guardar pronta. As casas vão pelo `id`.
  P.fazerConta = (partida, ids) => { P.quantoRende(partida, ids.map((id) => P.casa(partida, id))); const { chave, rende } = contasDe(partida); return { chave, rende }; };
  P.trazerConta = (partida, { chave, rende }) => { const c = contasDe(partida); if (c.chave === chave) rende.forEach((v, i) => { if (!Number.isNaN(v)) c.rende[i] = v; }); };

  // A casa que menos faz falta, para riscar quando tudo dá errado. Com muitas casas e dez dados, a conta exata demora, e vale a que rende
  // menos sozinha.
  P.menosFalta = (partida, casas) => {
    const c = contasDe(partida);
    const todas = conjuntoDe(c, casas);
    const exata = 2 ** casas.length * c.mesa.todos < MAIOR_CONTA / 15;
    const sobra = (casa) => { const uma = conjuntoDe(c, [casa]); return exata ? quantoRende(c, todas & ~uma) : -quantoRende(c, uma); };
    return casas.map((casa) => ({ casa, rende: sobra(casa) })).reduce((a, b) => (b.rende > a.rende + IGUAL ? b : a)).casa;
  };

  // As duas para a pessoa escolher, cada uma com a casa e os `pontos`, que são zero na de riscar. Primeiro a que rende mais até o fim, e
  // depois a de mais pontos agora, com o que ela perde até o fim (`perde`, ou null quando a conta é aproximada, porque aí o número
  // engana). Se as duas são a mesma, vem uma só. A de mão não entra, porque só a pessoa sabe se foi no primeiro lance.
  const IGUAL = 1e-9;
  P.melhoresOpcoes = (partida, casas, dados) => {
    const c = contasDe(partida);
    const todas = conjuntoDe(c, casas);
    const exata = cabe(c, casas.length);
    const contas = casas.map((casa) => {
      const pontos = P.pontosCom(partida, casa, dados);
      return { casa, pontos, soma: pontos + rendeAte(c, todas & ~(1 << c.casas.indexOf(casa)), exata) };
    });
    const doFim = contas.reduce((a, b) => (b.soma > a.soma + IGUAL || (Math.abs(b.soma - a.soma) <= IGUAL && b.pontos > a.pontos) ? b : a));
    const deAgora = contas.reduce((a, b) => (b.pontos > a.pontos || (b.pontos === a.pontos && b.soma > a.soma) ? b : a));
    return deAgora.pontos > doFim.pontos ? [doFim, { ...deAgora, perde: exata ? doFim.soma - deAgora.soma : null }] : [doFim];
  };
})();
