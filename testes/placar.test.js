const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/regras.js');
require('../js/estado.js');
const P = globalThis.Placar;

const nova = (nomes = ['Ana', 'Beto'], mais = {}) => P.novaPartida({ nomes, ...mais });
const pontosDe = (p, id) => P.opcoes(p, P.casa(p, id)).map((o) => o.pontos);
const encher = (p, j, pontos = 0) => P.casas(p).forEach((c) => P.marcar(p, j, c.id, c.id === 'general' ? pontos : 0));

test('cada cartela tem as casas certas e sem id repetido', () => {
  assert.equal(P.CARTELAS.classica.casas.length, 10);
  assert.equal(P.CARTELAS.completa.casas.length, 13);
  for (const c of Object.values(P.CARTELAS)) assert.equal(new Set(c.casas.map((x) => x.id)).size, c.casas.length);
});

test('casa de número só aceita múltiplos da face', () => {
  const p = nova();
  assert.deepEqual(pontosDe(p, 'n4'), [4, 8, 12, 16, 20]);
  assert.equal(P.marcar(p, 0, 'n4', 10), false);
  assert.equal(P.marcar(p, 0, 'n4', 12), true);
  assert.equal(P.marcar(p, 0, 'n4', 12), false);
});

test('jogada de boca paga a mais e some quando o prêmio é zero', () => {
  assert.deepEqual(pontosDe(nova(), 'fula'), [20, 25]);
  assert.deepEqual(pontosDe(nova(['Ana'], { boca: 0 }), 'fula'), [20]);
  assert.deepEqual(pontosDe(nova(['Ana'], { cartela: 'completa' }), 'general'), [50]);
  assert.deepEqual(pontosDe(nova(['Ana'], { pontos: { general: 100 }, boca: 10 }), 'general'), [100, 110]);
});

test('casa de soma vai de 5 a 30', () => {
  const pontos = pontosDe(nova(['Ana'], { cartela: 'completa' }), 'trinca');
  assert.equal(pontos[0], 5);
  assert.equal(pontos.at(-1), 30);
});

test('a soma conta as casas marcadas e riscar vale zero', () => {
  const p = nova();
  P.marcar(p, 0, 'n6', 18);
  P.marcar(p, 0, 'general', 55);
  P.marcar(p, 0, 'fula', 0);
  assert.equal(P.total(p.jogadores[0]), 73);
  assert.equal(P.marcadas(p.jogadores[0]), 3);
});

test('a vez roda a mesa a partir de quem começou', () => {
  const p = nova(['Ana', 'Beto', 'Caio'], { inicio: 1 });
  assert.equal(P.vez(p), 1);
  P.marcar(p, 1, 'n1', 1);
  assert.equal(P.vez(p), 2);
  P.marcar(p, 2, 'n1', 1);
  assert.equal(P.vez(p), 0);
  assert.equal(P.rodada(p), 1);
  P.marcar(p, 0, 'n1', 1);
  assert.equal(P.vez(p), 1);
  assert.equal(P.rodada(p), 2);
});

test('desfazer volta marca nova, correção e casa apagada', () => {
  const p = nova();
  P.marcar(p, 0, 'n2', 4);
  P.marcar(p, 0, 'n2', 6);
  P.marcar(p, 0, 'n2', null);
  P.desfazer(p);
  assert.equal(p.jogadores[0].marcas.n2, 6);
  P.desfazer(p);
  assert.equal(p.jogadores[0].marcas.n2, 4);
  P.desfazer(p);
  assert.deepEqual(p.jogadores[0].marcas, {});
  assert.equal(P.desfazer(p), null);
});

test('no fim ninguém tem a vez, e empate divide o primeiro lugar', () => {
  const p = nova(['Ana', 'Beto', 'Caio']);
  encher(p, 0, 50); encher(p, 1, 0); encher(p, 2, 50);
  assert.equal(P.acabou(p), true);
  assert.equal(P.vez(p), -1);
  assert.deepEqual(P.classificacao(p).map((x) => [x.nome, x.lugar]), [['Ana', 1], ['Caio', 1], ['Beto', 3]]);
});

test('a revanche soma a vitória, mantém as regras e passa o começo adiante', () => {
  const p = nova(['Ana', 'Beto'], { pontos: { fula: 22 }, boca: 7 });
  encher(p, 0, 50); encher(p, 1, 0);
  const r = P.revanche(p);
  assert.deepEqual(r.jogadores.map((j) => j.vitorias), [1, 0]);
  assert.equal(r.pontos.fula, 22);
  assert.equal(r.boca, 7);
  assert.equal(P.vez(r), 1);
});

test('partida largada no meio não conta vitória', () => {
  const p = nova();
  P.marcar(p, 0, 'general', 50);
  assert.deepEqual(P.novaPartida({ nomes: ['Ana', 'Beto'] }, p).jogadores.map((j) => j.vitorias), [0, 0]);
});

test('limpar as vitórias zera todos, sem trazer de volta a da partida que terminou', () => {
  const vitorias = (p) => p.jogadores.map((j) => j.vitorias);
  const p = nova();
  encher(p, 0, 50); encher(p, 1, 0);
  const r = P.revanche(p);
  P.marcar(r, 0, 'n1', 3);
  P.limparVitorias(r);
  assert.deepEqual(vitorias(r), [0, 0]);
  assert.equal(r.jogadores[0].marcas.n1, 3);

  assert.deepEqual([...P.vitorias(p).values()], [1, 0]);
  P.limparVitorias(p);
  assert.deepEqual([...P.vitorias(p).values()], [0, 0]);
  const relida = P.completar(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(vitorias(P.revanche(relida)), [0, 0]);

  P.marcar(p, 1, 'n1', 1);
  assert.deepEqual(vitorias(P.revanche(p)), [0, 0]);
  P.marcar(p, 0, 'n1', null);
  P.marcar(p, 0, 'n1', 2);
  assert.deepEqual(vitorias(P.revanche(p)), [1, 0]);
});

test('a frase diz quem está ganhando e por quanto', () => {
  const p = nova(['Ana', 'Beto', 'Caio']);
  assert.equal(P.frase(p), 'Ninguém pontuou ainda');
  P.marcar(p, 0, 'n1', 3);
  assert.equal(P.frase(p), 'Ana está ganhando por 3 pontos');
  P.marcar(p, 1, 'n2', 4);
  assert.equal(P.frase(p), 'Beto está ganhando por 1 ponto');
  P.marcar(p, 2, 'n4', 4);
  assert.equal(P.frase(p), 'Empate na frente: Beto e Caio');
});

test('no fim a frase diz quem venceu', () => {
  const p = nova();
  encher(p, 0, 55); encher(p, 1, 50);
  assert.equal(P.frase(p), 'Ana venceu por 5 pontos!');
  P.marcar(p, 1, 'general', 55);
  assert.equal(P.frase(p), 'Terminou empatado: Ana e Beto!');
  P.marcar(p, 0, 'general', 0); P.marcar(p, 1, 'general', 0);
  assert.equal(P.frase(p), 'Terminou tudo no zero');
});

test('no fim a voz diz quem venceu e o total de cada um, do primeiro ao último', () => {
  const p = nova(['Ana', 'Beto', 'Caio']);
  encher(p, 0, 50); encher(p, 1, 55); encher(p, 2, 0);
  P.marcar(p, 2, 'n1', 1);
  assert.equal(P.falaFinal(p), 'Beto venceu por 5 pontos! Placar final: Beto, 55 pontos; Ana, 50 pontos; Caio, 1 ponto.');
  P.marcar(p, 0, 'general', 55);
  assert.equal(P.falaFinal(p), 'Terminou empatado: Ana e Beto! Placar final: Ana, 55 pontos; Beto, 55 pontos; Caio, 1 ponto.');
  const zero = nova();
  encher(zero, 0); encher(zero, 1);
  assert.equal(P.falaFinal(zero), 'Terminou tudo no zero.');
});

test('a voz fala o nome do jeito ensinado, e a tela continua com o nome escrito', () => {
  const p = nova(['Elisangélica', 'Beto']);
  P.ensinarFala(p, 'Elisangélica', '  Elisan  gélica ');
  assert.ok(P.oQueEBom(p).startsWith('Elisan gélica, ainda é bom:'));
  encher(p, 0, 50); encher(p, 1, 0);
  assert.equal(P.frase(p), 'Elisangélica venceu por 50 pontos!');
  assert.equal(P.falaFinal(p), 'Elisan gélica venceu por 50 pontos! Placar final: Elisan gélica, 50 pontos; Beto, 0 pontos.');
  // Vale nas próximas partidas, mesmo se a pessoa ficar uma de fora.
  const semEla = P.novaPartida({ nomes: ['Beto', 'Caio'] }, P.completar(JSON.parse(JSON.stringify(p))));
  assert.equal(P.falado(P.novaPartida({ nomes: ['Elisangélica', 'Beto'] }, semEla), 'Elisangélica'), 'Elisan gélica');
  P.ensinarFala(p, 'Elisangélica', '');
  assert.equal(P.falado(p, 'Elisangélica'), 'Elisangélica');
  assert.deepEqual(P.completar({ ...nova(), falas: { Ana: 3, Beto: 'Bêto' } }).falas, { Beto: 'Bêto' });
  const { falas, ...antiga } = nova();
  assert.deepEqual(P.completar(antiga).falas, {});
});

test('a sugestão de fala separa antes da sílaba com acento', () => {
  assert.deepEqual(['Elisangélica', 'Angélica', 'Patrícia', 'Érica', 'Daniel'].map(P.sugerirFala), ['Elisan gélica', 'An gélica', 'Pa trícia', null, null]);
});

test('o que é bom chama pelo nome e traz tudo em aberto, começando do um', () => {
  const p = nova();
  assert.equal(P.oQueEBom(p), 'Ana, ainda é bom: o um, o dois, o três, o quatro, o cinco, o seis, Fula, Sequência, Quadra e General.');
  const c = nova(['Ana', 'Beto'], { cartela: 'completa' });
  assert.equal(P.oQueEBom(c), 'Ana, ainda é bom: o um, o dois, o três, o quatro, o cinco, o seis, Trinca, Quadra, Fula, sequência menor, sequência maior, General e Livre.');
});

test('o que é bom segue quem está na vez e tira o que já foi usado', () => {
  const p = nova();
  P.marcar(p, 0, 'general', 0);
  assert.equal(P.oQueEBom(p), 'Beto, ainda é bom: o um, o dois, o três, o quatro, o cinco, o seis, Fula, Sequência, Quadra e General.');
  P.marcar(p, 1, 'n1', 2);
  assert.equal(P.oQueEBom(p), 'Ana, ainda é bom: o um, o dois, o três, o quatro, o cinco, o seis, Fula, Sequência e Quadra.');
  P.casas(p).filter((c) => c.id !== 'fula').forEach((c) => { P.marcar(p, 0, c.id, 0); P.marcar(p, 1, c.id, 0); });
  assert.equal(P.oQueEBom(p), 'Ana, só falta: Fula.');
  P.marcar(p, 0, 'fula', 20); P.marcar(p, 1, 'fula', 0);
  assert.equal(P.oQueEBom(p), '');
});

test('o ouvido reconhece a pergunta e deixa passar a conversa da mesa', () => {
  for (const t of ['O que é bom?', 'o que e bom', 'Beto, o que que é bom pra mim', 'o que é que é bom', 'o que ainda é bom', 'o que tá bom', 'Que é bom?']) assert.ok(P.perguntou(t), t);
  for (const t of ['', 'acho que é bom', 'isso é bom', 'o que é bombeiro', 'o que é isso', 'ainda é bom: o um e o dois']) assert.ok(!P.perguntou(t), t);
});

test('são sempre de 2 a 4 jogadores', () => {
  assert.deepEqual(P.arrumarNomes(['Ana']), ['Ana', 'Jogador 2']);
  assert.equal(P.arrumarNomes(['a', 'b', 'c', 'd', 'e']).length, 4);
});

test('nomes vazios e repetidos são arrumados', () => {
  assert.deepEqual(P.arrumarNomes(['  Ana ', '', 'Ana', 'Ana']), ['Ana', 'Jogador 2', 'Ana 2', 'Ana 3']);
});

test('a partida guardada volta igual', () => {
  const p = nova(['Ana', 'Ana', 'Um nome comprido', 'Um nome comprido'], { cartela: 'completa', inicio: 1 });
  P.marcar(p, 0, 'trinca', 17);
  P.marcar(p, 1, 'fula', 0);
  P.marcar(p, 0, 'trinca', null);
  assert.deepEqual(P.completar(JSON.parse(JSON.stringify(p))), p);
});

test('dado estragado não derruba o placar', () => {
  for (const ruim of [null, 3, {}, { cartela: 'toString', jogadores: [{}] }, { cartela: 'classica', jogadores: [] }]) assert.equal(P.completar(ruim), null);
  const p = P.completar({ cartela: 'classica', boca: 'x', pontos: { fula: -4 }, inicio: 99, historico: [{ j: 9 }, null], jogadores: [null, { nome: 'Beto', marcas: { n1: 7, n2: 4, fula: '<b>' } }] });
  assert.equal(p.boca, 5);
  assert.equal(p.pontos.fula, 1);
  assert.deepEqual(p.historico, []);
  assert.deepEqual(p.jogadores[1].marcas, { n2: 4 });
});

test('todo arquivo do index.html leva o ?v= da versão do sw.js, para o celular não ficar na antiga', () => {
  const ler = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  const versao = ler('sw.js').match(/const VERSAO = (\d+);/)[1];
  const arquivos = [...ler('index.html').matchAll(/(?:src|href)="([^"]+\.(?:js|css|webmanifest)[^"]*)"/g)].map((m) => m[1]);
  assert.equal(arquivos.length, 8);
  for (const a of arquivos) {
    assert.ok(a.endsWith(`?v=${versao}`), a);
    assert.ok(ler('sw.js').includes(`'${a.split('?')[0]}'`), `${a} falta na lista do modo offline`);
  }
});
