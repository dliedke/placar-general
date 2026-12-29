// A página de teste da câmera (dados.html): abre a câmera ou uma foto, mostra o que o P.lerDados entendeu e as jogadas que dão.
(() => {
  const P = globalThis.Placar;
  const achar = (id) => document.getElementById(id);
  const visor = achar('visor'); const tela = visor.getContext('2d');
  const estado = achar('estado'); const botao = achar('camera');
  const no = (tag, props = {}, ...filhos) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); n.append(...filhos); return n; };

  const PINOS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dado = (face) => {
    const svg = (tag, props) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); return n; };
    const n = svg('svg', { class: 'dado', viewBox: '0 0 40 40', 'aria-hidden': 'true' });
    n.append(svg('rect', { width: 40, height: 40, rx: 9 }), ...PINOS[face].map((i) => svg('circle', { cx: 10 + (i % 3) * 10, cy: 10 + Math.floor(i / 3) * 10, r: 4 })));
    return n;
  };

  // ---------- Ler ----------
  // `fonte` é a foto ou o vídeo. A foto grande é lida menor, que basta e é mais rápido; se faltar dado, lê de novo com mais detalhe.
  const rascunho = document.createElement('canvas'); const caneta = rascunho.getContext('2d', { willReadFrequently: true });
  const lerEm = (fonte, larg, alt, maior) => {
    const k = Math.min(1, maior / Math.max(larg, alt));
    rascunho.width = Math.round(larg * k); rascunho.height = Math.round(alt * k);
    caneta.drawImage(fonte, 0, 0, rascunho.width, rascunho.height);
    return { ...P.lerDados(caneta.getImageData(0, 0, rascunho.width, rascunho.height)), k, maior: Math.max(rascunho.width, rascunho.height) };
  };
  const lerCaprichado = (fonte, larg, alt) => {
    let melhor = null;
    for (const maior of [1100, 1700, 2400]) {
      const r = lerEm(fonte, larg, alt, maior);
      if (!melhor || r.peso > melhor.peso * 1.05) melhor = r;
      if (r.dados.length === 5 && r.dados.every((d) => d.certeza > 0.6)) break;
      if (Math.max(larg, alt) <= maior) break;
    }
    return melhor;
  };

  // ---------- Desenhar por cima ----------
  const COR_CERTA = '#35e08a'; const COR_DUVIDA = '#ffcb2e';
  const desenhar = (fonte, larg, alt, leitura) => {
    const k = Math.min(1, 1400 / Math.max(larg, alt));
    visor.width = Math.round(larg * k); visor.height = Math.round(alt * k);
    tela.drawImage(fonte, 0, 0, visor.width, visor.height);
    if (!leitura) return;
    const z = k / leitura.k; const grosso = Math.max(3, visor.width / 220);
    if (achar('mostrar').checked) {
      tela.strokeStyle = '#ff4fd8'; tela.lineWidth = grosso / 2;
      for (const p of leitura.bolinhas) { tela.beginPath(); tela.arc(p.x * z, p.y * z, p.r * z + grosso / 2, 0, 7); tela.stroke(); }
    }
    for (const d of leitura.dados) {
      const cor = d.certeza > 0.6 ? COR_CERTA : COR_DUVIDA; const meio = (d.lado * z) / 2 + grosso;
      tela.save(); tela.translate(d.x * z, d.y * z);
      tela.save(); tela.rotate(d.angulo ?? 0); tela.strokeStyle = cor; tela.lineWidth = grosso; tela.beginPath(); tela.roundRect(-meio, -meio, 2 * meio, 2 * meio, meio / 3); tela.stroke(); tela.restore();
      const r = Math.max(meio * 0.52, visor.width / 45);
      tela.translate(meio, -meio); tela.fillStyle = '#14225f'; tela.beginPath(); tela.arc(0, 0, r, 0, 7); tela.fill();
      tela.fillStyle = cor; tela.font = `800 ${r * 1.5}px Barlow, sans-serif`; tela.textAlign = 'center'; tela.textBaseline = 'middle'; tela.fillText(d.face, 0, r * 0.08);
      tela.restore();
    }
  };

  // ---------- Resultado ----------
  const partida = { cartela: 'classica', pontos: {}, boca: P.CARTELAS.classica.boca };
  let faces = [];
  const mostrarResultado = () => {
    achar('resultado').hidden = false;
    achar('lidos').replaceChildren(...faces.map((f, i) => no('button', { type: 'button', 'aria-label': f ? `Dado ${i + 1}: ${f}. Trocar` : `Dado ${i + 1}: não vi. Escolher`, onclick: () => { faces[i] = (f % 6) + 1; mostrarResultado(); achar('lidos').children[i].focus(); } }, f ? dado(f) : no('span', { class: 'falta' }, '?'))));
    const faltam = faces.filter((f) => !f).length;
    const da = faltam ? [] : P.casas(partida).map((c) => ({ c, pontos: P.pontosCom(partida, c, faces) })).filter((x) => x.pontos).sort((a, b) => b.pontos - a.pontos);
    const melhor = da[0]?.c;
    achar('titulo').textContent = faltam ? (faltam === 5 ? 'Não vi nenhum dado' : `Vi ${5 - faltam} de 5 dados`) : melhor.tipo === 'fixa' ? `Deu ${melhor.nome.toLowerCase()}!` : 'O que dá para marcar';
    achar('da').replaceChildren(...da.map(({ c, pontos }) => no('li', {}, c.nome, ...(c.tipo === 'fixa' ? [no('small', {}, `ou ${pontos + partida.boca} de mão`)] : []), no('b', {}, String(pontos)))));
  };

  // A última foto lida, para desenhar de novo quando ligam as bolinhas e para guardar. A `pronta` é a leitura que a câmera já fez.
  let ultima = null;
  const concluir = (fonte, larg, alt, pronta = null) => {
    const de = performance.now();
    const leitura = pronta ?? lerCaprichado(fonte, larg, alt);
    const foi = pronta ? pronta.foi : performance.now() - de;
    ultima = { fonte, larg, alt, leitura };
    desenhar(fonte, larg, alt, leitura);
    faces = Array.from({ length: 5 }, (_, i) => leitura.dados[i]?.face ?? 0);
    estado.textContent = leitura.dados.length === 5 ? (leitura.dados.every((d) => d.certeza > 0.6) ? 'Li os cinco dados.' : 'Li os cinco, mas confira os de amarelo.') : 'Faltou dado. Tente mais de perto, bem de cima e com mais luz, ou complete embaixo.';
    achar('bastidores').hidden = false;
    achar('medida').textContent = `Foto de ${larg} × ${alt}, lida em ${leitura.maior} pontos e ${(foi / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s. Certeza: ${leitura.dados.map((d) => `${d.face} (${Math.round(d.certeza * 100)}%)`).join(', ') || 'nada'}.`;
    mostrarResultado();
    achar('resultado').scrollIntoView({ block: 'nearest' });
  };
  achar('mostrar').addEventListener('change', () => { if (ultima && !fluxo) desenhar(ultima.fonte, ultima.larg, ultima.alt, ultima.leitura); });
  achar('guardar').addEventListener('click', (e) => {
    if (!ultima) { e.preventDefault(); return; }
    const c = document.createElement('canvas'); const k = Math.min(1, 2400 / Math.max(ultima.larg, ultima.alt));
    c.width = Math.round(ultima.larg * k); c.height = Math.round(ultima.alt * k); c.getContext('2d').drawImage(ultima.fonte, 0, 0, c.width, c.height);
    e.currentTarget.href = c.toDataURL('image/jpeg', 0.9);
  });

  // ---------- Câmera ----------
  // Lê ao vivo, e cada leitura é um voto. Uma sozinha pode errar, por tremida ou reflexo: para quando a mesma ganha VOTOS das últimas
  // JANELA, e fica com a foto em que ela saiu melhor. O botão para na hora.
  const VOTOS = 4; const JANELA = 6;
  let fluxo = null; let abrindo = false; let votos = [];
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
  const fechar = () => { fluxo?.getTracks().forEach((t) => t.stop()); fluxo = null; video.srcObject = null; botao.textContent = 'Ler de novo com a câmera'; };
  const tirar = () => { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); return c; };
  // A leitura mais votada, pela sua melhor foto. Só entram as que viram os cinco dados.
  const maisVotada = () => {
    const iguais = votos.filter((v) => v.faces).map((v) => votos.filter((x) => x.faces === v.faces)).sort((a, b) => b.length - a.length)[0] ?? [];
    return { quantos: iguais.length, melhor: iguais.sort((a, b) => b.certeza - a.certeza)[0] };
  };
  const parar = (voto) => {
    const foto = voto?.foto ?? tirar();
    fechar(); votos = [];
    if (foto.width) concluir(foto, foto.width, foto.height, voto?.leitura);
  };
  const aoVivo = () => {
    const meu = fluxo;
    votos = [];
    const olhar = () => {
      if (fluxo !== meu) return;
      if (video.videoWidth) {
        const foto = tirar();
        const de = performance.now();
        const leitura = lerEm(foto, foto.width, foto.height, 900);
        leitura.foi = performance.now() - de;
        desenhar(foto, foto.width, foto.height, leitura);
        const n = leitura.dados.length;
        const certeza = Math.min(1, ...leitura.dados.map((d) => d.certeza));
        votos.push({ faces: n === 5 && certeza > 0.55 ? leitura.dados.map((d) => d.face).sort().join('') : '', certeza, foto, leitura });
        votos = votos.slice(-JANELA);
        const diz = n === 5 ? 'Vi os cinco. Segure firme...' : n ? `Vi ${n} de 5. Chegue mais perto, bem de cima.` : 'Aponte para os dados, bem de cima.';
        if (estado.textContent !== diz) estado.textContent = diz;
        const { quantos, melhor } = maisVotada();
        if (quantos >= VOTOS) { parar(melhor); return; }
      }
      setTimeout(olhar, 40);
    };
    olhar();
  };
  botao.addEventListener('click', async () => {
    if (fluxo) { const { quantos, melhor } = maisVotada(); parar(quantos >= 2 ? melhor : null); return; }
    if (abrindo) return;
    abrindo = true;
    achar('resultado').hidden = true; achar('bastidores').hidden = true;
    estado.textContent = 'Abrindo a câmera...';
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      video.srcObject = fluxo;
      await video.play();
      document.querySelector('.visor').hidden = false;
      botao.textContent = 'Ler agora';
      document.querySelector('.leitor').scrollIntoView({ block: 'start' });
      aoVivo();
    } catch (e) {
      if (fluxo) fechar();
      botao.textContent = 'Abrir a câmera';
      estado.textContent = e.name === 'NotAllowedError' ? 'O celular não deixou abrir a câmera. Libere nas permissões do site, ou escolha uma foto.' : 'Não consegui abrir a câmera. Escolha uma foto.';
    } finally { abrindo = false; }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && fluxo) { fechar(); estado.textContent = 'A câmera fechou.'; } });

  achar('foto').addEventListener('change', async (e) => {
    const [arquivo] = e.target.files;
    e.target.value = '';
    if (!arquivo) return;
    if (fluxo) fechar();
    estado.textContent = 'Lendo a foto...';
    try {
      const foto = await createImageBitmap(arquivo);
      document.querySelector('.visor').hidden = false;
      desenhar(foto, foto.width, foto.height, null);
      setTimeout(() => concluir(foto, foto.width, foto.height), 30); // deixa a foto aparecer antes da conta
    } catch { estado.textContent = 'Não consegui abrir esta foto. Tente outra, em JPG.'; }
  });
})();
