// A small invented curriculum and lexicon. Track numbers follow SPEC.md Appendix A and B.
const concept = (id, kind, track) => ({ id, kind, track, title: id });

export const CONCEPTS = [
  concept('al-words', 'rule', 2),
  concept('expr-es', 'expression', 2),
  concept('word-no', 'word', 2),
  concept('ant-ente', 'rule', 3),
  concept('ly-mente', 'rule', 3),
  concept('expr-quiero', 'expression', 4),
  concept('expr-te-quiero', 'expression', 4),
  concept('inf-after-verb', 'rule', 4),
  concept('pron-on-infinitive', 'rule', 5),
  concept('word-yo', 'word', 5),
  concept('pres-o', 'rule', 6),
  concept('voy-a', 'rule', 7),
  concept('expr-quiere', 'expression', 8),
  concept('word-manana', 'word', 10),
  concept('pron-before-verb', 'rule', 11),
  concept('two-prons-before-verb', 'rule', 12),
  concept('pres-e-en', 'rule', 12),
  concept('word-vender', 'word', 12),
  concept('word-comer', 'word', 12),
  concept('word-como', 'word', 12),
  concept('expr-puedo', 'expression', 13),
  concept('word-querer', 'word', 14),
  concept('stem-e-ie', 'rule', 15),
  concept('two-prons-on-infinitive', 'rule', 25),
  concept('expr-para-mi', 'expression', 39),
];

const entry = (id, form, type, ...needs) => ({ id, form, type, lemma: id.split(':')[0], gloss: id, needs });

export const LEXICON = [
  entry('no:adv', 'no', 'adverb', ['word-no']),
  entry('ser:pres.3s', 'es', 'verb', ['expr-es']),
  entry('legal:adj', 'legal', 'adjective', ['al-words']),
  entry('constantemente:adv', 'constantemente', 'adverb', ['ant-ente', 'ly-mente']),
  entry('querer:pres.1s', 'quiero', 'verb', ['expr-quiero']),
  entry('querer:pres.3s', 'quiere', 'verb', ['expr-quiere'], ['word-querer', 'pres-e-en', 'stem-e-ie']),
  entry('te-quiero:expr', 'te quiero', 'expression', ['expr-te-quiero']),
  entry('ir-a:pres.1s', 'voy a', 'verb', ['voy-a']),
  entry('poder:pres.1s', 'puedo', 'verb', ['expr-puedo']),
  entry('vender:inf', 'vender', 'verb', ['word-vender']),
  entry('vender:pres.3s', 'vende', 'verb', ['word-vender', 'pres-e-en']),
  entry('vender:ger', 'vendiendo', 'verb', ['word-vender']),
  entry('comer:pres.1s', 'como', 'verb', ['word-comer', 'pres-o']),
  entry('como:conj', 'como', 'conjunction', ['word-como']),
  entry('mañana:adv', 'mañana', 'adverb', ['word-manana']),
  entry('para-mí:expr', 'para mí', 'expression', ['expr-para-mi']),
  entry('yo:subj', 'yo', 'subject-pronoun', ['word-yo']),
  entry('lo:obj', 'lo', 'object-pronoun', ['pron-on-infinitive']),
  entry('me:obj', 'me', 'object-pronoun', ['pron-on-infinitive']),
];
