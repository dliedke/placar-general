// A partida: criar, marcar, desfazer e guardar no aparelho. Não toca no DOM, porque os testes carregam no Node.
(() => {
  const P = (globalThis.Placar ??= {});
  const CHAVE = 'placar-general:v1';
  const CHAVE_PARTIDAS = 'placar-general:partidas';
  const MAX_HISTORICO = 300;
  const CHAVE_TIRADAS = 'placar-general:tiradas';
  const MAX_PARTIDAS = 300;
  const hora = (v) => Number.isFinite(v) && v > 0 && v < 8e15;

  P.MIN_JOGADORES = 2;
  P.MAX_JOGADORES = 4;
  P.MAX_NOME = 12;
  P.MAX_FALA = 30;
  const MAX_FALAS = 50;

  const inteiro = (v, min, max, padrao) => {
    const n = v === '' || v === null || v === undefined ? NaN : Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };

  P.semNome = (i) => `${P.t('Jogador', 'Player')} ${i + 1}`;

  // De 2 a 4 jogadores. Nome vazio vira "Jogador 1", e nome repetido ganha um número.
  P.arrumarNomes = (nomes) => {
    const prontos = [];
    const quantos = Math.min(P.MAX_JOGADORES, Math.max(P.MIN_JOGADORES, nomes.length));
    Array.from({ length: quantos }, (_, i) => nomes[i]).forEach((bruto, i) => {
      const nome = String(bruto ?? '').trim().replace(/\s+/g, ' ').slice(0, P.MAX_NOME) || P.semNome(i);
      let livre = nome;
      for (let n = 2; prontos.includes(livre); n++) livre = `${nome} ${n}`;
      prontos.push(livre);
    });
    return prontos;
  };

  // Troca só o nome: pontos e vitórias continuam com a pessoa. Vazio não muda nada, e nome repetido ganha um número.
  P.renomear = (p, j, novo) => {
    const nome = String(novo ?? '').trim().replace(/\s+/g, ' ').slice(0, P.MAX_NOME);
    if (!nome) return;
    let livre = nome;
    for (let n = 2; p.jogadores.some((x, i) => i !== j && x.nome === livre); n++) livre = `${nome.slice(0, P.MAX_NOME - ` ${n}`.length).trim()} ${n}`;
    p.jogadores[j].nome = livre;
  };

  // Diz de quem é a vez agora. No começo da rodada, a ordem da mesa passa a sair dessa pessoa. No meio, ela só passa na frente,
  // e quem ficou para trás joga em seguida.
  P.passarVez = (p, j) => {
    if (!p.jogadores[j] || !P.abertas(p, j).length) return;
    p.vezDe = null;
    if (p.jogadores.every((x) => P.marcadas(x) === P.marcadas(p.jogadores[j]))) p.inicio = j;
    else if (P.vez(p) !== j) p.vezDe = j;
  };

  const arrumarPontos = (cartela, pontos, dados) => Object.fromEntries(
    P.CARTELAS[cartela].casas.filter((c) => c.tipo === 'fixa').map((c) => [c.id, inteiro(pontos?.[c.id], 1, P.MAX_PONTOS, c.pontos * P.emDobro(cartela, dados))]),
  );

  // Ensina a voz a dizer um nome. Vazio ou igual ao nome volta ao normal.
  P.ensinarFala = (p, nome, fala) => {
    const limpa = String(fala ?? '').trim().replace(/\s+/g, ' ').slice(0, P.MAX_FALA);
    delete p.falas[nome];
    if (limpa && limpa !== nome) p.falas[nome] = limpa;
  };

  // As vitórias de cada um, já com a da partida que terminou e ainda não entrou na conta.
  P.vitorias = (p) => {
    const conta = new Map(p.jogadores.map((j) => [j.nome, j.vitorias]));
    if (P.acabou(p) && !p.contada) P.vencedores(p).forEach((v) => conta.set(v.nome, conta.get(v.nome) + 1));
    return conta;
  };

  // Zera as vitórias de todos. A partida que já terminou fica como contada, para não voltar como 1 na próxima.
  P.limparVitorias = (p) => {
    p.jogadores.forEach((j) => { j.vitorias = 0; });
    p.contada = P.acabou(p);
  };

  // As vitórias da turma e o jeito de falar cada nome seguem pelo nome. A da partida anterior só conta se ela terminou.
  P.novaPartida = ({ nomes, cartela = 'classica', dados = 5, pontos, boca, inicio = 0 }, anterior = null) => {
    const vitorias = anterior ? P.vitorias(anterior) : new Map();
    const jogadores = P.arrumarNomes(nomes).map((nome) => ({ nome, vitorias: vitorias.get(nome) ?? 0, marcas: {} }));
    const agora = Date.now();
    return {
      id: agora, // liga a partida à cópia dela nas partidas terminadas
      em: agora, // quando mudou pela última vez: entre dois aparelhos, vale a mais nova
      cartela,
      dados,
      pontos: arrumarPontos(cartela, pontos, dados),
      boca: inteiro(boca, 0, P.MAX_PONTOS, P.CARTELAS[cartela].boca * P.emDobro(cartela, dados)),
      inicio: inicio % jogadores.length,
      vezDe: null,
      jogadores,
      falas: { ...anterior?.falas },
      contada: false,
      historico: [],
    };
  };

  // Mesma turma e mesmas regras; começa o próximo da mesa. A de dez dados de antes das duplas passa para a cartela delas.
  P.revanche = (p) => {
    const cartela = P.cartelaPara(p.dados, p.cartela);
    return P.novaPartida({ nomes: p.jogadores.map((j) => j.nome), cartela, dados: p.dados, ...(cartela === p.cartela && { pontos: p.pontos, boca: p.boca }), inicio: p.inicio + 1 }, p);
  };

  const gravar = (p, j, id, pontos) => {
    if (pontos === null) delete p.jogadores[j].marcas[id];
    else p.jogadores[j].marcas[id] = pontos;
  };

  // `pontos` null apaga a casa. Devolve se mudou alguma coisa.
  P.marcar = (p, j, id, pontos) => {
    const casa = P.casa(p, id);
    if (!casa || !p.jogadores[j] || (pontos !== null && !P.podeMarcar(p, casa, pontos))) return false;
    const antes = p.jogadores[j].marcas[id] ?? null;
    if (antes === pontos) return false;
    gravar(p, j, id, pontos);
    p.contada &&= P.acabou(p);
    const furou = p.vezDe === j && antes === null;
    if (furou) p.vezDe = null;
    p.historico.push({ j, id, antes, ...(furou && { furou }) });
    if (p.historico.length > MAX_HISTORICO) p.historico.shift();
    return true;
  };

  P.desfazer = (p) => {
    const lance = p.historico.pop();
    if (lance) {
      gravar(p, lance.j, lance.id, lance.antes);
      if (lance.furou) p.vezDe = lance.j;
      p.contada &&= P.acabou(p);
    }
    return lance ?? null;
  };

  // Refaz a partida guardada campo por campo, para um dado estragado não derrubar o placar.
  P.completar = (d) => {
    if (!d || typeof d !== 'object' || !Object.hasOwn(P.CARTELAS, d.cartela) || !Array.isArray(d.jogadores) || d.jogadores.length < P.MIN_JOGADORES) return null;
    const p = P.novaPartida({ nomes: d.jogadores.map((j) => j?.nome), cartela: d.cartela, dados: P.CARTELAS[d.cartela].dados ?? (Object.hasOwn(P.MODALIDADES, d.dados) ? Number(d.dados) : 5), pontos: d.pontos, boca: d.boca, inicio: inteiro(d.inicio, 0, P.MAX_JOGADORES, 0) });
    const vale = (casa, n) => Number.isInteger(n) && P.podeMarcar(p, casa, n);
    p.jogadores.forEach((j, i) => {
      const salvo = d.jogadores[i];
      j.vitorias = inteiro(salvo?.vitorias, 0, 9999, 0);
      P.casas(p).forEach((c) => { if (vale(c, salvo?.marcas?.[c.id])) j.marcas[c.id] = salvo.marcas[c.id]; });
    });
    if (Number.isSafeInteger(d.id)) p.id = d.id;
    p.em = hora(d.em) ? d.em : p.id; // a guardada antes de existir o campo
    p.contada = d.contada === true && P.acabou(p);
    if (Number.isInteger(d.vezDe) && p.jogadores[d.vezDe]) p.vezDe = d.vezDe;
    if (d.falas && typeof d.falas === 'object') {
      Object.entries(d.falas).slice(-MAX_FALAS).forEach(([nome, fala]) => { if (typeof fala === 'string') P.ensinarFala(p, nome, fala); });
    }
    if (Array.isArray(d.historico)) {
      p.historico = d.historico.filter((h) => p.jogadores[h?.j] && P.casa(p, h.id) && (h.antes === null || vale(P.casa(p, h.id), h.antes)))
        .slice(-MAX_HISTORICO).map(({ j, id, antes, furou }) => ({ j, id, antes, ...(furou === true && { furou }) }));
    }
    return p;
  };

  // ---------- Partidas terminadas ----------
  // Cada uma guarda o bastante para as contas do `regras.js` funcionarem nela: `P.frase`, `P.classificacao`.
  const resumir = ({ id, cartela, dados, pontos, boca, jogadores }, quando, em) => ({ id, quando, em, cartela, dados, pontos: { ...pontos }, boca, jogadores: jogadores.map(({ nome, marcas }) => ({ nome, marcas: { ...marcas } })) });

  // Devolve a lista com a partida em dia. Ela só entra com `quando`, na hora em que termina. Depois, corrigir um ponto ou um
  // nome muda a cópia, e desfazer o fim tira. Assim, a que a pessoa limpou da lista não volta sozinha.
  P.registrar = (partidas, p, quando = null) => {
    const velha = partidas.find((x) => x.id === p.id);
    const outras = partidas.filter((x) => x !== velha);
    return P.acabou(p) && (velha || quando) ? [...outras, resumir(p, velha?.quando ?? quando, Date.now())].slice(-MAX_PARTIDAS) : outras;
  };

  // Como a partida em andamento: refaz cada uma e descarta a que não vale.
  P.completarPartidas = (lista) => (Array.isArray(lista) ? lista : []).map((d) => {
    const p = P.completar(d);
    return p && P.acabou(p) && Number.isSafeInteger(d.id) && Number.isFinite(d.quando) && Math.abs(d.quando) < 8e15 ? resumir(p, d.quando, hora(d.em) ? d.em : d.quando) : null;
  }).filter(Boolean).slice(-MAX_PARTIDAS);

  P.salvarPartidas = (partidas) => { try { localStorage.setItem(CHAVE_PARTIDAS, JSON.stringify(partidas)); } catch { /* sem espaço ou navegação privada */ } };
  P.carregarPartidas = () => { try { return P.completarPartidas(JSON.parse(localStorage.getItem(CHAVE_PARTIDAS))); } catch { return []; } };

  // As que saíram da lista, para não voltarem do outro aparelho.
  P.salvarTiradas = (tiradas) => { try { localStorage.setItem(CHAVE_TIRADAS, JSON.stringify(tiradas)); } catch { /* sem espaço ou navegação privada */ } };
  P.carregarTiradas = () => { try { return P.completarTiradas(JSON.parse(localStorage.getItem(CHAVE_TIRADAS))); } catch { return P.completarTiradas(null); } };

  // `mudou` só é falso para a partida que veio de outro aparelho: ela chega com a hora de lá.
  P.salvar = (p, mudou = true) => { if (mudou) p.em = Date.now(); try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem espaço ou navegação privada: segue só na memória */ } };
  P.carregar = () => { try { return P.completar(JSON.parse(localStorage.getItem(CHAVE))); } catch { return null; } };
})();
