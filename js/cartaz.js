// O resultado em uma imagem, para mandar no WhatsApp: o letreiro, quem venceu e o pódio.
(() => {
  const P = (globalThis.Placar ??= {});
  const LARGURA = 1080;
  const ALTURA = 1350;
  const COROA = new Path2D('M4 21.5 2 7l7.5 5L15 2l5.5 10L28 7l-2 14.5z'); // a mesma da cartela, em 30 por 24
  const DEGRAUS = { 1: 420, 2: 315, 3: 240, 4: 195 };

  // As cores são as do CSS, no tema em uso.
  const cores = (classe) => {
    const no = document.createElement('i');
    no.className = classe;
    no.hidden = true;
    document.body.append(no);
    const estilo = getComputedStyle(no);
    const ler = (nome) => estilo.getPropertyValue(nome).trim();
    const prontas = Object.fromEntries(['fundo', 'raios', 'sobre-fundo', 'papel', 'texto', 'suave', 'cor', 'destaque', 'letras', 'letras-contorno', 'letras-sombra', 'forte', 'sobre-forte'].map((n) => [n, ler(`--${n}`)]));
    no.remove();
    return prontas;
  };

  // `rodape` é a linha de baixo, e `recorde` o texto do recorde novo, se houver. Devolve o arquivo pronto para mandar.
  P.fazerCartaz = async (partida, { rodape, recorde = null }) => {
    await Promise.all(['400 100px Shrikhand', '700 100px Barlow', '800 100px Barlow'].map((f) => document.fonts.load(f, 'Aãº1')));
    const tela = Object.assign(document.createElement('canvas'), { width: LARGURA, height: ALTURA });
    const c = tela.getContext('2d');
    const cor = cores('');
    const meio = LARGURA / 2;
    // Diminui a letra até caber.
    const escrever = (texto, x, y, max, tamanho, tinta, peso = 800) => {
      do c.font = `${peso} ${tamanho}px Barlow, 'Arial Narrow', sans-serif`; while (c.measureText(texto).width > max && (tamanho -= 2) > 20);
      c.fillStyle = tinta;
      c.textAlign = 'center';
      c.fillText(texto, x, y);
    };
    const caixa = (x, y, l, a, raios, tinta) => { c.fillStyle = tinta; c.beginPath(); if (c.roundRect) c.roundRect(x, y, l, a, raios); else c.rect(x, y, l, a); c.fill(); };

    c.fillStyle = cor.fundo;
    c.fillRect(0, 0, LARGURA, ALTURA);
    c.fillStyle = cor.raios;
    for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(meio, 210); c.arc(meio, 210, 1500, (i * Math.PI) / 12, ((i + .5) * Math.PI) / 12); c.fill(); }

    escrever(P.t('Placar do', 'Dice scorecard'), meio, 96, 900, 58, cor['sobre-fundo']);
    c.font = '400 210px Shrikhand, Barlow, sans-serif';
    c.lineJoin = 'round';
    c.lineWidth = 16;
    for (const [dx, tinta] of [[13, cor['letras-sombra']], [0, cor['letras-contorno']]]) { c.strokeStyle = tinta; c.strokeText('General', meio + dx, 268 + dx); }
    c.fillStyle = cor.letras;
    c.fillText('General', meio, 268);

    const papel = { x: 50, y: 350, l: LARGURA - 100, a: 890 };
    caixa(papel.x, papel.y, papel.l, papel.a, 56, cor.papel);
    escrever(P.frase(partida), meio, papel.y + 108, papel.l - 80, 70, cor.texto);
    if (recorde) {
      caixa(meio - 330, papel.y + 142, 660, 74, 37, cor.forte);
      escrever(recorde, meio, papel.y + 193, 600, 42, cor['sobre-forte']);
    }

    // Com três ou quatro, o primeiro fica no meio, como no pódio da tela.
    const lista = P.classificacao(partida).map((x, k, todos) => ({ ...x, ordem: todos.length > 2 && k < 2 ? 1 - k : k })).sort((a, b) => a.ordem - b.ordem);
    const vao = 16;
    const largura = Math.min(300, (papel.l - 80 - vao * (lista.length - 1)) / lista.length);
    const chao = papel.y + papel.a;
    lista.forEach((x, k) => {
      const esquerda = meio - (lista.length * largura + (lista.length - 1) * vao) / 2 + k * (largura + vao);
      const centro = esquerda + largura / 2;
      const topo = chao - DEGRAUS[x.lugar];
      caixa(esquerda, topo, largura, DEGRAUS[x.lugar], [32, 32, 0, 0], cores(`j${x.i}`).cor);
      escrever(String(x.total), centro, topo + 100, largura - 24, 100, '#ffffff');
      escrever(P.lugar(x.lugar), centro, chao - 30, largura, 48, '#ffffff', 700);
      escrever(x.nome, centro, topo - 24, largura - 8, 50, cor.texto);
      if (x.lugar !== 1 || !x.total) return;
      c.save();
      c.translate(centro - 60, topo - 178);
      c.scale(4, 4);
      Object.assign(c, { fillStyle: cor.destaque, strokeStyle: '#14225f', lineWidth: 1.8 });
      c.fill(COROA);
      c.stroke(COROA);
      c.restore();
    });
    escrever(rodape, meio, ALTURA - 46, papel.l, 40, cor['sobre-fundo'], 700);

    const imagem = await new Promise((r) => tela.toBlob(r, 'image/png'));
    return new File([imagem], P.t('placar-do-general.png', 'general-scorecard.png'), { type: 'image/png' });
  };

  // Abre a lista de apps do celular, com o WhatsApp entre eles. Onde o navegador não manda arquivo, guarda a imagem no aparelho.
  // Devolve 'mandou', 'guardou' ou 'desistiu'.
  P.mandarCartaz = async (arquivo) => {
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo] }); return 'mandou'; } catch (e) { if (e.name === 'AbortError') return 'desistiu'; }
    }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(arquivo), download: arquivo.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    return 'guardou';
  };
})();
