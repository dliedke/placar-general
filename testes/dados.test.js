// A leitura dos dados pela câmera e a melhor opção com eles. As fotos são desenhadas aqui: dados vistos de cima, com borda e ruído.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/regras.js');
require('../js/dados.js');
require('../js/sugestao.js');
const P = globalThis.Placar;

const FACES = { 1: [[0, 0]], 2: [[1, 1], [-1, -1]], 3: [[1, 1], [0, 0], [-1, -1]], 4: [[1, 1], [-1, -1], [1, -1], [-1, 1]], 5: [[1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]], 6: [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0]] };
const foto = (dados, { mesa = () => [40, 96, 62], corpo = [235, 232, 226], pino = [26, 26, 30], lado = 64, raio = 0.1, passo = 0.26, seis = 1 } = {}) => {
  const width = 640; const height = 480; const data = new Uint8ClampedArray(width * height * 4);
  let s = 7; const ruido = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s / 0x7fffffff - 0.5) * 12; };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let cor = mesa(x, y);
      for (const [face, cx, cy, giro = 0] of dados) {
        const g = (giro * Math.PI) / 180;
        const a = ((x - cx) * Math.cos(g) + (y - cy) * Math.sin(g)) / lado; const b = ((y - cy) * Math.cos(g) - (x - cx) * Math.sin(g)) / lado;
        const m = Math.max(Math.abs(a), Math.abs(b));
        if (m > 0.5) continue;
        cor = m > 0.47 ? corpo.map((c) => c * 0.7) : FACES[face].some(([p, q]) => Math.hypot(a - (p * passo) / (face === 6 ? seis : 1), b - q * passo * (face === 6 ? seis : 1)) < raio) ? pino : corpo;
      }
      const i = (y * width + x) * 4; const r = ruido();
      data[i] = cor[0] + r; data[i + 1] = cor[1] + r; data[i + 2] = cor[2] + r; data[i + 3] = 255;
    }
  }
  return { data, width, height };
};
const lidos = (dados, op) => P.lerDados(foto(dados, op)).dados.map((d) => d.face).sort().join('');
const ESPALHADOS = [[100, 110, 12], [300, 90, 40], [520, 130, 77], [180, 330, 63], [430, 350, 25]];
const espalhar = (faces) => faces.map((f, i) => [f, ...ESPALHADOS[i]]);

test('a câmera lê os cinco dados, virados de qualquer jeito', () => {
  for (const faces of [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6], [6, 6, 6, 6, 6], [1, 1, 1, 1, 1], [4, 4, 4, 2, 2]]) assert.equal(lidos(espalhar(faces)), faces.join('').split('').sort().join(''));
});

test('a câmera lê dado de outra cor e em toalha estampada', () => {
  assert.equal(lidos(espalhar([1, 3, 4, 6, 6]), { corpo: [170, 26, 34], pino: [240, 238, 232] }), '13466');
  assert.equal(lidos(espalhar([2, 3, 4, 5, 5]), { mesa: (x, y) => [[236, 232, 226], [214, 112, 108], [186, 40, 44]][(Math.floor(x / 56) & 1) + (Math.floor(y / 56) & 1)] }), '23455');
});

// Os dados do dono: pretos, com a bolinha grande e perto da vizinha, e o seis mais comprido do que largo.
test('a câmera lê dado de bolinha grande', () => {
  const op = { corpo: [16, 16, 18], pino: [236, 236, 232], mesa: () => [184, 186, 178], raio: 0.115, passo: 0.218, seis: 1.2 };
  for (const faces of [[2, 3, 3, 3, 6], [1, 2, 4, 5, 6], [2, 2, 2, 2, 1], [6, 6, 5, 4, 4]]) assert.equal(lidos(espalhar(faces), op), [...faces].sort().join(''));
  assert.equal(lidos([[2, 180, 200], [1, 245, 200], [6, 310, 200], [2, 180, 265], [3, 245, 265]], op), '12236');
});

test('dados encostados não viram um só', () => {
  assert.equal(lidos([[4, 180, 200], [4, 245, 200], [6, 310, 200], [2, 180, 265], [5, 245, 265]]), '24456');
  assert.equal(lidos([[1, 180, 200], [1, 245, 200], [3, 310, 200], [6, 375, 200], [6, 440, 200]]), '11366');
});

test('mesa vazia não tem dado', () => {
  assert.equal(lidos([]), '');
});

test('os pontos de cinco dados em cada casa', () => {
  const pontos = (cartela, dados) => {
    const partida = { cartela, pontos: {}, boca: P.CARTELAS[cartela].boca };
    return Object.fromEntries(P.casas(partida).map((c) => [c.id, P.pontosCom(partida, c, dados)]).filter(([, n]) => n));
  };
  assert.deepEqual(pontos('classica', [3, 5, 3, 5, 3]), { n3: 9, n5: 10, fula: 20 });
  assert.deepEqual(pontos('classica', [6, 2, 5, 3, 4]), { n2: 2, n3: 3, n4: 4, n5: 5, n6: 6, sequencia: 30 });
  assert.deepEqual(pontos('classica', [1, 2, 3, 4, 6]), { n1: 1, n2: 2, n3: 3, n4: 4, n6: 6 });
  assert.deepEqual(pontos('classica', [6, 6, 6, 6, 6]), { n6: 30, quadra: 40, general: 50 });
  assert.deepEqual(pontos('completa', [1, 2, 3, 4, 4]), { n1: 1, n2: 2, n3: 3, n4: 8, menor: 30, livre: 14 });
  assert.deepEqual(pontos('completa', [2, 2, 2, 2, 5]), { n2: 8, n5: 5, trinca: 13, quadra: 13, livre: 13 });
});

test('com os dados lidos, a folha oferece só o que dá para marcar, e o resto para riscar', () => {
  const partida = { cartela: 'classica', pontos: {}, boca: 5 };
  const casas = P.casas(partida);
  const ver = (abertas, dados, p = partida) => { const r = P.jogadasCom(p, abertas, dados); return [r.da.map((x) => `${x.casa.id} ${x.pontos}${x.mao ? ' de mão' : ''}`).join(', '), r.riscar.map((c) => c.id).join(' ')]; };
  assert.deepEqual(ver(casas, [3, 5, 3, 5, 3]), ['fula 20, fula 25 de mão, n5 10, n3 9', 'n1 n2 n4 n6 sequencia quadra general']);
  assert.deepEqual(ver(casas.filter((c) => c.id !== 'fula' && c.id !== 'n5'), [3, 5, 3, 5, 3]), ['n3 9', 'n1 n2 n4 n6 sequencia quadra general']);
  assert.deepEqual(ver(casas.filter((c) => c.tipo === 'fixa'), [1, 1, 2, 4, 6]), ['', 'fula sequencia quadra general']);
  assert.deepEqual(ver(casas, [6, 6, 6, 6, 6], { ...partida, boca: 0 })[0], 'general 50, quadra 40, n6 30');
  // Tudo o que aparece é um valor que a cartela aceita.
  for (const cartela of ['classica', 'completa']) {
    const p = { cartela, pontos: {}, boca: P.CARTELAS[cartela].boca };
    for (let n = 0; n < 6 ** 5; n += 7) {
      const dados = [0, 1, 2, 3, 4].map((i) => (Math.floor(n / 6 ** i) % 6) + 1);
      for (const x of P.jogadasCom(p, P.casas(p), dados).da) assert.ok(P.opcoes(p, x.casa).some((o) => o.pontos === x.pontos), `${cartela} ${dados} ${x.casa.id} ${x.pontos}`);
    }
  }
});

test('quanto cada casa ainda rende bate com as chances conhecidas do jogo de três lances', () => {
  const rende = (id, p) => P.quantoRende(p, [P.casa(p, id)]);
  const completa = { cartela: 'completa', pontos: {}, boca: 0 };
  const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} e não ${b}`);
  for (let f = 1; f <= 6; f++) perto(rende(`n${f}`, completa), 5 * f * (1 - (5 / 6) ** 3));
  perto(rende('general', completa) / 50, 0.04603);
  perto(rende('maior', completa) / 40, 0.2611);
  // O prêmio de mão só entra no primeiro lance: seis gerais em 7776.
  perto(rende('general', { cartela: 'classica', pontos: {}, boca: 5 }), 50 * 0.04603 + (5 * 6) / 7776);
});

test('a melhor opção olha o que ainda vem, e não só os pontos de agora', () => {
  const partida = { cartela: 'classica', pontos: {}, boca: 5 };
  const melhor = (dados, ids, p = partida) => { const m = P.melhorOpcao(p, ids ? ids.split(' ').map((id) => P.casa(p, id)) : P.casas(p), dados); return `${m.casa.id} ${m.pontos}`; };
  assert.equal(melhor([2, 3, 3, 3, 6]), 'n3 9');
  assert.equal(melhor([3, 3, 3, 5, 5]), 'fula 20');
  assert.equal(melhor([5, 5, 5, 5, 2]), 'quadra 40');
  assert.equal(melhor([3, 3, 3, 3, 3]), 'general 50');
  // Um dado só no seis é desperdício: melhor marcar ou riscar o um.
  assert.equal(melhor([1, 2, 3, 4, 6]), 'n1 1');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n1 n6 general fula'), 'n1 0');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n6 general'), 'general 0');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n5'), 'n5 0');
  // Vale para os valores de uma partida antiga.
  assert.equal(melhor([3, 3, 3, 5, 5], 'fula n3', { ...partida, pontos: { fula: 1 } }), 'n3 9');
  // A escolhida é sempre uma das que aparecem na folha.
  for (const cartela of ['classica', 'completa']) {
    const p = { cartela, pontos: {}, boca: P.CARTELAS[cartela].boca };
    for (let n = 0; n < 6 ** 5; n += 11) {
      const dados = [0, 1, 2, 3, 4].map((i) => (Math.floor(n / 6 ** i) % 6) + 1);
      const casas = P.casas(p).filter((_, i) => (n >> (i % 7)) & 1 || i === n % 10);
      const m = P.melhorOpcao(p, casas, dados); const r = P.jogadasCom(p, casas, dados);
      assert.ok(m.pontos ? r.da.some((x) => x.casa === m.casa && x.pontos === m.pontos) : r.riscar.includes(m.casa), `${cartela} ${dados}`);
    }
  }
});
