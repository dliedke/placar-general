const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/idioma.js');
require('../js/regras.js');
require('../js/gracas.js');
require('../js/perguntas.js');
require('../js/estado.js');
require('../js/recordes.js');
require('../js/nuvem.js');
require('../js/vocabulario.js');
require('../js/ouvido-local.js');
const P = globalThis.Placar;

const nova = (nomes = ['Ana', 'Beto'], mais = {}) => P.novaPartida({ nomes, ...mais });
const pontosDe = (p, id) => P.opcoes(p, P.casa(p, id)).map((o) => o.pontos);
// A das duplas é a que se joga com dez dados. As outras com dez são de partida guardada antes dela.
const DUPLAS = { cartela: 'duplas', dados: 10 };
const MESAS = [...[5, 10].flatMap((dados) => ['classica', 'completa'].map((cartela) => ({ cartela, dados }))), DUPLAS];
const encher = (p, j, pontos = 0) => P.casas(p).forEach((c) => P.marcar(p, j, c.id, c.id === 'general' ? pontos : 0));

test('o balão de cada casa mostra dados que fazem mesmo a jogada', () => {
  for (const mesa of MESAS) {
    const p = nova(['Ana', 'Beto'], mesa);
    for (const c of P.casas(p)) {
      const { texto, dados: todos, contam } = P.explicar(p, c);
      const dados = todos.slice(0, 5); // com dez, só a casa que soma e a dupla mostram os outros cinco
      assert.equal(todos.length, c.tipo === 'soma' || c.dupla ? mesa.dados : 5, c.id);
      assert.ok(c.tipo !== 'soma' || texto.includes(` os ${mesa.dados === 10 ? 'dez' : 'cinco'} dados`), texto);
      assert.ok(dados.every((d) => d >= 1 && d <= 6), c.id);
      const iguais = [...new Set(dados)].map((d) => dados.filter((x) => x === d).length).sort((a, b) => b - a);
      const seguidos = (n) => dados.slice(0, n).every((d, i) => d === dados[0] + i);
      const vale = { trinca: iguais[0] === 3, quadra: iguais[0] === 4, fula: iguais.join() === '3,2', sequencia: seguidos(5), maior: seguidos(5), menor: seguidos(4) && !seguidos(5), general: iguais[0] === 5, livre: true };
      if (c.dupla) { // quantos de cada número, só nos que contam
        const vezes = [1, 2, 3, 4, 5, 6].map((f) => todos.slice(0, contam).filter((d) => d === f).length).filter(Boolean).sort((a, b) => b - a).join();
        vale[c.id] = c.id === 'sequenciaDupla' ? [dados, todos.slice(5)].every((x) => ['12345', '23456', '34561'].includes(x.join(''))) : vezes === { fulaDupla: '3,3,2,2', quadraDupla: '4,4', generalDuplo: '5,5' }[c.id];
      }
      if (c.tipo === 'numero') assert.deepEqual([dados.filter((d) => d === c.face).length, contam], [3, 3], c.id); else assert.ok(vale[c.id], c.id);
      const pontos = c.tipo === 'numero' ? 3 * c.face : c.tipo === 'soma' ? todos.reduce((s, d) => s + d) : P.valor(p, c);
      assert.ok(texto.includes(` ${pontos} pontos`), `${c.id}: ${texto}`);
      assert.equal(texto.includes('de mão'), c.tipo === 'fixa' && p.boca > 0, c.id);
    }
  }
});

test('cada cartela tem as casas certas e sem id repetido', () => {
  assert.equal(P.CARTELAS.classica.casas.length, 10);
  assert.equal(P.CARTELAS.completa.casas.length, 13);
  assert.equal(P.CARTELAS.duplas.casas.length, 14);
  for (const c of Object.values(P.CARTELAS)) assert.equal(new Set(c.casas.map((x) => x.id)).size, c.casas.length);
});

test('casa de número só aceita múltiplos da face', () => {
  const p = nova();
  assert.deepEqual(pontosDe(p, 'n4'), [4, 8, 12, 16, 20]);
  assert.equal(P.marcar(p, 0, 'n4', 10), false);
  assert.equal(P.marcar(p, 0, 'n4', 12), true);
  assert.equal(P.marcar(p, 0, 'n4', 12), false);
});

test('jogada de mão paga a mais e some quando o prêmio é zero', () => {
  assert.deepEqual(pontosDe(nova(), 'fula'), [20, 25]);
  assert.equal(P.opcoes(nova(), P.casa(nova(), 'fula'))[1].rotulo, 'De mão');
  assert.deepEqual(pontosDe(nova(['Ana'], { boca: 0 }), 'fula'), [20]);
  assert.deepEqual(pontosDe(nova(['Ana'], { cartela: 'completa' }), 'general'), [50]);
  assert.deepEqual(pontosDe(nova(['Ana'], { pontos: { general: 100 }, boca: 10 }), 'general'), [100, 110]);
});

test('casa de soma vai de 5 a 30', () => {
  const pontos = pontosDe(nova(['Ana'], { cartela: 'completa' }), 'trinca');
  assert.equal(pontos[0], 5);
  assert.equal(pontos.at(-1), 30);
});

test('com dez dados, as jogadas valem o normal, e as duplas, o dobro, também de mão', () => {
  const p = nova(['Ana', 'Beto'], DUPLAS);
  assert.deepEqual(['fula', 'sequencia', 'quadra', 'general'].map((id) => pontosDe(p, id)), [[20, 25], [30, 35], [40, 45], [50, 55]]);
  assert.deepEqual(['fulaDupla', 'sequenciaDupla', 'quadraDupla', 'generalDuplo'].map((id) => pontosDe(p, id)), [[40, 50], [60, 70], [80, 90], [100, 110]]);
  assert.equal(pontosDe(p, 'n6').at(-1), 60);
  assert.equal(P.marcar(p, 0, 'generalDuplo', 55), false);
  assert.equal(P.marcar(p, 0, 'generalDuplo', 110), true);
  assert.deepEqual(P.completar(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual(P.revanche(p).pontos, p.pontos);
  // Com dez dados a cartela é só essa, e ela não existe com cinco.
  assert.deepEqual([['5', 'classica'], ['5', 'completa'], ['5', 'duplas'], ['10', 'classica'], ['10', 'completa']].map(([n, c]) => P.cartelaPara(Number(n), c)), ['classica', 'completa', 'classica', 'duplas', 'duplas']);
  assert.equal(P.completar({ ...JSON.parse(JSON.stringify(p)), dados: 5 }).dados, 10);
});

test('na partida de dez dados de antes das duplas, tudo vale o dobro, e os números e as somas contam os dez', () => {
  const p = nova(['Ana', 'Beto'], { dados: 10 });
  assert.deepEqual(pontosDe(p, 'n6'), [6, 12, 18, 24, 30, 36, 42, 48, 54, 60]);
  assert.deepEqual(['fula', 'sequencia', 'quadra', 'general'].map((id) => pontosDe(p, id)), [[40, 50], [60, 70], [80, 90], [100, 110]]);
  assert.equal(P.marcar(p, 0, 'general', 50), false);
  assert.equal(P.marcar(p, 0, 'general', 110), true);
  const c = nova(['Ana', 'Beto'], { dados: 10, cartela: 'completa' });
  assert.deepEqual(['fula', 'menor', 'maior', 'general'].map((id) => pontosDe(c, id)), [[50], [60], [80], [100]]);
  assert.deepEqual([pontosDe(c, 'livre')[0], pontosDe(c, 'livre').at(-1)], [10, 60]);
  assert.equal(P.ajuda(c, P.casa(c, 'quadra')), 'Quatro iguais: some os dez dados');
  assert.equal(P.ajuda(nova(['Ana'], { cartela: 'completa' }), P.casa(c, 'quadra')), 'Quatro iguais: some os cinco dados');
});

test('a partida lembra com quantos dados se joga, e a guardada antes disso é de cinco', () => {
  const p = nova(['Ana', 'Beto'], { dados: 10 });
  P.marcar(p, 0, 'general', 110);
  const volta = (d) => P.completar(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(volta(p), p);
  // A próxima já é na cartela das duplas, com os pontos dela.
  const { cartela: outra, dados: dez, boca, pontos } = P.revanche(p);
  assert.deepEqual([outra, dez, boca, pontos.general, pontos.generalDuplo], ['duplas', 10, 5, 50, 100]);
  const { dados, ...velha } = nova();
  P.marcar(velha, 0, 'general', 55);
  assert.deepEqual([dados, volta(velha).dados, volta(velha).jogadores[0].marcas.general], [5, 5, 55]);
  for (const ruim of [7, 'dez', null, '__proto__']) assert.equal(volta({ ...p, dados: ruim }).dados, 5);
  // Na lista das anteriores também, senão os pontos em dobro seriam descartados.
  encher(p, 0, 110);
  encher(p, 1, 100);
  const lista = P.registrar([], p, 1000);
  assert.equal(lista[0].dados, 10);
  assert.deepEqual(P.completarPartidas(JSON.parse(JSON.stringify(lista))), lista);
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

test('dá para dizer de quem é a vez', () => {
  // No começo da rodada, a ordem da mesa passa a sair dessa pessoa.
  const p = nova(['Ana', 'Beto', 'Caio', 'Dora']);
  P.passarVez(p, 2);
  const ordem = [];
  for (let i = 0; i < 5; i++) { const j = P.vez(p); ordem.push(j); P.marcar(p, j, P.abertas(p, j)[0].id, 0); }
  assert.deepEqual(ordem, [2, 3, 0, 1, 2]);
  // No meio dela, a pessoa passa na frente, e quem ficou para trás joga em seguida.
  P.passarVez(p, 1);
  assert.equal(P.vez(p), 1);
  P.marcar(p, 3, 'n5', 5); // marca de outra pessoa não gasta a vez
  assert.equal(P.vez(p), 1);
  assert.equal(P.completar(JSON.parse(JSON.stringify(p))).vezDe, 1);
  P.marcar(p, 1, 'general', 50);
  assert.equal(P.vez(p), 0);
  // Desfazer devolve a vez, também depois de recarregar.
  const lida = P.completar(JSON.parse(JSON.stringify(p)));
  P.desfazer(lida);
  assert.equal(P.vez(lida), 1);
  // Escolher quem já ia jogar limpa a troca, e corrigir uma casa não conta como jogada.
  P.passarVez(p, 1);
  P.marcar(p, 1, 'general', 55);
  assert.equal(P.vez(p), 1);
  P.passarVez(p, 0);
  assert.equal(p.vezDe, null);
});

test('quem já preencheu tudo não recebe a vez, e vez estragada é descartada', () => {
  const p = nova(['Ana', 'Beto']);
  for (const c of P.casas(p)) P.marcar(p, 0, c.id, 0);
  P.passarVez(p, 0);
  assert.equal(P.vez(p), 1);
  P.passarVez(p, 7);
  assert.equal(P.vez(p), 1);
  for (const vezDe of ['length', '1', 9, -1, 0.5, {}, undefined]) assert.equal(P.completar({ ...JSON.parse(JSON.stringify(p)), vezDe }).vezDe, null, String(vezDe));
});

test('renomear no meio do jogo guarda pontos e vitórias', () => {
  const p = nova(['Ana', 'Beto', 'Caio']);
  P.marcar(p, 1, 'n4', 16);
  p.jogadores[1].vitorias = 2;
  P.renomear(p, 1, '  Beto   Silva ');
  assert.deepEqual(p.jogadores[1], { nome: 'Beto Silva', vitorias: 2, marcas: { n4: 16 } });
  assert.equal(P.entender(p, '12 no 3 pro Beto Silva').j, 1);
  assert.equal(P.revanche(p).jogadores[1].nome, 'Beto Silva');
  P.renomear(p, 1, '   ');
  assert.equal(p.jogadores[1].nome, 'Beto Silva');
  // Repetido ganha número, e o nome continua cabendo depois de recarregar.
  P.renomear(p, 0, 'Caio');
  assert.equal(p.jogadores[0].nome, 'Caio 2');
  P.renomear(p, 2, 'Elisangélica');
  P.renomear(p, 0, 'Elisangélica');
  const nomes = p.jogadores.map((j) => j.nome);
  assert.deepEqual(nomes, ['Elisangéli 2', 'Beto Silva', 'Elisangélica']);
  assert.deepEqual(P.completar(JSON.parse(JSON.stringify(p))).jogadores.map((j) => j.nome), nomes);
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
  assert.equal(P.falaFinal(p), 'Fim de jogo! Beto venceu por 5 pontos! Placar final: Beto, 55 pontos; Ana, 50 pontos; Caio, 1 ponto.');
  P.marcar(p, 0, 'general', 55);
  assert.equal(P.falaFinal(p), 'Fim de jogo! Terminou empatado: Ana e Beto! Placar final: Ana, 55 pontos; Beto, 55 pontos; Caio, 1 ponto.');
  const zero = nova();
  encher(zero, 0); encher(zero, 1);
  assert.equal(P.falaFinal(zero), 'Fim de jogo! Terminou tudo no zero.');
});

test('a voz fala o nome do jeito ensinado, e a tela continua com o nome escrito', () => {
  const p = nova(['Elisangélica', 'Beto']);
  P.ensinarFala(p, 'Elisangélica', '  Elisan  gélica ');
  assert.equal(P.responder(p, P.entender(p, 'quem é agora')).texto, 'Elisan gélica, é a sua vez.');
  encher(p, 0, 50); encher(p, 1, 0);
  assert.equal(P.frase(p), 'Elisangélica venceu por 50 pontos!');
  assert.equal(P.falaFinal(p), 'Fim de jogo! Elisan gélica venceu por 50 pontos! Placar final: Elisan gélica, 50 pontos; Beto, 0 pontos.');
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

test('o que é bom vai direto às casas, sem nome: tudo em aberto, tudo menos até três, e depois a lista começando do um', () => {
  const p = nova();
  const marcar = (...ids) => ids.forEach((id) => P.marcar(p, 0, id, 0));
  assert.equal(P.oQueEBom(p, 0), 'Faltam todos.');
  marcar('n2');
  assert.equal(P.oQueEBom(p, 0), 'Tudo menos o dois.');
  marcar('general');
  assert.equal(P.oQueEBom(p, 0), 'Tudo menos o dois e o general.');
  marcar('quadra');
  assert.equal(P.oQueEBom(p, 0), 'Tudo menos o dois, a quadra e o general.');
  marcar('n5');
  assert.equal(P.oQueEBom(p, 0), 'Um, três, quatro, seis, fula e sequência.');
  marcar('n1', 'n3', 'n4', 'n6', 'sequencia');
  assert.equal(P.oQueEBom(p, 0), 'Só a fula.');
  marcar('fula');
  assert.equal(P.oQueEBom(p, 0), 'Já marcou tudo.');
  const c = nova(['Ana', 'Beto'], { cartela: 'completa' });
  ['menor', 'trinca', 'livre'].forEach((id) => P.marcar(c, 0, id, 0));
  assert.equal(P.oQueEBom(c, 0), 'Tudo menos a trinca, a sequência menor e o livre.');
  P.marcar(c, 0, 'n1', 0);
  assert.equal(P.oQueEBom(c, 0), 'Dois, três, quatro, cinco, seis, quadra, fula, sequência maior e general.');
});

test('o que é bom segue quem está na vez, e fim de jogo não tem resposta', () => {
  const p = nova();
  P.marcar(p, 0, 'general', 50);
  assert.equal(P.oQueEBom(p), 'Faltam todos.');
  P.marcar(p, 1, 'n1', 2);
  assert.equal(P.oQueEBom(p), 'Tudo menos o general.');
  encher(p, 0, 50); encher(p, 1, 0);
  assert.equal(P.oQueEBom(p), '');
});

const TODAS = null;
const entendeu = (p, frases, j, casas) => { for (const t of frases) { const { tambem, ...pedido } = P.entender(p, t) ?? {}; assert.deepEqual(pedido, { j, casas }, t); } };

test('o ouvido entende os vários jeitos de pedir a lista', () => {
  entendeu(nova(), [
    'O que é bom?', 'o que e bom', 'Beto, o que que é bom pra mim', 'o que é que é bom', 'o que ainda é bom', 'o que tá bom', 'Que é bom?', 'oque é bom',
    'o que tem de bom', 'quais são bons', 'quais são os bons', 'quais que são bons', 'quais ainda são bons', 'qual é bom', 'qual que é bom', 'quais números são bons', 'quais jogos ainda são bons',
    'o que falta', 'não sei o que falta', 'o que que falta', 'o que ainda falta', 'o que falta pra mim', 'o que me falta', 'o que tá faltando', 'quais faltam', 'quais que faltam', 'que jogada falta',
    'falta o quê', 'tá faltando o quê', 'falta quais', 'o que sobrou', 'o que resta', 'quais sobraram', 'o que tá aberto', 'quais estão livres', 'quais casas estão abertas',
    'o que eu posso fazer', 'o que dá pra fazer', 'o que ainda dá', 'o que eu ainda tenho', 'o que eu posso marcar', 'o que serve', 'o que ainda vale', 'o que eu não fiz', 'o que eu preciso', 'o que eu preciso fazer',
    'é bom o quê', 'quais são as opções', 'fala os que são bons', 'me fala o que é bom',
    'o que está em aberto', 'o que tem em aberto', 'faltou o quê', 'o que mais falta', 'quais eu ainda não fiz', 'e aí, o que é bom', 'o que falta marcar',
  ], 0, TODAS);
});

test('o ouvido entende a pergunta por uma casa só', () => {
  const p = nova();
  entendeu(p, [
    '3 é bom?', 'três é bom', 'o três é bom', 'o 3 ainda é bom', 'o três tá bom', 'o três tá livre', 'é bom o três', 'ainda é bom o 3', 'falta o três', 'o três falta', 'tem o três',
    'posso marcar o três', 'dá pra fazer o três', 'o três ainda dá', 'o três serve', 'já foi o três', 'o três já foi', 'já marquei o três', 'o três não é bom', 'os três são bons',
    'ainda dá o três', 'dá o três', 'pode ser o três', 'o três eu já fiz', 'será que o três é bom', 'dá pra botar no três', 'e o três?', 'e o 3',
  ], 0, ['n3']);
  entendeu(p, [
    'general é bom?', 'o general é bom', 'General ainda é bom?', 'general tá bom', 'é bom general', 'é bom o general pra mim', 'falta general', 'tem general ainda', 'ainda tem general', 'posso fazer general',
    'dá pra fazer general', 'general ainda dá', 'general serve', 'general vale', 'general já foi', 'já fiz general', 'general tá aberto', 'cinco iguais é bom', 'ainda dá general', 'e o general?',
  ], 0, ['general']);
  entendeu(p, ['um é bom', '1 é bom', 'o um é bom', 'é bom o um'], 0, ['n1']);
  entendeu(p, ['fula é boa', 'a fula é bom', 'full é bom', 'Fulla é bom', 'full house é bom'], 0, ['fula']);
  entendeu(p, ['quadra é boa', 'a quadra ainda tá boa', 'quatro iguais é bom'], 0, ['quadra']);
  entendeu(p, ['sequência é bom', 'a sequência é boa', 'seguida é bom', 'sequência maior é boa'], 0, ['sequencia']);
  entendeu(p, ['o três e o general são bons', 'três ou general é bom'], 0, ['n3', 'general']);
});

test('na cartela completa, sequência são as duas, e trinca e livre existem', () => {
  const p = nova(['Ana', 'Beto'], { cartela: 'completa' });
  entendeu(p, ['sequência é boa'], 0, ['menor', 'maior']);
  entendeu(p, ['sequência menor é boa', 'a sequência pequena é boa'], 0, ['menor']);
  entendeu(p, ['a sequência maior já foi'], 0, ['maior']);
  entendeu(p, ['trinca é boa', 'três iguais é bom'], 0, ['trinca']);
  entendeu(p, ['livre é bom', 'o livre tá livre'], 0, ['livre']);
});

test('a pergunta pode ser sobre outra pessoa, e nome solto é só alguém sendo chamado', () => {
  const p = nova(['Ana', 'Beto', 'Zé Carlos', 'Jogador 4']);
  entendeu(p, ['o que falta pro Beto', 'o que é bom para o beto', 'o que o Beto pode fazer', 'o que falta do Beto'], 1, TODAS);
  entendeu(p, ['general é bom pro Beto', 'o Beto ainda tem general', 'é bom pro Beto o general'], 1, ['general']);
  entendeu(p, ['quais são bons pro Zé Carlos'], 2, TODAS);
  entendeu(p, ['o três é bom pro jogador 4', 'e o três pro jogador 4?'], 3, ['n3']);
  entendeu(p, ['Beto, o que é bom', 'Beto o três é bom'].slice(0, 1), 0, TODAS);
  entendeu(p, ['Beto o três é bom'], 0, ['n3']);
});

test('o ouvido deixa passar a conversa da mesa', () => {
  const p = nova(['Ana', 'Beto'], { cartela: 'completa' });
  for (const t of [
    '', 'acho que é bom', 'isso é bom', 'que bom', 'o que é bombeiro', 'o que é isso', 'ainda é bom: o um e o dois', 'qual é a boa', 'o que você fez', 'o que que tem',
    'três quatro cinco', 'deu três cincos', 'general', 'falta um ponto', 'faltam três pontos', 'tem três cincos', 'é bom um café',
    'vinte e três é bom', 'qualquer um serve', 'cada um é bom em alguma coisa', 'vocês dois são bons', 'general vale 50', 'ganhei por três', 'joga os três dados', 'um dois três já',
    'só falta general', 'a vez é do Beto', 'fulano é bom', 'preciso de um general',
    'é o três', 'é o general', 'e três', 'quem falta', 'tá bom', 'tá bom o jogo', 'marca no três', 'quase general', 'são três horas', 'me dá os dados',
  ]) assert.equal(P.entender(p, t), null, t);
});

test('a resposta diz se a casa é boa ou não, sem o nome da pessoa', () => {
  const p = nova();
  const diz = (t) => P.responder(p, P.entender(p, t)).texto;
  P.marcar(p, 0, 'general', 0);
  P.marcar(p, 1, 'n3', 9);
  P.marcar(p, 0, 'quadra', 40);
  P.marcar(p, 1, 'n1', 2);
  assert.equal(diz('3 é bom?'), 'O três é bom.');
  assert.equal(diz('general é bom?'), 'O general não é bom.');
  assert.equal(diz('a quadra é boa?'), 'A quadra não é boa.');
  assert.equal(diz('o três é bom pro Beto?'), 'O três não é bom.');
  assert.equal(diz('o um e o três são bons?'), 'O um e o três são bons.');
  assert.equal(diz('o três ou general é bom?'), 'O três é bom, mas o general não.');
  assert.equal(diz('a quadra e a fula são boas?'), 'A fula é boa, mas a quadra não.');
  assert.equal(diz('general e quadra são bons?'), 'O general e a quadra não são bons.');
  assert.equal(diz('trinca é boa?'), 'Trinca não existe nesta cartela.');
  assert.equal(diz('o que falta?'), 'Tudo menos a quadra e o general.');
  assert.equal(diz('o que falta pro Beto?'), 'Tudo menos o um e o três.');
  const r = P.responder(p, P.entender(p, 'o três ou general é bom'));
  assert.deepEqual([r.abertas.map((c) => c.id), r.usadas.map((c) => c.id)], [['n3'], ['general']]);
});

test('quem já marcou tudo não tem mais o que fazer', () => {
  const p = nova();
  encher(p, 0, 50);
  assert.equal(P.responder(p, P.entender(p, 'o que falta pra Ana')).texto, 'Já marcou tudo.');
  encher(p, 1, 0);
  assert.equal(P.entender(p, 'o que falta'), null);
});

test('se o microfone pegar a própria voz, a resposta não vira outra pergunta', () => {
  for (const mesa of [{ cartela: 'classica' }, { cartela: 'completa' }, DUPLAS]) {
    const p = nova(['Ana', 'Beto'], mesa);
    const ids = P.casas(p).map((c) => c.id);
    const conferir = () => {
      for (const casas of [null, ...ids.map((id) => [id]), ...ids.flatMap((a) => ids.map((b) => [a, b])).filter(([a, b]) => a !== b)]) {
        for (const j of [0, 1]) {
          const { texto } = P.responder(p, { j, casas });
          const palavras = texto.split(' ');
          for (const fim of palavras.map((_, i) => palavras.slice(i).join(' '))) { // não há nome na frente para proteger
            const ouvido = P.entender(p, fim);
            assert.ok(!ouvido || P.ehEco(ouvido, { j, casas }), `${texto} -> ${fim}`);
          }
        }
      }
    };
    conferir();
    // Vai marcando até sobrar uma casa, para passar por todas as formas da lista.
    ids.slice(0, -1).forEach((id) => { P.marcar(p, 0, id, 0); conferir(); });
  }
});

test('pergunta por outra casa logo depois da resposta não é eco', () => {
  const p = nova();
  const tres = P.entender(p, 'o três é bom');
  assert.ok(P.ehEco(P.entender(p, 'o três é bom pro Beto'), tres));
  assert.ok(!P.ehEco(P.entender(p, 'e o general?'), tres));
  assert.ok(!P.ehEco(P.entender(p, 'três ou general é bom'), tres));
  assert.ok(!P.ehEco(P.entender(p, 'o que falta'), tres));
  assert.ok(!P.ehEco(tres, P.entender(p, 'o que falta')));
  // "Tudo menos o um e o dois": o fim da lista é eco, mas não depois de outra pergunta nem sobre outra pessoa.
  assert.ok(P.ehEco(P.entender(p, 'e o dois'), P.entender(p, 'o que falta')));
  assert.ok(!P.ehEco(P.entender(p, 'e o dois pro Beto?'), P.entender(p, 'o que falta')));
  assert.ok(!P.ehEco(P.entender(p, 'e o dois?'), P.entender(p, 'quem tá ganhando')));
  assert.ok(!P.ehEco(tres, null));
});

test('o ouvido usa o trecho mais novo, as outras alternativas e a pergunta partida em dois', () => {
  const p = nova();
  assert.deepEqual(P.escutar(p, [['quatro quatro cinco'], ['general é bom']]), { j: 0, casas: ['general'] });
  assert.deepEqual(P.escutar(p, [['três é', 'três e bom']]), { j: 0, casas: ['n3'] });
  assert.deepEqual(P.escutar(p, [['general'], ['é bom']]), { j: 0, casas: ['general'] });
  assert.deepEqual(P.escutar(p, [['general é bom'], ['general é bom pro Beto']]), { j: 1, casas: ['general'] });
  assert.equal(P.escutar(p, [['joga aí'], ['três cincos']]), null);
  assert.equal(P.escutar(p, []), null);
});

// ---------- Marcar em voz alta ----------
const marcou = (p, frases, j, id, pontos) => { for (const t of frases) { const { comNome, dito, ...r } = P.entender(p, t) ?? {}; assert.deepEqual(r, { j, casas: null, marca: { id, pontos } }, t); } };
const recusou = (p, t, falada) => { const r = P.entender(p, t); return r?.marca?.erro && P.dizerMarca(p, r.j, r.marca, falada); };

test('marca pelos pontos e pela casa', () => {
  const p = nova();
  marcou(p, ['4 no 1', 'o 4 no 1', 'quatro no um', 'Quatro no um.', '4 num', 'marca 4 no 1', '4 pontos no 1'], 0, 'n1', 4);
  marcou(p, ['16 no 4', 'dezesseis no quatro', '16 nos quatro', '16 no quarto', 'bota 16 no 4', 'pode marcar 16 no 4', 'fiz dezesseis no quatro', 'deu 16 no 4', 'não, 16 no 4', '16 no 4 aí', 'placar, 16 no 4', 'vou botar 16 no 4', '16 em 4'], 0, 'n4', 16);
  marcou(p, ['24 no 6', 'vinte e quatro no seis'], 0, 'n6', 24);
  marcou(p, ['marca 1 no 1', 'marque um no um', 'bote 1 no 1', 'marque um num', 'Mark 1 no 1', 'que um num', 'que um no um'], 0, 'n1', 1);
  marcou(p, ['Mark a fula', 'marque a fula', 'bote a fula'], 0, 'fula', 20);
  // O celular perde o começo da palavra: "marque sequência" chegou "ar que sequência" quatro vezes seguidas.
  marcou(p, ['ar que fula', 'Ar que a fula', 'mar que fula', 'arque a fula', 'mar quer fula', 'arca a fula', 'ar cá fula', 'ark fula', 'parque a fula', 'Marte fula', 'ar fula', 'mar a fula', 'ota a fula', 'ote a fula', 'oloca a fula'], 0, 'fula', 20);
  marcou(p, ['ar que um no um', 'arque um no um', 'ar que um num'], 0, 'n1', 1);
  marcou(p, ['marque general', 'Mark General', 'marque o general', 'bote general', 'marque geral'], 0, 'general', 50);
  marcou(p, ['3 no 3', 'três no três'], 0, 'n3', 3);
  marcou(p, ['20 na fula', 'vinte na fula', 'vinte no full'], 0, 'fula', 20);
  marcou(p, ['55 no general', 'cinquenta e cinco no general'], 0, 'general', 55);
});

test('com dez dados, marca em voz alta até os 110 do general de mão', () => {
  const p = nova(['Ana', 'Beto'], { dados: 10 });
  marcou(p, ['36 no 6', 'trinta e seis no seis'], 0, 'n6', 36);
  marcou(p, ['60 no 6', 'sessenta no seis', 'no seis deu sessenta', 'marca dez seis no seis'].slice(0, 3), 0, 'n6', 60);
  marcou(p, ['marca sete cincos'], 0, 'n5', 35);
  marcou(p, ['100 no general', 'cem no general', 'sem no general', 'marca o general', 'deu general'], 0, 'general', 100);
  marcou(p, ['general de mão', '110 no general', 'cento e dez no general'], 0, 'general', 110);
  marcou(p, ['oitenta na quadra', 'marca a quadra'], 0, 'quadra', 80);
  assert.equal(P.entender(p, '50 no general').marca.erro, 'impossivel');
  assert.deepEqual([60, 71, 99, 100, 110].map(P.porExtenso), ['sessenta', 'setenta e um', 'noventa e nove', 'cem', 'cento e dez']);
});

test('com dez dados, marca e pergunta pelas duplas em voz alta', () => {
  const p = nova(['Ana', 'Beto'], DUPLAS);
  const marca = (t) => P.entender(p, t)?.marca;
  for (const [t, id, pontos] of [
    ['marca a fula dupla', 'fulaDupla', 40], ['fula dupla de mão', 'fulaDupla', 50], ['fula de mão dupla', 'fulaDupla', 50], ['Marca a full dupla', 'fulaDupla', 40], ['deu duas fulas', 'fulaDupla', 40],
    ['marca a pula dupla', 'fulaDupla', 40], ['quarenta na fula dupla', 'fulaDupla', 40], ['marca a sequência dupla', 'sequenciaDupla', 60], ['saiu 2 sequências', 'sequenciaDupla', 60], ['marca dupla de quadra', 'quadraDupla', 80],
    ['marca o quadro duplo', 'quadraDupla', 80], ['duas quadras de mão', 'quadraDupla', 90], ['deu general duplo', 'generalDuplo', 100], ['marca dois generais', 'generalDuplo', 100], ['marca 2 general', 'generalDuplo', 100],
    ['general duplo de mão', 'generalDuplo', 110], ['100 no general duplo', 'generalDuplo', 100], ['risca o general duplo', 'generalDuplo', 0], ['pau na quadra dupla', 'quadraDupla', 0], ['zero na sequência dupla', 'sequenciaDupla', 0],
    // Os pontos dizem que é a dupla.
    ['oitenta na quadra', 'quadraDupla', 80], ['110 no general', 'generalDuplo', 110], ['quarenta na fula', 'fulaDupla', 40], ['sessenta na sequência', 'sequenciaDupla', 60],
    // Sem dizer "dupla", é a normal.
    ['marca a fula', 'fula', 20], ['fula de mão', 'fula', 25], ['quarenta na quadra', 'quadra', 40], ['cinquenta no general', 'general', 50], ['general de mão', 'general', 55], ['risca o general', 'general', 0],
    ['dezesseis no quatro', 'n4', 16], ['dois no um', 'n1', 2],
  ]) assert.deepEqual(marca(t), { id, pontos }, t);
  assert.equal(marca('sessenta na quadra').erro, 'impossivel');
  assert.equal(P.entender(p, 'marca a fula dupla pro Beto').j, 1);
  assert.equal(P.entender(p, 'marca a fula dupla').dito, 'fula dupla');
  assert.equal(P.entender(p, 'oitenta na quadra').dito, '80 na quadra dupla');
  assert.equal(P.entender(p, 'sequência dupla de mão').dito, 'sequência dupla de mão');
  for (const [t, id] of [['fula dupla é boa', 'fulaDupla'], ['é bom a quadra dupla', 'quadraDupla'], ['general duplo ainda dá', 'generalDuplo'], ['posso marcar o general duplo', 'generalDuplo'], ['e a sequência dupla?', 'sequenciaDupla'], ['é boa a sequência dupla', 'sequenciaDupla'], ['a fula é boa', 'fula']]) {
    assert.deepEqual(P.entender(p, t)?.casas, [id], t);
  }
  // Conversa da mesa, e o nome sozinho.
  for (const t of ['general duplo', 'quase general duplo', 'falta uma fula pra dupla', 'eu queria duas quadras', 'essa dupla joga bem', 'vocês dois general', 'se sair dois generais eu ganho', 'já fiz duas fulas hoje']) assert.equal(P.entender(p, t, false), null, t);
  assert.equal(P.faltouDizer(p, 'general duplo'), 'Ouvi só "General duplo". Diga "marca" ou "risca" antes.');
  assert.equal(P.faltouDizer(p, 'duas sequências'), 'Ouvi só "Sequência dupla". Diga "marca" ou "risca" antes.');
  // Apaga e responde pela casa certa.
  P.marcar(p, 0, 'fulaDupla', 40);
  assert.deepEqual(P.entender(p, 'apaga a fula dupla'), { j: 0, casas: null, marca: { id: 'fulaDupla', pontos: null }, dito: 'apaguei a fula dupla' });
  assert.equal(P.responder(p, P.entender(p, 'a fula dupla é boa pra Ana')).texto, 'A fula dupla não é boa.');
  assert.equal(P.responder(p, P.entender(p, 'a fula é boa pra Ana')).texto, 'A fula é boa.');
  // Com cinco dados não há duplas, e "duas quadras" continua sendo conversa.
  const cinco = nova();
  assert.equal(P.dizerMarca(cinco, 0, P.entender(cinco, 'marca a sequência dupla').marca), 'Sequência dupla não existe nesta cartela.');
  assert.equal(P.responder(cinco, P.entender(cinco, 'a fula dupla é boa')).texto, 'Fula dupla não existe nesta cartela.');
  for (const t of ['deu duas quadras', 'saiu dois generais']) assert.equal(P.entender(cinco, t), null, t);
});

test('marca a jogada de mão, a normal e a riscada', () => {
  const p = nova();
  marcou(p, ['fula de mão', 'Fula de mão!', 'a fula de mão', 'marca fula de mão', 'fiz uma fula de mão', 'full de mão', 'fula demão', 'fula na mão', 'fula de boca', 'fula de primeira'], 0, 'fula', 25);
  marcou(p, ['sequência de mão', 'seguida de mão'], 0, 'sequencia', 35);
  marcou(p, ['quadra de mão', 'quatro iguais de mão'], 0, 'quadra', 45);
  marcou(p, ['general de mão', 'deu general de mão'], 0, 'general', 55);
  marcou(p, ['marca a fula', 'marca fula', 'bota fula aí', 'então marca uma fula'], 0, 'fula', 20);
  marcou(p, ['risca o general', 'zero no general', 'riscar general', 'vou riscar o general', '0 no general'], 0, 'general', 0);
  marcou(p, ['risca o 1', 'zero no um'], 0, 'n1', 0);
  // Sem prêmio de mão na cartela, vale o ponto normal.
  marcou(nova(['Ana', 'Beto'], { cartela: 'completa' }), ['fula de mão'], 0, 'fula', 25);
});

test('marca para quem está na vez ou para quem a pessoa disser', () => {
  const p = nova(['Ana', 'Beto', 'Jogador 3']);
  marcou(p, ['16 no 4 pro Beto', 'Beto, 16 no 4', '16 no 4, Beto', 'o Beto fez 16 no 4'], 1, 'n4', 16);
  marcou(p, ['fula de mão do Beto', 'risca a fula do Beto'].slice(0, 1), 1, 'fula', 25);
  marcou(p, ['16 no 4 pro jogador 3', 'jogador 3 16 no 4'], 2, 'n4', 16);
  P.marcar(p, 0, 'n1', 1);
  marcou(p, ['16 no 4'], 1, 'n4', 16);
});

test('na cartela completa marca a soma dos dados, e a sequência sai pelos pontos', () => {
  const p = nova(['Ana', 'Beto'], { cartela: 'completa' });
  marcou(p, ['22 na trinca', 'vinte e dois na trinca'], 0, 'trinca', 22);
  marcou(p, ['17 na quadra'], 0, 'quadra', 17);
  marcou(p, ['25 no livre', '25 na livre'], 0, 'livre', 25);
  marcou(p, ['30 na sequência', 'sequência menor de mão', 'marca a sequência menor'], 0, 'menor', 30);
  marcou(p, ['40 na sequência', 'marca a sequência maior'], 0, 'maior', 40);
  assert.equal(recusou(p, 'marca a sequência'), 'Ana, diga qual: a sequência menor ou a sequência maior.');
  assert.equal(recusou(p, 'marca a quadra'), 'Ana, na quadra diga também os pontos.');
});

test('entende os muitos jeitos de mandar marcar e riscar', () => {
  const p = nova();
  const marcaTudo = (lista, id, pontos) => marcou(p, lista.split('|'), 0, id, pontos);
  marcaTudo('riscar o 3|risque o 3|risca 3|risca aí o três|risca o três aí|risca pra mim o três|risca o número três|risca a casa do três|risca no três|risquei o três|eu risquei o três|um risco no três|bota um risco no três|quero riscar o três|vou ter que riscar o três|pode riscar o três|pode riscar aí o três|não deu nada, risca o três|três riscado|o três riscado|deixa riscado o três|corta o três|zera o três|zero no três|zero pro três|marca 0 no 3', 'n3', 0);
  // O que o celular escreve no lugar de "risca".
  marcaTudo('risca hum|risca o uno|risco um|risca 1', 'n1', 0);
  marcaTudo('risco o três|arrisca o três|frisca o três|pisca o três|isca o três|risk o três', 'n3', 0);
  marcaTudo('risca general|risca o geral|eu vou riscar o general então|que droga, risca o general|nossa senhora, risca o general', 'general', 0);
  marcaTudo('16 do 4|16 ao 4|16 pro 4|16 para o 4|marca aí 16 no 4|marca pra mim 16 no 4|marca 16 pra mim no 4|quero marcar 16 no 4|vou fazer 16 no 4|consegui 16 no 4|saiu 16 no 4|no 4 16|no 4 marca 16|no 4 deu 16|no quatro dezesseis pontos|marca no 4 16|16 na casa do 4|16 no número 4|marca quatro quatros|dezesseis nos quatros', 'n4', 16);
  marcaTudo('vai lá, 16 no 4, agora é você|joguei e deu 16 no 4|16 no 4, agora é a tua vez|tá bom, 16 no 4|16 no 4, passa os dados', 'n4', 16);
  marcaTudo('16 no 4, não, 12 no 4|espera, não, 12 no 4', 'n4', 12);
  marcaTudo('pula de mão|fura de mão|fula de mau|fula de irmão|fula de limão|fula da mão|fula na primeira|de mão fula|marca fula de mão pra mim|olha só, fula de mão, gente|25 na fula', 'fula', 25);
  marcaTudo('marca pra mim a fula|marca a fula pra mim|quero marcar a fula|vou marcar fula|pode marcar a fula|pode botar a fula|fiz fula|fiz uma fula|deu fula|saiu fula|tirei fula|fula normal|fula sem ser de mão|fula 20|fula vinte pontos', 'fula', 20);
  marcaTudo('quadro de mão|quatro de mão', 'quadra', 45);
  marcaTudo('geral de mão|general de mamão|marca um general de mão', 'general', 55);
  marcaTudo('fiz general|tirei general|general cinquenta|marca general de seis', 'general', 50);
  marcaTudo('frequência de mão|marca sequência de irmão|marca a sequência de irmão', 'sequencia', 35);
  marcou(p, ['risca a fula do Beto', 'risca a fula pro Beto', 'Beto, risca a fula'], 1, 'fula', 0);
});

test('o que não dá para marcar é recusado, na tela e em voz alta, e casa preenchida não troca', () => {
  const p = nova();
  P.ensinarFala(p, 'Ana', 'Âna');
  P.marcar(p, 0, 'fula', 20);
  P.marcar(p, 0, 'n4', 12);
  P.marcar(p, 1, 'n1', 1);
  P.marcar(p, 1, 'n2', 2);
  assert.equal(recusou(p, '8 no 3'), 'Ana, não posso marcar 8 no três.');
  assert.equal(recusou(p, '8 no 3', true), 'Âna, não posso marcar 8 no três.');
  assert.equal(recusou(p, '8 no 3 pro Beto'), 'Beto, não posso marcar 8 no três.');
  assert.equal(recusou(p, '99 no general'), 'Ana, não posso marcar 99 no general.');
  assert.equal(recusou(p, 'fula de mão'), 'Ana, não posso marcar 25 na fula. Essa já foi.');
  assert.equal(recusou(p, '16 no 4'), 'Ana, não posso marcar 16 no quatro. Essa já foi.');
  assert.equal(recusou(p, 'risca a fula'), 'Ana, não posso riscar a fula. Essa já foi.');
  assert.equal(recusou(p, '20 na trinca'), 'Trinca não existe nesta cartela.');
  assert.equal(P.dizerMarca(p, 0, { id: 'n3', pontos: 9 }), 'Ana: 9 no três');
  assert.equal(P.dizerMarca(p, 1, { id: 'fula', pontos: 0 }), 'Beto: riscou a fula');
  // No meio de conversa, o que não dá para marcar não é ordem.
  assert.equal(P.entender(p, 'ela chegou e tinha 8 no 3'), null);
  assert.equal(P.entender(p, 'olha lá em casa 8 no 3 gente'), null);
});

test('"pau no três" risca, em qualquer casa', () => {
  const p = nova();
  const risca = (lista, id) => marcou(p, lista.split('|'), 0, id, 0);
  risca('pau no um|pau no 1|pau num|bota pau no 1|mete pau no um|mete o pau no um|dá pau no um|bota um pau no um|pal no um|pão no 1|bota um X no um', 'n1');
  risca('pau no três|bota pau no 3|pau pro três|vai pau no três|nada no três|não deu nada no três|bota um zero no três', 'n3');
  risca('pau na fula|mete um pau na fula|xis na fula', 'fula');
  risca('pau no general|bota um pau no general', 'general');
  for (const casa of P.casas(p)) risca(`pau n${P.comArtigo(casa)}`, casa.id);
  for (const x of ['pau', 'que pau', 'pau no gato', 'pão com queijo', 'quem deu pau no três', 'quem deu pau no', 'quase deu pau no três', 'não tem nada no três', 'mete aí']) assert.ok(!P.entender(p, x)?.marca, x);
});

test('apaga a marca de quem disserem, de quem acabou de marcar ou de quem está na vez', () => {
  const p = nova(['Magda', 'Dani', 'Edelmar']);
  for (const [j, id, n] of [[0, 'n1', 1], [1, 'fula', 20], [2, 'general', 0], [0, 'fula', 25], [1, 'n4', 16]]) P.marcar(p, j, id, n);
  const apaga = (lista, j, id) => marcou(p, lista.split('|'), j, id, null);
  apaga('apaga o 4|apaga 4|apagar o quatro|apague o quatro|limpa o 4|desmarca o 4|cancela o 4|desfaz o 4|a paga o 4|paga o quatro|pode apagar o 4|apaga aí o 4|apaga o 16 do 4|errei, apaga o 4|Dani, apaga o 4|apaga o 4 da Dani', 1, 'n4');
  apaga('apaga full|apaga a fula|apaga fula|apaga a pula|apaga a fula da Magda', 0, 'fula'); // a última fula foi dela
  apaga('apaga a fula da Dani|Dani, apaga full', 1, 'fula');
  apaga('apaga o general|apaga o risco do general', 2, 'general'); // é quem está na vez
  apaga('apaga o um|apaga 1', 0, 'n1');
  assert.deepEqual(P.entender(p, 'apaga o').marca, { id: 'n1', pontos: null, duvida: true });
  assert.equal(recusou(p, 'apaga o 3'), 'Edelmar, o três já está vazio.');
  assert.equal(recusou(p, 'apaga a quadra da Dani'), 'Dani, a quadra já está vazia.');
  assert.equal(P.dizerMarca(p, 1, { id: 'n4', pontos: null }), 'Dani: apagou o quatro');
  for (const x of ['apaga', 'apaga a luz', 'apaga isso', 'apagou', 'apaga tudo', 'não apaga o 4', 'já apagou o 4', 'quem apagou o 4', 'posso apagar o 4', 'limpa a mesa', 'quem paga a pizza', 'cancela']) assert.ok(!P.entender(p, x)?.marca, x);
  assert.match(P.faltouDizer(p, 'apaga'), /Diga também a casa/);
  // Apagou: a vez volta para a pessoa, e Desfazer traz a marca de volta.
  P.marcar(p, 1, 'n4', null);
  assert.equal(P.vez(p), 1);
  P.desfazer(p);
  assert.equal(p.jogadores[1].marcas.n4, 16);
  // Com as duas sequências cheias, vale a que acabou de entrar.
  const c = nova(['Ana', 'Beto'], { cartela: 'completa' });
  P.marcar(c, 0, 'menor', 30);
  assert.equal(P.entender(c, 'apaga a sequência').marca.id, 'menor');
  P.marcar(c, 0, 'maior', 40);
  assert.equal(P.entender(c, 'apaga a sequência').marca.id, 'maior');
  P.marcar(c, 0, 'n1', 1);
  assert.equal(P.entender(c, 'apaga a sequência da Ana').marca.erro, 'qual');
});

test('antes só da casa, palavra que soa como "pau no" ou "risca" vale como ela', () => {
  const p = nova();
  const risca = (lista, id) => marcou(p, lista.split('|'), 0, id, 0);
  risca('Paulo um|palmo 1|Paulo 1|Paulo no um|Paul um|plano um|bota Paulo um|palno 1|rica um|disco um|rosca o um|riso um|Francisco 1', 'n1');
  risca('Paulo três|palmo 3|Paulo três aí|rica o três', 'n3');
  risca('Paula fula|palma fula|Paula pula', 'fula');
  risca('Paulo general|palmo geral', 'general');
  assert.deepEqual(P.escutar(p, [[' Paulo um'], [' palmo 1']])?.marca, { id: 'n1', pontos: 0 });
  for (const x of ['Paulo', 'o Paulo', 'chama o Paulo', 'é a vez do Paulo', 'o Paulo fez três', 'Paulo três quatro cinco', 'esse é o plano', 'bate palma', 'o disco três', 'que rico', 'mais um', 'só um', 'busca um', 'para um', 'esse dois']) assert.ok(!P.entender(p, x)?.marca, x);
  // Com um Paulo na mesa, o nome é dele.
  const comPaulo = nova(['Ana', 'Paulo']);
  assert.ok(!P.entender(comPaulo, 'Paulo três')?.marca);
  marcou(comPaulo, ['Paulo, 16 no 4'], 1, 'n4', 16);
});

test('o "um" que o celular engole: vale a ordem cortada, se nada mais completo apareceu', () => {
  const p = nova();
  const marca = (...trechos) => P.escutar(p, trechos)?.marca;
  for (const x of ['zero no um', '0 no 1', 'zero num', '0 1', '01', 'zero um', '0 a 1', 'risca o um', 'risca ou um', 'risca hum']) assert.deepEqual(marca([x]), { id: 'n1', pontos: 0 }, x);
  for (const x of ['risco', 'Riscou', 'risca', 'risca o', 'risca ou', 'riscão', 'riscaum', 'riscam', 'vou risca o', 'zero no', 'zero nu', '0 no', 'pau no', 'bota pau no', 'risco pro Ana']) assert.deepEqual(marca([x]), { id: 'n1', pontos: 0, duvida: true }, x);
  for (const x of ['quatro no', '4 no', 'bota 4 no', 'quatro pontos no']) assert.deepEqual(marca([x]), { id: 'n1', pontos: 4, duvida: true }, x);
  for (const x of ['marque um', 'marca um', 'bote um', 'Mark 1', 'coloque um', 'marque um ponto', 'marque 1 1', 'marque um no', 'Mark 1 no', 'marca o num', 'marque o num', 'bota o no um', 'placar, marca o num', 'o num', 'marca o ponto no um']) assert.deepEqual(marca([x]), { id: 'n1', pontos: 1, duvida: true }, x);
  assert.deepEqual(marca(['bote três no']), { id: 'n1', pontos: 3, duvida: true });
  // A ordem completa ganha, na outra alternativa ou no trecho seguinte.
  assert.deepEqual(marca(['marque um'], ['no um']), { id: 'n1', pontos: 1 });
  assert.deepEqual(marca(['marca o num', 'marca quatro num']), { id: 'n1', pontos: 4 });
  assert.deepEqual(marca(['marca o num'], ['marca dois num']), { id: 'n1', pontos: 2 });
  assert.deepEqual(marca(['risco', 'risca o três']), { id: 'n3', pontos: 0 });
  assert.deepEqual(marca(['risco'], ['três']), { id: 'n3', pontos: 0 });
  assert.deepEqual(marca(['quatro no'], ['dois']), { id: 'n2', pontos: 4 });
  assert.deepEqual(marca(['quatro no'], ['']), { id: 'n1', pontos: 4, duvida: true });
  assert.equal(marca(['quatro no'], ['copo de água']), undefined); // era conversa
  for (const x of ['o risco', 'que risco', 'corro risco', 'um risco', 'risca aí', 'pode riscar', 'arrisca', 'dezesseis no', 'seis no', 'tem dois no', 'no um', 'risca o quatro ou o cinco', 'zero a zero']) assert.equal(marca([x]), undefined, x);
  P.marcar(p, 0, 'n1', 1);
  P.marcar(p, 1, 'n1', 1);
  assert.equal(marca(['risco']), undefined); // o um já foi: era outra casa
});

test('só metade da ordem não marca, mas o app sabe dizer o que faltou', () => {
  const p = nova();
  for (const t of ['o general', 'General!']) assert.match(P.faltouDizer(p, t), /Ouvi só "General"/);
  P.marcar(p, 0, 'n1', 1);
  assert.match(P.faltouDizer(p, 'risca'), /Ouvi só "risca". Diga também a casa/);
  for (const t of ['', undefined, 'general é bom', 'dezesseis', 'risca o general', 'oi gente', 'trinca', 'corta', 'pisca']) assert.equal(P.faltouDizer(p, t), null, t);
});

test('entre o que o microfone acha que ouviu, vale a marca possível, e a mais nova', () => {
  const p = nova();
  const marca = (...trechos) => P.escutar(p, trechos)?.marca;
  assert.deepEqual(marca(['seis no quatro', 'dezesseis no quatro']), { id: 'n4', pontos: 16 });
  assert.deepEqual(marca(['dezesseis'], ['no quatro']), { id: 'n4', pontos: 16 });
  assert.deepEqual(marca(['dezesseis no quatro'], ['não, doze no quatro']), { id: 'n4', pontos: 12 });
  assert.equal(marca(['seis no quatro']).erro, 'impossivel');
});

test('a mesma casa logo em seguida, com outros pontos, é correção, e com os mesmos é a próxima pessoa', () => {
  const ultima = { j: 0, id: 'n4', pontos: 16, quando: 1000 };
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 12 }, ultima, 5000), true);
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 0 }, ultima, 5000), true);
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 16 }, ultima, 5000), false); // fez igual
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 12 }, ultima, 20000), false);
  assert.equal(P.ehCorrecao({ id: 'n3', pontos: 9 }, ultima, 5000), false);
  // A próxima já preencheu essa casa: quem fala ainda é a mesma pessoa.
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 16, erro: 'cheia' }, ultima, 5000), true);
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 12, erro: 'cheia' }, ultima, 5000), true);
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 5, erro: 'impossivel' }, ultima, 5000), false);
  assert.equal(P.ehCorrecao({ id: 'n4', pontos: 16 }, null, 5000), false);
});

test('duas pessoas seguidas fazem a mesma jogada, e nenhuma é eco da voz', () => {
  for (const mesa of MESAS) {
    for (const t of ['5 no 5', 'cinco no cinco', 'marca um no um', 'marca um', 'marca a fula', 'fula de mão', 'risca o general', 'pau no um', 'no cinco, 5', 'marca o num']) {
      const p = nova(['Ana', 'Beto'], mesa);
      const primeira = P.entender(p, t);
      if (primeira.marca.erro) continue; // nem toda cartela tem de mão
      const ultima = { j: primeira.j, id: primeira.marca.id, pontos: primeira.marca.pontos, quando: 0 };
      P.marcar(p, primeira.j, primeira.marca.id, primeira.marca.pontos);
      const segunda = P.entender(p, t);
      assert.equal(segunda.j, 1, t);
      assert.ok(!P.ehEco(segunda, primeira), t);
      assert.ok(!P.ehCorrecao(segunda.marca, ultima, 1000), t);
    }
  }
  const p = nova();
  const ana = P.entender(p, 'Ana, 5 no 5');
  assert.ok(!P.ehEco(P.entender(p, 'Beto, 5 no 5'), ana)); // a voz não disse "Beto"
  assert.ok(P.ehEco(P.entender(p, '5 no 5'), ana)); // o fim de "Ana, 5 no cinco"
  // "Quatro no um" termina com o som de "o num".
  assert.ok(P.ehEco(P.entender(p, 'o num'), P.entender(p, '4 no 1')));
  // Recusada, a mesma ordem continua sendo eco, para o "não posso" não entrar em laço.
  const recusada = P.entender(p, '8 no 3');
  assert.ok(P.ehEco(P.entender(p, '8 no 3'), recusada));
  P.marcar(p, 0, 'n3', 9);
  const cheia = P.entender(p, 'Ana, 9 no 3');
  assert.equal(cheia.marca.erro, 'cheia');
  assert.ok(P.ehEco(P.entender(p, 'Ana, 9 no 3'), cheia));
});

test('conversa sobre os pontos não marca nada', () => {
  for (const cartela of ['classica', 'completa']) {
    const p = nova(['Ana', 'Beto'], { cartela });
    for (const t of [
      'general', 'fula', 'a fula', 'quase general de mão', 'general de mão vale quanto', 'ia ser fula de mão', 'marca aí', 'marque aí', 'bote aí', 'que um', 'que dezesseis', 'só mais um', 'deu um', 'pode um', 'por um', 'marque um dado', 'que jogada no três', 'marca no três', 'marca três', 'marca num', 'num', 'o três', 'marca o três', 'marca o no três', 'quem marca o num', 'não marca o num', 'não marca a fula',
      'não risca o general', 'não bota 16 no 4', 'queria 16 no 4', 'quero 16 no 4', 'se eu fizer 16 no 4 eu ganho', '16 no 4 é bom', 'ele tinha 16 no 4', 'faltam 4 no 1',
      'dezesseis', 'no quatro', 'dois a um', 'três a zero', 'são quatro e dez', 'um no outro', 'três no copo', 'risca isso', 'quem riscou o general',
      'trinca de seis', 'quadra de quatro', 'mão', 'de mão', 'vou arriscar o general', 'arrisco no três', 'vou na fula', 'vou de general', 'quero general', 'quero a fula',
      'três quatro cinco', 'um dois três', 'dois dados no chão', 'me dá um dado', 'vinte e três', 'o general', 'a quadra', 'cinco e seis', 'falta a fula', 'tenho 16 no 4',
      'já risquei o general', 'já fiz general', 'posso riscar o general', 'posso marcar a fula', 'dá pra riscar o general', 'será que eu risco o general',
      'acho que vou riscar o general', 'melhor riscar o general', 'se eu riscar o general', 'nunca fiz general de mão', 'ontem fiz general de mão', 'imagina general de mão',
      'precisa de 16 no 4', 'tenta 16 no 4', 'a Ana já fez 16 no 4', 'joga os três dados', 'deu três cincos', 'tem três cincos', 'tirei dois cincos', 'deu quatro dois e um',
      'falta um ponto', 'ganhei por três', 'são três horas', 'coloca os dados no copo', 'bota a mesa', 'marca a hora', 'marca um dez', 'corta o bolo', 'passa o três',
      'zera o jogo', 'o disco', 'três discos', 'um risco', 'que risco', 'passa os dados', 'uns dois', 'deixa pra lá', 'vai no quatro', 'vou no três', 'general de seis',
      'dois general',
      'ar que', 'que sequência', 'que fula', 'ah que sequência', 'vamos no parque', 'vamos pro bar', 'abre o bar que eu quero', 'liga o ar', 'liga o ar que tá quente', 'ar que calor', 'fecha a arca', 'o mar que eu vi', 'que arte', 'vai jogar que é tua vez',
    ]) assert.ok(!P.entender(p, t)?.marca, t);
    entendeu(p, ['posso riscar o general', 'posso marcar o general', 'dá pra marcar general'], 0, ['general']);
    entendeu(p, ['dá pro Beto marcar o general', 'dá pro Beto fazer general'], 1, ['general']);
  }
});

test('a voz confirma do jeito que a pessoa falou', () => {
  const p = nova();
  P.ensinarFala(p, 'Beto', 'Bêto');
  const confirma = (frases, dito) => { for (const t of frases.split('|')) assert.equal(P.confirmar(P.entender(p, t)), `${dito}.`, t); };
  confirma('bote 3 no 1|bota 3 no 1|3 no 1|três no um|bote 3 pontos no 1', '3 no um');
  confirma('16 no 4|vai lá, dezesseis no quatro, agora é você', '16 no quatro');
  confirma('no quatro deu dezesseis|no 4, 16', 'no quatro, 16');
  confirma('20 na fula', '20 na fula');
  confirma('na fula deu 20', 'na fula, 20');
  confirma('fula de mão|a pula de mão', 'fula de mão');
  confirma('marca a fula|deu fula|bote a fula', 'fula');
  confirma('risca o general|pode riscar o general', 'risquei o general');
  confirma('risca o|risco', 'risquei o um');
  confirma('pau no três|Paulo três|bota um pau no três', 'pau no três');
  confirma('pau no', 'pau no um');
  confirma('xis no três', 'xis no três');
  confirma('zero no um|zero um|zero no', 'zero no um');
  // O nome só entra se a pessoa disse, e com a voz que ensinaram.
  confirma('16 no 4 pro Beto', '16 no quatro pro Bêto');
  confirma('risca a fula do Beto', 'risquei a fula do Bêto');
  confirma('Beto, 16 no 4|o Beto 16 no 4', 'Bêto, 16 no quatro');
  P.marcar(p, 0, 'n4', 16);
  confirma('apaga o 4', 'apaguei o quatro');
  confirma('apaga o 4 da Ana', 'apaguei o quatro da Ana');
  confirma('Ana, 12 no 4', 'Ana, 12 no quatro'); // casa cheia: pode ser correção
  assert.equal(P.entender(p, '8 no 3').dito, undefined);
  // Na Completa, a sequência que marcou.
  assert.equal(P.confirmar(P.entender(nova(['Ana', 'Beto'], { cartela: 'completa' }), '30 na sequência')), '30 na sequência menor.');
});

test('a marca escolhida depois da câmera é confirmada como a de quem falou', () => {
  const p = nova();
  const diz = (id, pontos, mao, partida = p) => P.confirmar(P.pedidoDoToque(partida, 0, { id, pontos }, mao));
  assert.equal(diz('n3', 9), '9 no três.');
  assert.equal(diz('n1', 0), 'risquei o um.');
  assert.equal(diz('fula', 20), 'fula.');
  assert.equal(diz('fula', 25, true), 'fula de mão.');
  assert.equal(diz('general', 0), 'risquei o general.');
  const completa = nova(['Ana', 'Beto'], { cartela: 'completa' });
  assert.equal(diz('trinca', 17, false, completa), '17 na trinca.');
  assert.equal(diz('menor', 30, false, completa), 'sequência menor.');
});

test('o que a voz diz ao confirmar ou recusar não vira outra ordem', () => {
  // O microfone pode pegar só o fim dela: ou não quer dizer nada, ou é o eco do que acabou de ser respondido. A confirmação inteira,
  // ou só sem o "no" do começo, ele não pega, porque está surdo enquanto a voz fala: aí é a próxima pessoa.
  const semEco = (partida, texto, respondido) => {
    const palavras = texto.split(' ');
    palavras.forEach((_, i) => {
      const fim = palavras.slice(i).join(' ');
      const pedido = P.entender(partida, fim);
      assert.ok(!pedido || (i < 2 && respondido.dito && pedido.dito === respondido.dito) || P.ehEco(pedido, respondido), `${texto} -> ${fim}`);
    });
  };
  for (const mesa of MESAS) {
    const c = nova(['Ana', 'Beto'], mesa);
    for (const casa of P.casas(c)) {
      const { id } = casa;
      const validos = [0, ...P.opcoes(c, casa).map((o) => o.pontos)];
      const falas = [{ id, pontos: null, erro: 'vazia' }, { id, erro: 'pontos' }, { id, erro: 'qual' }, { id, erro: 'inexistente' }];
      for (let pontos = 0; pontos <= 12 * mesa.dados; pontos++) falas.push({ id, pontos, erro: validos.includes(pontos) ? 'cheia' : 'impossivel' });
      for (const marca of falas) {
        // "40 na fula" nunca é recusado: vale na fula dupla.
        if (marca.erro === 'impossivel' && P.casas(c).some((x) => x.dupla && !casa.dupla && x.id.startsWith(id) && P.podeMarcar(c, x, marca.pontos))) continue;
        semEco(c, P.dizerMarca(c, 0, marca, true), { j: 0, casas: null, marca });
      }
      // Cada jeito de mandar, com e sem o nome, e cada fim da confirmação.
      const [o, no] = [P.comArtigo(casa), `n${P.comArtigo(casa)}`];
      const nome = o.slice(2);
      const ordens = [`risca ${o}`, `pau ${no}`, `xis ${no}`, ...validos.flatMap((n) => [`${n} ${no}`, `${no} deu ${n}`]), ...(casa.tipo === 'fixa' ? [`marca ${o}`, `${nome} de mão`] : [])];
      for (const ordem of ordens.flatMap((x) => [x, `${x} pro Beto`, `${x} da Ana`, `Beto, ${x}`])) {
        const pedido = P.entender(c, ordem);
        assert.ok(pedido?.dito, ordem);
        semEco(c, P.confirmar(pedido), pedido);
      }
      // E a que veio do toque, depois da câmera.
      for (const pontos of validos) { const toque = P.pedidoDoToque(c, 0, { id, pontos }, casa.tipo === 'fixa' && pontos > P.valor(c, casa)); semEco(c, P.confirmar(toque), toque); }
      P.marcar(c, 0, id, validos.at(-1));
      const apaga = P.entender(c, `apaga ${o}`);
      semEco(c, P.confirmar(apaga), apaga);
      P.desfazer(c);
    }
  }
  // Corrigir logo depois da resposta não é eco.
  assert.ok(!P.ehEco({ marca: { id: 'n4', pontos: 12 } }, { marca: { id: 'n4', pontos: 16 } }));
  assert.ok(!P.ehEco({ marca: { id: 'n3', pontos: 9 } }, { marca: { id: 'n3', pontos: 8, erro: 'impossivel' } }));
});

test('com o marcar por voz desligado, nada marca e as perguntas continuam', () => {
  const p = nova();
  for (const t of ['16 no 4', 'fula de mão', 'marca a fula', 'risca o general', 'Beto, 16 no 4']) assert.equal(P.escutar(p, [[t]], true, false), null, t);
  assert.deepEqual(P.escutar(p, [['o três é bom']], true, false), { j: 0, casas: ['n3'] });
  assert.equal(P.escutar(p, [['por que eu sou tão ruim']], true, false).graca, 'ruim');
  for (const t of ['dezesseis no quatro', 'marca um', 'marca um num', 'marque um no um', 'marque um', 'bote um', 'marque a fula', 'bote a fula', 'risque o três', 'risca o três', 'pau no um', 'pau na fula', 'apaga o quatro', 'apaga a fula', 'pode riscar o general', 'deu fula']) assert.ok(P.vocabulario(p, null).frases.includes(t), t);
  assert.ok(!P.vocabulario(p, null, true, false).frases.some((f) => P.entender(p, f)?.marca));
  // As ordens de marcar jogada vão repetidas, para o "marque" de "marque general" não se perder. O nome sozinho não pode ter esse peso.
  const vezes = (f) => P.vocabulario(p, null).frases.filter((x) => x === f).length;
  for (const f of ['marque general', 'marca general', 'marque o general', 'bote a fula', 'marque quadra', 'marca sequência', 'pau no general', 'pau na fula', 'zero no general']) assert.ok(vezes(f) > 5, f);
  for (const f of ['general de mão', 'risca o general', 'dezesseis no quatro', 'o que é bom']) assert.equal(vezes(f), 1, f);
});

// ---------- Perguntas de brincadeira ----------
const graca = (p, t) => { const r = P.entender(p, t); return r && [r.j, r.graca]; };

test('o ouvido entende as perguntas de brincadeira', () => {
  const p = nova();
  for (const [id, frases] of Object.entries({
    ganhar: ['Como eu ganho esse jogo?', 'como é que eu ganho', 'como que ganha esse jogo', 'como eu faço pra ganhar', 'como ganhar', 'o que eu faço pra ganhar', 'o que eu preciso fazer pra ganhar', 'qual o segredo'],
    ruim: ['Porque eu sou tão ruim?', 'por que eu sou tão ruim', 'por que é que eu sou tão ruim', 'por que eu jogo tão mal', 'Porque eu sempre perco?', 'nossa, por que eu só perco', 'por que eu nunca ganho', 'por que eu não ganho', 'será que eu sou ruim'],
    azar: ['por que eu tenho tanto azar', 'por que os dados me odeiam', 'por que não sai nada', 'por que só sai um'],
    viciados: ['esses dados tão com problema', 'esses dados tão viciados', 'esses dados estão viciados', 'esse dado tá viciado', 'os dados estão com defeito', 'esses dados só podem estar viciados', 'será que esses dados são viciados', 'esses dados não prestam'],
    general: ['como eu faço um general', 'como eu consigo general', 'como é que tira general'],
    vencedor: ['quem vai ganhar', 'será que eu ganho', 'será que eu vou ganhar'],
    melhor: ['quem é o melhor', 'quem joga melhor'],
    pior: ['quem é o pior jogador'],
    roubo: ['quem tá roubando', 'posso roubar', 'como eu faço pra roubar'],
    desistir: ['posso desistir', 'é melhor eu desistir'],
    demora: ['falta muito?', 'falta muito pra acabar', 'quando esse jogo acaba', 'quando é que acaba'],
    dica: ['me dá uma dica', 'o que eu faço agora'],
    piada: ['me conta uma piada', 'conta outra piada', 'conta pra gente uma piada'],
    identidade: ['quem é você', 'você é um robô'],
    ouvindo: ['você tá me ouvindo'],
    qualquer: ['Placar, qual é a capital da França?', 'ei placar, por que o céu é azul'],
  })) for (const t of frases) assert.deepEqual(graca(p, t), [0, id], t);
  assert.deepEqual(graca(p, 'por que o Beto é tão ruim'), [1, 'ruim']);
  assert.deepEqual(graca(p, 'por que o Beto tem tanta sorte'), [1, 'sorte']);
  assert.deepEqual(graca(p, 'o Beto tá roubando?'), [1, 'roubo']);
});

test('a brincadeira não responde à conversa da mesa nem toma o lugar da pergunta de verdade', () => {
  const p = nova();
  for (const t of [
    'perdi porque eu jogo mal', 'não quero jogar porque eu sou ruim', 'não falta muito', 'falta muito ponto', 'eu vou ganhar', 'ganhei', 'você ganhou', 'como assim',
    'por que não', 'por que você fez isso', 'você joga mal', 'que azar', 'que sorte', 'o Beto tá ganhando', 'eu tô na frente', 'você vai jogar', 'o placar está vinte a dez', 'placar final', 'olha o placar', 'como foi', 'o que você faz aqui em casa',
    'me passa os dados', 'os dados estão na mesa', 'esses dados são meus', 'os dados tão aí', 'cadê os dados',
  ]) assert.equal(P.entender(p, t), null, t);
  entendeu(p, ['placar, o que é bom', 'placar, o que falta pra ganhar', 'o que eu posso fazer pra ganhar'], 0, TODAS);
  entendeu(p, ['placar, o três é bom', 'placar, será que o três é bom'], 0, ['n3']);
  // A que serve para qualquer pergunta perde para outra alternativa do microfone, que é uma pergunta de verdade.
  assert.deepEqual(P.escutar(p, [['placar o que é bombom mesmo', 'placar o que é bom']]), { j: 0, casas: null });
  assert.equal(P.escutar(p, [['placar qual é a capital'], ['da França']]).graca, 'qualquer');
  assert.equal(P.escutar(p, [['por que eu sou'], ['tão ruim']]).graca, 'ruim');
});

test('diz de quem é a vez e quem joga depois', () => {
  const p = nova(['Magda', 'Dani', 'Beto']);
  const pede = (lista, vez, j = 0) => { for (const t of lista.split('|')) assert.deepEqual(P.entender(p, t), { j, casas: null, vez }, t); };
  const diz = (t) => P.responder(p, P.entender(p, t)).texto;
  pede('de quem é a vez|de quem é a vez agora|de quem que é a vez|quem é a vez|quem é avez|quem é a fez|tem a vez|que é a vez|quem tá na vez|quem é o da vez|a vez é de quem|é a vez de quem|qual é o jogador da vez|quem é o jogador atual', 'agora');
  pede('quem é agora|quem é que é agora|e agora quem é|agora é quem|que jogador é agora|quem vai agora|quem joga|quem joga agora|quem vai jogar|quem tá jogando|quem tem que jogar|quem começa|quem tá com os dados', 'agora');
  pede('placar, quem é agora|gente, de quem é a vez|Beto, quem é agora|não sei quem é agora|já é a minha vez', 'agora');
  pede('quem é o próximo|quem é a próxima a jogar|qual é o próximo jogador|quem vem depois|quem joga depois|quem é depois de mim|depois é quem|o próximo é quem', 'depois');
  pede('quem joga depois do Beto|depois do Beto é quem', 'depoisDele', 2);
  assert.equal(diz('quem é agora'), 'Magda, é a sua vez.');
  assert.equal(diz('quem é o próximo'), 'Magda agora, depois Dani.');
  assert.equal(diz('quem joga depois do Beto'), 'Magda joga depois de Beto.');
  // Segue a troca da vez: a pessoa passa na frente, e quem ficou para trás joga depois.
  P.marcar(p, 0, 'n1', 1);
  P.passarVez(p, 2);
  const antes = JSON.stringify(p);
  assert.equal(diz('quem é o próximo'), 'Beto agora, depois Dani.');
  assert.equal(diz('quem joga depois da Dani'), 'Magda joga depois de Dani.');
  assert.equal(JSON.stringify(p), antes); // só pergunta, não mexe na partida
  // Junto com a marca, marca e responde.
  assert.deepEqual(P.entender(p, '16 no 4, quem é agora?'), { j: 2, casas: null, marca: { id: 'n4', pontos: 16 }, dito: '16 no quatro', vez: 'agora' });
  assert.equal(P.entender(p, '16 no 4, quem joga depois da Dani').marca, undefined); // a Dani não é quem marcou
  // Quem está muito atrás joga de novo, e no fim não vem ninguém.
  const f = nova(['Ana', 'Beto']);
  for (const c of P.casas(f)) { if (c.id !== 'n1') P.marcar(f, 0, c.id, 0); P.marcar(f, 1, c.id, 0); }
  assert.equal(P.responder(f, P.entender(f, 'quem é o próximo')).texto, 'Ana agora, e é a última jogada.');
  assert.equal(P.responder(f, P.entender(f, 'quem joga depois da Ana')).texto, 'Depois de Ana, ninguém: o jogo acaba.');
  P.marcar(f, 0, 'n2', null);
  assert.equal(P.responder(f, P.entender(f, 'quem é o próximo')).texto, 'Ana agora, e depois de novo.');
  P.marcar(f, 0, 'n2', 0);
  P.marcar(f, 0, 'n1', 0);
  assert.equal(P.entender(f, 'quem é agora'), null);
});

test('pedir um comentário', () => {
  const p = nova();
  for (const f of ['Placar, faça um comentário', 'placar e faça um comentário', 'placar faz um comentário aí', 'faz um comentário', 'faça um comentário', 'faz comentário', 'faz outro comentário', 'mais um comentário', 'um comentário', 'dá um comentário',
    'quero um comentário', 'pode fazer um comentário', 'manda um comentário aí, placar', 'placar, você pode fazer um comentário', 'fala um comentário sobre o jogo', 'faz um comentário dessa jogada', 'comenta aí', 'comenta alguma coisa',
    'comenta o jogo', 'comenta essa jogada', 'comenta isso', 'placar, comenta', 'placar, comenta aí', 'ei placar, fala alguma coisa', 'placar, diz alguma coisa', 'fala alguma coisa, placar', 'placa faça um comentário', 'faz um comentário pra gente']) {
    assert.ok(P.entender(p, f)?.comenta, f);
  }
  for (const [f, comenta] of [['placar, faça um comentário', 'tudo'], ['comenta aí', 'tudo'], ['comenta essa jogada', 'jogada'], ['comenta isso', 'jogada'], ['faz um comentário dessa jogada', 'jogada'], ['comenta o jogo', 'jogo'],
    ['comenta essa partida', 'jogo'], ['faz um comentário sobre o jogo', 'jogo']]) assert.deepEqual(P.entender(p, f), { j: 0, casas: null, comenta }, f);
  // Com as brincadeiras e as marcas desligadas também vale, porque foi a pessoa que pediu.
  assert.ok(P.entender(p, 'placar, faça um comentário', false, false).comenta);
  for (const f of ['sem comentários', 'ele fez um comentário', 'não faz comentário', 'não comenta nada', 'que comentário foi esse', 'comentaram isso ontem', 'fala alguma coisa', 'fala alguma coisa Beto', 'fala aí', 'placar', 'comenta', 'comentário',
    'fala o placar', 'faz um', 'faz um general', 'o placar tá errado', 'quem comenta o jogo']) assert.ok(!P.entender(p, f)?.comenta, f);
  // E não toma o lugar das outras perguntas.
  assert.ok(P.entender(p, 'qual é o placar').lider);
  assert.equal(P.entender(p, 'me dá uma dica').graca, 'dica');
  assert.equal(P.entender(p, 'marca um no um').marca.id, 'n1');
  // Partida em dois pelo microfone.
  assert.ok(P.escutar(p, [['placar'], ['faça um comentário']]).comenta);
});

test('conversa sobre a vez não vira pergunta', () => {
  const p = nova(['Magda', 'Dani', 'Beto']);
  for (const t of ['quem é', 'quem joga bem', 'quem vai', 'quem jogou', 'quem jogou agora', 'quem é que fez', 'quem foi o último', 'é a vez do Beto', 'a vez é do Beto', 'agora é a vez da Dani', 'é a minha vez', 'agora sou eu', 'agora é você',
    'passa a vez', 'quem perdeu a vez', 'e agora', 'depois eu jogo', 'o próximo sou eu', 'próxima rodada', 'era uma vez', 'outra vez', 'mais uma vez', 'quem quer jogar mais uma', 'depende de quem joga', 'quem chegou agora', 'de quem é a vez de lavar a louça',
    'Magda, é a sua vez', 'é a sua vez', 'Magda agora, depois Dani', 'depois Dani', 'Magda joga depois de Beto']) assert.ok(!P.entender(p, t)?.vez, t);
  assert.equal(P.entender(p, 'quem tá ganhando agora').lider, true);
});

test('com as respostas engraçadas desligadas, só vale pergunta de verdade', () => {
  const p = nova();
  const frases = Object.values(P.GRACAS).flatMap((g) => g.frases);
  for (const t of [...frases, 'placar qual é a capital da França']) assert.equal(P.escutar(p, [[t]], false), null, t);
  assert.deepEqual(P.escutar(p, [['o que é bom']], false), { j: 0, casas: null });
  assert.deepEqual(P.escutar(p, [['o três é bom']], false), { j: 0, casas: ['n3'] });
  assert.ok(P.vocabulario(p, null).frases.includes('por que eu sou tão ruim'));
  assert.ok(!P.vocabulario(p, null, false).frases.some((f) => frases.includes(f)));
});

test('a resposta engraçada usa o nome falado, não repete em seguida e não vira outra pergunta', () => {
  const p = nova();
  P.ensinarFala(p, 'Ana', 'Âna $&');
  assert.match(P.responder(p, { j: 0, casas: null, graca: 'ruim' }).texto, /^Âna \$&, /);
  for (const [id, { respostas }] of Object.entries(P.GRACAS)) {
    assert.equal(new Set(respostas).size, respostas.length, id);
    assert.ok(respostas.length > 1, id);
    let antes = '';
    for (let i = 0; i < 30; i++) {
      const texto = P.dizerGraca(id, 'Ana');
      assert.notEqual(texto, antes);
      antes = texto;
    }
    // O microfone pode pegar só o fim da resposta.
    for (const r of respostas) {
      const palavras = r.replaceAll('{nome}', 'Ana').split(' ');
      palavras.forEach((_, i) => { const fim = palavras.slice(i).join(' '); assert.equal(P.entender(p, fim), null, fim); });
    }
  }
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

test('todo arquivo das páginas leva o ?v= da versão do sw.js, para o celular não ficar na antiga', () => {
  const ler = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  const versao = ler('sw.js').match(/const VERSAO = (\d+);/)[1];
  const daPagina = (f) => [...ler(f).matchAll(/(?:src|href)="([^"]+\.(?:js|css|webmanifest)[^"]*)"/g)].map((m) => m[1]);
  assert.equal(daPagina('index.html').length, 26);
  assert.equal(daPagina('frases.html').length, 9);
  assert.ok(ler('sw.js').includes("'frases.html'"));
  const arquivos = [...daPagina('index.html'), ...daPagina('frases.html')];
  for (const a of arquivos) {
    assert.ok(a.endsWith(`?v=${versao}`), a);
    assert.ok(ler('sw.js').includes(`'${a.split('?')[0]}'`), `${a} falta na lista do modo offline`);
  }
  // A página de teste da câmera não entra no modo offline, mas usa os mesmos arquivos.
  for (const a of daPagina('dados.html')) assert.ok(a.endsWith(`?v=${versao}`), a);
});

test('o sw.js guarda o mesmo reconhecedor que o ouvido-local.js baixa', () => {
  const vosk = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8').match(/const VOSK = '([^']+)'/)[1];
  assert.equal(vosk('sw.js'), vosk('js/ouvido-local.js'));
});

// ---------- Microfone sem apito ----------
// Uma tabela de palavras no formato do arquivo do modelo, com lixo antes e um começo falso no meio.
const modeloCom = (palavras) => {
  const texto = (t) => { const b = Buffer.from(t); const n = Buffer.alloc(4); n.writeInt32LE(b.length); return Buffer.concat([n, b]); };
  const longo = (v) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; };
  const marca = Buffer.alloc(4);
  marca.writeInt32LE(2125658996);
  return new Uint8Array(Buffer.concat([Buffer.from([1, marca[0], 2, 3]), marca, texto('palavras'), longo(palavras.length), longo(palavras.length),
    ...palavras.flatMap((p, i) => [texto(p), longo(i)])]));
};
const CONHECIDAS = P.lerPalavras(modeloCom(['<eps>', 'ana', 'anna', 'beto', 'taís', 'natália', 'elisa', 'angélica', 'igor', 'josé']));
const ouvir = (nomes, texto) => {
  const p = nova(nomes);
  const arrumado = P.arrumarOuvido(texto, P.vocabulario(p, CONHECIDAS));
  return arrumado && P.entender(p, arrumado);
};

test('lê as palavras do modelo e aguenta arquivo que não é o esperado', () => {
  assert.deepEqual(CONHECIDAS.get('ana'), ['ana', 'anna']);
  assert.equal(CONHECIDAS.has('eps'), false);
  for (const ruim of [new Uint8Array(), new Uint8Array([1, 2, 3]), modeloCom(['ana']).slice(0, 40)]) assert.equal(P.lerPalavras(ruim), null);
});

test('entende o nome escrito de outro jeito, em dois pedaços ou com número', () => {
  assert.deepEqual(ouvir(['Ana', 'Thaís'], 'o que falta pra taís'), { j: 1, casas: null });
  assert.deepEqual(ouvir(['Ana', 'Nathália'], 'o três é bom pra natália'), { j: 1, casas: ['n3'] });
  assert.deepEqual(ouvir(['Ana', 'Ygor'], 'o que falta pro igor'), { j: 1, casas: null });
  assert.deepEqual(ouvir(['Ana', 'Elisangélica'], 'general é bom pra elisa angélica'), { j: 1, casas: ['general'] });
  assert.deepEqual(ouvir(['Ana', 'Ana'], 'o que falta pra ana dois'), { j: 1, casas: null });
  assert.deepEqual(ouvir(['Beto', 'Zé (tio)'], 'o que é bom'), { j: 0, casas: null });
});

test('nome que o modelo não conhece: responde se só pode ser um, e senão fica quieto', () => {
  for (const x of ['pro', 'para o [unk]', 'pra tinha', 'pro ele']) {
    assert.deepEqual(ouvir(['Ana', 'Xurupita'], `o que falta ${x}`), { j: 1, casas: null }, x);
    assert.equal(ouvir(['Ana', 'Xurupita', 'Wellington'], `o que falta ${x}`), null, x);
    assert.equal(ouvir(['Ana', 'Beto'], `o que falta ${x}`), null, x);
  }
  assert.deepEqual(ouvir(['Ana', 'Xurupita', 'Wellington'], 'o que falta pra ana'), { j: 0, casas: null });
  assert.deepEqual(ouvir(['Ana', 'Xurupita'], 'o que é bom para mim'), { j: 0, casas: null });
  assert.deepEqual(ouvir(['Ana', 'Beto'], 'o que dá para fazer'), { j: 0, casas: null });
  assert.equal(ouvir(['Ana', 'Beto'], '[unk]'), null);
});

test('o microfone sem apito entende as brincadeiras que espera ouvir', () => {
  for (const nomes of [['Ana', 'Beto'], ['Ana', 'Xurupita'], ['Xurupita', 'Wellington']]) {
    for (const [id, { frases }] of Object.entries(P.GRACAS)) {
      if (id === P.QUALQUER) continue; // aqui são só começos de frase
      for (const t of frases) assert.deepEqual(ouvir(nomes, t), { j: 0, casas: null, graca: id }, t);
    }
  }
  assert.deepEqual(ouvir(['Ana', 'Beto'], 'por que o beto é tão ruim'), { j: 1, casas: null, graca: 'ruim' });
});

test('tudo o que está na página de frases é entendido, nos dois microfones', () => {
  const p = nova();
  const palavras = new Set(P.vocabulario(p, CONHECIDAS).frases.flatMap((f) => f.split(' ')));
  const [marcar, duplas, lista, casa, pessoa, vez, lider, chance, comenta] = P.EXEMPLOS.map((g) => g.frases);
  const dez = nova(['Ana', 'Beto'], DUPLAS);
  const comDez = P.vocabulario(dez, CONHECIDAS);
  for (const t of duplas) {
    for (const ouvido of [t, P.arrumarOuvido(t, comDez)]) assert.match(P.entender(dez, ouvido)?.marca?.id ?? '', /Dupl[ao]$/, t);
    for (const x of t.split(' ')) assert.ok(comDez.frases.some((f) => f.split(' ').includes(x)), `${x}, em "${t}"`);
  }
  // Quem joga com cinco não ganha palavra a mais, que só atrapalharia.
  assert.ok(![...palavras].some((x) => /^dupl/.test(x)));
  const conferir = (frases, certo) => {
    for (const t of frases) {
      assert.ok(certo(P.entender(p, t)), t);
      assert.ok(certo(ouvir(['Ana', 'Beto'], t.toLowerCase())), t);
      for (const x of t.toLowerCase().replaceAll(',', '').split(' ')) assert.ok(palavras.has(x), `${x}, em "${t}"`);
    }
  };
  conferir(marcar, (r) => (r?.marca && !r.marca.aviso) || r?.desfaz);
  conferir(chance, (r) => r?.chance);
  conferir(comenta, (r) => r?.comenta && !r.casas);
  conferir(lista, (r) => r?.j === 0 && !r.casas && !r.graca && !r.lider);
  conferir(vez, (r) => r?.vez);
  conferir(lider, (r) => r?.lider);
  conferir(casa, (r) => r?.j === 0 && r.casas?.length === 1);
  conferir(pessoa, (r) => r?.j === 1 && !r.graca);
  for (const [id, g] of Object.entries(P.GRACAS)) {
    assert.ok(g.titulo, id);
    for (const t of g.exemplos ?? []) assert.equal(P.entender(p, t)?.graca, id, t);
  }
});

test('o microfone sem apito completa a palavra curta que engoliu, sem responder à conversa da mesa', () => {
  const tema = (t) => ouvir(['Ana', 'Beto'], t)?.graca;
  for (const [t, id] of [['o que eu só perco', 'ruim'], ['o que o beto é tão ruim', 'ruim'], ['o que ela tem tanta sorte', 'sorte'], ['o que os dados me odeiam', 'azar'],
    ['dados estão viciados', 'viciados'], ['você um robô', 'identidade'], ['quem é mais bonita', 'bonito']]) assert.equal(tema(t), id, t);
  assert.deepEqual(ouvir(['Ana', 'Beto'], 'é bom três'), { j: 0, casas: ['n3'] });
  assert.deepEqual(ouvir(['Ana', 'Beto'], 'por que é bom'), { j: 0, casas: null });
  for (const t of ['o que bom', 'que é bom', 'o que dá bom', 'o que ainda dá é bom', 'ainda é bom', 'o que é bom para a mim']) assert.deepEqual(ouvir(['Ana', 'Beto'], t), { j: 0, casas: null }, t);
  assert.equal(ouvir(['Ana', 'Beto'], 'que bom'), null);
  assert.equal(tema('pega mais uma já você uma pessoa'), 'identidade');
  for (const t of ['perdi por que eu sou ruim', 'não falta muito para acabar', 'acho que ele tá roubando']) assert.equal(tema(t), undefined, t);
  for (const t of P.EXEMPLOS.flatMap((g) => g.frases)) assert.equal(tema(t.toLowerCase()), undefined, t);
  for (const t of ['falta três', 'eu só perco', 'eu não ganho', 'ela tem tanta sorte', 'você', 'melhor', 'o que', 'é bom', 'quem é', 'não sai nada']) assert.equal(ouvir(['Ana', 'Beto'], t), null, t);
  const p = nova();
  assert.equal(P.arrumarOuvido('o que eu só perco', P.vocabulario(p, CONHECIDAS, false)), 'o que eu só perco');
});

test('o porteiro deixa passar a fala, com um pouco antes e depois, e barra o silêncio e o barulho constante', () => {
  const som = (forca) => Float32Array.from({ length: 4096 }, (_, i) => (i % 2 ? forca : -forca));
  for (const barulho of [0, 0.0002, 0.02]) {
    const porteiro = P.criarPorteiro(16000);
    const passar = (forca, vezes) => Array.from({ length: vezes }, () => porteiro(som(forca)).length).reduce((a, b) => a + b);
    assert.equal(passar(barulho, 10), 0);
    assert.equal(porteiro(som(0.1)).length, 3); // dois de antes e a fala
    assert.equal(passar(0.1, 8), 8);
    assert.equal(passar(barulho, 20), 8); // 2 segundos
    assert.equal(porteiro(null, 4096).length, 0);
    assert.equal(porteiro(som(0.1)).length, 1); // nada do tempo em que estava surdo
    assert.ok(porteiro(null, 4096)[0].every((x) => x === 0));
  }
});

test('quem está ganhando também se responde em voz alta', () => {
  const p = nova();
  P.marcar(p, 0, 'n1', 3);
  for (const t of ['quem tá ganhando?', 'quem é que está ganhando', 'placar, quem está na frente', 'quanto tá o jogo', 'qual o placar']) {
    for (const comGracas of [true, false]) assert.equal(P.responder(p, P.entender(p, t, comGracas)).texto, 'Ana está ganhando por 3 pontos.', t);
  }
  assert.equal(P.entender(p, 'Ana está ganhando por 3 pontos'), null);
  assert.equal(P.entender(p, 'quem vai ganhar').graca, 'vencedor');
});

test('diz se ainda dá para ganhar, e o que falta', () => {
  const p = nova();
  P.ensinarFala(p, 'Beto', 'Bêto');
  const pede = (lista, j) => { for (const t of lista.split('|')) for (const comGracas of [true, false]) assert.deepEqual(P.entender(p, t, comGracas), { j, casas: null, chance: true }, t); };
  pede('dá pra ganhar?|ainda dá para ganhar|dá para virar|ainda dá pra virar o jogo|dá pra eu ganhar ainda|será que ainda dá pra ganhar|tem como ganhar|tem como virar esse jogo|eu ainda posso ganhar|ainda consigo virar|será que eu ainda consigo ganhar|eu ainda tenho chance|tenho chance|ainda tem alguma chance|tenho chance de ganhar|quanto falta pra eu ganhar|quantos pontos faltam para virar|falta quanto pra alcançar|quantos pontos eu preciso pra ganhar|placar, dá pra ganhar', 0);
  pede('o Beto ainda pode ganhar|dá pro Beto ganhar|o Beto tem chance|Beto ainda pode ganhar|ainda dá pra ganhar, Beto|quanto falta pro Beto ganhar|pro Beto ganhar', 1);
  for (const t of ['dá pra ganhar tempo', 'ele pode ganhar', 'eu quero ganhar', 'vou ganhar', 'não dá mais pra ganhar', 'não tem chance', 'assim não dá pra ganhar', 'preciso ganhar', 'vira os dados', 'dá pra passar', 'ganhar', 'o Beto ganhar', 'é pro Beto ganhar tempo', 'perdi a chance', 'dá pra marcar', 'quem pode ganhar', 'como eu ganho', 'será que eu ganho', 'quanto falta', 'falta muito']) assert.ok(!P.entender(p, t)?.chance, t);
  assert.equal(P.entender(p, 'quem vai ganhar').graca, 'vencedor');

  const diz = (j) => { assert.equal(P.responder(p, { j, casas: null, chance: true }).texto, P.dizerChance(p, j, true)); return P.dizerChance(p, j); };
  assert.equal(diz(0), 'Ana, dá sim: ninguém pontuou ainda.');
  P.marcar(p, 0, 'general', 55);
  assert.equal(diz(0), 'Ana, dá sim: está na frente por 55 pontos.');
  assert.equal(diz(1), 'Beto, dá sim: faltam 55 pontos para alcançar Ana, e ainda pode fazer 265.'); // 105 nos números, 25, 35, 45 e 55
  assert.equal(P.dizerChance(p, 1, true).slice(0, 5), 'Bêto,');
  P.marcar(p, 1, 'general', 55);
  assert.equal(diz(1), 'Beto, dá sim: está empatando com Ana.');
  // No fim, a conta aperta. A Ana já marcou tudo, e falta o três do Beto, que vale até 15.
  const fim = (ana, beto) => {
    Object.assign(p, nova());
    P.casas(p).forEach((c) => { P.marcar(p, 0, c.id, ana[c.id] ?? 0); if (c.id !== 'n3') P.marcar(p, 1, c.id, beto[c.id] ?? 0); });
  };
  fim({ n5: 10 }, {});
  assert.equal(diz(1), 'Beto, dá sim: faltam 10 pontos para alcançar Ana, e ainda pode fazer 15.');
  assert.equal(diz(0), 'Ana, dá sim: está na frente por 10 pontos.');
  fim({ n5: 15 }, {});
  assert.equal(diz(1), 'Beto, no máximo empata: faltam 15 pontos para alcançar Ana, e só pode fazer 15.');
  fim({ n1: 1, n5: 15 }, {});
  assert.equal(diz(1), 'Beto, não dá mais: faltam 16 pontos para alcançar Ana, e só pode fazer 15.');
  assert.equal(diz(0), 'Ana, já está ganho: ninguém mais alcança.');
  fim({ n1: 1 }, { n1: 2 });
  assert.equal(diz(0), 'Ana, não dá mais: já marcou tudo.');
  fim({ n1: 1 }, { n1: 1 });
  assert.equal(diz(0), 'Ana, no máximo empata com Beto.');
});

test('a resposta sobre a chance diz a verdade, em qualquer ponto do jogo, e não vira outra pergunta', () => {
  let semente = 7;
  const sorteio = (n) => { semente = (semente * 48271) % 2147483647; return semente % n; };
  const semPergunta = (p, texto) => { const palavras = texto.split(' '); palavras.forEach((_, i) => { const fim = palavras.slice(i).join(' '); assert.equal(P.entender(p, fim), null, `${texto} -> ${fim}`); }); };
  for (let vezes = 0; vezes < 60; vezes++) {
    const p = nova(['Ana', 'Beto', 'Caio'].slice(0, 2 + sorteio(2)), { cartela: sorteio(2) ? 'classica' : 'completa' });
    while (!P.acabou(p)) {
      p.jogadores.forEach((_, j) => {
        const texto = P.dizerChance(p, j, true);
        if (vezes < 12) semPergunta(p, texto);
        // Tudo certo para a pessoa e tudo riscado para os outros: é o melhor final possível. E o contrário, o pior.
        const final = (bom) => { const f = P.completar(JSON.parse(JSON.stringify(p))); f.jogadores.forEach((x, i) => P.abertas(f, i).forEach((c) => { x.marcas[c.id] = (i === j) === bom ? Math.max(...P.opcoes(f, c).map((o) => o.pontos)) : 0; })); return P.vencedores(f).map((x) => x.i); };
        const melhor = final(true);
        const certo = melhor.length === 1 && melhor[0] === j ? /dá sim|já está ganho/ : melhor.includes(j) ? /no máximo empata/ : /não dá mais/;
        assert.match(texto, certo);
        const pior = final(false);
        assert.equal(/já está ganho/.test(texto), pior.length === 1 && pior[0] === j, texto);
      });
      const j = P.vez(p);
      const livres = P.abertas(p, j);
      const casa = livres[sorteio(livres.length)];
      const pontos = [0, ...P.opcoes(p, casa).map((o) => o.pontos)];
      P.marcar(p, j, casa.id, pontos[sorteio(pontos.length)]);
    }
  }
});

test('"desfaz", sozinho, desfaz a última marca, e com a casa apaga a casa', () => {
  const p = nova();
  P.marcar(p, 0, 'n4', 16);
  for (const t of ['desfaz', 'Desfaz.', 'desfazer', 'desfaz aí', 'desfaz isso', 'desfaz a última', 'desfaz a última marca', 'desfaz a última jogada', 'pode desfazer', 'errei, desfaz', 'placar, desfaz', 'Beto, desfaz', 'desfaz por favor', 'des faz', '10 faz', 'apaga a última', 'volta a última', 'cancela a última']) {
    assert.deepEqual(P.entender(p, t), { j: 1, casas: null, desfaz: true }, t);
    assert.equal(P.entender(p, t, true, false), null, t); // com o marcar por voz desligado, não
  }
  for (const t of ['não desfaz', 'desfaz a mesa', 'desfaz a cara feia', 'quem desfez', 'ele desfaz tudo', 'dez', 'a última', 'última rodada', 'volta aqui', 'apaga isso', 'apaga a luz', 'cancela', 'é a última']) assert.ok(!P.entender(p, t)?.desfaz, t);
  assert.deepEqual(P.entender(p, 'desfaz o 4').marca, { id: 'n4', pontos: null });
  assert.deepEqual(P.escutar(p, [['desfaz'], ['o quatro']]).marca, { id: 'n4', pontos: null });
  assert.equal(P.escutar(p, [['desfaz'], ['haha']]).desfaz, true);
  assert.deepEqual(P.escutar(p, [['desfaz'], ['16 no 4']]).marca, { id: 'n4', pontos: 16 });

  // Diz na tela de quem era e, na voz, só a casa. Nada disso vira outra ordem.
  const falas = [];
  const desfaz = () => { const lance = P.desfazer(p); falas.push(P.dizerDesfeito(p, lance, true)); return P.dizerDesfeito(p, lance); };
  P.marcar(p, 0, 'n4', 12);
  assert.equal(desfaz(), 'Ana: desfez o quatro, voltou para 16');
  assert.equal(desfaz(), 'Ana: desfez o quatro');
  assert.equal(falas.at(-1), 'Desfiz o quatro.');
  assert.equal(desfaz(), 'Ninguém marcou nada ainda.');
  P.marcar(p, 0, 'fula', 0);
  P.marcar(p, 0, 'fula', null);
  assert.equal(desfaz(), 'Ana: desfez a fula, voltou para riscado');
  for (const cartela of ['classica', 'completa']) { const c = nova(['Ana', 'Beto'], { cartela }); for (const casa of P.casas(c)) { P.marcar(c, 0, casa.id, 0); falas.push(P.dizerDesfeito(c, P.desfazer(c), true)); } }
  for (const fala of falas) { const palavras = fala.split(' '); palavras.forEach((_, i) => { const fim = palavras.slice(i).join(' '); assert.equal(P.entender(p, fim), null, `${fala} -> ${fim}`); }); }
});

test('a partida terminada entra na lista, segue as correções e não volta depois de limpa', () => {
  const p = nova(['Ana', 'Beto']);
  assert.deepEqual(P.registrar([], p, 1000), []); // não terminou
  encher(p, 0, 50);
  encher(p, 1, 0);
  assert.deepEqual(P.registrar([], p), []); // sem a data, só atualiza quem já está
  let lista = P.registrar([], p, 1000);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].quando, 1000);
  assert.equal(P.frase(lista[0]), 'Ana venceu por 50 pontos!');
  assert.deepEqual(P.classificacao(lista[0]).map((x) => [x.nome, x.total]), [['Ana', 50], ['Beto', 0]]);
  // Corrigir um ponto ou um nome muda a mesma linha, com a mesma data.
  P.marcar(p, 0, 'general', 55);
  P.renomear(p, 1, 'Bia');
  lista = P.registrar(lista, p, 2000);
  assert.deepEqual([lista.length, lista[0].quando, P.frase(lista[0]), lista[0].jogadores[1].nome], [1, 1000, 'Ana venceu por 55 pontos!', 'Bia']);
  // A cópia não muda junto com a partida, e a guardada volta igual.
  P.marcar(p, 0, 'general', 50);
  assert.equal(P.total(lista[0].jogadores[0]), 55);
  assert.deepEqual(P.completarPartidas(JSON.parse(JSON.stringify(lista))), lista);
  // Desfazer o fim tira, e terminar de novo põe.
  P.marcar(p, 0, 'n1', null);
  assert.deepEqual(P.registrar(lista, p), []);
  // Outra partida fica depois, e a lista tem limite.
  const outra = { ...lista[0], id: 5 };
  assert.deepEqual(P.registrar([outra], P.completar({ ...lista[0] }), 3000).map((x) => x.id), [5, lista[0].id]);
  assert.equal(P.completarPartidas(Array.from({ length: 400 }, (_, i) => ({ ...lista[0], id: i }))).at(-1).id, 399);
  assert.equal(P.completarPartidas(Array.from({ length: 400 }, (_, i) => ({ ...lista[0], id: i }))).length, 300);
});

// Uma partida terminada, com os pontos de cada um no general. `marcas` troca o de outras casas.
let hora = 1000;
const terminada = (pontos, { quando = hora += 1000, dados = 5, cartela = 'classica', marcas = {} } = {}) => {
  const p = nova(Object.keys(pontos), { dados, cartela });
  p.id = quando;
  Object.values(pontos).forEach((n, j) => P.casas(p).forEach((c) => { p.jogadores[j].marcas[c.id] = c.id === 'general' ? n : marcas[c.id] ?? 0; }));
  return P.completarPartidas([{ ...p, quando, em: quando }])[0];
};

test('os recordes da mesa contam vitórias, sequência, maior pontuação, surra e aperto', () => {
  const lista = [terminada({ Ana: 50, Beto: 0 }), terminada({ Beto: 55, Ana: 50 }), terminada({ ana: 50, Beto: 0, Caio: 0 }), terminada({ Ana: 55, Beto: 50 }), terminada({ Ana: 0, Beto: 0 })];
  assert.ok(lista.every(Boolean));
  const r = P.recordes([...lista].reverse()); // a ordem da lista não importa
  assert.deepEqual(r.turma.map((x) => [x.nome, x.vitorias, x.jogos]), [['Ana', 3, 5], ['Beto', 1, 5], ['Caio', 0, 1]]);
  assert.deepEqual([r.jogos, r.maior.nome, r.maior.total, r.maior.quando], [5, 'Beto', 55, lista[1].quando]); // igualar não toma o recorde
  assert.deepEqual([r.surra.nome, r.surra.vantagem, r.surra.sobre, r.surra.quando], ['Ana', 50, 'Beto', lista[0].quando]);
  assert.deepEqual([r.aperto.nome, r.aperto.vantagem, r.aperto.sobre], ['Beto', 5, 'Ana']);
  assert.deepEqual(r.turma.map((x) => [x.generais, x.deMao]), [[4, 1], [2, 1], [0, 0]]);
  // Tudo no zero não tem ganhador, e corta a sequência. Sem ela, a Ana vinha de duas.
  assert.equal(r.embalado, null);
  assert.deepEqual([P.recordes(lista.slice(0, 4)).embalado.nome, P.recordes(lista.slice(0, 4)).embalado.seguidas], ['Ana', 2]);
  // Empate dá a vitória aos dois e não vale como surra, nem como sequência.
  const empate = P.recordes([terminada({ Ana: 50, Beto: 50 })]);
  assert.deepEqual([empate.turma.map((x) => x.vitorias), empate.maior.nome, empate.surra, empate.aperto, empate.embalado], [[1, 1], 'Ana e Beto', null, null, null]);
  // Uma só decidida não é ao mesmo tempo a maior surra e a mais apertada.
  assert.equal(P.recordes(lista.slice(0, 1)).aperto, null);
  const nada = P.recordes([]);
  assert.deepEqual([nada.turma, nada.maior, nada.surra, nada.azar], [[], null, null, null]);
});

test('o azar da mesa é de quem mais risca por partida, e a casa mais riscada precisa se repetir', () => {
  const cheia = (n) => ({ n1: 1, n2: n, n3: 3, n4: 4, n5: 5, n6: 6, fula: 20, sequencia: 30, quadra: 40 });
  const uma = P.recordes([terminada({ Ana: 50, Beto: 0 }, { marcas: cheia(2) })]);
  assert.deepEqual([uma.azar.nome, uma.azar.riscadas, uma.azar.risca], ['Beto', 1, null]);
  const duas = P.recordes([terminada({ Ana: 50, Beto: 0 }, { marcas: cheia(2) }), terminada({ Ana: 50, Beto: 0 }, { marcas: cheia(2) })]);
  assert.deepEqual([duas.azar.nome, duas.azar.risca.id, duas.azar.porPartida], ['Beto', 'general', 1]);
  assert.equal(P.recordes([terminada({ Ana: 50, Beto: 50 }, { marcas: cheia(0) })]).azar, null); // riscaram igual
});

test('cinco dados, em cada cartela, e dez dados têm recordes separados', () => {
  const lista = [terminada({ Ana: 50, Beto: 0 }), terminada({ Ana: 100, Beto: 0 }, { dados: 10 }), terminada({ Ana: 100, Beto: 0 }, { dados: 10 })];
  assert.deepEqual(P.mesas(lista).map((m) => [m.id, m.nome, m.partidas.length]), [['5-classica', '5 dados', 1], ['10', '10 dados', 2]]);
  assert.deepEqual(P.mesas([...lista, terminada({ Ana: 50, Beto: 0 }, { cartela: 'completa' })]).map((m) => m.nome), ['5 dados, Clássica', '5 dados, Completa', '10 dados']);
  assert.deepEqual(P.mesas([]), []);
  // Com dez a cartela é uma só, e a partida de antes das duplas entra junto. O general duplo também é general.
  const comDuplas = terminada({ Ana: 55, Beto: 0 }, { ...DUPLAS, marcas: { generalDuplo: 110 } });
  assert.deepEqual(P.mesas([...lista, comDuplas]).map((m) => [m.nome, m.partidas.length]), [['5 dados', 1], ['10 dados', 3]]);
  assert.deepEqual([P.nomeDoJogo(lista[0]), P.nomeDoJogo(comDuplas)], ['5 dados, Clássica', '10 dados']);
  assert.deepEqual(P.recordes([comDuplas]).turma.map((x) => [x.generais, x.duplos, x.deMao]), [[2, 1, 2], [1, 1, 1]]);
});

test('recorde novo só aparece com três partidas antes, na mesma mesa, e tem que passar', () => {
  const tres = [terminada({ Ana: 50, Beto: 0 }), terminada({ Ana: 50, Beto: 0 }), terminada({ Ana: 0, Beto: 50 })];
  const agora = terminada({ Ana: 0, Beto: 55 });
  assert.deepEqual([P.recordeNovo([...tres, agora], agora).total, P.recordeNovo([...tres, agora], agora).caiu.total], [55, 50]);
  assert.equal(P.recordeNovo([...tres.slice(1), agora], agora), null);
  const igual = terminada({ Ana: 50, Beto: 0 });
  assert.equal(P.recordeNovo([...tres, igual], igual), null);
  const dez = terminada({ Ana: 100, Beto: 0 }, { dados: 10 });
  assert.equal(P.recordeNovo([...tres, dez], dez), null);
  // Olhar de novo depois continua valendo, mesmo que alguém já tenha feito mais.
  const depois = terminada({ Ana: 55, Beto: 0 });
  assert.equal(P.recordeNovo([...tres, agora, depois], agora).total, 55);
  assert.equal(P.recordeNovo([...tres, agora, depois], depois), null);
  assert.equal(P.recordeNovo(tres, nova()), null); // não terminou
});

const aparelho = (partidas = [], partida = null, tiradas = {}) => ({ partidas, partida, tiradas });

test('junta dois aparelhos: ficam as partidas dos dois, e repetir não muda nada', () => {
  const [a, b, c] = [terminada({ Ana: 50, Beto: 0 }), terminada({ Ana: 0, Beto: 50 }), terminada({ Ana: 55, Beto: 0 })];
  const celular = aparelho([a, c], nova(['Ana', 'Beto']));
  const ipad = aparelho([b, c], nova(['Ana', 'Caio']));
  ipad.partida.em = celular.partida.em + 5;
  const junto = P.juntar(celular, ipad);
  assert.deepEqual(junto.partidas.map((p) => p.id), [a.id, b.id, c.id]);
  assert.equal(junto.partida.jogadores[1].nome, 'Caio');
  for (const x of [P.juntar(ipad, celular), P.juntar(junto, ipad), P.juntar(celular, junto), P.juntar(junto, junto), P.juntar(junto, JSON.parse(JSON.stringify(junto)))]) assert.ok(P.mesmaNuvem(x, junto));
  // Na mesma hora, os dois escolhem a mesma.
  ipad.partida.em = celular.partida.em;
  assert.ok(P.mesmaNuvem(P.juntar(celular, ipad), P.juntar(ipad, celular)));
  assert.ok(P.mesmaNuvem(P.juntar(celular, null).partidas, [a, c]));
});

test('a mesma partida corrigida em um aparelho vale nos dois', () => {
  const velha = terminada({ Ana: 50, Beto: 0 });
  const certa = { ...terminada({ Ana: 55, Beto: 0 }, { quando: velha.quando }), em: velha.em + 1 };
  for (const j of [P.juntar(aparelho([velha]), aparelho([certa])), P.juntar(aparelho([certa]), aparelho([velha]))]) assert.deepEqual(j.partidas, [certa]);
});

test('partida limpa ou desfeita não volta do outro aparelho', () => {
  const [a, b] = [terminada({ Ana: 50, Beto: 0 }), terminada({ Ana: 0, Beto: 50 })];
  const cheio = aparelho([a, b]);
  // Desfez o fim da segunda. Se ela terminar de novo, volta.
  const desfeito = aparelho([a], null, { ids: { [b.id]: b.em + 1 } });
  for (const j of [P.juntar(desfeito, cheio), P.juntar(cheio, desfeito)]) assert.deepEqual(j.partidas.map((p) => p.id), [a.id]);
  assert.equal(P.juntar(desfeito, aparelho([a, { ...b, em: b.em + 2 }])).partidas.length, 2);
  // Limpou tudo: só fica o que veio depois.
  const limpo = aparelho([], null, { limpo: a.em });
  for (const j of [P.juntar(limpo, cheio), P.juntar(cheio, limpo)]) assert.deepEqual(j.partidas.map((p) => p.id), [b.id]);
  // Aparelho que acabou de entrar: as partidas dele ficam, e o que ele limpou antes não apaga as da conta.
  const entrando = P.juntar(aparelho([a]), aparelho([], null, { limpo: b.em }), true);
  assert.deepEqual(entrando.partidas.map((p) => p.id), [a.id]);
  assert.deepEqual(P.juntar(entrando, aparelho([], null, { limpo: b.em })).partidas.map((p) => p.id), [a.id]);
  assert.equal(P.juntar(aparelho([], null, { limpo: b.em }), cheio, true).partidas.length, 2);
});

test('a partida da conta nunca tira da tela outra que está no meio', () => {
  const minha = nova(['Ana', 'Beto']);
  P.marcar(minha, 0, 'n1', 1);
  const outra = { ...nova(['Caio', 'Dani']), id: minha.id + 9, em: minha.em + 9 };
  assert.equal(P.trocaPartida(minha, outra), false);
  assert.equal(P.trocaPartida(minha, { ...outra, id: minha.id }), true); // a mesma, marcada no outro aparelho
  assert.equal(P.trocaPartida(minha, { ...outra, id: minha.id, em: minha.em - 1 }), false);
  assert.equal(P.trocaPartida(nova(), { ...outra, em: Date.now() + 9999 }), true); // a minha nem começou
  assert.equal(P.trocaPartida(null, outra), true);
  assert.equal(P.trocaPartida(minha, null), false);
  encher(minha, 0, 50);
  encher(minha, 1);
  assert.equal(P.trocaPartida(minha, outra), true); // a minha terminou
});

test('nuvem estragada não derruba nem apaga', () => {
  const a = terminada({ Ana: 50, Beto: 0 });
  for (const ruim of [null, {}, [], 'x', { partidas: 3, tiradas: 'x', partida: { cartela: 'toString' } }, { tiradas: { limpo: 1e300, ids: { '<b>': 5, 7: 'x' } } }]) {
    const j = P.juntar(aparelho([a], nova()), ruim);
    assert.deepEqual([j.partidas.length, j.tiradas, j.partida.jogadores[0].nome], [1, { limpo: 0, ids: {} }, 'Ana']);
  }
  // Nome comprido ou com sinais entra como texto, no tamanho de sempre.
  const p = P.completarNuvem({ partida: { ...nova(), jogadores: [{ nome: '<img src=x onerror=alert(1)>' }, { nome: 'Beto' }] } }).partida;
  assert.equal(p.jogadores[0].nome.length, P.MAX_NOME);
});

test('a partida guardada antes de existir a hora da mudança usa a de quando começou', () => {
  const { em, ...antiga } = nova();
  assert.equal(P.completar(antiga).em, antiga.id);
  const { em: _, ...resumo } = terminada({ Ana: 50, Beto: 0 });
  assert.equal(P.completarPartidas([resumo])[0].em, resumo.quando);
});

test('partida estragada na lista é descartada, e as outras continuam', () => {
  const p = nova();
  encher(p, 0, 50);
  encher(p, 1, 0);
  const [boa] = P.registrar([], p, 1000);
  for (const ruim of [null, {}, 'x']) assert.deepEqual(P.completarPartidas(ruim), []);
  assert.deepEqual(P.completarPartidas([null, 3, { ...boa, quando: 'ontem' }, { ...boa, quando: 1e30 }, { ...boa, id: '<b>' }, { ...boa, jogadores: [{ nome: 'Ana', marcas: {} }, {}] }, boa]), [boa]);
});

test('o microfone sem apito espera ouvir toda marca que a cartela aceita', () => {
  for (const mesa of MESAS) {
    const p = nova(['Ana', 'Xurupita'], mesa);
    const v = P.vocabulario(p, CONHECIDAS);
    const palavras = new Set(v.frases.flatMap((f) => f.split(' ')));
    for (const c of P.casas(p)) {
      for (const pontos of [0, ...P.opcoes(p, c).map((o) => o.pontos)]) {
        const frase = `${P.porExtenso(pontos)} n${P.comArtigo(c)}`;
        assert.ok(v.frases.includes(frase), frase);
        assert.deepEqual(P.entender(p, P.arrumarOuvido(frase, v))?.marca, { id: c.id, pontos }, frase);
        assert.deepEqual(P.entender(p, `${pontos} n${P.comArtigo(c)}`)?.marca, { id: c.id, pontos }, frase);
      }
    }
    for (const x of ['mão', 'risca', 'marca', 'zero']) assert.ok(palavras.has(x), x);
    assert.ok(v.frases.includes('quatro num')); // "no um", dito depressa
    assert.deepEqual(P.entender(p, P.arrumarOuvido('quatro num', v))?.marca, { id: 'n1', pontos: 4 });
  }
});

test('a pergunta que chega sem o começo ainda vale, e a que parece conversa só se a pessoa insistir', () => {
  const p = nova(['Ana', 'Beto']);
  const v = P.vocabulario(p, null);
  const meia = (t) => { const m = P.meiaPergunta(P.arrumarOuvido(t, v)); return m && [m.certa, P.entender(p, m.texto)]; };
  for (const t of ['é bom', 'é bom agora', 'por que é bom agora']) assert.deepEqual(meia(t), [true, { j: 0, casas: null }], t);
  for (const t of ['é bom pro beto', 'por que é bom pro beto']) assert.deepEqual(meia(t), [true, { j: 1, casas: null }], t);
  for (const t of ['bom', 'bom agora', 'falta']) assert.deepEqual(meia(t), [false, { j: 0, casas: null }], t);
  assert.deepEqual(meia('bom pro beto'), [false, { j: 1, casas: null }]);
  // A pergunta sobre uma casa também perde o começo. Com o artigo é pergunta. Sem ele, ou com "boa", pode ser elogio.
  for (const [t, id] of [['bom o cinco', 'n5'], ['bom o um', 'n1'], ['bom a fula', 'fula'], ['a bom o seis', 'n6'], ['bom a quadra', 'quadra'], ['bom o general', 'general'], ['bom a sequência', 'sequencia']]) assert.deepEqual(meia(t), [true, { j: 0, casas: [id] }], t);
  for (const [t, id] of [['boa fula', 'fula'], ['boa a fula', 'fula'], ['bom general', 'general'], ['bom seis', 'n6']]) assert.deepEqual(meia(t), [false, { j: 0, casas: [id] }], t);
  for (const t of ['que bom', 'tá bom', 'muito bom', 'bom dia', 'ficou bom', 'isso é bom', 'é bom um café', 'é bom o dez', 'bom o dez', 'faltam', 'falta um', 'é boa', 'não é bom', 'é']) assert.equal(meia(t), null, t);
  // "É bom", uma pausa, "o cinco": é sobre o cinco, e não a lista. O dez não é casa, e aí o app fica quieto.
  for (const [t, id] of [['o cinco', 'n5'], ['a fula', 'fula'], ['o full', 'fula'], ['general', 'general']]) assert.deepEqual(P.escutar(p, [['é bom'], [t]]), { j: 0, casas: [id] }, t);
  for (const t of ['o dez', 'esse café']) assert.equal(P.escutar(p, [['é bom'], [t]]), null, t);
  for (const [t, id] of [['é bom o 5', 'n5'], ['é bom o full', 'fula'], ['é bom a fula', 'fula'], ['é boa a sequência', 'sequencia']]) assert.deepEqual(P.entender(p, t), { j: 0, casas: [id] }, t);
  // Inteiras, elas não precisam disso.
  assert.equal(P.entender(p, 'é bom'), null);
  assert.deepEqual(P.entender(p, 'é bom o três')?.casas, ['n3']);
});

test('sem a lista de palavras do modelo, vale o nome como foi escrito', () => {
  const p = nova(['Ana', 'Beto']);
  const v = P.vocabulario(p, null);
  assert.ok(v.frases.includes('o que falta pro beto') && v.frases.includes('[unk]'));
  assert.deepEqual(P.entender(p, P.arrumarOuvido('o que falta pro beto', v)), { j: 1, casas: null });
});
