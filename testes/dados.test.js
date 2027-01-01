// A leitura dos dados pela câmera e a melhor opção com eles. As fotos são desenhadas aqui: dados vistos de cima ou de lado, com borda e ruído.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/idioma.js');
require('../js/regras.js');
require('../js/dados.js');
require('../js/sugestao.js');
const P = globalThis.Placar;

const FACES = { 1: [[0, 0]], 2: [[1, 1], [-1, -1]], 3: [[1, 1], [0, 0], [-1, -1]], 4: [[1, 1], [-1, -1], [1, -1], [-1, 1]], 5: [[1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]], 6: [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0]] };
// Cada dado é [face, x, y, giro, cor], e sem `cor` vale a de todos.
const foto = (dados, { mesa = () => [40, 96, 62], corpo = [235, 232, 226], pino = [26, 26, 30], lado = 64, raio = 0.1, passo = 0.26, seis = 1 } = {}) => {
  const width = 640; const height = 480; const data = new Uint8ClampedArray(width * height * 4);
  let s = 7; const ruido = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s / 0x7fffffff - 0.5) * 12; };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let cor = mesa(x, y);
      for (const [face, cx, cy, giro = 0, tinta = {}] of dados) {
        const g = (giro * Math.PI) / 180;
        const a = ((x - cx) * Math.cos(g) + (y - cy) * Math.sin(g)) / lado; const b = ((y - cy) * Math.cos(g) - (x - cx) * Math.sin(g)) / lado;
        const m = Math.max(Math.abs(a), Math.abs(b));
        if (m > 0.5) continue;
        const cheio = tinta.corpo ?? corpo;
        cor = m > 0.47 ? cheio.map((c) => c * 0.7) : FACES[face].some(([p, q]) => Math.hypot(a - (p * passo) / (face === 6 ? seis : 1), b - q * passo * (face === 6 ? seis : 1)) < raio) ? tinta.pino ?? pino : cheio;
      }
      const i = (y * width + x) * 4; const r = ruido();
      data[i] = cor[0] + r; data[i + 1] = cor[1] + r; data[i + 2] = cor[2] + r; data[i + 3] = 255;
    }
  }
  return { data, width, height };
};
const lidos = (dados, op, quantos) => P.lerDados(foto(dados, op), quantos).dados.map((d) => d.face).sort().join('');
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

// O dono joga com cinco brancos e cinco pretos.
const PRETO = { corpo: [26, 26, 30], pino: [236, 236, 232] };
const DEZ = [[1, 110, 90, 12], [6, 210, 70, 20], [5, 310, 80, 5], [1, 420, 100, 40], [5, 530, 90, 62], [4, 100, 230, 8, PRETO], [3, 200, 240, 33, PRETO], [3, 320, 220, 15, PRETO], [5, 430, 250, 71, PRETO], [1, 540, 240, 25, PRETO]];

test('com dez dados, a câmera lê dois jogos de cores diferentes, separados ou encostados', () => {
  assert.equal(lidos(DEZ, {}, 10), '1113345556');
  assert.equal(lidos(DEZ.map(([f, , , , cor], i) => [f, 130 + 65 * (i % 5), 180 + 65 * Math.floor(i / 5), 0, i % 2 ? PRETO : {}]), {}, 10), '1113345556');
  assert.equal(lidos(DEZ.map(([f, x, y, g]) => [f, x, y, g]), {}, 10), '1113345556');
  // Faltando dado, não inventa: diz só os que viu.
  assert.equal(lidos(DEZ.slice(0, 8), {}, 10), '11334556');
});

test('com cinco dados, a câmera nunca lê mais de cinco, e também aceita cores misturadas', () => {
  assert.equal(lidos(DEZ), '11556'); // um jogo só, e não um pouco de cada
  assert.equal(lidos([DEZ[0], DEZ[1], DEZ[5], DEZ[6], DEZ[8]]), '13456');
});

test('mesa vazia não tem dado', () => {
  assert.equal(lidos([]), '');
  assert.equal(lidos([], {}, 10), '');
});

// Os mesmos dados, em pé na mesa e com as laterais aparecendo, vistos por uma câmera inclinada `graus` graus. Cada dado é [face, x, y, giro,
// cor], com x e y contados em dados, a partir do meio da foto. `y` cresce para longe de quem fotografa.
const LATERAIS = { 1: [2, 3, 5, 4], 2: [1, 4, 6, 3], 3: [1, 2, 6, 5], 4: [1, 5, 6, 2], 5: [1, 3, 6, 4], 6: [2, 4, 5, 3] };
const deLado = (dados, graus, { mesa = [70, 120, 74], corpo = [235, 232, 226], pino = [26, 26, 30], longe: D = 9, width = 900, height = 640, raio = 0.1, passo = 0.25 } = {}) => {
  const data = new Uint8ClampedArray(width * height * 4); const foco = 0.75 * width;
  const [s, c] = [Math.sin((graus * Math.PI) / 180), Math.cos((graus * Math.PI) / 180)];
  const olho = [0, -D * s, D * c];
  let n = 7; const ruido = () => { n = (n * 1103515245 + 12345) & 0x7fffffff; return (n / 0x7fffffff - 0.5) * 10; };
  const cubos = dados.map(([face, x, y, giro = 0, tinta = {}]) => { const g = (giro * Math.PI) / 180; const [cg, sg] = [Math.cos(g), Math.sin(g)]; const [ox, oy] = [olho[0] - x, olho[1] - y]; return { face, cg, sg, tinta, o: [ox * cg + oy * sg, oy * cg - ox * sg, olho[2] - 0.5] }; });
  const raioDe = (px, py) => {
    const [u, v] = [(px - width / 2) / foco, (py - height / 2) / foco];
    const [dx, dy, dz] = [u, s - v * c, -c - v * s]; // para a frente e para baixo
    let perto = Infinity; let cor = mesa;
    for (const { face, cg, sg, tinta, o } of cubos) {
      const d = [dx * cg + dy * sg, dy * cg - dx * sg, dz];
      let entra = -Infinity; let sai = Infinity; let eixo = 0;
      for (let i = 0; i < 3; i++) { const [a, b] = [(-0.5 - o[i]) / d[i], (0.5 - o[i]) / d[i]]; if (Math.min(a, b) > entra) { entra = Math.min(a, b); eixo = i; } sai = Math.min(sai, Math.max(a, b)); }
      if (entra > sai || entra >= perto || entra < 0) continue;
      perto = entra;
      const q = [0, 1, 2].map((i) => o[i] + d[i] * entra);
      const [a, b] = [0, 1, 2].filter((i) => i !== eixo).map((i) => q[i]);
      const vista = eixo === 2 ? face : LATERAIS[face][eixo * 2 + (q[eixo] > 0 ? 1 : 0)];
      const luz = eixo === 2 ? 1 : eixo === 1 ? 0.72 : 0.6;
      const tom = FACES[vista].some(([f, g]) => Math.hypot(a - f * passo, b - g * passo) < raio) ? tinta.pino ?? pino : tinta.corpo ?? corpo;
      cor = tom.map((t) => t * luz * (Math.max(Math.abs(a), Math.abs(b)) > 0.47 ? 0.85 : 1));
    }
    return cor;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [p, q] = [raioDe(x + 0.25, y + 0.25), raioDe(x + 0.75, y + 0.75)]; const i = (y * width + x) * 4; const r = ruido();
      for (let k = 0; k < 3; k++) data[i + k] = (p[k] + q[k]) / 2 + r;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
};
const NA_MESA = [[-2.6, 1.4, 12], [0.2, 1.9, 40], [2.7, 1.2, 77], [-1.5, -1.3, 63], [1.4, -1.5, 25]];
const facesDe = (leitura) => leitura.dados.map((d) => d.face).sort().join('');

test('de lado, a câmera lê a face de cima, e não as laterais', () => {
  for (const graus of [20, 35, 50]) {
    for (const faces of [[1, 2, 3, 4, 5], [6, 6, 5, 2, 1], [3, 3, 3, 4, 4]]) {
      const foto = deLado(faces.map((f, i) => [f, ...NA_MESA[i]]), graus);
      assert.equal(facesDe(P.lerDados(foto)), [...faces].sort().join(''), `${faces.join('')} a ${graus} graus`);
    }
  }
});

test('de lado e com dez dados de duas cores, a câmera também lê a face de cima', () => {
  const dez = [6, 2, 5, 1, 4, 3, 3, 6, 2, 5].map((f, i) => [f, -3 + 1.5 * (i % 5), i < 5 ? 1.1 : -1.1, 17 * i, i % 2 ? PRETO : {}]);
  const { dados } = P.lerDados(deLado(dez, 40, { longe: 10 }), 10);
  assert.equal(dados.map((d) => d.face).sort().join(''), '1223345566');
  // A moldura segue a face, e por isso vista de lado ela é mais larga do que alta.
  for (const { cantos } of dados) assert.ok(Math.max(...cantos.map((c) => c[0])) - Math.min(...cantos.map((c) => c[0])) > 1.1 * (Math.max(...cantos.map((c) => c[1])) - Math.min(...cantos.map((c) => c[1]))));
});

test('dado preto com muito reflexo não é aceito, e os outros continuam valendo', () => {
  const pretos = [[2, 130, 120, 0, PRETO], [3, 330, 110, 0, PRETO], [6, 520, 130, 0, PRETO], [5, 200, 330, 0, PRETO], [4, 420, 340, 0, PRETO]];
  const limpa = P.lerDados(foto(pretos));
  assert.equal(facesDe(limpa), '23456');
  assert.equal(limpa.reflexos.length, 0);
  // Uma faixa de luz no meio do quatro, sem tapar as bolinhas.
  const comLuz = foto(pretos);
  for (let y = 312; y < 368; y++) for (let x = 416; x < 424; x++) { const i = (y * comLuz.width + x) * 4; comLuz.data.fill(230, i, i + 3); }
  const lida = P.lerDados(comLuz);
  assert.deepEqual(lida.reflexos.map((d) => d.reflexo && Math.hypot(d.x - 420, d.y - 340) < 30), [true]);
  assert.equal(facesDe(lida), '2356');
});

test('a câmera acha o pedaço da foto com os dados e lê só ele', () => {
  const foto = deLado([2, 4, 6, 1, 5].map((f, i) => [f, ...NA_MESA[i]]), 40, { longe: 16, width: 1200, height: 900 });
  const onde = P.ondeEstao(P.lerDados(foto), foto.width, foto.height);
  const [x, y, l, a] = [Math.floor(onde.x), Math.floor(onde.y), Math.floor(onde.l), Math.floor(onde.a)];
  assert.ok(l < 0.8 * foto.width && a < 0.8 * foto.height);
  const pedaco = { width: l, height: a, data: new Uint8ClampedArray(l * a * 4) };
  for (let j = 0; j < a; j++) pedaco.data.set(foto.data.subarray(((y + j) * foto.width + x) * 4, ((y + j) * foto.width + x + l) * 4), j * l * 4);
  assert.equal(facesDe(P.lerDados(pedaco, 5, { x: foto.width / 2 - x, y: foto.height / 2 - y, foco: P.FOCO * foto.width })), '12456');
  assert.equal(P.ondeEstao({ bolinhas: [] }, 100, 100), null);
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
  assert.deepEqual(pontos('classica', [3, 4, 5, 6, 1]), { n1: 1, n3: 3, n4: 4, n5: 5, n6: 6, sequencia: 30 });
  assert.deepEqual(pontos('completa', [6, 1, 5, 3, 4]), { n1: 1, n3: 3, n4: 4, n5: 5, n6: 6, menor: 30, maior: 40, livre: 19 });
  assert.deepEqual(pontos('completa', [4, 5, 6, 1, 2]), { n1: 1, n2: 2, n4: 4, n5: 5, n6: 6, livre: 18 }); // a volta para no um
  assert.deepEqual(pontos('completa', [1, 2, 3, 4, 4]), { n1: 1, n2: 2, n3: 3, n4: 8, menor: 30, livre: 14 });
  assert.deepEqual(pontos('completa', [2, 2, 2, 2, 5]), { n2: 8, n5: 5, trinca: 13, quadra: 13, livre: 13 });
});

test('com dez dados, bastam cinco deles para a jogada, e os outros não atrapalham', () => {
  const dados = [1, 6, 5, 1, 5, 4, 3, 3, 5, 1];
  const pontos = (cartela, lista) => {
    const partida = { cartela, dados: 10, pontos: {}, boca: 0 };
    return Object.fromEntries(P.casas(partida).map((c) => [c.id, P.pontosCom(partida, c, lista)]).filter(([, n]) => n));
  };
  assert.deepEqual(pontos('classica', dados), { n1: 3, n3: 6, n4: 4, n5: 15, n6: 6, fula: 40, sequencia: 60 });
  assert.deepEqual(pontos('classica', [2, 2, 2, 2, 2, 2, 2, 3, 3, 3]), { n2: 14, n3: 9, fula: 40, quadra: 80, general: 100 });
  assert.deepEqual(pontos('classica', [6, 6, 6, 6, 6, 6, 6, 6, 6, 6]), { n6: 60, quadra: 80, general: 100 });
  assert.deepEqual(pontos('completa', [1, 1, 2, 3, 4, 5, 6, 6, 6, 6]), { n1: 2, n2: 2, n3: 3, n4: 4, n5: 5, n6: 24, trinca: 40, quadra: 40, fula: 50, menor: 60, maior: 80, livre: 40 });
  // Quais contam, um a um: os outros ficam apagados na folha.
  const casa = (id) => P.CARTELAS.classica.casas.find((c) => c.id === id);
  const contam = (id, lista) => P.contamEm(casa(id), lista).map((x, i) => (x ? lista[i] : '')).join('');
  assert.equal(contam('n1', dados), '111');
  assert.equal(contam('fula', dados), '55335');
  // Ler uma vez não pode estragar a leitura seguinte.
  for (let vez = 0; vez < 2; vez++) {
    assert.equal(contam('sequencia', [1, 1, 2, 3, 4, 5, 6, 6, 6, 6]), '23456');
    assert.equal(contam('sequencia', dados), '16543');
    assert.equal(contam('sequencia', [1, 1, 2, 2, 4, 4, 5, 5, 6, 6]), '');
  }
  assert.equal(contam('general', [2, 2, 2, 2, 2, 2, 2, 3, 3, 3]), '22222');
});

test('as duplas precisam de números diferentes, menos a sequência e o general', () => {
  const partida = { cartela: 'duplas', dados: 10, pontos: {}, boca: 5 };
  const feitas = (texto) => { const dados = [...texto].map(Number); return P.casas(partida).filter((c) => c.tipo === 'fixa' && P.pontosCom(partida, c, dados)).map((c) => c.id).join(' '); };
  assert.equal(feitas('3332211166'), 'fula fulaDupla');
  assert.equal(feitas('3332233322'), 'fula quadra general quadraDupla'); // a mesma fula duas vezes não vale como dupla
  assert.equal(feitas('3332211122'), 'fula quadra'); // o par se repete
  assert.equal(feitas('4444555526'), 'fula quadra quadraDupla');
  assert.equal(feitas('4444444412'), 'quadra general'); // duas quadras do mesmo número
  assert.equal(feitas('1234523456'), 'sequencia sequenciaDupla');
  assert.equal(feitas('1234512345'), 'sequencia sequenciaDupla');
  assert.equal(feitas('2345623456'), 'sequencia sequenciaDupla');
  assert.equal(feitas('1234562346'), 'sequencia'); // só um cinco
  // O um também vem depois do seis, no fim da sequência. A primeira é a do dono, que a câmera leu e o app não reconheceu.
  assert.equal(feitas('5432116543'), 'sequencia sequenciaDupla');
  assert.equal(feitas('3456123456'), 'sequencia sequenciaDupla');
  assert.equal(feitas('3456134561'), 'sequencia sequenciaDupla');
  assert.equal(feitas('4561245612'), ''); // sem o três não há sequência
  assert.equal(feitas('6666622222'), 'fula quadra general quadraDupla generalDuplo');
  assert.equal(feitas('6666666666'), 'quadra general generalDuplo');
  assert.equal(feitas('6666662222'), 'fula quadra general quadraDupla');
  // Todo lance de dez dados: a dupla feita sai de dados que estão na mesa, e a normal também dá.
  const de = { fulaDupla: ['fula', 10], sequenciaDupla: ['sequencia', 10], quadraDupla: ['quadra', 8], generalDuplo: ['general', 10] };
  const casa = (id) => P.casa(partida, id);
  for (let n = 0; n < 6 ** 8; n += 97) {
    const dados = [0, 1, 2, 3, 4, 5, 6, 7, 2, 5].map((i) => (Math.floor(n / 6 ** i) % 6) + 1);
    for (const [id, [normal, quantos]] of Object.entries(de)) {
      if (!P.pontosCom(partida, casa(id), dados)) continue;
      assert.ok(P.pontosCom(partida, casa(normal), dados), `${id} ${dados}`);
      assert.equal(P.contamEm(casa(id), dados).filter(Boolean).length, quantos, `${id} ${dados}`);
    }
  }
  // Na folha: as duas, cada uma com a sua de mão, que na dupla também dobra.
  const { da } = P.jogadasCom(partida, ['quadra', 'quadraDupla', 'generalDuplo'].map(casa), [...'4444555526'].map(Number));
  assert.deepEqual(da.map((x) => `${x.casa.id} ${x.pontos}${x.mao ? ' de mão' : ''}`), ['quadraDupla 80', 'quadraDupla 90 de mão', 'quadra 40', 'quadra 45 de mão']);
});

test('com dez dados e três lances, as duplas saem bem menos do que as normais', () => {
  const p = { cartela: 'duplas', dados: 10, pontos: {}, boca: 0 };
  const chance = (id) => P.quantoRende(p, [P.casa(p, id)]) / P.casa(p, id).pontos;
  for (const [id, certa] of [['fulaDupla', 0.472], ['sequenciaDupla', 0.242], ['quadraDupla', 0.444], ['generalDuplo', 0.035]]) assert.ok(Math.abs(chance(id) - certa) < 1e-3, `${id} ${chance(id)}`);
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
  perto(rende('maior', completa) / 40, 0.3212); // seria 0,2611 sem a 3-4-5-6-1
  // O prêmio de mão só entra no primeiro lance: seis gerais em 7776.
  perto(rende('general', { cartela: 'classica', pontos: {}, boca: 5 }), 50 * 0.04603 + (5 * 6) / 7776);
});

test('a que rende mais até o fim olha o que ainda vem, e não só os pontos de agora', () => {
  const partida = { cartela: 'classica', pontos: {}, boca: 5 };
  const melhor = (dados, ids, p = partida) => { const [m] = P.melhoresOpcoes(p, ids ? ids.split(' ').map((id) => P.casa(p, id)) : P.casas(p), dados); return `${m.casa.id} ${m.pontos}`; };
  assert.equal(melhor([2, 3, 3, 3, 6]), 'n3 9');
  assert.equal(melhor([3, 3, 3, 5, 5]), 'fula 20');
  assert.equal(melhor([5, 5, 5, 5, 2]), 'quadra 40');
  assert.equal(melhor([3, 3, 3, 3, 3]), 'general 50');
  // Um dado só no seis é desperdício: melhor marcar ou riscar o um.
  assert.equal(melhor([1, 2, 3, 4, 6]), 'n1 1');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n1 n6 general fula'), 'n1 0');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n6 general'), 'general 0');
  assert.equal(melhor([2, 3, 3, 4, 6], 'n5'), 'n5 0');
  // Com dez dados e três lances, o general sai em 78% das vezes: no começo ele espera, e com poucas casas não vale o risco.
  const dez = { cartela: 'classica', dados: 10, pontos: {}, boca: 10 };
  const general = [2, 2, 2, 2, 2, 1, 3, 4, 6, 6];
  assert.equal(melhor(general, null, dez), 'n2 10');
  assert.equal(melhor(general, 'n2 general', dez), 'general 100');
  assert.equal(melhor([1, 1, 1, 1, 1, 1, 2, 3, 4, 6], 'n1 n6 fula', dez), 'n1 6');
  // Vale para os valores de uma partida antiga.
  assert.equal(melhor([3, 3, 3, 5, 5], 'fula n3', { ...partida, pontos: { fula: 1 } }), 'n3 9');
  // As escolhidas são sempre das que aparecem na folha, e a segunda só vem quando dá mais pontos agora.
  for (const [cartela, quantos] of [['classica', 5], ['completa', 5], ['classica', 10], ['completa', 10], ['duplas', 10]]) {
    const p = { cartela, dados: quantos, pontos: {}, boca: P.CARTELAS[cartela].boca };
    for (let n = 0; n < 6 ** 5; n += 11) {
      const dados = [0, 1, 2, 3, 4, 2, 0, 4, 1, 3].slice(0, quantos).map((i) => (Math.floor(n / 6 ** i) % 6) + 1);
      const casas = P.casas(p).filter((_, i) => (n >> (i % 7)) & 1 || i === n % 10);
      const [m, agora] = P.melhoresOpcoes(p, casas, dados); const r = P.jogadasCom(p, casas, dados);
      assert.ok(m.pontos ? r.da.some((x) => x.casa === m.casa && x.pontos === m.pontos) : r.riscar.includes(m.casa), `${cartela} ${dados}`);
      const mais = Math.max(0, ...r.da.filter((x) => !x.mao).map((x) => x.pontos));
      assert.equal((agora ?? m).pontos, mais, `${cartela} ${dados}`);
      assert.equal(Boolean(agora), m.pontos < mais, `${cartela} ${dados}`);
      if (agora) assert.ok(r.da.some((x) => x.casa === agora.casa) && (agora.perde === null || agora.perde > 0), `${cartela} ${dados}`);
    }
  }
});

test('quando render até o fim e fazer mais pontos agora não são a mesma jogada, vêm as duas', () => {
  const p = { cartela: 'classica', dados: 10, pontos: {}, boca: 10 };
  const ver = (dados, ids, mesa = p) => P.melhoresOpcoes(mesa, ids ? ids.split(' ').map((id) => P.casa(mesa, id)) : P.casas(mesa), dados);
  const curto = (lista) => lista.map((x) => `${x.casa.id} ${x.pontos}`).join(', ');
  const general = [2, 2, 2, 2, 2, 1, 3, 4, 6, 6];
  assert.equal(curto(ver(general)), 'n2 10, general 100');
  // O que a segunda perde é a diferença do que as duas rendem até o fim.
  const casas = P.casas(p); const sem = (id) => P.quantoRende(p, casas.filter((c) => c.id !== id));
  const [, agora] = ver(general);
  assert.ok(Math.abs(agora.perde - (10 + sem('n2') - 100 - sem('general'))) < 1e-9);
  // Se são a mesma, vem uma só.
  assert.equal(curto(ver(general, 'n2 general')), 'general 100');
  // Com cinco dados também, e a que rende mais pode ser riscar.
  assert.equal(curto(ver([2, 3, 3, 4, 6], 'n1 n6 general fula', { ...p, dados: 5, boca: 5 })), 'n1 0, n6 6');
  // Nada para marcar: só a de riscar.
  assert.equal(curto(ver([2, 3, 3, 4, 6], 'n5 general', { ...p, dados: 5, boca: 5 })).split(', ').length, 1);
  // Na conta aproximada, sem o número.
  const cheia = ver([3, 4, 4, 4, 4, 5, 5, 6, 6, 6], null, { cartela: 'completa', dados: 10, pontos: {}, boca: 0 });
  assert.equal(curto(cheia), 'quadra 47, menor 60');
  assert.equal(cheia[1].perde, null);
});

test('com dez dados e três lances, o general sai em 78% das rodadas', () => {
  const p = { cartela: 'classica', dados: 10, pontos: {}, boca: 0 };
  assert.ok(Math.abs(P.quantoRende(p, [P.casa(p, 'general')]) / 100 - 0.77936) < 1e-4);
});
