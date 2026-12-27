// As perguntas que a mesa faz em voz alta: entender o que o microfone ouviu e montar a resposta. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});
  const POR_EXTENSO = ['', 'um', 'dois', 'tres', 'quatro', 'cinco', 'seis'];
  const FEMININAS = new Set(['fula', 'sequencia', 'quadra', 'trinca', 'menor', 'maior']);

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

  // Entende uma frase. Devolve de quem se pergunta (`j`) e as casas, ou `casas` null quando é a lista toda. Sem pergunta, null.
  P.entender = (partida, texto) => {
    const { j, resto } = acharPessoa(partida, limpar(texto).slice(-200));
    if (j < 0) return null;
    if (LISTA.some((r) => r.test(resto))) return { j, casas: null };
    const fala = semEnganos(resto);
    // O acento separa "e o três?" de "é o três", que é só alguém respondendo.
    const citadas = CASA.map((r) => fala.match(r)?.[1]).find(Boolean) ?? (/^\s*e\s/i.test(texto) ? fala.match(E_TAMBEM)?.[1] : null);
    if (!citadas) return null;
    return { j, casas: [...new Set([...citadas.matchAll(UMA_CASA)].flatMap((m) => {
      const ids = idsDe(m[1]);
      const daCartela = ids.filter((id) => P.casa(partida, id));
      return daCartela.length ? daCartela : ids.slice(0, 1);
    }))] };
  };

  // Entende o que o microfone já ouviu: uma lista de trechos, cada um com as alternativas, da mais provável à menos.
  // Começa pelo trecho mais novo. A pergunta também pode vir partida em dois.
  P.escutar = (partida, trechos) => {
    for (const frase of [...trechos].reverse().flat()) {
      const pedido = P.entender(partida, frase);
      if (pedido) return pedido;
    }
    return trechos.length > 1 ? P.entender(partida, trechos.slice(-2).map((t) => t[0]).join(' ')) : null;
  };

  // ---------- Resposta ----------
  const comArtigo = (casa) => (casa.tipo === 'numero' ? casa.fala : `${FEMININAS.has(casa.id) ? 'a' : 'o'} ${(casa.fala ?? casa.nome).toLowerCase()}`);
  const eBom = (casas, nao = '') => {
    const todasFemininas = casas.every((c) => FEMININAS.has(c.id));
    if (casas.length === 1) return `${nao}é ${todasFemininas ? 'boa' : 'bom'}`;
    return `${nao}são ${todasFemininas ? 'boas' : 'bons'}`;
  };
  const maiuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

  // O texto da resposta e as casas para piscar na cartela. O nome vai entre a casa e o "é bom" de propósito: assim, se o
  // microfone pegar a própria voz, a resposta não vira outra pergunta. Os testes conferem.
  P.responder = (partida, { j, casas }) => {
    const abertas = P.abertas(partida, j);
    if (!casas) return { texto: P.oQueEBom(partida, j), abertas, usadas: [] };
    const daCartela = casas.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!daCartela.length) {
      const nomes = casas.map((id) => P.CARTELAS.completa.casas.find((c) => c.id === id).nome);
      return { texto: `${P.juntarNomes(nomes)} não existe nesta cartela.`, abertas: [], usadas: [] };
    }
    const boas = daCartela.filter((c) => abertas.includes(c));
    const usadas = daCartela.filter((c) => !abertas.includes(c));
    const nome = P.falado(partida, partida.jogadores[j].nome);
    const lista = (cs) => P.juntarNomes(cs.map(comArtigo));
    const texto = boas.length
      ? `${lista(boas)}, ${nome}, ${eBom(boas)}${usadas.length ? `, mas ${lista(usadas)} não` : ''}.`
      : `${lista(usadas)}, ${nome}, ${eBom(usadas, 'não ')}.`;
    return { texto: maiuscula(texto), abertas: boas, usadas };
  };
})();
