// Lê os dados de uma foto, os cinco ou os dez da partida, sem biblioteca. Não toca no DOM, porque os testes carregam no Node.
// Primeiro acha as bolinhas. Depois procura os desenhos do dado (as faces de 1 a 6) nelas, e não quem está perto de quem: assim dois
// dados encostados não viram um só.
(() => {
  const P = (globalThis.Placar ??= {});

  const PASSO = 8; // de quantos em quantos tons de cinza a foto é cortada
  const mediana = (l) => { const o = Float64Array.from(l).sort(); return o[o.length >> 1] ?? 0; };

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
  // A mancha que encosta na beira da foto ou passa de `maior` nunca mais pode ser bolinha: cai na conta do `fundo`, e não se mede mais nada
  // nela. Como quase a foto toda vira fundo logo, e os pontos de cada tom entram linha por linha, a conta é bem mais rápida.
  const acharBolinhas = (cinza, L, A, sinal, maior) => {
    const n = L * A;
    const NIVEIS = 256 / PASSO;
    const tom = sinal > 0 ? (i) => cinza[i] : (i) => 255 - cinza[i];
    const conta = new Uint32Array(NIVEIS + 1);
    for (let i = 0; i < n; i++) conta[((tom(i) / PASSO) | 0) + 1]++;
    for (let t = 0; t < NIVEIS; t++) conta[t + 1] += conta[t];
    const ordem = new Uint32Array(n);
    const vaga = conta.slice();
    for (let i = 0; i < n; i++) ordem[vaga[(tom(i) / PASSO) | 0]++] = i;

    const FUNDO = 0; const VAZIO = -1; const BEIRA = -2; // VAZIO e BEIRA ainda não entraram
    const pai = new Int32Array(n).fill(VAZIO);
    for (let x = 0; x < L; x++) pai[x] = pai[n - 1 - x] = BEIRA;
    for (let y = 0; y < A; y++) pai[y * L] = pai[y * L + L - 1] = BEIRA;
    pai[FUNDO] = FUNDO;
    const area = new Int32Array(n);
    const x0 = new Int16Array(n); const x1 = new Int16Array(n); const y0 = new Int16Array(n); const y1 = new Int16Array(n);
    const visto = new Uint8Array(n); const primeiro = new Int32Array(n);
    const raiz = (i) => { let p = pai[i]; while (p !== i) { const avo = pai[p]; pai[i] = avo; i = avo; p = pai[i]; } return i; };
    const afundar = (i) => { if (pai[i] > FUNDO) pai[raiz(i)] = FUNDO; };

    const menorArea = 13;
    const maiorArea = Math.PI * maior * maior;
    // Junta duas manchas e devolve a que ficou.
    const juntar = (a, b) => {
      if (a === b) return a;
      if (a === FUNDO || b === FUNDO || area[a] + area[b] > maiorArea) { pai[a] = pai[b] = FUNDO; return FUNDO; }
      if (area[a] < area[b]) { const c = a; a = b; b = c; }
      pai[b] = a; area[a] += area[b];
      if (x0[b] < x0[a]) x0[a] = x0[b];
      if (x1[b] > x1[a]) x1[a] = x1[b];
      if (y0[b] < y0[a]) y0[a] = y0[b];
      if (y1[b] > y1[a]) y1[a] = y1[b];
      return a;
    };
    const fotos = [];
    for (let nivel = 1; nivel <= NIVEIS; nivel++) {
      const de = conta[nivel - 1]; const ate = conta[nivel];
      for (let k = de; k < ate; k++) {
        const i = ordem[k];
        if (pai[i] === BEIRA || i === FUNDO) {
          const x = i % L;
          pai[i] = FUNDO;
          if (x > 0) afundar(i - 1);
          if (x < L - 1) afundar(i + 1);
          if (i >= L) afundar(i - L);
          if (i < n - L) afundar(i + L);
          continue;
        }
        const e = pai[i - 1]; const d = pai[i + 1]; const c = pai[i - L]; const b = pai[i + L];
        if (e === FUNDO || d === FUNDO || c === FUNDO || b === FUNDO) { pai[i] = FUNDO; afundar(i - 1); afundar(i + 1); afundar(i - L); afundar(i + L); continue; }
        const y = (i / L) | 0; const x = i - y * L;
        pai[i] = i; area[i] = 1; x0[i] = x1[i] = x; y0[i] = y1[i] = y;
        let a = i;
        if (e > FUNDO) a = juntar(a, raiz(i - 1));
        if (d > FUNDO) a = juntar(a, raiz(i + 1));
        if (c > FUNDO) a = juntar(a, raiz(i - L));
        if (b > FUNDO) juntar(a, raiz(i + L));
      }
      // As manchas que cresceram neste tom, na ordem do ponto mais escuro de cada uma.
      const mudaram = [];
      for (let k = de; k < ate; k++) {
        const i = ordem[k];
        if (pai[i] === FUNDO) continue;
        const r = raiz(i);
        if (r === FUNDO || area[r] < menorArea) continue;
        const vem = tom(i) * n + i;
        if (visto[r] !== nivel) { visto[r] = nivel; primeiro[r] = vem; mudaram.push(r); } else if (vem < primeiro[r]) primeiro[r] = vem;
      }
      for (const r of mudaram.sort((p, q) => primeiro[p] - primeiro[q])) {
        const w = x1[r] - x0[r] + 1; const h = y1[r] - y0[r] + 1;
        if (w > 3.6 * h || h > 3.6 * w || area[r] < 0.36 * w * h) continue;
        let sx = 0; let sy = 0; let sxx = 0; let syy = 0; let sxy = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0, i = (y0[r] + y) * L + x0[r]; x < w; x++, i++) if (pai[i] >= 0 && raiz(i) === r) { sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
        }
        const a = area[r]; const mx = sx / a; const my = sy / a;
        const cxx = sxx / a - mx * mx + 1 / 12; const cyy = syy / a - my * my + 1 / 12; const cxy = sxy / a - mx * my;
        const det = cxx * cyy - cxy * cxy; const meia = (cxx + cyy) / 2; const dif = Math.sqrt(Math.max(0, meia * meia - det));
        const cheia = a / (4 * Math.PI * Math.sqrt(Math.max(det, 1e-6))); // 1 em qualquer elipse cheia
        const achatada = Math.sqrt(Math.max(0, meia - dif) / (meia + dif)); // 1 no círculo
        if (cheia < 0.86 || achatada < 0.3) continue;
        // Quadradinho de toalha xadrez: os cantos ficam mais longe do centro do que em uma elipse, onde o máximo é 4.
        let canto = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0, i = (y0[r] + y) * L + x0[r]; x < w; x++, i++) if (pai[i] >= 0 && raiz(i) === r) { const p = x - mx; const q = y - my; canto = Math.max(canto, (p * p * cyy - 2 * p * q * cxy + q * q * cxx) / det); }
        }
        if (canto > 4.7 * (1 + 0.7 / Math.sqrt(a / Math.PI)) ** 2) continue;
        fotos.push({ x: x0[r] + mx, y: y0[r] + my, r: Math.sqrt(a / Math.PI), achatada, forma: [cxx, cxy, cyy], nivel });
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
            return f.nivel > u.nivel && Math.hypot(u.x - f.x, u.y - f.y) < 0.45 * u.r + 0.5 && f.r < 1.4 * u.r + 0.3; // cresceu de repente: juntou com a vizinha, e já é outra mancha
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

  // ---------- De que lado a foto foi tirada ----------
  // A mesa vista de cima, a partir de uma foto tirada com o celular inclinado `t`, com o pé dele caindo para o lado `a` da foto. `ida` leva um
  // ponto da foto para a mesa, e `volta` traz. Na mesa, o pé do celular fica em (0, 0), e ele está a `alto` de altura.
  const planoDe = (t, a, { x: cx, y: cy, foco: f }, k = 1) => {
    const [ct, st, ca, sa] = [Math.cos(t), Math.sin(t), Math.cos(a), Math.sin(a)];
    const fundo = (x, y) => ((x - cx) * ca + (y - cy) * sa) * st + f * ct;
    return {
      t, a, k, alto: f * k, fundo,
      ida: (x, y) => { const p = (x - cx) * ca + (y - cy) * sa; const q = (y - cy) * ca - (x - cx) * sa; const z = p * st + f * ct; const u = (k * f * (p * ct - f * st)) / z; const v = (k * f * q) / z; return [u * ca - v * sa, u * sa + v * ca]; },
      volta: (x, y) => { const u = (x * ca + y * sa) / k; const v = (y * ca - x * sa) / k; const z = f * ct - u * st; const p = (f * (u * ct + f * st)) / z; const q = (f * v) / z; return z > 0 ? [cx + p * ca - q * sa, cy + p * sa + q * ca] : [-1, -1]; },
      // A forma de uma mancha da foto, [xx, xy, yy], vista de cima, nos eixos do lado `a`.
      forma: ({ x, y, forma: [xx, xy, yy] }) => {
        const p = (x - cx) * ca + (y - cy) * sa; const q = (y - cy) * ca - (x - cx) * sa; const z = p * st + f * ct;
        const pp = xx * ca * ca + 2 * xy * ca * sa + yy * sa * sa; const qq = xx * sa * sa - 2 * xy * ca * sa + yy * ca * ca; const pq = (yy - xx) * ca * sa + xy * (ca * ca - sa * sa);
        const j1 = (k * f * f) / (z * z); const j2 = (-k * f * q * st) / (z * z); const j3 = (k * f) / z;
        return [j1 * j1 * pp, j1 * (j2 * pp + j3 * pq), j2 * j2 * pp + 2 * j2 * j3 * pq + j3 * j3 * qq];
      },
    };
  };
  const achatado = ([xx, xy, yy]) => { const meia = (xx + yy) / 2; const dif = Math.sqrt(Math.max(0, ((xx - yy) / 2) ** 2 + xy * xy)); return Math.sqrt(Math.max(0, meia - dif) / (meia + dif)); };

  // Os planos em que a mesa pode estar. Bolinha é redonda, então de lado ela vira elipse, e o plano certo é o que desentorta mais delas: as
  // faces de cima estão todas no mesmo, e as laterais, cada uma no seu. Vêm os melhores, do que desentorta mais para o que desentorta menos.
  const GRAU = Math.PI / 180;
  const planosDe = (bolinhas, lente, quantos = 3) => {
    const boas = bolinhas.filter((p) => p.contraste >= 4 * PASSO).sort((a, b) => b.contraste - a.contraste).slice(0, 300);
    const votar = (t, a) => {
      const plano = planoDe(t * GRAU, a * GRAU, lente);
      let voto = 0;
      for (const p of boas) if (plano.fundo(p.x, p.y) > 0.15 * lente.foco) voto += Math.min(1, p.contraste / 80) * Math.exp(-((Math.log(achatado(plano.forma(p))) / 0.12) ** 2) / 2);
      return { t, a, voto };
    };
    const votos = [votar(0, 0)];
    for (let t = 6; t <= 72; t += 6) for (let a = 0; a < 360; a += 15) votos.push(votar(t, a));
    const rumo = ({ t, a }) => [Math.sin(t * GRAU) * Math.cos(a * GRAU), Math.sin(t * GRAU) * Math.sin(a * GRAU), Math.cos(t * GRAU)];
    const melhores = [];
    for (const v of votos.sort((a, b) => b.voto - a.voto)) {
      const r = rumo(v);
      if (melhores.some((m) => { const q = rumo(m); return r[0] * q[0] + r[1] * q[1] + r[2] * q[2] > Math.cos(20 * GRAU); })) continue;
      let m = v;
      for (const passo of [3, 1.5]) for (const [dt, da] of [[passo, 0], [-passo, 0], [0, 2 * passo], [0, -2 * passo], [passo, 0], [-passo, 0]]) { const n = votar(Math.max(0, Math.min(73, m.t + dt)), m.a + da); if (n.voto > m.voto) m = n; }
      melhores.push(m);
      if (melhores.length === quantos) break;
    }
    return melhores;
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
    const um = (c) => (2 * data[c] + data[c - 4] + data[c + 4] + data[c - 4 * L] + data[c + 4 * L]) / 6;
    const r = um(k); const g = um(k + 1); const b = um(k + 2);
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
    let base = corMedia(amostras);
    const contraste = d.pinos[0].sinal * (base[3] - mediana(d.pinos.map((p) => cor(p.x, p.y)?.[3] ?? base[3])));
    if (contraste < 20) return null;
    const inteiro = () => amostras.filter((c) => longe(c, base) < Math.max(20, 0.34 * contraste)).length / amostras.length;
    let parte = inteiro();
    // Fora de foco, a cor das bolinhas borra o meio delas. Vale a metade que se parece menos com elas.
    if (parte < 0.8 && d.pinos.length > 3) { base = corMedia([...amostras].sort((p, q) => d.pinos[0].sinal * (q[3] - p[3])).slice(0, amostras.length >> 1)); parte = Math.max(parte, Math.min(0.8, 0.35 + inteiro())); }
    return { cor: base, contraste, inteiro: parte };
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
  const FINA = 4.2;
  const GROSSA = 1.5;
  const GORDA = 1.25; // no dois e no quatro as bolinhas não têm vizinha encostada, e com reflexo elas engordam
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
        if (d < 0.9 * GORDA * r || d > 1.1 * FINA * r || a.r > 1.4 * b.r || b.r > 1.4 * a.r) continue;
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
        if (dado.d < (face === 2 || face === 4 ? GORDA : GROSSA) * r || dado.d > FINA * r) continue;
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
  const uns = (bolinhas, cor, deLado) => {
    const vizinhas = indice(bolinhas);
    return bolinhas.flatMap((p) => umDe(p, cor, (raio) => vizinhas(p.x, p.y, raio).some((q) => q !== p && q.r > 0.6 * p.r && q.r < 1.6 * p.r && q.achatada > 0.68 && q.contraste > 0.4 * p.contraste), deLado));
  };
  const umDe = (p, cor, temOutra, deLado) => {
    if (p.achatada < (deLado ? 0.62 : 0.68)) return [];
    const anel = VOLTA.map(([c, s]) => cor(p.x + (p.r + 2 + 0.5 * p.r) * c, p.y + (p.r + 2 + 0.5 * p.r) * s));
    if (anel.includes(null)) return [];
    const base = corMedia(anel);
    const contraste = p.sinal * (base[3] - cor(p.x, p.y)[3]);
    if (contraste < 24) return [];
    const limite = Math.max(14, 0.1 * contraste);
    const doDado = (c) => c && longe(c, base) < limite;
    if (anel.filter((c) => longe(c, base) < Math.max(20, (deLado ? 0.3 : 0.2) * contraste)).length < (deLado ? 0.75 : 0.9) * RAIOS) return [];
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
    const cercado = melhor.firme >= 0.45 && melhor.meio > 2.2 * p.r && melhor.meio < 7.5 * p.r;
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
    if (tamanho > 0.29 || tinta > (h.face === 1 && h.certeza > 0.5 ? 120 : h.meio ? 70 : 35) || bola < 0.68 || bola > (h.face === 1 ? 2 : m.face === 1 ? 1.2 : 1.45)) return [];
    // Vistos de cima, os dados têm todos o mesmo tamanho, e a distância entre as bolinhas é a medida mais certa dele.
    const passo = h.d && m.d ? Math.abs(Math.log(h.d / m.d)) : 0;
    if (passo > 0.2) return [];
    const contraste = Math.min(1, mediana(h.pinos.map((p) => p.contraste)) / 64);
    return [{ ...h, meio, peso: (h.pinos.length + 0.4) * h.certeza * contraste * (1 - tamanho) * (1 - 2 * passo) * (1 - Math.min(tinta, 100) / 160) }];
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
  // modelos merecem a conta certa. Só contam os `quantos` melhores, senão muitos fiapos da toalha pesam mais do que poucos dados.
  const grupo = (achados, serve, quantos) => {
    const pesar = (lista) => lista.map((d) => d.peso).sort((a, b) => b - a).slice(0, quantos).reduce((s, p) => s + p, 0);
    const modelos = achados.filter((h) => h.meio && serve(h)).sort((a, b) => b.pinos.length * b.certeza - a.pinos.length * a.certeza).slice(0, 80);
    return modelos.map((m) => { const lista = parecidos(achados, m); return { lista, peso: pesar(juntarRapido(lista)) }; })
      .sort((a, b) => b.peso - a.peso).slice(0, 4).map(({ lista }) => juntarMelhor(lista))
      .reduce((a, b) => (pesar(b) > pesar(a) ? b : a), []);
  };

  // Primeiro o maior grupo de dados iguais. Se ainda faltam dados, os de outra cor, se tiverem mais ou menos o mesmo tamanho: com dez, a mesa
  // costuma misturar dois jogos. Os de certeza baixa só entram por último, para completar.
  const escolher = (achados, quantos) => {
    const dados = []; const fracos = [];
    let sobra = achados;
    let meio = 0;
    while (dados.length < quantos) {
      const outraCor = dados.length > 0;
      const novos = grupo(sobra, (h) => (outraCor ? h.certeza > (h.face === 1 ? 0.85 : FIRME) && Math.abs(Math.log(h.meio / meio)) < 0.35 : h.certeza > 0.45), quantos);
      const firmes = novos.filter((d) => d.certeza > FIRME).sort((a, b) => b.peso - a.peso);
      fracos.push(...novos.filter((d) => d.certeza <= FIRME));
      if (!firmes.length) break;
      dados.push(...firmes);
      meio ||= mediana(firmes.map((d) => d.meio));
      sobra = sobra.filter((h) => !(h.meio && Math.abs(Math.log(h.meio / meio)) > 0.38) && !firmes.some((d) => briga(d, { ...h, meio: h.meio || meio })));
    }
    // Com dez, todos os da mesa contam, e sai o de menos certeza. Com cinco, os da primeira cor vêm antes.
    if (quantos > 5) dados.sort((a, b) => b.certeza - a.certeza);
    dados.splice(quantos);
    for (const h of fracos.sort((a, b) => b.peso - a.peso)) if (dados.length < quantos && !dados.some((d) => briga(d, h))) dados.push(h);
    return { dados, peso: somar(dados) };
  };

  // A mesa em volta: a cor que mais aparece por perto, longe das bolinhas.
  const corDaMesa = (cor, bolinhas, L, A) => {
    const N = 28; const lado = Math.max(L, A) / N; const pontos = [];
    for (let y = lado / 2; y < A; y += lado) for (let x = lado / 2; x < L; x += lado) { const c = cor(x, y); if (c && !bolinhas.some((p) => Math.hypot(p.x - x, p.y - y) < 5 * p.r)) pontos.push({ x, y, c }); }
    return (x, y) => {
      // Os 24 mais próximos, em ordem, sem pôr os outros 700 em ordem também.
      const perto = []; const longes = [];
      for (const p of pontos) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (perto.length === 24 && d >= longes[23]) continue;
        let k = perto.length; while (k > 0 && longes[k - 1] > d) k--;
        perto.splice(k, 0, p.c); longes.splice(k, 0, d);
        if (perto.length > 24) { perto.pop(); longes.pop(); }
      }
      return perto.length ? perto.map((c) => ({ c, n: perto.filter((o) => longe(c, o) < 40).length })).reduce((a, b) => (b.n > a.n ? b : a)).c : null;
    };
  };
  // Quanto falta para a cor `c` ser a cor `de`, mais clara ou mais escura.
  const foraDe = (c, de, claro, escuro) => { let m = Infinity; for (let k = escuro; k <= claro; k += 0.1) m = Math.min(m, longe(c, [de[0] * k, de[1] * k, de[2] * k])); return m; };

  // Vista de lado, a face de cima tem o corpo do dado do lado de quem fotografa. Na lateral, ali já é mesa. Devolve a parte que é corpo, ou
  // null se não dá para saber.
  const temCorpo = (cor, plano, mesa, h) => {
    const longeDoPe = Math.hypot(h.x, h.y);
    const encolhe = plano.alto / (plano.alto + 2 * h.meio);
    const [gx, gy] = [-h.x / longeDoPe, -h.y / longeDoPe];
    let rho = 1.1 * h.meio;
    if (h.u) { const m = Math.hypot(...h.u); const c = Math.abs(h.u[0] * gx + h.u[1] * gy) / m; rho = h.meio / Math.max(c, Math.sqrt(Math.max(0, 1 - c * c))); }
    const faixa = (longeDoPe - rho) * (1 - encolhe);
    if (faixa < 0.5 * h.meio) return null;
    const daMesa = mesa(...plano.volta(h.x, h.y));
    if (!daMesa || foraDe(h.cor, daMesa, 1.2, 0.5) < 14) return null;
    let corpo = 0; let total = 0;
    for (const lado of [-0.35, 0, 0.35]) for (const f of [0.25, 0.45, 0.65, 0.8]) {
      const d = rho + f * faixa;
      const c = cor(h.x + gx * d - gy * lado * h.meio, h.y + gy * d + gx * lado * h.meio);
      if (!c) continue;
      total++;
      if (Math.min(foraDe(c, h.cor, 1.3, 0.3), foraDe(c, h.pino, 1.2, 0.5)) < foraDe(c, daMesa, 1.2, 0.5)) corpo++;
    }
    return total > 5 ? corpo / total : null;
  };

  // O um fica no meio da face, então até perto da borda tudo é dado. Em volta de uma bolinha do dois, de algum lado o dado já acabou.
  // A cor de comparação sai da própria volta, porque perto da bolinha ela vem misturada com a dela. Devolve a parte que é dado.
  const cheio = (cor, h, meio, daMesa) => {
    const volta = VOLTA.filter((_, i) => i % 2 === 0).map(([c, s]) => cor(h.x + 0.8 * meio * c, h.y + 0.8 * meio * s));
    if (volta.includes(null)) return 0;
    const base = corMedia(volta);
    if (longe(base, h.cor) > 60 || (daMesa && longe(base, daMesa) < 25)) return 0;
    return volta.filter((q) => foraDe(q, base, 1.25, 0.8) < 16).length / volta.length;
  };

  // Esta bolinha é da lateral deste dado? Tem que cair dentro da face que aparece embaixo da de cima, e desentortar melhor em pé do que
  // deitada. `forma` está nos eixos do plano.
  const naLateral = (plano, d, p, emVolta) => {
    if (!d.u) return false;
    const f = plano.alto; const lado = 2 * d.meio;
    const m0 = Math.hypot(...d.u); const [c, s] = [d.u[0] / m0, d.u[1] / m0];
    const [ca, sa] = [Math.cos(plano.a), Math.sin(plano.a)];
    for (const [mx, my] of [[c, s], [-s, c], [-c, -s], [s, -c]]) { // para onde olha cada lateral
      const mX = mx * p.x + my * p.y; // só aparece a que olha para o pé do celular
      if (mX >= 0) continue;
      const k = (mx * d.x + my * d.y + d.meio) / mX; // onde o raio da bolinha bate na lateral
      const fundo = f * k - f; const ao = (-my * p.x + mx * p.y) * k - (-my * d.x + mx * d.y);
      if (k <= 1 || fundo > 1.05 * lado || Math.abs(ao) > 0.55 * lado) continue;
      const [X, Y] = [p.x * ca + p.y * sa, p.y * ca - p.x * sa]; const [nx, ny] = [mx * ca + my * sa, my * ca - mx * sa]; const [tx, ty] = [-ny, nx];
      const M = nx * X + ny * Y; const T = tx * X + ty * Y;
      const [a, b, g, h] = [(tx * M - T * nx) / (M * M), (ty * M - T * ny) / (M * M), (-f * nx) / (M * M), (-f * ny) / (M * M)];
      const [xx, xy, yy] = p.redonda;
      const emPe = achatado([a * a * xx + 2 * a * b * xy + b * b * yy, a * g * xx + (a * h + b * g) * xy + b * h * yy, g * g * xx + 2 * g * h * xy + h * h * yy]);
      // Perto de 45 graus as duas formas são iguais. Aí decide a luz, porque as faces de cima de dois dados iguais têm o mesmo tom.
      if (emPe > p.achatada + 0.04 || (emPe > p.achatada - 0.08 && longe(emVolta(p), d.cor) > 18)) return true;
    }
    return false;
  };

  // Acerta o plano pelos dados já achados: vistos de cima, os da mesma cor têm a mesma distância entre as bolinhas, e as duas diagonais do
  // quatro e do cinco são iguais e fazem 90 graus. É bem mais exato do que a forma de cada bolinha. `t` e `a` em graus.
  const acertar = (dados, lente, t0, a0) => {
    const uteis = dados.filter((d) => d.certeza > FIRME && d.face > 1 && d.face < 6);
    if (uteis.length < 3) return null;
    const teto = (v, escala) => Math.min(4, (v / escala) ** 2);
    const erro = (t, a) => {
      const { ida } = planoDe(t * GRAU, a * GRAU, lente);
      let soma = ((t - t0) / 10) ** 2 + (((a - a0) * Math.sin(t0 * GRAU)) / 10) ** 2;
      const passos = { 1: [], '-1': [] };
      for (const d of uteis) {
        const [p, q, m, n] = d.pinos.map((x) => ida(...x.foto));
        const e = [p[0] - q[0], p[1] - q[1]]; const l = Math.hypot(...e); let passo = l;
        if (d.face > 3) { const g = [m[0] - n[0], m[1] - n[1]]; const k = Math.hypot(...g); soma += teto(Math.log(l / k), 0.06) + teto((e[0] * g[0] + e[1] * g[1]) / (l * k), 0.08); passo = Math.sqrt(l * k); }
        passos[d.pinos[0].sinal].push(Math.log(passo));
      }
      let passo = 0;
      for (const lista of Object.values(passos)) { const m = mediana(lista); for (const p of lista) soma += teto(p - m, 0.05); if (lista.length > uteis.length / 2 || !passo) passo = m; }
      return { e: soma, passo: Math.exp(passo) / (2 * Math.SQRT2) };
    };
    let m = { t: t0, a: a0, ...erro(t0, a0) };
    for (const passo of [6, 3, 1.5, 0.75, 0.4]) {
      for (let vez = 0; vez < 6; vez++) {
        const novo = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => { const t = Math.max(0, Math.min(75, m.t + i * passo)); const a = m.a + (j * passo) / Math.max(0.3, Math.sin(m.t * GRAU)); return { t, a, ...erro(t, a) }; }).reduce((x, y) => (y.e < x.e ? y : x));
        if (novo.e >= m.e) break;
        m = novo;
      }
    }
    return m.e < uteis.length ? m : null;
  };

  // A distância do meio até a borda do dado, pelo tamanho em que há mais bolinhas de acordo. Os fiapos da toalha também formam desenhos,
  // mas cada um de um tamanho.
  const tamanhoComum = (achados, passo) => {
    const bons = achados.filter((h) => h.d && h.meio && h.certeza > 0.5).map((h) => ({ ...h, forca: h.pinos.length * h.certeza * Math.min(1, mediana(h.pinos.map((p) => p.contraste)) / 80) ** 2 }));
    const perto = (d) => bons.filter((h) => Math.abs(Math.log(h.d / d)) < 0.08);
    const d = passo || bons.map((h) => ({ d: h.d, forca: perto(h.d).reduce((s, q) => s + q.forca, 0) })).reduce((a, b) => (b.forca > a.forca ? b : a), { forca: 0 }).d;
    return d ? mediana(perto(d).map((h) => h.meio)) : 0;
  };

  // Lê os dados como se a foto fosse tirada de cima, no plano.
  const lerNoPlano = (plano, bolinhas, corDaFoto, mesa, quantos, passo = 0) => {
    const cor = (x, y) => corDaFoto(...plano.volta(x, y));
    const de = plano.t < 0.01;
    const vistas = bolinhas.map((lista) => lista.flatMap((p) => {
      if (plano.fundo(p.x, p.y) < 0.15 * plano.alto / plano.k) return [];
      const forma = plano.forma(p); const achatada = achatado(forma);
      if (achatada < (de ? 0.5 : 0.62)) return [];
      const [x, y] = plano.ida(p.x, p.y);
      return [{ ...p, foto: [p.x, p.y], x, y, r: p.r * Math.sqrt(Math.sqrt((forma[0] * forma[2] - forma[1] ** 2) / Math.max(1e-6, p.forma[0] * p.forma[2] - p.forma[1] ** 2))), achatada, redonda: forma }];
    }));
    const achados = vistas.flatMap((b) => [...doisOuMais(b, cor), ...uns(b, cor, !de)]);
    if (!de) {
      const meio = tamanhoComum(achados, passo);
      for (const h of achados) {
        h.pino = corMedia(h.pinos.map((p) => cor(p.x, p.y) ?? h.cor));
        const soma = h.pinos.reduce((s, p) => { const a = Math.sqrt(p.redonda[0] * p.redonda[2] - p.redonda[1] ** 2); return s.map((v, i) => v + p.redonda[i] / a); }, [0, 0, 0]);
        h.redondo = achatado(soma);
        h.corpo = temCorpo(cor, plano, mesa, h.meio ? h : { ...h, meio });
        if (h.face === 1 && meio) { const c = cheio(cor, h, Math.max(h.meio, 0.85 * meio), mesa(...plano.volta(h.x, h.y))); h.certeza = c > 0.9 ? Math.max(0.8, h.certeza) : c > 0.75 ? Math.min(0.55, Math.max(0.5, h.certeza)) : h.certeza * 0.4; }
        h.certeza *= Math.exp(-((Math.log(h.redondo) / 0.35) ** 2) / 2) * (h.corpo === null ? 0.8 : h.corpo < 0.5 ? 0.2 : Math.min(1, 0.25 + h.corpo));
      }
    }
    // Com o plano acertado, a distância entre as bolinhas diz quem é dado. O seis tem folga, porque ele é mais comprido ou mais curto conforme o fabricante.
    if (passo) for (const h of achados) if (h.d) h.certeza *= Math.exp(-((Math.max(0, Math.abs(Math.log(h.d / passo)) - (h.face === 6 ? 0.06 : 0.02)) / 0.05) ** 2) / 2);
    if (!de) {
      // Quem está na lateral de um dado mais bem visto não é outro dado.
      const donos = achados.filter((h) => h.meio && h.u && h.certeza > 0.6 && !(h.corpo < 0.6));
      const voltas = new Map();
      const emVolta = (p) => { if (!voltas.has(p)) voltas.set(p, corMedia(VOLTA.filter((_, i) => i % 4 === 0).map(([c, s]) => cor(p.x + 1.7 * p.r * c, p.y + 1.7 * p.r * s)).filter(Boolean))); return voltas.get(p); };
      for (const h of achados) {
        h.lateral = donos.some((d) => {
          if (d === h || d.pinos[0].sinal !== h.pinos[0].sinal) return false;
          const outras = h.pinos.filter((p) => !d.pinos.includes(p));
          return outras.length > 0 && outras.filter((p) => naLateral(plano, d, p, emVolta)).length > outras.length / 2;
        });
      }
      for (const h of achados) if (h.lateral) h.certeza *= 0.3;
    }
    return { ...escolher(achados, quantos), achados, plano, vistas };
  };

  // Quanto da face de cima brilha, fora das bolinhas: `muito` é o que já parece bolinha, e `pouco`, o que clareou. Só no dado escuro. No claro,
  // o reflexo não se confunde com a bolinha.
  const brilhoDe = (cor, d, meio) => {
    if (d.pinos[0].sinal > 0) return { muito: 0, pouco: 0 }; // bolinha escura
    const luz = ([r, g, b]) => r + g + b;
    const g = d.u ? Math.atan2(d.u[1], d.u[0]) : 0; const [c, s] = [Math.cos(g), Math.sin(g)];
    const fundo = luz(d.cor); const falta = luz(corMedia(d.pinos.map((p) => cor(p.x, p.y) ?? d.cor))) - fundo;
    let total = 0; let muito = 0; let pouco = 0;
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const [a, b] = [(i / 7) * 0.8 * meio, (j / 7) * 0.8 * meio];
      const x = d.x + a * c - b * s; const y = d.y + a * s + b * c;
      const aqui = !d.pinos.some((p) => Math.hypot(p.x - x, p.y - y) < 1.7 * p.r) && cor(x, y);
      if (!aqui) continue;
      total++;
      const claro = (luz(aqui) - fundo) / falta;
      if (claro > 0.6) muito++;
      if (claro > 0.25) pouco++;
    }
    return total ? { muito: muito / total, pouco: pouco / total } : { muito: 0, pouco: 0 };
  };

  // O pedaço da foto em que há bolinhas com vizinhas parecidas, com folga, para ler de novo só ele, com mais detalhe. Null se não há.
  P.ondeEstao = ({ bolinhas }, L, A) => {
    const fortes = bolinhas.filter((p) => p.contraste >= 6 * PASSO);
    const boas = fortes.filter((p) => fortes.some((q) => q !== p && q.sinal === p.sinal && q.r > 0.6 * p.r && q.r < 1.6 * p.r && Math.hypot(p.x - q.x, p.y - q.y) < 10 * p.r));
    if (!boas.length) return null;
    const faixa = (v, fim) => { const [de, ate] = [Math.min(...v), Math.max(...v)]; const folga = 0.05 * Math.max(L, A) + 0.12 * (ate - de); return [Math.max(0, de - folga), Math.min(fim, ate + folga)]; };
    const [x0, x1] = faixa(boas.map((p) => p.x), L); const [y0, y1] = faixa(boas.map((p) => p.y), A);
    return { x: x0, y: y0, l: x1 - x0, a: y1 - y0 };
  };

  // `foto` é como o getImageData devolve: { data, width, height }, e `quantos` são os dados do jogo. Eles, e os `reflexos`, vêm de cima para baixo e da
  // esquerda para a direita. Se a foto é só um pedaço de outra, `lente` diz onde fica o meio da foto inteira e a distância do foco.
  const FOCO = 0.75; // do maior lado da foto, como em quase todo celular
  const CHUTE = 0.15; // abaixo disso é melhor dizer que faltou dado
  P.FOCO = FOCO;
  P.lerDados = (foto, quantos = 5, lente = { x: foto.width / 2, y: foto.height / 2, foco: FOCO * Math.max(foto.width, foto.height) }) => {
    const { width: L, height: A } = foto;
    const cinza = emCinza(foto);
    const cor = coresDe(foto);
    const bolinhas = [1, -1].map((sinal) => acharBolinhas(cinza, L, A, sinal, lente.foco / 19.5).sort((a, b) => b.contraste - a.contraste).slice(0, 1500));
    const mesa = corDaMesa(cor, bolinhas.flat().filter((p) => p.contraste >= 4 * PASSO), L, A);
    const planos = planosDe(bolinhas.flat(), lente);
    // Quem fotografa está quase sempre para o lado de baixo da foto. O plano ao contrário, que toma a lateral pela face de cima, pesa menos.
    const jeito = ({ t, a }) => 1 - 0.4 * Math.max(0, -Math.sin(a * GRAU)) * Math.min(1, Math.max(0, t - 25) / 15);
    const ler = ({ t, a, voto, passo }) => {
      const p = planoDe(t * GRAU, a * GRAU, lente);
      const centro = bolinhas.flat().filter((q) => q.contraste >= 4 * PASSO && achatado(p.forma(q)) > 0.75);
      const z = p.fundo(mediana(centro.map((q) => q.x)) || L / 2, mediana(centro.map((q) => q.y)) || A / 2) / lente.foco;
      return { ...lerNoPlano(planoDe(t * GRAU, a * GRAU, lente, z ** 1.5), bolinhas, cor, mesa, quantos, passo && passo * z ** 1.5), t, a, voto };
    };
    const leituras = planos.filter((p) => p.voto >= 0.45 * planos[0].voto).map(ler);
    const primeira = leituras.reduce((a, b) => (b.peso * jeito(b) > a.peso * jeito(a) ? b : a));
    const certo = primeira.t > 0 && acertar(primeira.dados, lente, primeira.t, primeira.a);
    // A leitura no plano acertado é mais exigente, e por isso pesa um pouco menos.
    const segunda = certo && ler({ ...certo, voto: primeira.voto });
    const { dados, peso, plano } = segunda && 1.15 * segunda.peso > primeira.peso ? segunda : primeira;
    const comum = mediana(dados.map((d) => d.meio)); // o um encostado em outro dado às vezes sai grande demais e pega o brilho do vizinho
    const naFoto = (d) => {
      const { face, meio, u } = d;
      const [x, y] = plano.volta(d.x, d.y);
      const g = u ? Math.atan2(u[1], u[0]) : 0;
      const cantos = [1, 3, 5, 7].map((k) => plano.volta(d.x + Math.SQRT2 * meio * Math.cos(g + (k * Math.PI) / 4), d.y + Math.SQRT2 * meio * Math.sin(g + (k * Math.PI) / 4)));
      const lado = Math.sqrt(Math.abs((cantos[2][0] - cantos[0][0]) * (cantos[3][1] - cantos[1][1]) - (cantos[2][1] - cantos[0][1]) * (cantos[3][0] - cantos[1][0])) / 2);
      const { muito, pouco } = brilhoDe((px, py) => cor(...plano.volta(px, py)), d, Math.min(d.meio, comum));
      return { face, x, y, lado, angulo: u ? g : null, cantos, certeza: pouco > 0.05 ? Math.min(d.certeza, 0.5) : d.certeza, reflexo: muito > 0.02 };
    };
    const vistos = dados.filter((d) => d.certeza > CHUTE).map(naFoto).sort((a, b) => a.y - b.y || a.x - b.x);
    // Com reflexo forte, o brilho passa por bolinha ou esconde uma. O dado fica à parte, para pedirem outra foto em vez de aceitar o erro.
    return { dados: vistos.filter((d) => !d.reflexo), reflexos: vistos.filter((d) => d.reflexo), peso, bolinhas: bolinhas.flat() };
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
