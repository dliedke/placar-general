// A página de teste da câmera (dados.html): abre a câmera ou uma foto, mostra o que o P.lerDados entendeu e as jogadas que dão.
(() => {
  const P = globalThis.Placar;
  const achar = (id) => document.getElementById(id);
  const visor = achar('visor');
  const estado = achar('estado'); const botao = achar('camera');
  const no = (tag, props = {}, ...filhos) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); n.append(...filhos); return n; };

  const PINOS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const dado = (face) => {
    const svg = (tag, props) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); return n; };
    const n = svg('svg', { class: 'dado', viewBox: '0 0 40 40', 'aria-hidden': 'true' });
    n.append(svg('rect', { width: 40, height: 40, rx: 9 }), ...PINOS[face].map((i) => svg('circle', { cx: 10 + (i % 3) * 10, cy: 10 + Math.floor(i / 3) * 10, r: 4 })));
    return n;
  };

  // ---------- Resultado ----------
  const quantos = () => (achar('dez').checked ? 10 : 5);
  let faces = [];
  const mostrarResultado = () => {
    const cartela = P.cartelaPara(faces.length, 'classica');
    const partida = { cartela, dados: faces.length, pontos: {}, boca: P.CARTELAS[cartela].boca };
    achar('resultado').hidden = false;
    achar('lidos').replaceChildren(...faces.map((f, i) => no('button', { type: 'button', 'aria-label': f ? `Dado ${i + 1}: ${f}. Trocar` : `Dado ${i + 1}: não vi. Escolher`, onclick: () => { faces[i] = (f % 6) + 1; mostrarResultado(); achar('lidos').children[i].focus(); } }, f ? dado(f) : no('span', { class: 'falta' }, '?'))));
    const faltam = faces.filter((f) => !f).length;
    const da = faltam ? [] : P.jogadasCom(partida, P.casas(partida), faces).da;
    const melhor = da[0]?.casa;
    achar('titulo').textContent = faltam ? (faltam === faces.length ? 'Não vi nenhum dado' : `Vi ${faces.length - faltam} de ${faces.length} dados`) : melhor.tipo === 'fixa' ? `Deu ${(melhor.fala ?? melhor.nome).toLowerCase()}!` : 'O que dá para marcar';
    achar('da').replaceChildren(...da.map(({ casa, pontos, mao }) => no('li', {}, casa.nome, ...(mao ? [no('small', {}, 'de mão')] : []), no('b', {}, String(pontos)))));
  };

  // A última leitura, para desenhar de novo quando ligam as bolinhas e para guardar a foto.
  let ultima = null;
  const camera = P.criarCamera({
    quantos, visor,
    comBolinhas: () => achar('mostrar').checked,
    dizer: (texto) => { if (estado.textContent !== texto) estado.textContent = texto; },
    aoAbrir: () => { document.querySelector('.visor').hidden = false; },
    aoLer: (leitura) => {
      ultima = leitura;
      botao.textContent = 'Ler de novo com a câmera';
      faces = Array.from({ length: quantos() }, (_, i) => leitura.dados[i]?.face ?? 0);
      achar('bastidores').hidden = false;
      achar('medida').textContent = `Foto de ${leitura.larg} × ${leitura.alt}, lida em ${leitura.maior} pontos e ${(leitura.foi / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s. Certeza: ${leitura.dados.map((d) => `${d.face} (${Math.round(d.certeza * 100)}%)`).join(', ') || 'nada'}.`;
      mostrarResultado();
      achar('resultado').scrollIntoView({ block: 'nearest' });
    },
  });
  achar('mostrar').addEventListener('change', () => { if (ultima && !camera.aberta()) P.desenharLeitura(visor, ultima, achar('mostrar').checked); });
  achar('guardar').addEventListener('click', (e) => {
    if (!ultima) { e.preventDefault(); return; }
    const c = document.createElement('canvas'); const k = Math.min(1, 2400 / Math.max(ultima.larg, ultima.alt));
    c.width = Math.round(ultima.larg * k); c.height = Math.round(ultima.alt * k); c.getContext('2d').drawImage(ultima.fonte, 0, 0, c.width, c.height);
    e.currentTarget.href = c.toDataURL('image/jpeg', 0.9);
  });
  botao.addEventListener('click', async () => {
    if (camera.aberta()) { camera.lerAgora(); return; }
    achar('resultado').hidden = true; achar('bastidores').hidden = true;
    if (!await camera.abrir()) return;
    botao.textContent = 'Ler agora';
    document.querySelector('.leitor').scrollIntoView({ block: 'start' });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && camera.aberta()) { camera.fechar(); botao.textContent = 'Abrir a câmera'; estado.textContent = 'A câmera fechou.'; } });
  achar('foto').addEventListener('change', (e) => {
    const [arquivo] = e.target.files;
    e.target.value = '';
    if (arquivo) camera.lerFoto(arquivo);
  });
})();
