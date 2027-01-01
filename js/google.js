// Login com o Google, como no Letroca: guarda o placar em uma pasta escondida do Google Drive da própria pessoa e junta com o deste
// aparelho (P.juntar, em nuvem.js). Não há servidor, e sem login ou sem internet o placar funciona igual.
// O login é por redirecionamento e vale cerca de 1 hora. Depois é renovado sem tela, ao abrir o app ou voltar para ele.
(() => {
  const P = (globalThis.Placar ??= {});
  // Cliente OAuth só do placar, no mesmo projeto do Google Cloud que o do Letroca. Só o ID é público: o "client secret" nunca entra aqui.
  const CLIENTE = '737867009905-g863bphlcj8ci4t35e4u4a572fh3isik.apps.googleusercontent.com';
  const ESCOPO = 'https://www.googleapis.com/auth/drive.appdata';
  // Tem que ser igual ao "URI de redirecionamento autorizado" no Google Cloud, sem barra no fim.
  const VOLTA = location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  const ARQUIVO = 'placar-general.json'; // a pasta escondida é a mesma do Letroca
  const DRIVE = 'https://www.googleapis.com/drive/v3/files';
  const ENVIO = 'https://www.googleapis.com/upload/drive/v3/files';
  const CHAVE = 'placar-general:google';
  const PEDIDO = 'placar-general:google-pedido';
  const TENTOU = 'placar-general:google-tentou';
  const MINUTO = 60000;
  const SOBRA = 30 * MINUTO; // ao abrir, renova o login que não aguenta uma partida

  // Aberto direto do disco ou dentro de outra página, o Google não aceita o login.
  P.temGoogle = /^https?:$/.test(location.protocol) && window.top === window.self;

  // `ler` devolve o placar deste aparelho, e `aplicar` recebe o que juntou e devolve se já entrou tudo. `livre` diz se dá para
  // trocar a tela agora, e `jogando`, se há partida no meio. `aoMudar` redesenha a conta.
  P.criarNuvem = ({ ler, aplicar, livre, jogando, aoMudar, avisar }) => {
    let conta = null; // { nome, email, token, vence, junto: já juntou neste aparelho }
    let estado = ''; // '', 'indo', 'ok', 'erro', 'vencido', 'negado'
    let falta = false; // há mudança por enviar, ou algo da conta por aplicar
    let relogio = 0;
    let marcado = 0;
    let rodando = null;
    let tocou = false;

    const curto = (x) => (typeof x === 'string' ? x.slice(0, 120) : '');
    const lerConta = () => {
      try {
        const c = JSON.parse(localStorage.getItem(CHAVE));
        return c && typeof c === 'object' ? { nome: curto(c.nome), email: curto(c.email), token: typeof c.token === 'string' ? c.token : '', vence: Number(c.vence) || 0, junto: c.junto === true } : null;
      } catch { return null; }
    };
    const guardarConta = () => { try { if (conta) localStorage.setItem(CHAVE, JSON.stringify(conta)); else localStorage.removeItem(CHAVE); } catch { /* vale só até fechar */ } };
    const valido = (folga = 0) => Boolean(conta?.token) && Date.now() < conta.vence - folga;
    const mudar = (novo) => { estado = novo; aoMudar(); };

    // ---------- Login ----------
    // `tela` e o que já foi digitado voltam junto, porque a página recarrega.
    const irAoGoogle = (quieto, tela) => {
      const senha = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
      try { sessionStorage.setItem(PEDIDO, JSON.stringify({ senha, quieto, tela, rascunho: history.state })); } catch { avisar(P.t('O navegador está bloqueando os dados do site', 'The browser is blocking site data')); return; }
      const p = new URLSearchParams({ client_id: CLIENTE, redirect_uri: VOLTA, response_type: 'token', scope: `openid email profile ${ESCOPO}`, state: senha });
      if (conta?.email) p.set('login_hint', conta.email);
      if (quieto) p.set('prompt', 'none'); else if (!conta) p.set('prompt', 'select_account');
      location[quieto ? 'replace' : 'assign'](`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
    };
    // Na volta, o Google põe a resposta depois do #. Lê e tira do endereço.
    const lerVolta = () => {
      const p = new URLSearchParams(location.hash.slice(1));
      if (!p.has('state')) return null;
      let pedido = null;
      try { pedido = JSON.parse(sessionStorage.getItem(PEDIDO)); sessionStorage.removeItem(PEDIDO); } catch { /* segue sem o pedido */ }
      history.replaceState(pedido?.rascunho ?? null, '', location.pathname + location.search);
      if (!pedido || pedido.senha !== p.get('state')) return null; // não fomos nós que pedimos
      const erro = p.get('error') || (!p.get('access_token') ? 'erro' : !(p.get('scope') || '').split(' ').includes(ESCOPO) ? 'escopo' : '');
      return { quieto: pedido.quieto === true, tela: pedido.tela, erro, token: p.get('access_token'), vence: Date.now() + (Number(p.get('expires_in')) || 3600) * 1000 - MINUTO };
    };

    // Renova sem tela: vai ao Google e volta. Uma tentativa a cada 4 minutos; se ele recusar, só depois de 6 horas.
    const podeTentar = () => { try { return Date.now() > (Number(localStorage.getItem(TENTOU)) || 0); } catch { return false; } };
    const naoTentarPor = (ms) => { try { localStorage.setItem(TENTOU, Date.now() + ms); } catch { /* segue */ } };
    // Confere antes se o Google responde, para não trocar o placar por uma página de erro.
    const googleResponde = () => fetch('https://accounts.google.com/generate_204', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(2500) }).then(() => true, () => false);
    // Só antes do primeiro toque, para a página não sumir da mão de ninguém. Com ?ouvi no endereço também não, porque ele se perderia.
    const renovar = async (tela) => {
      const pode = () => conta && !tocou && livre() && !document.hidden && !location.search;
      if (!pode() || !navigator.onLine || !podeTentar() || !(await googleResponde()) || !pode()) return false;
      naoTentarPor(4 * MINUTO);
      irAoGoogle(true, tela());
      return true;
    };

    const receberLogin = async (volta) => {
      if (volta.erro) {
        if (volta.quieto) naoTentarPor(6 * 60 * MINUTO);
        else avisar(volta.erro === 'escopo' ? P.t('Faltou uma permissão. Entre de novo e marque a do Google Drive.', 'A permission is missing. Sign in again and check the Google Drive one.') : P.t('Login cancelado. O placar continua neste aparelho.', 'Sign-in cancelled. The scorecard stays on this device.'));
        return;
      }
      const antes = conta;
      const c = conta = { nome: '', email: '', junto: false, ...antes, token: volta.token, vence: volta.vence };
      guardarConta();
      if (volta.quieto) return;
      try {
        const u = await (await pedir(c, 'https://openidconnect.googleapis.com/v1/userinfo')).json();
        const email = curto(u.email);
        Object.assign(c, { nome: curto(u.name), email, junto: c.junto && email === antes?.email });
      } catch { c.junto = false; } // sem saber de quem é a conta, nada deste aparelho pode sumir
      if (conta !== c) return;
      guardarConta();
      if (!antes) avisar(P.t('Conectado! O placar vale em todos os seus aparelhos.', 'Signed in! The scorecard now works on all your devices.'));
    };

    // ---------- Google Drive ----------
    const pedir = async (c, url, opcoes = {}) => {
      const r = await fetch(url, { ...opcoes, headers: { Authorization: `Bearer ${c.token}`, ...opcoes.headers } });
      if (conta !== c) throw new Error('saiu da conta');
      if (r.status === 401) { c.vence = 0; guardarConta(); }
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
      return r;
    };
    const buscar = async (c) => {
      const q = encodeURIComponent(`name='${ARQUIVO}' and trashed=false`);
      const { files = [] } = await (await pedir(c, `${DRIVE}?spaces=appDataFolder&q=${q}&orderBy=createdTime&fields=files(id)`)).json();
      let nuvem = null;
      for (const { id } of files) {
        // Queda de rede no meio para tudo aqui. Só arquivo estragado pode ser ignorado e gravado de novo.
        const corpo = await (await pedir(c, `${DRIVE}/${id}?alt=media`)).text();
        let dados = null;
        try { dados = JSON.parse(corpo); } catch { /* estragado */ }
        if (dados && typeof dados === 'object') nuvem = nuvem ? P.juntar(dados, nuvem) : P.completarNuvem(dados);
      }
      return { ids: files.map((f) => f.id), nuvem };
    };
    const enviar = async (c, ids, corpo) => {
      const json = { type: 'application/json' };
      if (ids.length) await pedir(c, `${ENVIO}/${ids[0]}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': json.type }, body: corpo });
      else {
        const f = new FormData();
        f.append('metadata', new Blob([JSON.stringify({ name: ARQUIVO, parents: ['appDataFolder'] })], json));
        f.append('file', new Blob([corpo], json));
        await pedir(c, `${ENVIO}?uploadType=multipart&fields=id`, { method: 'POST', body: f });
      }
      // Dois aparelhos podem ter criado o arquivo ao mesmo tempo. Já foram juntados, e fica só o primeiro.
      for (const id of ids.slice(1)) await pedir(c, `${DRIVE}/${id}`, { method: 'DELETE' });
    };

    const sincronizar = () => {
      clearTimeout(relogio);
      relogio = 0;
      if (!conta) return Promise.resolve();
      if (!valido()) { mudar('vencido'); return Promise.resolve(); }
      if (rodando) return rodando;
      const c = conta;
      mudar('indo');
      rodando = (async () => {
        try {
          const { ids, nuvem } = await buscar(c);
          // Daqui até o envio é tudo de uma vez, para não perder o que marcarem no meio.
          const junto = P.juntar(ler(), nuvem, !c.junto);
          falta = false;
          const corpo = JSON.stringify(junto);
          const entrou = aplicar(junto);
          if (!nuvem || ids.length > 1 || !P.mesmaNuvem(nuvem, junto)) await enviar(c, ids, corpo);
          if (!c.junto) { c.junto = true; guardarConta(); }
          if (!entrou) agendar(15000);
          mudar('ok');
        } catch (e) {
          falta = true;
          if (conta === c) {
            mudar(!valido() ? 'vencido' : e.status === 403 ? 'negado' : 'erro');
            if (estado === 'erro') agendar(MINUTO);
          }
        }
        rodando = null;
        if (conta && estado === 'ok' && falta) agendar();
      })();
      return rodando;
    };
    // Junta várias marcas em um envio só. Um envio já marcado para antes não é adiado.
    const agendar = (espera = jogando() ? 20000 : 3000) => {
      if (!conta || (relogio && marcado <= Date.now() + espera)) return;
      clearTimeout(relogio);
      marcado = Date.now() + espera;
      relogio = setTimeout(sincronizar, espera);
    };

    const nuvem = {
      conta: () => conta && { nome: conta.nome || conta.email || P.t('Conta do Google', 'Google Account'), email: conta.nome ? conta.email : '' },
      estado: () => estado,
      entrar: (tela) => irAoGoogle(false, tela),
      sincronizar,
      mudou: () => { falta = true; if (valido()) agendar(); },
      async sair() {
        if (valido() && falta) await Promise.race([sincronizar(), new Promise((r) => setTimeout(r, 4000))]);
        // O acesso não é revogado no Google, porque a permissão vale para o projeto inteiro, e isso desligaria também o Letroca.
        conta = null;
        falta = false;
        clearTimeout(relogio);
        relogio = 0;
        guardarConta();
        mudar('');
      },
      // Antes de desenhar a primeira tela. Devolve a tela em que a pessoa estava quando foi ao Google.
      voltar() {
        if (!P.temGoogle) return null;
        conta = lerConta();
        nuvem.volta = lerVolta();
        return nuvem.volta?.tela ?? null;
      },
      // Depois de desenhar.
      async iniciar(tela) {
        if (!P.temGoogle) return;
        document.addEventListener('pointerdown', () => { tocou = true; }, true);
        addEventListener('online', () => { if (conta) sincronizar(); });
        document.addEventListener('visibilitychange', async () => {
          if (!conta) return;
          if (document.hidden) { if (falta && valido()) sincronizar(); return; }
          tocou = false;
          // No meio da partida não vai ao Google: a página recarregada perderia o microfone.
          if (!valido(5 * MINUTO) && !jogando() && (await renovar(tela))) return;
          sincronizar();
        });
        // Entrou ou saiu da conta em outra aba.
        addEventListener('storage', (e) => { if (e.key === CHAVE) { conta = lerConta(); mudar(conta ? estado || 'ok' : ''); } });
        if (nuvem.volta) await receberLogin(nuvem.volta);
        else if (conta && !valido(SOBRA) && (await renovar(tela))) return;
        sincronizar();
      },
    };
    return nuvem;
  };
})();
