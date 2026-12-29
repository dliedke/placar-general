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
  const SEM_FECHAR = 5000; // no iPhone, quanto esperar o microfone fechar sozinho
  const SEM_AVISO = 2000; // mandou fechar, e o navegador não avisa que fechou
  const RENOVAR = 20000; // no iPhone ele pode ficar aberto sem ouvir nada: de tempos em tempos, abre outro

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
      let silencio = 0;
      let fechando = false;
      let ignorar = 0;
      let ultimo = null;
      let renovar = 0;
      let acabou = false;
      const cortar = (como = 'abort') => { fechando = true; r[como](); setTimeout(terminar, SEM_AVISO); };
      const marcarTempo = () => { clearTimeout(renovar); if (P.iphone) renovar = setTimeout(() => { P.espiar?.({ reabriu: 'rotina' }); cortar('stop'); }, RENOVAR); };
      Object.assign(r, { lang: 'pt-BR', continuous: continuo, interimResults: true, maxAlternatives: 5 });
      // Espera um instante sem mudança antes de responder, porque a frase chega aos pedaços: "general é bom" ainda pode
      // virar "general é bom pro Beto". Não dá para confiar no `isFinal`: no Android ele vem ligado em cada pedaço.
      r.onresult = (e) => {
        if (!quer || fechando || acabou) return;
        marcarTempo();
        const trechos = [...e.results].slice(ignorar).map((t) => [...t].map((a) => a.transcript));
        const novo = entender(sobra && inicio - sobra.quando < EMENDA ? [sobra.trecho, ...trechos] : trechos);
        ultimo = trechos.at(-1);
        jaOuviu = true;
        P.espiar?.({ texto: trechos.map((t) => t[0]).join(' '), outras: ultimo?.slice(1), pedido: novo });
        if (novo && Date.now() - voltou < ECO && P.ehEco(novo, respondido)) {
          ignorar = e.results.length;
          pedido = null;
          clearTimeout(silencio);
          return;
        }
        if (JSON.stringify(novo) === JSON.stringify(pedido)) return;
        pedido = novo;
        clearTimeout(silencio);
        const quanto = !continuo ? SEM_FECHAR : pedido?.marca?.duvida ? SILENCIO_DUVIDA : pedido?.marca || pedido?.desfaz ? SILENCIO_MARCA : SILENCIO;
        if (pedido) silencio = setTimeout(cortar, quanto);
      };
      r.onstart = () => { if (!acabou) aoOuvir?.(true); };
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
        sobra = ultimo && !pedido ? { trecho: ultimo, quando: Date.now() } : null;
        if (!quer) return;
        if (pedido) { curtas = 0; respondido = pedido; aoPerguntar(pedido); }
        else if (SEM_JEITO.includes(erro) && !(erro === 'audio-capture' && jaOuviu)) return falhar(erro);
        else {
          // Fechou logo e sem ouvir nada. O iPhone também diz que não há microfone por um instante, na volta de outro app.
          curtas = !ultimo && (erro === 'audio-capture' || Date.now() - inicio < 1000) ? curtas + 1 : 0;
          if (curtas >= MAX_CURTAS) return falhar(erro);
        }
        clearTimeout(espera);
        espera = setTimeout(comecar, erro === 'audio-capture' ? PAUSA * 2 ** curtas : pedido || curtas ? PAUSA : PAUSA_CURTA);
      };
      r.onend = terminar;
      ativo = { cortar };
      marcarTempo();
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
