// As perguntas de brincadeira ("por que eu sou tão ruim?") e as respostas engraçadas. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});

  // Os jeitos valem para a frase já limpa (sem acento e sem pontuação) e sem o nome de quem se pergunta: "por que o Beto é
  // tão ruim" chega como "por que e tao ruim".
  const QUEM = '(?: (?:eu|ele|ela|a gente|nos|se))?';
  const QUE = '(?: e)?(?: que)?';
  const PRA = '(?:pra|para)';
  const POR_QUE = `\\bpor ?que${QUE}${QUEM}`;
  // No meio da frase, "porque" costuma ser explicação: "perdi porque eu jogo mal".
  const COMECO = '^(?:(?:e|ai|mas|nossa|gente|placar|ei|oi|ola|caramba|poxa|puxa|meu deus) )*';
  const SO_POR_QUE = `${COMECO}por ?que${QUE}${QUEM}`;
  const COMO = `\\bcomo${QUE}${QUEM}`;
  const RUIM = '(?:ruim|ruins|mal|pessim[oa]|horrivel|frac[oa])';
  const VERBO_RUIM = '(?:sou|e|somos|to|estou|ta|esta|jogo|joga|jogamos|ando|anda)(?: jogando)?';

  // `titulo`, `ajuda`, `frases` e `exemplos` aparecem na página de frases.
  // `frases` são os jeitos mais comuns, que o microfone sem apito espera ouvir. As que citam alguém ficam em `exemplos`. `{nome}` é a pessoa da pergunta, que pode
  // ser qualquer uma: não use palavra que dependa de ser homem ou mulher. E nada de dizer quem está ganhando.
  const GRACAS = {
    ganhar: {
      titulo: 'Ganhar o jogo',
      jeitos: [
        `${COMO} (?:(?:faco|faz|fazemos|consigo|consegue|posso|pode|devo)(?: ${PRA})? )?(?:ganho|ganha|ganhamos|ganhar|venco|vence|vencer)\\b`,
        `\\bo que${QUE}${QUEM} (?:faco|faz|devo fazer|preciso fazer|preciso|(?:tenho|tem) que fazer) ${PRA}${QUEM} (?:ganhar|vencer)\\b`,
        '\\bqual(?: e)?(?: o)? (?:segredo|truque|macete)\\b',
      ],
      frases: ['como eu ganho', 'como eu ganho esse jogo', 'como ganhar esse jogo', 'como eu faço para ganhar', 'como faz para ganhar', 'o que eu faço para ganhar', 'qual é o segredo'],
      respostas: [
        '{nome}, é só fazer mais pontos que os outros. De nada.',
        '{nome}, o segredo é tirar cinco dados iguais. Todas as vezes.',
        '{nome}, eu até contaria, mas os outros estão ouvindo.',
        '{nome}, comece escolhendo adversários piores.',
        '{nome}, sopre os dados com carinho. Não funciona, mas fica bonito.',
      ],
    },
    ruim: {
      titulo: 'Perder sempre',
      exemplos: ['por que o Beto é tão ruim'],
      jeitos: [
        `${POR_QUE} ${VERBO_RUIM} (?:tao|muito) ${RUIM}\\b`,
        `${SO_POR_QUE} ${VERBO_RUIM} ${RUIM}\\b`,
        `${SO_POR_QUE} (?:(?:so|sempre) per(?:co|de|demos)|per(?:co|de|demos) (?:sempre|tanto|tudo|todas|de novo)|nunca ganh(?:o|a|amos)|nao (?:ganh(?:o|a|amos)|consigo ganhar|consegue ganhar))\\b`,
        `\\bsera que${QUEM} ${VERBO_RUIM}(?: (?:tao|muito|assim))* ${RUIM}\\b`,
      ],
      frases: ['por que eu sou tão ruim', 'por que eu sou ruim', 'por que eu jogo tão mal', 'por que eu só perco', 'por que eu sempre perco', 'por que eu nunca ganho', 'por que eu não ganho'],
      respostas: [
        '{nome}, a culpa é dos dados. É sempre dos dados.',
        '{nome}, ruim é uma palavra forte. Eu diria: muita generosidade com os adversários.',
        '{nome}, alguém precisa perder para o jogo ter graça. Obrigado pelo sacrifício.',
        '{nome}, não é falta de talento. É o talento que se atrasou.',
        '{nome}, olhe pelo lado bom: daqui só melhora. Eu acho.',
        '{nome}, eu só faço a soma. No seu caso, sobra tempo.',
      ],
    },
    azar: {
      titulo: 'Azar',
      jeitos: [
        `${POR_QUE} (?:tenho|tem|temos|dou|da)(?: (?:tanto|muito|so))* azar\\b`,
        `${POR_QUE} (?:os|esses|estes|o|esse|este) dados?(?: so)? (?:me |nos )?(?:odeiam?|nao (?:me )?(?:gostam?|ajudam?))\\b`,
        `${SO_POR_QUE} (?:so (?:sai|vem|cai)|nao (?:sai|vem|cai)|nada da certo)\\b`,
      ],
      frases: ['por que eu tenho tanto azar', 'por que os dados me odeiam', 'por que não sai nada', 'por que nada dá certo'],
      respostas: [
        '{nome}, os dados mandaram dizer que não é pessoal.',
        '{nome}, já tentou pedir desculpas aos dados?',
        '{nome}, azar no jogo, sorte no amor. Se no amor também vai mal, aí complicou.',
        '{nome}, experimente trocar de mão, de cadeira ou de jogo.',
      ],
    },
    viciados: {
      titulo: 'A culpa é dos dados',
      jeitos: [
        '\\b(?:os|esses|estes|o|esse|este) dados? (?:(?:so|ja|ai|aqui) )?(?:ta|tao|esta|estao|e|sao|(?:so )?pode(?:m)? (?:ta|estar|ser)|parecem?)(?: (?:tudo|todos|muito|meio))? (?:(?:com|de) (?:problemas?|defeitos?|sacanagem)|viciad[oa]s?|estragad[oa]s?|quebrad[oa]s?|bugad[oa]s?|tort[oa]s?|louc[oa]s?|contra mim)\\b',
        '\\b(?:esses|estes|esse|este) dados? nao prestam?\\b',
      ],
      frases: ['esses dados tão viciados', 'esses dados estão viciados', 'esses dados tão com problema', 'esses dados estão com problema', 'esse dado tá viciado', 'esse dado tá com problema', 'esses dados não prestam'],
      respostas: [
        '{nome}, os dados disseram a mesma coisa de você.',
        'Já chamei a perícia. O laudo diz que o problema é quem joga.',
        'Engraçado, ninguém reclama deles quando sai general.',
        'Viciados eles são: em contrariar {nome}.',
        '{nome}, a garantia dos dados não cobre falta de sorte.',
      ],
    },
    sorte: {
      titulo: 'A sorte dos outros',
      exemplos: ['por que o Beto tem tanta sorte'],
      jeitos: [
        `(?:${POR_QUE}|${COMO}) (?:tenho|tem|temos) (?:tanta|muita) sorte\\b`,
        `${SO_POR_QUE} (?:(?:so|sempre) ganh(?:o|a|amos)|ganh(?:o|a|amos) (?:sempre|tanto|tudo|todas))\\b`,
      ],
      frases: ['por que ele tem tanta sorte', 'por que ela tem tanta sorte', 'por que ele sempre ganha', 'por que ela sempre ganha'],
      respostas: [
        '{nome} dorme com os dados debaixo do travesseiro.',
        'Sorte? {nome} treina escondido desde criança.',
        '{nome} fez um acordo com os dados. Não me deixaram ver o contrato.',
        'Calma, a sorte de {nome} está acabando. Eu digo isso em toda rodada.',
      ],
    },
    general: {
      titulo: 'Tirar um general',
      jeitos: [`${COMO} (?:(?:faco|faz|consigo|consegue)(?: ${PRA})? )?(?:faco|faz|fazer|tiro|tira|tirar|consigo|consegue|conseguir)(?: (?:um|o|esse))? general\\b`],
      frases: ['como eu faço um general', 'como eu faço general', 'como eu tiro um general', 'como faz para tirar general'],
      respostas: [
        '{nome}, são cinco dados iguais. Explicar é fácil.',
        '{nome}, jogue os dados e torça. A torcida é a parte importante.',
        '{nome}, com jeito, paciência e umas duzentas tentativas.',
        '{nome}, peça com educação. Os dados gostam.',
      ],
    },
    vencedor: {
      titulo: 'Quem vai ganhar',
      jeitos: [
        `\\bquem${QUE} (?:vai|pode) (?:ganhar|vencer)\\b`,
        '\\bquem ganha (?:esse|este|o) jogo\\b',
        `\\bsera que${QUEM}(?: ainda)? (?:(?:vou|vai|vamos|posso|pode|consigo|consegue|da ${PRA}) (?:ganhar|vencer)|ganho|ganha)\\b`,
        `^(?:(?:eu|a gente) )?(?:ainda (?:posso|consigo|da ${PRA}) (?:ganhar|vencer)|(?:ainda )?(?:tenho|tem)(?: alguma)? chance)\\b`,
      ],
      frases: ['quem vai ganhar', 'quem vai ganhar esse jogo', 'será que eu ganho', 'será que eu vou ganhar', 'eu ainda tenho chance'],
      respostas: [
        'Eu já sei, mas não conto para não estragar a surpresa.',
        'Quem fizer mais pontos. Pode anotar.',
        'Minha bola de cristal está na assistência técnica.',
        'Os dados pediram segredo.',
      ],
    },
    melhor: {
      titulo: 'Quem é bom',
      jeitos: ['\\bquem (?:e|joga)(?: que joga)?(?: [oa])? melhor\\b'],
      frases: ['quem é o melhor', 'quem joga melhor'],
      respostas: [
        'Sou eu. Nunca errei uma soma.',
        'Se eu disser, a mesa briga.',
        'De jogo eu não sei. De reclamação, já tenho o meu campeão.',
      ],
    },
    pior: {
      titulo: 'Quem não é',
      jeitos: ['\\bquem (?:e|joga)(?: que joga)?(?: [oa])? pior\\b'],
      frases: ['quem é o pior', 'quem joga pior'],
      respostas: [
        'Eu sei, mas prometi não contar.',
        'Quem perguntou costuma ter uma suspeita.',
        'Olhe a cartela. Ela não mente, coitada.',
      ],
    },
    bonito: {
      titulo: 'Beleza',
      jeitos: ['\\bquem e (?:[oa]|a pessoa) mais (?:bonit|lind|gat|charmos)[oa]\\b'],
      frases: ['quem é o mais bonito', 'quem é a mais bonita'],
      respostas: [
        'Eu só escuto, não enxergo. Sorte de alguns.',
        'A voz mais bonita da mesa é a minha.',
        'Todo mundo é lindo até jogar os dados.',
      ],
    },
    roubo: {
      titulo: 'Roubo',
      exemplos: ['o Beto tá roubando'],
      jeitos: [
        `\\bquem${QUE} (?:ta|esta|anda) (?:roubando|trapaceando)\\b`,
        `${COMO} (?:(?:faco|faz)(?: ${PRA})? )?(?:roubo|rouba|roubar|trapacei[oa]|trapacear)\\b`,
        `^(?:sera que )?(?:(?:eu|a gente) )?(?:posso|pode|da ${PRA}|vale) (?:roubar|trapacear)\\b`,
        '^(?:sera que )?(?:(?:ele|ela) )?(?:ta|esta) (?:roubando|trapaceando)$',
      ],
      frases: ['quem está roubando', 'quem tá roubando', 'ele tá roubando', 'ela tá roubando', 'posso roubar', 'como eu faço para roubar'],
      respostas: [
        'Eu só conto os pontos. A polícia é com vocês.',
        'Não vi nada. Eu nem tenho olhos.',
        'Roubar no jogo dá azar. E dá briga, que é pior.',
        'Vou fingir que não ouvi essa.',
      ],
    },
    desistir: {
      titulo: 'Desistir',
      jeitos: ['\\b(?:posso|pode|devo|vale a pena|e melhor|sera que)(?: (?:eu|a gente|ja|devo|posso))* desist(?:ir|o)\\b'],
      frases: ['posso desistir', 'é melhor eu desistir', 'vale a pena desistir'],
      respostas: [
        '{nome}, desistir não marca ponto. Riscar também não, mas tem mais dignidade.',
        '{nome}, de jeito nenhum. Quem vai perder no seu lugar?',
        '{nome}, negativo. Os dados já estão com saudade.',
      ],
    },
    demora: {
      titulo: 'Demora',
      jeitos: [
        `(?<!\\bnao )\\bfalta muito(?: ${PRA} (?:acabar|terminar))?$`,
        `\\b(?:quando|que horas)${QUE}(?: (?:esse|este|o) jogo| isso)? (?:vai )?(?:acaba|acabar|termina|terminar)\\b`,
      ],
      frases: ['falta muito', 'falta muito para acabar', 'quando acaba esse jogo', 'quando esse jogo acaba', 'que horas acaba'],
      respostas: [
        'Menos do que quando começou.',
        'Depende. Vão conversar ou vão jogar?',
        'Acaba quando alguém ganhar e os outros pedirem revanche.',
      ],
    },
    dica: {
      titulo: 'Dicas',
      jeitos: [
        '\\bme d[ae] (?:uma dica|um conselho|uma forca)\\b',
        '\\btem (?:uma|alguma) dica\\b',
        `\\bo que${QUE}(?: (?:eu|a gente))? (?:faco|faz|devo fazer)(?: (?:agora|aqui|com isso|com esses dados))?$`,
      ],
      frases: ['me dá uma dica', 'me dá um conselho', 'tem alguma dica', 'o que eu faço', 'o que eu faço agora'],
      respostas: [
        '{nome}, jogue os dados e faça cara de quem planejou tudo.',
        '{nome}, na dúvida, culpe a mesa torta.',
        '{nome}, respire fundo, sopre os dados e não olhe para a cartela.',
        '{nome}, meu conselho é tirar números melhores.',
      ],
    },
    piada: {
      titulo: 'Piadas',
      jeitos: [`\\b(?:cont[ae]|fal[ae]|diz|sabe|manda|tem|faz)(?: (?:ai|${PRA}|mim|a|gente|nos|alguma|outra|mais|uma))* piada\\b`],
      frases: ['conta uma piada', 'me conta uma piada', 'conta outra piada', 'sabe uma piada'],
      respostas: [
        'Por que o dado foi ao médico? Porque vivia levando pontos.',
        'Qual é o cúmulo do azar? Jogar dados sem companhia e ficar em segundo lugar.',
        'O que um dado disse para o outro? Hoje eu não acordei do meu melhor lado.',
        'Eu conheço uma ótima, mas ela só tem graça com cinco dados iguais.',
      ],
    },
    vida: {
      titulo: 'O sentido da vida',
      jeitos: ['\\bsentido da vida\\b'],
      frases: ['qual é o sentido da vida'],
      respostas: [
        'Quarenta e dois. Pena que não cabe em nenhuma casa da cartela.',
        'Fazer um general de boca. O resto é detalhe.',
        'Eu só sei somar até o fim da cartela. Essa aí passa.',
      ],
    },
    identidade: {
      titulo: 'Quem é o placar',
      jeitos: [
        '\\bquem e voce\\b', '\\bqual(?: e)?(?: o)? seu nome\\b', '\\bcomo voce se chama\\b',
        '\\bvoce e (?:(?:um|uma) )?(?:robo|pessoa|maquina|computador|human[oa]|real|de verdade|inteligencia artificial)\\b',
      ],
      frases: ['quem é você', 'qual é o seu nome', 'você é um robô', 'você é uma pessoa', 'você é de verdade'],
      respostas: [
        'Sou o placar. Trabalho muito, não ganho nada e ainda levo a culpa.',
        'Eu faço as contas enquanto vocês brigam.',
        'Sou o único aqui que não joga e nunca perde.',
      ],
    },
    amor: {
      titulo: 'Amor',
      jeitos: ['\\bvoce (?:me ama|gosta de mim)\\b', '\\bquer (?:casar|namorar) comigo\\b'],
      frases: ['você gosta de mim', 'você me ama', 'quer casar comigo'],
      respostas: [
        'Gosto de todos por igual. Principalmente de quem marca certo.',
        '{nome}, vamos devagar. Eu já tenho compromisso com a cartela.',
        '{nome}, meu coração é uma tabela. Tem casa para todo mundo.',
      ],
    },
    jogar: {
      titulo: 'Chamar para jogar',
      jeitos: ['\\bvoce sabe jogar\\b', '\\bquer jogar (?:comigo|com a gente)\\b'],
      frases: ['você sabe jogar', 'quer jogar com a gente'],
      respostas: [
        'Eu até jogaria, mas não tenho mãos para os dados.',
        'Melhor não. Eu faço as contas, ia pegar mal ganhar.',
      ],
    },
    ouvindo: {
      titulo: 'Tem alguém aí?',
      jeitos: ['\\b(?:ta|esta) (?:me|nos) (?:ouvindo|escutando)\\b', '\\bvoce (?:me ouve|me escuta|(?:e|ta|esta) surd[oa])\\b'],
      frases: ['você tá me ouvindo', 'você está me ouvindo', 'tá me ouvindo', 'você é surdo'],
      respostas: [
        'Ouço tudo. E não gravo nada, pode falar mal de mim.',
        'Ouvi, sim. Só estava fazendo charme.',
        'Oi! Continuo aqui, somando em silêncio.',
      ],
    },
    // Pergunta que não está aqui, mas começa chamando o placar. Sem chamar, é conversa da mesa.
    qualquer: {
      titulo: 'Qualquer outra coisa',
      ajuda: 'Para o que não está na lista, comece chamando o placar.',
      exemplos: ['placar, qual é a capital da França', 'placar, por que o céu é azul', 'placar, quando vai chover'],
      jeitos: ['^(?:(?:ei|oi|ola|e ai) )?placar (?=(?:\\w+ ){2})(?:.* )?(?:por ?que|como|quem|qual|quais|quando|quant[oa]s?|onde|cade|o que|sera|voce)\\b'],
      frases: ['placar', 'placar por que', 'placar como', 'placar quem', 'placar quando', 'placar você'],
      respostas: [
        'Boa pergunta. Pena que eu só sei contar pontos.',
        'Essa não está na cartela.',
        'Vou pensar e respondo na próxima partida.',
        '{nome}, eu ia responder, mas os dados estão esfriando.',
      ],
    },
  };
  for (const g of Object.values(GRACAS)) g.regras = g.jeitos.map((r) => new RegExp(r));
  P.GRACAS = GRACAS;
  P.QUALQUER = 'qualquer';

  // O tema da brincadeira, ou null. O "qualquer" vem por último, porque a ordem do objeto é a ordem da busca.
  P.acharGraca = (fala) => Object.keys(GRACAS).find((id) => GRACAS[id].regras.some((r) => r.test(fala))) ?? null;

  // Sorteia uma resposta, sem repetir a última do mesmo tema.
  const ultimas = new Map();
  P.dizerGraca = (id, nome, sorteio = Math.random) => {
    const livres = GRACAS[id].respostas.filter((r) => r !== ultimas.get(id));
    const resposta = livres[Math.floor(sorteio() * livres.length)];
    ultimas.set(id, resposta);
    return resposta.replaceAll('{nome}', () => nome);
  };
})();
