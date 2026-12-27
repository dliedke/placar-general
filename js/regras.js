// Regras do General: as cartelas, os pontos possíveis em cada casa, a soma e a vez. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});

  // `fala` é o nome para a voz dizer, quando o da cartela não soa bem falado.
  const numeros = [['Um', 'os uns'], ['Dois', 'os dois'], ['Três', 'os três'], ['Quatro', 'os quatros'], ['Cinco', 'os cincos'], ['Seis', 'os seis']]
    .map(([nome, fala], i) => ({ id: `n${i + 1}`, nome, fala, tipo: 'numero', face: i + 1, ajuda: `Quantos dados deram ${i + 1}?` }));
  const fixa = (id, nome, pontos, ajuda, fala) => ({ id, nome, fala, tipo: 'fixa', pontos, ajuda });
  const soma = (id, nome, ajuda) => ({ id, nome, tipo: 'soma', ajuda });

  // `boca` é o prêmio de quem faz a jogada no primeiro lance; com 0 a opção some.
  P.CARTELAS = {
    classica: {
      nome: 'Clássica',
      resumo: '10 casas, com prêmio de boca',
      boca: 5,
      casas: [
        ...numeros,
        fixa('fula', 'Fula', 20, 'Uma trinca e um par'),
        fixa('sequencia', 'Sequência', 30, 'Cinco dados em sequência'),
        fixa('quadra', 'Quadra', 40, 'Quatro dados iguais'),
        fixa('general', 'General', 50, 'Cinco dados iguais'),
      ],
    },
    completa: {
      nome: 'Completa',
      resumo: '13 casas, com trinca e livre',
      boca: 0,
      casas: [
        ...numeros,
        soma('trinca', 'Trinca', 'Três iguais: some os cinco dados'),
        soma('quadra', 'Quadra', 'Quatro iguais: some os cinco dados'),
        fixa('fula', 'Fula', 25, 'Uma trinca e um par'),
        fixa('menor', 'Seq. menor', 30, 'Quatro dados em sequência', 'sequência menor'),
        fixa('maior', 'Seq. maior', 40, 'Cinco dados em sequência', 'sequência maior'),
        fixa('general', 'General', 50, 'Cinco dados iguais'),
        soma('livre', 'Livre', 'Qualquer jogada: some os cinco dados'),
      ],
    },
  };

  P.MAX_PONTOS = 999;
  P.casas = (partida) => P.CARTELAS[partida.cartela].casas;
  P.casa = (partida, id) => P.casas(partida).find((c) => c.id === id);
  P.valor = (partida, casa) => partida.pontos[casa.id] ?? casa.pontos;

  // O que dá para marcar na casa, fora o zero de quem risca.
  P.opcoes = (partida, casa) => {
    if (casa.tipo === 'numero') {
      return [1, 2, 3, 4, 5].map((n) => ({ pontos: n * casa.face, rotulo: n === 1 ? '1 dado' : `${n} dados` }));
    }
    if (casa.tipo === 'soma') return Array.from({ length: 26 }, (_, i) => ({ pontos: i + 5, rotulo: '' }));
    const valor = P.valor(partida, casa);
    const fez = [{ pontos: valor, rotulo: 'Fez' }];
    if (partida.boca > 0) fez.push({ pontos: valor + partida.boca, rotulo: 'De boca' });
    return fez;
  };

  P.podeMarcar = (partida, casa, pontos) => pontos === 0 || P.opcoes(partida, casa).some((o) => o.pontos === pontos);

  P.total = (jogador) => Object.values(jogador.marcas).reduce((s, n) => s + n, 0);
  P.marcadas = (jogador) => Object.keys(jogador.marcas).length;
  P.acabou = (partida) => partida.jogadores.every((j) => P.marcadas(j) === P.casas(partida).length);
  P.rodada = (partida) => Math.min(P.casas(partida).length, Math.min(...partida.jogadores.map(P.marcadas)) + 1);

  // Joga quem marcou menos casas, na ordem da mesa a partir de quem começou.
  P.vez = (partida) => {
    if (P.acabou(partida)) return -1;
    const { jogadores, inicio } = partida;
    const menos = Math.min(...jogadores.map(P.marcadas));
    for (let i = 0; i < jogadores.length; i++) {
      const j = (inicio + i) % jogadores.length;
      if (P.marcadas(jogadores[j]) === menos) return j;
    }
    return -1;
  };

  // Do maior para o menor; quem empata divide o mesmo lugar.
  P.classificacao = (partida) => {
    const lista = partida.jogadores.map((j, i) => ({ i, nome: j.nome, total: P.total(j) })).sort((a, b) => b.total - a.total || a.i - b.i);
    return lista.map((x) => ({ ...x, lugar: lista.findIndex((y) => y.total === x.total) + 1 }));
  };
  P.vencedores = (partida) => P.classificacao(partida).filter((x) => x.lugar === 1);

  // Quem está ganhando agora e por quanto. Sem líder enquanto todo mundo está empatado no zero.
  P.lideranca = (partida) => {
    const lista = P.classificacao(partida);
    if (!lista[0].total) return { lideres: [], vantagem: 0 };
    const lideres = lista.filter((x) => x.lugar === 1);
    const segundo = lista[lideres.length];
    return { lideres, vantagem: lideres.length === 1 ? lista[0].total - segundo.total : 0 };
  };

  P.juntarNomes = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

  P.frase = (partida) => {
    const { lideres, vantagem } = P.lideranca(partida);
    const nomes = P.juntarNomes(lideres.map((x) => x.nome));
    const pontos = `${vantagem} ${vantagem === 1 ? 'ponto' : 'pontos'}`;
    const fim = P.acabou(partida);
    if (!lideres.length) return fim ? 'Terminou tudo no zero' : 'Ninguém pontuou ainda';
    if (lideres.length > 1) return fim ? `Terminou empatado: ${nomes}!` : `Empate na frente: ${nomes}`;
    return fim ? `${nomes} venceu por ${pontos}!` : `${nomes} está ganhando por ${pontos}`;
  };

  // As casas abertas que mais valem a pena, da melhor para a pior. Número conta como três dados
  // iguais e soma livre como 20, que é o que costuma sair.
  const costumaDar = (partida, casa) => (casa.tipo === 'numero' ? casa.face * 3 : casa.tipo === 'soma' ? 20 : P.valor(partida, casa));
  P.abertas = (partida, j) => P.casas(partida)
    .filter((c) => partida.jogadores[j].marcas[c.id] === undefined)
    .sort((a, b) => costumaDar(partida, b) - costumaDar(partida, a));

  const MELHORES = 3;
  const dica = (partida, j, nomear) => {
    const abertas = P.abertas(partida, j);
    const nomes = P.juntarNomes(abertas.slice(0, MELHORES).map(nomear));
    if (abertas.length > MELHORES) return `Ainda é bom: ${nomes}`;
    return `Só ${abertas.length === 1 ? 'falta' : 'faltam'}: ${nomes}`;
  };
  P.dica = (partida, j) => dica(partida, j, (c) => c.nome);

  // O que a voz diz depois de cada marca: quem está ganhando, de quem é a vez e o que ainda é bom fazer.
  P.fala = (partida) => {
    const frase = P.frase(partida);
    const vez = P.vez(partida);
    if (vez < 0) return frase;
    const partes = [`Vez de ${partida.jogadores[vez].nome}`, dica(partida, vez, (c) => c.fala ?? c.nome)];
    if (P.lideranca(partida).lideres.length) partes.unshift(frase);
    return `${partes.join('. ')}.`;
  };
})();
