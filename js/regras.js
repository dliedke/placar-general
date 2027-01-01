// Regras do General: as cartelas, os pontos possíveis em cada casa, a soma e a vez. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});

  // `fala` é o nome para a voz dizer, quando o da cartela não soa bem falado.
  const numeros = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis']
    .map((nome, i) => ({ id: `n${i + 1}`, nome, fala: `o ${nome.toLowerCase()}`, tipo: 'numero', face: i + 1, ajuda: `Quantos dados deram ${i + 1}?` }));
  const fixa = (id, nome, pontos, ajuda, fala) => ({ id, nome, fala, tipo: 'fixa', pontos, ajuda });
  const soma = (id, nome, ajuda) => ({ id, nome, tipo: 'soma', ajuda });
  const dupla = (...casa) => ({ ...fixa(...casa), dupla: true }); // só com dez dados: a jogada duas vezes, que vale o dobro

  // `boca` é o prêmio de mão: a jogada feita no primeiro lance. Com 0 a opção some. O nome antigo ficou porque está nas partidas salvas.
  P.CARTELAS = {
    classica: {
      nome: 'Clássica',
      resumo: '10 casas, com prêmio de mão',
      boca: 5,
      casas: [
        ...numeros,
        fixa('fula', 'Fula', 20, 'Três dados iguais e mais dois iguais'),
        fixa('sequencia', 'Sequência', 30, 'Cinco em sequência: 1 a 5, 2 a 6 ou 3 a 6 com o 1'),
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
        soma('trinca', 'Trinca', 'Três iguais'),
        soma('quadra', 'Quadra', 'Quatro iguais'),
        fixa('fula', 'Fula', 25, 'Três dados iguais e mais dois iguais'),
        fixa('menor', 'Seq. menor', 30, 'Quatro dados em sequência', 'sequência menor'),
        fixa('maior', 'Seq. maior', 40, 'Cinco em sequência: 1 a 5, 2 a 6 ou 3 a 6 com o 1', 'sequência maior'),
        fixa('general', 'General', 50, 'Cinco dados iguais'),
        soma('livre', 'Livre', 'Qualquer jogada'),
      ],
    },
    // Com dez dados as jogadas da Clássica saem quase sempre, e só os números decidiam. As duplas é que são difíceis.
    duplas: {
      nome: 'Duplas',
      dados: 10,
      boca: 5,
      casas: [
        ...numeros,
        fixa('fula', 'Fula', 20, 'Três dados iguais e mais dois iguais'),
        fixa('sequencia', 'Sequência', 30, 'Cinco em sequência: 1 a 5, 2 a 6 ou 3 a 6 com o 1'),
        fixa('quadra', 'Quadra', 40, 'Quatro dados iguais'),
        fixa('general', 'General', 50, 'Cinco dados iguais'),
        dupla('fulaDupla', 'Fula dupla', 40, 'Duas fulas, com quatro números diferentes'),
        dupla('sequenciaDupla', 'Seq. dupla', 60, 'Duas sequências de cinco dados, iguais ou não', 'sequência dupla'),
        dupla('quadraDupla', 'Quadra dupla', 80, 'Duas quadras, de números diferentes'),
        dupla('generalDuplo', 'General duplo', 100, 'Dois generais, com os dez dados'),
      ],
    },
  };
  // O nome inteiro da casa, de qualquer cartela: serve para dizer que ela não existe nesta.
  P.nomeDaCasa = (id) => {
    const { nome, tipo, fala } = Object.values(P.CARTELAS).flatMap((c) => c.casas).find((c) => c.id === id);
    return fala && tipo !== 'numero' ? fala[0].toUpperCase() + fala.slice(1) : nome;
  };
  // A cartela que `dados` pede. Com dez é sempre a das duplas, e com cinco, a escolhida.
  P.cartelaPara = (dados, escolhida) => Object.keys(P.CARTELAS).find((id) => P.CARTELAS[id].dados === dados) ?? (P.CARTELAS[escolhida]?.dados ? 'classica' : escolhida);

  P.MAX_PONTOS = 999;
  // A modalidade, escolhida ao começar. Com dez dados cada jogada é feita com cinco quaisquer deles, a dupla usa os dez, e as casas de
  // número contam os dez. Partida guardada antes disso não tem o campo, e é de cinco. As de dez dados de antes da cartela `duplas` usavam a
  // Clássica ou a Completa, com tudo valendo o dobro (`emDobro`), e continuam assim.
  P.MODALIDADES = { 5: { extenso: 'cinco' }, 10: { extenso: 'dez' } };
  P.quantosDados = (partida) => partida.dados ?? 5;
  P.dadosPorExtenso = (partida) => P.MODALIDADES[P.quantosDados(partida)].extenso;
  P.emDobro = (cartela, dados) => (P.CARTELAS[cartela].dados ? 1 : dados / 5); // por quanto multiplicar os pontos da cartela
  P.casas = (partida) => P.CARTELAS[partida.cartela].casas;
  P.casa = (partida, id) => P.casas(partida).find((c) => c.id === id);
  P.valor = (partida, casa) => partida.pontos[casa.id] ?? casa.pontos * P.emDobro(partida.cartela, P.quantosDados(partida));
  P.premio = (partida, casa) => (casa.tipo === 'fixa' ? partida.boca * (casa.dupla ? 2 : 1) : 0); // o de mão, que na dupla também dobra
  P.ajuda = (partida, casa) => (casa.tipo === 'soma' ? `${casa.ajuda}: some os ${P.dadosPorExtenso(partida)} dados` : casa.ajuda);

  // O que dá para marcar na casa, fora o zero de quem risca.
  P.opcoes = (partida, casa) => {
    const dados = P.quantosDados(partida);
    if (casa.tipo === 'numero') return Array.from({ length: dados }, (_, i) => ({ pontos: (i + 1) * casa.face, rotulo: i ? `${i + 1} dados` : '1 dado' }));
    if (casa.tipo === 'soma') return Array.from({ length: 5 * dados + 1 }, (_, i) => ({ pontos: i + dados, rotulo: '' }));
    const valor = P.valor(partida, casa);
    const fez = [{ pontos: valor, rotulo: 'Fez' }];
    if (partida.boca > 0) fez.push({ pontos: valor + P.premio(partida, casa), rotulo: 'De mão' });
    return fez;
  };

  // O balão da cartela: a regra, em uma frase, e cinco dados de exemplo, ou dez, na dupla e na casa que soma os dez. Os primeiros
  // `contam` são os que fazem a jogada.
  const DE_EXEMPLO = {
    trinca: [[4, 4, 4, 2, 5], 5], quadra: [[6, 6, 6, 6, 2], 4], fula: [[3, 3, 3, 5, 5], 5], sequencia: [[2, 3, 4, 5, 6], 5],
    menor: [[1, 2, 3, 4, 6], 4], maior: [[2, 3, 4, 5, 6], 5], general: [[6, 6, 6, 6, 6], 5], livre: [[2, 6, 3, 5, 5], 5],
    fulaDupla: [[3, 3, 3, 2, 2, 1, 1, 1, 6, 6], 10], sequenciaDupla: [[1, 2, 3, 4, 5, 3, 4, 5, 6, 1], 10],
    quadraDupla: [[4, 4, 4, 4, 5, 5, 5, 5, 2, 6], 8], generalDuplo: [[6, 6, 6, 6, 6, 2, 2, 2, 2, 2], 10],
  };
  P.explicar = (partida, casa) => {
    const { face, tipo } = casa;
    if (tipo === 'numero') return { texto: `Some só os dados que deram ${face}. Aqui, ${3 * face} pontos.`, dados: [face, face, face, (face % 6) + 1, ((face + 2) % 6) + 1], contam: 3 };
    const [dados, contam] = DE_EXEMPLO[casa.id];
    if (tipo === 'soma') {
      const todos = [...dados, ...[1, 3, 6, 2, 5].slice(0, P.quantosDados(partida) - 5)];
      return { texto: `${P.ajuda(partida, casa)}. Aqui, ${todos.reduce((s, n) => s + n)} pontos.`, dados: todos, contam: todos.length };
    }
    const valor = P.valor(partida, casa);
    return { texto: `${casa.ajuda}. Vale ${valor} pontos${partida.boca > 0 ? `, ou ${valor + P.premio(partida, casa)} de mão, no primeiro lance` : ''}.`, dados, contam };
  };

  P.podeMarcar = (partida, casa, pontos) => pontos === 0 || P.opcoes(partida, casa).some((o) => o.pontos === pontos);

  P.total = (jogador) => Object.values(jogador.marcas).reduce((s, n) => s + n, 0);
  P.marcadas = (jogador) => Object.keys(jogador.marcas).length;
  P.acabou = (partida) => partida.jogadores.every((j) => P.marcadas(j) === P.casas(partida).length);
  P.rodada = (partida) => Math.min(P.casas(partida).length, Math.min(...partida.jogadores.map(P.marcadas)) + 1);

  // Joga quem marcou menos casas, na ordem da mesa a partir de quem começou. `vezDe` passa alguém na frente até ele marcar.
  P.vez = (partida) => {
    if (P.acabou(partida)) return -1;
    if (partida.vezDe !== null && P.abertas(partida, partida.vezDe).length) return partida.vezDe;
    const { jogadores, inicio } = partida;
    const menos = Math.min(...jogadores.map(P.marcadas));
    for (let i = 0; i < jogadores.length; i++) {
      const j = (inicio + i) % jogadores.length;
      if (P.marcadas(jogadores[j]) === menos) return j;
    }
    return -1;
  };

  // Quem joga logo depois de `j`, se cada um marcar uma casa na sua vez. -1 se o jogo acaba antes.
  P.depoisDe = (partida, j) => {
    const p = { ...partida, jogadores: partida.jogadores.map((x) => ({ ...x, marcas: { ...x.marcas } })) };
    for (let quem = P.vez(p), ultimo = -1; quem >= 0; quem = P.vez(p)) {
      if (ultimo === j) return quem;
      p.jogadores[quem].marcas[P.abertas(p, quem)[0].id] = 0;
      if (p.vezDe === quem) p.vezDe = null;
      ultimo = quem;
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

  // Quem ainda consegue ganhar. `resta` é o que a pessoa faz se der tudo certo nas casas abertas, com o prêmio de mão. Os outros
  // podem riscar tudo, então basta passar o que eles já têm (`topo`). `garantido`: nem dando tudo certo alguém alcança.
  P.chance = (partida, j) => {
    const totais = partida.jogadores.map(P.total);
    const resta = (i) => P.abertas(partida, i).reduce((s, c) => s + Math.max(...P.opcoes(partida, c).map((o) => o.pontos)), 0);
    const outros = totais.map((_, i) => i).filter((i) => i !== j);
    const topo = Math.max(...outros.map((i) => totais[i]));
    return {
      total: totais[j], topo, resta: resta(j), donos: outros.filter((i) => totais[i] === topo),
      garantido: outros.every((i) => totais[i] + resta(i) < totais[j]),
    };
  };

  P.juntarNomes = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);

  // Como a voz diz um nome: do jeito que a pessoa ensinou ou, sem isso, como está escrito.
  P.falado = (partida, nome) => (Object.hasOwn(partida.falas, nome) ? partida.falas[nome] : nome);

  // Algumas vozes erram a sílaba forte mesmo com acento. Separar antes dela costuma resolver: "Elisan gélica".
  P.sugerirFala = (nome) => nome.match(/^(.*?[^\s])((?:[bcdfgptv][lr]|[cln]h|[b-df-hj-np-tv-z])?[áéíóúâêôãõ].*)$/i)?.slice(1).join(' ') ?? null;

  P.frase = (partida, falada = false) => {
    const { lideres, vantagem } = P.lideranca(partida);
    const nomes = P.juntarNomes(lideres.map((x) => (falada ? P.falado(partida, x.nome) : x.nome)));
    const pontos = `${vantagem} ${vantagem === 1 ? 'ponto' : 'pontos'}`;
    const fim = P.acabou(partida);
    if (!lideres.length) return fim ? 'Terminou tudo no zero' : 'Ninguém pontuou ainda';
    if (lideres.length > 1) return fim ? `Terminou empatado: ${nomes}!` : `Empate na frente: ${nomes}`;
    return fim ? `${nomes} venceu por ${pontos}!` : `${nomes} está ganhando por ${pontos}`;
  };

  // O que a voz diz no fim: quem venceu e o total de cada um, do primeiro ao último. Começa com "Fim de jogo" porque alguns
  // aparelhos engolem o começo da fala, e o nome não pode ser o que se perde.
  P.falaFinal = (partida) => {
    const lista = P.classificacao(partida);
    if (!lista[0].total) return `Fim de jogo! ${P.frase(partida, true)}.`;
    return `Fim de jogo! ${P.frase(partida, true)} Placar final: ${lista.map((x) => `${P.falado(partida, x.nome)}, ${x.total} ${x.total === 1 ? 'ponto' : 'pontos'}`).join('; ')}.`;
  };

  // Todas as casas abertas de um jogador, na ordem da cartela: do um ao seis e depois as jogadas.
  P.abertas = (partida, j) => P.casas(partida).filter((c) => partida.jogadores[j].marcas[c.id] === undefined);

  const FEMININAS = new Set(['fula', 'sequencia', 'quadra', 'trinca', 'menor', 'maior', 'fulaDupla', 'sequenciaDupla', 'quadraDupla']);
  P.feminina = (casa) => FEMININAS.has(casa.id);
  P.comArtigo = (casa) => (casa.tipo === 'numero' ? casa.fala : `${P.feminina(casa) ? 'a' : 'o'} ${(casa.fala ?? casa.nome).toLowerCase()}`);

  P.emFrase = (texto) => `${texto[0].toUpperCase()}${texto.slice(1)}.`;

  // O que a voz diz quando pedem a lista: direto as casas, "Um, três, quatro e fula", sem o nome da pessoa nem "ainda é bom". Vale
  // quem está na vez, se ninguém disser outra. Com poucas casas preenchidas é mais curto dizer o que já foi: "tudo menos o dois".
  const MAX_MENOS = 3;
  P.oQueEBom = (partida, j = P.vez(partida)) => {
    if (j < 0) return '';
    const abertas = P.abertas(partida, j);
    const feitas = P.casas(partida).filter((c) => !abertas.includes(c));
    if (!abertas.length) return 'Já marcou tudo.';
    if (!feitas.length) return 'Faltam todos.';
    if (feitas.length <= MAX_MENOS) return `Tudo menos ${P.juntarNomes(feitas.map(P.comArtigo))}.`;
    if (abertas.length === 1) return `Só ${P.comArtigo(abertas[0])}.`;
    return P.emFrase(P.juntarNomes(abertas.map((c) => P.comArtigo(c).slice(2))));
  };
})();
