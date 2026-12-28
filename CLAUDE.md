# Placar do General

Placar para o General, jogado com dados de verdade, só para celular. HTML, CSS e JavaScript puros: sem framework, sem npm e sem etapa de build. As regras e o uso estão no `README.md`.

## Fluxo de trabalho

- Trabalhe direto no `main`, sem feature branch nem pull request.
- **Push no `main` publica o app**: o GitHub Pages serve a raiz do `main` em https://dliedke.github.io/placar-general/. Rode os testes antes e depois confira se a versão nova entrou no ar.
- **Mudou arquivo do app? Aumente a versão em todos os lugares**: `VERSAO` no `sw.js` e o `?v=` dos arquivos no `index.html` e no `frases.html`. Um teste confere se batem. Arquivo novo também entra em `ARQUIVOS` no `sw.js`, senão falta no modo offline.
- Textos, comentários, nomes no código e mensagens de commit são em português.

## Comandos

- Testes: `node --test testes/*.test.js`
- Rodar: `python3 -m http.server 5090` e abrir http://localhost:5090. Ou abra `PlacarGeneral.slnx` no Visual Studio 2026 e tecle F5, ou `dotnet run`, na mesma porta.

`PlacarGeneral.csproj`, `Program.cs` e `Properties/` são só um servidor de arquivos para desenvolver (.NET 11). Nada do app depende deles, e eles não entram em `ARQUIVOS`.

## Arquitetura

Scripts clássicos, não módulos. Cada arquivo é uma função imediata que pendura o que exporta em `globalThis.Placar` (`P` no código). A ordem das tags `<script>` no `index.html` é a ordem de dependência: `regras` → `gracas` → `perguntas` → `estado` → `voz` → `ouvido` → `vocabulario` → `ouvido-local` → `app`. O `tema.js` vai no `<head>`, antes do CSS, para a tela não piscar na cor errada.

- `regras.js`, `gracas.js`, `perguntas.js`, `estado.js` e `vocabulario.js` não tocam no DOM, porque os testes os carregam no Node. Mantenha assim.
- `frases.html` é a página com todas as frases, ligada na tela inicial e na folha do microfone. Abre em outra aba, e o "Voltar" fecha essa aba, para o placar não ficar aberto em duas. O `frases.js` monta a lista a partir de `P.EXEMPLOS` (`perguntas.js`) e `P.GRACAS`: não escreva frase no HTML.
- `app.js` monta a cartela uma vez por partida (`telaCartela`) e depois só atualiza o que mudou (`atualizar`).

## Decisões do dono

- **Nomes das casas**: Um (não Ás), Fula (não Full) e Sequência (não Seguida).
- **De 2 a 4 jogadores**, e só celular: nada pode passar da largura em uma tela de 360 px com 4 jogadores.
- **Fácil de marcar**: um toque na casa e um no ponto. A folha só mostra valores possíveis (`P.opcoes`).
- **Quem está ganhando aparece escrito, ao vivo.** A voz só diz se perguntarem ("quem tá ganhando?").
- **Marcar em voz alta**: pontos e casa ("16 no 4"), jogada de mão ("fula de mão"), normal ("marca a fula") ou riscada ("risca o general"). Vai para quem está na vez ou para quem disserem. A voz confirma o que marcou ou diz por que não marcou ("não posso marcar 8 no três"), e o mesmo aparece no topo: os dois textos saem de `P.dizerMarca`. Marca feita no toque continua sem voz. A frase diz a casa antes dos pontos, para não parecer outra ordem se o microfone ouvir a própria voz. O nome da jogada sozinho não marca, só mostra na tela o que faltou dizer (`P.faltouDizer`), e casa preenchida só muda no toque. Vem ligado, e a chave na folha do microfone desliga (`placar-general:marcas`).
- **De mão** (não "de boca") é a jogada pronta no primeiro lance. No código o campo continua `boca`, porque está nas partidas salvas.
- **Adicionar à tela inicial** fica na primeira tela. No Chrome abre a pergunta do navegador (`beforeinstallprompt`); nos outros, mostra o caminho. Some quando já está aberto como app.
- **A voz só fala em três momentos**: quando perguntam, no botão "O que é bom?" ou em voz alta, para confirmar ou recusar o que mandaram marcar por voz, e no fim do jogo, para dizer quem ganhou, por quantos pontos e o total de cada um (`P.falaFinal`). A resposta chama a pessoa pelo nome. A lista sai devagar (`DEVAGAR`), e a resposta sobre uma casa só, no ritmo normal. Sem nada preenchido: "faltam todos". Com até 3 casas preenchidas, riscadas ou não: "tudo menos o dois". De 4 em diante: todas as casas em aberto, na ordem da cartela, começando do um.
- **Perguntas em voz alta**: aceite muitos jeitos de perguntar. Pela lista ("o que falta", "quais são bons") responde tudo. Por uma casa ("três é bom?", "general ainda dá?") responde só se ela é boa ou não. Dizer "pro Beto" pergunta pelo Beto; sem isso, vale quem está na vez.
- **Respostas engraçadas** (`gracas.js`) para pergunta de brincadeira, como "por que eu sou tão ruim?" e "esses dados tão viciados". Vêm ligadas, e a chave na folha do microfone desliga (`placar-general:gracas`). A pergunta de verdade vem sempre antes. Pergunta sem tema só tem resposta se começar chamando "Placar".
- **Um toque em qualquer lugar da tela cala a voz.** No botão "O que é bom?", o toque que cala não fala de novo.
- **Tela cheia durante o jogo**, só no celular. O navegador exige um toque, então entra no "Começar" ou no primeiro toque na cartela (`telaCheia`), e não insiste com quem saiu. Onde tem campo de texto (tela inicial e `folhaFala`) o app sai dela, porque em tela cheia o teclado do Android cobre a página, e volta ao fechar.
- **Tela acesa** enquanto a cartela está aberta (`ficarAceso`). O celular pode negar ou soltar a trava, então o app pede de novo a cada toque e a cada 10 segundos.
- **A vez** (`P.vez`) é de quem marcou menos casas, na ordem da mesa a partir de `inicio`. Tocar em "Vez de", no rodapé, troca (`P.passarVez`): no começo da rodada muda o `inicio`; no meio, `vezDe` passa a pessoa na frente até ela marcar, e o Desfazer devolve (`furou`, no histórico).
- **Tocar no nome, no topo da cartela, muda o nome e o jeito de a voz falar.** `P.renomear` só troca o nome: pontos e vitórias ficam com a pessoa. A voz do aparelho erra alguns nomes mesmo com acento, e o jeito ensinado fica em `partida.falas`, pelo nome. Todo nome falado passa por `P.falado`; na tela vai o nome escrito.
- **Dois microfones, e a pessoa escolhe** na folha do microfone: "Sem apito" e "Do navegador". A escolha fica em `placar-general:ouvido`, e sem escolha vale o do navegador, que não baixa nada. Mantenha os dois.
- **Limpar as vitórias de todos** fica na tela inicial, com confirmação. Se a partida já terminou, `contada` impede que a vitória dela volte na próxima.
- **Sem opção de mudar os pontos**: os valores são os da cartela.

## Cuidados

- **Voz**: a primeira fala tem que sair de um toque, senão o celular não fala. A resposta ao microfone sai sem toque, e por isso ligar o microfone chama `P.soltarVoz`. Para calar, use `P.calar`, porque cancelar sem fala em andamento faz alguns Androids engolirem a próxima. O `vigiar` termina a fala quando o navegador não avisa o fim, senão o microfone fica surdo.
- **Microfone** (`ouvido.js`, o do navegador): começa sempre desligado, e só `ajustarOuvido` decide quando ouvir, nos dois. Este fecha enquanto a voz fala. O navegador para de ouvir sozinho depois de um silêncio, então o `onend` religa, com limite para não entrar em laço.
- **Entender as perguntas** (`perguntas.js`): `limpar` tira os acentos, então "é" e "e" ficam iguais. Jeito novo de perguntar entra em `LISTA`, `CASA` ou `JOGADAS`, sempre com frase nos testes, nos que devem responder e nos da conversa da mesa, que não devem. A mesa fala números o tempo todo: depois do verbo, número só vale com artigo ("falta o três", não "falta três").
- **Entender a marca** (`acharOrdem`, em `perguntas.js`): a frase é cortada em peças (`PECAS`), e a casa e os pontos valem em qualquer ordem. "No", "na" ou "pro" antes diz qual número é a casa. Conversa em volta não atrapalha se a ordem for clara (pontos e casa, "de mão" ou "risca") e der para cumprir, mas as palavras de `MUDA_O_SENTIDO` ("quase", "queria", "se") anulam tudo. O que o celular troca por palavra parecida ("pula de mão", "sequência de irmão", "arrisca o três") entra em `TROCAS` ou nas peças `mao` e `risca`. "Pau no três", "xis no três" e "nada no três" também riscam. O Chrome escreve "Paulo um" e "palmo 1" para "pau no um": o que soa como "pau no" ou "risca" (`COMO_PAU`, `COMO_RISCA`) vale só quando o resto da frase é uma casa. O "um" é tão curto que o celular o engole: `ordemNoUm` lê "risco", "risca o", "zero no", "pau no" e "quatro no" sozinhos como sendo no um. Como podem ser só o começo de "risca o três", vêm com `duvida`: perdem para qualquer ordem completa, só valem no trecho mais novo e o microfone espera mais (`SILENCIO_DUVIDA`, e `DUVIDA` no sem apito). Frase nova entra com teste, nas que marcam e em "conversa sobre os pontos não marca nada". Ordem que não dá para cumprir vem com `erro` e perde para outra alternativa do microfone. A mesma casa dita de novo em até 8 segundos depois da confirmação é repetição ou correção da mesma pessoa (`P.ehRepeticao`), porque a vez já passou para o próximo.
- **Frase partida**: os dois microfones cortam a fala no meio ("dezesseis", "no quatro"). O fim do que não foi entendido fica em `sobra` e é juntado ao que vier em até `EMENDA` milissegundos. Sem resposta no meio, o do navegador religa em `PAUSA_CURTA`, porque o que se fala com ele fechado se perde.
- **Botão do microfone**: cheio (`data-ouvindo`, pelo `aoOuvir`) só quando está mesmo ouvindo. Ligado e fechado, fica só com a borda.
- **Microfone sem apito** (`ouvido-local.js`): entende a fala no aparelho, com o Vosk. O do navegador apita no Android cada vez que abre e fecha. Este abre uma vez, fica aberto e recebe silêncio enquanto a voz fala: não feche nem reabra a cada resposta. O `P.criarPorteiro` deixa só a fala passar, porque em celular lento o silêncio também enche a fila, e perder pedaços de som estraga quase todas as frases. Ele só vale enquanto a fila está atrasada: ligado o tempo todo, barra quem fala baixo ou longe. A biblioteca e o modelo vêm de fora, só para quem escolhe, e não entram em `ARQUIVOS`. A biblioteca fica em um cache à parte (`CACHE_VOSK`, no `sw.js`), com o mesmo endereço nos dois arquivos, e o Vosk guarda o modelo no IndexedDB `/vosk`.
- **Celular que não entende**: abra o app com `?ouvi` no endereço. O pé da tela mostra o microfone em uso, a força do som, o atraso e o que ele entendeu, com as outras alternativas do que não serviu e a versão aberta (`P.espiar`).
- **Vocabulário do sem apito** (`vocabulario.js`): ele só ouve as palavras de `P.vocabulario`. Jeito novo de perguntar em `perguntas.js` entra também em `PERGUNTAS` ou `CASAS`, e jeito novo de marcar, em `ordens`. "Risca" é a palavra que ele mais perde, e por isso `RISCA` tem também o que soa parecido. "Vou arriscar" está lá para não virar "vou riscar". "Fiz" ficou de fora de propósito: com ele, "risca a fula" saía "fiz fula", que marca o contrário. Não tire as palavras de conversa, senão a conversa da mesa vira pergunta. Ele engole palavras curtas ("por que" vira "o que"), e o `arrumarOuvido` completa as brincadeiras pelo `quase`. Nome que o modelo não conhece é `duvidoso`: com um só na mesa a resposta é sobre ele, com dois o app fica quieto.
- **Brincadeira nova** (`gracas.js`): cada tema tem `jeitos` (expressões sobre a frase limpa e já sem o nome da pessoa), `frases` (o que o microfone sem apito espera ouvir), `respostas` e `titulo`, para a página de frases. Frase que cita alguém vai em `exemplos`. As respostas servem para qualquer pessoa, homem ou mulher, e não dizem quem está ganhando. Os testes conferem que cada frase cai no tema certo e que nenhuma resposta, nem o fim dela, vira pergunta. Palavra depois de "pra" que não é nome entra em `outraCoisa`, no `vocabulario.js`.
- **Eco da própria voz**: a resposta "Ana, o três é bom" também parece pergunta, e o microfone pode pegar o fim dela e entrar em laço. Por isso o `ouvido.js` ignora, por `ECO` milissegundos depois de reabrir, pedido só com casas da última resposta, ou a mesma marca que ela acabou de confirmar ou recusar (`P.ehEco`). Um teste confere que toda resposta, e todo fim dela, é eco ou não é pedido.
- **Versão antiga no celular**: o GitHub Pages manda guardar cada arquivo por 10 minutos. Por isso o `sw.js` busca com `reload` e `no-cache` e recarrega as páginas abertas ao trocar de versão. Não tire isso. Para testar mudança no `sw.js`, sirva com `cache-control: max-age=600`, senão o problema não aparece.
- **Mesmo endereço do Letroca**: os dois ficam em `dliedke.github.io` e dividem `localStorage` e caches. Tudo aqui começa com `placar-general`, e a limpeza de cache só apaga esse prefixo.
- **Partida salva** (`localStorage`, chave `placar-general:v1`): não quebre a de quem está jogando. Campo novo entra em `P.novaPartida` e em `P.completar`, que refaz cada campo e descarta o que não vale. Trocar o `id` de uma casa apaga as marcas dela.
- **Pontos**: os valores fixos e o prêmio de mão são de cada partida, porque uma partida salva antiga pode ter valores trocados. Use `P.valor(partida, casa)`, não `casa.pontos`.
- **Segurança**: nome de jogador é texto livre. Monte a tela com `el()`, que só insere texto, e nunca com `innerHTML`.
- **Cores** ficam nas variáveis do `:root`, com o tema escuro logo abaixo, em `data-tema`. `--fundo` se repete em `BARRA`, no `tema.js`. Mudou uma, confira nos dois temas.
- **Modo escuro forçado**: alguns navegadores do Android repintam páginas claras. O `only light` do `:root` impede isso. Para testar, ligue `Emulation.setAutoDarkModeOverride` no Chrome.
- **Animação**: respeite `prefers-reduced-motion`.
