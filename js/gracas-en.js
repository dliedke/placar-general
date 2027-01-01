// As perguntas de brincadeira e as respostas engraçadas, em inglês. Troca as do `gracas.js`, com os mesmos cuidados. Não toca no DOM, porque os
// testes carregam no Node.
(() => {
  const P = globalThis.Placar;
  if (!P.ingles) return;

  // A frase chega limpa, sem contração, e com "they" no lugar do nome: "why is Beto so bad" vira "why is they so bad".
  const COMECO = '^(?:(?:and|so|but|hey|oh|man|ok|okay|scorecard|god|my god|wow|seriously|dude|please) )*';
  const ALGUEM = '(?:i|we|they|he|she)';
  const SER = '(?:am|is|are)';
  const TANTO = '(?:so|this|that|such|really|very|always|just)';
  const RUIM = '(?:bad|terrible|awful|horrible|lousy|hopeless|a loser|rubbish|weak)';
  const GANHAR = '(?:win|beat (?:them|him|her|everyone|you|they))';

  P.usarGracas({
    ganhar: {
      titulo: 'How to win',
      jeitos: [
        `\\bhow (?:do|does|can|could|should) (?:${ALGUEM}|you) (?:ever )?${GANHAR}\\b`, '\\bhow to win\\b',
        `\\bwhat (?:do|does|should|can) ${ALGUEM} (?:have to |need to )?do to ${GANHAR}\\b`,
        '\\bwhat is the (?:secret|trick)\\b',
      ],
      frases: ['how do I win', 'how do I win this', 'how do I win this game', 'how can I win', 'how to win this game', 'what do I have to do to win', 'what\'s the secret', 'what\'s the trick'],
      respostas: [
        '{nome}, just score more points than everybody else. You\'re welcome.',
        '{nome}, the secret is rolling five of the same. Every single time.',
        '{nome}, I\'d tell you, but the others are listening.',
        '{nome}, start by picking weaker opponents.',
        '{nome}, blow on the dice. It doesn\'t help, but it looks great.',
      ],
    },
    ruim: {
      titulo: 'Always losing',
      exemplos: ['why is Beto so bad'],
      jeitos: [
        `\\bwhy ${SER} ${ALGUEM}(?: ${TANTO})* ${RUIM}\\b`,
        `${COMECO}why (?:do|does) ${ALGUEM} (?:(?:always|only|just|keep) )*(?:lose|losing|play so bad|play so badly|suck)\\b`,
        `${COMECO}why (?:do|does|can) ${ALGUEM} (?:never|not(?: ever)?) win\\b`, `${COMECO}why (?:do|does|can) not ${ALGUEM} (?:ever )?win\\b`,
        `^${SER} ${ALGUEM} (?:really )?(?:${TANTO} )*${RUIM}\\b`,
      ],
      frases: ['why am I so bad', 'why am I so bad at this', 'why am I so terrible', 'why do I always lose', 'why do I keep losing', 'why do I never win', 'why can\'t I win'],
      respostas: [
        '{nome}, blame the dice. It\'s always the dice.',
        '{nome}, bad is a strong word. I\'d say very generous with your opponents.',
        '{nome}, somebody has to lose for this to be fun. Thank you for your service.',
        '{nome}, the talent is there. It\'s just running late.',
        '{nome}, look on the bright side: it only gets better from here. Probably.',
        '{nome}, I just add things up. With you, I get a lot of free time.',
      ],
    },
    azar: {
      titulo: 'Bad luck',
      jeitos: [
        `\\bwhy ${SER} ${ALGUEM}(?: ${TANTO})* (?:unlucky|cursed|jinxed)\\b`,
        `\\bwhy (?:do|does|have) ${ALGUEM}(?: always)? (?:have|got|get)(?: ${TANTO}| a lot of)* (?:bad|terrible|awful|rotten|no) luck\\b`,
        `${COMECO}(?:what (?:terrible|awful|rotten|bad)|such bad|so much bad) luck$`, `^${SER} ${ALGUEM} (?:cursed|jinxed|unlucky)\\b`,
      ],
      frases: ['why am I so unlucky', 'why do I have such bad luck', 'why am I cursed', 'am I cursed', 'what terrible luck', 'what rotten luck'],
      respostas: [
        '{nome}, did you walk under a ladder on the way here?',
        '{nome}, luck comes and goes. Yours is on vacation.',
        '{nome}, bad luck in dice, good luck in love. That\'s what they say, anyway.',
        '{nome}, throw some salt over your shoulder. Just not on the dice.',
      ],
    },
    viciados: {
      titulo: 'Loaded dice',
      jeitos: [
        '\\b(?:dice|die)(?: (?:are|is|must be|have to be|all|so|totally|clearly|really))* (?:loaded|rigged|fixed|broken|cursed|crooked|weighted)\\b',
        '^(?:is|are) (?:this|these|those|the) (?:dice|die|game) (?:loaded|rigged|fixed|broken|crooked)\\b', `${COMECO}(?:this|the) game is (?:rigged|fixed)\\b`,
      ],
      frases: ['these dice are loaded', 'are these dice loaded', 'these dice are rigged', 'are these dice rigged', 'the dice are broken', 'this game is rigged'],
      respostas: [
        'The dice plead not guilty.',
        'The dice are fine. It\'s the hand that worries me.',
        'I had them tested. They simply don\'t like you.',
        'Six sides, six chances, and still somebody complains.',
      ],
    },
    sorte: {
      titulo: 'Too much luck',
      exemplos: ['why is Beto so lucky'],
      jeitos: [
        `\\bwhy ${SER} ${ALGUEM}(?: ${TANTO})* lucky\\b`, `\\bhow ${SER} ${ALGUEM}(?: ${TANTO})* lucky\\b`, '\\bhow lucky (?:is|are|am) ',
        `\\bwhy (?:do|does) ${ALGUEM}(?: always)? (?:have|get)(?: ${TANTO}| all the)* (?:good |much )?luck\\b`, `${COMECO}(?:what|such|so much) (?:good |great |amazing )?luck$`,
      ],
      frases: ['why am I so lucky', 'how are they so lucky', 'what great luck', 'what luck'],
      respostas: [
        '{nome}, lucky people call it talent.',
        '{nome}, enjoy it while it lasts. The dice have a short memory.',
        '{nome}, somebody here should be buying a lottery ticket.',
        '{nome}, it\'s all in the wrist. So I\'ve been told.',
      ],
    },
    general: {
      titulo: 'Waiting for a general',
      jeitos: [
        `\\bwhere is (?:my|the|our|that) general\\b`, `\\bwhen (?:will|do|does|is|am|are) (?:${ALGUEM}|the|my|a) (?:finally |ever )?(?:get|getting|roll|rolling|going to (?:get|roll)|general)\\b.*`,
        `\\bwhy (?:do|does|can) ${ALGUEM} (?:never|not) (?:get|roll) (?:a|the) general\\b`, `\\bhow (?:do|can) ${ALGUEM} (?:get|roll) (?:a|the) general\\b`,
      ],
      frases: ['where is my general', 'where\'s my general', 'when will I get a general', 'why do I never get a general', 'how do I get a general'],
      respostas: [
        '{nome}, the general is at the barracks, waiting for better company.',
        '{nome}, one in every twenty-two turns. Patience, soldier.',
        '{nome}, it\'s stuck in traffic. Any minute now.',
        '{nome}, generals only show up when nobody is calling.',
      ],
    },
    vencedor: {
      titulo: 'Who will win',
      jeitos: [
        '\\bwho (?:will|is going to|do you think will|do you think is going to) win\\b', `^(?:will|${SER}) ${ALGUEM} (?:ever |going to |gonna |really going to )?win\\b`, '\\bwho wins\\b', '\\bwho is your money on\\b',
      ],
      frases: ['who will win', 'who\'s going to win', 'who do you think will win', 'who wins', 'will I win', 'am I going to win'],
      respostas: [
        'Whoever scores the most points. I stand by that.',
        'My crystal ball is in the shop.',
        'I know, but telling you would ruin the fun.',
        'The dice haven\'t told me yet.',
      ],
    },
    melhor: {
      titulo: 'The best player',
      jeitos: ['\\bwho is (?:the )?(?:best|greatest|smartest)(?! looking)(?: player)?\\b', `^${SER} ${ALGUEM} the (?:best|greatest)\\b`],
      frases: ['who is the best', 'who\'s the best', 'who is the best player', 'who\'s the best player', 'am I the best'],
      respostas: [
        'At adding up, me. At everything else, I\'d rather not say.',
        'Officially, I have no favorites. Officially.',
        'The one who brings the snacks.',
      ],
    },
    pior: {
      titulo: 'The worst player',
      jeitos: ['\\bwho is (?:the )?(?:worst|weakest)(?: player)?\\b', `^${SER} ${ALGUEM} the worst\\b`, '\\bwho is (?:going to|gonna) (?:lose|come last)\\b', '\\bwho will (?:lose|come last)\\b'],
      frases: ['who is the worst', 'who\'s the worst', 'who is the worst player', 'who\'s going to lose', 'who will lose'],
      respostas: [
        'I know the numbers, but I also have manners.',
        'I\'d say, but I\'m on the same table as everybody.',
        'Nobody is the worst. Some of us are just warming up.',
      ],
    },
    bonito: {
      titulo: 'The best looking',
      jeitos: ['\\bwho is (?:the )?(?:prettiest|cutest|most beautiful|most handsome|best looking|hottest|coolest|funniest)\\b', `^${SER} ${ALGUEM} (?:pretty|handsome|beautiful|cute|cool)\\b`],
      frases: ['who is the prettiest', 'who\'s the best looking', 'who\'s the coolest', 'am I pretty', 'am I handsome'],
      respostas: [
        'I can only hear you. And everybody here sounds gorgeous.',
        'Mirror, mirror... wait, wrong app.',
        'From down here on the table I mostly see chins.',
      ],
    },
    roubo: {
      titulo: 'Cheating',
      exemplos: ['is Beto cheating'],
      jeitos: [
        `\\b(?:is|are|am) (?:${ALGUEM}|you|someone|somebody|anyone|anybody) cheating\\b`, '\\bwho is cheating\\b', `^(?:${ALGUEM}|you|someone|somebody) (?:is|are) cheating\\b`, '\\byou (?:are (?:a )?cheater|cheated)\\b', `^(?:did|does|do) ${ALGUEM} cheat\\b`,
        '^(?:that|this) is cheating$',
      ],
      frases: ['is someone cheating', 'who is cheating', 'who\'s cheating', 'are you cheating', 'you are cheating', 'that is cheating', 'that\'s cheating'],
      respostas: [
        'I only add things up. Call the police for the rest.',
        'Serious accusation. Do we have that on video?',
        'I saw nothing, I know nothing, I\'m a scorecard.',
        'Hands where I can see them. Everybody.',
      ],
    },
    desistir: {
      titulo: 'Giving up',
      jeitos: [`\\b(?:can|should|may) ${ALGUEM} (?:give up|quit|resign|surrender)\\b`, `${COMECO}(?:i give up|i quit|i surrender|i am (?:giving up|done for))$`, '\\bis it too late to (?:quit|give up)\\b'],
      frases: ['can I give up', 'should I give up', 'can I quit', 'should I quit', 'I give up', 'I quit'],
      respostas: [
        '{nome}, request denied. Please keep rolling.',
        '{nome}, quitting isn\'t on this card. I checked.',
        '{nome}, think of the story you\'ll tell if this turns around.',
        '{nome}, nobody leaves until the dishes are done.',
      ],
    },
    demora: {
      titulo: 'Hurry up',
      exemplos: ['why is Beto taking so long'],
      jeitos: [
        `\\bwhy ${SER} (?:${ALGUEM}|this|it|you) (?:taking |so )*(?:long|forever|slow)\\b`, `\\bwhy (?:do|does) ${ALGUEM} (?:always )?take so long\\b`, '\\bwhat is taking so long\\b',
        '\\bwhen (?:does|will|is) (?:this|this game|the game|it) (?:end|over|going to end|be over)\\b', '\\bhow (?:much longer|long is this going to take)\\b',
      ],
      frases: ['why are they taking so long', 'what\'s taking so long', 'when does this end', 'when does this game end', 'how much longer'],
      respostas: [
        'I\'ve seen glaciers move faster.',
        'Art takes time. So does this, apparently.',
        'Roll first, think later. It works about as well.',
        'Somebody put the kettle on.',
      ],
    },
    dica: {
      titulo: 'Asking for a tip',
      jeitos: [
        `\\bwhat (?:should|would) (?:${ALGUEM}|you) (?:do|play|roll|keep)\\b`, '\\b(?:give me|any|got any|do you have any|i need) (?:a |some )?(?:tips?|advice|hints?|help)\\b', '\\bcan you help me\\b', '^help me$', '\\bwhat would you do\\b',
      ],
      frases: ['what should I do', 'what should I do now', 'what would you do', 'give me a tip', 'any tips', 'any advice', 'can you help me', 'help me'],
      respostas: [
        '{nome}, keep the good dice, roll the others. No charge for the tip.',
        '{nome}, go with your gut. Your gut can\'t do any worse.',
        '{nome}, whatever you do, do it with confidence.',
        '{nome}, tap the camera. I read dice better than I read minds.',
      ],
    },
    piada: {
      titulo: 'Tell me a joke',
      jeitos: ['\\b(?:tell|know|say|give)(?: (?:me|us|any))* (?:a )?(?:\\w+ )?(?:joke|jokes)\\b', '\\bsomething funny\\b', '\\bmake (?:me|us) laugh\\b'],
      frases: ['tell me a joke', 'tell us a joke', 'do you know any jokes', 'say something funny', 'make me laugh'],
      respostas: [
        'Why did the die stay home? It was feeling a little square.',
        'I had a joke about dice, but it\'s a gamble.',
        'What did one die say to the other? Don\'t be so edgy.',
        'I know one about zero points, but somebody here might take it personally.',
      ],
    },
    vida: {
      titulo: 'The meaning of life',
      jeitos: ['\\bmeaning of life\\b', '\\bhow are you\\b', '\\bhow is it going\\b', '\\bare you (?:ok|okay|happy|sad|tired|bored)\\b', '\\bwhat is up\\b'],
      frases: ['what\'s the meaning of life', 'what is the meaning of life', 'how are you', 'how are you doing', 'are you okay', 'are you bored', 'what\'s up'],
      respostas: [
        'I add, I announce, I wait. It\'s a good life.',
        'Forty-two. Sadly, there\'s no box for that.',
        'Couldn\'t be better. I\'m the only one here who never loses.',
        'A little dizzy from all the rolling, thanks for asking.',
      ],
    },
    identidade: {
      titulo: 'Who are you',
      jeitos: ['\\bwho are you\\b', '\\bwhat is your name\\b', '\\bare you (?:a )?(?:real|human|robot|person|machine|alive|single|smart|ai)\\b', '\\bwho made you\\b', '\\bhow old are you\\b'],
      frases: ['who are you', 'what\'s your name', 'are you a robot', 'are you real', 'are you human', 'who made you', 'how old are you'],
      respostas: [
        'I add, I remember, and I don\'t take sides.',
        'Just a humble piece of paper with big dreams.',
        'I\'m the one who never forgets what you scratched.',
      ],
    },
    amor: {
      titulo: 'Compliments and insults',
      jeitos: [
        '\\b(?:i love you|do you (?:love|like) (?:me|us)|i hate you|will you marry me)\\b', '^(?:hey |scorecard )*you are (?:\\w+ )?(?:great|awesome|amazing|the best|smart|funny|cool|dumb|stupid|annoying|useless|wrong|terrible|the worst)$', '^(?:thank you|thanks)(?: (?:scorecard|so much|a lot|very much))*$',
      ],
      frases: ['I love you', 'do you love me', 'do you like me', 'I hate you', 'you are awesome', 'you are funny', 'you are stupid', 'you are useless', 'thank you scorecard'],
      respostas: [
        'I feel the same way, and I\'ll keep it off the record.',
        'Flattery will get you nowhere. Not one point.',
        'You say that to all the scorecards.',
      ],
    },
    jogar: {
      titulo: 'Inviting me to play',
      jeitos: ['\\b(?:do|can) you (?:know how to )?play\\b', '\\b(?:do you )?want to play(?: with (?:me|us))?$'],
      frases: ['can you play', 'do you know how to play', 'do you want to play', 'do you want to play with us'],
      respostas: [
        'I\'d love to, but I have no hands for the dice.',
        'Better not. I do the math, so it would look bad if I won.',
      ],
    },
    ouvindo: {
      titulo: 'Anybody there?',
      jeitos: ['\\b(?:can|do) you hear (?:me|us)\\b', '\\bare you (?:there|listening|deaf|awake|sleeping|asleep)\\b', '\\b(?:is )?any(?:body|one) there\\b'],
      frases: ['can you hear me', 'are you there', 'are you listening', 'are you deaf', 'is anybody there'],
      respostas: [
        'Loud and clear. And I never record a word, so feel free to complain about me.',
        'I heard you. I was just being mysterious.',
        'Hello! Still here, quietly adding things up.',
      ],
    },
    // Pergunta que não está aqui, mas começa chamando o placar. Sem chamar, é conversa da mesa.
    qualquer: {
      titulo: 'Anything else',
      ajuda: 'For anything not on this list, start by calling the scorecard.',
      exemplos: ['scorecard, what\'s the capital of France', 'scorecard, why is the sky blue', 'scorecard, when is it going to rain'],
      jeitos: ['^(?:(?:hey|hi|hello|ok|okay|so|excuse me) )*scorecard (?=(?:\\w+ ){2})(?:.* )?(?:why|how|who|whose|what|which|when|where|do|does|did|is|are|can|could|will|would|should)\\b'],
      frases: ['scorecard', 'hey scorecard', 'scorecard why', 'scorecard how', 'scorecard who', 'scorecard what', 'scorecard when', 'scorecard are you'],
      respostas: [
        'Good question. Too bad I only know how to count points.',
        'That one isn\'t on the card.',
        'Let me think about it. I\'ll get back to you next game.',
        '{nome}, I was going to answer, but the dice are getting cold.',
      ],
    },
  });
})();
