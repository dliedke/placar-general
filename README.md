# Placar do General

Marca os pontos do General, o jogo de dados, no celular. Você joga com dados de verdade e o app cuida da cartela.

## Como usar

1. Escolha se são 2, 3 ou 4 jogadores, escreva os nomes na ordem da mesa e toque em **Começar**.
2. Depois de jogar os dados, toque na casa da cartela e no ponto que saiu. Só aparecem os valores possíveis.
3. Não saiu nada? Toque em uma casa e em **Riscar**.

- **Placar ao vivo**: o topo mostra o total de cada um, quem está ganhando e por quanto.
- **O que é bom?** O botão fala todos os números e todas as jogadas ainda em aberto para quem está na vez, do que mais vale para o que menos vale.
- **Fim do jogo**: a voz diz quem ganhou e por quantos pontos. Fora isso, ela só fala quando você aperta o botão.
- **Errou?** Use **Desfazer**, ou toque na casa para corrigir ou apagar.
- **Jogar de novo** mantém a turma, soma a vitória e passa o começo para o próximo da mesa.

A partida fica guardada no aparelho e a tela não apaga durante o jogo, se o navegador permitir.

## Pontos

As regras do General mudam de um lugar para outro. Por isso há duas cartelas, e os valores fixos podem ser trocados em **Mudar os pontos**.

| Casa | Clássica | Completa |
| --- | --- | --- |
| Um a Seis | soma dos dados daquele número | soma dos dados daquele número |
| Trinca | não tem | soma dos cinco dados |
| Quadra | 40 | soma dos cinco dados |
| Fula | 20 | 25 |
| Sequência | 30 | 30 a menor, 40 a maior |
| General | 50 | 50 |
| Livre | não tem | soma dos cinco dados |
| Prêmio de boca | 5 | não tem |

De boca é a jogada pronta no primeiro lance.

Na ordem do que é bom, uma casa de número conta como três dados iguais, e uma casa de soma, como 20 pontos.

## Para desenvolver

HTML, CSS e JavaScript puros, sem instalar nada e sem etapa de build. Abra o `index.html` ou sirva a pasta:

```
python3 -m http.server 5090
```

Testes: `node --test testes/*.test.js`

- `js/regras.js`: cartelas, pontos possíveis, soma, vez, frases e o que ainda é bom. Não toca no DOM.
- `js/estado.js`: criar a partida, marcar, desfazer e guardar. Não toca no DOM.
- `js/voz.js`: a voz do aparelho.
- `js/app.js`: as telas.
- `sw.js`: uso sem internet, que só funciona em endereço `https` ou `localhost`. Ao mudar um arquivo do app, aumente o número de `CACHE`.

A fonte é a Barlow Semi Condensed, com licença em `fontes/OFL.txt`.
