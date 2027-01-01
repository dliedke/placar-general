// As contas pesadas, feitas fora da tela: ler os dados da foto e ver quanto as casas ainda rendem. Vão para dois Workers, que usam outros
// processadores do celular, e assim a imagem da câmera não trava. Este arquivo serve aos dois lados: na página, ele pede, e no Worker, faz.
(() => {
  const P = (globalThis.Placar ??= {});
  const TREINO = 3;
  const TAREFAS = { ler: (...com) => P.lerDados(...com), render: (...com) => P.fazerConta(...com) };

  // Uma foto de mentira: `n` dados pretos de bolinha branca, um pouco achatados, como vistos de lado, em uma mesa com um leve chuvisco.
  P.fotoDeTreino = (n) => {
    const width = 720; const height = 420; const data = new Uint8ClampedArray(4 * width * height);
    const pintar = (i, c) => { data[i] = data[i + 1] = data[i + 2] = c; data[i + 3] = 255; };
    for (let i = 0; i < width * height; i++) pintar(4 * i, 150 + ((i * 7919) % 13));
    const PINOS = [[[0, 0]], [[1, 1], [-1, -1]], [[1, 1], [0, 0], [-1, -1]], [[1, 1], [-1, -1], [1, -1], [-1, 1]], [[1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]], [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0]]];
    for (let d = 0; d < n; d++) {
      const cx = 90 + 130 * (d % 5); const cy = 130 + 150 * ((d / 5) | 0);
      for (let y = -36; y <= 36; y++) for (let x = -42; x <= 42; x++) {
        const bolinha = PINOS[d % 6].some(([a, b]) => Math.hypot(x - 21 * a, (y - 18 * b) / 0.86) < 9);
        pintar(4 * ((cy + y) * width + cx + x), bolinha ? 235 : 32);
      }
    }
    return { data, width, height };
  };

  if (typeof importScripts === 'function') {
    importScripts(...['idioma', 'regras', 'dados', 'sugestao'].map((a) => `${a}.js${location.search}`)); // na mesma versão
    addEventListener('message', ({ data: { n, tarefa, com } }) => {
      try { postMessage({ n, deu: TAREFAS[tarefa](...com) }); } catch (e) { postMessage({ n, erro: String(e) }); }
    });
    postMessage({ pronto: true });
    // O navegador só deixa o código rápido depois de usá-lo um pouco, e por isso a primeira leitura demorava o dobro. Ele treina com a foto
    // de mentira, aos poucos, para um pedido de verdade não ter que esperar.
    const treinar = (vezes) => { P.lerDados(P.fotoDeTreino(vezes % 2 ? 5 : 10), vezes % 2 ? 5 : 10); if (vezes > 1) setTimeout(() => treinar(vezes - 1), 50); };
    setTimeout(() => treinar(TREINO), 50);
    return;
  }

  const ONDE = globalThis.document?.currentScript?.src;
  const ESPERA = 1500; // com a internet ruim ele demora a chegar, e aí a própria página faz a conta

  // Um ajudante faz uma tarefa por vez, na ordem dos pedidos. Se o aparelho não deixa criar, ou se ele quebra, a página faz no lugar dele.
  const criarAjudante = () => {
    let worker = null; let n = 0;
    let veio = false; let chegou; let limite; // `limite` acaba quando ele chega, ou quando já se esperou demais
    const pedidos = new Map();
    const desistir = () => {
      worker?.terminate();
      worker = false;
      chegou();
      for (const refazer of [...pedidos.values()].map((p) => p.refazer)) refazer();
      pedidos.clear();
    };
    const preparar = () => {
      if (worker !== null) return;
      limite = new Promise((ok) => { chegou = ok; setTimeout(ok, ESPERA); });
      try {
        worker = new Worker(ONDE);
        worker.onerror = desistir;
        worker.onmessage = ({ data }) => {
          if (data.pronto) { veio = true; chegou(); return; }
          const pedido = pedidos.get(data.n);
          pedidos.delete(data.n);
          if (data.erro) pedido?.refazer(); else pedido?.ok(data.deu);
        };
      } catch { desistir(); }
    };
    return {
      preparar,
      ocupado: () => pedidos.size,
      pedir: async (tarefa, ...com) => {
        preparar();
        const este = ++n;
        const feito = new Promise((ok, falhou) => { pedidos.set(este, { ok, refazer: () => { try { ok(TAREFAS[tarefa](...com)); } catch (e) { falhou(e); } } }); });
        await limite;
        if (veio && worker) worker.postMessage({ n: este, tarefa, com });
        else { pedidos.get(este)?.refazer(); pedidos.delete(este); }
        return feito;
      },
    };
  };

  // São dois. Cada pedido vai para o que tem menos a fazer.
  const todos = [criarAjudante(), criarAjudante()];
  P.ajudantes = {
    preparar: () => todos.forEach((a) => a.preparar()),
    pedir: (...pedido) => todos.reduce((a, b) => (b.ocupado() < a.ocupado() ? b : a)).pedir(...pedido),
  };
})();
