// O que a mesa diz em voz alta: entender o que o microfone ouviu, montar a resposta e achar a casa e os pontos de quem manda marcar. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});
  const POR_EXTENSO = ['', 'um', 'dois', 'tres', 'quatro', 'cinco', 'seis'];

  // Tudo em uma forma só: sem acento, sem pontuação e com o número por extenso. Sem acento, "é" e "e" ficam iguais.
  const limpar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\b[1-6]\b/g, (n) => POR_EXTENSO[n]).replace(/\boque\b/g, 'o que');

  // ---------- Perguntas pela lista toda ----------
  const SER = '(?:e|eh|sao|ta|tao|esta|estao|continuam?|ficou|ficaram)';
  // Sem o "é", porque "General e Livre", na lista da Completa, ficaria igual a "general é livre".
  const ESTAR = '(?:ta|tao|esta|estao|continuam?|ficou|ficaram)';
  const ABERTO = '(?:bom|boa|bons|boas|livres?|(?:em )?abert[oa]s?|vag[oa]s?|disponive(?:l|is)|valendo|faltando|sobrando)';
  const MIM = '(?:pra|para) (?:mim|ela|ele|nos|gente|a gente)';
  const ENCHE = `(?: (?:ainda|tambem|ja|nao|so|agora|aqui|ai|la|mais|mesmo|me|nos|eu|ela|ele|a gente|voce|que|e|eh|${MIM}))*`;
  const O_QUE = '(?:^|\\bo )que';
  const QUAL = '\\b(?:qua(?:l|is)|que(?= (?:numero|jogo|jogada|casa)))(?: (?:os|as|sao|numeros?|jogos?|jogadas?|casas?))*';
  const INICIO = `(?:${O_QUE}|${QUAL})`;
  const FAZER = '(?:fazer|marcar|usar|botar|colocar|riscar)';
  const LISTA = [
    `${O_QUE}${ENCHE} (?:${SER}|tem|tenho|temos)(?: de)?${ENCHE} ${ABERTO}\\b`, // o que (ainda) é bom, o que tem de bom
    `${QUAL}${ENCHE}(?: (?:os|as))? ${ABERTO}\\b`, // quais são (os) bons
    `${QUAL}${ENCHE} ${SER}${ENCHE} ${ABERTO}\\b`, // qual tá bom, quais estão abertas
    `${INICIO}${ENCHE} (?:faltam?|faltou|sobrou|sobraram|sobram?|restam?|restou|restaram|servem?)\\b`, // o que falta, quais sobraram
    `${INICIO}${ENCHE} (?:valem?|posso|pode)${ENCHE}$`, // o que ainda vale
    `${INICIO}(?=.*\\bainda\\b)${ENCHE} (?:tem|tenho|temos|da)${ENCHE}$`, // o que eu ainda tenho
    `${INICIO}${ENCHE} (?:posso|pode|podemos|consigo|consegue|da|tem|tenho)(?: (?:pra|para|que|eu|ela|ele|a gente))* ${FAZER}\\b`, // o que dá pra fazer
    `${INICIO}(?=.*\\bnao\\b)${ENCHE} (?:fiz|fez|marquei|marcou|usei|usou|foi)\\b`, // o que eu não fiz
    `${INICIO}${ENCHE} precis[oa](?: (?:de|fazer|marcar))*${ENCHE}$`, // o que eu preciso
    `\\b(?:faltam?|faltou|faltando|sobrou|sobraram|restam?|${SER} (?:bom|bons)|(?:posso|pode|consigo|da pra|da para) ${FAZER})${ENCHE} (?:o que|qua(?:l|is))\\b`, // falta o quê
    '\\bqua(?:l|is)(?: sao| as| minhas)* opcoes\\b',
    `\\b(?:fal[ae]|diz|diga|mostr[ae]|list[ae])(?: (?:ai|todos|todas|${MIM}))* (?:os|as) (?:que )?(?:${SER} )?(?:${ABERTO}|faltam?)\\b`, // fala os bons
  ].map((r) => new RegExp(r));

  // ---------- Quem está ganhando ----------
  const LIDER = [
    '\\bquem(?: e)?(?: que)?(?: (?:ja|ainda|agora))* (?:e|ta|esta|vai|anda|ficou)(?: (?:ja|ainda|agora))* (?:ganhando|vencendo|liderando|na frente|em primeiro|[oa] lider)\\b',
    '\\b(?:como|quanto)(?: e)?(?: que)? (?:ta|esta|anda) (?:o )?(?:jogo|placar)\\b',
    '\\bqual(?: e)?(?: o)? placar\\b',
  ].map((r) => new RegExp(r));

  // ---------- Perguntas por uma casa ----------
  // Cada jeito de chamar a casa e os ids que ele pode ser. Vale o que existir na cartela: "sequência" são duas na Completa.
  const JOGADAS = [
    ['quatro iguais', ['quadra']],
    ['tres iguais', ['trinca']],
    ['cinco iguais', ['general']],
    ['(?:sequencia|seguida)s? (?:menor|pequena|curta|baixa)', ['menor', 'sequencia']],
    ['(?:sequencia|seguida)s? (?:maior|grande|longa|alta)', ['maior', 'sequencia']],
    ['(?:sequencia|seguida)s?', ['sequencia', 'menor', 'maior']],
    ['full (?:hand|house)|ful+a?s?', ['fula']],
    ['quadras?|quadrada|poquer|poker', ['quadra']],
    ['trincas?', ['trinca']],
    ['general|generais', ['general']],
    ['livres?|aleatoria', ['livre']],
  ];
  const NUMEROS = [['uns|um', ['n1']], ['dois', ['n2']], ['tres|treis', ['n3']], ['quatros?', ['n4']], ['cincos?', ['n5']], ['seis', ['n6']]];
  const juntar = (lista) => lista.map(([r]) => r).join('|');
  const JOGADA = `(?:${juntar(JOGADAS)})\\b`;
  const NUMERO = `(?:${juntar(NUMEROS)})\\b`;
  const idsDe = (nome) => [...JOGADAS, ...NUMEROS].find(([r]) => new RegExp(`^(?:${r})$`).test(nome))[1];

  const MEIO = `(?: (?:ainda|tambem|ja|nao|agora|aqui|ai|la|mais|mesmo|${MIM}))*`;
  // Antes do verbo, o número pode vir sozinho: "três é bom". Depois do verbo precisa do artigo, senão
  // "falta um ponto" e "tem três cincos" viram pergunta.
  const ANTES = `(?:(?:os?|as?|um|uma) )?(?:${JOGADA}|${NUMERO})`;
  const DEPOIS = `(?:(?:(?:os?|as?|n[oa]s?|d[oa]|ao|um|uma) )?${JOGADA}|(?:os?|nos?|do|ao) ${NUMERO})`;
  const JA = 'ja (?:foi|foram|era|fiz|fez|marquei|marcou|usei|usou|risquei|riscou)';
  const CASA = [
    `\\b(${ANTES}(?: (?:e|ou) ${ANTES})*)${MEIO} (?:${SER}${MEIO} (?:bom|boa|bons|boas)|${ESTAR}${MEIO} (?:${ABERTO}|riscad[oa]|marcad[oa]|feit[oa]))\\b`, // três é bom, general ainda tá livre
    `\\b(${ANTES}(?: (?:e|ou) ${ANTES})*)${MEIO} (?:servem?|valem?|cabem?|faltam?|da|rola|sobrou|restou|pode|acabou|(?:(?:eu|ela|ele|voce) )?${JA})${MEIO}$`, // general ainda dá, a quadra já foi
    // Aqui só com "ou": a própria voz diz "ainda é bom: o um e o dois".
    `\\b${SER}${MEIO} (?:bom|boa|bons|boas)${MEIO}(?: (?:de|pra|para|fazer|marcar))* (${DEPOIS}(?: ou ${DEPOIS})*)${MEIO}$`, // é bom o três
    `\\b(?:tem|tenho|faltam?|sobrou|restou|resta|posso|pode(?: ser)?|consigo|cabe|vale|serve|da pra|da para|ainda da|da(?= os? ))${MEIO}(?: (?:pra|para|eu|ela|ele|a gente|de|em|ir|jogar|${FAZER}))* (${DEPOIS}(?: (?:e|ou) ${DEPOIS})*)${MEIO}$`, // posso marcar o três
    `\\b(?:${JA}|ja (?:tem|tenho))${MEIO} (${DEPOIS}(?: (?:e|ou) ${DEPOIS})*)${MEIO}$`, // já foi o general
  ].map((r) => new RegExp(r));
  const UMA_CASA = new RegExp(`(?:(?:os?|as?|n[oa]s?|d[oa]|ao|um|uma) )?(${JOGADA}|${NUMERO})`, 'g');
  // "E o general?", logo depois de outra pergunta. Tem que ser a frase inteira.
  const E_TAMBEM = new RegExp(`^e ((?:os?|as?) (?:${JOGADA}|${NUMERO}))${MEIO}$`);
  const SO_CASA = new RegExp(`^(?:${JOGADA}|${NUMERO})$`);

  // Número que não é casa ("vinte e três", "qualquer um", "vocês dois") e o "só falta", que é mais afirmação do que pergunta.
  const semEnganos = (fala) => fala
    .replace(/\b(?:vinte|trinta|quarenta|cinquenta|sessenta|cento) e (?:um|dois|tres|quatro|cinco|seis)\b/g, 'muitos')
    .replace(/\b(?:cada|qualquer|nenhum|algum|mais|menos) um\b/g, 'alguem')
    .replace(/\b(?:nos|voces|eles|elas) (?:dois|tres|quatro)\b/g, 'todos')
    .replace(/\bso faltam?\b/g, 'so');

  // ---------- Marcar em voz alta ----------
  const ATE_DEZENOVE = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta'];
  P.porExtenso = (n) => ATE_DEZENOVE[n] ?? `${DEZENAS[Math.floor(n / 10)]}${n % 10 ? ` e ${ATE_DEZENOVE[n % 10]}` : ''}`;
  const PONTOS_FALADOS = new Map([...Array.from({ length: 60 }, (_, n) => [limpar(P.porExtenso(n)), n]), ['catorze', 14]]);
  const PONTOS = `(\\d{1,3}|${[...PONTOS_FALADOS.keys()].join('|')})`;

  // Marcar errado custa mais do que não ouvir. Por isso a frase inteira tem que ser a ordem, só com palavras soltas em volta, e
  // o nome da jogada sozinho não marca: "general!" e "fiz fula" são conversa da mesa.
  const MANDA = '(?:marca|marque|anota|anote|bota|bote|coloca|coloque|poe|ponha)';
  const POR = `(?:${MANDA}|marcar|marquei|anotar|botar|botei|colocar|coloquei|por)`;
  const SOLTAS = 'e|ai|entao|olha|vai|agora|ok|placar|ei|por favor';
  const ANTES_DA_ORDEM = `^(?:(?:${SOLTAS}) )*`;
  const ANTES_DOS_PONTOS = `^(?:(?:${SOLTAS}|nao(?! ${POR})|isso|certo|ta|pode|vou|eu|ele|ela|sao|foi|deu|fiz|fez|tirei|tirou|${POR}) )*(?:(?:os?|as?|uma?) )?`;
  const FIM = '(?: (?:ai|agora|por favor|placar))*$';
  const MARCAS = [
    { r: `${ANTES_DOS_PONTOS}${PONTOS}(?: pontos?)? (?:n[oa]?s?|em|pr[oa]s?|para [oa]s?) (${JOGADA}|${NUMERO})${FIM}`, ler: (m) => ({ pontos: PONTOS_FALADOS.get(m[1]) ?? Number(m[1]), casa: m[2] }) }, // dezesseis no quatro
    { r: `${ANTES_DOS_PONTOS}(${JOGADA}) (?:de ?maos?|na mao|de boca|de primeira)${FIM}`, ler: (m) => ({ mao: true, casa: m[1] }) }, // fula de mão
    { r: `${ANTES_DA_ORDEM}${MANDA} (?:ai )?(?:(?:os?|as?|n[oa]|uma?) )?(${JOGADA})${FIM}`, ler: (m) => ({ casa: m[1] }) }, // marca a fula
    { r: `${ANTES_DA_ORDEM}(?:vou )?(?:risca|riscar|risque|zera|zerar) (?:(?:os?|as?|n[oa]) )?(${JOGADA}|${NUMERO})${FIM}`, ler: (m) => ({ pontos: 0, casa: m[1] }) }, // risca o general
  ].map(({ r, ler }) => ({ r: new RegExp(r), ler }));

  // Aqui o nome solto no começo ou no fim diz de quem é a marca: "Beto, dezesseis no quatro".
  const nomeSolto = (partida, fala) => {
    for (const [j, x] of partida.jogadores.entries()) {
      const nome = limpar(x.nome);
      if (!nome || SO_CASA.test(nome)) continue;
      const resto = fala.replace(new RegExp(`^${nome} | ${nome}$`), '');
      if (resto !== fala) return { j, resto };
    }
    return null;
  };

  const acharOrdem = (fala) => {
    // O celular escreve "no quatro" como "no quarto" e "no um" como "num".
    const texto = fala.replace(/ (n[oa]s?) quarto$/, ' $1 quatro').replace(/ num$/, ' no um');
    for (const { r, ler } of MARCAS) {
      const m = texto.match(r);
      if (m) return ler(m);
    }
    return null;
  };

  // O que a ordem marca: `{ id, pontos }`. Se não dá para marcar, vem o `aviso` para a tela.
  const lerMarca = (partida, j, { pontos, mao, casa }) => {
    const ids = idsDe(casa);
    const casas = ids.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!casas.length) return { aviso: `${P.CARTELAS.completa.casas.find((c) => c.id === ids[0]).nome} não existe nesta cartela.` };
    const valor = (c) => pontos ?? (c.tipo === 'fixa' ? P.valor(partida, c) + (mao ? partida.boca : 0) : null);
    const boas = casas.filter((c) => valor(c) !== null && P.podeMarcar(partida, c, valor(c)));
    if (!boas.length) return { aviso: pontos === undefined ? `Diga também os pontos: vinte n${P.comArtigo(casas[0])}.` : `Não dá para marcar ${pontos} n${P.comArtigo(casas[0])}.` };
    if (boas.length > 1) return { aviso: `Diga qual: ${boas.map(P.comArtigo).join(' ou ')}.` };
    const [c] = boas;
    const marca = { id: c.id, pontos: valor(c) };
    if (P.abertas(partida, j).includes(c)) return marca;
    return { ...marca, aviso: `${partida.jogadores[j].nome}: ${P.comArtigo(c)} já está ${P.feminina(c) ? 'marcada' : 'marcado'}.` };
  };

  P.dizerMarca = (partida, j, { id, pontos }) => {
    const casa = P.comArtigo(P.casa(partida, id));
    return `${partida.jogadores[j].nome}: ${pontos ? `${pontos} n${casa}` : `riscou ${casa}`}`;
  };

  // A confirmação em voz alta. A casa vem antes dos pontos porque "dezesseis no quatro" é uma ordem, e o microfone pode pegar a
  // própria voz.
  P.falarMarca = (partida, j, { id, pontos }) => {
    const nome = P.falado(partida, partida.jogadores[j].nome);
    const casa = P.comArtigo(P.casa(partida, id));
    return pontos ? `${nome}, n${casa}, ${pontos} ${pontos === 1 ? 'ponto' : 'pontos'}.` : `${nome}, risquei ${casa}.`;
  };

  // Quem não sabe se foi ouvido repete, e quem foi mal ouvido corrige. Só que a vez já é do próximo. Por isso, a mesma casa
  // logo em seguida ainda é da mesma pessoa.
  const REPETIDA = 8000;
  P.ehRepeticao = (marca, ultima, agora) => Boolean(ultima && marca.id === ultima.id && agora - ultima.quando < REPETIDA);

  // "o que falta pro Beto", "a Ana pode fazer general": a pergunta é sobre essa pessoa. Nome solto é só alguém sendo
  // chamado ("Beto, o que é bom?"), e aí vale quem está na vez.
  const acharPessoa = (partida, fala) => {
    const nomes = partida.jogadores.map((x, j) => ({ j, nome: limpar(x.nome) })).filter((x) => x.nome && !SO_CASA.test(x.nome));
    for (const { j, nome } of nomes.sort((a, b) => b.nome.length - a.nome.length)) {
      const citado = new RegExp(`\\b(?:(?:para|pra|pro|do|da|de|o|a) )+${nome}\\b`);
      if (citado.test(fala)) return { j, resto: fala.replace(citado, ' ').replace(/ +/g, ' ').trim() };
    }
    return { j: P.vez(partida), resto: fala };
  };

  // Entende uma frase. Devolve de quem se pergunta (`j`) e as casas, ou `casas` null quando é a lista toda. Quem está ganhando
  // vem com `lider`, e a ordem de marcar, com `marca`. Pergunta de
  // brincadeira vem com o tema em `graca`, e `comGracas` false deixa todas passarem. `comMarcas` false
  // faz o mesmo com as ordens. Sem pergunta, null.
  P.entender = (partida, texto, comGracas = true, comMarcas = true) => {
    const { j, resto } = acharPessoa(partida, limpar(texto).slice(-200));
    if (j < 0) return null;
    const solto = comMarcas ? nomeSolto(partida, resto) : null;
    const ordem = comMarcas ? acharOrdem(solto?.resto ?? resto) : null;
    if (ordem) return { j: solto?.j ?? j, casas: null, marca: lerMarca(partida, solto?.j ?? j, ordem) };
    if (LISTA.some((r) => r.test(resto))) return { j, casas: null };
    if (LIDER.some((r) => r.test(resto))) return { j, casas: null, lider: true };
    const graca = comGracas ? P.acharGraca(resto) : null;
    if (graca && graca !== P.QUALQUER) return { j, casas: null, graca };
    const fala = semEnganos(resto);
    // O acento separa "e o três?" de "é o três", que é só alguém respondendo.
    const citadas = CASA.map((r) => fala.match(r)?.[1]).find(Boolean) ?? (/^\s*e\s/i.test(texto) ? fala.match(E_TAMBEM)?.[1] : null);
    if (!citadas) return graca && { j, casas: null, graca };
    return { j, casas: [...new Set([...citadas.matchAll(UMA_CASA)].flatMap((m) => {
      const ids = idsDe(m[1]);
      const daCartela = ids.filter((id) => P.casa(partida, id));
      return daCartela.length ? daCartela : ids.slice(0, 1);
    }))] };
  };

  // Entende o que o microfone já ouviu: uma lista de trechos, cada um com as alternativas, da mais provável à menos.
  // Começa pelo trecho mais novo. A pergunta também pode vir partida em dois. A brincadeira que serve para qualquer pergunta
  // e a ordem que não dá para marcar só valem se nada mais serviu: "seis no quatro" pode ter sido "dezesseis no quatro".
  P.escutar = (partida, trechos, comGracas = true, comMarcas = true) => {
    const frases = [...trechos].reverse().flat();
    if (trechos.length > 1) frases.push(trechos.slice(-2).map((t) => t[0]).join(' '));
    let reserva = null;
    for (const frase of frases) {
      const pedido = P.entender(partida, frase, comGracas, comMarcas);
      if (pedido && pedido.graca !== P.QUALQUER && !pedido.marca?.aviso) return pedido;
      reserva ??= pedido;
    }
    return reserva;
  };

  // ---------- Exemplos ----------
  // Para a página de frases. Só com palavras que o microfone sem apito também espera ouvir: os testes conferem.
  P.EXEMPLOS = [
    { titulo: 'Marcar os pontos', ajuda: 'Diga os pontos e a casa. Vai para quem está na vez, ou para quem você disser. De mão é a jogada pronta no primeiro lance.', ordem: true,
      frases: ['dezesseis no quatro', 'quatro no um', 'fula de mão', 'general de mão', 'marca a fula', 'vinte na fula', 'risca o general', 'doze no três pro Beto'] },
    { titulo: 'O que ainda é bom', ajuda: 'Responde tudo o que está em aberto para quem está na vez.',
      frases: ['o que é bom', 'o que ainda é bom', 'o que falta', 'o que ainda falta', 'falta o que', 'o que sobrou', 'quais são bons', 'quais faltam', 'quais são as opções',
        'o que eu posso fazer', 'o que eu posso marcar', 'o que dá para fazer', 'o que ainda vale'] },
    { titulo: 'Uma casa só', ajuda: 'Vale para qualquer casa da cartela.',
      frases: ['o três é bom', 'é bom o três', 'o três ainda é bom', 'o três tá livre', 'falta o três', 'posso marcar o três', 'general é bom', 'general ainda dá', 'tem general', 'já foi o general',
        'a quadra é boa', 'quatro iguais é bom', 'a fula já foi', 'a sequência é boa'] },
    { titulo: 'Sobre outra pessoa', ajuda: 'É só dizer o nome de quem joga.',
      frases: ['o que falta pro Beto', 'o que é bom para o Beto', 'o três é bom pro Beto', 'general é bom pro Beto'] },
    { titulo: 'Quem está ganhando', frases: ['quem tá ganhando', 'quem está ganhando', 'quem tá na frente', 'quem está vencendo', 'como tá o jogo', 'qual é o placar'] },
  ];

  // ---------- Resposta ----------
  const eBom = (casas, nao = '') => {
    const todasFemininas = casas.every(P.feminina);
    if (casas.length === 1) return `${nao}é ${todasFemininas ? 'boa' : 'bom'}`;
    return `${nao}são ${todasFemininas ? 'boas' : 'bons'}`;
  };

  // Se o microfone pegar o fim da própria voz, "Ana, o três é bom" parece outra pergunta. É eco quando só fala de casas que
  // a resposta acabou de citar. A pessoa não conta, porque o nome solto na resposta não diz de quem se pergunta.
  P.ehEco = (pedido, respondido) => Boolean(pedido.casas && respondido?.casas) && pedido.casas.every((id) => respondido.casas.includes(id));

  // O texto da resposta, com o nome primeiro, e as casas para piscar na cartela.
  P.responder = (partida, { j, casas, graca, lider }) => {
    if (lider) return { texto: `${P.frase(partida, true)}.`, abertas: [], usadas: [] };
    const nome = P.falado(partida, partida.jogadores[j].nome);
    if (graca) return { texto: P.dizerGraca(graca, nome), abertas: [], usadas: [] };
    const abertas = P.abertas(partida, j);
    if (!casas) return { texto: P.oQueEBom(partida, j), abertas, usadas: [] };
    const daCartela = casas.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!daCartela.length) {
      const nomes = casas.map((id) => P.CARTELAS.completa.casas.find((c) => c.id === id).nome);
      return { texto: `${P.juntarNomes(nomes)} não existe nesta cartela.`, abertas: [], usadas: [] };
    }
    const boas = daCartela.filter((c) => abertas.includes(c));
    const usadas = daCartela.filter((c) => !abertas.includes(c));
    const lista = (cs) => P.juntarNomes(cs.map(P.comArtigo));
    const texto = boas.length
      ? `${nome}, ${lista(boas)} ${eBom(boas)}${usadas.length ? `, mas ${lista(usadas)} não` : ''}.`
      : `${nome}, ${lista(usadas)} ${eBom(usadas, 'não ')}.`;
    return { texto, abertas: boas, usadas };
  };
})();
