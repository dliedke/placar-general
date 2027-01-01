// As telas: montar a mesa, a cartela com o placar ao vivo e a folha de marcar.
(() => {
  const P = globalThis.Placar;
  const t = P.t;
  const VERSAO = new URL(document.currentScript.src).searchParams.get('v');
  const tela = document.getElementById('tela');
  const folha = document.getElementById('folha');
  const aviso = document.getElementById('aviso');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  let partida = P.carregar();
  let partidas = P.carregarPartidas(); // as que terminaram
  let tiradas = P.carregarTiradas(); // as que saíram da lista, para não voltarem do outro aparelho
  const DEVAGAR = 0.75;
  let naCartela = false;
  let microfone = false;

  // Guarda a partida e deixa em dia a cópia dela nas partidas anteriores. `terminou` é a hora de ela entrar lá.
  const guardar = (terminou = false) => {
    P.salvar(partida);
    nuvem.mudou();
    if (!terminou && !partidas.some((x) => x.id === partida.id)) return;
    partidas = P.registrar(partidas, partida, terminou ? Date.now() : null);
    P.salvarPartidas(partidas);
    if (partidas.some((x) => x.id === partida.id)) return;
    tiradas.ids[partida.id] = Date.now(); // desfizeram o fim
    P.salvarTiradas(tiradas);
  };

  // Todo texto entra como texto, nunca como HTML: os nomes são livres.
  const el = (tag, props = {}, ...filhos) => {
    const no = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === false || v === null || v === undefined) continue;
      if (k.startsWith('on')) no.addEventListener(k.slice(2), v);
      else no.setAttribute(k, v === true ? '' : v);
    }
    no.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
    return no;
  };

  // Cada pino é uma casa de uma grade 3 por 3, contada da esquerda para a direita.
  const PINOS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const svg = (tag, props) => {
    const no = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(props)) no.setAttribute(k, v);
    return no;
  };
  const dado = (face) => {
    const no = svg('svg', { class: 'dado', viewBox: '0 0 40 40', 'aria-hidden': 'true' });
    no.append(svg('rect', { width: 40, height: 40, rx: 9 }), ...PINOS[face].map((i) => svg('circle', { cx: 10 + (i % 3) * 10, cy: 10 + Math.floor(i / 3) * 10, r: 4 })));
    return no;
  };

  // Os dados que mostram a jogada. Os que não contam ficam apagados.
  const exemplo = ({ dados, contam }) => el('div', { class: 'exemplo', 'aria-hidden': 'true' }, dados.map((face, i) => {
    const no = dado(face);
    if (i >= contam) no.classList.add('fora');
    return no;
  }));
  const coroa = () => {
    const no = svg('svg', { class: 'coroa', viewBox: '0 0 30 24', 'aria-hidden': 'true' });
    no.append(svg('path', { d: 'M4 21.5 2 7l7.5 5L15 2l5.5 10L28 7l-2 14.5z' }));
    return no;
  };
  const ICONES = {
    trofeu: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H3.5V7A3.5 3.5 0 0 0 7 10.5M17 5.5h3.5V7a3.5 3.5 0 0 1-3.5 3.5M12 14v5M8 20h8',
    fala: 'M4 4.5h16v11.5H11L6.5 20v-4H4zM8.5 8.5h7M8.5 12h4',
    celular: 'M7 2.5h10v19H7zM12 7v7M9 11.5l3 3 3-3',
    camera: 'M3 8.5h4.2L9 5.5h6l1.8 3H21V19H3zM12 10a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8',
    medalha: 'M12 2.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4M8 14l-1.6 7.2L12 18.4l5.6 2.8L16 14',
    mandar: 'M8 10.5H5V21h14V10.5h-3M12 15V3M7.8 7 12 2.8 16.2 7',
    globo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3.3 12h17.4M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
    nuvem: 'M7 18.5h10.4a4 4 0 0 0 .6-7.95A6.1 6.1 0 0 0 6.5 9.2 4.7 4.7 0 0 0 7 18.5z',
    lixo: 'M4.5 7h15M9 7V4h6v3M6.5 7l1 13.5h9l1-13.5',
    alca: 'M8.5 6v0M8.5 12v0M8.5 18v0M15.5 6v0M15.5 12v0M15.5 18v0',
  };
  const icone = (nome) => {
    const no = svg('svg', { class: 'icone', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    no.append(svg('path', { d: ICONES[nome] }));
    return no;
  };

  const animar = (no, classe) => {
    no.classList.remove(classe);
    void no.offsetWidth;
    no.classList.add(classe);
  };

  const botaoTema = () => el('button', {
    type: 'button', class: 'tema', role: 'switch', 'aria-label': t('Modo escuro', 'Dark mode'), 'aria-checked': String(P.tema() === 'escuro'), onclick: P.trocarTema,
  }, el('span', {}));

  // Vem escrito na outra língua, para quem não lê esta. A tela inicial volta com o que já estava preenchido.
  const botaoIdioma = (aoTrocar) => {
    const [curto, nome, lingua] = t(['EN', 'English', 'en'], ['PT', 'Português', 'pt-BR']);
    return el('button', { type: 'button', class: 'idioma', lang: lingua, 'aria-label': nome, onclick: () => {
      aoTrocar();
      if (!P.trocarIdioma()) abrirFolha(t('Não deu para trocar', 'Could not switch'), t('O navegador está bloqueando os dados do site.', 'The browser is blocking site data.'));
    } }, icone('globo'), curto);
  };

  const desenhoMicrofone = () => {
    const no = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    no.append(svg('rect', { x: 9, y: 2.5, width: 6, height: 11.5, rx: 3 }), svg('path', { d: 'M5 11.5a7 7 0 0 0 14 0M12 18.5v3' }), svg('path', { class: 'corte', d: 'M4 3.5l16 17' }));
    return no;
  };

  // ---------- Folha que sobe de baixo ----------
  // `dono` é o número de quem joga, quando a folha é de uma pessoa só: ela sai na cor dele.
  const abrirFolhaDe = (dono, titulo, ajuda, ...corpo) => {
    fecharBalao();
    fecharCamera();
    folha.className = dono === null ? 'folha' : `folha j${dono}`;
    folha.replaceChildren(...[
      el('div', { class: 'folha-topo' },
        el('div', {}, el('h2', { id: 'folha-titulo' }, titulo), ajuda && el('p', {}, ajuda)),
        el('button', { type: 'button', class: 'fechar', 'aria-label': t('Fechar', 'Close'), onclick: () => folha.close() }, '✕')),
      ...corpo,
    ].filter(Boolean));
    if (!folha.open) folha.showModal();
    folha.scrollTop = 0;
  };
  const abrirFolha = (...resto) => abrirFolhaDe(null, ...resto);
  let camera = null; // só existe com a folha dela na tela, e por isso nunca fica ligada escondida
  const fecharCamera = () => { camera?.fechar(); camera = null; };
  folha.addEventListener('click', (e) => { if (e.target === folha) folha.close(); });

  // ---------- Balão que explica a casa ----------
  let balao = null;
  const fecharBalao = () => {
    balao?.no.remove();
    balao?.botao.removeAttribute('aria-describedby');
    balao?.botao.setAttribute('aria-expanded', 'false');
    balao = null;
  };
  const explicar = (casa, botao) => {
    const aberto = balao?.botao === botao;
    fecharBalao();
    if (aberto) return;
    const regra = P.explicar(partida, casa);
    const no = el('div', { class: 'balao', id: 'balao', role: 'tooltip', onclick: fecharBalao }, el('b', {}, casa.nome), regra.texto, exemplo(regra));
    document.body.append(no);
    const { top, bottom } = botao.getBoundingClientRect();
    const acima = bottom + no.offsetHeight + 14 > innerHeight;
    no.classList.toggle('acima', acima);
    no.style.top = `${acima ? top - no.offsetHeight - 6 : bottom + 6}px`;
    no.style.left = `${botao.getBoundingClientRect().left + 2}px`;
    botao.setAttribute('aria-expanded', 'true');
    botao.setAttribute('aria-describedby', 'balao');
    balao = { no, botao };
  };
  document.addEventListener('pointerdown', (e) => { if (balao && !balao.no.contains(e.target) && !balao.botao.contains(e.target)) fecharBalao(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharBalao(); });
  addEventListener('scroll', fecharBalao, true);
  addEventListener('resize', fecharBalao);

  // ---------- Voz e ouvido ----------
  // Qualquer toque na tela cala a voz. `calou` avisa o botão "O que é bom?" que este toque era só para calar.
  let calou = false;
  document.addEventListener('pointerdown', () => { calou = calar(); despedida = false; mexeram = Date.now(); ajustarOuvido(); }, true);

  // Fala com o microfone fora do caminho. No iPhone ele tem que fechar antes de a voz começar.
  const dizer = (texto, ritmo = 1, aoTerminar = null) => {
    if (P.iphone) Object.values(ouvidos).forEach((o) => o(false, true));
    P.falar(texto, ritmo, () => { aoTerminar?.(); ajustarOuvido(); });
    ajustarOuvido();
  };

  // A fala que vem de um toque pega o microfone do navegador aberto. No Android, fechar na hora em que ela começa corta o começo, que na
  // confirmação é o número. Por isso ele fecha antes, e a voz espera um instante.
  const FECHAR_ANTES = 300;
  let vaiFalar = 0;
  const calar = () => { const esperava = Boolean(vaiFalar); clearTimeout(vaiFalar); vaiFalar = 0; return P.calar() || esperava; };
  const dizerInteiro = (...fala) => {
    if (P.iphone || ouvido !== 'navegador' || !partes.microfone.hasAttribute('data-ouvindo')) { dizer(...fala); return; }
    vaiFalar = setTimeout(() => { vaiFalar = 0; dizer(...fala); }, FECHAR_ANTES);
    ajustarOuvido();
  };

  // A fala do fim do jogo. Fechar o microfone faz o Android trocar o modo do som, e isso cortava o começo dela, que é o nome de
  // quem ganhou. Por isso o sem apito, que no meio do jogo já fica aberto enquanto a voz fala, aqui só fecha depois.
  let despedida = false;
  const despedir = () => {
    despedida = true;
    dizer(`${P.falaFinal(partida)}${ligado.falante ? ` ${comentarista.fim(partida).fala}` : ''}`, 1, () => { despedida = false; });
  };

  // O placar falante, para quem liga: de vez em quando comenta a jogada, dá uma dica ou brinca (js/comentarios.js).
  const comentarista = P.criarComentarista();
  const comentar = ({ texto, fala }, falar = dizer) => { avisar(texto); falar(fala); };
  // Quem demora pode ouvir uma cutucada: uma só até a próxima marca, e nem sempre. Conta a partir do último toque ou da última fala.
  let mexeram = Date.now();
  let paciencia = Infinity;
  const novaPaciencia = () => { mexeram = Date.now(); paciencia = Math.random() < 0.5 ? 60000 + Math.random() * 60000 : Infinity; };
  setInterval(() => {
    if (!ligado.falante || !jogando() || document.visibilityState !== 'visible' || !parado() || Date.now() - mexeram < paciencia) return;
    paciencia = Infinity;
    comentar(comentarista.espera(partida), dizerInteiro);
  }, 3000);

  // Dois jeitos de ouvir, e a pessoa escolhe: o do navegador, que apita em alguns celulares, e o que entende no aparelho.
  const CHAVE_OUVIDO = 'placar-general:ouvido';
  // Marcar por voz e as respostas engraçadas vêm ligados, e quem não quer desliga na folha do microfone. O placar falante vem desligado.
  const ligado = { marcas: true, gracas: true, falante: false };
  for (const id of Object.keys(ligado)) try { ligado[id] = (localStorage.getItem(`placar-general:${id}`) ?? (ligado[id] ? 'sim' : 'nao')) !== 'nao'; } catch { /* navegação privada */ }
  const chave = (id, titulo, detalhe, aoMudar) => el('button', { type: 'button', class: 'chave', role: 'switch', 'aria-checked': String(ligado[id]), onclick: (e) => {
    ligado[id] = !ligado[id];
    e.currentTarget.setAttribute('aria-checked', String(ligado[id]));
    try { localStorage.setItem(`placar-general:${id}`, ligado[id] ? 'sim' : 'nao'); } catch { /* vale só até fechar */ }
    aoMudar?.();
  } }, el('span', {}, el('b', {}, titulo), el('small', {}, detalhe)), el('i', { 'aria-hidden': 'true' }));
  const chaveFalante = () => chave('falante', t('Placar falante', 'Chatty scorecard'), t('De vez em quando comenta, dá dicas e brinca', 'Now and then it comments, gives tips and jokes'), () => { if (ligado.falante) comentar(comentarista.ligou()); });
  let dica = 0;
  const entender = (trechos) => {
    mexeram = Date.now();
    const pedido = P.escutar(partida, trechos, ligado.gracas, ligado.marcas);
    clearTimeout(dica);
    // "General" sozinho não marca. Espera um instante, porque ainda pode virar "general é bom".
    const faltou = !pedido && ligado.marcas && P.faltouDizer(partida, trechos.at(-1)?.[0]);
    if (faltou) dica = setTimeout(() => avisar(faltou), 1200);
    return pedido;
  };
  const aoOuvir = (sim) => partes?.microfone.toggleAttribute('data-ouvindo', sim);
  const aoPerguntar = (pedido) => (pedido.marca ? marcarFalado(pedido) : pedido.desfaz ? desfazerFalado() : responder(pedido));
  const BAIXA = t('38 MB', '47 MB'); // o reconhecedor e o modelo da língua
  const aoFalhar = (erro) => {
    microfone = false;
    lembrarMicrofone();
    ajustarOuvido();
    abrirFolha(erro === 'download' ? t('O microfone não ligou', 'The microphone did not turn on') : t('O microfone desligou', 'The microphone turned off'), {
      'not-allowed': t('O navegador não deixou usar o microfone. Libere nas permissões do site e ligue de novo.', 'The browser blocked the microphone. Allow it in the site permissions and turn it on again.'),
      'service-not-allowed': t('Este navegador não deixa reconhecer a fala aqui. O botão "O que é bom?" continua funcionando.', 'This browser does not allow speech recognition here. The "What\'s good?" button still works.'),
      'audio-capture': t('Não achei o microfone, ou outro app está usando.', 'Could not find the microphone, or another app is using it.'),
      network: t('Para ouvir as perguntas pelo navegador precisa de internet.', 'The browser needs the internet to hear the questions.'),
      download: t('Não consegui baixar o que falta para entender a fala. Confira a internet e o espaço no celular e tente de novo.', 'Could not download what is needed to understand speech. Check the internet and the free space on the phone and try again.'),
    }[erro] ?? t('O reconhecimento de fala não funcionou neste aparelho. O botão "O que é bom?" continua funcionando.', 'Speech recognition did not work on this device. The "What\'s good?" button still works.'));
  };
  const ouvidos = {
    ...(P.temOuvidoLocal && { local: P.criarOuvidoLocal({ partida: () => partida, comGracas: () => ligado.gracas, comMarcas: () => ligado.marcas, entender, aoPerguntar, aoFalhar, aoOuvir, aoPronto: () => ajustarOuvido() }) }),
    ...(P.temOuvido && { navegador: P.criarOuvido({ entender, aoPerguntar, aoFalhar, aoOuvir }) }),
  };
  const OUVIDOS = {
    local: [t('Sem apito', 'No beep'), t(`O próprio celular entende, sem internet. Baixa ${BAIXA} na primeira vez.`, `The phone itself understands, with no internet. Downloads ${BAIXA} the first time.`)],
    navegador: [t('Do navegador', 'From the browser'), P.iphone ? t('Não baixa nada, mas neste aparelho falha mais, e o som pode ir para a internet.', 'Nothing to download, but it fails more on this device, and the sound may go to the internet.') : t('Não baixa nada, mas alguns celulares apitam, e o som pode ir para a internet.', 'Nothing to download, but some phones beep, and the sound may go to the internet.')],
  };
  let ouvido = null;
  try { ouvido = localStorage.getItem(CHAVE_OUVIDO); } catch { /* navegação privada */ }
  // No iPhone, o do navegador para de ouvir por um defeito do sistema. Lá vale o outro, para quem não escolheu.
  const escolheu = Object.hasOwn(ouvidos, ouvido ?? '');
  if (!escolheu) ouvido = ouvidos.navegador && !(P.iphone && ouvidos.local) ? 'navegador' : ouvidos.local ? 'local' : null;
  let preparando = false;

  // Quem deixou o microfone ligado encontra ele ligado da próxima vez. O celular só deixa abrir o som e falar dentro de um
  // toque, então ele espera o primeiro.
  const CHAVE_MICROFONE = 'placar-general:microfone';
  let esperaToque = false;
  let voltouEm = 0;
  try { esperaToque = Boolean(ouvido) && localStorage.getItem(CHAVE_MICROFONE) === 'sim'; } catch { /* navegação privada */ }
  const lembrarMicrofone = () => { try { localStorage.setItem(CHAVE_MICROFONE, microfone ? 'sim' : 'nao'); } catch { /* vale só até fechar */ } };
  const voltarMicrofone = () => {
    if (!esperaToque || !naCartela || P.acabou(partida)) return;
    esperaToque = false;
    voltouEm = Date.now();
    ligarMicrofone(escolheu); // sem ter escolhido, ainda vai baixar o modelo: aí mostra a folha
  };
  document.addEventListener('touchend', () => { voltarMicrofone(); ajustarOuvido(); }); // no iPhone, é este toque que libera o som
  document.addEventListener('click', voltarMicrofone);

  // Para descobrir por que um celular não entende: abrindo o app com ?ouvi, o pé da tela mostra o que o microfone escuta.
  if (new URLSearchParams(location.search).has('ouvi')) {
    const painel = document.body.appendChild(el('pre', { class: 'espia' }, t('Ligue o microfone', 'Turn the microphone on')));
    new ResizeObserver(() => document.documentElement.style.setProperty('--espia', `${painel.offsetHeight}px`)).observe(painel); // para não tapar o rodapé
    const frases = [];
    const reabriu = {};
    let pico = 0;
    let atraso = 0;
    let surdo = false;
    P.espiar = (e) => {
      if (e.dados) { pico = e.dados.reduce((m, x) => Math.max(m, Math.abs(x)), pico * 0.9); ({ atraso, surdo } = e); }
      if (e.reabriu) reabriu[e.reabriu] = (reabriu[e.reabriu] ?? 0) + 1;
      if (e.nota) { frases.push(`· ${e.nota}`); frases.splice(0, frases.length - 4); }
      if (e.texto) { frases.push(`${e.pedido ? '✓' : '✗'} ${[e.texto, ...(e.pedido ? [] : e.outras ?? [])].join(' | ')}`); frases.splice(0, frases.length - 4); }
      const som = ouvido === 'local' ? `, som${new URLSearchParams(location.search).get('ouvi') === 'cru' ? ' cru' : ''} ${(pico * 100).toFixed(1)}, atraso ${atraso.toFixed(1)} s${surdo ? ', falando' : ''}` : '';
      const safari = P.iphone ? `, Safari ${/Version\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? '?'}` : '';
      painel.textContent = [`${OUVIDOS[ouvido][0]}, versão ${VERSAO}${safari}${calmo.matches ? ', menos movimento' : ''}${som}`, ...(Object.keys(reabriu).length ? [`reabriu: ${Object.entries(reabriu).map(([x, n]) => `${x} ${n}`).join(', ')}`] : []), ...frases].join('\n');
    };
  }

  // Só ouve com a cartela na tela e com jogo em andamento. O do navegador também fecha enquanto a voz fala, para não ouvir
  // a si mesmo. O outro fica aberto e se faz de surdo, menos no iPhone.
  const ajustarOuvido = () => {
    const falando = P.falando() || Boolean(vaiFalar);
    const podeOuvir = microfone && naCartela && document.visibilityState === 'visible';
    const ouvindo = podeOuvir && !P.acabou(partida);
    ouvidos.navegador?.(ouvindo && ouvido === 'navegador' && !falando);
    ouvidos.local?.((ouvindo || (podeOuvir && despedida && falando)) && ouvido === 'local' && !(P.iphone && falando));
    partes?.microfone.setAttribute('aria-pressed', String(microfone || esperaToque));
    partes?.microfone.setAttribute('aria-busy', String(preparando));
  };

  const folhaPreparando = () => {
    const titulo = t('Preparando o microfone', 'Getting the microphone ready');
    abrirFolha(titulo, t(`Pode fechar e continuar o jogo: ele liga sozinho quando estiver pronto. Na primeira vez demora mais, porque baixa ${BAIXA}.`, `You can close this and keep playing: it turns on by itself when ready. The first time takes longer, because it downloads ${BAIXA}.`),
      el('progress', { 'aria-label': titulo }),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'simples', onclick: () => { ouvidos.local.soltar(); folha.close(); } }, t('Cancelar', 'Cancel'))));
  };

  // Chame dentro do toque: sem ele o celular não deixa a voz sair depois, nem abrir o som. `quieto` prepara sem abrir a folha.
  const ligarMicrofone = async (quieto = false) => {
    P.soltarVoz();
    if (ouvido === 'local') {
      const pronto = ouvidos.local.pronto();
      const preparo = ouvidos.local.preparar();
      if (!pronto) {
        preparando = true;
        ajustarOuvido();
        if (!quieto) folhaPreparando();
        let erro = null;
        try { await preparo; } catch (e) { erro = e; }
        preparando = false;
        if (erro === 'cancelado') { ajustarOuvido(); return; }
        if (erro) { aoFalhar(erro); return; }
        if (folha.querySelector('progress')) folha.close();
      }
    } else ouvidos.local?.soltar(); // devolve a memória
    microfone = true;
    lembrarMicrofone();
    try { localStorage.setItem(CHAVE_OUVIDO, ouvido); } catch { /* vale só até fechar */ }
    ajustarOuvido();
  };

  // Abre em outra aba. O `opener` deixa o "Voltar" de lá fechar a aba, em vez de abrir um segundo placar.
  const linkFrases = (texto, desenho = null) => el('a', { class: !desenho && 'simples', href: 'frases.html', target: '_blank', rel: 'opener' }, desenho, texto);

  const tocarMicrofone = () => {
    if (esperaToque) { voltarMicrofone(); return; }
    if (Date.now() - voltouEm < 1000) return; // este toque foi o que religou
    if (microfone) { microfone = false; lembrarMicrofone(); ajustarOuvido(); return; }
    if (preparando) { folhaPreparando(); return; }
    const outro = partida.jogadores[(P.vez(partida) + 1) % partida.jogadores.length].nome;
    const opcoes = Object.keys(ouvidos);
    const escolher = (id) => {
      ouvido = id;
      try { localStorage.setItem(CHAVE_OUVIDO, id); } catch { /* vale só até fechar */ }
    };
    const ordens = t(['16 no 4', 'Fula de mão'], ['16 on the 4', 'Full house on the first roll']).map((x) => el('li', { hidden: !ligado.marcas }, x));
    abrirFolha(t('Falar com o placar', 'Talk to the scorecard'), t('É só falar com o microfone ligado. O placar não grava nada.', 'Just talk with the microphone on. The scorecard records nothing.'),
      el('ul', { class: 'exemplos' }, ordens, t(['O que é bom?', `General é bom para ${outro}?`], ["What's good?", `Is the general good for ${outro}?`]).map((x) => el('li', {}, x))),
      chave('marcas', t('Marcar por voz', 'Score by voice'), t('Diga "16 no 4" e o ponto entra na cartela', 'Say "16 on the 4" and the points go in'), () => ordens.forEach((x) => { x.hidden = !ligado.marcas; })),
      linkFrases(t('Ver todas as frases', 'See all the phrases')),
      opcoes.length > 1
        ? el('fieldset', {}, el('legend', {}, t('Qual microfone?', 'Which microphone?')), el('div', { class: 'opcoes' }, opcoes.map((id) => el('label', { class: 'opcao' },
          el('input', { type: 'radio', name: 'ouvido', value: id, checked: ouvido === id, onchange: () => escolher(id) }),
          el('span', {}, el('b', {}, OUVIDOS[id][0]), el('small', {}, OUVIDOS[id][1]))))))
        : el('p', { class: 'recado' }, OUVIDOS[ouvido][1]),
      chave('gracas', t('Respostas engraçadas', 'Funny answers'), t('Para quem pergunta "por que eu sou tão ruim?"', 'For those who ask "why am I so bad?"')),
      chaveFalante(),
      el('div', { class: 'acoes fixa' }, el('button', { type: 'button', class: 'principal', onclick: () => { folha.close(); ligarMicrofone(); } }, t('Ligar o microfone', 'Turn on the microphone'))));
  };

  // ---------- Pôr na tela inicial ----------
  // O Chrome avisa quando dá para instalar, e aí o botão abre a pergunta dele. Nos outros, a folha mostra o caminho.
  let convite = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; });
  addEventListener('appinstalled', () => { convite = null; document.querySelector('.instalar')?.remove(); });

  const instalar = () => {
    if (convite) { convite.prompt(); convite = null; return; } // cada convite só vale uma vez
    const passos = P.iphone
      ? t(['Toque em Compartilhar, o quadrado com a seta para cima. Se ele não aparecer, procure no menu do navegador.', 'Toque em "Adicionar à Tela de Início".', 'Toque em "Adicionar".'],
        ['Tap Share, the square with the arrow pointing up. If you can\'t see it, look in the browser menu.', 'Tap "Add to Home Screen".', 'Tap "Add".'])
      : t(['Abra o menu do navegador. No Chrome, são os três pontinhos.', 'Toque em "Adicionar à tela inicial" ou "Instalar".', 'Confirme.'],
        ['Open the browser menu. In Chrome, it is the three dots.', 'Tap "Add to Home screen" or "Install".', 'Confirm.']);
    abrirFolha(NA_TELA_INICIAL, t('O placar abre como um app, sem a barra do navegador, e funciona sem internet.', 'The scorecard opens like an app, without the browser bar, and works offline.'),
      el('ol', { class: 'passos' }, passos.map((x) => el('li', {}, x))),
      P.iphone && el('p', { class: 'recado' }, t('O app novo começa vazio. Se tiver uma partida em andamento, termine por aqui antes.', 'The new app starts empty. If you have a game in progress, finish it here first.')),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', onclick: () => folha.close() }, t('Entendi', 'Got it'))));
  };
  const NA_TELA_INICIAL = t('Adicionar à tela inicial', 'Add to home screen');
  const comoApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const botaoInstalar = () => !comoApp() && el('button', { type: 'button', class: 'instalar', onclick: instalar }, icone('celular'), NA_TELA_INICIAL);

  const DEIXAR = t('Deixar como está', 'Leave as is');
  const emVitorias = (n) => `${n} ${n === 1 ? t('vitória', 'win') : t('vitórias', 'wins')}`;

  // ---------- Nova partida ----------
  const FOLGA = 6; // quanto o dedo anda, em pixels, até o toque virar arrasto
  let preenchendo = false; // mexeu na tela inicial e ainda não começou
  const telaNova = () => {
    naCartela = false;
    fecharBalao();
    P.calar();
    ajustarOuvido();
    const base = partida;
    // Na primeira partida, o que já foi preenchido fica no histórico da aba, para não se perder se a página recarregar.
    // Trocar de idioma também recarrega, e aí vale o preenchido mesmo com uma partida guardada.
    const trocou = Boolean(history.state?.trocou);
    const rascunho = trocou || !base ? history.state : null;
    const nomes = Array.from({ length: P.MAX_JOGADORES }, (_, i) => (rascunho ? rascunho.nomes[i] : base?.jogadores[i]?.nome) ?? '');
    const escolha = { quantos: rascunho?.quantos ?? base?.jogadores.length ?? 2, dados: rascunho?.dados ?? base?.dados ?? 5, cartela: P.cartelaPara(5, rascunho?.cartela ?? base?.cartela ?? 'classica') };
    const guardarRascunho = () => { preenchendo = true; history.replaceState({ nomes, ...escolha }, ''); };
    const lembrarTroca = () => history.replaceState({ nomes, ...escolha, trocou: true, preenchendo }, '');
    preenchendo = trocou && Boolean(rascunho.preenchendo);
    if (trocou) history.replaceState({ nomes, ...escolha }, ''); // vale uma vez só
    const emAndamento = Boolean(base) && !P.acabou(base) && base.jogadores.some((j) => P.marcadas(j));

    const campos = el('div', { class: 'nomes' });
    // Com dez dados a cartela é uma só, a das duplas, e não há o que escolher.
    const comDez = el('p', { class: 'dica' }, t('Com dez dados, a cartela ganha as jogadas duplas, que valem o dobro.', 'With ten dice, the card gets the double hands, worth twice the points.'));
    const mostrarCartelas = () => { cartelas.hidden = escolha.dados !== 5; comDez.hidden = !cartelas.hidden; };
    // Arrastar pelo número: o nome segue o dedo, os outros abrem lugar, e número e cor já são os do lugar novo. Sem andar, é só
    // um toque no campo.
    const arrastar = (e, de) => {
      if (!e.isPrimary || e.button) return;
      const alca = e.currentTarget;
      const linhas = [...campos.children];
      const passo = linhas[1].offsetTop - linhas[0].offsetTop;
      let para = de;
      let y = 0;
      let andou = false;
      const andar = (x) => {
        if (x.pointerId !== e.pointerId) return;
        y = Math.max(-de * passo, Math.min((linhas.length - 1 - de) * passo, x.pageY - e.pageY));
        if (!andou && Math.abs(y) < FOLGA) return;
        andou = true;
        campos.classList.add('arrastando');
        linhas[de].classList.add('na-mao');
        para = de + Math.round(y / passo);
        linhas.forEach((no, k) => {
          const lugar = k === de ? para : k + (k > de && k <= para ? -1 : k < de && k >= para ? 1 : 0);
          no.style.translate = `0 ${k === de ? y : (lugar - k) * passo}px`;
          no.classList.remove('j0', 'j1', 'j2', 'j3');
          no.classList.add(`j${lugar}`);
          no.querySelector('b').textContent = String(lugar + 1);
          no.querySelector('input').placeholder = P.semNome(lugar);
        });
      };
      const soltar = (x) => {
        if (x.pointerId !== e.pointerId) return;
        ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => alca.removeEventListener(t, t === 'pointermove' ? andar : soltar));
        if (!andou) return;
        campos.classList.remove('arrastando');
        // O celular tomou o dedo para outra coisa: volta tudo para o lugar.
        if (x.type === 'pointercancel') para = de;
        // `nomes` é sempre a mesma lista, porque os campos mexem nela.
        if (para !== de) { nomes.splice(para, 0, ...nomes.splice(de, 1)); guardarRascunho(); }
        desenharNomes();
        const no = campos.children[para];
        no.style.setProperty('--de', `${y - (para - de) * passo}px`);
        animar(no, 'solta');
      };
      alca.setPointerCapture(e.pointerId);
      alca.addEventListener('pointermove', andar);
      alca.addEventListener('pointerup', soltar);
      alca.addEventListener('pointercancel', soltar);
    };
    const desenharNomes = () => campos.replaceChildren(...nomes.slice(0, escolha.quantos).map((nome, i) => {
      const campo = el('input', {
        type: 'text', maxlength: P.MAX_NOME, placeholder: P.semNome(i), 'aria-label': t(`Nome do jogador ${i + 1}`, `Name of player ${i + 1}`),
        autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: i + 1 < escolha.quantos ? 'next' : 'done',
        oninput: (e) => { nomes[i] = e.target.value; guardarRascunho(); },
        onkeydown: (e) => {
          if (e.key !== 'Enter' || i + 1 >= escolha.quantos) return;
          e.preventDefault();
          campos.querySelectorAll('input')[i + 1].focus();
        },
      });
      campo.value = nome;
      return el('label', { class: `j${i}` }, el('span', { 'aria-hidden': 'true', onpointerdown: (e) => arrastar(e, i) }, icone('alca'), el('b', {}, String(i + 1))), campo);
    }));

    const opcao = (grupo, valor, ...conteudo) => el('label', { class: 'opcao' },
      el('input', { type: 'radio', name: grupo, value: valor, checked: escolha[grupo] === valor, onchange: () => { escolha[grupo] = valor; guardarRascunho(); desenharNomes(); mostrarCartelas(); } }),
      el('span', {}, ...conteudo));

    const comecar = (e) => {
      e.preventDefault();
      partida = P.novaPartida({ nomes: nomes.slice(0, escolha.quantos), cartela: P.cartelaPara(escolha.dados, escolha.cartela), dados: escolha.dados }, base);
      guardar();
      if (ligado.falante) comentar(comentarista.inicio(partida)); // antes da cartela, que abriria o microfone
      telaCartela();
    };

    const temVitorias = () => Boolean(base) && [...P.vitorias(base).values()].some(Boolean);
    const limpar = temVitorias() && el('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: () => {
      const conta = [...P.vitorias(base)].filter(([, n]) => n).map(([nome, n]) => `${nome} ${n}`);
      abrirFolha(t('Limpar as vitórias de todos?', 'Clear everyone\'s wins?'), t(`Hoje: ${P.juntarNomes(conta)}. Não dá para desfazer.`, `Now: ${P.juntarNomes(conta)}. This can't be undone.`),
        el('div', { class: 'acoes' },
          el('button', { type: 'button', class: 'principal', onclick: () => {
            P.limparVitorias(base);
            guardar();
            folha.close();
            limpar.hidden = true;
            aviso.textContent = t('Vitórias limpas', 'Wins cleared');
          } }, t('Limpar', 'Clear')),
          el('button', { type: 'button', class: 'simples', onclick: () => folha.close() }, DEIXAR)));
    } }, icone('lixo'), t('Limpar as vitórias de todos', 'Clear everyone\'s wins'));

    const cartelas = el('fieldset', {}, el('legend', {}, t('Cartela', 'Scorecard')),
      el('div', { class: 'opcoes duas' }, Object.entries(P.CARTELAS).filter(([, c]) => !c.dados).map(([id, c]) => opcao('cartela', id, el('b', {}, c.nome), el('small', {}, c.resumo)))));
    desenharNomes();
    mostrarCartelas();

    tela.className = 'nova';
    tela.replaceChildren(
      el('header', { class: 'marca' }, el('div', { class: 'ajustes' }, botaoIdioma(lembrarTroca), botaoTema()), el('div', { class: 'dados', 'aria-hidden': 'true' }, [6, 6, 6, 6, 6].map(dado)), el('h1', {}, t('Placar do ', 'Dice scorecard '), el('span', { class: 'letreiro' }, 'General'))),
      el('form', { onsubmit: comecar },
        el('div', { class: 'quantidades' },
          el('fieldset', {}, el('legend', {}, t('Quantos jogam?', 'How many players?')),
            el('div', { class: 'opcoes tres' }, [2, 3, 4].map((n) => opcao('quantos', n, el('b', {}, String(n)))))),
          el('fieldset', {}, el('legend', {}, t('Quantos dados?', 'How many dice?')),
            el('div', { class: 'opcoes duas' }, Object.keys(P.MODALIDADES).map((n) => opcao('dados', Number(n), el('b', {}, n))))),
          comDez),
        el('fieldset', {}, el('legend', {}, t('Quem joga, na ordem da mesa', 'Who is playing, in table order')), campos),
        cartelas,
        el('div', { class: 'acoes' },
          el('button', { type: 'submit', class: 'principal' }, t('Começar', 'Start')),
          emAndamento && el('p', { class: 'cuidado' }, t('Começar apaga a partida em andamento.', 'Starting erases the game in progress.')),
          base && el('button', { type: 'button', class: 'simples', onclick: telaCartela }, t('Voltar para a cartela', 'Back to the scorecard')))),
      el('nav', { class: 'mais', 'aria-label': t('Mais', 'More') }, chaveFalante(), botaoPartidas(icone('trofeu')), botaoRecordes(icone('medalha')), botaoConta(), linkFrases(t('O que dizer em voz alta', 'What to say out loud'), icone('fala')), botaoInstalar(), limpar),
      el('p', { class: 'versao' }, `${t('Versão', 'Version')} ${VERSAO}`),
    );
    scrollTo(0, 0);
  };

  // ---------- Cartela ----------
  let partes = null;

  const telaCartela = () => {
    naCartela = true;
    setTimeout(P.ajudantes.preparar, 1000); // depois que a tela assentar, para a câmera não ter que esperar por eles
    fecharBalao();
    const { jogadores } = partida;
    partes = { frase: el('p', { class: 'frase', 'aria-live': 'polite' }), totais: [], colunas: [], casas: new Map() };

    const temVitoria = jogadores.some((j) => j.vitorias);
    const cabeca = jogadores.map((j, i) => {
      const total = el('output', { class: 'total' }, '0');
      const coluna = el('th', { scope: 'col', class: `j${i}` }, el('div', { class: 'placa' }, coroa(),
        el('button', { type: 'button', class: 'nome', 'aria-haspopup': 'dialog', onclick: () => folhaNome(i) }, j.nome), total,
        temVitoria && el('span', { class: 'extra' }, ...(j.vitorias ? [el('span', { 'aria-hidden': 'true' }, `★ ${j.vitorias}`), el('span', { class: 'so-leitor' }, emVitorias(j.vitorias))] : []))));
      partes.totais[i] = total;
      partes.colunas[i] = coluna;
      return coluna;
    });

    // O quadradinho de cada casa: a face do dado, os pontos que ela vale ou, nas de somar, um mais.
    const quadrado = (c) => (c.tipo === 'numero' ? dado(c.face) : el('span', { class: 'valor', 'aria-hidden': 'true' }, c.tipo !== 'fixa' ? '+' : P.valor(partida, c) > 99 ? el('small', {}, String(P.valor(partida, c))) : String(P.valor(partida, c))));
    const linhas = P.casas(partida).map((c) => el('tr', {},
      el('th', { scope: 'row' }, el('button', { type: 'button', class: 'casa', 'aria-expanded': 'false', onclick: (e) => explicar(c, e.currentTarget) }, quadrado(c), el('span', {}, c.nome))),
      jogadores.map((_, j) => {
        const botao = el('button', { type: 'button', onclick: () => folhaMarcar(j, c) });
        partes.casas.set(`${j}:${c.id}`, botao);
        return el('td', { class: `j${j}` }, botao);
      })));

    partes.vez = el('button', { type: 'button', class: 'vez', 'aria-haspopup': 'dialog', onclick: folhaVez });
    partes.rodada = el('td', { class: 'canto' });
    partes.bom = el('button', { type: 'button', class: 'desfazer cheio bom', onclick: () => { if (!calou) dizerOQueEBom(); } }, t('O que é bom?', "What's good?"));
    partes.camera = el('button', { type: 'button', class: 'desfazer cheio ver-dados', 'aria-label': t('Ler os dados com a câmera', 'Read the dice with the camera'), 'aria-haspopup': 'dialog', onclick: folhaDados }, icone('camera'));
    partes.microfone = el('button', { type: 'button', class: 'microfone', 'aria-label': t('Marcar e perguntar em voz alta', 'Score and ask out loud'), 'aria-pressed': 'false', onclick: tocarMicrofone }, desenhoMicrofone());
    partes.desfazer = el('button', { type: 'button', class: 'desfazer', onclick: desfazer }, t('Desfazer', 'Undo'));
    partes.resultado = el('button', { type: 'button', class: 'desfazer cheio', onclick: folhaResultado }, t('Resultado', 'Result'));

    tela.className = 'jogo';
    tela.replaceChildren(
      el('header', { class: 'topo' }, partes.frase, partes.microfone, botaoTema(), el('button', { type: 'button', class: 'simples', 'aria-label': t('Nova partida', 'New game'), onclick: telaNova }, t('Nova', 'New'))),
      el('div', { class: 'papel' }, el('table', { style: `--casas:${linhas.length}`, class: `de-${jogadores.length}` },
        el('caption', { class: 'so-leitor' }, t('Cartela do General', 'General scorecard')),
        el('thead', {}, el('tr', {}, partes.rodada, cabeca)),
        el('tbody', {}, linhas))),
      el('footer', { class: 'pe' }, partes.vez, partes.desfazer, partes.bom, partes.camera, partes.resultado),
    );
    atualizar();
    scrollTo(0, 0);
    ficarAceso();
  };

  // O total sobe contando, para a mesa perceber a mudança.
  const contar = (no, ate) => {
    const de = Number(no.textContent) || 0;
    no.dataset.alvo = ate;
    if (de === ate || calmo.matches) { no.textContent = ate; return; }
    const inicio = performance.now();
    const passo = (agora) => {
      if (Number(no.dataset.alvo) !== ate) return;
      const t = Math.min(1, Math.max(0, (agora - inicio) / 450));
      no.textContent = Math.round(de + (ate - de) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  };

  const atualizar = () => {
    const vez = P.vez(partida);
    const fim = P.acabou(partida);
    const frente = new Set(P.lideranca(partida).lideres.map((x) => x.i));

    partida.jogadores.forEach((j, i) => {
      partes.colunas[i].querySelector('.nome').textContent = j.nome;
      contar(partes.totais[i], P.total(j));
      partes.colunas[i].classList.toggle('na-vez', i === vez);
      partes.colunas[i].classList.toggle('na-frente', frente.has(i));
      for (const c of P.casas(partida)) {
        const botao = partes.casas.get(`${i}:${c.id}`);
        const pontos = j.marcas[c.id];
        botao.replaceChildren(...(pontos === undefined ? [] : [el('span', {}, pontos === 0 ? '✕' : String(pontos))]));
        botao.className = pontos === undefined ? 'vazia' : pontos === 0 ? 'riscada' : 'marcada';
        botao.parentElement.classList.toggle('na-vez', i === vez);
        botao.setAttribute('aria-label', `${j.nome}, ${c.nome}: ${pontos === undefined ? t('marcar', 'score') : pontos === 0 ? t('riscada', 'scratched') : P.emPontos(pontos)}`);
      }
    });

    const frase = P.frase(partida);
    if (partes.frase.textContent !== frase) {
      partes.frase.textContent = frase;
      animar(partes.frase, 'mudou');
    }
    partes.vez.disabled = fim;
    partes.vez.className = fim ? 'vez' : `vez j${vez}`;
    partes.vez.replaceChildren(...(fim ? [el('b', {}, t('Fim de jogo', 'Game over'))] : [t('Vez de', 'Your turn,'), el('b', {}, partida.jogadores[vez].nome)]));
    partes.rodada.replaceChildren(t('Rodada', 'Round'), el('b', {}, `${P.rodada(partida)} ${t('de', 'of')} ${P.casas(partida).length}`));
    partes.bom.hidden = fim;
    partes.camera.hidden = fim;
    partes.desfazer.disabled = !partida.historico.length;
    partes.resultado.hidden = !fim;
    partes.microfone.hidden = fim || !ouvido;
    novaPaciencia();
    ajustarOuvido();
  };

  const marcar = (j, casa, pontos) => {
    const antes = P.acabou(partida);
    const tinha = partida.jogadores[j].marcas[casa.id]; // corrigir o general não é outro general
    folha.close();
    if (!P.marcar(partida, j, casa.id, pontos)) return;
    const terminou = !antes && P.acabou(partida);
    guardar(terminou);
    P.calar();
    if (terminou) despedir(); // antes de atualizar, que fecharia o microfone
    atualizar();
    animar(partes.casas.get(`${j}:${casa.id}`), 'nova-marca');
    if (!terminou) {
      if (/^general/.test(casa.id) && pontos && !tinha) festaDoGeneral(casa.dupla);
      return;
    }
    festa?.remove();
    folhaResultado();
    if (P.lideranca(partida).lideres.length) P.confete(P.recordeNovo(partidas, partida) ? 4 : 2.5);
  };

  // Cinco dados iguais merecem, e o general duplo merece mais. Sem voz: a marca já é confirmada. O último general do jogo já cai na
  // festa do fim.
  let festa = null;
  const festaDoGeneral = (duplo) => {
    festa?.remove();
    const esta = festa = el('div', { class: 'general', 'aria-hidden': 'true' },
      el('div', {}, Array(5).fill(6).concat(duplo ? Array(5).fill(5) : []).map(dado)), el('b', { class: 'letreiro' }, duplo ? t(['General', el('br'), 'duplo!'], ['Double', el('br'), 'general!']) : 'General!'));
    document.body.append(esta);
    setTimeout(() => esta.remove(), 2400);
    P.confete(duplo ? 2.5 : 1.2);
  };

  // O que o placar entendeu, ou por que não marcou, aparece escrito por um instante.
  let apagar = 0;
  const avisar = (texto, comentario = null) => {
    aviso.replaceChildren(texto, ...(comentario ? [el('small', {}, comentario)] : []));
    aviso.className = 'dito';
    clearTimeout(apagar);
    apagar = setTimeout(() => { aviso.className = 'so-leitor'; }, 5000);
  };

  let ultimaFalada = null;
  const marcarFalado = (pedido, falar = dizer) => {
    const { j, marca, comNome, vez } = pedido;
    if (escrevendo) return;
    const agora = Date.now();
    const corrige = !comNome && marca.pontos !== null && P.ehCorrecao(marca, ultimaFalada, agora);
    if (marca.erro && !corrige) {
      avisar(P.dizerMarca(partida, j, marca));
      dizer(P.dizerMarca(partida, j, marca, true));
      return;
    }
    const dono = corrige ? ultimaFalada.j : j;
    const jaTinhaAcabado = P.acabou(partida);
    const nova = marca.pontos !== null && partida.jogadores[dono].marcas[marca.id] === undefined;
    const antes = P.comoEsta(partida);
    ultimaFalada = { j: dono, id: marca.id, pontos: marca.pontos, quando: agora };
    marcar(dono, P.casa(partida, marca.id), marca.pontos);
    const feita = { id: marca.id, pontos: marca.pontos };
    // Só comenta marca nova: nem correção nem a que já veio com uma pergunta.
    const comentario = ligado.falante && nova && !corrige && !vez ? comentarista.marca(partida, { j: dono, casa: P.casa(partida, marca.id), pontos: marca.pontos, antes }) : null;
    avisar(P.dizerMarca(partida, dono, feita), comentario?.texto);
    if (P.acabou(partida) && !jaTinhaAcabado) return; // a voz já está dizendo quem ganhou
    // Quem ouve um erro corrige em seguida: o tempo para isso conta a partir do fim da fala.
    const falada = ultimaFalada;
    const perguntou = vez ? ` ${P.responder(partida, { j, vez }).texto}` : ''; // "16 no 4, quem é agora?"
    falar(P.confirmar(pedido) + perguntou + (comentario ? ` ${comentario.fala}` : ''), 1, () => { falada.quando = Date.now(); });
  };

  // Marcada no toque, na cartela ou depois da câmera: confirma na tela e na voz, igual a quem marca falando.
  const marcarNoToque = (j, casa, pontos, mao) => {
    const pedido = P.pedidoDoToque(partida, j, { id: casa.id, pontos }, mao);
    Object.values(ouvidos).forEach((o) => o.respondeu(pedido));
    marcarFalado(pedido, dizerInteiro);
  };

  // A lista sai devagar, para dar tempo de acompanhar na cartela. Se uma casa é boa ou não sai no ritmo normal, que é curto, e também a brincadeira, a vez e quem está ganhando.
  // E mexe nas casas da resposta, para quem está sem som.
  const responder = (pedido) => {
    if (pedido.comenta) { comentar(comentarista.pedido(partida, pedido.comenta)); return; }
    if (pedido.chance) avisar(P.dizerChance(partida, pedido.j)); // são muitos números para guardar de ouvido
    const { texto, abertas, usadas } = P.responder(partida, pedido);
    abertas.forEach((c) => animar(partes.casas.get(`${pedido.j}:${c.id}`), 'boa'));
    usadas.forEach((c) => animar(partes.casas.get(`${pedido.j}:${c.id}`), 'nova-marca'));
    if (pedido.vez) animar(partes.vez.querySelector('b'), 'nova-marca');
    dizer(texto, pedido.casas || pedido.graca || pedido.lider || pedido.vez || pedido.chance ? 1 : DEVAGAR);
  };
  const dizerOQueEBom = () => {
    const pedido = { j: P.vez(partida), casas: null };
    Object.values(ouvidos).forEach((o) => o.respondeu(pedido)); // o fim dessa fala também é eco
    responder(pedido);
  };

  const desfazer = () => {
    const lance = P.desfazer(partida);
    if (!lance) return null;
    ultimaFalada = null;
    guardar();
    atualizar();
    animar(partes.casas.get(`${lance.j}:${lance.id}`), 'nova-marca');
    P.calar();
    aviso.textContent = P.dizerDesfeito(partida, lance);
    return lance;
  };
  const desfazerFalado = () => {
    if (escrevendo) return;
    folha.close(); // a folha aberta pode ser da casa que mudou
    const lance = desfazer();
    avisar(P.dizerDesfeito(partida, lance));
    dizer(P.dizerDesfeito(partida, lance, true));
  };

  const folhaMarcar = (j, casa) => {
    const atual = partida.jogadores[j].marcas[casa.id];
    // Aqui não há o que corrigir falando: quem disser outros pontos logo depois é a próxima pessoa.
    const tocar = (pontos) => { marcarNoToque(j, casa, pontos, casa.tipo === 'fixa' && pontos > P.valor(partida, casa)); ultimaFalada = null; };
    const dados = (n) => el('span', { class: `quantos ${n === 4 ? 'quatro' : n > 5 ? 'muitos' : ''}`, 'aria-hidden': 'true' }, Array.from({ length: n }, () => dado(casa.face)));
    const botao = (pontos, rotulo, classe = '') => el('button', {
      type: 'button', class: `ponto ${classe}`, 'aria-pressed': atual === undefined ? null : String(atual === pontos), onclick: () => tocar(pontos),
    }, casa.tipo === 'numero' && pontos > 0 && dados(pontos / casa.face), el('b', {}, String(pontos)), rotulo && el('small', {}, rotulo));

    abrirFolhaDe(j, `${partida.jogadores[j].nome} · ${casa.nome}`, P.ajuda(partida, casa),
      casa.tipo === 'fixa' && exemplo(P.explicar(partida, casa)),
      el('div', { class: `pontos ${casa.tipo}` }, P.opcoes(partida, casa).map((o) => botao(o.pontos, o.rotulo))),
      el('div', { class: 'fim-folha' },
        botao(0, t('Riscar', 'Scratch'), 'riscar'),
        atual !== undefined && el('button', { type: 'button', class: 'simples', onclick: () => tocar(null) }, t('Apagar a marca', 'Erase the score'))));
  };

  // ---------- Ler os dados com a câmera ----------
  // Lê os dados de quem está na vez e mostra só o que dá para marcar com eles nas casas em aberto. Um toque marca.
  const folhaDados = () => {
    const j = P.vez(partida);
    const visor = el('canvas', { role: 'img', 'aria-label': t('O que a câmera está vendo', 'What the camera sees') });
    const moldura = el('div', { class: 'visor', hidden: true }, visor);
    const estado = el('p', { class: 'estado', role: 'status' });
    const resultado = el('div', {});
    const botao = el('button', { type: 'button', class: 'desfazer', hidden: true, onclick: () => { if (!esta.aberta()) { ligar(); return; } botao.hidden = true; if (!esta.lerAgora()) botao.hidden = false; } }); // volta quando acabar de ler
    const foto = el('label', { class: 'desfazer foto', hidden: true }, el('span', {}, t('Tirar ou escolher uma foto', 'Take or choose a photo')),
      el('input', { type: 'file', accept: 'image/*', class: 'so-leitor', onchange: (e) => { const [arquivo] = e.target.files; e.target.value = ''; if (arquivo) esta.lerFoto(arquivo); } }));
    const dizer = (texto) => { if (estado.textContent !== texto) estado.textContent = texto; };
    const oferecer = (rotulo) => { botao.textContent = rotulo; botao.hidden = false; };

    const quantos = P.quantosDados(partida);
    let faces = []; let conta = null;
    const mostrar = () => {
      const completo = !faces.includes(0);
      const abertas = P.abertas(partida, j);
      const { da, riscar } = completo ? P.jogadasCom(partida, abertas, faces) : { da: [], riscar: [] };
      const melhores = completo ? P.melhoresOpcoes(partida, abertas, faces) : [];
      const duas = melhores.length > 1;
      // Com dez dados na mesa, os que não entram nas melhores opções ficam apagados.
      const usam = quantos > 5 ? melhores.filter((x) => x.pontos).map((x) => P.contamEm(x.casa, faces)) : [];
      const contam = faces.map((_, i) => !usam.length || usam.some((x) => x[i]));
      const dados = el('div', { class: `lidos ${quantos > 5 ? 'muitos' : ''}` }, faces.map((f, i) => el('button', { type: 'button', class: !contam[i] && 'fora', 'aria-label': f ? t(`Dado ${i + 1}: ${f}. Trocar`, `Die ${i + 1}: ${f}. Change`) : t(`Dado ${i + 1}: não vi. Escolher`, `Die ${i + 1}: not seen. Choose`), onclick: () => {
        faces[i] = (f % 6) + 1;
        mostrar();
        resultado.querySelectorAll('.lidos button')[i].focus();
      } }, f ? dado(f) : el('span', { class: 'falta' }, '?'))));
      const jogada = ({ casa, pontos, mao }) => el('button', { type: 'button', class: 'ponto', onclick: () => marcarNoToque(j, casa, pontos, mao) }, el('span', {}, casa.nome, mao && el('small', {}, t('de mão', 'first roll'))), el('b', {}, String(pontos)));
      // Já vem realçada, mas quem marca é a pessoa. Se a que rende mais até o fim não é a de mais pontos agora, vêm as duas, lado a lado.
      const titulo = (i) => (duas ? t(['Rende mais até o fim', 'Mais pontos agora'], ['Best in the long run', 'Most points now'])[i] : t('Melhor opção', 'Best option'));
      const custo = (perde) => (perde === null ? t('No fim, deve render menos', 'Likely less in the end') : perde < 1.5 ? t('No fim, quase igual', 'About the same in the end') : t(`No fim, uns ${Math.round(perde)} a menos`, `About ${Math.round(perde)} less in the end`));
      const realce = ({ casa, pontos, perde }, i) => el('button', { type: 'button', class: `ponto melhor ${duas ? 'dupla' : ''}`, onclick: () => marcarNoToque(j, casa, pontos) },
        el('span', {}, da.length + riscar.length > 1 && el('small', {}, titulo(i)), pontos ? casa.nome : `${t('Riscar', 'Scratch')} ${P.comArtigo(casa)}`),
        el('b', {}, pontos ? String(pontos) : '✕'), perde !== undefined && el('small', {}, custo(perde)));
      const realcada = (casa) => melhores.some((x) => x.casa === casa);
      const outras = riscar.filter((casa) => !realcada(casa));
      resultado.replaceChildren(...[dados,
        el('p', { class: 'dica' }, !completo ? t('Toque nos que faltaram até ficarem certos.', 'Tap the missing ones until they are right.')
          : `${contam.includes(false) ? t(`Os apagados não entram ${duas ? 'nessas duas opções' : 'na melhor opção'}. `, `The faded ones are not part of ${duas ? 'these two options' : 'the best option'}. `) : ''}${t('Leu errado? Toque no dado até ficar certo.', 'Wrong? Tap the die until it is right.')}`),
        completo && !da.length && el('p', { class: 'estado' }, t('Nada para marcar com esses dados.', 'Nothing to score with these dice.')),
        completo && el('div', { class: 'jogadas' }, melhores.map(realce), da.filter((x) => !realcada(x.casa) || x.mao).map(jogada)),
        outras.length > 0 && el('p', { class: 'dica' }, t(`Ou risque ${melhores[0].pontos ? 'uma' : 'outra'} casa:`, `Or scratch ${melhores[0].pontos ? 'a' : 'another'} box:`)),
        outras.length > 0 && el('div', { class: 'riscaveis' }, outras.map((casa) => el('button', { type: 'button', class: 'tentar', 'aria-label': `${t('Riscar', 'Scratch')} ${casa.nome}`, onclick: () => marcarNoToque(j, casa, 0) }, casa.nome)))].filter(Boolean));
    };

    // O palpite do placar falante, sobre a primeira das melhores opções. Só na voz, porque na tela ela já está em destaque.
    const palpitar = () => {
      const palpite = ligado.falante && !faces.includes(0) && comentarista.camera(partida, P.melhoresOpcoes(partida, P.abertas(partida, j), faces)[0]);
      if (!palpite) return;
      Object.values(ouvidos).forEach((o) => o.respondeu({ j, casas: [palpite.casa.id] })); // o nome da casa, se voltar pelo microfone, é eco
      dizerInteiro(palpite.fala);
    };

    const esta = P.criarCamera({
      quantos: () => quantos, visor, dizer, perto: true,
      aoAbrir: () => { moldura.hidden = false; moldura.classList.remove('lida'); },
      aoLer: async (leitura) => {
        moldura.classList.add('lida');
        oferecer(t('Ler de novo', 'Read again'));
        faces = Array.from({ length: quantos }, (_, i) => leitura.dados[i]?.face ?? 0);
        if (quantos > 5) faces.sort((a, b) => (a || 7) - (b || 7)); // com tantos, em ordem é mais fácil contar
        const estas = faces;
        await conta;
        if (camera !== esta || faces !== estas) return; // fecharam a folha ou já estão lendo de novo
        mostrar();
        folha.scrollTop = 0;
        palpitar();
      },
    });
    const ligar = async () => {
      botao.hidden = true; faces = [];
      resultado.replaceChildren();
      const abrindo = esta.abrir();
      // A conta das melhores opções fica pronta enquanto a câmera abre, fora da tela. Se falhar, ela é feita na hora de mostrar.
      conta ??= P.ajudantes.pedir('render', partida, P.abertas(partida, j).map((casa) => casa.id)).then((feita) => P.trazerConta(partida, feita)).catch(() => {});
      const abriu = await abrindo;
      if (camera !== esta) return; // fecharam a folha enquanto a câmera abria
      foto.hidden = abriu;
      oferecer(abriu ? t('Ler agora', 'Read now') : t('Tentar de novo', 'Try again'));
    };
    abrirFolhaDe(j, `${partida.jogadores[j].nome} · ${t('Ler os dados', 'Read the dice')}`, t(`Aponte para os ${P.dadosPorExtenso(partida)} dados. Pode ser um pouco de lado.`, `Point at the ${P.dadosPorExtenso(partida)} dice. A bit from the side is fine.`), moldura, el('div', { class: 'linha-estado' }, estado, botao), foto, resultado);
    camera = esta;
    // Trocar de aba ou apagar a tela desliga a câmera.
    esta.pausar = () => { if (esta.aberta()) { esta.fechar(); dizer(t('A câmera fechou.', 'The camera closed.')); oferecer(t('Abrir de novo', 'Open again')); } };
    ligar();
  };

  // Muda o nome de quem joga e, para quando a voz do aparelho erra, o jeito de falar: ouvir, escrever como soa e guardar.
  const COMO_FALA = t('Como a voz fala', 'How the voice says it');
  const folhaNome = (j) => {
    const antes = partida.jogadores[j].nome;
    const escrever = (max, valor, resto) => { const campo = el('input', { type: 'text', maxlength: max, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done', ...resto }); campo.value = valor; return campo; };
    const nome = escrever(P.MAX_NOME, antes, { autocapitalize: 'words', oninput: () => {
      if (!mexeuNaFala) fala.value = P.falado(partida, nome.value.trim() || antes);
      if (dicas) dicas.hidden = nome.value.trim() !== antes; // são para o nome antigo
    } });
    const fala = escrever(P.MAX_FALA, P.falado(partida, antes), { 'aria-label': COMO_FALA, oninput: () => { mexeuNaFala = true; } });
    let mexeuNaFala = false; // sem isso, a fala acompanha o nome novo
    const ouvirNome = () => dizer(`${fala.value.trim() || nome.value.trim() || antes}, ${t('é a sua vez', "it's your turn")}.`);
    const tentar = (texto) => el('button', { type: 'button', class: 'tentar', onclick: () => { fala.value = texto; mexeuNaFala = true; ouvirNome(); } }, texto);
    const sugestao = P.sugerirFala(antes);
    const dicas = sugestao && el('div', { class: 'linha-fala' }, t('Tente:', 'Try:'), tentar(sugestao), tentar(antes));
    escrevendo = true;
    const naVez = P.vez(partida) === j;
    abrirFolhaDe(j, antes, naVez && t('Está na vez.', 'Playing now.'),
      !naVez && P.abertas(partida, j).length > 0 && el('button', { type: 'button', class: 'tentar passar', onclick: () => passarVez(j) }, t(`Passar a vez para ${antes}`, `Pass the turn to ${antes}`)),
      el('form', { class: 'fala', onsubmit: (e) => {
        e.preventDefault();
        P.renomear(partida, j, nome.value);
        // Apagou a fala: volta a falar como está escrito.
        P.ensinarFala(partida, partida.jogadores[j].nome, fala.value.trim() === nome.value.trim() ? '' : fala.value);
        guardar();
        folha.close();
        atualizar();
      } },
      el('label', {}, el('b', {}, t('Nome', 'Name')), nome),
      el('div', { class: 'linha-fala' }, el('p', {}, el('b', {}, COMO_FALA), el('small', {}, t('Saiu errado? Escreva do jeito que soa.', 'Sounds wrong? Write it the way it sounds.'))), fala, el('button', { type: 'button', class: 'desfazer', onclick: ouvirNome }, t('Ouvir', 'Listen'))),
      dicas,
      el('button', { type: 'submit', class: 'principal' }, t('Guardar', 'Save'))));
  };

  const passarVez = (j) => {
    P.passarVez(partida, j);
    guardar();
    folha.close();
    atualizar();
    avisar(t(`Vez de ${partida.jogadores[j].nome}`, `${partida.jogadores[j].nome}'s turn`));
  };

  const folhaVez = () => abrirFolha(t('De quem é a vez?', 'Whose turn is it?'), t('Depois segue a ordem da mesa.', 'Then it follows the table order.'),
    el('div', { class: 'vezes' }, partida.jogadores.map((x, j) => el('button', {
      type: 'button', class: `tentar j${j}`, 'aria-pressed': String(j === P.vez(partida)), disabled: !P.abertas(partida, j).length,
      onclick: () => passarVez(j),
    }, x.nome))));

  // ---------- Partidas anteriores ----------
  const dia = (ms, resto = {}) => new Date(ms).toLocaleDateString(P.lingua, { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }), ...resto });
  const quando = (ms) => `${dia(ms, { weekday: 'long' })}, ${new Date(ms).toLocaleTimeString(P.lingua, { hour: '2-digit', minute: '2-digit' })}`;
  const conta = (n, um, varios) => `${n === 1 ? t('Uma', 'One') : n} ${n === 1 ? um : varios}`;
  const ANTERIORES = t('Partidas anteriores', 'Previous games');
  const folhaPartidas = () => abrirFolha(ANTERIORES, `${conta(partidas.length, t('partida guardada', 'game saved'), t('partidas guardadas', 'games saved'))} ${nuvem.conta() ? t('na sua conta do Google', 'in your Google Account') : t('neste aparelho', 'on this device')}.`,
    el('ul', { class: 'partidas' }, [...partidas].reverse().map((p) => el('li', {},
      el('time', { datetime: new Date(p.quando).toISOString() }, `${quando(p.quando)} · ${P.nomeDoJogo(p)}`),
      el('b', {}, P.frase(p)),
      el('ol', {}, P.classificacao(p).map((x) => el('li', { class: `j${x.i}` }, `${x.nome} `, el('strong', {}, String(x.total)))))))),
    el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'simples', onclick: folhaLimparPartidas }, t('Limpar as partidas anteriores', 'Clear the previous games'))));
  const folhaLimparPartidas = () => abrirFolha(t('Limpar as partidas anteriores?', 'Clear the previous games?'), t(`A lista e os recordes da mesa ficam vazios${nuvem.conta() ? ', em todos os seus aparelhos' : ''}, e não dá para desfazer. As vitórias no topo da cartela continuam.`, `The list and the table records will be empty${nuvem.conta() ? ' on all your devices' : ''}, and this can't be undone. The wins at the top of the scorecard stay.`),
    el('div', { class: 'acoes' },
      el('button', { type: 'button', class: 'principal', onclick: () => {
        partidas = [];
        tiradas = { limpo: Date.now(), ids: {} };
        P.salvarPartidas(partidas);
        P.salvarTiradas(tiradas);
        nuvem.mudou();
        folha.close();
        document.querySelectorAll('.ver-partidas').forEach((no) => no.remove());
        aviso.textContent = t('Partidas anteriores limpas', 'Previous games cleared');
      } }, t('Limpar', 'Clear')),
      el('button', { type: 'button', class: 'simples', onclick: folhaPartidas }, DEIXAR)));
  const botaoPartidas = (desenho = null) => partidas.length > 0 && el('button', { type: 'button', class: `ver-partidas ${desenho ? '' : 'simples'}`, 'aria-haspopup': 'dialog', onclick: folhaPartidas }, desenho, ANTERIORES);

  // ---------- Recordes da mesa ----------
  // `mesa` é o jeito de jogar: cinco dados, com a cartela, ou dez. Sem escolha, o da última partida.
  const RECORDES = t('Recordes da mesa', 'Table records');
  const folhaRecordes = (mesa) => {
    const mesas = P.mesas(partidas);
    const esta = mesas.find((m) => m.id === mesa) ?? mesas.find((m) => m.id === P.mesaDe(partidas.at(-1)));
    const { jogos, turma, maior, surra, aperto, embalado, azar } = P.recordes(esta.partidas);
    const venceu = turma[0].vitorias;
    const pessoa = (x) => el('b', { class: `pessoa j${x.lugar}` }, x.nome);
    const recorde = (titulo, x, numero, resto) => x && el('li', {}, el('span', {}, titulo), el('strong', {}, String(numero), el('small', {}, ` ${P.emPontos(numero).split(' ')[1]}`)), el('p', {}, pessoa(x), ` ${resto}`));
    const generais = (x) => (!x.generais ? t('nenhum general', 'no generals') : `${x.generais} ${x.generais === 1 ? 'general' : t('generais', 'generals')}${x.duplos ? `, ${x.duplos} ${x.duplos === 1 ? t('duplo', 'double') : t('duplos', 'doubles')}` : ''}${x.deMao ? `, ${x.deMao} ${t('de mão', 'on the first roll')}` : ''}`);
    const porPartida = (x) => x.porPartida.toLocaleString(P.lingua, { maximumFractionDigits: 1 });
    const riscos = (x) => (!x.riscadas ? t('não riscou nada', 'scratched nothing') : t(`risca ${porPartida(x)} por partida${x.risca ? `, mais ${P.comArtigo(x.risca)}` : ''}`, `scratches ${porPartida(x)} per game${x.risca ? `, mostly ${P.comArtigo(x.risca)}` : ''}`));
    abrirFolha(RECORDES, `${conta(jogos, t('partida', 'game'), t('partidas', 'games'))}${mesas.length > 1 ? '' : ` ${t('com', 'with')} ${esta.nome}`}.`,
      mesas.length > 1 && el('div', { class: 'mesas' }, mesas.map((m) => el('button', { type: 'button', class: 'tentar', 'aria-pressed': String(m === esta), onclick: () => { folhaRecordes(m.id); folha.querySelector('.mesas [aria-pressed=true]').focus(); } }, m.nome))),
      el('ol', { class: `turma de-${turma.length === 4 ? 2 : Math.min(3, turma.length)}` }, turma.map((x) => el('li', { class: `placa j${x.lugar} ${venceu && x.vitorias === venceu ? 'na-frente' : ''}` },
        coroa(), el('b', {}, x.nome), el('strong', {}, String(x.vitorias)), el('span', {}, emVitorias(x.vitorias).split(' ')[1]), x.jogos < jogos && el('small', {}, `${t('em', 'of')} ${x.jogos}`)))),
      embalado && el('p', { class: 'embalado' }, pessoa(embalado), ` ${t('ganhou as últimas', 'won the last')} ${embalado.seguidas}`),
      maior && el('ul', { class: 'marcos' },
        recorde(t('Maior pontuação', 'Highest score'), maior, maior.total, `${t('em', 'on')} ${dia(maior.quando)}`),
        recorde(t('Maior surra', 'Biggest blowout'), surra, surra?.vantagem, t(`em cima de ${surra?.sobre}, em ${dia(surra?.quando)}`, `over ${surra?.sobre}, on ${dia(surra?.quando)}`)),
        recorde(t('Vitória mais apertada', 'Closest win'), aperto, aperto?.vantagem, t(`na frente de ${aperto?.sobre}, em ${dia(aperto?.quando)}`, `ahead of ${aperto?.sobre}, on ${dia(aperto?.quando)}`))),
      el('h3', {}, t('Generais e riscos', 'Generals and scratches')),
      el('ul', { class: 'costumes' }, turma.map((x) => el('li', {}, pessoa(x), el('p', {}, `${generais(x)} · ${riscos(x)}`), x === azar && el('em', {}, t('Azar da mesa', 'Unluckiest at the table'))))));
  };
  const botaoRecordes = (desenho = null) => partidas.length > 0 && el('button', { type: 'button', class: `ver-partidas ${desenho ? '' : 'simples'}`, 'aria-haspopup': 'dialog', onclick: () => folhaRecordes() }, desenho, RECORDES);

  // ---------- Conta do Google ----------
  const ENTRAR = t('Entrar com o Google', 'Sign in with Google');
  const NO_GOOGLE = t('Placar no Google', 'Scorecard on Google');
  const RECADOS = {
    indo: t('Juntando os placares…', 'Syncing the scorecards…'), ok: t('Tudo em dia.', 'All up to date.'), erro: t('Sem conexão com o Google. Tento de novo daqui a pouco.', 'No connection to Google. Trying again in a moment.'),
    vencido: t('O login venceu. Toque em Reconectar para voltar a juntar os placares.', 'The sign-in expired. Tap Reconnect to sync the scorecards again.'), negado: t('O Google recusou o acesso ao Drive. Saia da conta e entre de novo.', 'Google refused access to Drive. Sign out and sign in again.'),
  };
  let recadoConta = null; // só existe com a folha da conta aberta
  const desenharConta = () => {
    const dono = nuvem.conta();
    const venceu = nuvem.estado() === 'vencido';
    recadoConta.replaceChildren(...(dono ? [
      el('p', { class: 'recado' }, el('b', {}, dono.nome), dono.email && el('small', {}, dono.email)),
      el('p', { class: 'recado', role: 'status' }, RECADOS[nuvem.estado()] ?? ''),
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'principal', onclick: () => (venceu ? nuvem.entrar(ondeEstou()) : nuvem.sincronizar()) }, venceu ? t('Reconectar', 'Reconnect') : t('Juntar agora', 'Sync now')),
        el('button', { type: 'button', class: 'simples', onclick: async () => { await nuvem.sair(); folha.close(); avisar(t('Você saiu. O placar continua neste aparelho.', 'You signed out. The scorecard stays on this device.')); } }, t('Sair da conta', 'Sign out'))),
    ] : [
      el('p', { class: 'recado' }, t('Entre com a mesma conta no celular e no iPad. As partidas, os recordes, as vitórias e os nomes ficam iguais nos dois.', 'Sign in with the same account on the phone and the iPad. Games, records, wins and names stay the same on both.')),
      el('p', { class: 'recado' }, t('Fica em uma pasta escondida do seu Google Drive. O placar não vê seus outros arquivos.', 'It is kept in a hidden folder in your Google Drive. The scorecard can\'t see your other files.')),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', onclick: () => nuvem.entrar(ondeEstou()) }, ENTRAR)),
    ]));
  };
  const folhaConta = () => {
    const corpo = el('div', {});
    abrirFolha(NO_GOOGLE, null, corpo);
    recadoConta = corpo;
    desenharConta();
  };
  const textoConta = () => (!nuvem.conta() ? ENTRAR : nuvem.estado() === 'vencido' ? `${NO_GOOGLE}: ${t('reconectar', 'reconnect')}` : NO_GOOGLE);
  const botaoConta = () => P.temGoogle && el('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: folhaConta }, icone('nuvem'), el('span', { class: 'da-conta' }, textoConta()));
  const mudouConta = () => {
    document.querySelector('.da-conta')?.replaceChildren(textoConta());
    if (!recadoConta?.isConnected || !folha.open) return;
    const foco = [...recadoConta.querySelectorAll('button')].indexOf(document.activeElement);
    desenharConta();
    if (foco >= 0) recadoConta.querySelectorAll('button')[foco]?.focus();
  };

  // O que juntou com a conta. As listas entram na hora. A partida só troca quando ninguém está no meio de nada.
  const receberNuvem = (junto) => {
    const mudou = !P.mesmaNuvem(partidas, junto.partidas);
    ({ partidas, tiradas } = junto);
    P.salvarPartidas(partidas);
    P.salvarTiradas(tiradas);
    const troca = P.trocaPartida(partida, junto.partida);
    if (!parado()) return !troca;
    if (troca) { partida = junto.partida; P.salvar(partida, false); }
    if (naCartela) { if (troca) telaCartela(); } else if (troca || mudou) { const altura = scrollY; telaNova(); scrollTo(0, altura); }
    return true;
  };
  const jogando = () => naCartela && !P.acabou(partida);
  const parado = () => !folha.open && !balao && !preenchendo && !P.falando() && !document.activeElement?.matches('input') && !document.querySelector('.arrastando');
  const ondeEstou = () => (naCartela ? 'cartela' : 'nova');
  const nuvem = P.criarNuvem({ ler: () => ({ partidas, tiradas, partida }), aplicar: receberNuvem, livre: parado, jogando, aoMudar: mudouConta, avisar: (texto) => avisar(texto) });

  // ---------- Fim do jogo ----------
  const folhaResultado = () => {
    const novo = P.recordeNovo(partidas, partida);
    // A imagem fica pronta antes do toque, porque o celular só abre a lista de apps logo depois dele. Espera o pódio subir.
    let cartaz = null;
    const preparar = () => (cartaz ??= P.fazerCartaz(partida, {
      rodape: `${P.quantosDados(partida)} ${t('dados', 'dice')} · ${dia(partidas.find((x) => x.id === partida.id)?.quando ?? Date.now(), { year: 'numeric' })}`,
      recorde: novo && t('Novo recorde da mesa!', 'New table record!'),
    }));
    const mandar = el('button', { type: 'button', class: 'tentar mandar', onclick: async () => {
      let fim = 'falhou';
      try { fim = await P.mandarCartaz(await preparar()); } catch { cartaz = null; }
      if (fim === 'guardou') rotulo.textContent = t('Imagem guardada no aparelho', 'Image saved on the device');
      if (fim === 'falhou') rotulo.textContent = t('Não deu. Tente de novo', 'It didn\'t work. Try again');
    } }, icone('mandar'), el('span', {}, t('Mandar o resultado', 'Share the result')));
    const rotulo = mandar.lastChild;
    setTimeout(() => { if (mandar.isConnected) preparar().catch(() => { cartaz = null; }); }, 1200);
    abrirFolha(P.frase(partida), null,
      novo && el('p', { class: 'novo-recorde' }, el('b', { class: 'letreiro' }, t('Novo recorde!', 'New record!')), `${P.emPontos(novo.total)}.${novo.caiu ? t(` O recorde era ${novo.caiu.total}, de ${novo.caiu.nome}.`, ` The record was ${novo.caiu.total}, by ${novo.caiu.nome}.`) : ''}`),
      // Na lista, do primeiro ao último. Na tela, com três ou quatro, o primeiro fica no meio, como em todo pódio.
      el('ol', { class: 'podio' }, P.classificacao(partida).map((x, k, lista) => el('li', { class: `j${x.i} lugar-${x.lugar} ${x.lugar === 1 && x.total ? 'na-frente' : ''}`, style: `order:${lista.length > 2 && k < 2 ? 1 - k : k}` },
        coroa(), el('b', {}, x.nome), el('div', { class: 'degrau' }, el('strong', {}, String(x.total)), el('span', {}, P.lugar(x.lugar)))))),
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'principal', onclick: () => {
          folha.close();
          partida = P.revanche(partida);
          guardar();
          if (ligado.falante) comentar(comentarista.inicio(partida));
          telaCartela();
        } }, t('Jogar de novo', 'Play again')),
        mandar,
        el('div', { class: 'atalhos' },
          el('button', { type: 'button', class: 'simples', onclick: () => folha.close() }, t('Ver a cartela', 'See the scorecard')),
          botaoRecordes(), botaoPartidas())));
  };

  // Enquanto alguém escreve um nome, o que se fala não marca.
  let escrevendo = false;
  folha.addEventListener('close', () => { escrevendo = false; if (!folha.open) fecharCamera(); });

  // A tela não apaga no meio da partida, onde o navegador deixa. O sistema solta a trava ao trocar de aba e pode negar ou soltar
  // por conta própria, com pouca bateria. Por isso o app confere a cada toque e de tempos em tempos, antes de a tela apagar.
  const CONFERIR_TRAVA = 10000;
  let trava = null;
  let pedindoTrava = false;
  const ficarAceso = async () => {
    if (!naCartela || document.visibilityState !== 'visible' || pedindoTrava || (trava && !trava.released)) return;
    pedindoTrava = true;
    try { trava = await navigator.wakeLock?.request('screen'); } catch { /* bateria fraca ou sem suporte */ }
    pedindoTrava = false;
  };
  document.addEventListener('click', ficarAceso);
  setInterval(ficarAceso, CONFERIR_TRAVA);
  // Voltar para o app aberto também procura versão nova: no celular ele quase nunca é fechado de verdade.
  let registro = null;
  document.addEventListener('visibilitychange', () => {
    mexeram = Date.now();
    if (document.visibilityState === 'hidden') { calar(); camera?.pausar(); }
    else registro?.update().catch(() => {});
    ajustarOuvido();
    ficarAceso();
  });

  setInterval(ajustarOuvido, 2000); // se algum aviso do navegador se perder, o microfone volta mesmo assim

  const voltouPara = nuvem.voltar();
  if (partida && voltouPara !== 'nova' && !history.state?.trocou) telaCartela(); else telaNova();
  if (esperaToque && naCartela && !P.acabou(partida)) avisar(t('Toque na tela para o microfone voltar', 'Tap the screen to turn the microphone back on'));

  nuvem.iniciar(ondeEstou);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { registro = r; }).catch(() => {});
  }
})();
