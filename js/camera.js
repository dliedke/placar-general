// Lê os dados com a câmera, ao vivo, ou de uma foto. Serve à cartela (app.js) e à página de teste (dados-teste.js).
// Quem lê a imagem é o P.lerDados, fora da tela (ajudante.js). Aqui ficam abrir e fechar a câmera, decidir quando a leitura vale e desenhar por cima.
(() => {
  const P = globalThis.Placar ??= {};

  // Lê a foto, ou só um pedaço dela, reduzida para caber em `maior`, que basta e é mais rápido. O que volta está nas medidas da foto inteira.
  const rascunho = document.createElement('canvas'); const caneta = rascunho.getContext('2d', { willReadFrequently: true });
  const lerEm = async ({ fonte, larg, alt }, quantos, maior, pedaco) => {
    const de = performance.now();
    const { x, y, l, a } = pedaco ?? { x: 0, y: 0, l: larg, a: alt };
    const k = Math.min(1, maior / Math.max(l, a));
    rascunho.width = Math.round(l * k); rascunho.height = Math.round(a * k);
    caneta.imageSmoothingQuality = 'high'; // mudar o tamanho do canvas volta para a baixa, que serrilha as bolinhas
    caneta.drawImage(fonte, x, y, l, a, 0, 0, rascunho.width, rascunho.height);
    const { data, width, height } = caneta.getImageData(0, 0, rascunho.width, rascunho.height);
    const lida = await P.ajudantes.pedir('ler', { data, width, height }, quantos, { x: (larg / 2 - x) * k, y: (alt / 2 - y) * k, foco: P.FOCO * Math.max(larg, alt) * k });
    const naFoto = (p) => ({ ...p, x: p.x / k + x, y: p.y / k + y });
    const dadoNaFoto = (d) => ({ ...naFoto(d), lado: d.lado / k, cantos: d.cantos.map(([cx, cy]) => [cx / k + x, cy / k + y]) });
    return {
      fonte, larg, alt, peso: lida.peso, todos: lida.dados.length === quantos, maior: Math.max(width, height), foi: performance.now() - de,
      dados: lida.dados.map(dadoNaFoto), reflexos: lida.reflexos.map(dadoNaFoto),
      bolinhas: lida.bolinhas.map((p) => ({ ...naFoto(p), r: p.r / k })),
    };
  };
  // Onde estão os dados na foto, em pixels inteiros: meio pixel de diferença borra o pedaço todo.
  const pedacoDe = (leitura) => {
    const onde = P.ondeEstao(leitura, leitura.larg, leitura.alt);
    if (!onde) return null;
    const x = Math.floor(onde.x); const y = Math.floor(onde.y);
    return { x, y, l: Math.min(leitura.larg - x, Math.ceil(onde.l)), a: Math.min(leitura.alt - y, Math.ceil(onde.a)) };
  };
  const certa = (r) => r.todos && r.dados.every(P.dadoCerto);
  // Uma foto só: a inteira, para achar os dados, e depois o pedaço deles, com mais detalhe. Se ainda faltar, tenta a inteira maior.
  const lerCaprichado = async (foto, quantos) => {
    const de = performance.now();
    let melhor = await lerEm(foto, quantos, 1100);
    const tentar = async (maior, pedaco) => { const r = await lerEm(foto, quantos, maior, pedaco); if (r.peso > melhor.peso * 0.95 || (certa(r) && !certa(melhor))) melhor = r; };
    const pedaco = pedacoDe(melhor);
    if (pedaco) await tentar(1700, pedaco);
    if (!certa(melhor) && Math.max(foto.larg, foto.alt) > 1100) await tentar(2000);
    return { ...melhor, foi: performance.now() - de };
  };

  // Verde é certeza, amarelo é para conferir, e vermelho é o que o reflexo não deixou ler.
  P.dadoCerto = (d) => d.certeza > 0.6;
  // O pedaço da foto com os dados e uma folga em volta, deitado, para conferir de perto. Só com todos: o que faltou pode estar fora.
  const pertoDos = (dados, larg, alt) => {
    const faixa = (eixo, fim) => { const v = dados.map((d) => [d[eixo] - d.lado, d[eixo] + d.lado]).flat(); return [Math.max(0, Math.min(...v)), Math.min(fim, Math.max(...v))]; };
    const [x0, x1] = faixa('x', larg); const [y0, y1] = faixa('y', alt);
    const a = Math.max(y1 - y0, (x1 - x0) / 2); const l = Math.min(larg, Math.max(x1 - x0, 2 * a));
    const encaixar = (meio, tamanho, fim) => Math.max(0, Math.min(fim - tamanho, meio - tamanho / 2));
    return { x: encaixar((x0 + x1) / 2, l, larg), y: encaixar((y0 + y1) / 2, Math.min(a, alt), alt), l, a: Math.min(a, alt) };
  };
  const COR_CERTA = '#35e08a'; const COR_DUVIDA = '#ffcb2e'; const COR_REFLEXO = '#ff6a5c';
  // Sem a `fonte`, desenha só as molduras, para ficar por cima do vídeo.
  P.desenharLeitura = (visor, { fonte, larg, alt, dados = [], reflexos = [], bolinhas = [], todos }, comBolinhas = false, perto = false) => {
    const tela = visor.getContext('2d');
    const { x, y, l, a } = perto && todos ? pertoDos(dados, larg, alt) : { x: 0, y: 0, l: larg, a: alt };
    const k = Math.min(1, 1400 / Math.max(l, a));
    visor.width = Math.round(l * k); visor.height = Math.round(a * k);
    if (fonte) tela.drawImage(fonte, x, y, l, a, 0, 0, visor.width, visor.height);
    const ponto = (px, py) => [(px - x) * k, (py - y) * k];
    const grosso = Math.max(3, visor.width / 220);
    if (comBolinhas) {
      tela.strokeStyle = '#ff4fd8'; tela.lineWidth = grosso / 2;
      for (const p of bolinhas) { tela.beginPath(); tela.arc(...ponto(p.x, p.y), p.r * k + grosso / 2, 0, 7); tela.stroke(); }
    }
    for (const d of [...dados, ...reflexos]) {
      const cor = d.reflexo ? COR_REFLEXO : P.dadoCerto(d) ? COR_CERTA : COR_DUVIDA;
      // A moldura segue a face de cima, que de lado não é um quadrado. O número fica do lado de fora do canto de cima, à direita, para não tapar as bolinhas.
      const cantos = d.cantos.map((c) => ponto(...c));
      tela.strokeStyle = cor; tela.lineWidth = grosso; tela.lineJoin = 'round';
      tela.beginPath(); cantos.forEach((c) => tela.lineTo(...c)); tela.closePath(); tela.stroke();
      const r = Math.max(d.lado * k * 0.2, visor.width / 40);
      const canto = cantos.reduce((m, c) => (c[0] - c[1] > m[0] - m[1] ? c : m));
      const meio = ponto(d.x, d.y); const vao = Math.hypot(canto[0] - meio[0], canto[1] - meio[1]);
      const [cx, cy] = [0, 1].map((i) => canto[i] + ((canto[i] - meio[i]) / vao) * r * 0.5);
      tela.fillStyle = '#14225f'; tela.beginPath(); tela.arc(cx, cy, r, 0, 7); tela.fill();
      tela.fillStyle = cor; tela.font = `800 ${r * 1.5}px Barlow, sans-serif`; tela.textAlign = 'center'; tela.textBaseline = 'middle'; tela.fillText(d.reflexo ? '?' : d.face, cx, cy + r * 0.08);
    }
  };

  // Ao vivo, cada leitura é um voto. Uma sozinha pode errar, por tremida ou reflexo: para quando a mesma ganha VOTOS das últimas
  // JANELA, e fica com a foto em que ela saiu melhor.
  const VOTOS = 3; const JANELA = 5;
  const ENTRE = 150; // milissegundos, pelo menos, entre uma foto e a outra, para os votos não serem todos da mesma tremida
  // O tamanho em que se lê o pedaço dos dados. Cinco dados ficam maiores na foto, e a menor acerta o mesmo em dois terços do tempo.
  const DETALHE = { 5: 850, 10: 1200 };
  const REFLEXO = P.t('Tem muito reflexo nos dados. Mude o ângulo ou a luz', 'Too much glare on the dice. Change the angle or the light');

  // `quantos` diz com quantos dados se joga, `visor` é o canvas, que fica por cima do vídeo enquanto a câmera está aberta, `dizer` recebe o que escrever, `aoAbrir` avisa que a imagem apareceu e `aoLer` recebe a leitura final. Com `perto`, a foto lida aparece
  // aproximada nos dados.
  P.criarCamera = ({ quantos = () => 5, visor, dizer, aoAbrir, aoLer, comBolinhas = () => false, perto = false }) => {
    const porExtenso = () => P.MODALIDADES[quantos()].extenso;
    let fluxo = null; let votos = []; let pedaco = null; let faltou = false;
    let tirada = 0; let desenhada = 0; // a hora da última foto e a da que está na tela
    let vez = 0; // muda a cada abrir e fechar: o que ficou para trás percebe que não vale mais
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, ariaHidden: 'true' });
    const soltar = (f) => f?.getTracks().forEach((t) => t.stop());
    const fechar = () => { vez++; soltar(fluxo); fluxo = null; votos = []; pedaco = null; faltou = false; video.srcObject = null; video.remove(); };

    const concluir = (leitura) => {
      P.desenharLeitura(visor, leitura, comBolinhas(), perto);
      dizer(leitura.reflexos.length ? `${REFLEXO}${P.t(' e leia de novo, ou complete embaixo.', ' and read again, or fill in below.')}`
        : !leitura.todos ? P.t('Faltou dado. Tente mais de perto, mais de cima ou com menos reflexo, ou complete embaixo.', 'Some dice are missing. Try closer, from higher up or with less glare, or fill in below.')
        : leitura.dados.every(P.dadoCerto) ? P.t(`Li os ${porExtenso()} dados.`, `Read all ${porExtenso()} dice.`) : P.t(`Li os ${porExtenso()}, mas confira os de amarelo.`, `Read all ${porExtenso()}, but check the yellow ones.`));
      aoLer(leitura);
    };
    const tirar = () => { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); return { fonte: c, larg: c.width, alt: c.height }; };
    // A leitura mais votada, pela sua melhor foto. Só entram as que viram todos os dados.
    const maisVotada = () => {
      const iguais = votos.filter((v) => v.faces).map((v) => votos.filter((x) => x.faces === v.faces)).sort((a, b) => b.length - a.length)[0] ?? [];
      return { iguais: iguais.length, melhor: iguais.sort((a, b) => b.certeza - a.certeza)[0]?.leitura };
    };
    const vota = (leitura) => {
      const certeza = Math.min(1, ...leitura.dados.map((d) => d.certeza));
      votos = [...votos, { faces: leitura.todos && certeza > 0.55 ? leitura.dados.map((d) => d.face).sort().join('') : '', certeza, leitura }].slice(-JANELA);
    };
    // Dois olhos, um em cada ajudante, para juntar os votos mais depressa. O segundo só abre quando o primeiro já achou onde estão os dados.
    const olho = async (minha, primeiro) => {
      for (; vez === minha; await new Promise((ok) => { setTimeout(ok, 40); })) {
        const em = performance.now();
        if (!video.videoWidth || (!primeiro && !pedaco) || em - tirada < ENTRE) continue;
        tirada = em;
        const foto = tirar(); const pede = quantos();
        // A inteira só para achar os dados. Enquanto o pedaço mostra todos, a próxima já é lida nele, que é bem mais rápido.
        let leitura = null; let onde = pedaco;
        if (!onde) {
          leitura = await lerEm(foto, pede, 900);
          if (vez !== minha) return;
          onde = pedaco = pedacoDe(leitura);
        }
        if (onde) leitura = await lerEm(foto, pede, faltou ? DETALHE[10] : DETALHE[pede], onde);
        if (vez !== minha) return;
        vota(leitura);
        if (em > desenhada) { // a do outro olho pode ter sido tirada depois e chegado antes
          desenhada = em;
          faltou = leitura.dados.length + leitura.reflexos.length < pede;
          pedaco = faltou ? null : pedacoDe(leitura);
          P.desenharLeitura(visor, { ...leitura, fonte: null }, comBolinhas());
          const n = leitura.dados.length;
          dizer(leitura.reflexos.length ? `${REFLEXO}.` : leitura.todos ? P.t(`Vi os ${porExtenso()}. Segure firme...`, `I see all ${porExtenso()}. Hold still...`)
            : n ? P.t(`Vi ${n} de ${pede}. Chegue mais perto ou olhe mais de cima.`, `I see ${n} of ${pede}. Get closer or look from higher up.`) : P.t('Aponte para os dados.', 'Point at the dice.'));
        }
        const { iguais, melhor } = maisVotada();
        if (iguais >= VOTOS) { fechar(); concluir(melhor); return; }
      }
    };
    // Uma foto só: ela aparece na hora, parada, e a leitura vem depois.
    const lerUma = async (foto) => {
      const minha = vez;
      P.desenharLeitura(visor, foto);
      dizer(P.t('Lendo a foto...', 'Reading the photo...'));
      const leitura = await lerCaprichado(foto, quantos());
      if (vez === minha) concluir(leitura);
    };

    return {
      aberta: () => Boolean(fluxo),
      fechar,
      // Diz se abriu. Se fecharem enquanto o celular ainda pede a permissão, a câmera não pode ficar ligada sozinha.
      abrir: async () => {
        fechar();
        const minha = vez;
        dizer(P.t('Abrindo a câmera...', 'Opening the camera...'));
        let novo = null;
        try {
          novo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
          if (vez !== minha) { soltar(novo); return false; }
          fluxo = novo;
          video.srcObject = novo;
          await video.play();
          if (vez !== minha) return false;
          // A imagem aparece já, ao vivo, sem esperar a primeira leitura.
          P.desenharLeitura(visor, { larg: video.videoWidth, alt: video.videoHeight });
          visor.before(video);
          aoAbrir?.();
          olho(minha, true); olho(minha, false);
          return true;
        } catch (e) {
          soltar(novo);
          if (vez !== minha) return false;
          fechar();
          dizer(e.name === 'NotAllowedError' ? P.t('O celular não deixou abrir a câmera. Libere nas permissões do site, ou use uma foto.', 'The phone blocked the camera. Allow it in the site permissions, or use a photo.') : P.t('Não consegui abrir a câmera. Use uma foto.', 'Could not open the camera. Use a photo.'));
          return false;
        }
      },
      // Quem não quer esperar: vale a leitura que já se repetiu ou, sem ela, uma foto de agora lida com capricho. Diz se vai ler.
      lerAgora: () => {
        if (!fluxo || !video.videoWidth) return false;
        const { iguais, melhor } = maisVotada();
        const foto = iguais >= 2 ? null : tirar();
        fechar();
        if (foto) lerUma(foto); else concluir(melhor);
        return true;
      },
      lerFoto: async (arquivo) => {
        fechar();
        const minha = vez;
        dizer(P.t('Lendo a foto...', 'Reading the photo...'));
        try {
          const fonte = await createImageBitmap(arquivo);
          if (vez !== minha) return;
          aoAbrir?.();
          await lerUma({ fonte, larg: fonte.width, alt: fonte.height });
        } catch { dizer(P.t('Não consegui abrir esta foto. Tente outra, em JPG.', 'Could not open this photo. Try another one, in JPG.')); }
      },
    };
  };
})();
