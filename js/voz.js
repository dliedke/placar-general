// A voz do próprio aparelho, em português.
(() => {
  const P = (globalThis.Placar ??= {});
  const tem = 'speechSynthesis' in globalThis;
  let atual = null; // guardada aqui porque alguns navegadores descartam a fala no meio

  P.falando = () => Boolean(atual);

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
      fala.onend = fala.onerror = () => { if (atual === fala) atual = null; aoTerminar?.(); };
      speechSynthesis.speak(fala);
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
