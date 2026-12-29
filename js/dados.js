// Lê os cinco dados de uma foto, sem biblioteca. Ainda em teste, na página dados.html. Não toca no DOM, porque os testes carregam no Node.
// Primeiro acha as bolinhas. Depois procura os desenhos do dado (as faces de 1 a 6) nelas, e não quem está perto de quem: assim dois
// dados encostados não viram um só.
(() => {
  const P = (globalThis.Placar ??= {});

  const PASSO = 8; // de quantos em quantos tons de cinza a foto é cortada
  const MEIO = 1.92; // do centro do dado até a borda, contado em distâncias entre bolinhas vizinhas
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
  // O dado tem o centro `c` e dois eixos, `u` e `v`, do tamanho da distância entre bolinhas vizinhas. Os cantos ficam em ±u±v.
  const FACES = {
    1: [[0, 0]], 2: [[1, 1], [-1, -1]], 3: [[1, 1], [0, 0], [-1, -1]], 4: [[1, 1], [-1, -1], [1, -1], [-1, 1]],
    5: [[1, 1], [-1, -1], [1, -1], [-1, 1], [0, 0]], 6: [[1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0]],
  };
  const VAZIOS = Object.fromEntries(Object.entries(FACES).map(([face, pinos]) => {
    const grade = [-1.45, -0.72, 0, 0.72, 1.45];
    return [face, grade.flatMap((a) => grade.map((b) => [a, b])).filter(([a, b]) => pinos.every(([p, q]) => Math.hypot(p - a, q - b) > 0.66))];
  }));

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

  // Entre as bolinhas tem que ter dado: a mesma cor em todo o resto da face. Devolve de 0 a 1.
  const corpo = (cor, d) => {
    const amostras = VAZIOS[d.face].map(([a, b]) => cor(d.x + a * d.u[0] + b * d.v[0], d.y + a * d.u[1] + b * d.v[1]));
    if (amostras.includes(null)) return 0;
    const base = corMedia(amostras);
    const contraste = d.pinos[0].sinal * (base[3] - mediana(d.pinos.map((p) => cor(p.x, p.y)?.[3] ?? base[3])));
    if (contraste < 20) return 0;
    return amostras.filter((c) => longe(c, base) < Math.max(20, 0.36 * contraste)).length / amostras.length;
  };

  // O dado acaba logo depois das bolinhas: uma quina, uma sombra ou a mesa. É o que separa um dado de uma toalha de bolinhas.
  // Devolve a parte da volta em que a cor muda no lugar da borda.
  const VOLTA = Array.from({ length: 28 }, (_, i) => { const g = ((i + 0.5) * 2 * Math.PI) / 28; const m = Math.max(Math.abs(Math.cos(g)), Math.abs(Math.sin(g))); return [Math.cos(g) / m, Math.sin(g) / m]; });
  const borda = (cor, d) => {
    const passo = Math.min(0.12, 1 / d.d);
    return VOLTA.filter(([a, b]) => {
      const min = [255, 255, 255]; const max = [0, 0, 0];
      for (let m = 1.55; m < 2.5; m += passo) {
        const c = cor(d.x + m * (a * d.u[0] + b * d.v[0]), d.y + m * (a * d.u[1] + b * d.v[1]));
        if (!c) return false;
        for (let k = 0; k < 3; k++) { if (c[k] < min[k]) min[k] = c[k]; if (c[k] > max[k]) max[k] = c[k]; }
      }
      return longe(min, max) > 13;
    }).length / VOLTA.length;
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

  const FINA = 3.7; // a distância entre as bolinhas, em raios, vai de GROSSA (bolinha grande) a FINA (bolinha pequena)
  const GROSSA = 1.95;
  const doisOuMais = (bolinhas, cor) => {
    const achados = [];
    const vizinhas = indice(bolinhas);
    const perto = (x, y, ate, r) => vizinhas(x, y, ate).find((p) => p.r > 0.65 * r && p.r < 1.5 * r);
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
          return m > 0.68 * meia && Math.abs(ax * px + ay * py) < 0.42 * m * meia && ax * py - ay * px > 0;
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
        const dado = { face, x, y, u, v, d: Math.sqrt(Math.abs(u[0] * v[1] - u[1] * v[0])), pinos };
        if (dado.d < GROSSA * r || dado.d > FINA * r) continue;
        // Bolinha sobrando dentro do dado: o desenho é outro.
        const det = u[0] * v[1] - u[1] * v[0];
        const sobra = vizinhas(x, y, 2.4 * meia).some((p) => {
          if (pinos.includes(p) || p.r < 0.6 * r || p.r > 2 * r || p.contraste < 0.4 * a.contraste) return false;
          const px = p.x - x; const py = p.y - y;
          return Math.abs((px * v[1] - py * v[0]) / det) < 1.4 && Math.abs((u[0] * py - u[1] * px) / det) < 1.4;
        });
        if (sobra) continue;
        const inteiro = corpo(cor, dado);
        if (inteiro < 0.8) continue;
        const beira = borda(cor, dado);
        if (beira < 0.2) continue;
        const raios = pinos.map((p) => p.r);
        const torto = (centro ? Math.hypot(centro.x - x, centro.y - y) / d : 0) + 0.5 * (Math.max(...raios) / Math.min(...raios) - 1) + (outra ? 0 : 0.5 * Math.abs(a.achatada - b.achatada));
        achados.push({ ...dado, certeza: inteiro * (0.3 + 0.7 * beira) * Math.max(0.3, 1 - torto) });
      }
    }
    return achados;
  };

  // O um é uma bolinha sozinha, e por isso precisa da borda do dado em volta. Sem achar a borda (dado branco em toalha branca), fica
  // `solto`: só vale se o tamanho combinar com os outros dados.
  const uns = (bolinhas, cor) => bolinhas.flatMap((p) => {
    if (p.achatada < 0.68) return [];
    const RAIOS = 32;
    const volta = Array.from({ length: RAIOS }, (_, i) => [Math.cos((i * 2 * Math.PI) / RAIOS), Math.sin((i * 2 * Math.PI) / RAIOS)]);
    const anel = volta.map(([c, s]) => cor(p.x + 1.8 * p.r * c, p.y + 1.8 * p.r * s));
    if (anel.includes(null)) return [];
    const base = corMedia(anel);
    const contraste = p.sinal * (base[3] - cor(p.x, p.y)[3]);
    if (contraste < 24) return [];
    const doDado = (c) => c && longe(c, base) < Math.max(16, 0.22 * contraste);
    if (anel.filter(doDado).length < 0.85 * RAIOS) return [];
    const TETO = 9 * p.r;
    const alcance = volta.map(([c, s]) => { let m = 1.8 * p.r; while (m < TETO && doDado(cor(p.x + m * c, p.y + m * s))) m += 1; return m; }).sort((a, b) => a - b);
    const h = alcance[Math.floor(RAIOS * 0.2)];
    if (h < 2.4 * p.r) return [];
    const fechados = alcance.filter((m) => m < Math.min(TETO, 1.65 * h)).length / RAIOS;
    const achado = { face: 1, x: p.x, y: p.y, pinos: [p] };
    if (h < 8 * p.r && fechados >= 0.7) return [{ ...achado, d: h / MEIO, certeza: fechados }];
    return [{ ...achado, d: 0, certeza: 0.5 }];
  });

  // Os dados são do mesmo tamanho, não se sobrepõem e são cinco. Entre os achados, fica o grupo que explica mais bolinhas.
  const escolher = (achados) => {
    let melhor = { peso: 0, dados: [] };
    const bases = achados.filter((h) => h.d).map((h) => h.d).sort((a, b) => a - b).filter((d, i, l) => !i || d > l[i - 1] * 1.03);
    for (const base of bases) {
      const lista = achados.filter((h) => (h.d ? h.d > 0.75 * base && h.d < 1.34 * base : h.pinos[0].r > 0.24 * base && h.pinos[0].r < 0.8 * base))
        .map((h) => ({ ...h, d: h.d || base, peso: (h.pinos.length + 0.4) * h.certeza * (1 - Math.abs(Math.log((h.d || base) / base))) * Math.min(1, mediana(h.pinos.map((p) => p.contraste)) / 64) }))
        .sort((a, b) => b.peso - a.peso).slice(0, 60);
      const briga = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.82 * MEIO * (a.d + b.d) || a.pinos.some((p) => b.pinos.includes(p));
      let passos = 0;
      const tentar = (de, dados, peso) => {
        if (peso > melhor.peso) melhor = { peso, dados: [...dados] };
        if (dados.length === 5 || passos++ > 20000) return;
        for (let i = de; i < lista.length; i++) {
          let teto = peso;
          for (let k = i; k < Math.min(lista.length, i + 5 - dados.length); k++) teto += lista[k].peso;
          if (teto <= melhor.peso) return;
          if (dados.some((d) => briga(d, lista[i]))) continue;
          tentar(i + 1, [...dados, lista[i]], peso + lista[i].peso);
        }
      };
      tentar(0, [], 0);
    }
    return melhor;
  };

  // `foto` é como o getImageData devolve: { data, width, height }. Os dados vêm de cima para baixo e da esquerda para a direita.
  P.lerDados = (foto) => {
    const { width: L, height: A } = foto;
    const cinza = emCinza(foto);
    const cor = coresDe(foto);
    const bolinhas = [1, -1].map((sinal) => acharBolinhas(cinza, L, A, sinal).sort((a, b) => b.contraste - a.contraste).slice(0, 1500));
    const { dados, peso } = escolher(bolinhas.flatMap((b) => [...doisOuMais(b, cor), ...uns(b, cor)]));
    return {
      dados: dados.map(({ face, x, y, d, u, certeza }) => ({ face, x, y, lado: 2 * MEIO * d, angulo: u ? Math.atan2(u[1], u[0]) : null, certeza })).sort((a, b) => a.y - b.y || a.x - b.x),
      peso, bolinhas: bolinhas.flat(),
    };
  };

  // Quantos pontos estes cinco dados fazem na casa. Zero se não fazem a jogada.
  P.pontosCom = (partida, casa, dados) => {
    const vezes = [1, 2, 3, 4, 5, 6].map((f) => dados.filter((d) => d === f).length);
    const iguais = Math.max(...vezes);
    const tudo = dados.reduce((s, d) => s + d, 0);
    const seguidos = Math.max(...vezes.map((_, i) => { let n = 0; while (vezes[i + n]) n++; return n; }));
    if (casa.tipo === 'numero') return vezes[casa.face - 1] * casa.face;
    if (casa.tipo === 'soma') return { trinca: iguais >= 3, quadra: iguais >= 4, livre: true }[casa.id] ? tudo : 0;
    return { fula: vezes.includes(3) && vezes.includes(2), sequencia: seguidos === 5, maior: seguidos === 5, menor: seguidos >= 4, quadra: iguais >= 4, general: iguais === 5 }[casa.id] ? P.valor(partida, casa) : 0;
  };
})();
