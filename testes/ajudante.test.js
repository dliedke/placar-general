// As contas pesadas fora da tela (ajudante.js), com Workers de mentira: cada um é um mundo à parte, com os arquivos de verdade.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '..', 'js');
const ler = (a) => fs.readFileSync(path.join(JS, a), 'utf8');
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

// A página. `jeito` diz como os Workers dela se portam: 'bom', 'proibido' (o aparelho não deixa criar), 'quebrado' (não carrega) ou 'mudo' (nunca chega).
const abrirPagina = (jeito = 'bom') => {
  const feitas = []; const importados = [];
  class Worker {
    constructor(url) {
      if (jeito === 'proibido') throw new Error('não pode');
      if (jeito === 'quebrado') { setTimeout(() => this.onerror?.(), 5); return; }
      if (jeito === 'mudo') return;
      const { search } = new URL(url);
      const mandar = (data) => setTimeout(() => this.onmessage?.({ data: structuredClone(data) }), 0);
      const la = vm.createContext({ location: { search }, setTimeout: (f, ms) => (ms === 50 ? 0 : setTimeout(f, ms)), // sem o treino, que só aquece
        postMessage: mandar, addEventListener: (_, f) => { this.ouvir = f; }, importScripts: (...as) => as.forEach((a) => { importados.push(a); vm.runInContext(ler(a.split('?')[0]), la); }) });
      vm.runInContext(ler('ajudante.js'), la);
    }
    postMessage(data) { const copia = structuredClone(data); feitas.push([this, copia.tarefa]); setTimeout(() => this.ouvir({ data: copia }), 0); }
    terminate() {}
  }
  const aqui = vm.createContext({ document: { currentScript: { src: 'http://x/js/ajudante.js?v=7' }, documentElement: {}, addEventListener() {} }, navigator: { language: 'pt-BR' }, localStorage: { getItem: () => null }, Worker, setTimeout });
  for (const a of ['idioma', 'regras', 'estado', 'dados', 'sugestao', 'ajudante']) vm.runInContext(ler(`${a}.js`), aqui);
  return { P: aqui.Placar, feitas, importados };
};
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));

test('o ajudante lê a foto igual à página, com os arquivos da mesma versão', async () => {
  const { P, feitas, importados } = abrirPagina();
  const foto = P.fotoDeTreino(5);
  const lida = await P.ajudantes.pedir('ler', foto, 5);
  igual(lida, P.lerDados(foto, 5));
  assert.ok(lida.dados.length >= 3, 'a foto do treino tem que passar pelo leitor inteiro');
  assert.equal(feitas.length, 1);
  assert.deepEqual([...new Set(importados)], ['idioma.js?v=7', 'regras.js?v=7', 'dados.js?v=7', 'sugestao.js?v=7']);
});

test('dois pedidos juntos vão um para cada ajudante', async () => {
  const { P, feitas } = abrirPagina();
  const foto = P.fotoDeTreino(5);
  await Promise.all([P.ajudantes.pedir('ler', foto, 5), P.ajudantes.pedir('ler', foto, 5)]);
  assert.equal(new Set(feitas.map(([quem]) => quem)).size, 2);
});

test('a conta das melhores opções vem pronta do ajudante e dá o mesmo resultado', async () => {
  for (const dados of [5, 10]) {
    const { P } = abrirPagina(); const sozinha = abrirPagina().P;
    const partida = P.novaPartida({ nomes: ['Ana', 'Beto'], dados });
    const casas = P.casas(partida).slice(-6); const lance = Array.from({ length: dados }, (_, i) => [3, 3, 3, 5, 5][i % 5]);
    const feita = await P.ajudantes.pedir('render', partida, casas.map((c) => c.id));
    P.trazerConta(partida, feita);
    const certo = sozinha.melhoresOpcoes(partida, sozinha.casas(partida).slice(-6), lance);
    igual(P.melhoresOpcoes(partida, casas, lance), certo);
    // Conta de outra partida não pode entrar nesta.
    P.trazerConta(partida, { chave: 'outra', rende: feita.rende.map(() => 999) });
    igual(P.melhoresOpcoes(partida, casas, lance), certo);
  }
});

test('sem Worker, com ele quebrado ou que nunca chega, a própria página faz a conta', async () => {
  for (const jeito of ['proibido', 'quebrado', 'mudo']) {
    const { P, feitas } = abrirPagina(jeito);
    const foto = P.fotoDeTreino(5); const certo = P.lerDados(foto, 5);
    const de = Date.now();
    const lidas = await Promise.all([P.ajudantes.pedir('ler', foto, 5), P.ajudantes.pedir('ler', foto, 5)]);
    lidas.forEach((lida) => igual(lida, certo));
    igual(await P.ajudantes.pedir('ler', foto, 5), certo); // e continua funcionando depois
    assert.equal(feitas.length, 0, jeito);
    assert.ok(Date.now() - de < 4000, `${jeito} demorou demais`);
  }
});

test('o ajudante que quebra no meio de uma conta devolve o pedido para a página', async () => {
  const { P, feitas } = abrirPagina();
  const foto = P.fotoDeTreino(5);
  const pedido = P.ajudantes.pedir('ler', foto, 5);
  while (!feitas.length) await espera(1);
  const [worker] = feitas[0];
  worker.onmessage = null; // a resposta se perde
  worker.onerror();
  igual(await pedido, P.lerDados(foto, 5));
});
