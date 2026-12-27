// Página de teste, fora do placar: entender as perguntas com o Vosk, que roda no próprio celular. O microfone abre uma vez
// e fica aberto, e por isso o aparelho não deveria apitar. Não lê nem grava a partida de verdade.
(() => {
  const P = globalThis.Placar;
  const $ = (id) => document.getElementById(id);
  const VOSK = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
  const CONFERE = 'sha384-nqyY8clHf93uBYFkgkACShMTuvE3U57yXSJaf0Ws+XgzcoUe6OB/1BiOfHqKOWeg';
  const MODELO = 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-pt-0.3.tar.gz';
  const TAXA = 16000;
  const PEDACO = 4096;
  const FOLGA = 400; // depois que a voz termina, ainda sobra um resto de som na sala

  const partida = P.novaPartida({ nomes: ['Ana', 'Beto'], cartela: 'classica' });
  Object.assign(partida.jogadores[0].marcas, { n3: 9, quadra: 40 });
  Object.assign(partida.jogadores[1].marcas, { general: 0, n1: 2 });

  // ---------- Vocabulário ----------
  // Com poucas palavras ele erra menos e gasta menos. As de conversa existem para a conversa da mesa ter onde cair:
  // sem elas, tudo o que se fala vira a pergunta mais parecida.
  const PERGUNTAS = ['o que é bom', 'o que ainda é bom', 'o que falta', 'o que ainda falta', 'quais são bons', 'quais faltam', 'quais são as opções',
    'o que eu posso fazer', 'o que eu posso marcar', 'o que dá para fazer', 'o que sobrou', 'o que é bom para', 'o que falta para o'];
  const CASAS = ['um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'general', 'quadra', 'fula', 'full', 'sequência', 'trinca', 'livre'];
  const CONVERSA = `agora vez sua seu minha meu jogar joga jogo jogou jogada vai vamos vou não sim é foi era está tá eu você ele ela a gente quem quando
    onde como por que porque isso esse essa aqui aí ali lá de do da no na em com sem para mim muito mais menos bem mal novo logo anda hoje ontem amanhã
    ponto pontos dado dados copo mesa ganhou perdeu quero quer tem tinha deu tirei tirou marca marcar passa pega dá olha nossa caramba só já ainda também
    tudo nada vinte trinta quarenta cinquenta dez`.split(/\s+/);
  const nomes = partida.jogadores.map((j) => j.nome.toLowerCase());
  const vocabulario = JSON.stringify([...new Set([
    ...PERGUNTAS, ...nomes.flatMap((n) => PERGUNTAS.map((p) => `${p} pro ${n}`)),
    ...CASAS.flatMap((c) => [`o ${c} é bom`, `a ${c} é boa`, `${c} é bom`, `${c} ainda dá`, `posso marcar o ${c}`, `falta o ${c}`, `é bom o ${c}`, `o ${c} tá livre`, `a ${c} já foi`]),
    ...nomes.flatMap((n) => [`para o ${n}`, `para a ${n}`, `pro ${n}`, `pra ${n}`]),
    ...CONVERSA, '[unk]',
  ])]);

  // ---------- Registro ----------
  const linhas = [];
  const anotar = (texto) => {
    const hora = new Date().toLocaleTimeString('pt-BR');
    linhas.push(`${hora} ${texto}`);
    const li = document.createElement('li');
    li.textContent = `${hora} ${texto}`;
    $('registro').prepend(li);
    while ($('registro').children.length > 40) $('registro').lastChild.remove();
  };
  const estado = (texto) => { $('estado').textContent = texto; };

  // ---------- Modelo ----------
  let modelo = null;

  const carregarVosk = () => globalThis.Vosk ? Promise.resolve() : new Promise((ok, erro) => {
    const s = document.createElement('script');
    Object.assign(s, { src: VOSK, integrity: CONFERE, crossOrigin: 'anonymous', onload: ok, onerror: () => { s.remove(); erro(new Error('não baixou o reconhecedor')); } });
    document.head.append(s);
  });

  $('preparar').onclick = async () => {
    $('preparar').disabled = true;
    $('andamento').hidden = false;
    estado('Baixando e preparando. Na primeira vez pode demorar.');
    const inicio = performance.now();
    try {
      await carregarVosk();
      const novo = new Vosk.Model(MODELO, -1);
      await new Promise((ok, erro) => {
        novo.on('load', (m) => (m.result ? ok() : erro(new Error('o modelo não abriu'))));
        novo.on('error', (m) => erro(new Error(m.error)));
      });
      modelo = novo;
      const segundos = ((performance.now() - inicio) / 1000).toFixed(1);
      estado(`Pronto em ${segundos} s. Agora ligue o microfone.`);
      anotar(`Preparado em ${segundos} s`);
      $('ligar').disabled = false;
    } catch (e) {
      estado(`Não deu certo: ${e?.message || e}. Confira a internet e tente de novo.`);
      anotar(`ERRO ao preparar: ${e?.message || e}`);
      $('preparar').disabled = false;
    }
    $('andamento').hidden = true;
  };

  // ---------- Microfone ----------
  let aberto = null;
  let surdoAte = 0;
  let trava = null;

  const responder = (texto) => {
    const pedido = P.escutar(partida, [[texto]]);
    if (!pedido) { anotar(`Ouviu "${texto}" e não respondeu`); return; }
    const resposta = P.responder(partida, pedido).texto;
    $('resposta').textContent = resposta;
    anotar(`Ouviu "${texto}" e respondeu "${resposta}"`);
    falar(resposta, pedido.casas ? 1 : 0.75);
  };
  const falar = (texto, ritmo) => P.falar(texto, ritmo, () => { surdoAte = performance.now() + FOLGA; });

  const desligar = () => {
    if (!aberto) return;
    const { som, contexto, no, ouvinte, enviados, voltaram, atrasoMaximo } = aberto;
    aberto = null;
    no.onaudioprocess = null;
    som.getTracks().forEach((t) => t.stop());
    contexto.close().catch(() => {});
    ouvinte.remove();
    trava?.release().catch(() => {});
    trava = null;
    $('ligar').textContent = 'Ligar o microfone';
    $('nivel').value = 0;
    $('ouvido').textContent = '';
    anotar(`Microfone desligado. Pedaços: ${voltaram} de ${enviados}, atraso máximo ${(atrasoMaximo * PEDACO / contexto.sampleRate).toFixed(1)} s`);
  };

  const ligar = async () => {
    P.soltarVoz();
    // Dentro do toque, senão o iPhone deixa o som parado.
    const contexto = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ sampleRate: TAXA });
    let som = null;
    try {
      contexto.resume();
      som = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: $('eco').checked, noiseSuppression: true, autoGainControl: true } });
      const ouvinte = new modelo.KaldiRecognizer(contexto.sampleRate, vocabulario);
      const no = contexto.createScriptProcessor(PEDACO, 1, 1);
      const este = { som, contexto, no, ouvinte, enviados: 0, voltaram: 0, atrasoMaximo: 0 };
      ouvinte.on('partialresult', (m) => { este.voltaram++; if (m.result.partial) $('ouvido').textContent = m.result.partial; });
      // Só responde à frase terminada: no meio dela, um pedaço de conversa parece pergunta com mais frequência.
      ouvinte.on('result', (m) => {
        este.voltaram++;
        const texto = (m.result.text ?? '').replace(/\[unk\]/g, ' ').replace(/ +/g, ' ').trim();
        if (aberto !== este || !texto || P.falando()) return;
        $('ouvido').textContent = texto;
        responder(texto);
      });
      ouvinte.on('error', (m) => { este.voltaram++; anotar(`ERRO ao ouvir: ${m.error}`); });
      no.onaudioprocess = (e) => {
        const dados = e.inputBuffer.getChannelData(0);
        $('nivel').value = Math.min(1, Math.sqrt(dados.reduce((s, x) => s + x * x, 0) / dados.length) * 6);
        // O microfone continua aberto enquanto a voz fala, mas o que entra vira silêncio, para não ouvir a si mesmo.
        const surdo = P.falando() || performance.now() < surdoAte;
        este.enviados++;
        este.atrasoMaximo = Math.max(este.atrasoMaximo, este.enviados - este.voltaram);
        ouvinte.acceptWaveformFloat(surdo ? new Float32Array(dados.length) : dados, contexto.sampleRate);
      };
      contexto.createMediaStreamSource(som).connect(no);
      no.connect(contexto.destination); // sem isto o Chrome não chama o onaudioprocess; a saída fica muda
      som.getAudioTracks()[0].onended = () => { anotar('O aparelho fechou o microfone'); if (aberto === este) desligar(); };
      aberto = este;
      $('ligar').textContent = 'Desligar o microfone';
      anotar(`Microfone ligado, ${contexto.sampleRate} Hz, cancelar eco ${$('eco').checked ? 'ligado' : 'desligado'}`);
      trava = await navigator.wakeLock?.request('screen').catch(() => null);
    } catch (e) {
      som?.getTracks().forEach((t) => t.stop());
      contexto.close().catch(() => {});
      anotar(`ERRO no microfone: ${e.name} ${e.message}`);
      $('resposta').textContent = e.name === 'NotAllowedError' ? 'O navegador não deixou usar o microfone. Libere nas permissões do site.' : `O microfone não abriu: ${e.message}`;
    }
  };

  $('ligar').onclick = async () => {
    if (aberto) { desligar(); return; }
    $('ligar').disabled = true;
    await ligar();
    $('ligar').disabled = !modelo;
  };
  $('eco').onchange = async () => { if (aberto) { desligar(); await ligar(); } };
  $('voz').onclick = () => falar('Ana, o cinco é bom.', 1);
  document.addEventListener('pointerdown', () => P.calar(), true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { P.calar(); desligar(); } });

  // ---------- Resultado ----------
  $('copiar').onclick = async () => {
    const texto = [navigator.userAgent, ...linhas].join('\n');
    try { await navigator.clipboard.writeText(texto); $('copiar').textContent = 'Copiado'; } catch { $('copiar').textContent = 'Não copiou: mande uma captura de tela'; }
    setTimeout(() => { $('copiar').textContent = 'Copiar o resultado'; }, 2500);
  };

  // O Vosk guarda o modelo no IndexedDB, com este nome.
  $('apagar').onclick = () => {
    desligar();
    modelo?.terminate();
    modelo = null;
    $('ligar').disabled = true;
    $('preparar').disabled = false;
    const pedido = indexedDB.deleteDatabase('/vosk');
    pedido.onsuccess = () => estado('Apagado. Para testar de novo, baixe outra vez.');
    pedido.onerror = () => estado('Não consegui apagar. Limpe os dados do site no navegador.');
  };
})();
