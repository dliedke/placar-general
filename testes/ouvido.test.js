// O microfone não pode ficar surdo no meio do jogo. Aqui o navegador, o som e o Vosk são de mentira, e falham do jeito que os celulares falham.
const { test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const navegador = { userAgent: 'Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Mobile Safari/537.36' };
Object.defineProperty(globalThis, 'navigator', { value: navegador, configurable: true });
Object.defineProperty(performance, 'now', { value: () => Date.now(), configurable: true });

// ---------- Reconhecimento do navegador ----------
let sessoes = [];
class Reconhecimento {
  start() { sessoes.push(this); }
  abort() { this.cortado = true; }
  stop() { this.cortado = true; }
  abre() { this.onstart?.(); }
  fecha(erro) { if (erro) this.onerror?.({ error: erro }); this.onend?.(); }
  ouve(...frases) { this.onresult?.({ results: frases.map((f) => [{ transcript: f }]) }); }
}
globalThis.SpeechRecognition = Reconhecimento;

// ---------- Som e Vosk ----------
let microfones = [];
let modelos = [];
let semMicrofone = 0; // quantos pedidos de microfone ainda falham
navegador.mediaDevices = { getUserMedia: async () => {
  if (semMicrofone > 0) { semMicrofone--; throw Object.assign(new Error('ocupado'), { name: 'NotReadableError' }); }
  const faixa = { muted: false, readyState: 'live', stop() { this.readyState = 'ended'; } };
  return { getTracks: () => [faixa], getAudioTracks: () => [faixa] };
} };
globalThis.AudioContext = class {
  constructor({ sampleRate = 48000 } = {}) { Object.assign(this, { sampleRate, state: 'running', destination: {} }); }
  createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  createScriptProcessor() { const no = { connect() {}, disconnect() {} }; microfones.push(no); return no; }
  async resume() {} async suspend() {} async close() {}
};
globalThis.indexedDB = { open: () => { const pedido = {}; queueMicrotask(() => pedido.onerror()); return pedido; } };
let vosk = 'bom'; // ou 'quebrado', que responde com erro
globalThis.Vosk = { Model: class {
  constructor() {
    modelos.push(this);
    this.worker = { terminate: () => { this.desligado = true; } };
    this.KaldiRecognizer = class {
      ouvintes = {};
      on(nome, f) { this.ouvintes[nome] = f; }
      remove() {}
      acceptWaveformFloat() { this.ouvintes[vosk === 'bom' ? 'partialresult' : 'error']({ result: { partial: '' } }); }
    };
  }
  on(nome, f) { if (nome === 'load') queueMicrotask(() => f({ result: true })); }
  terminate() { this.desligado = true; }
} };

for (const a of ['idioma', 'regras', 'gracas', 'perguntas', 'estado', 'voz', 'ouvido', 'vocabulario', 'ouvido-local']) require(`../js/${a}.js`);
const P = globalThis.Placar;
const partida = P.novaPartida({ nomes: ['Ana', 'Beto'] });
const entender = (trechos) => P.escutar(partida, trechos);

beforeEach(() => {
  sessoes = []; microfones = []; modelos = []; semMicrofone = 0; vosk = 'bom';
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e9 });
});
afterEach(() => mock.timers.reset());

// Aos poucos, porque um relógio aberto dentro de outro conta a partir do fim do passo.
const passar = (ms) => { for (let i = 0; i < ms; i += 100) mock.timers.tick(100); };

const ligarNavegador = () => {
  const visto = { pedidos: [], falhas: [], aberto: false };
  const ouvir = P.criarOuvido({ entender, aoPerguntar: (p) => visto.pedidos.push(p), aoFalhar: (e) => visto.falhas.push(e), aoOuvir: (sim) => { visto.aberto = sim; } });
  ouvir(true);
  return Object.assign(visto, { ouvir });
};
// Uma frase entendida, do começo ao fim, para o microfone saber que ele funciona neste aparelho.
const umaFrase = (frase = 'nove no três') => {
  const s = sessoes.at(-1);
  s.abre(); s.ouve(frase); passar(1000); s.fecha('aborted'); passar(500);
};

test('do navegador: a ordem entendida não se perde quando a mesma frase volta sem a alternativa que serviu', () => {
  const m = ligarNavegador();
  const s = sessoes.at(-1);
  const ouve = (...alternativas) => s.onresult({ results: [alternativas.map((transcript) => ({ transcript }))] });
  s.abre();
  ouve('marque dele', 'marque 16 no 4');
  passar(300);
  ouve('marque dele', 'marque dele aí');
  passar(1000);
  s.fecha('aborted');
  assert.deepEqual(m.pedidos.map((p) => p.marca), [{ id: 'n4', pontos: 16 }]);
  // Se a frase mudou, vale a nova: era conversa.
  passar(500);
  const t = sessoes.at(-1);
  t.abre();
  t.ouve('12 no 3');
  passar(300);
  t.ouve('12 no 3 quase');
  passar(3000);
  assert.equal(t.cortado, undefined);
});

test('do navegador: a sessão que fica pendurada sem avisar nada é trocada por outra', () => {
  const m = ligarNavegador();
  umaFrase();
  const pendurada = sessoes.at(-1);
  pendurada.abre();
  passar(19000);
  assert.equal(sessoes.at(-1), pendurada);
  passar(4000); // manda fechar, e ela nem responde
  assert.ok(pendurada.cortado);
  assert.notEqual(sessoes.at(-1), pendurada);
  umaFrase('doze no quatro');
  assert.equal(m.pedidos.length, 2);
  pendurada.fecha(); // o aviso atrasado da velha não atrapalha a nova
  assert.equal(m.falhas.length, 0);
});

test('do navegador: sinal de vida deixa a sessão aberta, para não apitar à toa', () => {
  ligarNavegador();
  umaFrase();
  const s = sessoes.at(-1);
  s.abre();
  for (let i = 0; i < 6; i++) { passar(15000); (i % 2 ? s.onspeechstart : s.onsoundend)(); }
  assert.ok(!s.cortado);
});

test('do navegador: o que não abre é pedido de novo, mas a primeira vez espera a permissão', () => {
  ligarNavegador();
  passar(60000);
  assert.equal(sessoes.length, 1); // a pessoa ainda está lendo o pedido de permissão
  umaFrase();
  const antes = sessoes.length;
  passar(13000);
  assert.equal(sessoes.length, antes + 1);
});

const semInternet = () => { const quantas = sessoes.length; sessoes.at(-1).fecha('network'); for (let i = 0; i < 160 && sessoes.length === quantas; i++) mock.timers.tick(100); };

test('do navegador: a internet que cai por um instante não desliga o microfone que já funcionou', () => {
  const m = ligarNavegador();
  umaFrase();
  for (let i = 0; i < 4; i++) { semInternet(); }
  assert.equal(m.falhas.length, 0);
  umaFrase('doze no quatro');
  assert.equal(m.pedidos.length, 2);
  for (let i = 0; i < 10; i++) { semInternet(); }
  assert.deepEqual(m.falhas, ['network']); // não volta mesmo: avisa
});

test('do navegador: sem internet desde o começo, avisa na hora', () => {
  const m = ligarNavegador();
  sessoes.at(-1).fecha('network');
  assert.deepEqual(m.falhas, ['network']);
});

test('do navegador: depois do eco, a continuação da mesma frase ainda vale', () => {
  const m = ligarNavegador();
  m.ouvir.respondeu(entender([['o três é bom']]));
  const s = sessoes.at(-1);
  s.abre();
  s.ouve('o três é bom');
  passar(1500);
  assert.equal(m.pedidos.length, 0);
  s.ouve('o três é bom');
  s.ouve('o três é bom doze no quatro');
  passar(1100);
  s.fecha('aborted');
  assert.equal(m.pedidos.length, 1);
  assert.equal(m.pedidos[0].marca.id, 'n4');
});

const calma = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const ligarLocal = async () => {
  const visto = { falhas: [], abertos: () => microfones.length };
  const ouvir = P.criarOuvidoLocal({ partida: () => partida, comGracas: () => true, comMarcas: () => true, entender, aoPerguntar() {}, aoFalhar: (e) => visto.falhas.push(e), aoPronto: () => ouvir(true) });
  await Promise.all([ouvir.preparar(), calma()]);
  ouvir(true);
  await calma();
  return Object.assign(visto, { ouvir });
};
// O som chega em pedaços de um quarto de segundo.
const tocarSom = async (segundos, valor) => {
  for (let i = 0; i < segundos * 4; i++) {
    microfones.at(-1).onaudioprocess?.({ inputBuffer: { getChannelData: () => new Float32Array(4096).fill(valor) } });
    mock.timers.tick(250);
    await calma();
  }
};

test('sem apito: no Android, microfone que só manda zeros é trocado, e cada vez com mais calma', async () => {
  const m = await ligarLocal();
  await tocarSom(20, 0.0001); // sala quieta não é microfone morto
  assert.equal(m.abertos(), 1);
  await tocarSom(12, 0);
  assert.equal(m.abertos(), 2);
  await tocarSom(60, 0); // se for mesmo um aparelho que zera o silêncio, não fica abrindo sem parar
  assert.ok(m.abertos() <= 4, `abriu ${m.abertos()}`);
  assert.equal(m.falhas.length, 0);
});

test('sem apito: abre outro microfone de tempos em tempos', async () => {
  const m = await ligarLocal();
  await tocarSom(115, 0.0001);
  assert.equal(m.abertos(), 1);
  await tocarSom(10, 0.0001);
  assert.equal(m.abertos(), 2);
});

test('sem apito: o Vosk que quebra é desligado, e entra outro no lugar', async () => {
  const m = await ligarLocal();
  await tocarSom(3, 0.0001);
  vosk = 'quebrado';
  semMicrofone = 1; // e outro app está com o microfone na hora
  await tocarSom(3, 0.0001);
  assert.ok(modelos[0].desligado);
  vosk = 'bom';
  await tocarSom(8, 0.0001);
  assert.ok(modelos.length > 1 && !modelos.at(-1).desligado);
  assert.equal(m.falhas.length, 0);
});

test('sem apito: o Vosk que não conserta nem carregando de novo desliga e avisa', async () => {
  const m = await ligarLocal();
  vosk = 'quebrado';
  await tocarSom(60, 0.0001);
  assert.deepEqual(m.falhas, ['']);
  assert.ok(modelos.length <= 4);
});
