// O app em inglês: o que a voz entende e responde. As regras e as contas são as mesmas, e ficam no placar.test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
globalThis.Placar = { idioma: 'en' };
for (const x of ['idioma', 'regras', 'gracas', 'gracas-en', 'perguntas', 'perguntas-en', 'estado', 'recordes', 'nuvem', 'vocabulario', 'vocabulario-en']) require(`../js/${x}.js`);
const P = globalThis.Placar;

const nova = (nomes = ['Ana', 'Beto'], mais = {}) => P.novaPartida({ nomes, ...mais });
const DUPLAS = { cartela: 'duplas', dados: 10 };
const MESAS = [{ cartela: 'classica', dados: 5 }, { cartela: 'completa', dados: 5 }, DUPLAS];
// Confere muitas frases de uma vez, e mostra todas as que falharam.
const conferir = (frases, ler, certo) => {
  const erradas = frases.map((f) => [f, ler(f)]).filter(([, x]) => JSON.stringify(x) !== JSON.stringify(certo));
  assert.deepEqual(erradas, [], `esperado: ${JSON.stringify(certo)}`);
};
const marcaDe = (p) => (f) => { const x = P.entender(p, f); return x?.marca ? [x.j, x.marca.id, x.marca.pontos ?? null, ...(x.marca.erro ? [x.marca.erro] : [])] : x; };

test('pergunta pela lista toda', () => {
  const p = nova();
  conferir(['What\'s good?', 'what is good', 'what\'s still good', 'whats good', 'what\'s good for me', 'what\'s good now', 'what\'s left', 'what is left for me', 'what\'s still open', 'what\'s still available', 'what\'s missing',
    'which ones are good', 'which ones are still open', 'which boxes are open', 'which is good', 'what are the good ones', 'what numbers are left', 'what do I need', 'what do I still need', 'what do we need', 'what do I have left', 'what have I got left',
    'what do I still have to do', 'what do I have to fill', 'what do I still have', 'what can I do', 'what can I mark', 'what can I still mark', 'what else can I do', 'what can I score', 'what can I scratch', 'what haven\'t I done', 'what have I not filled', 'what am I missing',
    'what am I still missing', 'what remains', 'what are my options', 'what options do I have', 'what are the options', 'show me the open boxes', 'tell me what\'s good', 'tell me the good ones', 'okay so what\'s good', 'what is there left', 'Beto, what\'s good?', 'what\'s good Beto'],
  (f) => P.entender(p, f), { j: 0, casas: null });
  conferir(['what\'s good for Beto', 'what\'s left for Beto', 'what does Beto need', 'what does Beto still need', 'what can Beto still do', 'what can Beto mark', 'what is Beto missing', 'what are Beto\'s options', 'what does Beto have left', 'what\'s still open for Beto'],
    (f) => P.entender(p, f), { j: 1, casas: null });
});

test('pergunta por uma casa', () => {
  const p = nova(['Ana', 'Beto'], { cartela: 'completa' });
  const casas = (f) => P.entender(p, f)?.casas;
  conferir(['is the three good', 'is three good', 'are the threes good', 'are threes still good', 'are threes open', 'is the three still open', 'is the 3 good?', 'are the 3s good?', 'do I need the threes', 'do I still need threes', 'can I mark the three', 'can I still mark the threes',
    'can I still use the threes', 'did I already do the threes', 'have I done the threes', 'threes good', 'the three still good', 'are the threes taken', 'are threes gone', 'are there any threes left', 'am I missing the threes', 'can I put something on the threes'], casas, ['n3']);
  conferir(['is the general good', 'is the general still good', 'is general good', 'general still good', 'can I still get the general', 'can I still get a general', 'do I have the general open', 'is the general taken', 'is the general gone', 'have I already used the general', 'does the general still count', 'do I still need a general',
    'is five of a kind good', 'do I need the general'], casas, ['general']);
  conferir(['is the full house good', 'full house still good', 'is full house open', 'can I scratch the full house', 'is the full good'], casas, ['fula']);
  conferir(['is four of a kind good', 'is the 4 of a kind good', 'are quads good', 'do I need four of a kind', 'is the four of a kind still open'], casas, ['quadra']);
  conferir(['is three of a kind good', 'is the 3 of a kind taken'], casas, ['trinca']);
  conferir(['is the small straight good', 'is the little straight open'], casas, ['menor']);
  conferir(['is the straight good', 'are the straights good'], casas, ['menor', 'maior']);
  conferir(['is the chance good', 'is chance still open', 'do I still need the chance'], casas, ['livre']);
  conferir(['are the threes and the fours good', 'are threes or fours good'], casas, ['n3', 'n4']);
  conferir(['are the threes good for Beto', 'is the three good for Beto', 'does Beto need the threes', 'can Beto still mark the threes', 'has Beto done the threes'], (f) => P.entender(p, f), { j: 1, casas: ['n3'] });
  conferir(['and the three?', 'what about the three', 'what about threes', 'how about the threes'], (f) => P.entender(p, f), { j: 0, casas: ['n3'], tambem: true });
  assert.deepEqual(P.entender(nova(['Ana', 'Beto'], DUPLAS), 'is the double general good'), { j: 0, casas: ['generalDuplo'] });
  assert.deepEqual(P.entender(nova(['Ana', 'Beto'], DUPLAS), 'are two full houses good'), { j: 0, casas: ['fulaDupla'] });
});

test('marca, risca, apaga e desfaz', () => {
  const p = nova();
  conferir(['16 on the 4', 'sixteen on the four', '16 on the fours', '16 on 4s', '16 on fours', '16 in the fours', 'put 16 on the 4', 'mark 16 on the fours', 'mark 16 in the fours', 'score 16 on the fours', 'give me 16 on the fours', 'write down 16 on the fours', '16 points on the fours', 'sixteen for the fours',
    'I\'ll take 16 on the fours', 'can you put 16 on the fours', 'please mark 16 on the fours', 'put me down for 16 on the fours', 'on the fours 16', 'fours sixteen', 'fours, 16', 'fours for sixteen', 'mark fours with 16', 'I got 16 on the fours', 'that\'s 16 on the fours', 'okay let\'s go with 16 on the fours',
    'sixteen on the for', 'sixteen on for', '16 on the floor', 'sixty on the fours', 'mark four fours', 'mark sixteen fours', 'twelve on the fours, no, sixteen on the fours', 'wow, nice one, 16 on the fours, your turn now'], marcaDe(p), [0, 'n4', 16]);
  conferir(['one on the ones', '1 on the 1', 'mark one on the ones', 'mark 1 on the 1', 'won on the ones', 'put one on ones', 'one on the won'], marcaDe(p), [0, 'n1', 1]);
  conferir(['four on the ones', 'for on the ones', '4 on the 1', 'four points on the ones', 'put me down for 4 on the ones'], marcaDe(p), [0, 'n1', 4]);
  conferir(['8 on the 2', 'eight on the two', 'ate on the twos', 'eight on to', 'eight on the too', 'eight for the twos'], marcaDe(p), [0, 'n2', 8]);
  conferir(['mark the full house', 'mark full house', 'got a full house', 'I got a full house', 'I rolled a full house', 'full house for 20', 'twenty on the full house', 'put the full house', 'score a full house', 'we\'ve got a full house', 'mark a fool house', 'full house regular', 'put 20 on the full house'], marcaDe(p), [0, 'fula', 20]);
  conferir(['full house on the first roll', 'full house first roll', 'first roll full house', 'a full house on my first roll', 'got a full house in one roll', 'mark the full house on the first roll', 'full house on the first throw', 'full house first try', 'full house right off the bat'], marcaDe(p), [0, 'fula', 25]);
  conferir(['mark the straight', 'got a straight', '30 on the straight', 'I made a straight'], marcaDe(p), [0, 'sequencia', 30]);
  conferir(['mark four of a kind', 'got four of a kind', 'mark the 4 of a kind', 'got quads', 'forty on the four of a kind', 'mark for of a kind', 'mark four of kind', 'fourteen on the four of a kind'], marcaDe(p), [0, 'quadra', 40]);
  conferir(['mark the general', 'got a general', 'general of sixes, mark it', 'fifty on the general', 'mark five of a kind', 'mark the yahtzee'], marcaDe(p), [0, 'general', 50]);
  conferir(['scratch the general', 'scratch general', 'cross out the general', 'strike the general', 'zero on the general', 'nothing on the general', 'x on the general', 'I\'ll scratch the general', 'let\'s scratch the general', 'I want to scratch the general', 'can you scratch the general', 'I\'m scratching the general', 'put a zero on the general', 'dump the general', 'scrap the general'],
    marcaDe(p), [0, 'general', 0]);
  conferir(['scratch the threes', 'scratch three', 'zero on the threes', 'zero on the 3', 'cross off the threes', 'scratch the 3', 'nada on the threes', 'x on the three', 'zero threes'], marcaDe(p), [0, 'n3', 0]);
  conferir(['twelve on the threes for Beto', 'Beto, twelve on the threes', 'Beto got twelve on the threes', 'give Beto twelve on the threes', '12 on the threes Beto', 'put Beto down for 12 on the threes', '12 for Beto on the threes', '12 on Beto\'s threes'], marcaDe(p), [1, 'n3', 12]);
  conferir(['undo', 'undo that', 'undo it', 'undo the last one', 'undo last', 'oops, undo', 'undo please', 'take that back', 'erase the last one', 'can you undo that', 'Undo!'], (f) => P.entender(p, f), { j: 0, casas: null, desfaz: true });
  P.marcar(p, 0, 'n4', 16);
  conferir(['erase the fours', 'erase the four', 'clear the fours', 'delete the fours', 'undo the fours', 'remove the 4', 'erase the 16 from the fours', 'erase Ana\'s fours'], marcaDe(p), [0, 'n4', null]);
  conferir(['erase the fours for Beto'], marcaDe(p), [1, 'n4', null, 'vazia']);
  conferir(['mark 7 on the fours', '7 on the fours'], marcaDe(p), [1, 'n4', 7, 'impossivel']);
  // Quem se chama Mark não fica com toda ordem que começa por "mark".
  const m = nova(['Ana', 'Mark']);
  conferir(['mark 16 on the fours', 'I will mark 16 on the fours'], marcaDe(m), [0, 'n4', 16]);
  conferir(['16 on the fours for Mark', 'Mark got 16 on the fours', 'mark 16 on the fours for Mark'], marcaDe(m), [1, 'n4', 16]);
});

test('o que o Chrome escreve quando quem fala tem sotaque', () => {
  const p = nova();
  // Estes vieram dos prints do dono.
  conferir(['Mike full house first', 'Mike Full House first row'], marcaDe(p), [0, 'fula', 25]);
  conferir(['mark 12:6', 'Mark 12:06', 'mark 1206', 'mark 126'], marcaDe(p), [0, 'n6', 12]);
  conferir(['mark 16:04', '1604', '16 on 4', 'mark 1604', '16:04'], marcaDe(p), [0, 'n4', 16]);
  conferir(['scratch the too', 'scratch the tooth', 'scratch the juice'], marcaDe(p), [0, 'n2', 0]);
  conferir(['Mark 6 on truth', 'mark 6 on the shoes'], marcaDe(p), [0, 'n2', 6]);
  for (const f of ['Mark 12', 'mark 12:', 'scratch the', 'Mark 6 on TR']) assert.equal(P.entender(p, f), null, f); // ainda no meio da frase
  // E estes, de vozes sintéticas com sotaque.
  conferir(['mark 1213', 'Mike 12 on that trees', '12 1 at 3s', '12 on that 3s', 'mark 12 threes'], marcaDe(p), [0, 'n3', 12]);
  conferir(['Mark 5:1', 'mark 511', 'mark 5101s', 'mark 501s', 'Mikey 5 on the ones'], marcaDe(p), [0, 'n1', 5]);
  conferir(['16 on that force', '16 on that voice', 'Mark is 16 on 4', 'mark 16 or 4', 'Marky 16 on the 4th', 'mark 4 16'], marcaDe(p), [0, 'n4', 16]);
  conferir(['mark 15 on the face', 'Mike 15 on 5V', 'mark 15 on the files'], marcaDe(p), [0, 'n5', 15]);
  conferir(['mark 2005', 'mark 205', 'mark 20 on the fights'], marcaDe(p), [0, 'n5', 20]);
  conferir(['mark 24 on the seats', '24 on a 6 is', '24 on the 6th'], marcaDe(p), [0, 'n6', 24]);
  conferir(['mark H on the tools', 'mark hit on the shoes', 'mark 802'], marcaDe(p), [0, 'n2', 8]);
  conferir(['mark the foolhouse', 'Mikey the full hash', 'mark the fuhouse'], marcaDe(p), [0, 'fula', 20]);
  conferir(['mark full house first hole', 'Mike the full house face hole', 'full house first of all'], marcaDe(p), [0, 'fula', 25]);
  conferir(['mark the street on the first hall', 'straight first wall'], marcaDe(p), [0, 'sequencia', 35]);
  conferir(['mark the stage', 'Mike the street'], marcaDe(p), [0, 'sequencia', 30]);
  conferir(['mark the photo of a kind', 'Mike for a kind', 'mark the four other kind', 'mark the foot of a kine'], marcaDe(p), [0, 'quadra', 40]);
  conferir(['scratch the four other kind', 'scratch the four on a kind'], marcaDe(p), [0, 'quadra', 0]);
  conferir(['mark the generator', 'Mike that general', 'Mike Janero'], marcaDe(p), [0, 'general', 50]);
  conferir(['scratch the force', 'you scratch that voice', 'sketch the floor'], marcaDe(p), [0, 'n4', 0]);
  conferir(['scratch the trees', 'scratch that tree', 'stash the trees'], marcaDe(p), [0, 'n3', 0]);
  conferir(['and do that', 'undone'], (f) => P.entender(p, f), { j: 0, casas: null, desfaz: true });
  conferir(['is that full house good'], (f) => P.entender(p, f)?.casas, ['fula']);
  // Quem está na mesa vale mais do que o som.
  conferir(['Mike full house first row', 'Mike, full house first roll'], marcaDe(nova(['Ana', 'Mike'])), [1, 'fula', 25]);
  // As mesmas palavras, na conversa da mesa.
  const conversa = ['it\'s 10:05', 'at 8:04', '10:05 pm', '105', 'the juice is on the table', 'is the juice good', 'scratch the table', 'there\'s a scratch on the floor', 'put it on the tree', 'I left it on my phone', 'first of all I need a drink', 'Mike is here', 'Mike got the juice', 'make a full house', 'make a general', 'make one more',
    'market street', 'mark it', 'mark one of these', 'then on the left', 'and do it', 'tell the truth', 'twelve six', 'twelve and six', 'one two three', '94 97 and 117', 'first row', 'the white house', 'on the street', 'catch the ball', 'crash the car', 'whose phone is it', 'she was first in the row', 'the score is 12 to 6'];
  for (const mais of MESAS) conferir(conversa, (f) => P.entender(nova(['Ana', 'Beto'], mais), f), null);
});

test('as duplas, só na cartela que tem duplas', () => {
  const p = nova(['Ana', 'Beto'], DUPLAS);
  for (const [id, pontos, frases] of [
    ['fulaDupla', 40, ['mark the double full house', 'got two full houses', 'mark full house twice', 'double full house, mark it', 'forty on the full house']],
    ['sequenciaDupla', 60, ['mark the double straight', 'got two straights', 'got a double straight']],
    ['quadraDupla', 80, ['mark the double four of a kind', 'got two four of a kinds', 'double quads, mark it', 'eighty on the four of a kind', 'eighteen on the double four of a kind']],
    ['generalDuplo', 100, ['mark the double general', 'got two generals', 'a hundred on the double general', 'one hundred on the general', '100 on the general']],
    ['generalDuplo', 0, ['scratch the double general', 'zero on the double general']],
    ['generalDuplo', 110, ['double general on the first roll']],
    ['general', 50, ['mark the general']],
  ]) conferir(frases, marcaDe(p), [0, id, pontos]);
});

test('conversa da mesa não marca nem pergunta', () => {
  const frases = ['I almost got sixteen on the fours', 'if I get sixteen on the fours', 'I need a three', 'I need threes', 'I need two more fours', 'that\'s three fives', 'three fives', 'I got three fives', 'come on, give me a general', 'give me a general', 'general!', 'full house!', 'what a roll', 'nice one', 'good roll',
    'roll again', 'one more', 'two left', 'one left', 'I have one left', 'I want the general', 'I wanted the general', 'you should scratch the general', 'should I scratch something', 'I already scratched the general', 'don\'t scratch the general', 'do not mark the full house', 'it\'s your turn', 'it\'s Beto\'s turn', 'my turn', 'your turn', 'is it raining',
    'take a chance', 'there\'s a chance', 'no chance', 'you can still win', 'I can win this', 'he can\'t win', 'pass me the dice', 'that\'s a good one', 'this is good', 'it\'s good', 'so good', 'is it good', 'that\'s what I need', 'do you need fours', 'did you get a general', 'what did you get', 'what did you say', 'what\'s good for dinner',
    'who wants coffee', 'who is it', 'four', 'sixteen', 'sixteen four', 'twenty one', 'you two', 'I had a full house last time', 'remember when I got a general', 'the fours are empty', 'there\'s nothing on the fours', 'do not undo', 'don\'t undo that', 'I was going for the general', 'I\'m going for the general', 'sixteen on the fours or on the sixes'];
  for (const mais of MESAS) conferir(frases, (f) => P.entender(nova(['Ana', 'Beto'], mais), f), null);
});

test('quem ganha, de quem é a vez e se ainda dá', () => {
  const p = nova(['Ana', 'Beto', 'Caio']);
  const de = (f) => P.entender(p, f);
  conferir(['who\'s winning', 'who is winning', 'who\'s winning right now', 'who\'s ahead', 'who\'s in the lead', 'who is leading', 'who has the lead', 'who\'s in first place', 'what\'s the score', 'how\'s the game going', 'how is the game', 'who has the most points'], de, { j: 0, casas: null, lider: true });
  conferir(['whose turn is it', 'whose turn is it now', 'who\'s turn is it', 'whose turn', 'whose go is it', 'who\'s up', 'who plays now', 'who goes now', 'who\'s playing', 'who\'s rolling', 'who is it now', 'is it my turn', 'is it my turn yet', 'who plays', 'whose roll is it', 'okay whose turn is it'], de, { j: 0, casas: null, vez: 'agora' });
  conferir(['who\'s next', 'who is next', 'who\'s up next', 'who plays next', 'who goes next', 'whose turn is next', 'who\'s after me', 'who comes next'], de, { j: 0, casas: null, vez: 'depois' });
  conferir(['who plays after Beto', 'who goes after Beto', 'who\'s after Beto', 'who is next after Beto'], de, { j: 1, casas: null, vez: 'depoisDele' });
  conferir(['can I still win', 'can I win', 'can I catch up', 'can I still catch up', 'do I still have a chance', 'do I have a chance', 'is there still a chance', 'is it still possible to win', 'how many points do I need to win', 'how much do I need to win', 'how far behind am I', 'am I still in it', 'what do I need to win'], de, { j: 0, casas: null, chance: true });
  conferir(['can Beto still win', 'can Beto win', 'does Beto still have a chance', 'is it still possible for Beto to win', 'how many points does Beto need to win', 'what does Beto need to win'], de, { j: 1, casas: null, chance: true });
  assert.deepEqual(de('16 on the 4, who\'s next?'), { j: 0, casas: null, marca: { id: 'n4', pontos: 16 }, dito: '16 on fours', vez: 'depois' });
});

test('a resposta em inglês', () => {
  const p = nova();
  const diz = (f) => P.responder(p, P.entender(p, f)).texto;
  assert.equal(diz('what\'s good'), 'All of them.');
  P.marcar(p, 0, 'n4', 16);
  P.marcar(p, 1, 'general', 50);
  for (const [f, certo] of [
    ['what\'s good', 'Everything but fours.'], ['is the three good', 'Threes are good.'], ['is the four good', 'No, fours are filled.'], ['is the general good for Beto', 'No, the general is filled.'], ['are the threes and fours good', 'Threes are good, but not fours.'],
    ['is the full house good', 'Full house is good.'], ['is the chance good', 'Chance is not on this card.'], ['whose turn is it', 'Ana, it\'s your turn.'], ['who\'s next', 'Ana now, then Beto.'], ['who plays after Beto', 'Ana plays after Beto.'],
    ['can I still win', 'Ana, yes: 34 points behind Beto, with up to 245 left to score.'], ['can Beto still win', 'Beto, yes: ahead by 34 points.'],
  ]) assert.equal(diz(f), certo, f);
  const recusa = (f, falada) => { const x = P.entender(p, f); return P.dizerMarca(p, x.j, x.marca, falada); };
  assert.equal(recusa('7 on the threes'), 'Ana, I can\'t mark 7 on threes.');
  assert.equal(recusa('16 on the fours'), 'Ana, I can\'t mark 16 on fours. That one is filled.');
  assert.equal(recusa('scratch the general for Beto'), 'Beto, I can\'t scratch the general. That one is filled.');
  assert.equal(recusa('erase the ones'), 'Ana, ones are already empty.');
  assert.equal(recusa('12 on the threes'), 'Ana: 12 on threes');
  assert.equal(recusa('scratch the general'), 'Ana: scratched the general');
  const dito = (f) => P.confirmar(P.entender(p, f));
  for (const [f, certo] of [['12 on the threes', '12 on threes.'], ['threes, 12', 'threes, 12.'], ['mark the full house', 'full house.'], ['full house on the first roll', 'full house on the first roll.'], ['scratch the general', 'scratched the general.'], ['nothing on the threes', 'zero on threes.'],
    ['12 on the threes for Beto', '12 on threes for Beto.'], ['Beto got 12 on the threes', 'Beto, 12 on threes.'], ['erase the fours', 'erased fours.']]) assert.equal(dito(f), certo, f);
  assert.equal(P.faltouDizer(p, 'full house'), 'I only heard "Full house". Say "mark" or "scratch" first.');
  assert.equal(P.faltouDizer(p, 'scratch'), 'I only heard "scratch". Say the box too, like "zero on the ones".');
  assert.equal(P.faltouDizer(p, 'erase'), 'I only heard "erase". Say the box too, like "erase the fours".');
  for (const f of ['four', 'sixteen', 'good roll']) assert.equal(P.faltouDizer(p, f), null, f);
});

test('toda marca que a cartela aceita é entendida, e a confirmação repetida é eco ou a próxima pessoa', () => {
  for (const mais of MESAS) {
    const p = nova(['Ana', 'Beto'], mais);
    for (const c of P.casas(p)) {
      for (const pontos of [0, ...P.opcoes(p, c).map((o) => o.pontos)]) {
        for (const n of [pontos, P.porExtenso(pontos)]) assert.deepEqual(P.entender(p, `${n} on ${P.comArtigo(c)}`)?.marca, { id: c.id, pontos }, `${n} on ${P.comArtigo(c)}`);
      }
    }
  }
});

test('o que a voz diz, e todo fim do que ela diz, é eco ou não é pedido', () => {
  for (const mais of MESAS) {
    const p = nova(['Ana', 'Beto'], mais);
    for (const [j, id, pontos] of [[0, 'n4', 16], [1, 'n4', 8], [0, 'fula', 0], [1, 'general', 50]]) P.marcar(p, j, id, id === 'fula' ? 0 : pontos);
    for (const f of ['what\'s good', 'what\'s good for Beto', 'is the three good', 'is the four good', 'are the threes and fours good', 'is the general good for Beto', 'who\'s winning', 'whose turn is it', 'who\'s next', 'who plays after Beto', 'can I still win', 'can Beto still win',
      '12 on the threes', 'threes, 12', 'scratch the general', 'straight on the first roll', 'mark the straight', 'erase the fours', '12 on the threes for Beto', '7 on the threes', '16 on the fours', 'erase the ones', '25 on the fives']) {
      const pedido = P.entender(p, f);
      assert.ok(pedido, f);
      const fala = !pedido.marca ? P.responder(p, pedido).texto : pedido.marca.erro ? P.dizerMarca(p, pedido.j, pedido.marca, true) : P.confirmar(pedido);
      const palavras = fala.split(' ');
      for (let i = 1; i < palavras.length; i++) {
        const fim = palavras.slice(i).join(' ');
        const ouvido = P.entender(p, fim);
        assert.ok(!ouvido || P.ehEco(ouvido, pedido), `${fala} → ${fim} → ${JSON.stringify(ouvido)}`);
      }
    }
  }
});

test('as brincadeiras em inglês', () => {
  const p = nova();
  for (const [id, g] of Object.entries(P.GRACAS)) {
    if (id !== P.QUALQUER) for (const f of g.frases) assert.equal(P.entender(p, f)?.graca, id, f);
    for (const f of g.exemplos ?? []) assert.equal(P.entender(p, f)?.graca, id, f);
    for (const r of g.respostas) {
      const palavras = r.replaceAll('{nome}', 'Ana').split(' ');
      for (let i = 0; i < palavras.length; i++) assert.equal(P.entender(p, palavras.slice(i).join(' ')), null, palavras.slice(i).join(' '));
    }
  }
  assert.equal(P.entender(p, 'why is Beto so bad').j, 1);
  conferir(['why am I so bad', 'scorecard, why is the sky blue'], (f) => P.entender(p, f, false), null);
  conferir(['why', 'because I am so bad', 'I lost because I\'m bad', 'why not', 'who wants to play later', 'how do you know', 'what do you want'], (f) => P.entender(p, f), null);
});

test('pedir um comentário', () => {
  const p = nova();
  conferir(['Scorecard, make a comment', 'make a comment', 'scorecard make a comment please', 'hey scorecard, can you make a comment', 'make another comment', 'give us a comment', 'give me a comment on that', 'any comments scorecard',
    'another comment', 'comment on that', 'comment on the game', 'comment on the last play', 'scorecard, comment', 'scorecard, say something', 'say something, scorecard', 'scorecard, talk to us', 'make a common', 'make a comet',
    'give us a command', 'let\'s hear a comment', 'how about a comment'], (f) => Boolean(P.entender(p, f)?.comenta), true);
  for (const [f, comenta] of [['scorecard, make a comment', 'tudo'], ['comment on that', 'jogada'], ['comment on the last play', 'jogada'], ['comment on the game', 'jogo'], ['comment on this game', 'jogo']]) assert.deepEqual(P.entender(p, f), { j: 0, casas: null, comenta }, f);
  conferir(['no comment', 'no comments', 'he made a comment', 'that was a nice comment', 'don\'t make a comment', 'say something', 'come on', 'make a full house', 'command', 'common', 'she comments on everything', 'scorecard', 'comment'],
    (f) => P.entender(p, f)?.comenta, undefined);
  assert.ok(P.entender(p, 'say something funny').graca);
  assert.ok(P.entender(p, 'what\'s the score').lider);
  assert.ok(P.entender(p, 'scorecard, make a comment', false, false).comenta);
});

test('as frases da página são entendidas', () => {
  for (const g of P.EXEMPLOS) {
    const p = nova(['Ana', 'Beto'], g.duplas ? DUPLAS : {});
    P.marcar(p, 0, 'n4', 8);
    for (const f of g.frases) {
      const x = P.entender(p, f);
      assert.ok(x && !x.graca && Boolean(x.marca || x.desfaz) === Boolean(g.ordem), `${f} → ${JSON.stringify(x)}`);
    }
  }
});

// ---------- O microfone sem apito ----------
const CONHECIDAS = new Map([['ana', ['ana', 'anna']], ['beto', ['beto']], ['elisa', ['elisa']]]);

test('o microfone sem apito espera ouvir toda marca e toda frase da página', () => {
  for (const mesa of MESAS) {
    const p = nova(['Ana', 'Xurupita'], mesa);
    const v = P.vocabulario(p, CONHECIDAS);
    for (const c of P.casas(p)) {
      for (const pontos of [0, ...P.opcoes(p, c).map((o) => o.pontos)]) {
        const frase = `${P.porExtenso(pontos)} on ${P.comArtigo(c)}`.toLowerCase();
        assert.ok(v.frases.includes(frase), frase);
        assert.deepEqual(P.entender(p, P.arrumarOuvido(frase, v))?.marca, { id: c.id, pontos }, frase);
      }
    }
  }
  for (const g of P.EXEMPLOS) {
    const p = nova(['Ana', 'Beto'], g.duplas ? DUPLAS : {});
    const v = P.vocabulario(p, null);
    const palavras = new Set(v.frases.flatMap((f) => f.split(' ')));
    for (const f of g.frases) for (const x of f.toLowerCase().replaceAll(',', '').split(' ')) assert.ok(palavras.has(x), `${f}: ${x}`);
  }
  // Toda frase da lista vem em minúscula e sem pontuação, que é como o modelo escreve.
  for (const f of P.vocabulario(nova(), null).frases) assert.match(f, /^(?:[a-z' ]+|\[unk\])$/);
  const v = P.vocabulario(nova(), null);
  for (const f of Object.values(P.GRACAS).flatMap((g) => g.frases)) assert.ok(v.frases.includes(f.toLowerCase().replace(/[,?!]/g, '')), f);
  assert.ok(!P.vocabulario(nova(), null, false).frases.includes('why am i so bad'));
  assert.ok(!P.vocabulario(nova(), null, true, false).frases.includes('sixteen on the fours'));
});

test('o nome que o modelo não conhece', () => {
  const p = nova(['Ana', 'Xurupita']);
  const v = P.vocabulario(p, CONHECIDAS);
  assert.deepEqual(v.duvidosos, ['Xurupita']);
  const le = (t, x = v, mesa = p) => { const a = P.arrumarOuvido(t, x); return a && P.entender(mesa, a); };
  for (const t of ['what\'s good for', 'what\'s good for look', 'what\'s left for']) assert.deepEqual(le(t), { j: 1, casas: null }, t);
  assert.deepEqual(le('twelve on the threes for')?.marca, { id: 'n3', pontos: 12 });
  assert.equal(le('twelve on the threes for').j, 1);
  assert.deepEqual(le('what\'s good for anna'), { j: 0, casas: null });
  assert.deepEqual(le('what\'s good for me'), { j: 0, casas: null });
  assert.equal(le('sixteen on for').j, 0);
  const dois = nova(['Xurupita', 'Tchutchuca']);
  assert.equal(le('what\'s good for', P.vocabulario(dois, CONHECIDAS), dois), null);
});

test('a pergunta que chega sem o começo', () => {
  const p = nova();
  const v = P.vocabulario(p, null);
  const meia = (t) => { const m = P.meiaPergunta(P.arrumarOuvido(t, v)); return m && [m.certa, P.entender(p, m.texto)]; };
  const lista = { j: 0, casas: null };
  for (const t of ['am i missing', 'can i mark', 'can i still mark', 'can i do', 'do i need', 'do i still need', 'do i have left', 'are my options', 'still good', 'still open', 'ones are good', 'two ones are open']) assert.deepEqual(meia(t), [true, lista], t);
  assert.deepEqual(meia('good for beto'), [true, { j: 1, casas: null }]);
  for (const [t, id] of [['three good', 'n3'], ['six still good', 'n6'], ['the one good', 'n1'], ['general still good', 'general'], ['four of a kind open', 'quadra']]) assert.deepEqual(meia(t), [true, { j: 0, casas: [id] }], t);
  for (const t of ['plays now', 'goes now', 'turn is it now']) assert.deepEqual(meia(t), [true, { ...lista, vez: 'agora' }], t);
  assert.deepEqual(meia('plays next'), [true, { ...lista, vez: 'depois' }]);
  assert.deepEqual(meia('plays after beto'), [true, { j: 1, casas: null, vez: 'depoisDele' }]);
  for (const t of ['points do i need to win', 'still possible to win']) assert.deepEqual(meia(t), [true, { ...lista, chance: true }], t);
  for (const t of ['good', 'left', 'good now']) assert.deepEqual(meia(t), [false, lista], t);
  for (const t of ['winning', 'ahead', 'the lead']) assert.deepEqual(meia(t), [false, { ...lista, lider: true }], t);
  for (const t of ['so good', 'good roll', 'good one', 'that\'s good', 'three', 'the three', 'still win', 'i need the threes', 'my turn', 'next time', 'one left']) assert.equal(meia(t), null, t);
  for (const t of ['four the threes good', 'why the threes good']) assert.deepEqual(P.entender(p, P.arrumarOuvido(t, v)), { j: 0, casas: ['n3'] }, t);
});
