// A voz do próprio aparelho, em português. Liga e desliga por aparelho.
(() => {
  const P = (globalThis.Placar ??= {});
  const CHAVE = 'placar-general:voz';
  const tem = 'speechSynthesis' in globalThis;
  let ligada = true;
  let atual = null; // guardada aqui porque alguns navegadores descartam a fala no meio
  try { ligada = localStorage.getItem(CHAVE) !== '0'; } catch { /* navegação privada: fica ligada */ }

  P.voz = {
    tem,
    ligada: () => tem && ligada,
    ligar(sim) {
      ligada = sim;
      try { localStorage.setItem(CHAVE, sim ? '1' : '0'); } catch { /* vale só até fechar */ }
      if (!sim) this.calar();
    },
    calar() { if (tem) speechSynthesis.cancel(); },
    // Chame sempre dentro de um toque: o celular não deixa a página falar sozinha.
    falar(texto) {
      if (!this.ligada()) return;
      try {
        const vozes = speechSynthesis.getVoices();
        const voz = vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang));
        const fala = new SpeechSynthesisUtterance(texto);
        fala.lang = 'pt-BR';
        fala.rate = 1.1;
        // Alguns navegadores do Android nunca listam as vozes. Aí vai só o idioma e o aparelho escolhe.
        if (voz) Object.assign(fala, { voice: voz, lang: voz.lang });
        // Cancelar sem ter o que cancelar faz alguns Androids engolirem a fala seguinte.
        if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
        atual = fala;
        fala.onend = fala.onerror = () => { if (atual === fala) atual = null; };
        speechSynthesis.speak(fala);
      } catch { atual = null; }
    },
  };
  // A primeira consulta costuma vir vazia; perguntar cedo dá tempo de a lista chegar.
  if (tem) try { speechSynthesis.getVoices(); } catch { /* sem voz */ }
})();
