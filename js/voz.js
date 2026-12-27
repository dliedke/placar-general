// A voz do próprio aparelho, em português.
(() => {
  const P = (globalThis.Placar ??= {});
  const tem = 'speechSynthesis' in globalThis;
  let atual = null; // guardada aqui porque alguns navegadores descartam a fala no meio

  P.falando = () => Boolean(atual);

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
    atual = null;
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    return cortou;
  };

  // A primeira fala tem que sair de um toque: o celular não deixa a página falar sozinha. Ritmo 1 é o normal do aparelho.
  // `aoTerminar` roda quando a fala acaba, é cortada ou falha.
  P.falar = (texto, ritmo = 1, aoTerminar = null) => {
    if (!tem) return;
    try {
      const vozes = speechSynthesis.getVoices();
      const voz = vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang));
      const fala = new SpeechSynthesisUtterance(texto);
      fala.lang = 'pt-BR';
      fala.rate = ritmo;
      // Alguns navegadores do Android nunca listam as vozes. Aí vai só o idioma e o aparelho escolhe.
      if (voz) Object.assign(fala, { voice: voz, lang: voz.lang });
      P.calar();
      atual = fala;
      let acabou = false;
      const terminar = () => {
        if (acabou) return;
        acabou = true;
        if (atual === fala) atual = null;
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
  // A primeira consulta costuma vir vazia; perguntar cedo dá tempo de a lista chegar.
  if (tem) try { speechSynthesis.getVoices(); } catch { /* sem voz */ }
})();
