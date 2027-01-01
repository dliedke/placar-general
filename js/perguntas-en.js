// O que a mesa diz em voz alta, em inglês. Troca as funções de `P.gramatica`, do `perguntas.js`, e só age com o app em inglês. Não é a tradução
// das frases em português, porque em inglês se pergunta e se manda de outro jeito. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = globalThis.Placar;
  if (!P.ingles) return;
  const POR_EXTENSO = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
  const regras = (lista) => lista.map((r) => new RegExp(r));
  const trocar = (trocas) => (fala) => trocas.reduce((texto, [r, certo]) => texto.replace(typeof r === 'string' ? new RegExp(`\\b(?:${r})\\b`, 'g') : r, certo), fala);

  // Tudo em uma forma só: sem acento, sem pontuação, sem contração e com o número por extenso. "4s" e "4's" são "fours".
  const semContracao = trocar([
    ['i ?ll', 'i will'], ['im', 'i am'], [/\b(what|who|that|it|there|here|where|how|he|she)s\b/g, '$1 is'], [/\b(what|you|they|who)re\b/g, '$1 are'], [/\b(i|you|we|they)ve\b/g, '$1 have'],
    ['cant|cannot', 'can not'], ['wont', 'will not'], [/\b(do|does|did|is|are|was|have|has|could|would|should)nt\b/g, '$1 not'], ['lets', 'let us'],
    ['gonna', 'going to'], ['gotta', 'got to'], ['wanna', 'want to'], ['gimme', 'give me'], ['1st', 'first'], ['thats', 'that is'],
  ]);
  // O Chrome escreve "sixteen on four" como se fosse hora, ou versículo do evangelho de Marcos: "16:04", "mark 12:6". Vira uma palavra só,
  // "16h4", e a peça `hora`, mais embaixo, decide se é uma marca. "It's 10:05" é mesmo a hora.
  const HORA = /(?<!\b(?:is|its|it's|at|by|until|till|around|about|before|after|since|past|[:.\d]) ?)\b(\d{1,2}) ?: ?0?([1-6])\b(?! ?(?:[ap]\.? ?m\b|o'?clock|[:.]\d))/g;
  const limpar = (texto) => semContracao(texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(HORA, '$1h$2').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim())
    .replace(/\b([1-6])(s?)\b/g, (_, n, s) => `${POR_EXTENSO[n]}${s && (n === '6' ? 'es' : 's')}`);

  // ---------- As casas ----------
  const KIND = 'of a kinds?';
  const FULL = 'full (?:houses?|boats?|hands?)|boats?';
  const QUADS = `fours? ${KIND}|quads?`;
  const GENERALS = `generals?|fives? ${KIND}|yaht?zees?`;
  const JOGADAS = [
    [`double (?:${FULL}|full)`, ['fulaDupla']],
    ['double straights?', ['sequenciaDupla']],
    [`double (?:${QUADS})`, ['quadraDupla']],
    [`double (?:${GENERALS})`, ['generalDuplo']],
    [`threes? ${KIND}|trips|triples?|triplets?`, ['trinca']],
    [QUADS, ['quadra']],
    [GENERALS, ['general']],
    ['(?:small|little|short|low|lower) straights?', ['menor', 'sequencia']],
    ['(?:large|big|long|high|higher) straights?', ['maior', 'sequencia']],
    ['straights?', ['sequencia', 'menor', 'maior']],
    [`${FULL}|full`, ['fula']],
    ['chance', ['livre']],
  ];
  const NUMEROS = [['ones|aces|one|ace', ['n1']], ['twos|deuces|two|deuce', ['n2']], ['threes|treys|three', ['n3']], ['fours|four', ['n4']], ['fives|five', ['n5']], ['sixes|six', ['n6']]];
  const PLURAL = '(?:ones|aces|twos|deuces|threes|treys|fours|fives|sixes)\\b';
  const juntar = (lista) => lista.map(([r]) => r).join('|');
  const JOGADA = `(?:${juntar(JOGADAS)})\\b`;
  const NUMERO = `(?:${juntar(NUMEROS)})\\b`;
  const idsDe = (nome) => [...JOGADAS, ...NUMEROS].find(([r]) => new RegExp(`^(?:${r})$`).test(nome))[1];
  const SO_CASA = new RegExp(`^(?:${JOGADA}|${NUMERO})$`);

  // Os jeitos de ouvir mal o nome das jogadas, e os de dizer a dupla: "two full houses", "full house twice", "two quads".
  const arrumar = trocar([
    [/\b(three|free|tree|four|for|fore|fort|forth|fourth|forward|forever|foot|footer|food|photo|five)(s?) (?:of |off |on |or |other |our |all |to )?(?:a |the |one |our )?(?:kinds?|kinda|kine|kinder|coins?|same)\b/g, (_, n, s) => `${{ three: 'three', free: 'three', tree: 'three', five: 'five' }[n] ?? 'four'}${s} of a kind`],
    ['(?:full|fool|foo|fu|ful|pull|fall|four|for) ?(?:house|houses|horse|hose|how|hows|has|hash|ash|haus|hause)', 'full house'],
    ['streets?|straits?|straight (?:one|line)|straighten', 'straight'], ['squads?|quats|quod|quads?', 'quads'],
    ['generale|genera|generally|generic|journal|gentle|general hall|generalla|generators?|generate|generates|genaro|gennaro|janero|janeiro|jenaro', 'general'],
  ]);
  const DUAS = `((?:${FULL}|${QUADS}|${GENERALS}|straights?))`;
  const duplas = trocar([
    [new RegExp(`\\b(?:a )?(?:two|pair of|couple of) ${DUAS}\\b`, 'g'), 'double $1'],
    [new RegExp(`(?<!\\bdouble )\\b${DUAS} (?:twice|doubled?|times two)\\b`, 'g'), 'double $1'],
  ]);
  const juntarDuplas = (partida, fala) => (P.casas(partida).some((c) => c.dupla) ? duplas(arrumar(fala)) : arrumar(fala));

  // ---------- Perguntas pela lista toda ----------
  const ALGUEM = '(?:i|we|you|they|he|she)';
  const MIM = 'for (?:me|us|him|her|them|you|they)';
  const ENCHE = `(?: (?:still|also|already|now|right now|here|there|else|all|even|just|exactly|actually|really|currently|the|that|again|at this point|${MIM}))*`;
  const CASAS = '(?:boxes|box|ones?|numbers?|plays?|categor(?:y|ies)|options?|things?|scores?|slots?|spots?|rows?)';
  const LIVRE = '(?:good|open|free|available|left|left over|empty|missing|remaining|unfilled|unmarked|unused|playable|possible)';
  const FIM = `(?: (?:still|now|right now|here|there|then|again|already|please|guys|everyone|today|tonight|anymore|any more|for now|at this point|on (?:my|the|their) card|to (?:me|play|mark|score|fill|fill in|roll|get|do|use|take)|${MIM}))*$`;
  const FAZER = '(?:do|mark|score|fill|fill in|take|use|play|get|scratch|put|make|roll|go for|cross out|cross off)';
  const QUAL = `\\b(?:what|which)(?: (?:of|the|${CASAS}))*`;
  const LISTA = regras([
    `${QUAL}${ENCHE}(?: (?:is|are|am|of))?(?: ${ALGUEM})?${ENCHE} ${LIVRE}(?: ${CASAS})?${FIM}`, // what's still good, which ones are open, what am I missing
    `\\bwhat${ENCHE} (?:do|does|did)${ENCHE} ${ALGUEM}${ENCHE} (?:need|lack|miss)${FIM}`, // what do I still need
    `\\bwhat${ENCHE} (?:do|does|have|has)${ENCHE} ${ALGUEM}${ENCHE} (?:have|has|got)${ENCHE} (?:${LIVRE}|to ${FAZER})${FIM}`, // what do I have left, what have I got left
    `\\bwhat(?=.*\\bstill\\b)${ENCHE} (?:do|does|have|has)${ENCHE} ${ALGUEM}${ENCHE} (?:have|has|got)${FIM}`, // what do I still have
    `${QUAL}${ENCHE} (?:can|could|may)${ENCHE} ${ALGUEM}${ENCHE} ${FAZER}${FIM}`, // what can I still mark
    `${QUAL}(?=.*\\bnot\\b)${ENCHE} (?:have|has|did)(?: not)?${ENCHE} ${ALGUEM}(?: not)?${ENCHE} (?:done|filled|filled in|marked|scored|used|got|gotten|played|taken|do|fill|mark|score|use)${FIM}`, // what haven't I done
    `\\bwhat${ENCHE} (?:remains|works|counts|fits)${FIM}`, // what remains
    `\\bwhat(?: (?:are|is))?(?: (?:my|our|the|their|your))? options?\\b`, // what are my options
    `^(?:(?:please|hey|ok|okay|so|scorecard|can you|could you) )*(?:tell|show|give|read|list|say)(?: (?:me|us|all|out|the|my|their))* ${LIVRE} ${CASAS}${FIM}`, // show me the open boxes
  ]);

  // ---------- Quem está ganhando ----------
  // "Scorecard, make a comment". É a frase inteira. O Chrome troca "comment" por palavra parecida, e isso só vale depois de "make a" ou de "give us a".
  const CHAMANDO = '(?:(?:hey|hi|hello|ok|okay|so|and|now|please|well|come on|the|scorecard|score card|can you|could you|will you|would you|you) )*';
  const SOBRE = '(?:on|about) (?:that|this|it|the (?:game|play|match|table|last play|last one|round)|that (?:one|play)|this (?:one|play|game))';
  const ENFIM = `(?: (?:please|now|again|then|too|scorecard|score card|for (?:me|us)|to (?:me|us)|${SOBRE}))*$`;
  const COMENTA = regras([
    `^${CHAMANDO}(?:make|give|drop|say|add|share|let us (?:hear|have)|i want|we want|i would like|how about|do you have|have you got|any)(?: (?:me|us|a|an|another|one|more|any|some|your|quick|funny|new|nice))* comments?${ENFIM}`,
    `^${CHAMANDO}(?:make|give)(?: (?:me|us))? (?:a|an|another|one more) (?:common|commons|comet|commend|command|coming|come and|come in)${ENFIM}`,
    `^${CHAMANDO}(?:a|another|one more|(?:scorecard|score card)(?: a)?) comments?${ENFIM}`,
    `^${CHAMANDO}(?:comment|common|commend)(?: (?:something|a bit))?(?: ${SOBRE})${ENFIM}`,
    `^${CHAMANDO}(?:scorecard|score card) ${CHAMANDO}(?:comment|(?:say|tell (?:me|us)) (?:something|anything)|speak(?: up)?|talk(?: to (?:me|us))?)${ENFIM}`,
    `^${CHAMANDO}(?:say|tell (?:me|us)) (?:something|anything) (?:scorecard|score card)$`,
  ]);

  const LIDER = regras([
    `\\bwho(?: (?:is|has|have|got))?${ENCHE} (?:winning|leading|ahead|in (?:the )?(?:lead|front)|in first(?: place)?|on top|the leader|lead|most points|highest score|best score)\\b`,
    `\\bwhat(?: (?:is|are))? the (?:current |latest )?(?:scores?|standings|scoreboard|totals?)${FIM}`,
    `^(?:(?:and|so|hey|ok|okay|scorecard) )*how(?: (?:is|are))? (?:the (?:game|score|match)|it|we|everyone|everybody)(?: (?:going|looking|doing))?${FIM}`,
  ]);

  // ---------- Se ainda dá para ganhar ----------
  // É a frase inteira. "Will I win" e "who is going to win" ficam para a brincadeira, e "you can still win" é conversa.
  const GANHAR = '(?:win|catch up|come back|make it|turn (?:it|this) around|take the lead|recover|(?:catch|beat) (?:him|her|them|they|you))';
  const AINDA = '(?: (?:still|even|possibly|really|actually))*';
  const CHANCE = [
    `can (?:i|we|they)${AINDA} ${GANHAR}`, // can I still win
    `can ${ALGUEM} still ${GANHAR}`,
    `is it${AINDA} possible(?: ${MIM})? to ${GANHAR}`, // is it still possible to win
    `(?:do|does|have|has|is)${AINDA} (?:${ALGUEM}|there)${AINDA}(?: (?:have|got|stand))?${AINDA}(?: (?:a|an|any|some))? chances?(?: left)?(?: ${MIM})?(?: (?:to|of) (?:${GANHAR}|winning|catching up))?`, // do I still have a chance
    `(?:am|are|is) ${ALGUEM} still in (?:it|this|the game|the running)`, // am I still in it
    `how (?:much|many|far)(?: (?:more|points|behind|else))*(?: (?:do|does|am|are|is))? ${ALGUEM}(?: (?:still|need|behind|losing by|points|more))*(?: (?:to|for) (?:${GANHAR}|the win))?`, // how many points do I need to win
    `what (?:do|does) ${ALGUEM}(?: still)? need (?:to|for) (?:${GANHAR}|the win)`,
  ].map((r) => new RegExp(`^(?:(?:and|but|so|hey|ok|okay|well|then|now|scorecard) )*${r}(?: (?:this|it|game|the game|now|still|from here|at this point|anymore|any more|today|tonight))*$`));

  // ---------- De quem é a vez ----------
  // Só pergunta: "it's Beto's turn" e "my turn" são a mesa avisando, e não pedem resposta.
  const VEZ_ = '(?:turn|go|roll|throw|move)';
  const JOGA = '(?:goes|plays|rolls|throws|go|play|roll|throw|playing|rolling|throwing|going|up|starts|starting)';
  const QUEM = '\\bwho(?: (?:is|are|will|does|gets|has|the|it|one|player|supposed|going|to|be|that|should|must))*';
  const PROXIMO = regras([
    `\\b(?:who|whose|who is|who has)(?: ${VEZ_})?(?: (?:is|comes|${JOGA}|the|it|will|be|going|to|player|one|gets))* (?:next|after|afterwards|after (?:that|this|him|her|them|me|you))(?: after)?${FIM}`, // who's next, who plays after Beto
    '\\b(?:next|after (?:that|this))(?: (?:is|up|comes|player))* who$', // next is who
  ]);
  const VEZ = regras([
    `\\b(?:whose|who is|who has)(?: (?:the|it))* ${VEZ_}\\b(?: (?:is|it|now|again))*${FIM}`, // whose turn is it
    `${QUEM} ${JOGA}(?: (?:first|the dice|dice))?${FIM}`, // who plays now, who's up
    `\\bwho(?: (?:is|it))+ now${FIM}`, // who is it now
    `\\bwhich player(?: (?:is|it|goes|plays|rolls|up))+${FIM}`,
    `\\bwho (?:is the current player|has (?:got )?the dice)${FIM}`,
    `^(?:(?:and|so|hey|ok|okay|scorecard|wait) )*is it (?:my|our|their|his|her|your) ${VEZ_}(?: yet)?${FIM}`, // is it my turn
  ]);
  const acharVez = (texto, citado) => {
    const daFala = (jeitos) => jeitos.find((r) => r.test(texto));
    const [vez, jeito] = [['depois', daFala(PROXIMO)], ['agora', daFala(VEZ)]].find((x) => x[1]) ?? [];
    return { vez: vez === 'depois' && citado ? 'depoisDele' : vez, sobra: jeito ? texto.replace(jeito, ' ').replace(/ +/g, ' ').trim() : texto };
  };

  // ---------- Perguntas por uma casa ----------
  // "Three" sozinho é conta ou dado: "one left", "I need three". A casa é "the three", "threes" ou o nome da jogada.
  const UMA = `(?:(?:(?:the|my|a|any|their|that) )?${JOGADA}|(?:(?:the|my|any|their) )?${PLURAL}|(?:the|my|their) ${NUMERO})`;
  const UMAS = `(${UMA}(?: (?:and|or) ${UMA})*)`;
  const DA_MESA = '(?:i|we|they|he|she)'; // "do you need fours?" é uma pessoa perguntando para a outra
  const ABERTA = '(?:good|open|free|available|left|empty|possible|unmarked|unused|playable)';
  const JA_FOI = '(?:taken|used|used up|filled|filled in|full|done|gone|scratched|crossed out|crossed off|marked|closed)';
  const COMECO = '^(?:(?:and|so|hey|ok|okay|scorecard|wait) )*';
  const CASA = regras([
    `\\b(?:is|are|was|were)(?: (?:still|even))? (${UMA}(?: (?:and|or) ${UMA})*|${NUMERO})${ENCHE} (?:${ABERTA}|${JA_FOI}|missing)\\b(?! enough)`, // is the three good, are threes still open
    `${COMECO}${UMAS}${ENCHE} (?:${ABERTA}|${JA_FOI})${FIM}`, // general still good. "The general is good" é alguém contando, e a própria resposta
    `\\b(?:can|could|may|do|does|should)(?: not)? ${DA_MESA}${ENCHE}(?: (?:need|have|want))?${ENCHE}(?: to)?(?: ${FAZER})?${ENCHE}(?: (?:something |anything |it )?(?:on|in))? ${UMAS}(?: ${LIVRE})?${FIM}`, // can I still mark the three, do I need threes
    `\\b(?:did|have|has)(?: not)? ${DA_MESA}${ENCHE} (?:do|done|mark|marked|score|scored|fill|filled|filled in|fill in|use|used|take|taken|play|played|scratch|scratched|got|have)${ENCHE} ${UMAS}(?: ${LIVRE})?${FIM}`, // have I already done the general
    `\\b(?:am|are|is) ${DA_MESA}${ENCHE} missing ${UMAS}${FIM}`, // am I missing the general
    `\\b(?:is|are) there${ENCHE} ${UMAS} ${LIVRE}${FIM}`, // are there any fours left
    `\\bdo(?:es)? ${UMAS}${ENCHE} (?:work|count|fit)${FIM}`, // does the general still count
  ]);
  // "And the general?", "what about threes?": logo depois de outra pergunta. Tem que ser a frase inteira.
  const E_TAMBEM = new RegExp(`^(?:and|(?:and )?(?:what|how) about) ${UMAS}${FIM}`);
  const UMA_CASA = new RegExp(`(${JOGADA}|${NUMERO})`, 'g');
  // "That one", "twenty one", "you two" e "take a chance" não são casa.
  const semEnganos = trocar([
    ['(?:this|that|last|which|each|any|every|no|good|nice|great|lucky|easy|tough|bad|first|next|other|another|same|right|wrong|big|new) one', 'something'], ['one (?:more|day|time|moment|second|minute|of (?:us|you|them|these|those))', 'something'],
    ['(?:you|us|we|those|these|them) (?:two|three|four)', 'everyone'],
    ['(?:a|any|no|my|your|every|another|last|second|fat|slim|by|his|her|our|their) chance', 'luck'],
  ]);

  const semContas = trocar([['(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)(?: and)? (?:one|two|three|four|five|six)', 'many']]);

  // ---------- Marcar em voz alta ----------
  const ATE_DEZENOVE = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const DEZENAS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  P.porExtenso = (n) => ATE_DEZENOVE[n] ?? (n >= 100 ? `one hundred${n > 100 ? ` ${P.porExtenso(n - 100)}` : ''}` : `${DEZENAS[Math.floor(n / 10)]}${n % 10 ? ` ${ATE_DEZENOVE[n % 10]}` : ''}`);
  const MAIS_PONTOS = 110; // o general de mão, com dez dados
  const PONTOS_FALADOS = new Map(Array.from({ length: MAIS_PONTOS + 1 }, (_, n) => n).flatMap((n) => {
    const nome = P.porExtenso(n);
    return (n < 100 ? [nome] : ['one hundred', 'a hundred', 'hundred'].flatMap((cem) => [nome.replace('one hundred', cem), nome.replace('one hundred ', `${cem} and `)])).map((x) => [x, n]);
  }));
  const PONTOS = `(?:\\d{1,3}|${[...PONTOS_FALADOS.keys()].sort((a, b) => b.length - a.length).join('|')})`;

  // Em inglês vários números soam como outra palavra: "for" e "four", "to" e "two", "won" e "one", "ate" e "eight".
  const NO = '(?:on|in|under|at|from)(?: (?:the|my|his|her|their))?';
  const DEPOIS_DO_NO = (palavras) => new RegExp(`(?<=\\b(?:${NO}|(?:for|to) (?:the|my|his|her|their)) )(?:${palavras})\\b(?! (?:the|my|his|her|their|a|of|${PONTOS}|${PLURAL}|${JOGADA})\\b)`, 'g');
  const ANTES_DO_NO = (palavras) => new RegExp(`\\b(?:${palavras})(?= (?:points? )?${NO}\\b)`, 'g');
  // Quem fala com sotaque puxa o T, troca o TH por T ou D, engole o fim da palavra e põe um I onde não tem, e o Chrome escreve a palavra que ele
  // conhece: "scratch the twos" chegou "scratch the juice" e "the tooth", "6 on twos", "6 on truth", e "mark full house first roll", "Mike Full
  // House first row". Cada troca só vale onde não atrapalha a conversa: no lugar da casa, dos pontos ou do verbo.
  const SOA_COMO = new Map([
    ['ones', 'won|wons|wan|wans|wand|wands|once|want|wants|ounce|ounces|one s|wine|wines|wing|wings|when|owns|own|juan|worm|worms|warns|huns|guns|runs|wall|walls'],
    ['twos', 'to|too|toos|two s|tu|tooth|truth|truths|true|through|threw|juice|tool|tools|tube|tubes|tows|toes|tour|tours|tune|tunes|tuna|chew|chews|choo|choos|choose|chose|choice|shoe|shoes|jew|jews|use|youth|due|dues|dude|deuces|dos|zoo|zoos|stew|stool|news|tutu|2nd'],
    ['threes', 'tree|trees|tris|trish|trick|tricks|treat|treats|tries|try|free|frees|freeze|freezer|fries|three s|thread|threads|tea|teas|tease|teeth|these|please|cheese|tray|trays|trace|dream|dreams|priest|chris|greece|grease|breeze|thirst|3rd'],
    ['fours', 'for|fore|ford|fords|floor|floors|force|forces|forest|fort|forts|forth|fourth|four s|fork|forks|form|forms|foe|foes|phone|phones|fall|falls|false|fool|fools|fox|far|voice|voices|4th'],
    ['fives', 'hive|hives|vibe|vibes|five s|wife|wives|file|files|live|lives|life|fife|fifes|fifth|fifths|fight|fights|fine|fines|fire|fires|fly|flies|pipe|pipes|knives|drive|drives|dives|vice|face|faces|thigh|thighs|5v|5th'],
    ['sixes', 'sex|sexes|sexy|sick|sicks|sics|success|sixties|sixth|sixths|six s|six is|seats is|sec|secs|seek|seeks|seat|seats|sits|socks|sakes|excess|access|exes|taxes|texas|cigs|6c|6th'],
  ].flatMap(([casa, palavras]) => palavras.split('|').map((x) => [x, casa])));
  const SOAM = `(${[...SOA_COMO.keys()].sort((a, b) => b.length - a.length).join('|')})(?= (?:for|now|ok|okay)\\b| please$|$)`;
  const PELO_SOM = (_, antes, x) => `${antes} ${SOA_COMO.get(x)}`;
  const DEPOIS_DE_MARK = (palavras) => new RegExp(`(?<=\\bmark )(?:${palavras})(?= ${NO}\\b)`, 'g');
  const O_QUE_SE_MARCA = `(?:\\d|(?:${PONTOS}|${PLURAL}|${JOGADA})\\b|general|full|straight|double|quads)`;
  const TROCAS = trocar([
    [/\bonto$/g, 'on two'], [/\b(?:ate)\b/g, 'eight'], [/\b(?:hey|all) (?=scratch|mark|zero)/g, ''],
    // Os verbos.
    [`(?:mock|marked|marks|marc|marco|marcos|mar|mars|mart|march|market(?! straight)|marky|markey|marki|mike|mikey|mickey|mick|mic|mack|mackey|mac|max|mach|machi|mako|maco|matt|merck|murk|muck|park|bark|dark|ark|arc)(?= (?:(?:the|a|an|down|me|is|it|that) )*(?:${O_QUE_SE_MARCA}|[a-z]+ (?:on|in)\\b))`, 'mark'],
    [`make(?= (?:the )?${O_QUE_SE_MARCA})`, 'mark'], // "make a general" é conversa
    [new RegExp(`\\bmark (?:is|his|he|e) (?=${O_QUE_SE_MARCA})`, 'g'), 'mark '], // "marki sixteen"
    [/\b(mark|scratch|strike)((?: (?:the|a|down))?) (?:street|streets|stretch|stage|state|stay|stitch|strange|strike|trade|stray|strict|stride|stripe|string|strip)\b/g, '$1$2 straight'],
    ['scratches|scratching|scratched|scrap|scrapped|scrape|scratchy|scotch|stretch|sketch|stash|crash|just catch', 'scratch'],
    [new RegExp(`\\bscared(?: to)?(?= the (?:${PLURAL}|${NUMERO}|${JOGADA}|${SOAM}))`, 'g'), 'scratch'], [new RegExp(`^(?:catch|ratch|cratch)(?= the (?:${PLURAL}|${NUMERO}|${JOGADA})$)`, 'g'), 'scratch'],
    [new RegExp(`\\b(on|in|under|scratch|strike|mark) (?:that|this|these|those|da) (?=(?:${PLURAL}|${NUMERO}|${JOGADA}|${SOAM}))`, 'g'), '$1 the '], // "16 on that force"
    // Os pontos, entre "mark" e "on".
    [DEPOIS_DE_MARK('hit|h|each|aid|age|eat|hate'), 'eight'], [DEPOIS_DE_MARK('(?:it )?(?:then|than|tan|tin|den|ton|done|pen)'), 'ten'], [/^then(?= on (?:the )?(?:fives|five|twos|two|ones|one)$)/g, 'ten'],
    [DEPOIS_DE_MARK('dirty|thirsty|daily|early|data|party'), 'thirty'], [/^(?:dirty|thirsty|daily)(?= on\b)/g, 'thirty'], [DEPOIS_DE_MARK('plenty|twenties'), 'twenty'], [DEPOIS_DE_MARK('twelfth|12th|delve|shelve'), 'twelve'],
    [DEPOIS_DE_MARK('foot|food|fort|floor|force'), 'four'], [DEPOIS_DE_MARK('find|fine|fight|file|wife'), 'five'], [DEPOIS_DE_MARK('line|mine|night|nigh'), 'nine'], [DEPOIS_DE_MARK('chew|true|shoe|tooth|tu'), 'two'], [DEPOIS_DE_MARK('when|want|woman'), 'one'],
    [ANTES_DO_NO('for|fore|ford'), 'four'], [ANTES_DO_NO('to|too'), 'two'], [ANTES_DO_NO('won|wan|wand'), 'one'], [ANTES_DO_NO('tree|free'), 'three'], [ANTES_DO_NO('sex|sick|sicks'), 'six'],
    [/\b(?:nothing|nada|zilch|zip|nil|no points)(?= (?:on|in|for|at)\b)/g, 'zero'],
    // O "on" do meio: "mark 12 or 6", "mark 12 one 6". Sem "mark", só se vier a casa no plural: "12 0 6s", "3 1 that 3s".
    [new RegExp(`\\b(mark ${PONTOS}) (?:(?:own|oh|o|0|zero|one|and|an|a|in|on|un|um|or|all|other|under|yonder|at|out of|that|the|home|don) )+(?=(?:${PLURAL}|${NUMERO})(?: |$)|${SOAM})`, 'g'), '$1 on '],
    [new RegExp(`^(${PONTOS}) (?:own|oh|o|0|zero|one|under|yonder|out of)(?: (?:the|that|at|a))? (?=${PLURAL}$)`, 'g'), '$1 on '],
    // A casa.
    [new RegExp(`\\b(${PONTOS}(?: points?)? (?:${NO}|on a)) ${SOAM}`, 'g'), PELO_SOM],
    [new RegExp(`\\b((?:scratch|cross out|cross off|strike|erase|clear)(?: the)?) ${SOAM}`, 'g'), PELO_SOM],
    [DEPOIS_DO_NO('for|fore|ford|floor|force|forest|fort|fourth|fours'), 'fours'], [DEPOIS_DO_NO('to|too|tool|tools|tubes|twos|tows|toes'), 'twos'], [DEPOIS_DO_NO('won|wan|wand|once|wants|wons|want|ounce'), 'ones'],
    [DEPOIS_DO_NO('tree|trees|free|freeze|freeze|threads|three s'), 'threes'], [DEPOIS_DO_NO('hives|vibes|five s|wives|files|live|lives'), 'fives'], [DEPOIS_DO_NO('sex|sexes|sick|sics|sicks|success|sixties|sixth|sixths|six s'), 'sixes'],
    // O "first roll".
    ['first (?:rows?|roles?|rope|roses?|robe|raw|road|rules?|holes?|hall|haul|whole|world|wrote|ro|low|goal|ball|bowl|wall|stroll|rolled|draw)', 'first roll'],
    [new RegExp(`\\b(${JOGADA})((?: (?:on|in|at))?(?: (?:the|my|a))?) (?:first|face|faced|facey|fish|fist|fast|force|forced|fourth|forest|thirst|verse|feast|frost|burst|phase)(?: (?:to|two|you|your|the|she|of))? (?:rolls?|rows?|roles?|ro|rules?|holes?|hold|hall|haul|whole|wall|wool|howl|who|ho|how|all)\\b`, 'g'), '$1$2 first roll'],
  ]);

  // As peças de uma ordem. O que não está aqui é conversa em volta dela.
  const PECAS = [
    ['normal', 'normal|regular|plain|ordinary|not (?:on|from|in) the first (?:roll|throw|try|go)'],
    ['mao', '(?:(?:on|in|from|off|with|at) )?(?:(?:the|my|his|her|their|our|a|very) )*(?:first|single|one) (?:rolls?|throws?|try|shots?|go|toss)|right away|(?:right )?off the bat|served'],
    ['primeiro', 'first'], // o "roll" se perdeu
    ['risca', '(?:scratch|strike|cross|x)(?: (?:out|off))?|crossed(?: (?:out|off))?|struck(?: out)?|zero(?:ed)? out|sacrifice|dump'],
    ['apaga', 'erased?|clear(?:ed)?(?: out)?|deleted?|removed?|undo|unmark|unscratch|reset|wipe(?: out)?|cancel'],
    ['jogada', JOGADA],
    ['plural', PLURAL],
    ['hora', '\\d{1,2}h[1-6]|\\d{2,3}[1-6]s?'], // "16:04" e "1604", que são "16 on 4"
    ['numero', PONTOS],
    ['pede', '(?:give|get) (?:me|us)|come on'], // "give me a general!" é torcida
    ['manda', '(?:mark|put|write|note|jot|chalk|log|take|fill)(?: (?:down|up|in))?|marked|marking|puts|putting|scor(?:e|es|ed|ing)|wrote|enter(?:ed)?|add(?:ed)?|record|gives?|gave|takes|taking|took|places?|placed|book|uses?|using|count|register'],
    ['fez', '(?:have |has )?(?:just )?(?:got|gets|rolled|rolls|made|makes|threw|hit)'],
    ['quer', 'wants?'],
    ['nao', '(?:do|does|did|will|would|can|could|should|am) not|not|never'],
    ['solta', `(?:can|could|would|will) you|please|(?:it|that|this) is|(?:i|we|you|he|she|they) will|i am|i would like to|going to|go ahead(?: and)?|let (?:me|us)|for(?= ${PONTOS}(?: points?)? (?:on|in|at|under|to)\\b)|(?:for|to) (?:me|him|her|them|us|they)\\b|me|him|her|them|us|they|i|we|he|she|you|and|so|ok|okay|now|then|hey|oh|yeah|yes|yep|alright|all right|well|just|a|an|the|my|his|their|our|your|points?|box|boxes|row|line|column|slot|down|up|go|goes|to(?= (?:mark|put|score|scratch|cross|strike|write|enter|add|erase|clear)\\b)|scorecard|scoreboard|total|this time|it`],
    ['em', 'on|in|into|onto|under|to|for|at|as|from'],
    ['de', 'of|with'],
    ['fora', '[a-z0-9]+'],
  ].map(([tipo, r]) => [tipo, new RegExp(`(?:${r})(?![a-z0-9])`, 'y')]);
  const MUDA_O_SENTIDO = /^(?:if|wish|want.*|almost|nearly|had|ha(?:ve|s|ving)|need.*|who.*|what.*|which|when.*|where|why|how|can|could|should|would|will|do|does|did|is|are|was|were|be|been|may|might|must|maybe|perhaps|th(?:ink|ought).*|guess|hop(?:e|ing)|already|worth|good|better|best|bad|worse|worst|because|cause|ever|still|yet|until|unless|than|instead|imagine|suppose|last|yesterday|before|earlier|previous.*|tr(?:y|ied|ying)|aim.*|left|missing|remain.*|or|no(?:body|one)|someone|always|usually|once|remember|only)$/;

  const pecasDe = (fala) => P.separarPecas(TROCAS(semEnganos(fala)), PECAS);

  // Lê uma ordem sem nada em volta. `clara` é a que não se confunde com conversa: tem pontos e casa, "first roll" ou "scratch".
  const ler = (pecas, partida) => {
    const tem = (tipo) => pecas.some((p) => p.tipo === tipo);
    const onde = (p) => pecas.indexOf(p);
    const artigo = (p) => p.texto === 'one' && !p.em && /jogada|risca/.test(pecas[onde(p) + 1]?.tipo) && !pecas[onde(p) + 1].em; // "one general"
    // "For sixteen" e "with sixteen" ainda são os pontos, porque não há casa 16. "General of sixes" só diz quais dados.
    const contas = pecas.filter((p) => p.tipo === 'numero' && !artigo(p)).map((p) => ({ p, n: PONTOS_FALADOS.get(p.texto) ?? Number(p.texto) }))
      .filter((c) => !(c.p.de && c.n <= 6)).map((c) => ({ ...c, em: c.p.em && c.n >= 1 && c.n <= 6 }));
    const plurais = pecas.filter((p) => p.tipo === 'plural' && !p.de).map((p) => ({ p, em: p.em, n: Number(idsDe(p.texto)[0].slice(1)) }));
    const jogadas = pecas.filter((p) => p.tipo === 'jogada');
    if (jogadas.length > 1 || plurais.length > 1 || (jogadas.length && plurais.length) || (tem('quer') && !tem('manda') && !tem('risca'))) return null;
    const numero = (n) => (n >= 1 && n <= 6 ? [`n${n}`] : null);
    const cabe = (n, casa) => numero(casa) && P.podeMarcar(partida, P.casa(partida, `n${casa}`), n);
    const hora = pecas.find((p) => p.tipo === 'hora');
    if (hora) { // sem "mark", só vale se for a frase inteira
      if (hora.em || contas.length || plurais.length || jogadas.length || tem('apaga') || tem('risca')) return null;
      const [, resto, casa] = hora.texto.match(/^(\d+)h?([1-6])s?$/);
      // O "on" vira 0 ou 1: "mark 1206" e "mark 1213" são 12. Sem nada no meio, "mark 126".
      const pontos = (hora.texto.includes('h') ? [resto] : [resto.replace(/[01]$/, ''), resto.replace(/[01]{2}$/, ''), resto]).map(Number).find((n) => n && cabe(n, Number(casa)));
      return pontos && (tem('manda') || /h|\d\d0\d/.test(hora.texto)) ? { ids: numero(Number(casa)), pontos, clara: tem('manda') } : null; // "105" sozinho é alguém somando
    }
    const [jogada] = jogadas;
    const [plural] = plurais;

    if (tem('apaga') || tem('risca')) { // "erase the fours", "scratch the general", "x on the threes"
      const verbo = pecas.find((p) => /apaga|risca/.test(p.tipo));
      const numeros = [...contas.filter((c) => c.n), ...plurais];
      const lugares = tem('apaga') && numeros.some((c) => c.em) ? numeros.filter((c) => c.em) : numeros;
      const ids = jogada ? (numeros.length && !tem('apaga') ? null : idsDe(jogada.texto)) : lugares.length === 1 ? numero(lugares[0].n) : null;
      const antes = onde(verbo) < onde(jogada ?? lugares[0]?.p); // "the fours are clear" não manda nada
      if (!ids || (verbo.tipo === 'apaga' && !antes)) return null;
      return verbo.tipo === 'apaga' ? { ids, apaga: true, clara: true } : { ids, pontos: 0, clara: antes, jeito: 'risca' };
    }
    if (jogada) {
      const mao = tem('mao') || (tem('primeiro') && tem('manda'));
      const ordem = { ids: idsDe(jogada.texto), mao, clara: mao, jeito: mao ? 'mao' : 'jogada' };
      if (!contas.length) return mao || ((tem('manda') || tem('fez') || tem('normal')) && !tem('pede')) ? ordem : null;
      const antes = onde(contas[0].p) < onde(jogada);
      if (contas.length > 1 || contas[0].em || (antes && !jogada.em && !tem('manda'))) return null;
      return { ...ordem, pontos: contas[0].n, clara: mao || jogada.em || tem('manda'), jeito: mao ? 'mao' : antes ? undefined : 'casa' };
    }
    if (contas.length === 1 && plural && !plural.em && !contas[0].em) {
      const [{ n, p }] = contas;
      const ids = numero(plural.n);
      if (onde(p) > onde(plural.p)) return { ids, pontos: n, clara: tem('manda'), jeito: 'casa' }; // "fours, sixteen"
      if (!n) return { ids, pontos: 0 }; // "zero threes"
      const soma = n * plural.n; // "mark three fives" são quinze, e "mark sixteen fours", dezesseis
      return tem('manda') ? { ids, pontos: P.podeMarcar(partida, P.casa(partida, ids[0]), soma) ? soma : n } : null;
    }
    if (contas.length === 2 && !plural && !contas.some((c) => c.em) && contas[0].n === 0) return { ids: numero(contas[1].n), pontos: 0 }; // "zero three"
    // "Mark 12 on 6" também chega sem o "on": "mark 12 6". Só um dos dois números pode ser a casa, porque o outro tem que ser múltiplo dele.
    if (contas.length === 2 && !plural && !contas.some((c) => c.em) && tem('manda')) {
      const [a, b] = contas.map((c) => c.n);
      return cabe(a, b) ? { ids: numero(b), pontos: a, clara: true } : cabe(b, a) ? { ids: numero(a), pontos: b, clara: true, jeito: 'casa' } : null;
    }
    const lugares = [...contas, ...plurais].filter((c) => c.em);
    const pontos = contas.filter((c) => !c.em);
    if (lugares.length !== 1 || pontos.length !== 1 || !numero(lugares[0].n)) return null;
    return { ids: numero(lugares[0].n), pontos: pontos[0].n, clara: true, jeito: onde(lugares[0].p) < onde(pontos[0].p) ? 'casa' : undefined };
  };

  // "Sixteen" e "sixty" soam quase iguais. Se só um deles cabe na casa, é esse.
  const PARECIDOS = new Map([[13, 30], [14, 40], [15, 50], [16, 60], [17, 70], [18, 80], [19, 90], [12, 20]].flatMap(([a, b]) => [[a, b], [b, a]]));
  const acharOrdem = (fala, partida) => {
    const ordem = P.ordemNasPecas(pecasDe(fala), (pecas) => ler(pecas, partida), MUDA_O_SENTIDO);
    if (!ordem?.ids) return null;
    const cabe = (n) => P.casas(partida).some((c) => (ordem.ids.includes(c.id) || (c.dupla && ordem.ids.some((id) => c.id.startsWith(id)))) && P.podeMarcar(partida, c, n));
    const outro = PARECIDOS.get(ordem.pontos);
    return outro && !cabe(ordem.pontos) && cabe(outro) ? { ...ordem, pontos: outro } : ordem;
  };

  // "Undo", sem dizer a casa, é o botão Desfazer. Tem que ser a frase inteira.
  const DESFAZ = /^(?:(?:and|ok|okay|hey|oh|no|oops|sorry|wait|please|scorecard|can you|could you|wrong|that is wrong) )*(?:(?:undo|undue|undone|un do|on do|ando|and do(?= that$))(?: (?:that|it|this|the|my|last|one|mark|move|score|turn|play))*|take (?:that|it) back|(?:erase|delete|remove|cancel|clear) (?:the |my |that )?last(?: (?:one|mark|move|score|turn|play))?)(?: (?:please|now))*$/;

  // ---------- De quem se fala ----------
  // O nome no meio da frase diz de quem é: "what's good for Beto", "can Beto still win", "Beto's turn", "give Beto 16 on the 4". No lugar dele fica
  // um "they", para as frases acima servirem. Solto no começo ou no fim é só alguém sendo chamado. `citado` é a palavra de antes.
  const acharPessoa = (partida, fala) => {
    const nomes = partida.jogadores.map((x, j) => ({ j, nome: limpar(x.nome) })).filter((x) => x.nome && !SO_CASA.test(x.nome));
    for (const { j, nome } of nomes.sort((a, b) => b.nome.length - a.nome.length)) {
      const quase = nome === 'mark' ? '' : '|will|would'; // "I will mark", com alguém chamado Mark na mesa
      for (const [jeito, novo] of [
        [`\\b(after) ${nome}s?\\b(?: turn)?`, '$1'],
        [`\\b(${nome}s)(?= [a-z])`, 'their'],
        [`\\b(${nome})(?= (?:turn|card|options?|chances?|score|last)\\b)`, 'their'],
        [`\\b(for|about|with) ${nome}\\b`, ' '],
        [`\\b(is|are|can|could|does|do|did|has|have|should|give|gives|gave|put|let${quase}|(?:mark|put|write)(?= ${nome} down)) ${nome}\\b`, '$1 they'],
      ]) {
        const r = new RegExp(jeito);
        const citado = fala.match(r)?.[1];
        if (citado) return { j, citado, resto: fala.replace(r, novo).replace(/ +/g, ' ').trim() };
      }
    }
    return { j: P.vez(partida), resto: fala };
  };

  // Aqui o nome solto no começo ou no fim diz de quem é a marca: "Beto, 16 on the 4", "Beto got a full house". Quem se chama Mark
  // não pode ficar com toda ordem que começa por "mark".
  const nomeSolto = (partida, fala) => {
    for (const [j, x] of partida.jogadores.entries()) {
      const nome = limpar(x.nome);
      if (!nome || SO_CASA.test(nome)) continue;
      const resto = fala.replace(new RegExp(`^${nome} ${nome === 'mark' ? '(?=(?:got|gets|rolled|scores?|scratch|mark|takes) )' : ''}| ${nome}$`), '');
      if (resto !== fala) return { j, resto };
    }
    return null;
  };

  // O que a voz repete ao confirmar: "3 on ones", "full house on the first roll", "scratched the general".
  const repetir = (partida, j, { id, pontos }, jeito, comNome, citado) => {
    const c = P.casa(partida, id);
    const casa = P.comArtigo(c);
    const fixa = c.tipo === 'fixa';
    const dito = pontos === null ? `erased ${casa}`
      : jeito === 'risca' ? `scratched ${casa}`
      : fixa && jeito === 'mao' ? `${P.semArtigo(c)} on the first roll`
      : fixa && jeito === 'jogada' ? P.semArtigo(c)
      : jeito === 'casa' ? `${casa}, ${pontos || 'zero'}`
      : `${pontos || 'zero'} on ${casa}`;
    if (!comNome) return dito;
    const nome = P.falado(partida, partida.jogadores[j].nome);
    return citado === 'for' ? `${dito} for ${nome}` : `${nome}, ${dito}`;
  };

  Object.assign(P.gramatica, {
    limpar,
    juntarDuplas,
    acharPessoa,
    nomeSolto,
    acharVez,
    acharOrdem,
    pecasDe,
    idsDe,
    repetir,
    ehDesfaz: (fala) => DESFAZ.test(fala),
    ehLista: (fala, solta) => LISTA.some((r) => r.test(fala) || r.test(solta)), // "what's good, Beto?"
    ehLider: (fala) => LIDER.some((r) => r.test(fala)),
    acharComenta: (fala) => (!COMENTA.some((r) => r.test(fala)) ? null : /\b(?:on|about) (?:that|this|it|the (?:play|last play|last one))\b(?! game)/.test(fala) ? 'jogada' : /\b(?:game|match|table|round)\b/.test(fala) ? 'jogo' : 'tudo'),
    ehChance: (fala, solta) => CHANCE.some((r) => r.test(solta)),
    casasCitadas: (fala) => {
      const frase = semContas(semEnganos(fala));
      const inteiras = CASA.map((r) => frase.match(r)?.[1]).find(Boolean);
      const citadas = inteiras ?? frase.match(E_TAMBEM)?.[1];
      return citadas ? { casas: [...citadas.matchAll(UMA_CASA)].map((m) => idsDe(m[1])), tambem: !inteiras } : null;
    },
  });

  // ---------- Exemplos ----------
  P.EXEMPLOS = [
    { titulo: 'Marking points', ajuda: 'Say the points and the box. They go to whoever\'s turn it is, or to the person you name. First roll is when the play comes ready on the first roll.', ordem: true,
      frases: ['sixteen on the fours', 'sixteen on the four', 'four on the ones', 'mark one on the ones', 'put three on the ones', 'fours sixteen', 'full house on the first roll', 'general on the first roll', 'mark the full house', 'got a full house', 'twenty on the full house', 'scratch the general', 'scratch the threes', 'cross out the threes', 'zero on the threes', 'twelve on the threes for Beto', 'erase the fours', 'erase the full house', 'undo', 'undo the last one'] },
    { titulo: 'Doubles, with ten dice', ajuda: 'Say "double" before the name of the play. Without it, the regular one counts. It works in questions too: "is the double general good?".', ordem: true, duplas: true,
      frases: ['mark the double full house', 'mark the double general', 'double four of a kind on the first roll', 'eighty on the double four of a kind', 'got a double straight', 'got two straights', 'scratch the double straight', 'zero on the double general', 'erase the double full house'] },
    { titulo: 'What is still good', ajuda: 'Answers with every open box of whoever\'s turn it is.',
      frases: ['what\'s good', 'what\'s still good', 'what\'s left', 'what\'s still open', 'what do I need', 'what do I still need', 'what do I have left', 'which ones are good', 'which ones are open', 'what are my options',
        'what can I do', 'what can I mark', 'what can I still mark', 'what am I missing'] },
    { titulo: 'Just one box', ajuda: 'Works for any box on the card.',
      frases: ['is the three good', 'are the threes good', 'are threes still good', 'are threes open', 'do I need the threes', 'can I mark the threes', 'is the general good', 'is the general still good', 'can I still mark the general', 'is the general taken',
        'is four of a kind good', 'is the full house taken', 'is the straight good'] },
    { titulo: 'About someone else', ajuda: 'Just say the player\'s name.',
      frases: ['what\'s left for Beto', 'what\'s good for Beto', 'are the threes good for Beto', 'is the general good for Beto'] },
    { titulo: 'Whose turn it is',
      frases: ['whose turn is it', 'whose turn is it now', 'who\'s up', 'who plays now', 'who\'s playing', 'who goes now', 'is it my turn', 'who\'s next', 'who plays next', 'who plays after Beto'] },
    { titulo: 'Who is winning', frases: ['who\'s winning', 'who is winning', 'who\'s ahead', 'who\'s in the lead', 'what\'s the score', 'how\'s the game going'] },
    { titulo: 'If you can still win', ajuda: 'Works out the gap and what the person can still score.',
      frases: ['can I still win', 'can I catch up', 'do I still have a chance', 'is it still possible to win', 'how many points do I need to win', 'can Beto still win'] },
    { titulo: 'Asking for a comment', ajuda: 'It comments on the last play or the game, or gives a tip. It works with the chatty scorecard off too.', pedido: true,
      frases: ['scorecard, make a comment', 'make a comment', 'make another comment', 'give us a comment', 'comment on that', 'comment on the game', 'scorecard, say something'] },
  ];
})();
