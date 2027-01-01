// O ouvido sem apito: entende as perguntas no próprio aparelho, com o Vosk. O reconhecimento do navegador abre e fecha o
// microfone o tempo todo, e o Android apita a cada vez. Aqui ele abre uma vez e fica aberto.
(() => {
  const P = (globalThis.Placar ??= {});
  const VOSK = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js'; // o sw.js guarda este endereço: mude nos dois
  const CONFERE = 'sha384-nqyY8clHf93uBYFkgkACShMTuvE3U57yXSJaf0Ws+XgzcoUe6OB/1BiOfHqKOWeg';
  const MODELO = `https://ccoreilly.github.io/vosk-browser/models/${P.t('vosk-model-small-pt-0.3', 'vosk-model-small-en-us-0.15')}.tar.gz`;
  const PASTA = MODELO.replace(/\W/g, '_'); // onde o Vosk guarda este modelo: quem troca de idioma fica com os dois
  const TAXA = 16000;
  const FOLGA = 400; // depois que a voz termina, ainda sobra um resto de som na sala
  const ECO = 2000;
  const MAX_ATRASO = 8; // segundos de som na fila; em celular lento, passar disso é responder tarde demais
  const DUVIDA = 1500; // "risca o", uma pausa, "três", ou "é bom", uma pausa, "o cinco"
  const EMENDA = 3000; // "dezesseis", uma pausa, "no quatro": o Vosk separa em duas frases
  const INSISTE = 6000; // "bom", e em seguida "bom" de novo, é quem pergunta "o que é bom" e o celular corta
  const PARADO = 3000; // tanto tempo sem chegar som, com o microfone aberto, é o aparelho que parou de mandar
  // Tanto tempo só com zeros não é silêncio, é microfone morto. No Android pode ser também um aparelho que zera o som da sala
  // quieta, e por isso lá espera mais, e o dobro a cada vez que não adiantou.
  const MUDO = P.iphone ? 1500 : 8000;
  const TRAVADO = 6000; // o Vosk recebeu som e não respondeu
  const RENOVAR = P.iphone ? 20000 : 120000; // abre outro microfone de tempos em tempos, mesmo sem sinal de defeito
  const MAX_ERROS = 3; // o Vosk quebrado responde com erro a cada pedaço de som, e não volta sozinho
  const MAX_RECARGAS = 3;
  const SEM_RESPOSTA = 5000; // o pedido do microfone ficou pendurado
  const MAX_PAUSA = 8000;
  const SILENCIO = 2; // segundos de silêncio depois da fala, para ele perceber que a frase acabou
  // Com ?ouvi=cru, o som vem sem o tratamento do aparelho, que pode ser o que corta o começo das frases.
  const CRU = new URLSearchParams(globalThis.location?.search).get('ouvi') === 'cru';
  const Contexto = globalThis.AudioContext ?? globalThis.webkitAudioContext;

  P.temOuvidoLocal = Boolean(globalThis.WebAssembly && globalThis.indexedDB && Contexto && globalThis.navigator?.mediaDevices?.getUserMedia);

  // Entender o silêncio custa tanto quanto entender a fala, e em celular lento o som se acumula até faltar pedaço da pergunta.
  // O porteiro só deixa passar a fala, com um pouco do som de antes e do silêncio de depois. Ele só vale enquanto houver
  // atraso, porque também pode barrar voz baixa. Recebe um bloco de som, ou null para o app se fazer de surdo, e devolve os
  // blocos que valem.
  P.criarPorteiro = (taxa) => {
    let piso = null; // o barulho da sala
    let resta = 0;
    let antes = [];
    return (dados, tamanho = dados.length) => {
      let fala = false;
      if (dados) {
        const parte = Math.floor(tamanho / 4);
        const forcas = [0, 1, 2, 3].map((n) => Math.sqrt(dados.subarray(n * parte, (n + 1) * parte).reduce((s, x) => s + x * x, 0) / parte));
        piso = Math.max(0.0002, Math.min((piso ?? Infinity) * 1.05, ...forcas));
        fala = Math.max(...forcas) > Math.max(0.0006, piso * 1.8);
      }
      const bloco = dados ? dados.slice() : new Float32Array(tamanho); // o navegador reaproveita o original
      if (fala) resta = SILENCIO;
      else if (resta > 0) resta -= tamanho / taxa;
      else { antes = dados ? [...antes.slice(-1), bloco] : []; return []; }
      const passam = [...antes, bloco];
      antes = [];
      return passam;
    };
  };

  const erroDoMicrofone = (e) => (['NotAllowedError', 'SecurityError'].includes(e?.name) ? 'not-allowed' : 'audio-capture');
  const pedirSom = () => navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: !CRU, noiseSuppression: !CRU, autoGainControl: !CRU } });
  const soltarSom = (som) => som?.getTracks().forEach((t) => t.stop());

  const carregarVosk = () => (globalThis.Vosk ? Promise.resolve() : new Promise((ok, erro) => {
    const s = document.createElement('script');
    Object.assign(s, { src: VOSK, integrity: CONFERE, crossOrigin: 'anonymous', onload: ok, onerror: () => { s.remove(); erro(new Error('vosk')); } });
    document.head.append(s);
  }));

  // O Vosk guarda o modelo aberto no IndexedDB, no banco "/vosk". Daqui sai a lista de palavras que ele conhece.
  // Sem ela o ouvido funciona do mesmo jeito, só entende menos nomes.
  const lerConhecidas = () => new Promise((ok) => {
    const pedido = indexedDB.open('/vosk');
    pedido.onerror = () => ok(null);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      const terminar = (lista) => { banco.close(); ok(lista); };
      try {
        const arquivos = banco.transaction('FILE_DATA').objectStore('FILE_DATA');
        const chaves = arquivos.getAllKeys();
        chaves.onerror = () => terminar(null);
        chaves.onsuccess = () => {
          const chave = chaves.result.find((k) => String(k).includes(PASTA) && String(k).endsWith('/Gr.fst'));
          if (!chave) { terminar(null); return; }
          const arquivo = arquivos.get(chave);
          arquivo.onerror = () => terminar(null);
          arquivo.onsuccess = () => terminar(arquivo.result?.contents ? P.lerPalavras(arquivo.result.contents) : null);
        };
      } catch { terminar(null); }
    };
  });

  // Devolve uma função que liga (true) e desliga (false), como a de `P.criarOuvido`. Antes de ligar, chame `preparar` em um
  // toque: ele baixa o que falta. `soltar` devolve a memória e também cancela o que estiver baixando.
  P.criarOuvidoLocal = ({ partida, comGracas, comMarcas, entender, aoPerguntar, aoFalhar, aoOuvir, aoPronto }) => {
    let modelo = null;
    let conhecidas = null;
    let contexto = null;
    let preparando = null;
    let cancelar = null;
    let quer = false;
    let abrindo = 0; // quando pediu o microfone que ainda não veio
    let aberto = null;
    let pausado = false;
    let proxima = 0; // antes disso não tenta abrir de novo
    let tentativas = 0;
    let jaAbriu = false;
    let recargas = 0; // quantas vezes carregou o Vosk de novo, desde a última resposta boa
    let respondido = null; // o último pedido, para não responder ao eco da própria voz

    const falhar = (erro) => { quer = false; fechar(); aoFalhar(erro); };
    const nomesDe = (p) => JSON.stringify([p.cartela, p.jogadores.map((j) => j.nome), p.falas]);

    const fechar = () => {
      if (!aberto) return;
      const { som, fonte, no, ouvinte } = aberto;
      aberto = null;
      aoOuvir?.(false);
      no.onaudioprocess = null;
      fonte.disconnect();
      no.disconnect();
      soltarSom(som);
      ouvinte.remove();
    };

    const montar = (som) => {
      let fonte;
      try { fonte = contexto.createMediaStreamSource(som); } catch {
        // O Firefox só aceita a taxa do próprio microfone.
        contexto.close().catch(() => {});
        contexto = new Contexto();
        fonte = contexto.createMediaStreamSource(som);
      }
      const taxa = contexto.sampleRate;
      const no = contexto.createScriptProcessor(taxa > 24000 ? 8192 : 4096, 1, 1);
      const jogo = partida();
      const vocabulario = P.vocabulario(jogo, conhecidas, comGracas(), comMarcas());
      const ouvinte = new modelo.KaldiRecognizer(taxa, JSON.stringify(vocabulario.frases));
      const [faixa] = som.getAudioTracks();
      const este = { som, faixa, fonte, no, ouvinte, nomes: nomesDe(jogo), naFila: 0, erros: 0, calmo: true };
      este.desde = este.chegou = este.soou = este.respondeu = performance.now();
      const respondeu = (erro = false) => {
        este.naFila--;
        este.respondeu = performance.now();
        este.erros = erro ? este.erros + 1 : 0;
        if (!erro) recargas = 0;
      };
      const porteiro = P.criarPorteiro(taxa);
      let lento = false; // com atraso na fila: só passa o que o porteiro deixar
      let atrasado = false;
      let sobra = null; // a frase anterior, se não entendeu
      let espera = 0;
      let insistiu = null; // a última pergunta pela metade, e quando ela chegou
      let segura = null; // responde à pergunta pela metade, se não vier o resto
      let ouvindo = null;

      ouvinte.on('partialresult', (m) => { respondeu(); if (segura && m.result?.partial) clearTimeout(espera); }); // vem mais alguma coisa
      // Só responde à frase terminada: no meio dela, um pedaço de conversa parece pergunta com mais frequência.
      ouvinte.on('result', (m) => {
        respondeu();
        if (aberto !== este || P.falando()) { segura = null; return; }
        const texto = P.arrumarOuvido(m.result.text ?? '', vocabulario);
        const agora = performance.now();
        if (!texto) { segura?.(); return; } // era só barulho
        const antes = sobra && agora - sobra.quando < EMENDA && P.caladaHa() > agora - sobra.quando ? sobra.texto : null;
        let pedido = entender(antes ? [[antes], [texto]] : [[texto]]);
        // Logo depois da voz, "é bom" pode ser o fim dela. E depois de outra frase, é o fim da frase: "isso", "é bom".
        const metade = !pedido && P.caladaHa() > ECO && (!antes || P.meiaPergunta(antes));
        const meia = metade ? (antes && P.meiaPergunta(`${antes} ${texto}`)) || P.meiaPergunta(texto) : null;
        if (meia && (meia.certa || (insistiu?.casa === meia.casa && agora - insistiu?.quando < INSISTE))) pedido = entender([[meia.texto]]);
        insistiu = meia && !pedido ? { casa: meia.casa, quando: agora } : null;
        tentativas = 0; // está ouvindo
        clearTimeout(espera);
        segura = null;
        sobra = pedido && !pedido.marca?.duvida && !meia ? null : { texto, quando: agora };
        P.espiar?.({ texto, pedido });
        if (!pedido || (P.caladaHa() < ECO && P.ehEco(pedido, respondido))) return;
        const responder = () => {
          segura = null;
          if (aberto !== este || P.falando()) return;
          sobra = null;
          respondido = pedido;
          aoPerguntar(pedido);
        };
        if (meia) segura = responder;
        if (meia || pedido.marca?.duvida) espera = setTimeout(responder, DUVIDA);
        else responder();
      });
      ouvinte.on('error', () => respondeu(true));
      no.onaudioprocess = (e) => {
        const dados = e.inputBuffer.getChannelData(0);
        este.chegou = performance.now();
        if (dados.some((x) => x !== 0)) este.soou = este.chegou;
        // O microfone continua aberto enquanto a voz fala, mas o que entra vira silêncio, para não ouvir a si mesmo.
        const surdo = P.caladaHa() < FOLGA || faixa.muted;
        if (ouvindo !== !surdo) aoOuvir?.(ouvindo = !surdo);
        const falas = porteiro(surdo ? null : dados, dados.length);
        este.calmo = !falas.length && !(sobra && este.chegou - sobra.quando < EMENDA);
        // Atrasou demais: perde um trecho só e espera a fila andar. Perder um bloco aqui e outro ali estraga todas as frases.
        const atraso = (este.naFila * dados.length) / taxa;
        lento = atraso > (lento ? 0.5 : 1.5);
        P.espiar?.({ dados, atraso, surdo });
        atrasado = atraso > (atrasado ? 1 : MAX_ATRASO);
        if (atrasado) return;
        for (const bloco of lento ? falas : [surdo ? new Float32Array(dados.length) : dados]) { if (!este.naFila++) este.respondeu = este.chegou; ouvinte.acceptWaveformFloat(bloco, taxa); }
      };
      fonte.connect(no);
      no.connect(contexto.destination); // sem isto o Chrome não chama o onaudioprocess; a saída fica muda
      faixa.onmute = faixa.onended = () => setTimeout(conferir, 300);
      aberto = este;
      jaAbriu = true;
      contexto.resume().catch(() => {});
    };

    const trocarContexto = () => {
      contexto.close().catch(() => {});
      contexto = new Contexto({ sampleRate: TAXA });
    };

    const abrir = async () => {
      if (abrindo && !(jaAbriu && performance.now() - abrindo > SEM_RESPOSTA)) return;
      const vez = abrindo = performance.now();
      let som = null;
      try {
        som = await pedirSom();
        if (vez === abrindo && quer && modelo && !aberto) montar(som); else soltarSom(som);
      } catch (e) {
        soltarSom(som);
        if (vez !== abrindo || !quer) return;
        if (som) trocarContexto(); // o microfone veio, e foi o contexto que não aceitou
        // Já funcionou e agora não abre: pode ser uma ligação. Continua tentando, e só desiste se faltar permissão.
        const erro = erroDoMicrofone(e);
        if (jaAbriu && (erro === 'audio-capture' || !tentativas)) proxima = performance.now() + Math.min(MAX_PAUSA, 500 * 2 ** tentativas++);
        else falhar(erro);
      } finally { if (vez === abrindo) abrindo = 0; }
    };

    // Joga fora o Vosk que travou ou quebrou e carrega outro, que já está guardado no celular. Ele não atende mais pedidos, nem o
    // de terminar, e por isso é desligado à força, senão fica ocupando a memória. O microfone pode estar com outro app: insiste.
    const recarregar = () => {
      modelo.worker?.terminate();
      modelo = null;
      const tentar = (vez) => ouvir.preparar().then(aoPronto, (erro) => {
        if (erro === 'cancelado') return;
        if (vez < MAX_RECARGAS) setTimeout(tentar, PARADO, vez + 1); else falhar(erro);
      });
      tentar(1);
    };

    // O celular emudece, para ou derruba o microfone, muitas vezes sem avisar: por causa da voz do aparelho, de uma ligação, do
    // assistente, ou porque achou que ninguém usava o som. Ele não volta sozinho, e o jeito é abrir outro. Por isso, a cada
    // segundo o app confere se o som está chegando de verdade, e abre outro também de tempos em tempos, em um momento calmo.
    // O iPhone faz isso muito mais, mas o Android também faz.
    const conferir = () => {
      if (!quer || P.falando()) return;
      const agora = performance.now();
      if (!aberto) { if (agora >= proxima) abrir(); return; }
      const { faixa, desde, chegou, soou, respondeu, naFila, erros, calmo } = aberto;
      const mudo = P.iphone ? MUDO : MUDO * 2 ** Math.min(tentativas, 3);
      const problema = agora - chegou > PARADO ? 'o som parou'
        : naFila && agora - respondeu > TRAVADO ? 'travou'
        : erros >= MAX_ERROS ? 'quebrou'
        : faixa.muted || faixa.readyState !== 'live' ? 'ficou mudo'
        : chegou - soou > mudo ? 'só zeros' : null;
      if (!problema) {
        if (soou - desde > 1000) tentativas = 0;
        if (agora - desde > (calmo ? RENOVAR : 2 * RENOVAR)) { P.espiar?.({ reabriu: 'rotina' }); fechar(); abrir(); }
        return;
      }
      if (agora - desde < Math.min(MAX_PAUSA, 1000 * 2 ** tentativas)) return; // se continuar assim, espera mais entre uma e outra
      tentativas++;
      P.espiar?.({ reabriu: problema });
      fechar();
      if (problema === 'travou' || problema === 'quebrou') {
        if (problema === 'quebrou' && ++recargas > MAX_RECARGAS) falhar(''); else recarregar();
        return;
      }
      if (problema === 'o som parou' || tentativas > 2) trocarContexto(); // só outro microfone não bastou
      abrir();
    };
    setInterval(conferir, 1000);

    // `jaVolta` diz que é só para a voz falar. No iPhone, parar o contexto nessa hora faz o sistema desligar o som depois, com
    // o microfone já aberto de novo.
    const ouvir = (novo, jaVolta = false) => {
      quer = novo && Boolean(modelo);
      if (!quer) {
        pausado ||= Boolean(aberto);
        fechar();
        if (pausado && !jaVolta && !P.falando()) { pausado = false; contexto.suspend().catch(() => {}); }
        return;
      }
      if (aberto && aberto.nomes !== nomesDe(partida())) fechar(); // mudou a cartela, um nome ou o jeito de falar: outro vocabulário
      if (aberto && contexto.state !== 'running') contexto.resume().catch(() => {}); // o iPhone para o som ao atender uma ligação
      conferir();
    };

    // Falha com um dos erros de `aoFalhar`, ou com 'cancelado'.
    ouvir.preparar = () => {
      // Dentro do toque, senão o iPhone deixa o som parado.
      contexto ??= new Contexto({ sampleRate: TAXA });
      contexto.resume().catch(() => {});
      proxima = tentativas = 0;
      if (modelo) return Promise.resolve();
      return (preparando ??= (async () => {
        let novo = null;
        let cancelado = false;
        const cancelamento = new Promise((_, erro) => { cancelar = () => { cancelado = true; erro('cancelado'); }; });
        cancelamento.catch(() => {});
        const ouCancelar = (promessa) => Promise.race([promessa, cancelamento]);
        try {
          // A permissão vem antes, para não baixar tudo à toa.
          await ouCancelar(pedirSom().then(soltarSom, (e) => { throw erroDoMicrofone(e); }));
          await ouCancelar(carregarVosk().catch(() => { throw 'download'; }));
          novo = new globalThis.Vosk.Model(MODELO, -1);
          await ouCancelar(new Promise((ok, erro) => {
            novo.on('load', (m) => (m.result ? ok() : erro('download')));
            novo.on('error', () => erro('download'));
          }));
          conhecidas ??= await ouCancelar(lerConhecidas());
          modelo = novo;
        } catch (e) {
          novo?.terminate();
          throw typeof e === 'string' ? e : 'download';
        } finally {
          if (!cancelado) { preparando = null; cancelar = null; }
        }
      })());
    };

    ouvir.pronto = () => Boolean(modelo);
    ouvir.respondeu = (outro) => { respondido = outro; }; // a voz vai confirmar algo que veio do toque

    ouvir.soltar = () => {
      cancelar?.();
      cancelar = null;
      preparando = null;
      quer = false;
      fechar();
      modelo?.terminate();
      modelo = null;
    };
    return ouvir;
  };
})();
