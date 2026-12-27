// A voz do próprio aparelho, em português.
(() => {
  const P = (globalThis.Placar ??= {});
  const tem = 'speechSynthesis' in globalThis;
  let atual = null; // guardada aqui porque alguns navegadores descartam a fala no meio

  // Cancelar sem ter o que cancelar faz alguns Androids engolirem a fala seguinte.
  P.calar = () => { if (tem && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); };

  // Chame sempre dentro de um toque: o celular não deixa a página falar sozinha. Ritmo 1 é o normal do aparelho.
  P.falar = (texto, ritmo = 1) => {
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
      fala.onend = fala.onerror = () => { if (atual === fala) atual = null; };
      speechSynthesis.speak(fala);
    } catch { atual = null; }
  };
  // A primeira consulta costuma vir vazia; perguntar cedo dá tempo de a lista chegar.
  if (tem) try { speechSynthesis.getVoices(); } catch { /* sem voz */ }
})();
