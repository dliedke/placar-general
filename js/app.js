// As telas: montar a mesa, a cartela com o placar ao vivo e a folha de marcar.
(() => {
  const P = globalThis.Placar;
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
    nuvem: 'M7 18.5h10.4a4 4 0 0 0 .6-7.95A6.1 6.1 0 0 0 6.5 9.2 4.7 4.7 0 0 0 7 18.5z',
    lixo: 'M4.5 7h15M9 7V4h6v3M6.5 7l1 13.5h9l1-13.5',
    sobe: 'M12 20V4.5M5.5 11 12 4.5l6.5 6.5',
    desce: 'M12 4v15.5M5.5 13l6.5 6.5 6.5-6.5',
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
    type: 'button', class: 'tema', role: 'switch', 'aria-label': 'Modo escuro', 'aria-checked': String(P.tema() === 'escuro'), onclick: P.trocarTema,
  }, el('span', {}));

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
        el('button', { type: 'button', class: 'fechar', 'aria-label': 'Fechar', onclick: () => folha.close() }, '✕')),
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
  document.addEventListener('pointerdown', () => { calou = calar(); despedida = false; ajustarOuvido(); }, true);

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
    dizer(P.falaFinal(partida), 1, () => { despedida = false; });
  };

  // Dois jeitos de ouvir, e a pessoa escolhe: o do navegador, que apita em alguns celulares, e o que entende no aparelho.
  const CHAVE_OUVIDO = 'placar-general:ouvido';
  // Marcar por voz e as respostas engraçadas vêm ligados, e quem não quer desliga na folha do microfone.
  const ligado = { marcas: true, gracas: true };
  for (const id of Object.keys(ligado)) try { ligado[id] = localStorage.getItem(`placar-general:${id}`) !== 'nao'; } catch { /* navegação privada */ }
  const chave = (id, titulo, detalhe, aoMudar) => el('button', { type: 'button', class: 'chave', role: 'switch', 'aria-checked': String(ligado[id]), onclick: (e) => {
    ligado[id] = !ligado[id];
    e.currentTarget.setAttribute('aria-checked', String(ligado[id]));
    try { localStorage.setItem(`placar-general:${id}`, ligado[id] ? 'sim' : 'nao'); } catch { /* vale só até fechar */ }
    aoMudar?.();
  } }, el('span', {}, el('b', {}, titulo), el('small', {}, detalhe)), el('i', { 'aria-hidden': 'true' }));
  let dica = 0;
  const entender = (trechos) => {
    const pedido = P.escutar(partida, trechos, ligado.gracas, ligado.marcas);
    clearTimeout(dica);
    // "General" sozinho não marca. Espera um instante, porque ainda pode virar "general é bom".
    const faltou = !pedido && ligado.marcas && P.faltouDizer(partida, trechos.at(-1)?.[0]);
    if (faltou) dica = setTimeout(() => avisar(faltou), 1200);
    return pedido;
  };
  const aoOuvir = (sim) => partes?.microfone.toggleAttribute('data-ouvindo', sim);
  const aoPerguntar = (pedido) => (pedido.marca ? marcarFalado(pedido) : pedido.desfaz ? desfazerFalado() : responder(pedido));
  const aoFalhar = (erro) => {
    microfone = false;
    lembrarMicrofone();
    ajustarOuvido();
    abrirFolha(erro === 'download' ? 'O microfone não ligou' : 'O microfone desligou', {
      'not-allowed': 'O navegador não deixou usar o microfone. Libere nas permissões do site e ligue de novo.',
      'service-not-allowed': 'Este navegador não deixa reconhecer a fala aqui. O botão "O que é bom?" continua funcionando.',
      'audio-capture': 'Não achei o microfone, ou outro app está usando.',
      network: 'Para ouvir as perguntas pelo navegador precisa de internet.',
      download: 'Não consegui baixar o que falta para entender a fala. Confira a internet e o espaço no celular e tente de novo.',
    }[erro] ?? 'O reconhecimento de fala não funcionou neste aparelho. O botão "O que é bom?" continua funcionando.');
  };
  const ouvidos = {
    ...(P.temOuvidoLocal && { local: P.criarOuvidoLocal({ partida: () => partida, comGracas: () => ligado.gracas, comMarcas: () => ligado.marcas, entender, aoPerguntar, aoFalhar, aoOuvir, aoPronto: () => ajustarOuvido() }) }),
    ...(P.temOuvido && { navegador: P.criarOuvido({ entender, aoPerguntar, aoFalhar, aoOuvir }) }),
  };
  const OUVIDOS = {
    local: ['Sem apito', 'O próprio celular entende, sem internet. Baixa 38 MB na primeira vez.'],
    navegador: ['Do navegador', P.iphone ? 'Não baixa nada, mas neste aparelho falha mais, e o som pode ir para a internet.' : 'Não baixa nada, mas alguns celulares apitam, e o som pode ir para a internet.'],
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
    ligarMicrofone(escolheu); // sem ter escolhido, ainda vai baixar os 38 MB: aí mostra a folha
  };
  document.addEventListener('touchend', () => { voltarMicrofone(); ajustarOuvido(); }); // no iPhone, é este toque que libera o som
  document.addEventListener('click', voltarMicrofone);

  // Para descobrir por que um celular não entende: abrindo o app com ?ouvi, o pé da tela mostra o que o microfone escuta.
  if (new URLSearchParams(location.search).has('ouvi')) {
    const painel = document.body.appendChild(el('pre', { class: 'espia' }, 'Ligue o microfone'));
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
    abrirFolha('Preparando o microfone', 'Pode fechar e continuar o jogo: ele liga sozinho quando estiver pronto. Na primeira vez demora mais, porque baixa 38 MB.',
      el('progress', { 'aria-label': 'Preparando o microfone' }),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'simples', onclick: () => { ouvidos.local.soltar(); folha.close(); } }, 'Cancelar')));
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
    const ordens = ['16 no 4', 'Fula de mão'].map((x) => el('li', { hidden: !ligado.marcas }, x));
    abrirFolha('Falar com o placar', 'É só falar com o microfone ligado. O placar não grava nada.',
      el('ul', { class: 'exemplos' }, ordens, ['O que é bom?', `General é bom para ${outro}?`].map((x) => el('li', {}, x))),
      chave('marcas', 'Marcar por voz', 'Diga "16 no 4" e o ponto entra na cartela', () => ordens.forEach((x) => { x.hidden = !ligado.marcas; })),
      linkFrases('Ver todas as frases'),
      opcoes.length > 1
        ? el('fieldset', {}, el('legend', {}, 'Qual microfone?'), el('div', { class: 'opcoes' }, opcoes.map((id) => el('label', { class: 'opcao' },
          el('input', { type: 'radio', name: 'ouvido', value: id, checked: ouvido === id, onchange: () => escolher(id) }),
          el('span', {}, el('b', {}, OUVIDOS[id][0]), el('small', {}, OUVIDOS[id][1]))))))
        : el('p', { class: 'recado' }, OUVIDOS[ouvido][1]),
      chave('gracas', 'Respostas engraçadas', 'Para quem pergunta "por que eu sou tão ruim?"'),
      el('div', { class: 'acoes fixa' }, el('button', { type: 'button', class: 'principal', onclick: () => { folha.close(); ligarMicrofone(); } }, 'Ligar o microfone')));
  };

  // ---------- Pôr na tela inicial ----------
  // O Chrome avisa quando dá para instalar, e aí o botão abre a pergunta dele. Nos outros, a folha mostra o caminho.
  let convite = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; });
  addEventListener('appinstalled', () => { convite = null; document.querySelector('.instalar')?.remove(); });

  const instalar = () => {
    if (convite) { convite.prompt(); convite = null; return; } // cada convite só vale uma vez
    const passos = P.iphone
      ? ['Toque em Compartilhar, o quadrado com a seta para cima. Se ele não aparecer, procure no menu do navegador.', 'Toque em "Adicionar à Tela de Início".', 'Toque em "Adicionar".']
      : ['Abra o menu do navegador. No Chrome, são os três pontinhos.', 'Toque em "Adicionar à tela inicial" ou "Instalar".', 'Confirme.'];
    abrirFolha('Adicionar à tela inicial', 'O placar abre como um app, sem a barra do navegador, e funciona sem internet.',
      el('ol', { class: 'passos' }, passos.map((x) => el('li', {}, x))),
      P.iphone && el('p', { class: 'recado' }, 'O app novo começa vazio. Se tiver uma partida em andamento, termine por aqui antes.'),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', onclick: () => folha.close() }, 'Entendi')));
  };
  const comoApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const botaoInstalar = () => !comoApp() && el('button', { type: 'button', class: 'instalar', onclick: instalar }, icone('celular'), 'Adicionar à tela inicial');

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
    const rascunho = history.state;
    const nomes = Array.from({ length: P.MAX_JOGADORES }, (_, i) => (base ? base.jogadores[i]?.nome : rascunho?.nomes[i]) ?? '');
    const escolha = { quantos: base?.jogadores.length ?? rascunho?.quantos ?? 2, dados: base?.dados ?? rascunho?.dados ?? 5, cartela: P.cartelaPara(5, base?.cartela ?? rascunho?.cartela ?? 'classica') };
    const guardarRascunho = () => { preenchendo = true; history.replaceState({ nomes, ...escolha }, ''); };
    preenchendo = false;
    const emAndamento = Boolean(base) && !P.acabou(base) && base.jogadores.some((j) => P.marcadas(j));

    const campos = el('div', { class: 'nomes' });
    // Com dez dados a cartela é uma só, a das duplas, e não há o que escolher.
    const comDez = el('p', { class: 'dica' }, 'Com dez dados, a cartela ganha as jogadas duplas, que valem o dobro.');
    const mostrarCartelas = () => { cartelas.hidden = escolha.dados !== 5; comDez.hidden = !cartelas.hidden; };
    // Passa o nome para outro lugar, e os do meio andam um. `nomes` é sempre a mesma lista, porque os campos mexem nela.
    const passar = (de, para) => {
      nomes.splice(para, 0, ...nomes.splice(de, 1));
      guardarRascunho();
      desenharNomes();
      return [...campos.children];
    };
    // Arrastar pelo número: o nome segue o dedo, os outros abrem lugar, e número e cor já são os do lugar novo. Sem andar, é só
    // um toque no campo.
    const arrastar = (e, de) => {
      if (!e.isPrimary || e.button) return;
      const alca = e.currentTarget;
      const linhas = [...campos.children];
      const passo = linhas[1].offsetTop - linhas[0].offsetTop;
      const nomeDe = (k) => linhas[k].querySelector('label');
      let para = de;
      let y = 0;
      let andou = false;
      const andar = (x) => {
        if (x.pointerId !== e.pointerId) return;
        y = Math.max(-de * passo, Math.min((linhas.length - 1 - de) * passo, x.pageY - e.pageY));
        if (!andou && Math.abs(y) < FOLGA) return;
        andou = true;
        campos.classList.add('arrastando');
        nomeDe(de).classList.add('na-mao');
        para = de + Math.round(y / passo);
        linhas.forEach((_, k) => {
          const lugar = k === de ? para : k + (k > de && k <= para ? -1 : k < de && k >= para ? 1 : 0);
          const no = nomeDe(k);
          no.style.translate = `0 ${k === de ? y : (lugar - k) * passo}px`;
          no.classList.remove('j0', 'j1', 'j2', 'j3');
          no.classList.add(`j${lugar}`);
          no.querySelector('b').textContent = String(lugar + 1);
          no.querySelector('input').placeholder = `Jogador ${lugar + 1}`;
        });
      };
      const soltar = (x) => {
        if (x.pointerId !== e.pointerId) return;
        ['pointermove', 'pointerup', 'pointercancel'].forEach((t) => alca.removeEventListener(t, t === 'pointermove' ? andar : soltar));
        if (!andou) return;
        campos.classList.remove('arrastando');
        // O celular tomou o dedo para outra coisa: volta tudo para o lugar.
        if (x.type === 'pointercancel') para = de;
        if (para === de) desenharNomes();
        else passar(de, para);
        const no = campos.children[para].querySelector('label');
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
        type: 'text', maxlength: P.MAX_NOME, placeholder: `Jogador ${i + 1}`, 'aria-label': `Nome do jogador ${i + 1}`,
        autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: i + 1 < escolha.quantos ? 'next' : 'done',
        oninput: (e) => { nomes[i] = e.target.value; guardarRascunho(); },
        onkeydown: (e) => {
          if (e.key !== 'Enter' || i + 1 >= escolha.quantos) return;
          e.preventDefault();
          campos.querySelectorAll('input')[i + 1].focus();
        },
      });
      campo.value = nome;
      // O primeiro só pode descer, e os outros sobem: com uma seta em cada linha dá para chegar a qualquer ordem.
      const outro = i ? i - 1 : 1;
      return el('div', { class: `linha j${i}` }, el('label', {}, el('span', { 'aria-hidden': 'true', onpointerdown: (e) => arrastar(e, i) }, icone('alca'), el('b', {}, String(i + 1))), campo),
        el('button', { type: 'button', class: 'mover', 'aria-label': `Passar o jogador ${i + 1} para ${i ? 'cima' : 'baixo'}`, onclick: () => {
          const linhas = passar(i, outro);
          const [de, para] = [linhas[i], linhas[outro]];
          animar(de, outro < i ? 'desceu' : 'subiu');
          animar(para, outro < i ? 'subiu' : 'desceu');
          para.querySelector('.mover').focus({ preventScroll: true });
        } }, icone(i ? 'sobe' : 'desce')));
    }));

    const opcao = (grupo, valor, ...conteudo) => el('label', { class: 'opcao' },
      el('input', { type: 'radio', name: grupo, value: valor, checked: escolha[grupo] === valor, onchange: () => { escolha[grupo] = valor; guardarRascunho(); desenharNomes(); mostrarCartelas(); } }),
      el('span', {}, ...conteudo));

    const comecar = (e) => {
      e.preventDefault();
      partida = P.novaPartida({ nomes: nomes.slice(0, escolha.quantos), cartela: P.cartelaPara(escolha.dados, escolha.cartela), dados: escolha.dados }, base);
      guardar();
      telaCartela();
    };

    const temVitorias = () => Boolean(base) && [...P.vitorias(base).values()].some(Boolean);
    const limpar = temVitorias() && el('button', { type: 'button', 'aria-haspopup': 'dialog', onclick: () => {
      const conta = [...P.vitorias(base)].filter(([, n]) => n).map(([nome, n]) => `${nome} ${n}`);
      abrirFolha('Limpar as vitórias de todos?', `Hoje: ${P.juntarNomes(conta)}. Não dá para desfazer.`,
        el('div', { class: 'acoes' },
          el('button', { type: 'button', class: 'principal', onclick: () => {
            P.limparVitorias(base);
            guardar();
            folha.close();
            limpar.hidden = true;
            aviso.textContent = 'Vitórias limpas';
          } }, 'Limpar'),
          el('button', { type: 'button', class: 'simples', onclick: () => folha.close() }, 'Deixar como está')));
    } }, icone('lixo'), 'Limpar as vitórias de todos');

    const cartelas = el('fieldset', {}, el('legend', {}, 'Cartela'),
      el('div', { class: 'opcoes duas' }, Object.entries(P.CARTELAS).filter(([, c]) => !c.dados).map(([id, c]) => opcao('cartela', id, el('b', {}, c.nome), el('small', {}, c.resumo)))));
    desenharNomes();
    mostrarCartelas();

    tela.className = 'nova';
    tela.replaceChildren(
      el('header', { class: 'marca' }, botaoTema(), el('div', { class: 'dados', 'aria-hidden': 'true' }, [6, 6, 6, 6, 6].map(dado)), el('h1', {}, 'Placar do ', el('span', { class: 'letreiro' }, 'General'))),
      el('form', { onsubmit: comecar },
        el('div', { class: 'quantidades' },
          el('fieldset', {}, el('legend', {}, 'Quantos jogam?'),
            el('div', { class: 'opcoes tres' }, [2, 3, 4].map((n) => opcao('quantos', n, el('b', {}, String(n)))))),
          el('fieldset', {}, el('legend', {}, 'Quantos dados?'),
            el('div', { class: 'opcoes duas' }, Object.keys(P.MODALIDADES).map((n) => opcao('dados', Number(n), el('b', {}, n))))),
          comDez),
        el('fieldset', {}, el('legend', {}, 'Quem joga, na ordem da mesa'), campos),
        cartelas,
        el('div', { class: 'acoes' },
          el('button', { type: 'submit', class: 'principal' }, 'Começar'),
          emAndamento && el('p', { class: 'cuidado' }, 'Começar apaga a partida em andamento.'),
          base && el('button', { type: 'button', class: 'simples', onclick: telaCartela }, 'Voltar para a cartela'))),
      el('nav', { class: 'mais', 'aria-label': 'Mais' }, botaoPartidas(icone('trofeu')), botaoRecordes(icone('medalha')), botaoConta(), linkFrases('O que dizer em voz alta', icone('fala')), botaoInstalar(), limpar),
      el('p', { class: 'versao' }, `Versão ${VERSAO}`),
    );
    scrollTo(0, 0);
  };

  // ---------- Cartela ----------
  let partes = null;

  const telaCartela = () => {
    naCartela = true;
    fecharBalao();
    const { jogadores } = partida;
    partes = { frase: el('p', { class: 'frase', 'aria-live': 'polite' }), totais: [], colunas: [], casas: new Map() };

    const temVitoria = jogadores.some((j) => j.vitorias);
    const cabeca = jogadores.map((j, i) => {
      const total = el('output', { class: 'total' }, '0');
      const coluna = el('th', { scope: 'col', class: `j${i}` }, el('div', { class: 'placa' }, coroa(),
        el('button', { type: 'button', class: 'nome', 'aria-haspopup': 'dialog', onclick: () => folhaNome(i) }, j.nome), total,
        temVitoria && el('span', { class: 'extra' }, ...(j.vitorias ? [el('span', { 'aria-hidden': 'true' }, `★ ${j.vitorias}`), el('span', { class: 'so-leitor' }, `${j.vitorias} ${j.vitorias === 1 ? 'vitória' : 'vitórias'}`)] : []))));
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
    partes.bom = el('button', { type: 'button', class: 'desfazer cheio bom', onclick: () => { if (!calou) dizerOQueEBom(); } }, 'O que é bom?');
    partes.camera = el('button', { type: 'button', class: 'desfazer cheio ver-dados', 'aria-label': 'Ler os dados com a câmera', 'aria-haspopup': 'dialog', onclick: folhaDados }, icone('camera'));
    partes.microfone = el('button', { type: 'button', class: 'microfone', 'aria-label': 'Marcar e perguntar em voz alta', 'aria-pressed': 'false', onclick: tocarMicrofone }, desenhoMicrofone());
    partes.desfazer = el('button', { type: 'button', class: 'desfazer', onclick: desfazer }, 'Desfazer');
    partes.resultado = el('button', { type: 'button', class: 'desfazer cheio', onclick: folhaResultado }, 'Resultado');

    tela.className = 'jogo';
    tela.replaceChildren(
      el('header', { class: 'topo' }, partes.frase, partes.microfone, botaoTema(), el('button', { type: 'button', class: 'simples', 'aria-label': 'Nova partida', onclick: telaNova }, 'Nova')),
      el('div', { class: 'papel' }, el('table', { style: `--casas:${linhas.length}`, class: `de-${jogadores.length}` },
        el('caption', { class: 'so-leitor' }, 'Cartela do General'),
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
        botao.setAttribute('aria-label', `${j.nome}, ${c.nome}: ${pontos === undefined ? 'marcar' : pontos === 0 ? 'riscada' : `${pontos} pontos`}`);
      }
    });

    const frase = P.frase(partida);
    if (partes.frase.textContent !== frase) {
      partes.frase.textContent = frase;
      animar(partes.frase, 'mudou');
    }
    partes.vez.disabled = fim;
    partes.vez.className = fim ? 'vez' : `vez j${vez}`;
    partes.vez.replaceChildren(...(fim ? [el('b', {}, 'Fim de jogo')] : ['Vez de', el('b', {}, partida.jogadores[vez].nome)]));
    partes.rodada.replaceChildren('Rodada', el('b', {}, `${P.rodada(partida)} de ${P.casas(partida).length}`));
    partes.bom.hidden = fim;
    partes.camera.hidden = fim;
    partes.desfazer.disabled = !partida.historico.length;
    partes.resultado.hidden = !fim;
    partes.microfone.hidden = fim || !ouvido;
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
      el('div', {}, Array(5).fill(6).concat(duplo ? Array(5).fill(5) : []).map(dado)), el('b', { class: 'letreiro' }, duplo ? ['General', el('br'), 'duplo!'] : 'General!'));
    document.body.append(esta);
    setTimeout(() => esta.remove(), 2400);
    P.confete(duplo ? 2.5 : 1.2);
  };

  // O que o placar entendeu, ou por que não marcou, aparece escrito por um instante.
  let apagar = 0;
  const avisar = (texto) => {
    aviso.textContent = texto;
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
    ultimaFalada = { j: dono, id: marca.id, pontos: marca.pontos, quando: agora };
    marcar(dono, P.casa(partida, marca.id), marca.pontos);
    const feita = { id: marca.id, pontos: marca.pontos };
    avisar(P.dizerMarca(partida, dono, feita));
    if (P.acabou(partida) && !jaTinhaAcabado) return; // a voz já está dizendo quem ganhou
    // Quem ouve um erro corrige em seguida: o tempo para isso conta a partir do fim da fala.
    const falada = ultimaFalada;
    const perguntou = vez ? ` ${P.responder(partida, { j, vez }).texto}` : ''; // "16 no 4, quem é agora?"
    falar(P.confirmar(pedido) + perguntou, 1, () => { falada.quando = Date.now(); });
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
        botao(0, 'Riscar', 'riscar'),
        atual !== undefined && el('button', { type: 'button', class: 'simples', onclick: () => tocar(null) }, 'Apagar a marca')));
  };

  // ---------- Ler os dados com a câmera ----------
  // Lê os dados de quem está na vez e mostra só o que dá para marcar com eles nas casas em aberto. Um toque marca.
  const folhaDados = () => {
    const j = P.vez(partida);
    const visor = el('canvas', { role: 'img', 'aria-label': 'O que a câmera está vendo' });
    const moldura = el('div', { class: 'visor', hidden: true }, visor);
    const estado = el('p', { class: 'estado', role: 'status' });
    const resultado = el('div', {});
    const botao = el('button', { type: 'button', class: 'desfazer', hidden: true, onclick: () => (esta.aberta() ? esta.lerAgora() : ligar()) });
    const foto = el('label', { class: 'desfazer foto', hidden: true }, el('span', {}, 'Tirar ou escolher uma foto'),
      el('input', { type: 'file', accept: 'image/*', class: 'so-leitor', onchange: (e) => { const [arquivo] = e.target.files; e.target.value = ''; if (arquivo) esta.lerFoto(arquivo); } }));
    const dizer = (texto) => { if (estado.textContent !== texto) estado.textContent = texto; };
    const oferecer = (rotulo) => { botao.textContent = rotulo; botao.hidden = false; };

    const quantos = P.quantosDados(partida);
    let faces = [];
    const mostrar = () => {
      const completo = !faces.includes(0);
      const abertas = P.abertas(partida, j);
      const { da, riscar } = completo ? P.jogadasCom(partida, abertas, faces) : { da: [], riscar: [] };
      const melhores = completo ? P.melhoresOpcoes(partida, abertas, faces) : [];
      const duas = melhores.length > 1;
      // Com dez dados na mesa, os que não entram nas melhores opções ficam apagados.
      const usam = quantos > 5 ? melhores.filter((x) => x.pontos).map((x) => P.contamEm(x.casa, faces)) : [];
      const contam = faces.map((_, i) => !usam.length || usam.some((x) => x[i]));
      const dados = el('div', { class: `lidos ${quantos > 5 ? 'muitos' : ''}` }, faces.map((f, i) => el('button', { type: 'button', class: !contam[i] && 'fora', 'aria-label': f ? `Dado ${i + 1}: ${f}. Trocar` : `Dado ${i + 1}: não vi. Escolher`, onclick: () => {
        faces[i] = (f % 6) + 1;
        mostrar();
        resultado.querySelectorAll('.lidos button')[i].focus();
      } }, f ? dado(f) : el('span', { class: 'falta' }, '?'))));
      const jogada = ({ casa, pontos, mao }) => el('button', { type: 'button', class: 'ponto', onclick: () => marcarNoToque(j, casa, pontos, mao) }, el('span', {}, casa.nome, mao && el('small', {}, 'de mão')), el('b', {}, String(pontos)));
      // Já vem realçada, mas quem marca é a pessoa. Se a que rende mais até o fim não é a de mais pontos agora, vêm as duas, lado a lado.
      const titulo = (i) => (duas ? ['Rende mais até o fim', 'Mais pontos agora'][i] : 'Melhor opção');
      const custo = (perde) => (perde === null ? 'No fim, deve render menos' : perde < 1.5 ? 'No fim, quase igual' : `No fim, uns ${Math.round(perde)} a menos`);
      const realce = ({ casa, pontos, perde }, i) => el('button', { type: 'button', class: `ponto melhor ${duas ? 'dupla' : ''}`, onclick: () => marcarNoToque(j, casa, pontos) },
        el('span', {}, da.length + riscar.length > 1 && el('small', {}, titulo(i)), pontos ? casa.nome : `Riscar ${P.comArtigo(casa)}`),
        el('b', {}, pontos ? String(pontos) : '✕'), perde !== undefined && el('small', {}, custo(perde)));
      const realcada = (casa) => melhores.some((x) => x.casa === casa);
      const outras = riscar.filter((casa) => !realcada(casa));
      resultado.replaceChildren(...[dados,
        el('p', { class: 'dica' }, !completo ? 'Toque nos que faltaram até ficarem certos.' : `${contam.includes(false) ? `Os apagados não entram ${duas ? 'nessas duas opções' : 'na melhor opção'}. ` : ''}Leu errado? Toque no dado até ficar certo.`),
        completo && !da.length && el('p', { class: 'estado' }, 'Nada para marcar com esses dados.'),
        completo && el('div', { class: 'jogadas' }, melhores.map(realce), da.filter((x) => !realcada(x.casa) || x.mao).map(jogada)),
        outras.length > 0 && el('p', { class: 'dica' }, `Ou risque ${melhores[0].pontos ? 'uma' : 'outra'} casa:`),
        outras.length > 0 && el('div', { class: 'riscaveis' }, outras.map((casa) => el('button', { type: 'button', class: 'tentar', 'aria-label': `Riscar ${casa.nome}`, onclick: () => marcarNoToque(j, casa, 0) }, casa.nome)))].filter(Boolean));
    };

    const esta = P.criarCamera({
      quantos: () => quantos, visor, dizer, perto: true,
      aoAbrir: () => { moldura.hidden = false; moldura.classList.remove('lida'); },
      aoLer: (leitura) => {
        moldura.classList.add('lida');
        oferecer('Ler de novo');
        faces = Array.from({ length: quantos }, (_, i) => leitura.dados[i]?.face ?? 0);
        if (quantos > 5) faces.sort((a, b) => (a || 7) - (b || 7)); // com tantos, em ordem é mais fácil contar
        mostrar();
        folha.scrollTop = 0;
      },
    });
    const ligar = async () => {
      botao.hidden = true;
      resultado.replaceChildren();
      const abrindo = esta.abrir();
      setTimeout(() => P.quantoRende(partida, P.abertas(partida, j)), 0); // a conta das melhores opções fica pronta enquanto a câmera abre
      const abriu = await abrindo;
      if (camera !== esta) return; // fecharam a folha enquanto a câmera abria
      foto.hidden = abriu;
      oferecer(abriu ? 'Ler agora' : 'Tentar de novo');
    };
    abrirFolhaDe(j, `${partida.jogadores[j].nome} · Ler os dados`, `Aponte para os ${P.dadosPorExtenso(partida)} dados. Pode ser um pouco de lado.`, moldura, el('div', { class: 'linha-estado' }, estado, botao), foto, resultado);
    camera = esta;
    // Trocar de aba ou apagar a tela desliga a câmera.
    esta.pausar = () => { if (esta.aberta()) { esta.fechar(); dizer('A câmera fechou.'); oferecer('Abrir de novo'); } };
    ligar();
  };

  // Muda o nome de quem joga e, para quando a voz do aparelho erra, o jeito de falar: ouvir, escrever como soa e guardar.
  const folhaNome = (j) => {
    const antes = partida.jogadores[j].nome;
    const escrever = (max, valor, resto) => { const campo = el('input', { type: 'text', maxlength: max, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done', ...resto }); campo.value = valor; return campo; };
    const nome = escrever(P.MAX_NOME, antes, { autocapitalize: 'words', oninput: () => {
      if (!mexeuNaFala) fala.value = P.falado(partida, nome.value.trim() || antes);
      if (dicas) dicas.hidden = nome.value.trim() !== antes; // são para o nome antigo
    } });
    const fala = escrever(P.MAX_FALA, P.falado(partida, antes), { 'aria-label': 'Como a voz fala', oninput: () => { mexeuNaFala = true; } });
    let mexeuNaFala = false; // sem isso, a fala acompanha o nome novo
    const ouvirNome = () => dizer(`${fala.value.trim() || nome.value.trim() || antes}, é a sua vez.`);
    const tentar = (texto) => el('button', { type: 'button', class: 'tentar', onclick: () => { fala.value = texto; mexeuNaFala = true; ouvirNome(); } }, texto);
    const sugestao = P.sugerirFala(antes);
    const dicas = sugestao && el('div', { class: 'linha-fala' }, 'Tente:', tentar(sugestao), tentar(antes));
    escrevendo = true;
    const naVez = P.vez(partida) === j;
    abrirFolhaDe(j, antes, naVez && 'Está na vez.',
      !naVez && P.abertas(partida, j).length > 0 && el('button', { type: 'button', class: 'tentar passar', onclick: () => passarVez(j) }, `Passar a vez para ${antes}`),
      el('form', { class: 'fala', onsubmit: (e) => {
        e.preventDefault();
        P.renomear(partida, j, nome.value);
        // Apagou a fala: volta a falar como está escrito.
        P.ensinarFala(partida, partida.jogadores[j].nome, fala.value.trim() === nome.value.trim() ? '' : fala.value);
        guardar();
        folha.close();
        atualizar();
      } },
      el('label', {}, el('b', {}, 'Nome'), nome),
      el('div', { class: 'linha-fala' }, el('p', {}, el('b', {}, 'Como a voz fala'), el('small', {}, 'Saiu errado? Escreva do jeito que soa.')), fala, el('button', { type: 'button', class: 'desfazer', onclick: ouvirNome }, 'Ouvir')),
      dicas,
      el('button', { type: 'submit', class: 'principal' }, 'Guardar')));
  };

  const passarVez = (j) => {
    P.passarVez(partida, j);
    guardar();
    folha.close();
    atualizar();
    avisar(`Vez de ${partida.jogadores[j].nome}`);
  };

  const folhaVez = () => abrirFolha('De quem é a vez?', 'Depois segue a ordem da mesa.',
    el('div', { class: 'vezes' }, partida.jogadores.map((x, j) => el('button', {
      type: 'button', class: `tentar j${j}`, 'aria-pressed': String(j === P.vez(partida)), disabled: !P.abertas(partida, j).length,
      onclick: () => passarVez(j),
    }, x.nome))));

  // ---------- Partidas anteriores ----------
  const dia = (ms, resto = {}) => new Date(ms).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }), ...resto });
  const quando = (ms) => `${dia(ms, { weekday: 'long' })}, ${new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  const conta = (n, um, varios) => `${n === 1 ? 'Uma' : n} ${n === 1 ? um : varios}`;
  const folhaPartidas = () => abrirFolha('Partidas anteriores', `${conta(partidas.length, 'partida guardada', 'partidas guardadas')} ${nuvem.conta() ? 'na sua conta do Google' : 'neste aparelho'}.`,
    el('ul', { class: 'partidas' }, [...partidas].reverse().map((p) => el('li', {},
      el('time', { datetime: new Date(p.quando).toISOString() }, `${quando(p.quando)} · ${P.nomeDoJogo(p)}`),
      el('b', {}, P.frase(p)),
      el('ol', {}, P.classificacao(p).map((x) => el('li', { class: `j${x.i}` }, `${x.nome} `, el('strong', {}, String(x.total)))))))),
    el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'simples', onclick: folhaLimparPartidas }, 'Limpar as partidas anteriores')));
  const folhaLimparPartidas = () => abrirFolha('Limpar as partidas anteriores?', `A lista e os recordes da mesa ficam vazios${nuvem.conta() ? ', em todos os seus aparelhos' : ''}, e não dá para desfazer. As vitórias no topo da cartela continuam.`,
    el('div', { class: 'acoes' },
      el('button', { type: 'button', class: 'principal', onclick: () => {
        partidas = [];
        tiradas = { limpo: Date.now(), ids: {} };
        P.salvarPartidas(partidas);
        P.salvarTiradas(tiradas);
        nuvem.mudou();
        folha.close();
        document.querySelectorAll('.ver-partidas').forEach((no) => no.remove());
        aviso.textContent = 'Partidas anteriores limpas';
      } }, 'Limpar'),
      el('button', { type: 'button', class: 'simples', onclick: folhaPartidas }, 'Deixar como está')));
  const botaoPartidas = (desenho = null) => partidas.length > 0 && el('button', { type: 'button', class: `ver-partidas ${desenho ? '' : 'simples'}`, 'aria-haspopup': 'dialog', onclick: folhaPartidas }, desenho, 'Partidas anteriores');

  // ---------- Recordes da mesa ----------
  // `mesa` é o jeito de jogar: cinco dados, com a cartela, ou dez. Sem escolha, o da última partida.
  const folhaRecordes = (mesa) => {
    const mesas = P.mesas(partidas);
    const esta = mesas.find((m) => m.id === mesa) ?? mesas.find((m) => m.id === P.mesaDe(partidas.at(-1)));
    const { jogos, turma, maior, surra, aperto, embalado, azar } = P.recordes(esta.partidas);
    const venceu = turma[0].vitorias;
    const pessoa = (x) => el('b', { class: `pessoa j${x.lugar}` }, x.nome);
    const recorde = (titulo, x, numero, resto) => x && el('li', {}, el('span', {}, titulo), el('strong', {}, String(numero), el('small', {}, numero === 1 ? ' ponto' : ' pontos')), el('p', {}, pessoa(x), ` ${resto}`));
    const generais = (x) => (!x.generais ? 'nenhum general' : `${x.generais} ${x.generais === 1 ? 'general' : 'generais'}${x.duplos ? `, ${x.duplos} ${x.duplos === 1 ? 'duplo' : 'duplos'}` : ''}${x.deMao ? `, ${x.deMao} de mão` : ''}`);
    const riscos = (x) => (!x.riscadas ? 'não riscou nada' : `risca ${x.porPartida.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por partida${x.risca ? `, mais ${P.comArtigo(x.risca)}` : ''}`);
    abrirFolha('Recordes da mesa', `${conta(jogos, 'partida', 'partidas')}${mesas.length > 1 ? '' : ` com ${esta.nome}`}.`,
      mesas.length > 1 && el('div', { class: 'mesas' }, mesas.map((m) => el('button', { type: 'button', class: 'tentar', 'aria-pressed': String(m === esta), onclick: () => { folhaRecordes(m.id); folha.querySelector('.mesas [aria-pressed=true]').focus(); } }, m.nome))),
      el('ol', { class: `turma de-${turma.length === 4 ? 2 : Math.min(3, turma.length)}` }, turma.map((x) => el('li', { class: `placa j${x.lugar} ${venceu && x.vitorias === venceu ? 'na-frente' : ''}` },
        coroa(), el('b', {}, x.nome), el('strong', {}, String(x.vitorias)), el('span', {}, x.vitorias === 1 ? 'vitória' : 'vitórias'), x.jogos < jogos && el('small', {}, `em ${x.jogos}`)))),
      embalado && el('p', { class: 'embalado' }, pessoa(embalado), ` ganhou as últimas ${embalado.seguidas}`),
      maior && el('ul', { class: 'marcos' },
        recorde('Maior pontuação', maior, maior.total, `em ${dia(maior.quando)}`),
        recorde('Maior surra', surra, surra?.vantagem, `em cima de ${surra?.sobre}, em ${dia(surra?.quando)}`),
        recorde('Vitória mais apertada', aperto, aperto?.vantagem, `na frente de ${aperto?.sobre}, em ${dia(aperto?.quando)}`)),
      el('h3', {}, 'Generais e riscos'),
      el('ul', { class: 'costumes' }, turma.map((x) => el('li', {}, pessoa(x), el('p', {}, `${generais(x)} · ${riscos(x)}`), x === azar && el('em', {}, 'Azar da mesa')))));
  };
  const botaoRecordes = (desenho = null) => partidas.length > 0 && el('button', { type: 'button', class: `ver-partidas ${desenho ? '' : 'simples'}`, 'aria-haspopup': 'dialog', onclick: () => folhaRecordes() }, desenho, 'Recordes da mesa');

  // ---------- Conta do Google ----------
  const RECADOS = {
    indo: 'Juntando os placares…', ok: 'Tudo em dia.', erro: 'Sem conexão com o Google. Tento de novo daqui a pouco.',
    vencido: 'O login venceu. Toque em Reconectar para voltar a juntar os placares.', negado: 'O Google recusou o acesso ao Drive. Saia da conta e entre de novo.',
  };
  let recadoConta = null; // só existe com a folha da conta aberta
  const desenharConta = () => {
    const dono = nuvem.conta();
    const venceu = nuvem.estado() === 'vencido';
    recadoConta.replaceChildren(...(dono ? [
      el('p', { class: 'recado' }, el('b', {}, dono.nome), dono.email && el('small', {}, dono.email)),
      el('p', { class: 'recado', role: 'status' }, RECADOS[nuvem.estado()] ?? ''),
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'principal', onclick: () => (venceu ? nuvem.entrar(ondeEstou()) : nuvem.sincronizar()) }, venceu ? 'Reconectar' : 'Juntar agora'),
        el('button', { type: 'button', class: 'simples', onclick: async () => { await nuvem.sair(); folha.close(); avisar('Você saiu. O placar continua neste aparelho.'); } }, 'Sair da conta')),
    ] : [
      el('p', { class: 'recado' }, 'Entre com a mesma conta no celular e no iPad. As partidas, os recordes, as vitórias e os nomes ficam iguais nos dois.'),
      el('p', { class: 'recado' }, 'Fica em uma pasta escondida do seu Google Drive. O placar não vê seus outros arquivos.'),
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'principal', onclick: () => nuvem.entrar(ondeEstou()) }, 'Entrar com o Google')),
    ]));
  };
  const folhaConta = () => {
    const corpo = el('div', {});
    abrirFolha('Placar no Google', null, corpo);
    recadoConta = corpo;
    desenharConta();
  };
  const textoConta = () => (!nuvem.conta() ? 'Entrar com o Google' : nuvem.estado() === 'vencido' ? 'Placar no Google: reconectar' : 'Placar no Google');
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
      rodape: `${P.quantosDados(partida)} dados · ${dia(partidas.find((x) => x.id === partida.id)?.quando ?? Date.now(), { year: 'numeric' })}`,
      recorde: novo && 'Novo recorde da mesa!',
    }));
    const mandar = el('button', { type: 'button', class: 'tentar mandar', onclick: async () => {
      let fim = 'falhou';
      try { fim = await P.mandarCartaz(await preparar()); } catch { cartaz = null; }
      if (fim === 'guardou') rotulo.textContent = 'Imagem guardada no aparelho';
      if (fim === 'falhou') rotulo.textContent = 'Não deu. Tente de novo';
    } }, icone('mandar'), el('span', {}, 'Mandar o resultado'));
    const rotulo = mandar.lastChild;
    setTimeout(() => { if (mandar.isConnected) preparar().catch(() => { cartaz = null; }); }, 1200);
    abrirFolha(P.frase(partida), null,
      novo && el('p', { class: 'novo-recorde' }, el('b', { class: 'letreiro' }, 'Novo recorde!'), novo.caiu ? `${novo.total} pontos. O recorde era ${novo.caiu.total}, de ${novo.caiu.nome}.` : `${novo.total} pontos.`),
      // Na lista, do primeiro ao último. Na tela, com três ou quatro, o primeiro fica no meio, como em todo pódio.
      el('ol', { class: 'podio' }, P.classificacao(partida).map((x, k, lista) => el('li', { class: `j${x.i} lugar-${x.lugar} ${x.lugar === 1 && x.total ? 'na-frente' : ''}`, style: `order:${lista.length > 2 && k < 2 ? 1 - k : k}` },
        coroa(), el('b', {}, x.nome), el('div', { class: 'degrau' }, el('strong', {}, String(x.total)), el('span', {}, `${x.lugar}º`))))),
      el('div', { class: 'acoes' },
        el('button', { type: 'button', class: 'principal', onclick: () => {
          folha.close();
          partida = P.revanche(partida);
          guardar();
          telaCartela();
        } }, 'Jogar de novo'),
        mandar,
        el('div', { class: 'atalhos' },
          el('button', { type: 'button', class: 'simples', onclick: () => folha.close() }, 'Ver a cartela'),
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
    if (document.visibilityState === 'hidden') { calar(); camera?.pausar(); }
    else registro?.update().catch(() => {});
    ajustarOuvido();
    ficarAceso();
  });

  setInterval(ajustarOuvido, 2000); // se algum aviso do navegador se perder, o microfone volta mesmo assim

  const voltouPara = nuvem.voltar();
  if (partida && voltouPara !== 'nova') telaCartela(); else telaNova();
  if (esperaToque && naCartela && !P.acabou(partida)) avisar('Toque na tela para o microfone voltar');

  nuvem.iniciar(ondeEstou);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { registro = r; }).catch(() => {});
  }
})();
