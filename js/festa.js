// A festa: confete em forma de dado e de papel. Só desenha por cima e some sozinha.
(() => {
  const P = (globalThis.Placar ??= {});
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const PINOS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const GRAVIDADE = 900; // pontos da tela por segundo, ao quadrado
  const sorteio = (de, ate) => de + Math.random() * (ate - de);

  // `segundos` é por quanto tempo cai confete novo. Os últimos ainda terminam de cair. Quando o aparelho pede menos movimento,
  // o confete é outro: menos peças, que descem devagar e retas, sem girar.
  P.confete = (segundos = 1.6) => {
    const manso = calmo.matches;
    document.querySelector('.confete')?.remove();
    const tela = Object.assign(document.createElement('canvas'), { className: 'confete' });
    tela.setAttribute('aria-hidden', 'true');
    document.body.append(tela);
    // A folha do resultado fica acima de tudo, e só um popover passa por cima dela.
    try { tela.popover = 'manual'; tela.showPopover(); } catch { tela.removeAttribute('popover'); }
    const { innerWidth: largura, innerHeight: altura } = window;
    const nitidez = Math.min(2, devicePixelRatio || 1);
    Object.assign(tela, { width: largura * nitidez, height: altura * nitidez });
    const c = tela.getContext('2d');
    const estilo = getComputedStyle(document.documentElement);
    const cor = (nome) => estilo.getPropertyValue(nome).trim();
    const [papel, tinta, ...cores] = ['--festa-dado', '--festa-pino', '--destaque', '--festa-1', '--festa-2', '--festa-3', '--festa-4'].map(cor);

    const nova = () => ({
      x: sorteio(0, largura), y: -20, vx: sorteio(-60, 60), vy: sorteio(40, 260), giro: sorteio(0, 6), gira: sorteio(-5, 5), vira: sorteio(0, 6),
      face: Math.random() < .35 ? 1 + Math.floor(sorteio(0, 6)) : 0, cor: cores[Math.floor(sorteio(0, cores.length))], tamanho: sorteio(9, 14),
      ...(manso && { vx: 0, vy: sorteio(230, 340), gira: 0, vira: 0 }),
    });
    const desenhar = (p) => {
      c.setTransform(nitidez, 0, 0, nitidez, p.x * nitidez, p.y * nitidez);
      c.rotate(p.giro);
      if (!p.face) {
        c.scale(1, Math.cos(p.vira)); // o papel vira no ar
        c.fillStyle = p.cor;
        c.fillRect(-p.tamanho / 2, -p.tamanho / 3.5, p.tamanho, p.tamanho / 1.75);
        return;
      }
      const lado = p.tamanho * 1.9;
      c.fillStyle = papel;
      c.beginPath();
      if (c.roundRect) c.roundRect(-lado / 2, -lado / 2, lado, lado, lado / 4.5); else c.rect(-lado / 2, -lado / 2, lado, lado);
      c.fill();
      c.fillStyle = tinta;
      for (const i of PINOS[p.face]) { c.beginPath(); c.arc(((i % 3) - 1) * lado / 4, (Math.floor(i / 3) - 1) * lado / 4, lado / 10, 0, 7); c.fill(); }
    };

    let pecas = [];
    let antes = performance.now();
    const fim = antes + segundos * 1000;
    let falta = 0; // peças a soltar neste quadro
    const passo = (agora) => {
      if (!tela.isConnected) return; // veio outra festa
      const t = Math.min(.05, (agora - antes) / 1000);
      antes = agora;
      if (agora < fim) for (falta += (manso ? 35 : 70) * t; falta >= 1; falta--) pecas.push(nova());
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, tela.width, tela.height);
      for (const p of pecas) {
        if (!manso) { p.vy = Math.min(p.vy + GRAVIDADE * t, 420); p.vira += 7 * t; }
        p.x += p.vx * t; p.y += p.vy * t; p.giro += p.gira * t;
        desenhar(p);
      }
      pecas = pecas.filter((p) => p.y < altura + 30);
      if (pecas.length || agora < fim) requestAnimationFrame(passo); else tela.remove();
    };
    requestAnimationFrame(passo);
  };
})();
