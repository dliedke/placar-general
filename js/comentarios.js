// O placar falante: de vez em quando, no sorteio, comenta a jogada, dá uma dica para quem vai jogar ou brinca com a mesa. Só fala com a
// chave ligada. Não toca no DOM, porque os testes carregam no Node.
// O microfone pode pegar o fim destas frases. Por isso nenhuma, nem o fim dela, pode parecer ordem ou pergunta: um teste confere todas.
// Elas servem para qualquer pessoa, homem ou mulher.
(() => {
  const P = (globalThis.Placar ??= {});
  const t = P.t;

  // `{eu}` é quem acabou de marcar, `{vez}`, quem vai jogar, e `{lider}`, quem está na frente.
  const FRASES = P.FALANTE = {
    ligou: t(
      ['Oba! Prometo falar só quando tiver graça.', 'Até que enfim! Eu estava com a língua coçando.', 'Combinado. Falo pouco, mas falo bonito.'],
      ['Yay! I promise to speak only when it\'s funny.', 'Finally! I had so much to say.', 'Deal. Few words, but lovely ones.']),
    inicio: t(
      ['Valendo! {vez} começa. Boa sorte, vocês vão precisar.', 'Mesa pronta! {vez} abre o jogo. Tratem bem dos dados.', 'Começou! {vez} joga primeiro. Eu só faço as contas, não me culpem.', 'Dados na mesa! {vez} começa, e que vença quem reclamar menos.', 'Lá vamos nós! {vez} joga primeiro. Prometo não rir alto.'],
      ['Here we go! {vez} starts. Good luck, you\'ll need it.', 'The table is ready! {vez} goes first. Be nice to the dice.', 'And we\'re off! {vez} starts. I only do the math, don\'t blame me.', 'Dice on the table! {vez} starts, and may the one who complains the least win.', 'Off we go! {vez} plays first. I promise not to laugh out loud.']),
    general: t(
      ['Cinco iguais! Os dados estão com febre.', 'Isso aí foi ensaiado. Só pode.', 'Abram espaço, que {eu} está com tudo!', 'Que lance! Vou contar para os meus netos.'],
      ['Five alike! Those dice have a fever.', 'That was rehearsed. It had to be.', 'Make way, {eu} is on fire!', 'What a roll! I\'ll tell my grandchildren.']),
    duplo: t(
      ['Os dez dados obedeceram! Isso devia ser proibido.', 'Nunca mais lavem esses dados!', 'Podem aplaudir {eu}. De pé, por favor.'],
      ['All ten dice obeyed! That should be illegal.', 'Never wash those dice again!', 'You may applaud {eu}. Standing, please.']),
    ultimaRodada: t(
      ['Atenção, última rodada! Agora é para valer.', 'Última rodada! Quem tinha reza guardada, pode usar.', 'Última rodada! Respirem fundo.'],
      ['Attention, last round! Now it\'s serious.', 'Last round! If you were saving a prayer, use it.', 'Last round! Deep breaths, everyone.']),
    passou: t(
      ['{eu} passou na frente! Agora é aguentar a pressão.', 'Temos mudança na ponta: agora é {eu}!', 'Olha só! {eu} assumiu a ponta. Segurem essa fera.'],
      ['{eu} takes the lead! Now handle the pressure.', 'We have a change at the top: it\'s {eu} now!', 'Look at that! {eu} is in front. Somebody do something.']),
    empatou: t(
      ['Empate na frente! Agora ninguém pisca.', 'Tudo igual lá em cima. Estou adorando.'],
      ['Tied at the top! Nobody blink.', 'All square up there. I\'m loving this.']),
    mao: t(
      ['De primeira! {eu} nem suou.', 'No primeiro lance! Isso é exibição.', 'Assim, de primeira? Deixem um pouco para os outros.'],
      ['First try! {eu} didn\'t even sweat.', 'Right away! Now that\'s showing off.', 'Just like that? Leave some for the others.']),
    riscoGeneral: t(
      ['Adeus, general. Foi bonito sonhar.', 'O general mandou lembranças.', 'Lá se foi o general. Ninguém chora, hein?'],
      ['Goodbye, general. It was a beautiful dream.', 'The general sends his regards.', 'There goes the general. No crying, please.']),
    risco: t(
      ['Acontece nas melhores famílias.', 'Um minuto de silêncio por essa casa.', 'Essa doeu até em mim.', 'Coragem, {eu}. Dias melhores virão.', 'Ninguém viu nada. Eu vi, mas não conto.'],
      ['It happens in the best families.', 'A minute of silence for that box.', 'That one hurt even me.', 'Be brave, {eu}. Better days will come.', 'Nobody saw that. I did, but I won\'t tell.']),
    // Para quem está muito atrás. Só brinca com a diferença quando ainda é possível ganhar; senão, é pela honra.
    motiva: t(
      ['Força, {vez}! São {pontos} de diferença, mas os dados não sabem disso.', 'Eu acredito em {vez}. Só falta convencer os dados.', '{vez}, toda grande virada começa assim. Vamos lá!', 'Cabeça erguida, {vez}. Sua cartela ainda guarda até {resta}.', '{vez}, a mesa já está cantando vitória. Hora de estragar a festa.', 'Não desista, {vez}. Já vi gente pior ganhar. Com todo o respeito.', '{vez}, respire, sacuda bem os dados e mostre quem manda.'],
      ['Come on, {vez}! You\'re {pontos} behind, but the dice don\'t know that.', 'I believe in {vez}. Now we just need to convince the dice.', '{vez}, every great comeback starts like this. Let\'s go!', 'Chin up, {vez}. Your card still holds up to {resta}.', '{vez}, they\'re already celebrating. Time to ruin the party.', 'Don\'t give up, {vez}. I\'ve seen worse players win. With all due respect.', '{vez}, breathe, shake those dice well and show them who\'s boss.']),
    honra: t(
      ['{vez}, agora é pela honra. E honra vale muito.', '{vez}, sem pressão nenhuma: jogue bonito, que eu aplaudo.', 'Coragem, {vez}! Terminar de pé também é vitória.', '{vez}, na próxima partida todo mundo volta ao zero. Aguente firme!'],
      ['{vez}, now it\'s for honor. And honor is worth a lot.', '{vez}, no pressure at all: play it pretty, and I\'ll applaud.', 'Courage, {vez}! Finishing with your head up is a victory too.', '{vez}, next game everybody goes back to zero. Hang in there!']),
    reagiu: t(
      ['Olha a reação de {eu}! A diferença encolheu.', '{eu} acordou! Agora o jogo ficou bom.', 'Isso, {eu}! {lider} já está olhando para trás.', 'Assim que se faz, {eu}! Continue, que está funcionando.'],
      ['Look at {eu} bouncing back! The gap is shrinking.', '{eu} woke up! Now this is a game.', 'Yes, {eu}! {lider} is getting nervous.', 'That\'s the way, {eu}! Keep going, it\'s working.']),
    levanta: t(
      ['Cabeça erguida, {eu}. Tem jogo ainda.', 'Essa passou, {eu}. Sacode a poeira!', '{eu}, os dados estão devendo uma. Eu anotei.'],
      ['Chin up, {eu}. There\'s still game left.', 'That one is behind you, {eu}. Shake it off!', '{eu}, the dice owe you one. I wrote it down.']),
    jogada: t(
      ['Coisa fina!', 'Essa entrou bonito.', 'Jogada de gente grande.', 'Anotado com gosto.', 'Os dados gostam de {eu}.'],
      ['Classy!', 'That went in nicely.', 'Now that\'s how grown-ups play.', 'Written down with pleasure.', 'The dice like {eu}.']),
    alto: t(
      ['Capricho puro!', 'Assim até parece fácil.', 'Bela colheita, {eu}!', 'Que mão boa! Empresta para mim?'],
      ['Pure quality!', 'You make it look easy.', 'Nice harvest, {eu}!', 'What a hand! Can I borrow it?']),
    baixo: t(
      ['Já vi piores. Poucas vezes, mas vi.', 'Pelo menos não foi zero.', 'É pouco, mas é honesto.', 'Os dados estavam de folga.', 'De grão em grão, {eu} chega lá.'],
      ['I\'ve seen worse. Not often, but I have.', 'At least it wasn\'t zero.', 'It\'s small, but it\'s honest.', 'The dice were on a break.', 'Slow and steady, {eu}.']),
    espera: t(
      ['{vez}, os dados não vão se jogar sozinhos.', 'Sem pressa, {vez}. Eu não tenho compromisso.', 'Que silêncio. {vez} está pensando, ou foi buscar um lanche.', 'Ei, {vez}! Os dados estão ficando com frio.', '{vez}, eu espero. Só não sei se a mesa espera.'],
      ['{vez}, the dice won\'t roll themselves.', 'No rush, {vez}. I have nowhere to be.', 'So quiet. {vez} is thinking, or went to get a snack.', 'Hey, {vez}! The dice are getting cold.', '{vez}, I can wait. I\'m not sure the table can.']),
    // As dicas. Cada uma só aparece quando é verdade para quem vai jogar.
    ultimaCasa: t(
      ['{vez}, essa é a sua última jogada. É tudo ou nada.', 'Última chance, {vez}. Capriche.'],
      ['{vez}, this is your last play. All or nothing.', 'Last chance, {vez}. Make it pretty.']),
    viraJogo: t(
      ['{vez}, {lider} tem {pontos} a mais. Um general vira esse jogo.'],
      ['{vez}, {lider} is {pontos} ahead. One general turns this around.']),
    atras: t(
      ['{vez}, {lider} tem {pontos} a mais. Hora de acordar.', '{vez}, {lider} abriu {pontos}. Ainda dá tempo.'],
      ['{vez}, {lider} is {pontos} ahead. Time to wake up.', '{vez}, {lider} has pulled {pontos} clear. There\'s still time.']),
    barata: t(
      ['Dica para {vez}: se tudo der errado, sacrifique {barata}, que é onde se perde menos.'],
      ['A tip for {vez}: if it all goes wrong, sacrifice {barata}, where it costs you the least.']),
    seis: t(
      ['Dica para {vez}: não gaste o seis com um dado só.'],
      ['A tip for {vez}: don\'t waste the sixes on a single die.']),
    trio: t(
      ['Dica para {vez}: se vierem três iguais logo de cara, fique com eles e jogue o resto.'],
      ['A tip for {vez}: if you get three alike right away, keep them and roll the rest.']),
    primeiro: t(
      ['Dica para {vez}: jogada pronta no primeiro lance vale mais. Olhe bem antes de jogar de novo.'],
      ['A tip for {vez}: a hand that comes ready on the first roll is worth more. Look twice before you roll again.']),
    // Depois da câmera, sobre os dados que saíram.
    marcaria: t(
      ['Estou de olho: {casa} me agrada.', 'Esses dados estão pedindo {casa}.', 'Olha só: {casa} caiu do céu.'],
      ['I have my eye on this: {casa} would please me.', 'Those dice are begging for {casa}.', 'Look at that: {casa} fell from the sky.']),
    riscaria: t(
      ['Está feio. Acho que {casa} não escapa.', 'Os dados não ajudaram. Lá se vai {casa}.'],
      ['It looks ugly. I\'m afraid {casa} won\'t survive.', 'The dice didn\'t help. Nobody will miss {casa} today.']),
    // Só quando alguém pede um comentário, junto com os outros que valem na hora.
    comeco: t(
      ['Ainda nem começou, e já querem a minha opinião? Que honra.', 'Por enquanto, todo mundo está jogando bem. Ninguém jogou ainda.', 'Meu palpite: alguém vai reclamar dos dados.'],
      ['It hasn\'t even started, and you already want my opinion? What an honor.', 'So far, everybody is playing well. Nobody has rolled yet.', 'My prediction: somebody will blame the dice.']),
    medio: t(
      ['Nem bom, nem ruim. Jogada de quem não quer confusão.', 'Ficou na média. E a média também vence partidas.', 'Jogada honesta. Os dados até bocejaram.'],
      ['Not good, not bad. A play for people who avoid trouble.', 'Right on average. And average wins games too.', 'An honest play. The dice even yawned.']),
    ponta: t(
      ['{lider} está na frente por {vantagem}. Por enquanto.', '{lider} nem disfarça o sorriso. São {vantagem} de folga.'],
      ['{lider} is ahead by {vantagem}. For the moment.', '{lider} can\'t even hide that smile. That\'s a lead of {vantagem}.']),
    colado: t(
      ['Jogo colado! Só {vantagem} de diferença. Estou roendo as unhas, e nem tenho unhas.', 'Está tão apertado que eu refiz a conta duas vezes.'],
      ['So close! Just {vantagem} between them. I\'m biting my nails, and I don\'t even have nails.', 'It\'s so tight that I did the math twice.']),
    mesa: t(
      ['Estou adorando. Só falta a pipoca.', 'Os dados estão se divertindo mais do que vocês.', 'Já vi mesas mais quietas. Em biblioteca.', 'Vocês jogam, eu somo, e os dados levam a culpa. Que time!', 'Está um jogo bonito. De longe, principalmente.', 'Eu falaria mais, mas estou concentrado na soma.'],
      ['I\'m loving this. All we need is popcorn.', 'The dice are having more fun than you.', 'I\'ve seen quieter tables. In a library.', 'You roll, I add, and the dice take the blame. What a team!', 'It\'s a beautiful game. From a distance, mostly.', 'I\'d talk more, but I\'m busy adding.']),
    // No fim, depois de dizer quem ganhou.
    aperto: t(
      ['Foi por um fio! Vou precisar de um chá.', 'Que final! Até eu suei.'],
      ['By a hair! I need a cup of tea.', 'What a finish! Even I was sweating.']),
    surra: t(
      ['Isso não foi jogo, foi passeio.', 'Peguem leve da próxima vez, que tem criança olhando.', 'Quem ficou para trás, guarde essa raiva para a revanche.'],
      ['That wasn\'t a game, it was a parade.', 'Go easy next time, there are children watching.', 'If you were left behind, save that anger for the rematch.']),
    empate: t(['Resolvam no par ou ímpar.', 'Ninguém perdeu. Ninguém ganhou. Que coisa mais civilizada.'], ['Settle it with a coin.', 'Nobody lost, nobody won. How civilized.']),
    final: t(
      ['Quem perdeu lava a louça.', 'Os dados agradecem a preferência.', 'Foi um prazer fazer as contas.', 'Revanche? Eu topo.'],
      ['Losers do the dishes.', 'The dice thank you for your business.', 'It was a pleasure doing the math.', 'Rematch? I\'m in.']),
  };
  const DICAS = ['viraJogo', 'atras', 'barata', 'seis', 'trio', 'primeiro'];

  // Os que estão na frente, e a rodada: o que se compara antes e depois de marcar.
  P.comoEsta = (partida) => ({ lideres: P.lideranca(partida).lideres.map((x) => x.i), rodada: P.rodada(partida) });

  // Quem está muito atrás: 30 pontos, com cinco dados, e 60, com dez. Quem ainda não jogou não conta. `alcanca` diz se ainda é possível.
  const atraso = (partida, j) => {
    const { total, topo, resta } = P.chance(partida, j);
    const falta = topo - total;
    return { falta, longe: P.marcadas(partida.jogadores[j]) > 0 && falta >= 6 * P.quantosDados(partida), alcanca: resta > falta };
  };

  // As dicas que valem agora para quem está na vez.
  P.dicasPara = (partida) => {
    const vez = P.vez(partida);
    if (vez < 0) return {};
    const abertas = P.abertas(partida, vez);
    const aberta = (id) => abertas.find((c) => c.id === id);
    const dados = P.quantosDados(partida);
    const { lideres } = P.lideranca(partida);
    const falta = lideres.length === 1 && lideres[0].i !== vez ? lideres[0].total - P.total(partida.jogadores[vez]) : 0;
    const general = aberta('general');
    return {
      viraJogo: general && falta >= 2 * dados && falta < P.valor(partida, general),
      atras: falta >= 6 * dados && atraso(partida, vez).alcanca,
      barata: abertas.length > 2,
      seis: aberta('n6') && abertas.length > 1,
      trio: dados === 5 && abertas.some((c) => ['general', 'quadra', 'fula', 'trinca'].includes(c.id)),
      primeiro: partida.boca > 0 && abertas.some((c) => c.tipo === 'fixa'),
    };
  };

  // O que a marca de `casa` tem de especial, por ela mesma.
  const daMarca = (partida, casa, pontos) => {
    const dados = P.quantosDados(partida);
    const numero = casa.tipo === 'numero' ? pontos / casa.face : null;
    const general = /^general/.test(casa.id);
    return {
      duplo: casa.id === 'generalDuplo' && pontos > 0,
      general: general && pontos > 0,
      riscoGeneral: casa.id === 'general' && !pontos,
      mao: casa.tipo === 'fixa' && pontos > P.valor(partida, casa),
      risco: !pontos,
      jogada: casa.tipo === 'fixa' && pontos > 0,
      alto: numero >= 0.7 * dados,
      baixo: pontos > 0 && numero !== null && numero <= 0.2 * dados && casa.face > 2,
    };
  };

  // O que dá para comentar agora, para quem pede: a última marca, como está o jogo, as dicas e a mesa.
  const assuntos = (partida) => {
    const lance = partida.historico.at(-1);
    const pontos = lance && partida.jogadores[lance.j].marcas[lance.id];
    if (!partida.jogadores.some(P.marcadas)) return { jogada: [], jogo: [], resto: [['comeco']] };
    const vez = P.vez(partida);
    const marca = pontos === undefined ? {} : daMarca(partida, P.casa(partida, lance.id), pontos);
    const jogada = ['duplo', 'general', 'riscoGeneral', 'mao', 'risco', 'jogada', 'alto', 'baixo'].find((x) => marca[x]) ?? (pontos && 'medio'); // só o mais importante
    const { lideres, vantagem } = P.lideranca(partida);
    const { longe, alcanca } = atraso(partida, vez);
    const jogo = {
      ultimaRodada: P.rodada(partida) === P.casas(partida).length,
      empatou: lideres.length > 1,
      colado: lideres.length === 1 && vantagem <= P.quantosDados(partida),
      ponta: lideres.length === 1 && vantagem > P.quantosDados(partida),
      motiva: longe && alcanca,
      honra: longe && !alcanca,
      ultimaCasa: P.abertas(partida, vez).length === 1,
    };
    const dicas = P.dicasPara(partida);
    return { eu: lance?.j, jogada: jogada ? [jogada] : [], jogo: Object.keys(jogo).filter((x) => jogo[x]), resto: [DICAS.filter((x) => dicas[x]), ['mesa']] };
  };

  // Devolve sempre { texto, fala }: o que vai na tela e o que a voz diz, com o jeito de falar de cada nome. Ou null, quando fica quieto.
  // `sorte` é o sorteio, que os testes trocam.
  P.criarComentarista = (sorte = Math.random) => {
    const usadas = []; // as últimas frases, para não repetir
    let quieto = false; // acabou de comentar: na jogada seguinte só fala se for importante
    const escolher = (lista) => {
      const novas = lista.filter((f) => !usadas.includes(f));
      const frase = novas.length ? novas[Math.floor(sorte() * novas.length)] : lista.reduce((a, b) => (usadas.lastIndexOf(b) < usadas.lastIndexOf(a) ? b : a));
      usadas.push(frase);
      if (usadas.length > 20) usadas.shift();
      return frase;
    };
    const montar = (partida, tema, { eu = null, casa = null } = {}) => {
      const frase = escolher(FRASES[tema]);
      const vez = P.vez(partida);
      const { lideres, vantagem } = P.lideranca(partida);
      const nome = (i, falada) => { const n = partida.jogadores[i]?.nome ?? ''; return falada ? P.falado(partida, n) : n; };
      const por = (falada) => frase.replace(/\{(\w+)\}/g, (_, x) => {
        if (x === 'eu') return nome(eu, falada);
        if (x === 'vez') return nome(vez, falada);
        if (x === 'lider') return nome(lideres[0]?.i, falada);
        if (x === 'vantagem') return P.emPontos(vantagem);
        if (x === 'resta') return P.emPontos(P.chance(partida, vez).resta);
        if (x === 'pontos') return P.emPontos(lideres[0].total - P.total(partida.jogadores[vez]) || vantagem);
        return P.comArtigo(x === 'barata' ? P.menosFalta(partida, P.abertas(partida, vez)) : casa);
      });
      quieto = true;
      return { texto: por(false), fala: por(true), casa };
    };

    return {
      ligou: () => { const texto = escolher(FRASES.ligou); return { texto, fala: texto }; },
      inicio: (partida) => montar(partida, 'inicio'),
      espera: (partida) => montar(partida, 'espera'),
      // Alguém pediu: "placar, faça um comentário". Sempre tem resposta, de preferência uma que não saiu há pouco. `sobre` é 'jogada', 'jogo'
      // ou 'tudo'.
      pedido: (partida, sobre = 'tudo') => {
        const { eu, jogada, jogo, resto } = assuntos(partida);
        const grupos = { jogada, jogo }[sobre]?.length ? [{ jogada, jogo }[sobre]] : [jogada, jogo, ...resto];
        const frescos = grupos.map((g) => g.filter((x) => FRASES[x].some((f) => !usadas.includes(f)))).filter((g) => g.length);
        const um = (lista) => lista[Math.floor(sorte() * lista.length)];
        return montar(partida, um(um(frescos.length ? frescos : grupos.filter((g) => g.length))), { eu });
      },
      // Depois de a câmera ler os dados. `melhor` é a primeira das melhores opções.
      camera: (partida, melhor) => (sorte() < 0.6 ? montar(partida, melhor.pontos ? 'marcaria' : 'riscaria', { casa: melhor.casa }) : null),
      fim: (partida) => {
        const { lideres, vantagem } = P.lideranca(partida);
        const dados = P.quantosDados(partida);
        return montar(partida, lideres.length !== 1 ? 'empate' : vantagem <= dados ? 'aperto' : vantagem >= 12 * dados ? 'surra' : 'final');
      },
      // Uma marca nova de `j`. `antes` é o P.comoEsta de antes dela. Os temas vêm do mais importante para o menos, cada um com a sua chance.
      marca: (partida, { j, casa, pontos, antes }) => {
        const agora = P.comoEsta(partida);
        const vez = P.vez(partida);
        if (vez < 0) return null;
        const dados = P.quantosDados(partida);
        const foi = daMarca(partida, casa, pontos);
        const naFrente = P.marcadas(partida.jogadores[j]) > 1 && agora.lideres.includes(j) && !antes.lideres.includes(j);
        const dicas = P.dicasPara(partida);
        const dica = DICAS.filter((x) => dicas[x]);
        const [dele, doProximo] = [atraso(partida, j), atraso(partida, vez)];
        const temas = [
          ['duplo', foi.duplo, 1],
          ['general', foi.general, 1],
          ['ultimaRodada', agora.rodada > antes.rodada && agora.rodada === P.casas(partida).length, 1],
          ['passou', naFrente && agora.lideres.length === 1, 0.7],
          ['riscoGeneral', foi.riscoGeneral, 0.7],
          ['reagiu', dele.falta > 0 && dele.falta < 6 * dados && dele.falta + pontos >= 6 * dados && pontos >= 3 * dados && agora.lideres.length === 1, 0.6],
          ['mao', foi.mao, 0.7],
          ['ultimaCasa', P.abertas(partida, vez).length === 1, 0.5],
          ['empatou', naFrente && agora.lideres.length > 1, 0.5],
          ['levanta', foi.risco && dele.longe && dele.alcanca, 0.5],
          ['motiva', doProximo.longe && doProximo.alcanca, 0.4],
          ['honra', doProximo.longe && !doProximo.alcanca, 0.4],
          ['risco', foi.risco, 0.4],
          ['jogada', foi.jogada, 0.3],
          ['alto', foi.alto, 0.4],
          ['baixo', foi.baixo, 0.3],
          [dica[Math.floor(sorte() * dica.length)], dica.length, 0.3],
        ];
        const pausa = quieto;
        quieto = false;
        const tema = temas.find(([, vale, chance]) => vale && (chance === 1 || (!pausa && sorte() < chance)));
        return tema ? montar(partida, tema[0], { eu: j, casa }) : null;
      },
    };
  };
})();
