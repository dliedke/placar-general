// O placar falante: os comentários, as dicas e o sorteio. Roda as duas línguas, cada uma em um processo.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const ingles = process.env.PLACAR_EM_INGLES === 'sim';
if (ingles) globalThis.Placar = { idioma: 'en' };
for (const x of ['idioma', 'regras', 'gracas', 'gracas-en', 'perguntas', 'perguntas-en', 'estado', 'recordes', 'nuvem', 'vocabulario', 'vocabulario-en', 'dados', 'sugestao', 'comentarios']) require(`../js/${x}.js`);
const P = globalThis.Placar;

const nova = (mais = {}, nomes = ['Ana', 'Beto']) => P.novaPartida({ nomes, ...mais });
const MESAS = [{ cartela: 'classica', dados: 5 }, { cartela: 'completa', dados: 5 }, { cartela: 'duplas', dados: 10 }];
const SEMPRE = () => 0; // o sorteio que sempre cai em falar
const NUNCA = () => 0.999;
const marcar = (fala, p, j, id, pontos) => {
  const antes = P.comoEsta(p);
  P.marcar(p, j, id, pontos);
  return fala.marca(p, { j, casa: P.casa(p, id), pontos, antes });
};
const doTema = (dito, tema, p) => {
  const molde = (f) => new RegExp(`^${f.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+')}$`);
  assert.ok(dito, `calado em ${tema}`);
  assert.ok(P.FALANTE[tema].some((f) => molde(f).test(dito.texto)), `${tema}: ${dito.texto}`);
};

if (!ingles) test('o placar falante em inglês', () => {
  const { status, stdout } = spawnSync(process.execPath, [__filename], { env: { ...process.env, PLACAR_EM_INGLES: 'sim', NODE_TEST_CONTEXT: '' }, encoding: 'utf8' });
  assert.equal(status, 0, stdout);
});

test('nenhum comentário, nem o fim dele, parece ordem ou pergunta', () => {
  for (const mesa of MESAS) {
    const p = nova(mesa);
    for (const frases of Object.values(P.FALANTE)) for (const frase of frases) {
      for (const casa of /\{(?:barata|casa)\}/.test(frase) ? P.casas(p) : [P.casas(p)[0]]) for (const nome of ['Ana', 'Beto']) {
        const texto = frase.replace(/\{(\w+)\}/g, (_, x) => (['pontos', 'resta', 'vantagem'].includes(x) ? P.emPontos(12) : x === 'casa' || x === 'barata' ? P.comArtigo(casa) : nome));
        const palavras = texto.split(' ');
        palavras.forEach((_, i) => { const fim = palavras.slice(i).join(' '); assert.equal(P.entender(p, fim), null, `${texto} → ${fim}`); });
        // Quando vem colado na confirmação também não.
        assert.equal(P.entender(p, `${texto} ${texto}`), null, texto);
      }
    }
  }
});

test('comenta o que aconteceu, do mais importante para o menos', () => {
  const p = nova();
  const fala = () => P.criarComentarista(SEMPRE);
  doTema(marcar(fala(), p, 0, 'general', 50), 'general');
  doTema(marcar(fala(), p, 1, 'general', 0), 'riscoGeneral');
  doTema(marcar(fala(), p, 0, 'fula', 25), 'mao');
  doTema(marcar(fala(), p, 1, 'fula', 20), 'jogada');
  const parelha = nova(); // ninguém muito atrás, senão o incentivo vem antes
  doTema(marcar(fala(), parelha, 0, 'n5', 0), 'risco');
  doTema(marcar(fala(), parelha, 1, 'n6', 24), 'alto');
  doTema(marcar(fala(), parelha, 0, 'n6', 6), 'baixo');
  const duplas = nova({ cartela: 'duplas', dados: 10 });
  doTema(marcar(fala(), duplas, 0, 'generalDuplo', 100), 'duplo');
});

test('avisa a troca na frente, a última rodada e a última jogada', () => {
  const p = nova();
  const fala = () => P.criarComentarista(SEMPRE);
  const casas = P.casas(p).map((c) => c.id).filter((id) => !['n1', 'n2', 'n3'].includes(id));
  for (const id of casas) { P.marcar(p, 0, id, 0); P.marcar(p, 1, id, 0); }
  P.marcar(p, 0, 'n3', 3);
  doTema(marcar(fala(), p, 1, 'n3', 6), 'passou');
  doTema(marcar(fala(), p, 0, 'n2', 4), 'passou');
  const empate = marcar(fala(), p, 1, 'n2', 2); // a última rodada vale mais do que a troca na frente
  doTema(empate, 'ultimaRodada');
  doTema(marcar(P.criarComentarista(SEMPRE), p, 0, 'n1', 1), 'ultimaCasa');
  assert.equal(marcar(fala(), p, 1, 'n1', 1), null); // acabou: quem fala é o fim do jogo
  // A primeira marca da partida não é "passou na frente".
  const outra = nova();
  const primeira = marcar(fala(), outra, 0, 'n4', 12);
  assert.ok(!primeira || !P.FALANTE.passou.some((f) => primeira.texto === f.replace('{eu}', 'Ana')));
});

test('anima quem está muito atrás, e só fala em virar quando é possível', () => {
  const p = nova();
  const fala = () => P.criarComentarista(SEMPRE);
  // Quem ainda não jogou não está atrás, só não teve a vez.
  const primeira = marcar(fala(), p, 0, 'quadra', 40);
  doTema(primeira, 'jogada');
  P.marcar(p, 1, 'n1', 1);
  doTema(marcar(fala(), p, 0, 'n4', 12), 'motiva');
  doTema(marcar(fala(), p, 1, 'n2', 0), 'levanta');
  P.marcar(p, 0, 'n5', 15);
  doTema(marcar(fala(), p, 1, 'quadra', 40), 'reagiu'); // ainda está atrás, mas encostou
  // Sem como alcançar, é pela honra, e nenhuma dica diz que ainda é possível.
  const perdida = nova();
  for (const { id } of P.casas(perdida).slice(0, -3)) { P.marcar(perdida, 0, id, id === 'n6' ? 30 : 0); P.marcar(perdida, 1, id, 0); }
  P.marcar(perdida, 0, 'sequencia', 30);
  P.marcar(perdida, 1, 'sequencia', 0);
  P.marcar(perdida, 0, 'quadra', 45);
  P.marcar(perdida, 1, 'quadra', 0);
  assert.ok(P.chance(perdida, 1).resta < 105);
  P.passarVez(perdida, 1);
  assert.ok(!P.dicasPara(perdida).atras);
  const quase = nova({}, ['Ana', 'Beto', 'Caio']);
  for (const { id } of P.casas(quase).slice(0, -3)) for (const j of [0, 1, 2]) P.marcar(quase, j, id, j ? 0 : P.opcoes(quase, P.casa(quase, id)).at(-1).pontos);
  P.marcar(quase, 0, 'sequencia', 35);
  doTema(marcar(fala(), quase, 1, 'sequencia', 0), 'honra');
});

test('quem pede um comentário sempre tem resposta, e ela vale para o momento', () => {
  let semente = 11;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const temaDe = (texto) => Object.keys(P.FALANTE).find((tema) => { try { doTema({ texto }, tema); return true; } catch { return false; } });
  for (const mesa of MESAS) for (let n = 0; n < 12; n++) {
    const p = nova(mesa, ['Ana', 'Beto', 'Caio'].slice(0, 2 + (n % 2)));
    const fala = P.criarComentarista(sorte);
    assert.equal(temaDe(fala.pedido(p).texto), 'comeco');
    while (!P.acabou(p)) {
      const j = P.vez(p);
      const abertas = P.abertas(p, j);
      const casa = abertas[Math.floor(sorte() * abertas.length)];
      const opcoes = [0, ...P.opcoes(p, casa).map((o) => o.pontos)];
      P.marcar(p, j, casa.id, opcoes[Math.floor(sorte() * opcoes.length)]);
      if (P.acabou(p)) break;
      for (let vezes = 0; vezes < 3; vezes++) {
        const dito = fala.pedido(p);
        assert.ok(dito.fala && !/[{}]|undefined|null|NaN/.test(dito.texto + dito.fala), dito.texto);
        const tema = temaDe(dito.texto);
        const { lideres, vantagem } = P.lideranca(p);
        if (tema === 'colado' || tema === 'ponta') assert.ok(lideres.length === 1 && (vantagem <= P.quantosDados(p)) === (tema === 'colado'));
        if (tema === 'empatou') assert.ok(lideres.length > 1);
      }
    }
  }
  // Quem pede sobre a jogada ouve sobre ela, e sobre o jogo, sobre ele.
  for (const [id, pontos, tema] of [['n4', 16, 'alto'], ['n4', 12, 'medio'], ['n4', 4, 'baixo'], ['n4', 0, 'risco'], ['general', 50, 'general'], ['fula', 25, 'mao']]) {
    const q = nova();
    P.marcar(q, 0, id, pontos);
    for (let n = 0; n < 6; n++) assert.equal(temaDe(P.criarComentarista(sorte).pedido(q, 'jogada').texto), tema);
  }
  const q = nova();
  P.marcar(q, 0, 'n4', 12);
  for (let n = 0; n < 6; n++) assert.equal(temaDe(P.criarComentarista(sorte).pedido(q, 'jogo').texto), 'ponta');
  // Marca apagada não tem o que comentar, e o pedido continua respondendo.
  const p = nova();
  P.marcar(p, 0, 'n4', 12);
  P.marcar(p, 1, 'n4', 8);
  P.marcar(p, 1, 'n4', null);
  for (let n = 0; n < 10; n++) assert.ok(P.criarComentarista(sorte).pedido(p).fala);
});

test('não repete a frase de quem pede muitas vezes seguidas', () => {
  const fala = P.criarComentarista(() => 0.5);
  const p = nova();
  P.marcar(p, 0, 'n4', 12);
  const ditas = Array.from({ length: 8 }, () => fala.pedido(p).texto);
  assert.equal(new Set(ditas).size, ditas.length);
});

test('é um sorteio: sem sorte só fala do que é raro, e depois de falar descansa', () => {
  const quieto = P.criarComentarista(NUNCA);
  const p = nova();
  assert.equal(marcar(quieto, p, 0, 'fula', 25), null);
  assert.equal(marcar(quieto, p, 1, 'fula', 0), null);
  doTema(marcar(quieto, p, 0, 'general', 50), 'general');
  const falante = P.criarComentarista(SEMPRE);
  const outra = nova();
  assert.ok(marcar(falante, outra, 0, 'fula', 25));
  assert.equal(marcar(falante, outra, 1, 'fula', 25), null);
  assert.ok(marcar(falante, outra, 0, 'quadra', 45));
  doTema(marcar(falante, outra, 1, 'general', 50), 'general'); // o general nunca passa em branco
});

test('não repete a frase enquanto houver outra', () => {
  const fala = P.criarComentarista(SEMPRE);
  const p = nova();
  const ditas = P.FALANTE.inicio.map(() => fala.inicio(p).texto);
  assert.equal(new Set(ditas).size, P.FALANTE.inicio.length);
  assert.ok(fala.inicio(p).texto);
});

test('a dica vale para quem vai jogar', () => {
  const p = nova();
  P.marcar(p, 0, 'general', 50);
  assert.ok(P.dicasPara(p).viraJogo === false && P.dicasPara(p).atras); // o general empata, mas não vira
  P.marcar(p, 1, 'n6', 12);
  P.marcar(p, 0, 'n1', 1);
  assert.ok(P.dicasPara(p).viraJogo && !P.dicasPara(p).seis);
  P.marcar(p, 1, 'general', 0);
  P.marcar(p, 0, 'n2', 2);
  assert.ok(!P.dicasPara(p).viraJogo);
  // Quem está na frente não ouve que está atrás.
  P.marcar(p, 1, 'n1', 1);
  assert.equal(P.vez(p), 0);
  assert.ok(!P.dicasPara(p).atras && !P.dicasPara(p).viraJogo);
  assert.deepEqual(P.dicasPara({ ...p, jogadores: p.jogadores.map((j) => ({ ...j, marcas: Object.fromEntries(P.casas(p).map((c) => [c.id, 0])) })) }), {});
});

test('a casa que menos faz falta', () => {
  const p = nova();
  assert.equal(P.menosFalta(p, P.abertas(p, 0)).id, 'n1');
  const duplas = nova({ cartela: 'duplas', dados: 10 });
  assert.equal(P.menosFalta(duplas, P.abertas(duplas, 0)).id, 'generalDuplo'); // dez iguais quase nunca saem
  assert.equal(P.menosFalta(duplas, P.abertas(duplas, 0).slice(0, 6)).id, 'n1');
});

test('a voz usa o jeito ensinado de dizer o nome, e a tela, o nome escrito', () => {
  const p = nova();
  P.ensinarFala(p, 'Ana', 'Aná');
  const { texto, fala } = P.criarComentarista(SEMPRE).inicio(p);
  assert.ok(texto.includes('Ana') && fala.includes('Aná') && !fala.includes('{'));
});

test('uma partida inteira, muitas vezes: nunca falta um nome, e nem sempre comenta', () => {
  let marcas = 0; let ditos = 0;
  let semente = 7;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) {
    const p = nova(MESAS[n % 3], n % 2 ? ['Ana', 'Beto'] : ['Ana', 'Beto', 'Caio', 'Duda']);
    const fala = P.criarComentarista(sorte);
    while (!P.acabou(p)) {
      const j = P.vez(p);
      const abertas = P.abertas(p, j);
      const casa = abertas[Math.floor(sorte() * abertas.length)];
      const opcoes = [0, ...P.opcoes(p, casa).map((o) => o.pontos)];
      const dito = marcar(fala, p, j, casa.id, opcoes[Math.floor(sorte() * opcoes.length)]);
      marcas++;
      if (!dito) continue;
      ditos++;
      assert.ok(!/[{}]|undefined|null|NaN/.test(dito.texto + dito.fala), dito.texto);
      assert.ok(dito.fala.length < 130, dito.fala);
    }
    assert.ok(fala.fim(p).fala);
  }
  assert.ok(ditos / marcas > 0.2 && ditos / marcas < 0.5, `comentou ${Math.round((100 * ditos) / marcas)}% das marcas`);
  if (process.env.VER) console.log(`comentou ${ditos} de ${marcas}`);
});
