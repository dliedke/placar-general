// As palavras que o ouvido sem apito espera ouvir em inglês. Troca as partes de `P.escuta`, do `vocabulario.js`, e só age com o app em inglês.
// Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = globalThis.Placar;
  if (!P.ingles) return;

  const PERGUNTAS = ['what\'s good', 'what is good', 'what\'s still good', 'what is still good', 'what\'s good now', 'what\'s good for me', 'what\'s left', 'what\'s left for me', 'what\'s still open', 'what\'s open', 'what\'s missing',
    'what do i need', 'what do i still need', 'what do i have left', 'which ones are good', 'which ones are open', 'which ones are left', 'what are my options', 'what can i do', 'what can i mark', 'what can i still mark', 'what can i still do', 'what am i missing',
    'who\'s winning', 'who is winning', 'who\'s ahead', 'who\'s in the lead', 'who\'s leading', 'what\'s the score', 'how\'s the game going',
    'whose turn is it', 'whose turn is it now', 'who\'s up', 'who plays now', 'who\'s playing', 'who goes now', 'is it my turn', 'who\'s next', 'who is next', 'who plays next', 'who goes next', 'who\'s up next',
    'can i still win', 'can i win', 'can i catch up', 'can i still catch up', 'do i still have a chance', 'is it still possible to win', 'how many points do i need to win',
    'make a comment', 'scorecard make a comment', 'make another comment', 'give us a comment', 'comment on that', 'comment on the game', 'scorecard say something', 'say something scorecard'];
  const NUMEROS = [['ones', 'one'], ['twos', 'two'], ['threes', 'three'], ['fours', 'four'], ['fives', 'five'], ['sixes', 'six']];
  const JOGADAS = ['general', 'four of a kind', 'full house', 'straight', 'three of a kind', 'small straight', 'large straight', 'chance'];
  const DUPLAS = ['double full house', 'double straight', 'double four of a kind', 'double general'];
  // Só quando a cartela tem duplas.
  const DUAS = ['two full houses', 'two straights', 'two four of a kinds', 'two generals'].flatMap((x) => [x, `mark ${x}`, `got ${x}`]);
  const MANDA = ['mark', 'put', 'score', 'i got', 'got', 'give me', 'i\'ll take'];
  // "X on the threes" fica de fora de propósito: "six on the twos" sem o começo saía "x on the twos", que risca.
  const RISCA = ['scratch', 'i\'ll scratch', 'cross out', 'strike'];
  const DESFAZ = ['undo', 'undo that', 'undo it', 'undo the last one', 'take that back', 'erase the last one'];
  const numeroDe = (c) => NUMEROS[Number(c.id.slice(1)) - 1];
  const ordens = (partida, nomes) => P.casas(partida).flatMap((c) => {
    const nome = P.semArtigo(c).toLowerCase();
    const formas = c.tipo === 'numero' ? [nome, `the ${nome}`, `the ${numeroDe(c)[1]}`] : [nome, `the ${nome}`];
    const pontos = P.opcoes(partida, c).map((o) => P.porExtenso(o.pontos));
    return [
      ...['zero', 'nothing', ...pontos].flatMap((n) => formas.map((x) => `${n} on ${x}`)), ...pontos.map((n) => `${n} points on ${formas[1]}`), ...pontos.flatMap((n) => [`on ${formas[1]} ${n}`, `${nome} ${n}`]),
      ...pontos.flatMap((n) => MANDA.map((m) => `${m} ${n} on`)), ...RISCA.flatMap((r) => formas.map((x) => `${r} ${x}`)), ...['erase', 'clear', 'undo'].flatMap((a) => formas.map((x) => `${a} ${x}`)),
      ...nomes.map((n) => `on ${formas[1]} for ${n}`),
      ...(c.tipo === 'fixa' ? [`mark ${nome}`, `mark the ${nome}`, `got a ${nome}`, `i got a ${nome}`, `put the ${nome}`, `${nome} on the first roll`, `${nome} first roll`, `first roll ${nome}`, `mark the ${nome} on the first roll`, `regular ${nome}`] : []),
    ];
  });
  const PESO = 8;
  const reforco = (partida) => P.casas(partida).filter((c) => c.tipo === 'fixa').map((c) => P.semArtigo(c).toLowerCase()).flatMap((nome) => [`mark the ${nome}`, `scratch the ${nome}`].flatMap((f) => Array(PESO).fill(f)));
  const CONVERSA = `now turn your his her my mine play game played goes going go come on yes no is was it the a this that here there these those i you he she we they them me him everyone who when
    where how why because what which of in at to for with without very much more less well bad new soon today tonight tomorrow yesterday last
    point points die dice roll rolled cup table won lost win lose want wants have has had got get take took pass give look wow damn only already still also
    all nothing everything almost maybe should could would if need again twenty thirty forty fifty ten nice good great please okay`.split(/\s+/);

  const semCurtas = (texto) => texto.replace(/(?<!\S)(?:a|an|the|is|are|am|do|does|it|so|to|of)(?!\S)/g, ' ').replace(/ +/g, ' ').trim();

  // O celular corta o começo da fala: "what can I mark" chega "can I mark", e "what's good", só "good". São `certas` as que ninguém diz na
  // conversa. As outras só valem repetidas, sobre a mesma coisa (`casa`). "Are the threes good" sem o "are" o `perguntas-en.js` já entende.
  const METADES = [
    [/^(?:am )?i missing$/, 'what am i missing', true],
    [/^(can i(?: still)? (?:do|mark)|do i(?: still)? need|do i have left|are my options)$/, 'what $1', true],
    [/^still (good|open|left)$/, 'what\'s still $1', true],
    [/^(?:\S+ )?ones are (good|open|left)$/, 'which ones are $1', true],
    [/^(good|left) for (.+)$/, 'what\'s $1 for $2', true],
    [/^(?:still )?possible to win$/, 'is it still possible to win', true],
    [/^(?:\S+ )?points do i need to win$/, 'how many points do i need to win', true],
    [/^(plays|goes) (next|now|after .+)$/, 'who $1 $2', true],
    [/^(?:the )?turn is it(?: now)?$/, 'whose turn is it', true],
    [/^(?:\S+ )?the game going$/, 'how\'s the game going', true],
    [/^(?:\S+ )?(?:in )?the lead$/, 'who\'s in the lead', false, 'winning'],
    [/^(?:is )?(?:winning|ahead)$/, 'who\'s winning', false, 'winning'],
    [/^(good|left)(?: now)?$/, 'what\'s $1', false, 'good'],
    [/^next$/, 'who\'s next', false, 'next'],
  ];
  const CASA_CORTADA = new RegExp(`^(?:the )?(${[...NUMEROS.map((x) => x[1]), ...DUPLAS, ...JOGADAS].join('|')}) (still )?(good|open|taken)$`);
  const meiaPergunta = (ouvido) => {
    const [, casa, ainda = '', livre] = ouvido.match(CASA_CORTADA) ?? [];
    if (casa) return { texto: `is the ${casa} ${ainda}${livre}`, casa, certa: true };
    const [jeito, inteira, certa, assunto] = METADES.find(([r]) => r.test(ouvido)) ?? [];
    return jeito ? { texto: ouvido.replace(jeito, inteira), certa, ...(assunto && { casa: assunto }) } : null;
  };

  // O "are" do começo soa como "four", e o "how's", como "house".
  const COMECOS = [[/^(?:four|for|our|or|why) (?=(?:the )?(?:ones|twos|threes|fours|fives|sixes) (?:still )?(?:good|open|taken|left)\b)/, 'are '], [/^(?:house|who's) (?=the game going)/, 'how\'s ']];

  Object.assign(P.escuta, {
    algarismos: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
    CONVERSA,
    SO_BRINCADEIRA: /^(?:you|who|which|how|when|tell) /,
    gracas: (nomes) => nomes.flatMap((nome) => [`why is ${nome} so bad`, `why is ${nome} so lucky`, `is ${nome} cheating`, `${nome} is cheating`]),
    perguntas: (nomes, temDuplas) => [
      ...PERGUNTAS,
      ...nomes.flatMap((nome) => [`for ${nome}`, `what's good for ${nome}`, `what's left for ${nome}`, `what does ${nome} need`, `good for ${nome}`, `can ${nome} still win`, `can ${nome} win`, `does ${nome} still have a chance`, `who plays after ${nome}`]),
      ...NUMEROS.flatMap(([muitos, um]) => [`are the ${muitos} good`, `are ${muitos} good`, `are ${muitos} still good`, `are the ${muitos} open`, `is the ${um} good`, `is the ${um} still good`, `is the ${um} open`, `${muitos} still good`, `do i need the ${muitos}`, `can i mark the ${muitos}`, `can i still mark the ${muitos}`, `what about the ${muitos}`]),
      ...[...JOGADAS, ...(temDuplas ? DUPLAS : [])].flatMap((c) => [`is the ${c} good`, `is ${c} good`, `is the ${c} still good`, `is the ${c} open`, `is the ${c} taken`, `${c} still good`, `do i need the ${c}`, `can i mark the ${c}`, `can i still mark the ${c}`, `what about the ${c}`]),
    ],
    ordens: (partida, temDuplas, nomes) => [...DESFAZ, ...ordens(partida, nomes), ...(temDuplas ? DUAS : [])],
    reforco,
    semCurtas,
    completar: (ouvido) => COMECOS.reduce((texto, [r, certo]) => texto.replace(r, certo), ouvido),
    meiaPergunta,
    // "What's good for", e nada depois, ou uma palavra que não é nome. "On for" é o quatro.
    ondeFaltaNome: (texto, certos) => {
      const perdido = /(?<! (?:on|in|the|okay|so)) (for)(?: (?!(?:me|us|him|her|them|it|you|now|good|that|this|all|everyone|what|sure|real|fun|zero|ten|twelve|fifteen|twenty|thirty|forty|fifty|sixty|eighty|hundred|\S+teen)\b)\S+)? $/;
      return !new RegExp(` for (?:${certos}) `).test(texto) && / \S+ for /.test(texto) && perdido.test(texto) ? perdido : null;
    },
  });
})();
