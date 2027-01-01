// O que a mesa diz em voz alta: entender o que o microfone ouviu, montar a resposta e achar a casa e os pontos de quem manda marcar. Não toca no DOM, porque os testes carregam no Node.
// O que depende da língua fica em `P.gramatica`, mais embaixo. O `perguntas-en.js` troca essas funções quando o app está em inglês.
(() => {
  const P = (globalThis.Placar ??= {});
  const t = P.t;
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

  // ---------- Pedir um comentário ----------
  // "Placar, faça um comentário". É a frase inteira: "ele fez um comentário", "sem comentários" e "não comenta nada" são conversa. "Fala
  // alguma coisa" só vale chamando o placar, porque a mesa também diz isso. "Fala o placar" não é pedido de comentário.
  const CHAMANDO = '(?:(?:ei|oi|ola|e|ai|entao|agora|vai|olha|gente|por favor|o|placard?|placa|voce|pode|quero|queria|da (?:pra|para)|me) )*';
  const SOBRE = '(?:(?:sobre|d?[oae]|n[oa]) )?(?:o |a |esse |essa |esta |este )?(?:jogo|partida|mesa|jogada|rodada)';
  const ENFIM = `(?:ai|agora|placard?|placa|entao|vai|por favor|mais|de novo|bem|legal|engracad[oa]|${MIM}|pr[ao]s? (?:mesa|galera|turma)|(?:sobre )?(?:isso|essa|dessa)|${SOBRE})`;
  const COMENTA = [
    `^${CHAMANDO}(?:faz|faca|fazer|fassa|da|de|dar|manda|mande|mandar|solta|solte|diz|diga|dizer|fala|fale|falar|tem|ouvir|quero|queria)(?: (?:ai|me|nos|um|uns|outro|mais|algum|alguns|novo|${MIM}))* comentarios?(?: ${ENFIM})*$`,
    `^${CHAMANDO}(?:um|outro|mais um|algum|placard?|placa) comentarios?(?: ${ENFIM})*$`,
    `^${CHAMANDO}(?:comenta|comente|comentar)(?: (?:alguma coisa|algo|qualquer coisa|um pouco|${ENFIM}))+$`,
    `^${CHAMANDO}(?:placard?|placa) ${CHAMANDO}(?:comenta|comente|comentar)$`,
    `^${CHAMANDO}placard? ${CHAMANDO}(?:fala|fale|falar|diz|diga|dizer)(?: (?:alguma coisa|algo|qualquer coisa|um pouco|${ENFIM}))*$`,
    `^${CHAMANDO}(?:fala|fale|falar|diz|diga|dizer)(?: ai)? (?:alguma coisa|algo|qualquer coisa)(?: ai)? placard?$`,
  ].map((r) => new RegExp(r));

  // ---------- Se ainda dá para ganhar ----------
  // É a frase inteira: "dá para ganhar tempo", "ele pode ganhar" e "não dá mais para ganhar" são conversa. "Será que eu ganho" fica para a brincadeira.
  const ALGUEM = '(?:eu|ela|ele|voce|a gente|nos)';
  const GANHAR = '(?:ganhar|vencer|virar|alcancar|recuperar)';
  const ANTES_DA_CHANCE = `^(?:(?:e|ai|mas|entao|gente|placar|ei|oi|olha|sera que|${ALGUEM}) )*`;
  const FIM_DA_CHANCE = '(?: (?:ainda|esse|este|essa|esta|o|a|jogo|partida|placar|isso|agora|mais|hoje))*$';
  const CHANCE = [
    `(?:ainda )*(?:da|tem como|tem jeito|da tempo)(?: ainda)?(?: (?:de|pra|para|mim|${ALGUEM}))* ${GANHAR}`, // ainda dá para ganhar, tem como virar
    `(?=.*\\bainda\\b)(?:ainda )?(?:posso|pode|podemos|consigo|consegue)(?: ainda)? ${GANHAR}`, // eu ainda posso ganhar
    `(?:ainda )*(?:tenho|tem|temos|existe|ha)(?: (?:ainda|alguma|uma|mais))* chances?(?: (?:de|pra|para|mim|${ALGUEM}))*(?: ${GANHAR})?`, // eu ainda tenho chance
    `(?:(?:falta|faltam|preciso|precisa)(?: de)? )?quant(?:o|os)(?: (?:pontos?|e|que|ainda|me|${ALGUEM}))*(?: (?:falta|faltam|preciso|precisa))?(?: (?:de|fazer|pra|para|mim|${ALGUEM}))* ${GANHAR}`, // quanto falta para virar
  ].map((r) => new RegExp(`${ANTES_DA_CHANCE}${r}${FIM_DA_CHANCE}`));
  const SO_GANHAR = new RegExp(`^(?:ta )?${GANHAR}$`); // "pro Beto ganhar?", quando o microfone engole o "dá"

  // ---------- De quem é a vez ----------
  // Pergunta sempre com "quem" ou "qual": "é a vez do Beto" e "agora sou eu" são a mesa avisando, e não pedem resposta.
  const QUEM = '\\b(?:quem|qual|que(?= (?:jogador|pessoa)))(?: (?:e|eh|era|que|ta|esta|vai|vem|ser|sera|agora|ja|mesmo|[oa]|da|na|de|com|tem|jogador|jogadora|pessoa))*';
  const FECHA = '(?: (?:agora|mesmo|ai|aqui|gente|pessoal|hein|ne|ja|entao|jogar|jogador|jogadora|pessoa|da vez|na mesa|(?:de|por) (?:mim|voce|favor)))*$';
  const JOGAR = '(?:joga|jogar|jogando|lanca|lancar|lancando|rola|rolar|rolando|comeca|comecar)(?: (?:os|o) (?:dados?|copo))?';
  const PROXIMO = [
    `${QUEM} (?:proxim[oa]|depois|em seguida|a seguir|seguinte)(?: [ao] jogar| disso| del[ea]| dess[ea])?${FECHA}`, // quem é o próximo, quem vem depois
    `${QUEM} joga(?:r)? (?:depois|em seguida|a seguir)(?: disso| del[ea]| dess[ea])?${FECHA}`, // quem joga depois
    '\\b(?:proxim[oa]|depois)(?: (?:e|eh|vem|jogador|jogadora|a jogar|joga|agora))* quem(?: (?:e|eh|vem|joga))*$', // o próximo é quem
  ].map((r) => new RegExp(r));
  const VEZ = [
    `${QUEM} vez\\b(?! (?:que|d[aeo] (?!jogar|lancar|rolar)))`, // de quem é a vez, quem tá na vez, qual o jogador da vez
    '\\bvez(?: (?:e|eh|agora|ta|esta))* (?:de|com|pra|para) quem\\b', // é a vez de quem
    `\\b(?:quem|qual(?: e| [oa])* (?:jogador|jogadora|pessoa)|que (?:jogador|pessoa))(?: (?:e|eh|era|que|ta|esta|vai|mesmo|joga|jogar|jogando|marca|tem que|deve|precisa|[oa]|jogador|jogadora|pessoa))* agora${FECHA}`, // quem é agora, quem vai agora
    '\\bagora(?: (?:e|eh|vai|joga|com|de|pra))* quem(?: (?:e|eh|que|vai|joga|jogar))*$', // agora é quem
    `${QUEM} atual${FECHA}`, // quem é o jogador atual
    `^(?:(?:e|ai|entao|gente|placar|ei|mas|agora|de|com) )*quem(?: (?:e|eh|que|ta|esta|vai|ja|tem que|deve|precisa|falta))* ${JOGAR}${FECHA}`, // quem joga, quem que tá jogando
    '\\bquem(?: (?:e|que))* (?:ta|esta) com (?:os dados|o dado|o copo)$',
    '^(?:tem|(?:de )?que e) a vez$', // "quem é a vez", mal ouvido
    '^(?:sera que )?ja (?:e|eh|chegou)(?: a)?(?: minha)? vez$', // já é a minha vez, já é a vez do Beto
  ].map((r) => new RegExp(r));
  // "Vez" chega como "fez" e "vês". Devolve também o resto da frase: em "16 no 4, quem é agora?" ainda tem o que marcar.
  const acharVez = (texto, citado) => {
    const fala = texto.replace(/\b(n?a|da) ?(?:ves|veis|fez|vez)\b/g, '$1 vez');
    const daFala = (jeitos) => jeitos.find((r) => r.test(fala));
    const [vez, jeito] = [['depois', daFala(PROXIMO)], ['agora', daFala(VEZ)]].find((x) => x[1]) ?? [];
    return { vez: vez === 'depois' && citado ? 'depoisDele' : vez, sobra: jeito ? fala.replace(jeito, ' ').replace(/ +/g, ' ').trim() : texto };
  };

  // ---------- Perguntas por uma casa ----------
  // Cada jeito de chamar a casa e os ids que ele pode ser. Vale o que existir na cartela: "sequência" são duas na Completa.
  // As duplas vêm antes, senão "fula dupla" seria a fula.
  const EM_DOBRO = '(?:dupl[ao]s?|dubl[aeo]s?|dobrad[ao]s?|em dobro)';
  const JOGADAS = [
    [`(?:full (?:hand|house)|ful+a?s?) ${EM_DOBRO}`, ['fulaDupla']],
    [`(?:sequencia|seguida)s? ${EM_DOBRO}`, ['sequenciaDupla']],
    [`(?:quadras?|quadrada|poquer|poker) ${EM_DOBRO}`, ['quadraDupla']],
    [`(?:general|generais) ${EM_DOBRO}`, ['generalDuplo']],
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

  // Outros jeitos de dizer a dupla: "duas quadras", "dois generais", "dupla de fula", "fula de mão dupla". Só na cartela que tem duplas:
  // nas outras, "saiu duas quadras" é conversa. "Dezesseis no dois, general" não é o duplo.
  const FEMININA = 'ful+a?s?|fura|pula|quadr[ao]s?|sequencias?|seguidas?';
  const DUPLAS_FALADAS = [
    [new RegExp(`\\b(?:duas|(?<!\\b(?:n?[oe]|d?o|ao|pro) )dois) (${FEMININA})\\b`, 'g'), '$1 dupla'],
    [/\b(?:dois (?:generais|gerais)|(?<!\b(?:n?[oe]|d?o|ao|pro) )dois (?:general|geral))\b/g, 'general duplo'],
    [new RegExp(`\\bdupla (?:de |da )?(${FEMININA})\\b`, 'g'), '$1 dupla'],
    [/\bduplo (?:de |do )?(?:general|generais|geral)\b/g, 'general duplo'],
    [/\bquatro(?= dupl[ao]\b)/g, 'quadra'],
    [new RegExp(`\\b(${FEMININA}|general|geral) (d[ea] (?:mao|boca|primeira)) (dupl[ao])\\b`, 'g'), '$1 $3 $2'],
  ];
  const temDuplas = (partida) => P.casas(partida).some((c) => c.dupla);
  const juntarDuplas = (partida, fala) => (temDuplas(partida) ? DUPLAS_FALADAS.reduce((t, [r, certo]) => t.replace(r, certo), fala) : fala);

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
    `\\b(?:tem|tenho|faltam?|sobrou|restou|resta|posso|pode(?: ser)?|consigo|cabe|vale|serve|da pra|da para|ainda da|da(?= (?:os?|${FAZER}) ))${MEIO}(?: (?:pra|para|eu|ela|ele|a gente|de|em|ir|jogar|${FAZER}))* (${DEPOIS}(?: (?:e|ou) ${DEPOIS})*)${MEIO}$`, // posso marcar o três
    `\\b(?:${JA}|ja (?:tem|tenho))${MEIO} (${DEPOIS}(?: (?:e|ou) ${DEPOIS})*)${MEIO}$`, // já foi o general
  ].map((r) => new RegExp(r));
  const UMA_CASA = new RegExp(`(?:(?:os?|as?|n[oa]s?|d[oa]|ao|um|uma) )?(${JOGADA}|${NUMERO})`, 'g');
  // "E o general?", logo depois de outra pergunta. Tem que ser a frase inteira.
  const E_TAMBEM = new RegExp(`^e ((?:os?|as?) (?:${JOGADA}|${NUMERO}))${MEIO}$`);
  const SO_CASA = new RegExp(`^(?:${JOGADA}|${NUMERO})$`);

  // Número que não é casa ("vinte e três", "qualquer um", "vocês dois") e o "só falta", que é mais afirmação do que pergunta.
  const semEnganos = (fala) => fala
    .replace(/\b(?:vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cento) e (?:um|dois|tres|quatro|cinco|seis)\b/g, 'muitos')
    .replace(/\b(?:cada|qualquer|nenhum|algum|mais|menos) um\b/g, 'alguem')
    .replace(/\b(?:nos|voces|eles|elas) (?:dois|tres|quatro)\b/g, 'todos')
    .replace(/\bso faltam?\b/g, 'so');

  // ---------- Marcar em voz alta ----------
  const ATE_DEZENOVE = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  P.porExtenso = (n) => ATE_DEZENOVE[n] ?? (n === 100 ? 'cem' : n > 100 ? `cento e ${P.porExtenso(n - 100)}` : `${DEZENAS[Math.floor(n / 10)]}${n % 10 ? ` e ${ATE_DEZENOVE[n % 10]}` : ''}`);
  const MAIS_PONTOS = 110; // o general de mão, com dez dados
  const PONTOS_FALADOS = new Map([...Array.from({ length: MAIS_PONTOS + 1 }, (_, n) => [limpar(P.porExtenso(n)), n]), ['catorze', 14]]);

  // Antes só da casa, no fim da frase, estas palavras são "pau no" e "risca" mal ouvidos: "Paulo um", "palmo 1", "Paula fula",
  // "rica três". Em qualquer outro lugar são conversa.
  const SO_A_CASA = (antes) => `(?= (?:(?:${antes}) )?(?:${JOGADA}|${NUMERO})(?: (?:ai|agora|entao))?$)`;
  const COMO_PAU = 'paul|(?:paul|palm|pal|palc|pan|paun|paln|plan|pian|paulin|pauzinh)[oa]s?|pablo';
  const COMO_RISCA = '(?:r|d|c|f|b|l|v|t|fr|ar|p)isc[oa]s?|r[aeou]sc[oa]s?|ri[csxz][oa]s?|risk|francisco';

  // O celular troca palavras por outras parecidas. Como aqui a frase inteira tem que ser uma ordem, dá para destrocar.
  const TROCAS = [
    ['pula|fura|bula|mula|fulo|fulano|fuga|gula', 'fula'], ['quadros?|quadrado', 'quadra'], ['geral|gerais', 'general'], ['(?:con)?frequencia|consequencia', 'sequencia'],
    ['brinca|tranca', 'trinca'], ['livro', 'livre'], ['hum|uno', 'um'], ['quartos?', 'quatro'], ['num$', 'no um'], ['nu', 'no'], ['sem(?= (?:pontos )?n[oa] )', 'cem'], [`(?:nao (?:deu|fiz|fez|saiu|tirei|veio) )?nada(?= n[oa] )`, 'zero'], ['da(?= (?:um )?(?:pau|zero|0) )', 'bota'], ['quatro(?= d?[ean] ?(?:mao|boca)\\b)', 'quadra'],
    // "Marque" chega como "Mark", sem o "m" ("ar que sequência"), ou só o fim dele: "que um no um". "Bota" e "coloca" também perdem o começo.
    ['mark|marc|marx|marques|[bmp]?ar+ (?:que?r?|qui|k[ei]?)|[bp]?arqu[ei]s?|marqui|ar[ck]|m?arte', 'marque'], [`[bp]?arca|[bm]?ar+ ca|m?ar+(?= (?:[ao] )?(?:${JOGADA}))`, 'marca'], ['ota', 'bota'], ['ote', 'bote'], ['oloca', 'coloca'], [`(?<=^)que(?= (?:${[...PONTOS_FALADOS.keys()].join('|')}|\\d+) n[oa] (?:${JOGADA}|${NUMERO})$)`, 'marque'],
    [`(?:a )?pagar?${SO_A_CASA('[oa]')}`, 'apaga'], [`(?:${COMO_PAU})${SO_A_CASA('n[oa]|[oa]')}`, 'pau'], [`(?<!\\b(?:o|um|que) )(?:${COMO_RISCA})${SO_A_CASA('[oa]')}`, 'risca'],
  ].map(([r, certo]) => [new RegExp(`\\b(?:${r})(?![a-z])`, 'g'), certo]);

  // As peças de uma ordem. O que não está aqui é conversa em volta dela.
  // "Risca" é o que o celular mais erra, então vale quase tudo o que soa como ela. "Vou arriscar o general" é outra coisa.
  const PECAS = [
    ['mao', '(?:de|da|na|di) ?(?!normal)(?:[a-z]{0,3}m(?:aos?|au|al|ae|aio)|boca|primeira)'], // "de irmão", "de mau"
    ['normal', 'normal|simples|comum|sem ser (?:de|da) mao'],
    ['risca', '(?!arrisc(?:ar|o|ou|ando|ado)\\b|arrisquei|disc|visc|bisco|fisc)[a-z]{0,6}[iy][sx](?:c|k|qu)[a-z]{0,3}|cort(?:a|ar|e|ei)|zer(?:a|ar|e|ei|ou|ado|ada)|paus?|pal|pao|xis|x'], // "pau no três"
    ['apaga', 'apag(?:a|ar|ue|uei|o|ou|ada|ado)|limp(?:a|ar|e|ei)|desmarc(?:a|ar|ou|ado)|cancel(?:a|ar|e)|delet(?:a|ar|e)|remov(?:e|er|a)|desfaz|desfazer|exclui|excluir'],
    ['jogada', JOGADA],
    ['plural', 'uns|quatros|cincos'],
    ['numero', `\\d{1,3}|${[...PONTOS_FALADOS.keys()].sort((a, b) => b.length - a.length).join('|')}`],
    ['manda', 'marc(?:a|ar|o|ou|ei|amos|ado|ada)|marque|marquei|anot(?:a|ar|e|o|ei|ou)|bot(?:a|ar|e|o|ei|ou)|coloc(?:a|ar|o|ou)|coloque|coloquei|poe|ponha|por|pus|met(?:e|er|i|eu)|tac(?:a|ar|ou|o)|mand(?:a|ar|o|ou|ei)'],
    ['fez', 'fiz|fez|fizemos|deu|saiu|tirei|tirou|consegui|conseguiu'],
    ['quer', 'quero|queremos'],
    ['solta', '(?:pra|para) (?:mim|ele|ela|nos|a gente|gente)|por favor|ter que|a gente|e|eh|ai|la|aqui|entao|olha|vai|agora|ok|placar|ei|oi|ta|isso|certo|beleza|pronto|opa|eu|ele|ela|me|pontos?|casa|numero|jogo|jogada|so|mesmo|pode|vou|vamos|deixa|fica|ficou|sao|foi|fazer|ou|o|a|os|as|uma'],
    ['em', '(?:pra|para) [oa]s?|n[oa]?s?|em|d[oa]s?|aos?|pr[oa]s?'],
    ['de', 'de'],
    ['nao', 'nao'],
    ['fora', '[a-z0-9]+'],
  ].map(([tipo, r]) => [tipo, new RegExp(`(?:${r})(?![a-z0-9])`, 'y')]);

  // Conversa em volta não atrapalha ("vai lá, dezesseis no quatro, agora é você"), a não ser que mude o sentido: "se eu fizer
  // dezesseis no quatro", "quase general de mão".
  const MUDA_O_SENTIDO = /^(?:se|queria|quis|quase|tinham?|tive|teve|falt.*|precis.*|quem|que|quando|quant.*|qua(?:l|is)|como|posso|podia|sera|talvez|ach(?:o|ei|a|ava)|ia|seria|tem|tenho|temos|ter|ja|val(?:e|ia|eu|em)|bo(?:m|a|ns|as)|melhor|pior|porque|nem|nunca|ainda|imagin.*|passad.*|ontem|ultim.*|era|tent.*|rest.*)$/;

  // Separa a frase em peças. `em` diz que ela veio depois de "no", "na" ou "pro": é a casa, não os pontos.
  P.separarPecas = (fala, tipos) => {
    const pecas = [];
    let em = false;
    let de = false;
    for (let i = 0; i < fala.length; i++) { // o espaço entre as palavras
      for (const [tipo, r] of tipos) {
        r.lastIndex = i;
        const achou = r.exec(fala)?.[0];
        if (!achou) continue;
        if (tipo === 'em' || tipo === 'de') { em = tipo === 'em'; de = tipo === 'de'; } else if (tipo !== 'solta') {
          pecas.push({ tipo, texto: achou, em, de });
          em = de = false;
        }
        i += achou.length;
        break;
      }
    }
    return pecas;
  };
  const separar = (fala) => P.separarPecas(fala, PECAS);

  const jeitoDeRiscar = (texto) => (/^pa/.test(texto) ? 'pau' : /^x/.test(texto) ? 'xis' : 'risca');

  // Lê uma ordem sem nada em volta. `clara` é a que não se confunde com conversa: tem pontos e casa, "de mão" ou "risca".
  // `jeito` é como a pessoa falou, para a voz confirmar igual. Sem ele, são os pontos e a casa.
  const lerOrdem = (pecas) => {
    const tem = (tipo) => pecas.some((p) => p.tipo === tipo);
    // "Um general", "um risco" e "um zero": aqui o "um" não é número.
    const artigo = (p, seguinte) => p.texto === 'um' && !p.em && seguinte && !seguinte.em && (/jogada|risca/.test(seguinte.tipo) || /^(?:zero|0)$/.test(seguinte.texto));
    const contas = pecas.filter((p, i) => p.tipo === 'numero' && !artigo(p, pecas[i + 1]))
      .map((p) => ({ ...p, n: PONTOS_FALADOS.get(p.texto) ?? Number(p.texto) }));
    const jogadas = pecas.filter((p) => p.tipo === 'jogada');
    const plurais = pecas.filter((p) => p.tipo === 'plural').map((p) => ({ ...p, n: NUMEROS.findIndex(([r]) => new RegExp(`^(?:${r})$`).test(p.texto)) + 1 }));
    if (jogadas.length > 1 || plurais.length > 1 || (jogadas.length && plurais.length) || (tem('quer') && !tem('manda') && !tem('risca'))) return null;
    const numero = (n) => (n >= 1 && n <= 6 ? [`n${n}`] : null);

    if (tem('apaga')) { // "apaga o quatro", "apaga o dezesseis do quatro"
      const numeros = [...contas, ...plurais];
      const lugares = numeros.some((c) => c.em) ? numeros.filter((c) => c.em) : numeros;
      const ids = jogadas.length ? idsDe(jogadas[0].texto) : lugares.length === 1 ? numero(lugares[0].n) : null;
      return ids && { ids, apaga: true, clara: true };
    }
    if (tem('risca')) {
      const casas = [...contas.filter((c) => c.n), ...plurais];
      const ids = jogadas.length ? (casas.length ? null : idsDe(jogadas[0].texto)) : casas.length === 1 ? numero(casas[0].n) : null;
      return ids && { ids, pontos: 0, clara: true, jeito: jeitoDeRiscar(pecas.find((p) => p.tipo === 'risca').texto) };
    }
    if (jogadas.length) {
      const [jogada] = jogadas;
      const pontos = contas.filter((c) => !c.de); // "general de seis" diz quais dados, não os pontos
      const ordem = { ids: idsDe(jogada.texto), mao: tem('mao'), clara: tem('mao'), jeito: tem('mao') ? 'mao' : 'jogada' };
      if (!pontos.length) return tem('mao') || tem('manda') || tem('fez') || tem('normal') ? ordem : null;
      const antes = pecas.findIndex((p) => p.tipo === 'numero') < pecas.indexOf(jogada);
      return pontos.length > 1 || pontos[0].em || (antes && !jogada.em) ? null : { ...ordem, pontos: pontos[0].n, clara: tem('mao') || jogada.em, jeito: tem('mao') ? 'mao' : antes ? undefined : 'casa' };
    }
    if (plurais.length && !plurais[0].em) { // "marca três cincos"
      const [quantos] = contas;
      return tem('manda') && contas.length === 1 && !quantos.em && quantos.n >= 1 && quantos.n <= 10 ? { ids: numero(plurais[0].n), pontos: quantos.n * plurais[0].n } : null;
    }
    if (contas.length === 2 && !plurais.length && !contas.some((c) => c.em) && contas[0].n === 0) { // "zero um", "0 a 1"
      const ids = numero(contas[1].n);
      return ids && { ids, pontos: 0 };
    }
    const lugares = [...contas, ...plurais].filter((c) => c.em);
    const pontos = contas.filter((c) => !c.em);
    const ids = lugares.length === 1 && pontos.length === 1 ? numero(lugares[0].n) : null;
    const casaAntes = pecas.findIndex((p) => /numero|plural/.test(p.tipo) && p.em) < pecas.findIndex((p) => p.tipo === 'numero' && !p.em);
    return ids && { ids, pontos: pontos[0].n, clara: true, jeito: casaAntes ? 'casa' : undefined };
  };

  // Acha a casa e os pontos, em qualquer ordem: "dezesseis no quatro", "no quatro deu dezesseis", "fula de mão", "marca a fula",
  // "pode riscar o três". O nome da jogada sozinho não marca: "general!" é conversa da mesa.
  // O "um" é tão curto que o celular engole: "risca o um" chega "risco" ou "risca o", e "quatro no um", "quatro no". Também pode
  // ser só o começo de "risca o três", então fica como dúvida: perde para qualquer ordem completa, e o microfone espera mais
  // antes de responder. "Riscar" e "arrisca" sozinhos são conversa.
  const MANDA = 'marc(?:a|ar)|marque|bot(?:a|e|ar)|coloc(?:a|ar)|coloque|poe|ponha|anot(?:a|e|ar)|mete';
  const ANTES_DO_UM = `^(?:(?:e|ai|ok|entao|placar|olha|vou|pode|${MANDA}) )*`;
  const RISCA_O = new RegExp(`${ANTES_DO_UM}(?:(?:risc(?:a|o|ou|ao|am|aum|aom|om|on|un)|isca)(?: (?:o|ou|on|ao))?|(?:arrisca|pisca|frisca) (?:o|ou|ao))$`);
  const PONTOS_NO = new RegExp(`${ANTES_DO_UM}(?:(?:o |um )?(?:pau|pal|pao|zero|0)|(um|dois|tres|quatro|cinco)(?: pontos?)?) no$`);
  const SO_UM_PONTO = new RegExp(`${ANTES_DO_UM}(?:${MANDA}) um(?: um| ponto)?$`); // "marque um": um ponto só cabe no um
  const O_NO_UM = new RegExp(`${ANTES_DO_UM}(?:(?:o|ou|on)|(?:${MANDA}) o ponto) no um$`); // "marca um no um" chega "marca o num"
  const APAGA_O = new RegExp(`${ANTES_DO_UM}(?:apago|apagum|apaga (?:o|ou|on|ao))$`);
  const ordemNoUm = (texto) => {
    if (APAGA_O.test(texto)) return { ids: ['n1'], apaga: true, duvida: true };
    if (SO_UM_PONTO.test(texto) || O_NO_UM.test(texto)) return { ids: ['n1'], pontos: 1, duvida: true };
    const [, pontos] = texto.match(PONTOS_NO) ?? [];
    if (!PONTOS_NO.test(texto) && !RISCA_O.test(texto)) return null;
    const jeito = RISCA_O.test(texto) ? 'risca' : /\bpa[ulo]+ no$/.test(texto) ? 'pau' : undefined;
    return { ids: ['n1'], pontos: PONTOS_FALADOS.get(pontos) ?? 0, duvida: true, jeito };
  };

  // "Desfaz", sem dizer a casa, é o botão Desfazer. Tem que ser a frase inteira. "Desfaz o quatro" apaga o quatro, e "não
  // desfaz" é o contrário.
  const ULTIMA = '(?:a|o|essa?|esta?|isso|ultim[oa]|marca|marcacao|jogada|lance|ponto|que marcou|que eu marquei|ai|aqui|agora|por favor)';
  const DESFAZ = new RegExp(`^(?:(?:e|ai|ok|entao|placar|olha|opa|errei|errado|errou|pode|por favor) )*(?:(?:desfa(?:z|zer|ca|co|s)|desfez|(?:de[sz]|10) faz)(?: ${ULTIMA})*|(?:volta|voltar|volte|apaga|apagar|apague|cancela|cancelar|tira|tirar|remove|limpa)(?: [oa])? ultim[oa](?: ${ULTIMA})*)$`);

  const acharOrdem = (fala) => {
    const texto = TROCAS.reduce((t, [r, certo]) => t.replace(r, certo), fala).replace(/^(?:nao (?:deu|fiz|fez|saiu|tirei|veio) nada|(?:ta|muito) bom|que (?:droga|pena|azar|sorte|saco)) /, '')
      .replace(/\b0([1-6])\b/, (_, n) => `zero ${POR_EXTENSO[n]}`); // "zero um" pode chegar "01"
    const noUm = ordemNoUm(texto);
    if (noUm) return noUm;
    if (/\bda (?:pra|para|pro|marcar|fazer|botar|colocar|riscar|usar)\b/.test(texto)) return null; // "dá pra marcar o general" é pergunta, e "dá pro Beto marcar", já sem o nome
    return P.ordemNasPecas(separar(texto), lerOrdem, MUDA_O_SENTIDO);
  };

  // A ordem no meio da conversa, ou null. `ler` lê uma ordem sem nada em volta.
  P.ordemNasPecas = (pecas, ler, mudaOSentido) => {
    const conversa = pecas.filter((p) => p.tipo === 'fora');
    if (conversa.some((p) => mudaOSentido.test(p.texto))) return null;
    // Vale a última ordem da frase: "dezesseis no quatro, não, doze no quatro".
    const grupos = [[]];
    for (const p of pecas) {
      if (p.tipo === 'fora' || p.tipo === 'nao') grupos.push(Object.assign([], { negado: p.tipo === 'nao' }));
      else grupos.at(-1).push(p);
    }
    for (const grupo of grupos.reverse()) {
      if (!grupo.length || (grupo.negado && /manda|fez|risca|apaga/.test(grupo[0].tipo))) continue; // "não marca a fula" é o contrário
      const ordem = ler(grupo);
      if (ordem && (!conversa.length || ordem.clara)) return { ...ordem, inteira: !conversa.length };
    }
    return null;
  };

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

  // O que a ordem marca: `{ id, pontos }`. Se não dá para marcar, `erro` diz por quê. "Oitenta na quadra" só pode ser na dupla.
  const lerMarca = (partida, j, { ids, pontos, mao }) => {
    const ditas = ids.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!ditas.length) return { id: ids[0], erro: 'inexistente' };
    const aceitam = (cs) => cs.filter((c) => P.podeMarcar(partida, c, pontos));
    const duplas = pontos && !aceitam(ditas).length ? aceitam(P.casas(partida).filter((c) => c.dupla && ids.some((id) => c.id.startsWith(id)))) : [];
    const casas = duplas.length ? duplas : ditas;
    const valor = (c) => {
      const normal = c.tipo === 'fixa' ? P.valor(partida, c) + (mao ? P.premio(partida, c) : 0) : null;
      return pontos === undefined || (mao && normal !== null) ? normal : pontos;
    };
    const boas = casas.filter((c) => valor(c) !== null && P.podeMarcar(partida, c, valor(c)));
    if (!boas.length) return pontos === undefined ? { id: casas[0].id, erro: 'pontos' } : { id: casas[0].id, pontos, erro: 'impossivel' };
    const livres = boas.filter((c) => P.abertas(partida, j).includes(c));
    if (boas.length > 1 && livres.length !== 1) return { id: boas[0].id, erro: 'qual' };
    const c = livres[0] ?? boas[0];
    return { id: c.id, pontos: valor(c), ...(livres.length ? {} : { erro: 'cheia' }) };
  };

  // De quem é a marca que mandaram apagar: de quem disserem o nome, de quem acabou de marcar essa casa, de quem está na vez ou,
  // por fim, do último que marcou nela.
  const lerApaga = (partida, j, { ids }, citado) => {
    const casas = ids.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!casas.length) return { j, marca: { id: ids[0], pontos: null, erro: 'inexistente' } };
    const lances = partida.historico.filter((l) => ids.includes(l.id)).reverse();
    const agora = partida.historico.at(-1);
    const donos = citado ? [j] : [...(lances[0] && lances[0] === agora ? [agora.j] : []), j, ...lances.map((l) => l.j)];
    for (const dono of donos) {
      const cheias = casas.filter((c) => partida.jogadores[dono].marcas[c.id] !== undefined);
      const certa = cheias.length > 1 ? cheias.find((c) => agora?.j === dono && agora.id === c.id) : cheias[0];
      if (cheias.length) return { j: dono, marca: { id: (certa ?? cheias[0]).id, pontos: null, ...(!certa && { erro: 'qual' }) } };
    }
    return { j, marca: { id: casas[0].id, pontos: null, erro: 'vazia' } };
  };

  // O que a voz repete ao confirmar, do jeito que a pessoa falou: "3 no um", "no um, 3", "fula de mão", "pau no três". O nome só
  // entra se disseram: "16 no quatro pro Beto" ou "Beto, 16 no quatro".
  const repetir = (partida, j, { id, pontos }, jeito, comNome, citado) => {
    const c = P.casa(partida, id);
    const casa = P.comArtigo(c);
    const jogada = c.tipo === 'fixa' && casa.slice(2);
    const dito = pontos === null ? `apaguei ${casa}`
      : jeito === 'risca' ? `risquei ${casa}`
      : jeito === 'pau' || jeito === 'xis' ? `${jeito} n${casa}`
      : jogada && jeito === 'mao' ? `${jogada} de mão`
      : jogada && jeito === 'jogada' ? jogada
      : jeito === 'casa' ? `n${casa}, ${pontos || 'zero'}`
      : `${pontos || 'zero'} n${casa}`;
    if (!comNome) return dito;
    const nome = P.falado(partida, partida.jogadores[j].nome);
    return citado && !/^[oa]$/.test(citado) ? `${dito} ${citado} ${nome}` : `${nome}, ${dito}`;
  };
  P.confirmar = ({ dito }) => `${dito}.`;
  // A marca escolhida no toque, depois da câmera, vira um pedido igual ao de quem falou: "9 no três", "fula de mão", "risquei o um".
  P.pedidoDoToque = (partida, j, marca, mao = false) => {
    const jeito = !marca.pontos ? 'risca' : mao ? 'mao' : 'jogada';
    return { j, casas: null, marca, comNome: true, dito: P.gramatica.repetir(partida, j, marca, jeito) };
  };

  // O que o placar marcou ou apagou (`pontos` null), escrito na tela, ou por que não. `falada` é para a voz dizer por que não.
  P.dizerMarca = (partida, j, { id, pontos, erro }, falada = false) => {
    if (erro === 'inexistente') return naoExiste([id]);
    const nome = falada ? P.falado(partida, partida.jogadores[j].nome) : partida.jogadores[j].nome;
    const casa = P.comArtigo(P.casa(partida, id));
    const ordem = pontos ? t(`marcar ${pontos} n${casa}`, `mark ${pontos} on ${casa}`) : t(`riscar ${casa}`, `scratch ${casa}`);
    if (erro === 'vazia') return `${nome}, ${casa} ${t(`já está vazi${P.feminina(P.casa(partida, id)) ? 'a' : 'o'}`, `${is([P.casa(partida, id)])} already empty`)}.`;
    if (erro === 'pontos') return `${nome}, ${t(`n${casa} diga também os pontos`, `say the points for ${casa} too`)}.`;
    if (erro === 'qual') return `${nome}, ${t('diga qual: a sequência menor ou a sequência maior', 'say which one: small straight or large straight')}.`;
    if (erro === 'impossivel') return `${nome}, ${t('não posso', 'I can\'t')} ${ordem}.`;
    if (erro === 'cheia') return `${nome}, ${t('não posso', 'I can\'t')} ${ordem}. ${t('Essa já foi.', 'That one is filled.')}`;
    if (pontos === null) return `${nome}: ${t('apagou', 'erased')} ${casa}`;
    return pontos ? `${nome}: ${pontos} ${t('n', 'on ')}${casa}` : `${nome}: ${t('riscou', 'scratched')} ${casa}`;
  };
  // "Threes are", "the general is": em inglês, as casas de número estão no plural.
  const is = (casas) => (casas.length > 1 || casas[0].tipo === 'numero' ? 'are' : 'is');
  const naoExiste = (ids) => `${P.juntarNomes(ids.map(P.nomeDaCasa))} ${t('não existe nesta cartela', `${ids.length > 1 ? 'are' : 'is'} not on this card`)}.`;

  // O que dizer na tela para quem falou só metade: o nome da jogada, sem mandar marcar, ou "risca", sem a casa. Pode ser
  // conversa, ou o microfone que perdeu o resto.
  P.faltouDizer = (partida, fala) => {
    const G = P.gramatica;
    const pecas = G.pecasDe(G.juntarDuplas(partida, G.limpar(fala ?? '')));
    if (pecas.length !== 1) return null;
    const [{ tipo, texto }] = pecas;
    if (tipo === 'apaga') return t(`Ouvi só "${texto}". Diga também a casa, como "apaga o quatro".`, `I only heard "${texto}". Say the box too, like "erase the fours".`);
    if (tipo === 'risca' && /^(?:risc|scr|stri|cross)/.test(texto)) return t(`Ouvi só "${texto}". Diga também a casa, como "zero no um".`, `I only heard "${texto}". Say the box too, like "zero on the ones".`);
    const casa = tipo === 'jogada' && G.idsDe(texto).map((id) => P.casa(partida, id)).find(Boolean);
    return casa ? t(`Ouvi só "${P.nomeDaCasa(casa.id)}". Diga "marca" ou "risca" antes.`, `I only heard "${P.nomeDaCasa(casa.id)}". Say "mark" or "scratch" first.`) : null;
  };

  // O que o Desfazer desfez, ou nada. Falada, diz só a casa: com os pontos, o microfone podia ouvir a própria voz e marcar de novo.
  P.dizerDesfeito = (partida, lance, falada = false) => {
    if (!lance) return t('Ninguém marcou nada ainda.', 'Nobody has marked anything yet.');
    const { j, id, antes } = lance;
    const casa = P.comArtigo(P.casa(partida, id));
    if (falada) return `${t('Desfiz', 'Undid')} ${casa}.`;
    return `${partida.jogadores[j].nome}: ${t('desfez', 'undid')} ${casa}${antes === null ? '' : `, ${t('voltou para', 'back to')} ${antes || t('riscado', 'scratched')}`}`;
  };

  // Quem foi mal ouvido corrige logo em seguida, e a vez já é do próximo. Por isso, a mesma casa com outros pontos ainda é da mesma
  // pessoa. Com os mesmos pontos não há o que corrigir, porque a voz já confirmou: é a próxima pessoa, que fez igual. Só se ela já
  // preencheu essa casa é que é repetição.
  const CORRIGE = 8000;
  P.ehCorrecao = (marca, ultima, agora) => Boolean(ultima && marca.id === ultima.id && agora - ultima.quando < CORRIGE && (marca.erro ? marca.erro === 'cheia' : marca.pontos !== ultima.pontos));

  // "o que falta pro Beto", "a Ana pode fazer general": a pergunta é sobre essa pessoa. Nome solto é só alguém sendo
  // chamado ("Beto, o que é bom?"), e aí vale quem está na vez. `citado` é a palavra que veio antes do nome: "pro", "da".
  // O "da" antes de "pro" é "dá": "dá pro Beto ganhar".
  const acharPessoa = (partida, fala) => {
    const nomes = partida.jogadores.map((x, j) => ({ j, nome: limpar(x.nome) })).filter((x) => x.nome && !SO_CASA.test(x.nome));
    for (const { j, nome } of nomes.sort((a, b) => b.nome.length - a.nome.length)) {
      const jeito = new RegExp(`\\b((?:(?:para|pra|pro|do|da(?! pr[ao]| para)|de|o|a) )+)${nome}\\b`);
      const citado = fala.match(jeito)?.[1].trim();
      if (citado) return { j, citado, resto: fala.replace(jeito, ' ').replace(/ +/g, ' ').trim() };
    }
    return { j: P.vez(partida), resto: fala };
  };

  // Tudo o que depende da língua. As funções recebem a frase já limpa.
  P.gramatica = {
    limpar,
    juntarDuplas,
    acharPessoa,
    nomeSolto,
    acharVez,
    acharOrdem,
    pecasDe: (fala) => separar(TROCAS.reduce((t, [r, certo]) => t.replace(r, certo), fala)),
    idsDe,
    repetir,
    ehDesfaz: (fala) => DESFAZ.test(fala),
    ehLista: (fala) => LISTA.some((r) => r.test(fala)),
    ehLider: (fala) => LIDER.some((r) => r.test(fala)),
    acharComenta: (fala) => (!COMENTA.some((r) => r.test(fala)) ? null : /\b(?:jogada|isso|essa|dessa)\b(?! (?:partida|mesa|rodada))/.test(fala) ? 'jogada' : /\b(?:jogo|partida|mesa|rodada)\b/.test(fala) ? 'jogo' : 'tudo'),
    // `solta` é a frase sem o nome de quem foi chamado, e `citado`, a palavra que veio antes do nome.
    ehChance: (fala, solta, citado) => CHANCE.some((r) => r.test(solta)) || (/^(?:pr|para)/.test(citado) && SO_GANHAR.test(fala)),
    // As casas de quem pergunta por elas, ou null. `tambem` é o "e o três?", sem dizer de quem. O acento separa essa de "é o três", que é
    // só alguém respondendo, e por isso vai também o texto de antes de limpar.
    casasCitadas: (fala, texto) => {
      const frase = semEnganos(fala);
      const inteiras = CASA.map((r) => frase.match(r)?.[1]).find(Boolean);
      const citadas = inteiras ?? (/^\s*e\s/i.test(texto) ? frase.match(E_TAMBEM)?.[1] : null);
      return citadas ? { casas: [...citadas.matchAll(UMA_CASA)].map((m) => idsDe(m[1])), tambem: !inteiras } : null;
    },
  };

  // Entende uma frase. Devolve de quem se pergunta (`j`) e as casas, ou `casas` null quando é a lista toda. Quem está ganhando
  // vem com `lider`, e se ainda dá para ganhar, com `chance`. Quem pede um comentário, com `comenta`, que é 'jogada', 'jogo' ou 'tudo'. Quem manda desfazer, com `desfaz`. De quem é a vez, com `vez`: 'agora', 'depois' ou 'depoisDele', que é depois da pessoa citada. A ordem de
  // marcar vem com `marca`, com `dito`, que é o que a voz repete, e com `comNome` se disseram de quem é. Pergunta de brincadeira
  // vem com o tema em `graca`, e "e o três?", sem dizer de quem, com `tambem`. `comGracas` false deixa todas passarem. `comMarcas` false faz o mesmo com as ordens. Sem pergunta, null.
  P.entender = (partida, texto, comGracas = true, comMarcas = true) => {
    const G = P.gramatica;
    const { j, resto, citado } = G.acharPessoa(partida, G.juntarDuplas(partida, G.limpar(texto).slice(-200)));
    if (j < 0) return null;
    const comenta = G.acharComenta(resto);
    if (comenta) return { j, casas: null, comenta }; // antes das ordens, por causa do "um"
    const { vez, sobra } = G.acharVez(resto, citado);
    const podeMarcar = comMarcas && vez !== 'depoisDele'; // aí o nome é o da pergunta, não o de quem marca
    const solto = podeMarcar ? G.nomeSolto(partida, sobra) : null;
    if (podeMarcar && !citado && G.ehDesfaz(solto?.resto ?? sobra)) return { j, casas: null, desfaz: true };
    const ordem = podeMarcar ? G.acharOrdem(solto?.resto ?? sobra, partida) : null;
    if (ordem) {
      const comNome = Boolean(solto ?? citado);
      const { j: quem, marca } = ordem.apaga ? lerApaga(partida, solto?.j ?? j, ordem, comNome) : { j: solto?.j ?? j, marca: lerMarca(partida, solto?.j ?? j, ordem) };
      if (ordem.duvida) marca.duvida = true;
      // Casa cheia também tem o que repetir: pode ser a pessoa corrigindo o que acabou de marcar.
      const dito = (!marca.erro || marca.erro === 'cheia') && G.repetir(partida, quem, marca, ordem.jeito, comNome, !solto && citado);
      if (ordem.inteira || !marca.erro) return { j: quem, casas: null, marca, ...(dito && { dito }), ...(comNome && { comNome }), ...(vez && { vez }) };
    }
    const chamado = G.nomeSolto(partida, resto); // no "ainda dá", "Beto ainda pode ganhar?" é sobre o Beto
    if (G.ehLista(resto, chamado?.resto ?? resto)) return { j, casas: null };
    if (G.ehLider(resto)) return { j, casas: null, lider: true };
    if (vez) return { j, casas: null, vez };
    if (G.ehChance(resto, chamado?.resto ?? resto, citado)) return { j: chamado?.j ?? j, casas: null, chance: true };
    const graca = comGracas ? P.acharGraca(resto) : null;
    if (graca && graca !== P.QUALQUER) return { j, casas: null, graca };
    const citadas = G.casasCitadas(resto, texto);
    if (!citadas) return graca && { j, casas: null, graca };
    return { j, casas: [...new Set(citadas.casas.flatMap((ids) => {
      const daCartela = ids.filter((id) => P.casa(partida, id));
      return daCartela.length ? daCartela : ids.slice(0, 1);
    }))], ...(citadas.tambem && !citado && { tambem: true }) };
  };

  // Entende o que o microfone já ouviu: uma lista de trechos, cada um com as alternativas, da mais provável à menos.
  // Começa pelo trecho mais novo. A pergunta também pode vir partida em dois. A brincadeira que serve para qualquer pergunta
  // e a ordem que não dá para cumprir só valem se nada mais serviu: "seis no quatro" pode ter sido "dezesseis no quatro".
  P.escutar = (partida, trechos, comGracas = true, comMarcas = true) => {
    const cheios = trechos.filter((t) => t[0]?.trim());
    const novas = cheios.at(-1) ?? [];
    const antigas = cheios.slice(0, -1).reverse().flat();
    const juntas = cheios.length > 1 ? [cheios.slice(-2).map((t) => t[0]).join(' ')] : [];
    let reserva = null;
    for (const frase of [...novas, ...antigas, ...juntas]) {
      const pedido = P.entender(partida, frase, comGracas, comMarcas);
      if (pedido?.marca?.duvida && antigas.includes(frase) && !novas.includes(frase)) continue; // já se falou outra coisa depois
      if (pedido?.desfaz && !novas.includes(frase) && antigas.includes(frase)) { reserva ??= pedido; continue; } // "desfaz", "o quatro"
      if (pedido && pedido.graca !== P.QUALQUER && !pedido.marca?.erro && !pedido.marca?.duvida) return pedido;
      if (!reserva || (reserva.marca?.erro && pedido?.marca?.duvida)) reserva = pedido;
    }
    return reserva;
  };

  // ---------- Exemplos ----------
  // Para a página de frases. Só com palavras que o microfone sem apito também espera ouvir: os testes conferem.
  P.EXEMPLOS = [
    { titulo: 'Marcar os pontos', ajuda: 'Diga os pontos e a casa. Vai para quem está na vez, ou para quem você disser. De mão é a jogada pronta no primeiro lance.', ordem: true,
      frases: ['dezesseis no quatro', 'quatro no um', 'marca um no um', 'marque um no um', 'bote três no um', 'no quatro deu dezesseis', 'fula de mão', 'general de mão', 'marca a fula', 'deu fula', 'vinte na fula', 'risca o general', 'pode riscar o três', 'pau no três', 'zero no três', 'doze no três pro Beto', 'apaga o quatro', 'apaga a fula', 'desfaz', 'desfaz a última'] },
    { titulo: 'As duplas, com dez dados', ajuda: 'Diga "dupla" ou "duplo" depois do nome da jogada. Sem isso, vale a normal. Nas perguntas também: "general duplo é bom?".', ordem: true, duplas: true,
      frases: ['marca a fula dupla', 'marca o general duplo', 'quadra dupla de mão', 'oitenta na quadra dupla', 'deu sequência dupla', 'deu duas quadras', 'risca a sequência dupla', 'pau no general duplo', 'apaga a fula dupla'] },
    { titulo: 'O que ainda é bom', ajuda: 'Responde tudo o que está em aberto para quem está na vez.',
      frases: ['o que é bom', 'o que ainda é bom', 'o que falta', 'o que ainda falta', 'falta o que', 'o que sobrou', 'quais são bons', 'quais faltam', 'quais são as opções',
        'o que eu posso fazer', 'o que eu posso marcar', 'o que dá para fazer', 'o que ainda vale'] },
    { titulo: 'Uma casa só', ajuda: 'Vale para qualquer casa da cartela.',
      frases: ['o três é bom', 'é bom o três', 'o três ainda é bom', 'o três tá livre', 'falta o três', 'posso marcar o três', 'general é bom', 'general ainda dá', 'tem general', 'já foi o general',
        'a quadra é boa', 'quatro iguais é bom', 'a fula já foi', 'a sequência é boa'] },
    { titulo: 'Sobre outra pessoa', ajuda: 'É só dizer o nome de quem joga.',
      frases: ['o que falta pro Beto', 'o que é bom para o Beto', 'o três é bom pro Beto', 'general é bom pro Beto'] },
    { titulo: 'De quem é a vez',
      frases: ['de quem é a vez', 'quem é a vez', 'quem é agora', 'quem joga agora', 'quem tá na vez', 'quem vai jogar', 'é a vez de quem', 'quem é o próximo', 'quem joga depois', 'quem joga depois do Beto'] },
    { titulo: 'Quem está ganhando', frases: ['quem tá ganhando', 'quem está ganhando', 'quem tá na frente', 'quem está vencendo', 'como tá o jogo', 'qual é o placar'] },
    { titulo: 'Se ainda dá para ganhar', ajuda: 'Faz a conta do que falta e do que a pessoa ainda pode fazer.',
      frases: ['ainda dá para ganhar', 'dá para virar', 'eu ainda posso ganhar', 'eu ainda tenho chance', 'quanto falta para ganhar', 'o Beto ainda pode ganhar'] },
    { titulo: 'Pedir um comentário', ajuda: 'Ele comenta a última jogada, o jogo ou dá uma dica. Vale também com o placar falante desligado.', pedido: true,
      frases: ['placar, faça um comentário', 'faz um comentário', 'faz outro comentário', 'comenta aí', 'comenta o jogo', 'comenta essa jogada', 'placar, comenta', 'placar, fala alguma coisa'] },
  ];

  // ---------- Resposta ----------
  const eBom = (casas, nao = '') => {
    const todasFemininas = casas.every(P.feminina);
    if (casas.length === 1) return `${nao}é ${todasFemininas ? 'boa' : 'bom'}`;
    return `${nao}são ${todasFemininas ? 'boas' : 'bons'}`;
  };

  // Se o microfone pegar o fim da própria voz, "o três é bom" parece outra pergunta. É eco quando só fala de casas que
  // a resposta acabou de citar. A pessoa não conta, porque o nome solto na resposta não diz de quem se pergunta.
  // Na marca é a mesma casa com os mesmos pontos, ou só o fim deles: "dezesseis" pode chegar como "seis", e "4 no um", como "o num".
  // O microfone só pega o fim da voz. Quem diz a frase inteira, ou o nome de outra pessoa, é a próxima pessoa, que fez igual.
  P.ehEco = (pedido, respondido) => {
    if (pedido.marca && respondido?.marca) {
      const [novo, antigo] = [pedido.marca, respondido.marca];
      const inteira = !antigo.erro && antigo.pontos !== null && respondido.dito && pedido.dito === respondido.dito;
      if (inteira || (pedido.comNome && pedido.j !== respondido.j)) return false;
      if (novo.duvida && novo.id === antigo.id) return true;
      return novo.id === antigo.id && (novo.pontos === antigo.pontos || (novo.pontos > 0 && antigo.pontos > 0 && P.porExtenso(antigo.pontos).endsWith(P.porExtenso(novo.pontos))));
    }
    // A lista não diz quais casas citou, mas acaba em "e o dois" quando diz o que já foi.
    const eLista = respondido && !respondido.casas && !['marca', 'graca', 'lider', 'vez', 'chance', 'desfaz', 'comenta'].some((x) => respondido[x]);
    if (pedido.tambem && eLista) return true;
    return Boolean(pedido.casas && respondido?.casas) && pedido.casas.every((id) => respondido.casas.includes(id));
  };

  const dizerVez = (partida, j, vez) => {
    const falar = (i) => P.falado(partida, partida.jogadores[i].nome);
    const atual = P.vez(partida);
    const agora = `${falar(atual)} ${t('agora', 'now')}`;
    if (vez === 'agora') return `${falar(atual)}, ${t('é a sua vez', 'it\'s your turn')}.`;
    const depois = P.depoisDe(partida, vez === 'depoisDele' ? j : atual);
    if (vez === 'depoisDele') {
      return depois < 0 ? t(`Depois de ${falar(j)}, ninguém: o jogo acaba.`, `After ${falar(j)}, nobody: the game ends.`)
        : `${falar(depois)} ${t('joga depois de', 'plays after')} ${falar(j)}.`;
    }
    if (depois < 0) return `${agora}, ${t('e é a última jogada', 'and it\'s the last turn')}.`;
    return depois === atual ? `${agora}, ${t('e depois de novo', 'and then again')}.` : `${agora}, ${t('depois', 'then')} ${falar(depois)}.`;
  };

  // Se a pessoa ainda consegue ganhar, e o que falta para isso.
  P.dizerChance = (partida, j, falada = false) => {
    const { total, topo, resta, donos, garantido } = P.chance(partida, j);
    const falar = (i) => (falada ? P.falado(partida, partida.jogadores[i].nome) : partida.jogadores[i].nome);
    const nome = falar(j);
    const outros = P.juntarNomes(donos.map(falar));
    const pontos = P.emPontos;
    const falta = topo - total;
    if (P.ingles) return `${nome}, ${chanceEmIngles({ total, topo, resta, garantido, falta }, outros)}.`;
    if (garantido) return `${nome}, já está ganho: ninguém mais alcança.`;
    if (!total && !topo) return `${nome}, dá sim: ninguém pontuou ainda.`;
    if (falta < 0) return `${nome}, dá sim: está na frente por ${pontos(-falta)}.`;
    if (!falta) return resta ? `${nome}, dá sim: está empatando com ${outros}.` : `${nome}, no máximo empata com ${outros}.`;
    if (!resta) return `${nome}, não dá mais: já marcou tudo.`;
    const faltam = `${falta === 1 ? 'falta' : 'faltam'} ${pontos(falta)} para alcançar ${outros}`;
    if (falta === resta) return `${nome}, no máximo empata: ${faltam}, e só pode fazer ${resta}.`;
    return falta < resta ? `${nome}, dá sim: ${faltam}, e ainda pode fazer ${resta}.` : `${nome}, não dá mais: ${faltam}, e só pode fazer ${resta}.`;
  };

  const chanceEmIngles = ({ total, topo, resta, garantido, falta }, outros) => {
    if (garantido) return 'it\'s already won: nobody can catch up';
    if (!total && !topo) return 'yes: nobody has scored yet';
    if (falta < 0) return `yes: ahead by ${P.emPontos(-falta)}`;
    if (!falta) return resta ? `yes: tied with ${outros}` : `a tie with ${outros} at best`;
    if (!resta) return 'not any more: every box is filled';
    const faltam = `${P.emPontos(falta)} behind ${outros}`;
    if (falta === resta) return `a tie at best: ${faltam}, with only ${resta} left to score`;
    return falta < resta ? `yes: ${faltam}, with up to ${resta} left to score` : `not any more: ${faltam}, with only ${resta} left to score`;
  };

  // O texto da resposta e as casas para piscar na cartela. O que é bom vai sem o nome da pessoa: "O três é bom."
  P.responder = (partida, { j, casas, graca, lider, vez, chance }) => {
    if (chance) return { texto: P.dizerChance(partida, j, true), abertas: [], usadas: [] };
    if (vez) return { texto: dizerVez(partida, j, vez), abertas: [], usadas: [] };
    if (lider) return { texto: `${P.frase(partida, true)}.`, abertas: [], usadas: [] };
    if (graca) return { texto: P.dizerGraca(graca, P.falado(partida, partida.jogadores[j].nome)), abertas: [], usadas: [] };
    const abertas = P.abertas(partida, j);
    if (!casas) return { texto: P.oQueEBom(partida, j), abertas, usadas: [] };
    const daCartela = casas.map((id) => P.casa(partida, id)).filter(Boolean);
    if (!daCartela.length) {
      return { texto: naoExiste(casas), abertas: [], usadas: [] };
    }
    const boas = daCartela.filter((c) => abertas.includes(c));
    const usadas = daCartela.filter((c) => !abertas.includes(c));
    const lista = (cs) => P.juntarNomes(cs.map(P.comArtigo));
    const texto = P.ingles
      ? (boas.length ? `${lista(boas)} ${is(boas)} good${usadas.length ? `, but not ${lista(usadas)}` : ''}` : `no, ${lista(usadas)} ${is(usadas)} filled`)
      : boas.length ? `${lista(boas)} ${eBom(boas)}${usadas.length ? `, mas ${lista(usadas)} não` : ''}`
      : `${lista(usadas)} ${eBom(usadas, 'não ')}`;
    return { texto: P.emFrase(texto), abertas: boas, usadas };
  };
})();
