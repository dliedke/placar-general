// O ouvido: espera alguém fazer uma pergunta ou mandar marcar em voz alta. Usa o reconhecimento de fala do navegador, que quase sempre precisa de internet.
(() => {
  const P = (globalThis.Placar ??= {});
  const Reconhecimento = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const SEM_JEITO = ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'network'];
  const PAUSA = 400;
  const PAUSA_CURTA = 80; // sem resposta no meio, religa logo: o que se fala com ele fechado se perde
  const EMENDA = 3000; // "dezesseis", o navegador fecha e abre, "no quatro"
  const SILENCIO = 500;
  const SILENCIO_MARCA = 1000; // "marca a fula" ainda pode virar "marca a fula de mão", e "desfaz", "desfaz o três"
  const SILENCIO_DUVIDA = 2000; // "risca o" ainda pode virar "risca o três"
  const ECO = 2000;
  const MAX_CURTAS = 5;
  const MAX_QUEDAS = 10; // se já funcionou, a falha costuma passar, como a internet que caiu: insiste mais, e cada vez mais devagar
  const MAX_PAUSA = 15000;
  const SEM_FECHAR = 5000; // no iPhone, quanto esperar o microfone fechar sozinho
  const SEM_AVISO = 2000; // mandou fechar, e o navegador não avisa que fechou
  // O microfone pode ficar aberto sem ouvir mais nada, e sem avisar. No iPhone, abre outro de tempos em tempos. Nos outros, o
  // navegador fecha sozinho depois de um silêncio, então tanto tempo sem aviso nenhum é microfone pendurado.
  const RENOVAR = 20000;
  const SEM_ABRIR = 10000; // mandou abrir, e não abriu

  P.temOuvido = Boolean(Reconhecimento);

  // Devolve uma função que liga (true) e desliga (false). `entender` recebe os trechos ouvidos e devolve o pedido ou null.
  // `aoOuvir` diz se o microfone está aberto. `aoPerguntar` recebe o pedido. `aoFalhar` recebe o erro, e aí o ouvido já está desligado.
  P.criarOuvido = ({ entender, aoPerguntar, aoFalhar, aoOuvir }) => {
    let quer = false;
    let ativo = null;
    let espera = 0;
    let curtas = 0;
    let respondido = null; // o último pedido, para não responder ao eco da própria voz
    let voltou = 0;
    let sobra = null; // o fim do que ouviu antes de fechar, se não entendeu
    let jaAbriu = false;
    let jaOuviu = false;
    let abrindo = 0;

    const falhar = (erro) => { quer = false; aoFalhar(erro); };

    // No iPhone, depois de um microfone cortado no meio, os próximos abrem surdos. Lá cada um ouve uma frase e fecha sozinho.
    const continuo = !P.iphone;

    const comecar = () => {
      if (!quer || ativo) return;
      if (!abrindo++) { abrir(); return; } // o primeiro abre dentro do toque, por causa da permissão
      const vez = abrindo;
      P.acordarSom(() => { if (vez === abrindo) abrir(); });
    };

    const abrir = () => {
      if (!quer || ativo) return;
      const r = new Reconhecimento();
      const inicio = Date.now();
      let erro = '';
      let pedido = null;
      let frase = ''; // a que deu no pedido
      let silencio = 0;
      let fechando = false;
      let eco = []; // o que já ouviu e era a própria voz
      let ultimo = null;
      let renovar = 0;
      let acabou = false;
      const cortar = (como = 'abort') => { fechando = true; r[como](); setTimeout(terminar, SEM_AVISO); };
      const marcarTempo = (porque = P.iphone ? 'rotina' : 'pendurado', quanto = RENOVAR) => {
        clearTimeout(renovar);
        if (!acabou && !fechando) renovar = setTimeout(() => { P.espiar?.({ reabriu: porque }); cortar(P.iphone ? 'stop' : 'abort'); }, quanto);
      };
      Object.assign(r, { lang: P.lingua, continuous: continuo, interimResults: true, maxAlternatives: 5 });
      // Espera um instante sem mudança antes de responder, porque a frase chega aos pedaços: "general é bom" ainda pode
      // virar "general é bom pro Beto". Não dá para confiar no `isFinal`: no Android ele vem ligado em cada pedaço.
      r.onresult = (e) => {
        if (!quer || fechando || acabou) return;
        marcarTempo();
        // O que era eco não conta outra vez. Alguns Androids continuam a mesma frase, e aí vale o que veio depois dele.
        const trechos = [...e.results].map((t, i) => [...t].map((a) => (!eco[i] ? a.transcript : a.transcript.startsWith(eco[i]) ? a.transcript.slice(eco[i].length) : '')))
          .filter((t, i) => !eco[i] || t[0]?.trim());
        if (!trechos.length) return;
        const novo = entender(sobra && inicio - sobra.quando < EMENDA ? [sobra.trecho, ...trechos] : trechos);
        ultimo = trechos.at(-1);
        jaOuviu = true;
        P.espiar?.({ texto: trechos.map((t) => t[0]).join(' '), outras: ultimo?.slice(1), pedido: novo });
        if (novo && Date.now() - voltou < ECO && P.ehEco(novo, respondido)) {
          eco = [...e.results].map((t) => t[0].transcript);
          pedido = null;
          clearTimeout(silencio);
          return;
        }
        if (JSON.stringify(novo) === JSON.stringify(pedido)) return;
        // O Chrome repete a frase trocando só as alternativas, e a que serviu pode sumir: "mark 16:04" veio com "16 on 4" e depois sem.
        const agora = trechos.map((t) => t[0]).join(' ');
        if (!novo && agora === frase) return;
        frase = agora;
        pedido = novo;
        clearTimeout(silencio);
        const quanto = !continuo ? SEM_FECHAR : pedido?.marca?.duvida ? SILENCIO_DUVIDA : pedido?.marca || pedido?.desfaz ? SILENCIO_MARCA : SILENCIO;
        if (pedido) silencio = setTimeout(cortar, quanto);
      };
      r.onstart = () => { if (acabou) return; jaAbriu = true; marcarTempo(); aoOuvir?.(true); };
      if (!P.iphone) r.onaudiostart = r.onsoundstart = r.onsoundend = r.onspeechstart = r.onspeechend = () => marcarTempo(); // sinal de vida
      r.onerror = (e) => { erro = e.error; };
      // O navegador para de ouvir sozinho depois de um silêncio. A resposta também espera o microfone fechar,
      // porque com ele aberto alguns celulares abaixam ou engolem a voz.
      const terminar = () => {
        if (acabou) return;
        acabou = true;
        ativo = null;
        clearTimeout(silencio);
        clearTimeout(renovar);
        aoOuvir?.(false);
        if (P.iphone) P.espiar?.({ nota: `fechou${erro && `: ${erro}`}` });
        else if (erro && !['no-speech', 'aborted'].includes(erro)) P.espiar?.({ reabriu: erro });
        sobra = ultimo && !pedido ? { trecho: ultimo, quando: Date.now() } : null;
        if (!quer) return;
        if (pedido) { curtas = 0; respondido = pedido; aoPerguntar(pedido); }
        else if (SEM_JEITO.includes(erro) && !jaOuviu) return falhar(erro);
        else {
          // Fechou logo e sem ouvir nada, ou com um erro que costuma passar: a internet que caiu, ou o iPhone dizendo que não há
          // microfone, na volta de outro app.
          curtas = !ultimo && (SEM_JEITO.includes(erro) || Date.now() - inicio < 1000) ? curtas + 1 : 0;
          if (curtas >= (jaOuviu ? MAX_QUEDAS : MAX_CURTAS)) return falhar(erro);
        }
        clearTimeout(espera);
        espera = setTimeout(comecar, curtas ? Math.min(MAX_PAUSA, PAUSA * 2 ** (curtas - !SEM_JEITO.includes(erro))) : pedido ? PAUSA : PAUSA_CURTA);
      };
      r.onend = terminar;
      ativo = { cortar };
      // Na primeira vez a pessoa ainda pode estar lendo o pedido de permissão.
      if (P.iphone) marcarTempo(); else if (jaAbriu) marcarTempo('não abriu', SEM_ABRIR);
      try { r.start(); } catch { acabou = true; clearTimeout(renovar); ativo = null; falhar(''); }
    };

    const ouvir = (novo) => {
      if (novo === quer) return;
      quer = novo;
      clearTimeout(espera);
      if (!quer) { ativo?.cortar(); return; }
      curtas = 0;
      voltou = Date.now();
      sobra = null; // antes disso a voz falou
      comecar();
    };
    // A voz vai confirmar algo que veio do toque: o fim dela também é eco.
    ouvir.respondeu = (outro) => { respondido = outro; };
    return ouvir;
  };
})();
