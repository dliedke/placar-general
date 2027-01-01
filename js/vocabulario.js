// As palavras que o ouvido sem apito espera ouvir e os nomes dos jogadores no meio delas. Não toca no DOM, porque os testes carregam no Node.
// O que é só do português fica em `P.escuta`, e o `vocabulario-en.js` troca pelo inglês.
(() => {
  const P = (globalThis.Placar ??= {});
  const MARCA = 2125658996; // começo da tabela de palavras, no arquivo do modelo
  const MAX_FORMAS = 3;
  const POR_EXTENSO = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];

  // Com poucas palavras ele erra menos e gasta menos bateria. As de conversa existem para a conversa da mesa ter onde cair:
  // sem elas, tudo o que se fala vira a pergunta mais parecida.
  const PERGUNTAS = ['o que é bom', 'o que ainda é bom', 'o que falta', 'o que ainda falta', 'quais são bons', 'quais faltam', 'quais são as opções',
    'o que eu posso fazer', 'o que eu posso marcar', 'o que dá para fazer', 'o que sobrou', 'o que ainda vale', 'falta o que',
    'quem tá ganhando', 'quem está ganhando', 'quem tá na frente', 'quem está na frente', 'quem está vencendo', 'como tá o jogo', 'como está o jogo', 'qual é o placar',
    'de quem é a vez', 'quem é a vez', 'quem é agora', 'quem é que é agora', 'agora é quem', 'quem joga', 'quem joga agora', 'quem vai agora', 'quem vai jogar', 'quem tá na vez', 'quem está na vez', 'quem tá jogando', 'é a vez de quem',
    'dá para ganhar', 'ainda dá para ganhar', 'dá para virar', 'ainda dá para virar', 'tem como ganhar', 'ainda tem como ganhar', 'tem como virar', 'eu ainda posso ganhar', 'eu ainda tenho chance', 'ainda tem chance', 'quanto falta para ganhar', 'quanto falta para virar',
    'quem é o próximo', 'quem é depois', 'quem joga depois', 'quem vem depois',
    'o que tá bom', 'o que que é bom', 'que que é bom', 'o que é bom agora', 'o que é bom para mim', 'o que é bom pra mim', 'o que falta para mim', 'o que falta pra mim',
    'faz um comentário', 'faça um comentário', 'placar faz um comentário', 'placar faça um comentário', 'faz outro comentário', 'faça outro comentário', 'mais um comentário', 'comenta aí', 'comenta o jogo', 'comenta essa jogada',
    'placar comenta', 'placar comenta aí', 'placar fala alguma coisa', 'fala alguma coisa placar'];
  const CASAS = ['um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'general', 'quadra', 'fula', 'sequência', 'seguida', 'trinca', 'livre',
    'sequência menor', 'sequência maior', 'quatro iguais'];
  // Só quando a cartela tem duplas. Sem "duas fulas" na lista, "marca duas fulas" chegava "marca fula", que vale a metade.
  const DUPLAS = ['fula dupla', 'sequência dupla', 'quadra dupla', 'general duplo'];
  const DUAS = ['duas fulas', 'duas sequências', 'duas quadras', 'dois generais'].flatMap((x) => [x, `marca ${x}`, `deu ${x}`, `saiu ${x}`]);
  const daFula = (c) => /^(?:quadra|fula|se[qg]u|trinca)/.test(c); // as que pedem "a", e não "o"
  // As ordens de marcar, só com os pontos que cada casa aceita. "No um", dito depressa, soa "num". "Risca" é a palavra que ele
  // mais perde, então vai com o que soa parecido: o `perguntas.js` entende todas. "Vou arriscar" é conversa, e está aqui para não
  // virar "vou riscar".
  // "Marque", sem estar aqui, chegava como "que", e a marca se perdia. O mesmo vale para "bote" e as outras.
  const RISCA = ['risca', 'risque', 'riscar', 'risco', 'risquei', 'pode riscar', 'vou riscar', 'corta', 'isca', 'pisca'];
  const MANDA = ['marca', 'marque', 'bota', 'bote', 'coloca', 'coloque', 'põe', 'ponha', 'anota', 'anote', 'pode marcar', 'vou marcar', 'deu', 'saiu'];
  // Aqui a ordem vai inteira, com o verbo. Só com "marca um" e "um num", que já estão na lista, ele ouvia "marca o num", porque "marca o" tem
  // muito mais peso. Uma vez basta: repetida, "marca dois num" virava "marca um num", e "falta um" virava "bota um".
  const UM_NO_UM = MANDA.flatMap((m) => [`${m} um num`, `${m} um no um`]);
  const DESFAZ = ['desfaz', 'desfazer', 'pode desfazer', 'desfaz isso', 'desfaz a última', 'desfaz a última marca', 'apaga a última'];
  const ordens = (partida) => P.casas(partida).flatMap((c) => {
    const casa = P.comArtigo(c);
    const nome = casa.slice(2);
    const lugares = [`n${casa}`, ...(c.id === 'n1' ? ['num'] : [])];
    const pontos = P.opcoes(partida, c).map((o) => P.porExtenso(o.pontos));
    return [...['zero', 'pau', 'bota pau', 'mete pau', ...pontos].flatMap((n) => lugares.map((x) => `${n} ${x}`)), ...pontos.map((n) => `${n} pontos n${casa}`), ...pontos.map((n) => `n${casa} ${n}`),
      ...pontos.flatMap((n) => MANDA.map((m) => `${m} ${n}`)), ...RISCA.flatMap((r) => [`${r} ${casa}`, `${r} ${nome}`]), `${casa} riscado`, `apaga ${casa}`, `apaga ${nome}`, `apague ${casa}`, `limpa ${casa}`, `vou arriscar ${casa}`,
      ...(c.tipo === 'fixa' ? [...['marca', 'marque', 'bota', 'bote'].flatMap((m) => [`${m} ${nome}`, `${m} ${casa}`]), `pode marcar ${casa}`, `vou marcar ${casa}`, `deu ${nome}`, `${nome} normal`, `${nome} de mão`, `${casa} de mão`, `marca ${nome} de mão`] : [])];
  });
  // "Marque general" chegava só como "general", que não marca. Quanto mais vezes a frase aparece na lista, mais o Vosk aposta nela,
  // e com oito ele deixa de perder o começo sem inventar marca em "general" dito sozinho.
  // "Pau no general" perde o "pau" ainda mais, e leva mais peso.
  const PESO = 8;
  const PESO_PAU = 20;
  const reforco = (partida) => P.casas(partida).filter((c) => c.tipo === 'fixa').map(P.comArtigo).flatMap((casa) => [
    ...['marca', 'marque', 'bota', 'bote'].flatMap((m) => [`${m} ${casa}`, `${m} ${casa.slice(2)}`]).concat(`zero n${casa}`).flatMap((f) => Array(PESO).fill(f)),
    ...Array(PESO_PAU).fill(`pau n${casa}`),
  ]);
  const CONVERSA = `agora vez sua seu minha meu jogar joga jogo jogou jogada vai vamos vou não sim é foi era está tá eu você ele ela a gente quem quando
    onde como por que porque isso esse essa aqui aí ali lá de do da no na em com sem para mim muito mais menos bem mal novo logo anda hoje ontem amanhã
    ponto pontos dado dados copo mesa ganhou perdeu quero quer tem tinha deu tirei tirou marca marcar passa pega dá olha nossa caramba só já ainda também
    tudo nada vinte trinta quarenta cinquenta dez`.split(/\s+/);

  // Como a palavra soa, por alto: "Nathália" e "natália", "Ygor" e "igor", "Wanda" e "vanda" ficam iguais.
  const som = (palavra) => palavra.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ph/g, 'f').replace(/([tr])h/g, '$1').replace(/^h|h$/g, '').replace(/y/g, 'i').replace(/^u(?=[aeio])|w/g, 'v').replace(/k/g, 'c').replace(/z$/, 's')
    .replace(/([a-z])\1/g, '$1').replace(/[^a-z]/g, '');

  // Lê as palavras que o modelo conhece, de dentro do arquivo Gr.fst. Devolve um mapa do som para as palavras, ou null.
  P.lerPalavras = (bytes) => {
    const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const texto = new TextDecoder();
    const marca = [MARCA & 255, (MARCA >> 8) & 255, (MARCA >> 16) & 255, (MARCA >> 24) & 255];
    try {
      for (let i = bytes.indexOf(marca[0]); i >= 0; i = bytes.indexOf(marca[0], i + 1)) {
        if (marca.some((b, k) => bytes[i + k] !== b)) continue;
        let onde = i + 4;
        const pular = () => { const n = dados.getInt32(onde, true); onde += 4 + n; return bytes.subarray(onde - n, onde); };
        pular(); // o nome da tabela
        onde += 8;
        const quantas = Number(dados.getBigInt64(onde, true));
        onde += 8;
        const mapa = new Map();
        for (let n = 0; n < quantas; n++) {
          const palavra = texto.decode(pular());
          onde += 8;
          const chave = som(palavra);
          if (!chave || /[^\p{L}]/u.test(palavra)) continue;
          if (mapa.has(chave)) mapa.get(chave).push(palavra);
          else mapa.set(chave, [palavra]);
        }
        if (mapa.size) return mapa;
      }
    } catch { /* arquivo em outro formato: segue sem a lista */ }
    return null;
  };

  // As palavras do modelo que soam como esta. Sem nenhuma, junta duas: "Elisangélica" vira "elis angélica".
  const formasDaPalavra = (palavra, conhecidas) => {
    if (/^\d+$/.test(palavra)) return [[...palavra].map((n) => P.escuta.algarismos[n]).join(' ')];
    const chave = som(palavra);
    const iguais = conhecidas.get(chave);
    if (iguais) return [...iguais].sort((a, b) => (b === palavra) - (a === palavra)).slice(0, MAX_FORMAS);
    const pares = [];
    for (let i = 2; i <= chave.length - 2; i++) {
      // A vogal do meio pode valer para os dois lados: "elisa angélica".
      for (const j of /[aeiou]/.test(chave[i - 1]) ? [i, i - 1] : [i]) {
        const [a, b] = [conhecidas.get(chave.slice(0, i)), conhecidas.get(chave.slice(j))];
        if (a && b) pares.push({ forma: `${a[0]} ${b[0]}`, menor: Math.min(i, chave.length - j) });
      }
    }
    return pares.sort((a, b) => b.menor - a.menor).slice(0, MAX_FORMAS).map((x) => x.forma);
  };

  const palavrasDe = (nome) => nome.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim().split(' ').filter(Boolean);

  const formasDoNome = (nome, conhecidas) => {
    const palavras = palavrasDe(nome);
    if (!palavras.length) return [];
    if (!conhecidas) return [palavras.join(' ')];
    return palavras.map((x) => formasDaPalavra(x, conhecidas))
      .reduce((feitas, novas) => feitas.flatMap((a) => novas.map((b) => `${a} ${b}`.trim())).slice(0, MAX_FORMAS * 2), ['']);
  };

  // Ele engole as palavras curtas: "por que eu só perco" chega como "o que eu só perco", e "você é um robô", sem o "é".
  // Sem elas, a frase ouvida e a esperada ficam iguais.
  const semCurtas = (texto) => texto.replace(/(?<!\S)(?:o|a|é|por|esses?)(?!\S)/g, ' ').replace(/ +/g, ' ').trim();

  // `quase` acha a brincadeira esperada pelo que sobra dela sem as palavras curtas. `frases` é o que ele espera ouvir. `nomes` liga cada forma ao nome de verdade. `duvidosos` são os nomes que o modelo não
  // conhece inteiros: podem sair errados ou nem sair.
  P.vocabulario = (partida, conhecidas, comGracas = true, comMarcas = true) => {
    const nomes = [];
    const duvidosos = [];
    const conhece = (texto) => palavrasDe(texto).every((x) => /^\d+$/.test(x) || conhecidas.has(som(x)));
    for (const { nome } of partida.jogadores) {
      const jeitos = [nome, P.falado(partida, nome)];
      const formas = [...new Set(jeitos.flatMap((x) => formasDoNome(x, conhecidas)))];
      nomes.push(...formas.map((forma) => ({ forma, nome })));
      if (!formas.length || (conhecidas && !jeitos.some(conhece))) duvidosos.push(nome);
    }
    nomes.sort((a, b) => b.forma.length - a.forma.length);
    const formas = nomes.map((x) => x.forma);
    const gracas = !comGracas ? [] : [...Object.values(P.GRACAS).flatMap((g) => g.frases), ...P.escuta.gracas(formas)].map((f) => f.toLowerCase().replace(/[,?!]/g, ''));
    const temDuplas = P.casas(partida).some((c) => c.dupla);
    const frases = [...new Set([...P.escuta.perguntas(formas, temDuplas), ...gracas, ...(comMarcas ? P.escuta.ordens(partida, temDuplas, formas) : []), ...P.escuta.CONVERSA, '[unk]']),
      ...(comMarcas ? P.escuta.reforco(partida) : [])];
    return { frases, nomes, duvidosos, quase: new Map(gracas.map((g) => [P.escuta.semCurtas(g), g])) };
  };

  // A brincadeira esperada que ele ouviu quase inteira. Com conversa antes, só vale a que não pode ser parte dela: "perdi
  // porque eu sou ruim" é explicação.
  const completar = (ouvido, quase) => {
    const palavras = P.escuta.semCurtas(ouvido).split(' ');
    for (let i = 0; i === 0 || i <= palavras.length - 3; i++) {
      const frase = quase.get(palavras.slice(i).join(' '));
      if (frase && (i === 0 || P.escuta.SO_BRINCADEIRA.test(frase))) return frase;
    }
    return P.escuta.completar(ouvido);
  };
  // "falta três" continua de fora: a mesa fala isso contando ponto.
  const completarPergunta = (ouvido) => ouvido.replace(/ para a mim$/, ' para mim').replace(/^(o que|que|por que)( ainda)?(?: dá)?(?: é)? bom$/, (tudo, _, ainda = '') => (tudo === 'que bom' ? tudo : `o que${ainda} é bom`))
    .replace(/^ainda é bom$/, 'o que ainda é bom').replace(/^é bom (?=(?:um|dois|três|quatro|cinco|seis)$)/, 'é bom o ').replace(/^por que (?=(?:ainda )?(?:falta|sobrou)$)/, 'o que ');

  // O celular corta o começo da fala: "o que é bom" chega "é bom" ou só "bom", e "é bom o cinco", "bom o cinco". Devolve a pergunta
  // inteira, ou null. Não é `certa` a que também é conversa da mesa, como "bom!" e "boa fula!": essa só vale se a pessoa insistir.
  const CASA_CORTADA = new RegExp(`^(?:[oa] )?(bom|boa) ((?:[oa] )*)(${[...CASAS, ...DUPLAS].sort((a, b) => b.length - a.length).join('|')})$`);
  const meiaPergunta = (ouvido) => {
    const [, elogio, artigo, casa] = ouvido.match(CASA_CORTADA) ?? [];
    if (casa) return { texto: `é bom o ${casa}`, casa, certa: elogio === 'bom' && artigo !== '' };
    const [, bom, resto = ''] = ouvido.match(/^(?:por que )?(é bom|bom|falta)((?: agora| ainda)?(?: (?:pro|pra|para) .+)?)$/) ?? [];
    return bom ? { texto: `o que ${bom === 'bom' ? 'é bom' : bom}${resto}`, certa: bom === 'é bom' } : null;
  };

  // O lugar de um nome que se perdeu: a expressão que acha, com a palavra de antes dele no primeiro grupo, ou null.
  const ondeFaltaNome = (texto, certos) => {
    const alguem = new RegExp(` (?:pro|pra|para)(?: [oa])? (?:${certos}) `);
    const outraCoisa = / (?:pra|para) (?:mim|ela|ele|nós|nos|gente|a gente|eu|que|fazer|marcar|usar|botar|colocar|riscar|desfazer|ganhar|vencer|virar|alcançar|recuperar|tirar|roubar|acabar|terminar) /;
    const perdido = / (pro|(?:pra|para)(?: [oa](?= ))?)(?:(?: \S+){0,3} $| \S+(?= ))/;
    return !alguem.test(texto) && !outraCoisa.test(texto) && perdido.test(texto) ? perdido : null;
  };

  P.escuta = {
    algarismos: POR_EXTENSO,
    CONVERSA,
    SO_BRINCADEIRA: /^(?:você|quem|qual|como|quando|me) /,
    gracas: (nomes) => nomes.flatMap((nome) => ['o', 'a'].flatMap((x) => [`por que ${x} ${nome} é tão ruim`, `por que ${x} ${nome} tem tanta sorte`, `${x} ${nome} tá roubando`])),
    perguntas: (nomes, temDuplas) => {
      const casas = temDuplas ? [...CASAS, ...DUPLAS] : CASAS;
      return [
        ...PERGUNTAS,
        ...nomes.flatMap((nome) => ['pro', 'pra', 'para o', 'para a'].flatMap((x) => [`${x} ${nome}`, `o que falta ${x} ${nome}`, `o que é bom ${x} ${nome}`, `é bom ${x} ${nome}`, `dá ${x} ${nome} ganhar`])),
        ...nomes.flatMap((nome) => ['o', 'a'].flatMap((x) => [`${x} ${nome} ainda pode ganhar`, `${x} ${nome} ainda tem chance`])),
        ...casas.flatMap((c) => [`o ${c} é bom`, `a ${c} é boa`, `${c} é bom`, `${c} ainda dá`, `posso marcar o ${c}`, `falta o ${c}`, `é bom o ${c}`, `o ${c} tá livre`, `a ${c} já foi`]),
        ...casas.filter(daFula).flatMap((c) => [`é bom a ${c}`, `é boa a ${c}`]),
      ];
    },
    ordens: (partida, temDuplas) => [...DESFAZ, ...ordens(partida), ...UM_NO_UM, ...(temDuplas ? DUAS : [])],
    reforco,
    semCurtas,
    completar: completarPergunta,
    meiaPergunta,
    ondeFaltaNome,
  };
  P.meiaPergunta = (ouvido) => P.escuta.meiaPergunta(ouvido);

  // Troca o que ele ouviu pelo nome de verdade. Um nome que o modelo não conhece some ou vira outra palavra: "pro", "pra tinha".
  // Se só um da mesa é assim, é dele que se fala. Senão devolve null: melhor não responder do que responder sobre a pessoa errada.
  P.arrumarOuvido = (ouvido, { nomes, duvidosos, quase }) => {
    let texto = ` ${completar(ouvido, quase)} `;
    for (const { forma, nome } of nomes) texto = texto.replaceAll(` ${forma} `, ` ${nome} `);
    const certos = [...new Set(nomes.map((x) => x.nome))].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '[]';
    const perdido = P.escuta.ondeFaltaNome(texto, certos);
    if (perdido) {
      if (duvidosos.length !== 1) return null;
      texto = texto.replace(perdido, (_, antes) => ` ${antes} ${duvidosos[0]} `);
    }
    return texto.replace(/\[unk\]/g, ' ').replace(/ +/g, ' ').trim() || null;
  };
})();
