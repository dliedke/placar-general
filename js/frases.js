// A página com todas as frases. Monta a lista a partir do que o app entende: frase nova aparece aqui sozinha.
(() => {
  const P = globalThis.Placar;
  const no = (tag, texto = '') => Object.assign(document.createElement(tag), { textContent: texto });
  // Ordem, pedido e reclamação não levam interrogação.
  const SEM_PERGUNTA = P.ingles ? /^(?:these|the|this|that|that's|you|i|give|help|tell|say|make|thank) /i : /^(?:esses? |me |conta )/;
  const escrever = (frase, ordem) => `${frase[0].toUpperCase()}${frase.slice(1)}${SEM_PERGUNTA.test(frase) || ordem ? '' : '?'}`;

  const mostrar = (id, grupos) => {
    for (const { titulo, ajuda, frases, ordem, pedido } of grupos) {
      const lista = no('ul');
      lista.className = 'exemplos';
      lista.append(...frases.map((f) => no('li', escrever(f, ordem || pedido))));
      document.getElementById(id).append(no('h3', titulo), ...(ajuda ? [no('p', ajuda)] : []), lista);
    }
  };
  const desligado = (id) => { try { return localStorage.getItem(`placar-general:${id}`) === 'nao'; } catch { return false; /* navegação privada */ } };
  mostrar('serias', P.EXEMPLOS.map((g) => (g.ordem && desligado('marcas') ? { ...g, ajuda: P.t('Marcar por voz está desligado. Para ligar, toque no microfone da cartela.', 'Scoring by voice is off. To turn it on, tap the microphone on the card.') } : g)));
  // As frases do "qualquer" são só começos, para o microfone sem apito.
  mostrar('gracas', Object.entries(P.GRACAS).map(([id, g]) => ({ ...g, frases: [...(id === P.QUALQUER ? [] : g.frases), ...(g.exemplos ?? [])] })));

  document.getElementById('desligadas').hidden = !desligado('gracas');

  // O app abre esta página em outra aba, e voltar é fechar a aba. Onde ela abriu na mesma, volta uma página. Assim o app
  // aparece como estava, e nunca em duas abas.
  const veioDoApp = document.referrer.split(/[?#]/)[0].replace(/index\.html$/, '') === new URL('./', location.href).href;
  const voltar = window.opener ? () => window.close() : veioDoApp && history.length > 1 ? () => history.back() : null;
  if (voltar) document.querySelectorAll('.voltar').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); voltar(); }));
})();
