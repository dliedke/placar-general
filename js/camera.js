// Lê os dados com a câmera, ao vivo, ou de uma foto. Serve à cartela (app.js) e à página de teste (dados-teste.js).
// Quem lê a imagem é o P.lerDados. Aqui ficam abrir e fechar a câmera, decidir quando a leitura vale e desenhar por cima.
(() => {
  const P = globalThis.Placar ??= {};

  // A foto grande é lida menor, que basta e é mais rápido.
  const rascunho = document.createElement('canvas'); const caneta = rascunho.getContext('2d', { willReadFrequently: true });
  const lerEm = (fonte, larg, alt, maior, quantos) => {
    const de = performance.now();
    const k = Math.min(1, maior / Math.max(larg, alt));
    rascunho.width = Math.round(larg * k); rascunho.height = Math.round(alt * k);
    caneta.drawImage(fonte, 0, 0, rascunho.width, rascunho.height);
    const lida = P.lerDados(caneta.getImageData(0, 0, rascunho.width, rascunho.height), quantos);
    return { ...lida, todos: lida.dados.length === quantos, k, maior: Math.max(rascunho.width, rascunho.height), foi: performance.now() - de, fonte, larg, alt };
  };
  // Uma foto só: se faltar dado, lê de novo com mais detalhe.
  const lerCaprichado = (fonte, larg, alt, quantos) => {
    const de = performance.now();
    let melhor = null;
    for (const maior of [1100, 1700, 2400]) {
      const r = lerEm(fonte, larg, alt, maior, quantos);
      if (!melhor || r.peso > melhor.peso * 1.05) melhor = r;
      if ((r.todos && r.dados.every(P.dadoCerto)) || Math.max(larg, alt) <= maior) break;
    }
    return { ...melhor, foi: performance.now() - de };
  };

  // Verde é certeza, amarelo é para conferir.
  P.dadoCerto = (d) => d.certeza > 0.6;
  // O pedaço da foto com os dados e uma folga em volta, deitado, para conferir de perto. Só com todos: o que faltou pode estar fora.
  const pertoDos = (dados, lida, larg, alt) => {
    const faixa = (eixo, fim) => { const v = dados.map((d) => [d[eixo] - d.lado, d[eixo] + d.lado]).flat(); return [Math.max(0, Math.min(...v) / lida), Math.min(fim, Math.max(...v) / lida)]; };
    const [x0, x1] = faixa('x', larg); const [y0, y1] = faixa('y', alt);
    const a = Math.max(y1 - y0, (x1 - x0) / 2); const l = Math.min(larg, Math.max(x1 - x0, 2 * a));
    const encaixar = (meio, tamanho, fim) => Math.max(0, Math.min(fim - tamanho, meio - tamanho / 2));
    return { x: encaixar((x0 + x1) / 2, l, larg), y: encaixar((y0 + y1) / 2, Math.min(a, alt), alt), l, a: Math.min(a, alt) };
  };
  const COR_CERTA = '#35e08a'; const COR_DUVIDA = '#ffcb2e';
  P.desenharLeitura = (visor, { fonte, larg, alt, k: lida, dados = [], bolinhas = [], todos }, comBolinhas = false, perto = false) => {
    const tela = visor.getContext('2d');
    const { x, y, l, a } = perto && todos ? pertoDos(dados, lida, larg, alt) : { x: 0, y: 0, l: larg, a: alt };
    const k = Math.min(1, 1400 / Math.max(l, a));
    visor.width = Math.round(l * k); visor.height = Math.round(a * k);
    tela.drawImage(fonte, x, y, l, a, 0, 0, visor.width, visor.height);
    tela.translate(-x * k, -y * k);
    const z = k / lida; const grosso = Math.max(3, visor.width / 220);
    if (comBolinhas) {
      tela.strokeStyle = '#ff4fd8'; tela.lineWidth = grosso / 2;
      for (const p of bolinhas) { tela.beginPath(); tela.arc(p.x * z, p.y * z, p.r * z + grosso / 2, 0, 7); tela.stroke(); }
    }
    for (const d of dados) {
      const cor = P.dadoCerto(d) ? COR_CERTA : COR_DUVIDA; const meio = (d.lado * z) / 2 + grosso;
      tela.save(); tela.translate(d.x * z, d.y * z);
      tela.save(); tela.rotate(d.angulo ?? 0); tela.strokeStyle = cor; tela.lineWidth = grosso; tela.beginPath(); tela.roundRect(-meio, -meio, 2 * meio, 2 * meio, meio / 3); tela.stroke(); tela.restore();
      const r = Math.max(meio * 0.52, visor.width / 45);
      tela.translate(meio, -meio); tela.fillStyle = '#14225f'; tela.beginPath(); tela.arc(0, 0, r, 0, 7); tela.fill();
      tela.fillStyle = cor; tela.font = `800 ${r * 1.5}px Barlow, sans-serif`; tela.textAlign = 'center'; tela.textBaseline = 'middle'; tela.fillText(d.face, 0, r * 0.08);
      tela.restore();
    }
  };

  // Ao vivo, cada leitura é um voto. Uma sozinha pode errar, por tremida ou reflexo: para quando a mesma ganha VOTOS das últimas
  // JANELA, e fica com a foto em que ela saiu melhor.
  const VOTOS = 4; const JANELA = 6;

  // `quantos` diz com quantos dados se joga, `visor` é o canvas, `dizer` recebe o que escrever, `aoAbrir` avisa que a imagem apareceu e `aoLer` recebe a leitura final. Com `perto`, a foto lida aparece
  // aproximada nos dados.
  P.criarCamera = ({ quantos = () => 5, visor, dizer, aoAbrir, aoLer, comBolinhas = () => false, perto = false }) => {
    const porExtenso = () => P.MODALIDADES[quantos()].extenso;
    let fluxo = null; let votos = [];
    let vez = 0; // muda a cada abrir e fechar: o que ficou para trás percebe que não vale mais
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    const soltar = (f) => f?.getTracks().forEach((t) => t.stop());
    const fechar = () => { vez++; soltar(fluxo); fluxo = null; votos = []; video.srcObject = null; };

    const concluir = (leitura) => {
      P.desenharLeitura(visor, leitura, comBolinhas(), perto);
      dizer(!leitura.todos ? 'Faltou dado. Tente mais de perto, bem de cima e com mais luz, ou complete embaixo.' : leitura.dados.every(P.dadoCerto) ? `Li os ${porExtenso()} dados.` : `Li os ${porExtenso()}, mas confira os de amarelo.`);
      aoLer(leitura);
    };
    const tirar = () => { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); return c; };
    // A leitura mais votada, pela sua melhor foto. Só entram as que viram todos os dados.
    const maisVotada = () => {
      const iguais = votos.filter((v) => v.faces).map((v) => votos.filter((x) => x.faces === v.faces)).sort((a, b) => b.length - a.length)[0] ?? [];
      return { iguais: iguais.length, melhor: iguais.sort((a, b) => b.certeza - a.certeza)[0]?.leitura };
    };
    const olhar = (minha) => {
      if (vez !== minha) return;
      if (video.videoWidth) {
        const foto = tirar();
        const leitura = lerEm(foto, foto.width, foto.height, 900, quantos());
        P.desenharLeitura(visor, leitura, comBolinhas());
        const n = leitura.dados.length;
        const certeza = Math.min(1, ...leitura.dados.map((d) => d.certeza));
        votos = [...votos, { faces: leitura.todos && certeza > 0.55 ? leitura.dados.map((d) => d.face).sort().join('') : '', certeza, leitura }].slice(-JANELA);
        dizer(leitura.todos ? `Vi os ${porExtenso()}. Segure firme...` : n ? `Vi ${n} de ${quantos()}. Chegue mais perto, bem de cima.` : 'Aponte para os dados, bem de cima.');
        const { iguais, melhor } = maisVotada();
        if (iguais >= VOTOS) { fechar(); concluir(melhor); return; }
      }
      setTimeout(() => olhar(minha), 40);
    };

    return {
      aberta: () => Boolean(fluxo),
      fechar,
      // Diz se abriu. Se fecharem enquanto o celular ainda pede a permissão, a câmera não pode ficar ligada sozinha.
      abrir: async () => {
        fechar();
        const minha = vez;
        dizer('Abrindo a câmera...');
        let novo = null;
        try {
          novo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
          if (vez !== minha) { soltar(novo); return false; }
          fluxo = novo;
          video.srcObject = novo;
          await video.play();
          if (vez !== minha) return false;
          aoAbrir?.();
          olhar(minha);
          return true;
        } catch (e) {
          soltar(novo);
          if (vez !== minha) return false;
          fechar();
          dizer(e.name === 'NotAllowedError' ? 'O celular não deixou abrir a câmera. Libere nas permissões do site, ou use uma foto.' : 'Não consegui abrir a câmera. Use uma foto.');
          return false;
        }
      },
      // Quem não quer esperar: vale a leitura que já se repetiu ou, sem ela, uma foto de agora lida com capricho.
      lerAgora: () => {
        if (!fluxo || !video.videoWidth) return;
        const { iguais, melhor } = maisVotada();
        const foto = iguais >= 2 ? null : tirar();
        fechar();
        concluir(foto ? lerCaprichado(foto, foto.width, foto.height, quantos()) : melhor);
      },
      lerFoto: async (arquivo) => {
        fechar();
        const minha = vez;
        dizer('Lendo a foto...');
        try {
          const foto = await createImageBitmap(arquivo);
          if (vez !== minha) return;
          aoAbrir?.();
          P.desenharLeitura(visor, { fonte: foto, larg: foto.width, alt: foto.height, k: 1 });
          setTimeout(() => { if (vez === minha) concluir(lerCaprichado(foto, foto.width, foto.height, quantos())); }, 30); // deixa a foto aparecer antes da conta
        } catch { dizer('Não consegui abrir esta foto. Tente outra, em JPG.'); }
      },
    };
  };
})();
