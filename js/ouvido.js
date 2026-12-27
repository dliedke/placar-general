// O ouvido: espera alguém perguntar "o que é bom?". Usa o reconhecimento de fala do navegador, que quase sempre precisa de internet.
(() => {
  const P = (globalThis.Placar ??= {});
  const Reconhecimento = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  const SEM_JEITO = ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'network'];
  const PAUSA = 400;
  const MAX_CURTAS = 5;

  P.temOuvido = Boolean(Reconhecimento);

  // Devolve uma função que liga (true) e desliga (false). `aoFalhar` recebe o erro, e aí o ouvido já está desligado.
  P.criarOuvido = ({ aoPerguntar, aoFalhar }) => {
    let quer = false;
    let ativo = null;
    let espera = 0;
    let curtas = 0;

    const falhar = (erro) => { quer = false; aoFalhar(erro); };

    const comecar = () => {
      if (!quer || ativo) return;
      const r = new Reconhecimento();
      const inicio = Date.now();
      let erro = '';
      let perguntou = false;
      Object.assign(r, { lang: 'pt-BR', continuous: true, interimResults: true, maxAlternatives: 3 });
      r.onresult = (e) => {
        if (!quer || perguntou) return;
        const trechos = [...e.results];
        // A pergunta pode vir partida em dois resultados, por isso confere também tudo junto.
        const ouvidos = [trechos.map((t) => t[0].transcript).join(' '), ...trechos.flatMap((t) => [...t].map((a) => a.transcript))];
        perguntou = ouvidos.some(P.perguntou);
        if (perguntou) r.abort();
      };
      r.onerror = (e) => { erro = e.error; };
      // O navegador para de ouvir sozinho depois de um silêncio. A resposta também espera o microfone fechar,
      // porque com ele aberto alguns celulares abaixam ou engolem a voz.
      r.onend = () => {
        ativo = null;
        if (!quer) return;
        if (perguntou) { curtas = 0; aoPerguntar(); }
        else if (SEM_JEITO.includes(erro)) return falhar(erro);
        else {
          curtas = Date.now() - inicio < 1000 ? curtas + 1 : 0;
          if (curtas >= MAX_CURTAS) return falhar(erro);
        }
        clearTimeout(espera);
        espera = setTimeout(comecar, PAUSA);
      };
      ativo = r;
      try { r.start(); } catch { ativo = null; falhar(''); }
    };

    return (novo) => {
      if (novo === quer) return;
      quer = novo;
      clearTimeout(espera);
      if (!quer) { ativo?.abort(); return; }
      curtas = 0;
      comecar();
    };
  };
})();
