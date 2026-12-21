import { describe, expect, it } from 'vitest';
import { checkExercise } from '../js/core/checker.js';
import { indexById } from '../js/core/curriculum.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const content = { concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON) };
const check = (exercise) => checkExercise(exercise, content);
const codes = (result) => result.problems.map((problem) => problem.code);

/** A one-answer exercise with a single step covering the whole answer. */
const exercise = (es, words, focus, concepts = []) => ({
  id: 'ex-test',
  size: 'sentence',
  prompt: 'A prompt.',
  answers: [{ es, words, concepts }],
  focus,
  steps: [{ es, en: 'a step', concept: focus }],
});

// The example in SPEC.md §3.3.
const specExample = () => ({
  id: 'ex-0413',
  size: 'sentence',
  prompt: "I can't sell it tomorrow.",
  cues: ['it = a masculine thing'],
  answers: [
    { es: 'No puedo venderlo mañana.',
      words: ['no:adv', 'poder:pres.1s', 'vender:inf+lo:obj', 'mañana:adv'],
      concepts: ['inf-after-verb', 'pron-on-infinitive'] },
    { es: 'No lo puedo vender mañana.',
      words: ['no:adv', 'lo:obj', 'poder:pres.1s', 'vender:inf', 'mañana:adv'],
      concepts: ['inf-after-verb', 'pron-before-verb'] },
  ],
  focus: 'expr-puedo',
  steps: [
    { es: 'No puedo', en: "I can't", concept: 'expr-puedo' },
    { es: 'venderlo', en: 'sell it', concept: 'pron-on-infinitive' },
    { es: 'mañana', en: 'tomorrow', concept: 'word-manana' },
  ],
});

describe('tracks', () => {
  it('puts the spec example at track 13', () => {
    expect(check(specExample())).toMatchObject({ track: 13, answerTracks: [13, 13], problems: [] });
  });

  it('refuses the original spec sample before track 39', () => {
    const sample = exercise('¿Es constantemente legal para mí?',
      ['ser:pres.3s', 'constantemente:adv', 'legal:adj', 'para-mí:expr'], 'ly-mente', ['question']);
    expect(check(sample)).toMatchObject({ track: 39, problems: [] });
  });

  it('gives an alternative its own, later track without moving the main answer', () => {
    const both = exercise('Voy a venderlo.', ['ir-a:pres.1s', 'vender:inf+lo:obj'], 'voy-a',
      ['inf-after-verb', 'pron-on-infinitive']);
    both.answers.push({ es: 'Lo quiero vender para mí.',
      words: ['lo:obj', 'querer:pres.1s', 'vender:inf', 'para-mí:expr'],
      concepts: ['inf-after-verb', 'pron-before-verb'] });
    expect(check(both)).toMatchObject({ track: 12, answerTracks: [12, 39], problems: [] });
  });

  it('uses the earliest route for a word, unless the focus is a later rule', () => {
    const words = ['querer:pres.3s'];
    expect(check(exercise('Quiere.', words, 'expr-quiere')).track).toBe(8);
    expect(check(exercise('Quiere.', words, 'stem-e-ie'))).toMatchObject({ track: 15, problems: [] });
  });

  it('counts the concepts of the steps', () => {
    const quiere = exercise('Quiere.', ['querer:pres.3s'], 'expr-quiere');
    quiere.steps.push({ es: 'Quiere', en: 'wants', concept: 'stem-e-ie' });
    expect(check(quiere).track).toBe(15);
  });

  it('does not treat a rule form as an expression: "vende" waits for its ending', () => {
    expect(check(exercise('Vende.', ['vender:pres.3s'], 'pres-e-en')).track).toBe(12);
  });
});

describe('deliberate mistakes', () => {
  /** Apply one change to the valid spec example. */
  const broken = (change) => {
    const copy = specExample();
    change(copy);
    return check(copy);
  };

  it.each([
    ['a word missing from the lexicon', (e) => { e.answers[0].words[0] = 'nunca:adv'; }, 'unknown-word'],
    ['an attached pronoun missing from the lexicon', (e) => { e.answers[0].words[2] = 'vender:inf+nos:obj'; }, 'unknown-word'],
    ['a missing word annotation', (e) => { e.answers[0].words.pop(); }, 'text-mismatch'],
    ['an annotation for a different word', (e) => { e.answers[0].words[3] = 'legal:adj'; }, 'text-mismatch'],
    ['a missing accent in the text', (e) => { e.answers[0].es = 'No puedo venderlo manana.'; }, 'text-mismatch'],
    ['an unknown concept on an answer', (e) => { e.answers[1].concepts.push('nope'); }, 'unknown-concept'],
    ['an unknown focus', (e) => { e.focus = 'nope'; }, 'unknown-concept'],
    ['an unknown concept on a step', (e) => { e.steps[1].concept = 'nope'; }, 'unknown-concept'],
    ['a construction left off the list', (e) => { e.answers[0].concepts = ['inf-after-verb']; }, 'construction-not-listed'],
    ['a construction left off a second answer', (e) => { e.answers[1].concepts = ['inf-after-verb']; }, 'construction-not-listed'],
    ['a listed construction that is not there', (e) => { e.answers[0].concepts.push('pron-before-verb'); }, 'construction-not-present'],
    ['a step that is not in the main answer', (e) => { e.steps[1].es = 'lo puedo'; }, 'step-not-in-answer'],
    ['a step that is only part of a word', (e) => { e.steps[1].es = 'vender'; }, 'step-not-in-answer'],
    ['an empty step', (e) => { e.steps[1].es = '…'; }, 'step-not-in-answer'],
    ['a step concept the answer does not use', (e) => { e.steps[2].concept = 'voy-a'; }, 'concept-not-used'],
    ['a focus the answer does not use', (e) => { e.focus = 'voy-a'; }, 'concept-not-used'],
    ['no step for the focus', (e) => { e.steps.shift(); }, 'focus-has-no-step'],
  ])('catches %s', (_name, change, code) => {
    expect(codes(broken(change))).toContain(code);
  });

  it('says which answer is wrong', () => {
    const { problems } = broken((e) => { e.answers[1].concepts = ['inf-after-verb']; });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ answer: 1 });
    expect(problems[0].message).toContain('pron-before-verb');
  });

  it('gives no track when a word or concept is unknown', () => {
    expect(broken((e) => { e.answers[0].words[0] = 'nunca:adv'; })).toMatchObject({ track: null, answerTracks: [null, 13] });
    expect(broken((e) => { e.focus = 'nope'; }).track).toBeNull();
  });

  it('catches a wrong meaning when it removes the focus, and always lists it for review', () => {
    const right = check(exercise('Como mañana.', ['comer:pres.1s', 'mañana:adv'], 'pres-o'));
    expect(right.problems).toEqual([]);
    expect(right.ambiguous).toEqual([{ answer: 0, used: 'comer:pres.1s', others: ['como:conj'] }]);
    const wrong = check(exercise('Como mañana.', ['como:conj', 'mañana:adv'], 'pres-o'));
    expect(codes(wrong)).toContain('concept-not-used');
  });
});

describe('pronouns', () => {
  it('puts two attached pronouns at track 25', () => {
    const words = ['querer:pres.1s', 'vender:inf+me:obj+lo:obj'];
    const listed = ['inf-after-verb', 'pron-on-infinitive', 'two-prons-on-infinitive'];
    expect(check(exercise('Quiero vendérmelo.', words, 'expr-quiero', listed))).toMatchObject({ track: 25, problems: [] });
    expect(codes(check(exercise('Quiero vendérmelo.', words, 'expr-quiero', listed.slice(0, 2)))))
      .toEqual(['construction-not-listed']);
  });

  it('recognizes two pronouns before a verb', () => {
    const words = ['me:obj', 'lo:obj', 'vender:pres.3s'];
    const listed = ['pron-before-verb', 'two-prons-before-verb'];
    expect(check(exercise('Me lo vende.', words, 'pres-e-en', listed))).toMatchObject({ track: 12, problems: [] });
    expect(codes(check(exercise('Me lo vende.', words, 'pres-e-en', ['pron-before-verb']))))
      .toEqual(['construction-not-listed']);
  });

  it.each([
    ['a gerund', 'Vendiéndolo.', ['vender:ger+lo:obj'], 'word-vender'],
    ['a conjugated verb', 'Puedolo.', ['poder:pres.1s+lo:obj'], 'expr-puedo'],
    ['something that is not a verb', 'Legallo.', ['legal:adj+lo:obj'], 'al-words'],
    ['an infinitive, three at once', 'Vendérmelolo.', ['vender:inf+me:obj+lo:obj+lo:obj'], 'word-vender'],
  ])('refuses pronouns attached to %s', (_name, es, words, focus) => {
    expect(codes(check(exercise(es, words, focus)))).toContain('bad-attachment');
  });

  it('refuses attaching a word that is not a pronoun', () => {
    expect(codes(check(exercise('Venderlegal.', ['vender:inf+legal:adj'], 'word-vender')))).toContain('bad-attachment');
  });

  it.each([
    ['an infinitive', 'Lo vender.', ['lo:obj', 'vender:inf'], 'word-vender'],
    ['a word that is not a verb', 'Lo no puedo.', ['lo:obj', 'no:adv', 'poder:pres.1s'], 'expr-puedo'],
    ['nothing', 'Puedo lo.', ['poder:pres.1s', 'lo:obj'], 'expr-puedo'],
  ])('refuses a separate pronoun before %s', (_name, es, words, focus) => {
    expect(codes(check(exercise(es, words, focus)))).toContain('misplaced-pronoun');
  });
});

describe('several separate pronouns', () => {
  it('refuses three before a verb', () => {
    const words = ['me:obj', 'lo:obj', 'lo:obj', 'vender:pres.3s'];
    expect(codes(check(exercise('Me lo lo vende.', words, 'pres-e-en', ['pron-before-verb', 'two-prons-before-verb']))))
      .toContain('misplaced-pronoun');
  });

  it('reports two before an infinitive once, without asking for a construction that is not there', () => {
    expect(codes(check(exercise('Me lo vender.', ['me:obj', 'lo:obj', 'vender:inf'], 'word-vender'))))
      .toEqual(['misplaced-pronoun']);
  });
});

it('lists attached pronouns whose spelling has another meaning', () => {
  const result = check(exercise('Venderla.', ['vender:inf+la:obj'], 'word-vender', ['pron-on-infinitive']));
  expect(result).toMatchObject({ problems: [], ambiguous: [{ answer: 0, used: 'la:obj', others: ['la:art'] }] });
});

it('recognizes a question, so "¿Es legal?" waits until questions are taught', () => {
  const words = ['ser:pres.3s', 'legal:adj'];
  expect(check(exercise('Es legal.', words, 'al-words')).track).toBe(2);
  expect(check(exercise('¿Es legal?', words, 'al-words', ['question']))).toMatchObject({ track: 8, problems: [] });
  expect(codes(check(exercise('¿Es legal?', words, 'al-words')))).toEqual(['construction-not-listed']);
});

describe('infinitives', () => {
  it.each([
    ['an adverb', 'Quiero mañana vender.', 'mañana:adv'],
    ['a subject pronoun', 'Quiero yo vender.', 'yo:subj'],
  ])('looks past %s between the verbs', (_name, es, between) => {
    expect(codes(check(exercise(es, ['querer:pres.1s', between, 'vender:inf'], 'expr-quiero'))))
      .toEqual(['construction-not-listed']);
  });

  it('allows an infinitive with no verb before it', () => {
    expect(check(exercise('Vender mañana.', ['vender:inf', 'mañana:adv'], 'word-vender')).problems).toEqual([]);
  });

  it('refuses hiding grammar in a complete expression: "te quiero" + "vender"', () => {
    expect(codes(check(exercise('Te quiero vender.', ['te-quiero:expr', 'vender:inf'], 'expr-te-quiero'))))
      .toEqual(['expression-extended']);
  });
});

describe('malformed exercises', () => {
  it.each([
    ['nothing at all', () => null],
    ['no answers', (e) => ({ ...e, answers: [] })],
    ['an answer without words', (e) => ({ ...e, answers: [{ es: 'No.', concepts: [] }] })],
    ['an answer without concepts', (e) => ({ ...e, answers: [{ es: 'No.', words: ['no:adv'] }] })],
    ['a word that is not text', (e) => ({ ...e, answers: [{ es: 'No.', words: [7], concepts: [] }] })],
    ['no prompt', (e) => ({ ...e, prompt: ' ' })],
    ['an unknown size', (e) => ({ ...e, size: 'paragraph' })],
    ['no steps', (e) => ({ ...e, steps: undefined })],
    ['a step without English', (e) => ({ ...e, steps: [{ es: 'No', concept: 'word-no' }] })],
    ['no focus', (e) => ({ ...e, focus: undefined })],
  ])('reports %s instead of crashing', (_name, change) => {
    const result = check(change(specExample()));
    expect(codes(result)).toEqual(['malformed']);
    expect(result.track).toBeNull();
  });
});
