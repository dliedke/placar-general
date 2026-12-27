// A página com todas as frases. Monta a lista a partir do que o app entende: frase nova aparece aqui sozinha.
(() => {
  const P = globalThis.Placar;
  const no = (tag, texto = '') => Object.assign(document.createElement(tag), { textContent: texto });
  // Pedido e reclamação não levam interrogação.
  const escrever = (frase) => `${frase[0].toUpperCase()}${frase.slice(1)}${/^(?:esses? |me |conta )/.test(frase) ? '' : '?'}`;

  const mostrar = (id, grupos) => {
    for (const { titulo, ajuda, frases } of grupos) {
      const lista = no('ul');
      lista.className = 'exemplos';
      lista.append(...frases.map((f) => no('li', escrever(f))));
      document.getElementById(id).append(no('h3', titulo), ...(ajuda ? [no('p', ajuda)] : []), lista);
    }
  };
  mostrar('serias', P.EXEMPLOS);
  // As frases do "qualquer" são só começos, para o microfone sem apito.
  mostrar('gracas', Object.entries(P.GRACAS).map(([id, g]) => ({ ...g, frases: [...(id === P.QUALQUER ? [] : g.frases), ...(g.exemplos ?? [])] })));

  try { document.getElementById('desligadas').hidden = localStorage.getItem('placar-general:gracas') !== 'nao'; } catch { /* navegação privada */ }

  // Quem veio do app volta para a tela como estava, com os nomes já escritos.
  const veioDoApp = document.referrer.split(/[?#]/)[0].replace(/index\.html$/, '') === new URL('./', location.href).href;
  if (veioDoApp && history.length > 1) {
    document.querySelectorAll('.voltar').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); history.back(); }));
  }
})();
