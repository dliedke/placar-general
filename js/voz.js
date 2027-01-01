// A voz do próprio aparelho, em português.
(() => {
  const P = (globalThis.Placar ??= {});
  const tem = 'speechSynthesis' in globalThis;
  let atual = null; // guardada aqui porque alguns navegadores descartam a fala no meio
  let calouEm = -Infinity;

  // No iPhone, a voz emudece o microfone que estiver aberto, e ele não volta sozinho. Por isso, lá os dois microfones fecham
  // antes de cada fala e abrem outra vez depois. É defeito do iOS 27: https://bugs.webkit.org/show_bug.cgi?id=218815 e 326069.
  const { userAgent = '', maxTouchPoints = 0 } = globalThis.navigator ?? {};
  P.iphone = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1); // o iPad diz que é um Mac

  P.falando = () => Boolean(atual);
  // Há quantos milissegundos a voz está calada.
  P.caladaHa = () => (atual ? 0 : performance.now() - calouEm);
  const calou = () => { atual = null; calouEm = performance.now(); };

  // Alguns navegadores não avisam que a fala acabou, e o microfone ficaria surdo até alguém tocar na tela. Aqui a fala também
  // acaba quando o navegador não está mais falando, ou quando passa muito do tempo que o texto leva.
  const vigiar = (fala, terminar) => {
    const limite = Date.now() + 4000 + (fala.text.length * 150) / fala.rate;
    let quieto = 0;
    const relogio = setInterval(() => {
      if (atual !== fala) { clearInterval(relogio); return; }
      quieto = speechSynthesis.speaking || speechSynthesis.pending ? 0 : quieto + 1;
      if (quieto < 4 && Date.now() < limite) return;
      clearInterval(relogio);
      terminar();
    }, 500);
  };

  // Devolve se cortou uma fala. Cancelar sem ter o que cancelar faz alguns Androids engolirem a fala seguinte.
  P.calar = () => {
    if (!tem) return false;
    const cortou = Boolean(atual) && speechSynthesis.speaking;
    if (atual) calou();
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    return cortou;
  };

  // A voz da língua do placar, de preferência com o sotaque certo. Em inglês, os aparelhos da Apple listam também vozes de brincadeira,
  // e a preferida da pessoa vem marcada como `default`.
  const DE_BRINCADEIRA = /^(?:albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i;
  const acharVoz = (todas) => {
    const familia = P.lingua.slice(0, 2);
    const serias = todas.filter((v) => v.lang.toLowerCase().startsWith(familia) && !(P.ingles && DE_BRINCADEIRA.test(v.name ?? '')));
    const certas = serias.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(P.lingua.toLowerCase()));
    return (P.ingles && (certas.find((v) => v.default) ?? serias.find((v) => v.default))) || certas[0] || serias[0];
  };

  // A primeira fala tem que sair de um toque: o celular não deixa a página falar sozinha. Ritmo 1 é o normal do aparelho.
  // `aoTerminar` roda quando a fala acaba, é cortada ou falha.
  P.falar = (texto, ritmo = 1, aoTerminar = null) => {
    if (!tem) return;
    try {
      const vozes = speechSynthesis.getVoices();
      const voz = acharVoz(vozes);
      const fala = new SpeechSynthesisUtterance(texto);
      fala.lang = P.lingua;
      fala.rate = ritmo;
      // Alguns navegadores do Android nunca listam as vozes. Aí vai só o idioma e o aparelho escolhe.
      if (voz) Object.assign(fala, { voice: voz, lang: voz.lang });
      P.calar();
      atual = fala;
      let acabou = false;
      const terminar = () => {
        if (acabou) return;
        acabou = true;
        if (atual === fala) calou();
        aoTerminar?.();
      };
      fala.onend = fala.onerror = terminar;
      speechSynthesis.speak(fala);
      vigiar(fala, terminar);
    } catch { atual = null; }
  };

  // Fala muda, dentro do toque que liga o microfone, para o celular deixar a resposta sair depois sem toque.
  P.soltarVoz = () => {
    if (!tem || speechSynthesis.speaking) return;
    try {
      const muda = new SpeechSynthesisUtterance(' ');
      muda.volume = 0;
      speechSynthesis.speak(muda);
    } catch { /* sem voz */ }
  };
  // No iPhone, o reconhecimento do navegador só ouve pela segunda vez se antes dele sair uma fala. Quando não houve resposta,
  // vai uma tão baixa que não se ouve. Chama `pronto` quando pode abrir o microfone: nos outros aparelhos, na hora.
  const SEM_FIM = 1500;
  P.acordarSom = (pronto) => {
    if (!P.iphone || !tem || P.caladaHa() < 1000) { pronto(); return; }
    let foi = false;
    const seguir = () => { if (!foi) { foi = true; pronto(); } };
    try {
      const baixinha = new SpeechSynthesisUtterance('a');
      Object.assign(baixinha, { lang: P.lingua, volume: 0.01, rate: 2, onend: seguir, onerror: seguir });
      speechSynthesis.speak(baixinha);
      setTimeout(seguir, SEM_FIM);
    } catch { seguir(); }
  };
  // A primeira consulta costuma vir vazia; perguntar cedo dá tempo de a lista chegar.
  if (tem) try { speechSynthesis.getVoices(); } catch { /* sem voz */ }
})();
