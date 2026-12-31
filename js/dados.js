// Lê os dados de uma foto, os cinco ou os dez da partida, sem biblioteca. Não toca no DOM, porque os testes carregam no Node.
// Primeiro acha as bolinhas. Depois procura os desenhos do dado (as faces de 1 a 6) nelas, e não quem está perto de quem: assim dois
// dados encostados não viram um só.
(() => {
  const P = (globalThis.Placar ??= {});

  const PASSO = 8; // de quantos em quantos tons de cinza a foto é cortada
  const mediana = (l) => { const o = [...l].sort((a, b) => a - b); return o[o.length >> 1] ?? 0; };

  // Cinza, com um borrão leve para tirar o chuvisco.
  const emCinza = ({ data, width: L, height: A }) => {
    const c = new Uint8Array(L * A);
    for (let i = 0, k = 0; i < c.length; i++, k += 4) c[i] = (data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29) >> 8;
    const s = new Uint8Array(c);
    for (let y = 1; y < A - 1; y++) {
      for (let x = 1, i = y * L + 1; x < L - 1; x++, i++) {
        s[i] = (4 * c[i] + 2 * (c[i - 1] + c[i + 1] + c[i - L] + c[i + L]) + c[i - L - 1] + c[i - L + 1] + c[i + L - 1] + c[i + L + 1]) >> 4;
      }
    }
    return s;
  };

  // As manchas redondas mais escuras (sinal 1) ou mais claras (-1) do que o que está em volta. Acrescenta os pontos da foto por tom,
  // juntando os vizinhos, e olha a forma de cada mancha a cada PASSO. A que fica redonda por vários tons seguidos é bolinha.
  const acharBolinhas = (cinza, L, A, sinal) => {
    const n = L * A;
    const tom = (i) => (sinal > 0 ? cinza[i] : 255 - cinza[i]);
    const conta = new Uint32Array(257);
    for (let i = 0; i < n; i++) conta[tom(i) + 1]++;
    for (let t = 0; t < 256; t++) conta[t + 1] += conta[t];
    const ordem = new Uint32Array(n);
    const vaga = conta.slice();
    for (let i = 0; i < n; i++) ordem[vaga[tom(i)]++] = i;

    const pai = new Int32Array(n).fill(-1);
    const area = new Int32Array(n);
    const x0 = new Int16Array(n); const x1 = new Int16Array(n); const y0 = new Int16Array(n); const y1 = new Int16Array(n);
    const visto = new Uint8Array(n);
    const raiz = (i) => { while (pai[i] !== i) { pai[i] = pai[pai[i]]; i = pai[i]; } return i; };
    const juntar = (a, b) => {
      a = raiz(a); b = raiz(b);
      if (a === b) return;
      if (area[a] < area[b]) [a, b] = [b, a];
      pai[b] = a; area[a] += area[b];
      if (x0[b] < x0[a]) x0[a] = x0[b];
      if (x1[b] > x1[a]) x1[a] = x1[b];
      if (y0[b] < y0[a]) y0[a] = y0[b];
      if (y1[b] > y1[a]) y1[a] = y1[b];
    };

    const maior = Math.max(L, A) / 26;
    const menorArea = 13;
    const maiorArea = Math.PI * maior * maior;
    const fotos = [];
    for (let nivel = 1, t = PASSO; t <= 256; t += PASSO, nivel++) {
      const de = conta[t - PASSO]; const ate = conta[t];
      for (let k = de; k < ate; k++) {
        const i = ordem[k]; const x = i % L; const y = (i / L) | 0;
        pai[i] = i; area[i] = 1; x0[i] = x1[i] = x; y0[i] = y1[i] = y;
        if (x > 0 && pai[i - 1] >= 0) juntar(i, i - 1);
        if (x < L - 1 && pai[i + 1] >= 0) juntar(i, i + 1);
        if (y > 0 && pai[i - L] >= 0) juntar(i, i - L);
        if (y < A - 1 && pai[i + L] >= 0) juntar(i, i + L);
      }
      for (let k = de; k < ate; k++) {
        const r = raiz(ordem[k]);
        if (visto[r] === nivel) continue;
        visto[r] = nivel;
        if (area[r] < menorArea || area[r] > maiorArea || !x0[r] || !y0[r] || x1[r] === L - 1 || y1[r] === A - 1) continue;
        const w = x1[r] - x0[r] + 1; const h = y1[r] - y0[r] + 1;
        if (w > 2.4 * h || h > 2.4 * w || area[r] < 0.5 * w * h) continue;
        let sx = 0; let sy = 0; let sxx = 0; let syy = 0; let sxy = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0, i = (y0[r] + y) * L + x0[r]; x < w; x++, i++) if (pai[i] >= 0 && raiz(i) === r) { sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
        }
        const a = area[r]; const mx = sx / a; const my = sy / a;
        const cxx = sxx / a - mx * mx + 1 / 12; const cyy = syy / a - my * my + 1 / 12; const cxy = sxy / a - mx * my;
        const det = cxx * cyy - cxy * cxy; const meia = (cxx + cyy) / 2; const dif = Math.sqrt(Math.max(0, meia * meia - det));
        const cheia = a / (4 * Math.PI * Math.sqrt(Math.max(det, 1e-6))); // 1 em qualquer elipse cheia
        const achatada = Math.sqrt(Math.max(0, meia - dif) / (meia + dif)); // 1 no círculo
        if (cheia < 0.86 || achatada < 0.5) continue;
        // Quadradinho de toalha xadrez: os cantos ficam mais longe do centro do que em uma elipse, onde o máximo é 4.
        let canto = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0, i = (y0[r] + y) * L + x0[r]; x < w; x++, i++) if (pai[i] >= 0 && raiz(i) === r) { const p = x - mx; const q = y - my; canto = Math.max(canto, (p * p * cyy - 2 * p * q * cxy + q * q * cxx) / det); }
        }
        if (canto > 4.7 * (1 + 0.7 / Math.sqrt(a / Math.PI)) ** 2) continue;
        fotos.push({ x: x0[r] + mx, y: y0[r] + my, r: Math.sqrt(a / Math.PI), achatada, nivel });
      }
    }

    // A mesma mancha em vários tons vira uma bolinha só.
    const LADO = 12;
    const grade = new Map();
    const grupos = [];
    for (const f of fotos) {
      const cx = Math.floor(f.x / LADO); const cy = Math.floor(f.y / LADO);
      let dono = null;
      for (let dy = -1; dy <= 1 && !dono; dy++) {
        for (let dx = -1; dx <= 1 && !dono; dx++) {
          dono = grade.get((cy + dy) * 10000 + cx + dx)?.find((g) => {
            const u = g.at(-1);
            return f.nivel > u.nivel && Math.hypot(u.x - f.x, u.y - f.y) < 0.45 * u.r + 0.5 && f.r < 2 * u.r;
          }) ?? null;
        }
      }
      if (dono) { dono.push(f); continue; }
      const g = [f];
      grupos.push(g);
      const chave = cy * 10000 + cx;
      if (!grade.has(chave)) grade.set(chave, []);
      grade.get(chave).push(g);
    }
    // Entre um tom e outro ela pode não mudar nada, e aí não aparece na lista: o contraste é a distância do primeiro ao último.
    return grupos.map((g) => ({ ...g[g.length >> 1], contraste: (g.at(-1).nivel - g[0].nivel + 1) * PASSO, sinal })).filter((p) => p.contraste >= 2 * PASSO);
  };

  // ---------- Das bolinhas aos dados ----------
  // O dado tem o centro `x`, `y` e dois eixos, `u` e `v`, do tamanho da distância entre bolinhas vizinhas. Os cantos ficam em ±u±v.
  // Cada fabricante faz bolinha de um tamanho e mais perto ou mais longe da borda: por isso a borda é medida (`meio`), e não calculada.
  const FACES = {
    1: [[0, 0]], 2: [[1, 1], [-1, -1]], 3: [[1, 1], [0, 0], [-1, -1]], 4: [[1, 1], [-1, -1], [1, -1], [-1, 1]],
    5: [[1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]], 6: [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0]],
  };
  // Os pontos da face, com a distância de cada um até a bolinha mais próxima.
  const GRADE = [-1.45, -0.97, -0.5, 0, 0.5, 0.97, 1.45];
  const AMOSTRAS = Object.fromEntries(Object.entries(FACES).map(([face, pinos]) => [face, GRADE.flatMap((a) => GRADE.map((b) => [a, b, Math.min(...pinos.map(([p, q]) => Math.hypot(p - a, q - b)))]))]));

  // A cor em um ponto, como [vermelho, verde, azul, cinza], na média com os quatro vizinhos. Fora da foto, null.
  const coresDe = ({ data, width: L, height: A }) => (x, y) => {
    const i = Math.round(x); const j = Math.round(y);
    if (i < 1 || j < 1 || i >= L - 1 || j >= A - 1) return null;
    const k = (j * L + i) * 4;
    const [r, g, b] = [k, k + 1, k + 2].map((c) => (2 * data[c] + data[c - 4] + data[c + 4] + data[c - 4 * L] + data[c + 4 * L]) / 6);
    return [r, g, b, 0.3 * r + 0.59 * g + 0.11 * b];
  };
  const corMedia = (cores) => [0, 1, 2, 3].map((c) => mediana(cores.map((x) => x[c])));
  const longe = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

  // Entre as bolinhas tem que ter dado: a mesma cor em todo o resto da face. Devolve a cor e a parte da face que tem essa cor.
  const corpo = (cor, d, r) => {
    const amostras = [];
    for (const [a, b, dist] of AMOSTRAS[d.face]) {
      if (dist < r / d.d + 0.2) continue;
      const c = cor(d.x + a * d.u[0] + b * d.v[0], d.y + a * d.u[1] + b * d.v[1]);
      if (!c) return null;
      amostras.push(c);
    }
    const base = corMedia(amostras);
    const contraste = d.pinos[0].sinal * (base[3] - mediana(d.pinos.map((p) => cor(p.x, p.y)?.[3] ?? base[3])));
    if (contraste < 20) return null;
    return { cor: base, contraste, inteiro: amostras.filter((c) => longe(c, base) < Math.max(20, 0.34 * contraste)).length / amostras.length };
  };

  // O dado acaba logo depois das bolinhas: uma quina, uma sombra ou a mesa. É o que separa um dado de uma toalha de bolinhas. Sai do
  // centro para todos os lados e anota onde a cor deixa de ser a do dado.
  const RAIOS = 32;
  const VOLTA = Array.from({ length: RAIOS }, (_, i) => { const g = ((i + 0.5) * 2 * Math.PI) / RAIOS; return [Math.cos(g), Math.sin(g)]; });
  // Cada um dos quatro lados tem a sua medida. Vale a segunda menor: visto de viés, o lado que continua na lateral do dado, da mesma cor,
  // parece mais longe. `firme` é a parte da volta que concorda com o próprio lado.
  const medirLados = (lados) => {
    const medidas = lados.map((l) => (l.length >= 4 ? mediana(l) : null)).filter((m) => m !== null).sort((a, b) => a - b);
    if (medidas.length < 2) return { meio: 0, firme: 0 };
    const meio = medidas[1];
    return { meio, firme: lados.reduce((s, l) => { const m = mediana(l); return s + l.filter((x) => Math.abs(x - m) < 0.13 * meio && x < 1.6 * meio).length; }, 0) / RAIOS };
  };
  const ladoDe = (c, s) => (Math.abs(c) > Math.abs(s) ? (c > 0 ? 0 : 2) : s > 0 ? 1 : 3);
  const borda = (cor, d, corDoDado, contraste, r) => {
    const limite = Math.max(14, 0.1 * contraste);
    const passo = Math.min(0.08, 0.7 / d.d);
    const de = Math.min(1.75, Math.max(1.5, 1 + (r + 2.2) / d.d)); // depois da bolinha do canto
    const lados = [[], [], [], []];
    for (const [c, s] of VOLTA) {
      const k = Math.max(Math.abs(c), Math.abs(s));
      for (let m = de; m < 3.1; m += passo) {
        const t = cor(d.x + (m / k) * (c * d.u[0] + s * d.v[0]), d.y + (m / k) * (c * d.u[1] + s * d.v[1]));
        if (!t || longe(t, corDoDado) > limite) { lados[ladoDe(c, s)].push(m); break; }
      }
    }
    const { meio, firme } = medirLados(lados);
    return { meio: (meio || 2.07) * d.d, firme };
  };

  // Procura rápida por perto de um ponto.
  const LOTE = 32;
  const indice = (bolinhas) => {
    const m = new Map();
    for (const p of bolinhas) { const k = Math.floor(p.y / LOTE) * 10000 + Math.floor(p.x / LOTE); if (m.has(k)) m.get(k).push(p); else m.set(k, [p]); }
    return (x, y, ate) => {
      const achados = [];
      for (let j = Math.floor((y - ate) / LOTE); j <= Math.floor((y + ate) / LOTE); j++) {
        for (let i = Math.floor((x - ate) / LOTE); i <= Math.floor((x + ate) / LOTE); i++) for (const p of m.get(j * 10000 + i) ?? []) if (Math.hypot(p.x - x, p.y - y) < ate) achados.push(p);
      }
      return achados;
    };
  };

  // A distância entre as bolinhas, em raios, vai de GROSSA (bolinha grande) a FINA (bolinha pequena).
  const FINA = 3.7;
  const GROSSA = 1.5;
  const doisOuMais = (bolinhas, cor) => {
    const achados = [];
    const vizinhas = indice(bolinhas);
    const perto = (x, y, ate, r) => vizinhas(x, y, ate).filter((p) => p.r > 0.65 * r && p.r < 1.5 * r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    bolinhas.forEach((p, i) => { p.n = i; });
    for (const a of bolinhas) {
      for (const b of vizinhas(a.x, a.y, 2 * Math.SQRT2 * FINA * 1.25 * a.r)) {
        if (b.n <= a.n) continue;
        const r = (a.r + b.r) / 2;
        const meia = Math.hypot(a.x - b.x, a.y - b.y) / 2; // meia diagonal
        const d = meia / Math.SQRT2;
        if (d < 0.9 * GROSSA * r || d > 1.1 * FINA * r || a.r > 1.4 * b.r || b.r > 1.4 * a.r) continue;
        const x = (a.x + b.x) / 2; const y = (a.y + b.y) / 2;
        const ax = a.x - x; const ay = a.y - y;
        const centro = perto(x, y, 0.3 * d, r);
        // A outra diagonal, com folga para a foto tirada um pouco de lado: tem o mesmo centro, quase o mesmo tamanho e quase 90 graus.
        const outra = vizinhas(x, y, 1.47 * meia).filter((p) => {
          if (p === a || p === b || p.r < 0.65 * r || p.r > 1.5 * r) return false;
          const px = p.x - x; const py = p.y - y; const m = Math.hypot(px, py);
          return m > 0.68 * meia && Math.abs(ax * px + ay * py) < 0.52 * m * meia && ax * py - ay * px > 0;
        }).map((p) => [p, perto(2 * x - p.x, 2 * y - p.y, 0.32 * d, r)]).find(([, q]) => q);
        let face; let pinos; let u; let v;
        if (outra) {
          const [e, f] = outra;
          const ex = (e.x - f.x) / 2; const ey = (e.y - f.y) / 2;
          u = [(ax + ex) / 2, (ay + ey) / 2]; v = [(ax - ex) / 2, (ay - ey) / 2];
          pinos = [a, b, e, f];
          const meios = [u, v].map(([mx, my]) => [perto(x + mx, y + my, 0.32 * d, r), perto(x - mx, y - my, 0.32 * d, r)]);
          const lado = meios.findIndex(([p, q]) => p && q);
          if (centro) { face = 5; pinos.push(centro); } else if (lado >= 0) { face = 6; pinos.push(...meios[lado]); if (lado) [u, v] = [v, u]; } else face = 4;
        } else {
          u = [(ax - ay) / 2, (ay + ax) / 2]; v = [(ax + ay) / 2, (ay - ax) / 2];
          pinos = centro ? [a, b, centro] : [a, b];
          face = centro ? 3 : 2;
        }
        const det = u[0] * v[1] - u[1] * v[0];
        const lados = [Math.hypot(...u), Math.hypot(...v)];
        const comprido = lados[1] / lados[0];
        if (face === 6 ? comprido < 0.85 || comprido > 2 : comprido < 0.7 || comprido > 1.43) continue;
        const dado = { face, x, y, u, v, d: Math.sqrt(Math.abs(det)), pinos };
        if (dado.d < GROSSA * r || dado.d > FINA * r) continue;
        // Bolinha sobrando dentro do dado: o desenho é outro.
        const sobra = vizinhas(x, y, 2.4 * meia).some((p) => {
          if (pinos.includes(p) || p.r < 0.6 * r || p.r > 2 * r || p.contraste < 0.4 * a.contraste) return false;
          const px = p.x - x; const py = p.y - y;
          return Math.abs((px * v[1] - py * v[0]) / det) < 1.4 && Math.abs((u[0] * py - u[1] * px) / det) < 1.4;
        });
        if (sobra) continue;
        const face1 = corpo(cor, dado, r);
        if (!face1 || face1.inteiro < 0.8) continue;
        // O seis costuma ser mais comprido do que largo, mas o dado é quadrado.
        const quadrado = face === 6 ? { ...dado, u: u.map((c) => (c * dado.d) / lados[0]), v: v.map((c) => (c * dado.d) / lados[1]) } : dado;
        const beira = borda(cor, quadrado, face1.cor, face1.contraste, r);
        const raios = pinos.map((p) => p.r);
        const torto = (centro ? Math.hypot(centro.x - x, centro.y - y) / d : 0) + 0.5 * (Math.max(...raios) / Math.min(...raios) - 1) + (outra ? 0 : Math.abs(a.achatada - b.achatada));
        achados.push({ ...dado, r, meio: beira.meio, cor: face1.cor, certeza: face1.inteiro * (0.3 + 0.7 * Math.min(1, beira.firme / 0.65)) * Math.max(0.3, 1 - torto) });
      }
    }
    return achados;
  };

  // O um é uma bolinha sozinha, e por isso precisa da borda do dado em volta: experimenta o quadrado em cada giro e fica com o que
  // encaixa melhor. Sem achar a borda (dado branco em toalha branca) fica `solto`, e só vale junto de outros dados iguais a ele.
  const uns = (bolinhas, cor) => {
    const vizinhas = indice(bolinhas);
    return bolinhas.flatMap((p) => umDe(p, cor, (raio) => vizinhas(p.x, p.y, raio).some((q) => q !== p && q.r > 0.6 * p.r && q.r < 1.6 * p.r && q.achatada > 0.68 && q.contraste > 0.4 * p.contraste)));
  };
  const umDe = (p, cor, temOutra) => {
    if (p.achatada < 0.68) return [];
    const anel = VOLTA.map(([c, s]) => cor(p.x + (p.r + 2 + 0.5 * p.r) * c, p.y + (p.r + 2 + 0.5 * p.r) * s));
    if (anel.includes(null)) return [];
    const base = corMedia(anel);
    const contraste = p.sinal * (base[3] - cor(p.x, p.y)[3]);
    if (contraste < 24) return [];
    const limite = Math.max(14, 0.1 * contraste);
    const doDado = (c) => c && longe(c, base) < limite;
    if (anel.filter((c) => longe(c, base) < Math.max(20, 0.2 * contraste)).length < 0.9 * RAIOS) return [];
    const TETO = 11 * p.r;
    const alcance = VOLTA.map(([c, s]) => { for (let m = 1.5 * p.r + 2; m < TETO; m += 0.8) if (!doDado(cor(p.x + m * c, p.y + m * s))) return m; return Infinity; });
    let melhor = { firme: 0 };
    for (let giro = 0; giro < 90; giro += 6) {
      const g = (giro * Math.PI) / 180;
      const lados = [[], [], [], []];
      alcance.forEach((m, i) => {
        if (m === Infinity) return;
        const w = ((i + 0.5) * 2 * Math.PI) / RAIOS - g; const c = Math.cos(w); const s = Math.sin(w);
        lados[ladoDe(c, s)].push(m * Math.max(Math.abs(c), Math.abs(s)));
      });
      const medida = medirLados(lados);
      if (medida.firme > melhor.firme) melhor = { ...medida, u: [Math.cos(g), Math.sin(g)] };
    }
    const achado = { face: 1, x: p.x, y: p.y, r: p.r, pinos: [p], cor: base };
    const cercado = melhor.firme >= 0.45 && melhor.meio > 2.4 * p.r && melhor.meio < 7.5 * p.r;
    // Com outra bolinha na mesma face, não é um. Sem a borda, a conta é pelo tamanho da bolinha. O solto vai sempre junto, porque entre
    // dados pretos encostados a borda achada pode ser a do vizinho.
    const solto = temOutra(4.2 * p.r) ? [] : [{ ...achado, meio: 0, certeza: 0.4 }];
    if (!cercado || temOutra(0.8 * melhor.meio)) return solto;
    return [{ ...achado, u: melhor.u, meio: melhor.meio, certeza: 0.3 + 0.7 * Math.min(1, melhor.firme / 0.7) }, ...solto];
  };

  // ---------- Quais são os dados de verdade ----------
  // Dois achados no mesmo lugar, ou com uma bolinha em comum: só um pode ser dado.
  const briga = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.82 * (a.meio + b.meio) || a.pinos.some((p) => b.pinos.includes(p));
  const FIRME = 0.6; // certeza de quem não precisa de ajuda para entrar
  const somar = (dados) => dados.reduce((s, d) => s + d.peso, 0);

  // Os achados que combinam com o modelo `m`: mesma cor, mesmo tamanho e bolinhas iguais. Do que pesa mais para o que pesa menos.
  const parecidos = (achados, m) => achados.flatMap((h) => {
    if (h.pinos[0].sinal !== m.pinos[0].sinal) return [];
    const meio = h.meio || m.meio;
    const tamanho = Math.abs(Math.log(meio / m.meio));
    const tinta = longe(h.cor, m.cor);
    const bola = h.r / meio / (m.r / m.meio);
    if (tamanho > 0.29 || tinta > (h.meio ? 70 : 35) || bola < 0.68 || bola > (h.face === 1 ? 2 : m.face === 1 ? 1.2 : 1.45)) return [];
    const contraste = Math.min(1, mediana(h.pinos.map((p) => p.contraste)) / 64);
    return [{ ...h, meio, peso: (h.pinos.length + 0.4) * h.certeza * contraste * (1 - tamanho) * (1 - tinta / 160) }];
  }).sort((a, b) => b.peso - a.peso).slice(0, 200);

  // Um jeito rápido de juntar os que não brigam: sempre o de maior peso primeiro.
  const juntarRapido = (lista) => { const dados = []; for (const h of lista) if (!dados.some((d) => briga(d, h))) dados.push(h); return dados; };

  // O jeito certo: o conjunto que pesa mais, sem ninguém brigando. Em cada turma todos brigam entre si, e dela só sai um: a soma do maior
  // de cada turma é o teto do que ainda dá para juntar.
  const juntarMelhor = (lista) => {
    const brigam = lista.map((a) => lista.map((b) => briga(a, b)));
    const turmas = [];
    const turma = lista.map((_, i) => { let t = turmas.findIndex((outros) => outros.every((k) => brigam[i][k])); if (t < 0) t = turmas.push([]) - 1; turmas[t].push(i); return t; });
    let melhor = { peso: 0, quais: [] };
    let passos = 0;
    const tentar = (restam, quais, peso) => {
      if (peso > melhor.peso) melhor = { peso, quais };
      if (!restam.length || passos++ > 1500) return;
      const vistas = new Set();
      let teto = peso;
      for (const i of restam) if (!vistas.has(turma[i])) { vistas.add(turma[i]); teto += lista[i].peso; }
      if (teto <= melhor.peso + 1e-9) return;
      const [i, ...outros] = restam;
      tentar(outros.filter((k) => !brigam[i][k]), [...quais, i], peso + lista[i].peso);
      tentar(outros, quais, peso);
    };
    tentar(lista.map((_, i) => i), [], 0);
    return melhor.quais.map((i) => lista[i]);
  };

  // Os dados de uma cor. Cada achado firme serve de modelo uma vez, e fica o grupo que explica mais bolinhas. A conta rápida diz quais
  // modelos merecem a conta certa.
  const grupo = (achados, serve) => {
    const modelos = achados.filter((h) => h.meio && serve(h)).sort((a, b) => b.pinos.length * b.certeza - a.pinos.length * a.certeza).slice(0, 80);
    return modelos.map((m) => { const lista = parecidos(achados, m); return { lista, peso: somar(juntarRapido(lista)) }; })
      .sort((a, b) => b.peso - a.peso).slice(0, 4).map(({ lista }) => juntarMelhor(lista))
      .reduce((a, b) => (somar(b) > somar(a) ? b : a), []);
  };

  // Primeiro o maior grupo de dados iguais. Se ainda faltam dados, os de outra cor, se tiverem mais ou menos o mesmo tamanho: com dez, a mesa
  // costuma misturar dois jogos. Os de certeza baixa só entram por último, para completar.
  const escolher = (achados, quantos) => {
    const dados = []; const fracos = [];
    let sobra = achados;
    let meio = 0;
    while (dados.length < quantos) {
      const outraCor = dados.length > 0;
      const novos = grupo(sobra, (h) => (outraCor ? h.certeza > (h.face === 1 ? 0.85 : FIRME) && Math.abs(Math.log(h.meio / meio)) < 0.35 : h.certeza > 0.45));
      const firmes = novos.filter((d) => d.certeza > FIRME).sort((a, b) => b.peso - a.peso);
      fracos.push(...novos.filter((d) => d.certeza <= FIRME));
      if (!firmes.length) break;
      dados.push(...firmes);
      meio ||= mediana(firmes.map((d) => d.meio));
      sobra = sobra.filter((h) => !firmes.some((d) => briga(d, { ...h, meio: h.meio || meio })));
    }
    dados.splice(quantos);
    for (const h of fracos.sort((a, b) => b.peso - a.peso)) if (dados.length < quantos && !dados.some((d) => briga(d, h))) dados.push(h);
    return { dados, peso: somar(dados) };
  };

  // `foto` é como o getImageData devolve: { data, width, height }, e `quantos` são os dados do jogo. Eles vêm de cima para baixo e da
  // esquerda para a direita.
  P.lerDados = (foto, quantos = 5) => {
    const { width: L, height: A } = foto;
    const cinza = emCinza(foto);
    const cor = coresDe(foto);
    const bolinhas = [1, -1].map((sinal) => acharBolinhas(cinza, L, A, sinal).sort((a, b) => b.contraste - a.contraste).slice(0, 1500));
    const { dados, peso } = escolher(bolinhas.flatMap((b) => [...doisOuMais(b, cor), ...uns(b, cor)]), quantos);
    return {
      dados: dados.map(({ face, x, y, meio, u, certeza }) => ({ face, x, y, lado: 2 * meio, angulo: u ? Math.atan2(u[1], u[0]) : null, certeza })).sort((a, b) => a.y - b.y || a.x - b.x),
      peso, bolinhas: bolinhas.flat(),
    };
  };

  // ---------- O que os dados dão ----------
  const contar = (dados) => { const vezes = [0, 0, 0, 0, 0, 0]; for (const d of dados) vezes[d - 1]++; return vezes; };
  // As faces de `n` dados que fazem a jogada, ou null. Com dez dados na mesa, bastam cinco deles.
  const iguais = (vezes, n) => { const f = vezes.findLastIndex((v) => v >= n); return f < 0 ? null : Array(n).fill(f + 1); };
  const tem = (vezes, usar) => contar(usar).every((n, i) => vezes[i] >= n);
  // As sequências de cinco. Na mesa do dono, o um também vem depois do seis, mas só no fim: 3-4-5-6-1.
  const SEQUENCIAS = [[2, 3, 4, 5, 6], [1, 2, 3, 4, 5], [3, 4, 5, 6, 1]];
  const DUAS_SEQUENCIAS = SEQUENCIAS.flatMap((a, i) => SEQUENCIAS.slice(i).map((b) => [...a, ...b]));
  const sequencia = (vezes) => SEQUENCIAS.find((usar) => tem(vezes, usar)) ?? null;
  const JOGADAS = {
    fula: (vezes) => { const tres = iguais(vezes, 3); const dois = tres && iguais(vezes.map((v, i) => (i === tres[0] - 1 ? 0 : v)), 2); return dois && [...tres, ...dois]; },
    sequencia, maior: sequencia, menor: (vezes) => [[3, 4, 5, 6], [2, 3, 4, 5], [1, 2, 3, 4]].find((usar) => tem(vezes, usar)) ?? null,
    trinca: (vezes) => iguais(vezes, 3), quadra: (vezes) => iguais(vezes, 4), general: (vezes) => iguais(vezes, 5), livre: () => [],
    // As duplas, de números diferentes: 3-3-3-2-2 com 1-1-1-6-6, e 4-4-4-4 com 5-5-5-5. As sequências podem ser iguais, e o general duplo
    // também vale com os dez dados iguais.
    fulaDupla: (vezes) => {
      const tres = [6, 5, 4, 3, 2, 1].filter((f) => vezes[f - 1] >= 3).slice(0, 2);
      const dois = [6, 5, 4, 3, 2, 1].filter((f) => vezes[f - 1] >= 2 && !tres.includes(f)).slice(0, 2);
      return tres.length + dois.length < 4 ? null : [...tres.flatMap((f) => [f, f, f]), ...dois.flatMap((f) => [f, f])];
    },
    sequenciaDupla: (vezes) => DUAS_SEQUENCIAS.find((usar) => tem(vezes, usar)) ?? null,
    quadraDupla: (vezes) => { const quatro = [6, 5, 4, 3, 2, 1].filter((f) => vezes[f - 1] >= 4).slice(0, 2); return quatro.length < 2 ? null : quatro.flatMap((f) => [f, f, f, f]); },
    generalDuplo: (vezes) => { const usar = vezes.flatMap((v, i) => Array(5 * Math.floor(v / 5)).fill(i + 1)); return usar.length < 10 ? null : usar; },
  };

  // Quantos pontos estes dados fazem na casa. Zero se não fazem a jogada. `vezes` é quantos deram cada face, do um ao seis.
  P.pontosDe = (partida, casa, vezes) => {
    if (casa.tipo === 'numero') return vezes[casa.face - 1] * casa.face;
    if (!JOGADAS[casa.id](vezes)) return 0;
    return casa.tipo === 'soma' ? vezes.reduce((s, v, i) => s + v * (i + 1), 0) : P.valor(partida, casa);
  };
  P.pontosCom = (partida, casa, dados) => P.pontosDe(partida, casa, contar(dados));

  // Quais destes dados contam para os pontos da casa, um a um. Na casa que soma, todos.
  P.contamEm = (casa, dados) => {
    if (casa.tipo !== 'fixa') return dados.map((d) => casa.tipo === 'soma' || d === casa.face);
    const usar = [...(JOGADAS[casa.id](contar(dados)) ?? [])]; // uma cópia, porque a lista das sequências é uma só e aqui ela é gasta
    return dados.map((d) => { const k = usar.indexOf(d); if (k >= 0) usar.splice(k, 1); return k >= 0; });
  };

  // O que estes dados dão nestas casas, do que vale mais para o que vale menos, e as que só dá para riscar. A jogada de mão vem
  // logo depois da mesma jogada sem o prêmio.
  P.jogadasCom = (partida, casas, dados) => {
    const contas = casas.map((casa) => ({ casa, pontos: P.pontosCom(partida, casa, dados) }));
    return {
      da: contas.filter((x) => x.pontos).sort((a, b) => b.pontos - a.pontos)
        .flatMap((x) => (x.casa.tipo === 'fixa' && partida.boca > 0 ? [x, { ...x, pontos: x.pontos + P.premio(partida, x.casa), mao: true }] : [x])),
      riscar: contas.filter((x) => !x.pontos).map((x) => x.casa),
    };
  };
})();
