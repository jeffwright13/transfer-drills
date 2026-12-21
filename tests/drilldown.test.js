import { describe, expect, it } from 'vitest';
import { indexById } from '../js/core/curriculum.js';
import { describeWord, examplesOfConcept, examplesOfWord, splitAnswer } from '../js/core/drilldown.js';
import { createCatalog } from '../js/core/session.js';
import { loadContent } from '../scripts/check-content.js';

const raw = loadContent('data');
const content = { concepts: indexById(raw.concepts), lexicon: indexById(raw.lexicon) };
const exercises = Object.values(raw.exercises).flat();
const catalogAt = (track) => createCatalog(exercises, content, track);
const answerStarting = (text) => exercises.flatMap(({ answers }) => answers).find(({ es }) => es.startsWith(text));
const ids = (examples) => examples.map(({ id }) => id);

describe('splitAnswer', () => {
  it('pairs each word with its entry, keeping punctuation apart', () => {
    expect(splitAnswer(answerStarting('¿Por qué no nos'), content.lexicon)).toEqual([
      { before: '¿', text: 'Por qué', after: '', word: 'por-qué:question' },
      { before: '', text: 'no', after: '', word: 'no:adv' },
      { before: '', text: 'nos', after: '', word: 'nos:obj' },
      { before: '', text: 'visitas', after: '?', word: 'visitar:pres.2s' },
    ]);
  });

  it('loses nothing in any real answer', () => {
    for (const answer of exercises.flatMap(({ answers }) => answers)) {
      const pieces = splitAnswer(answer, content.lexicon);
      expect(pieces.map(({ before, text, after }) => before + text + after).join(' ')).toBe(answer.es);
      expect(pieces.map(({ word }) => word)).toEqual(answer.words);
    }
  });
});

describe('describeWord', () => {
  const describeAt = (word, track) => describeWord(word, content, track);

  it('gives the meaning, form, dictionary form and concepts', () => {
    const { parts, concepts } = describeAt('invitar:pres.3p', 14);
    expect(parts).toEqual([{ form: 'invitan', gloss: 'they invite; you (plural) invite', lemma: 'invitar', kind: 'verb, "they" or plural "you"' }]);
    expect(concepts.map(({ id }) => id)).toEqual(['ation-ar', 'pres-a']);
  });

  it('explains each piece of a word with a pronoun attached, and the attaching', () => {
    const { parts, concepts } = describeAt('vender:inf+lo:obj', 14);
    expect(parts.map(({ form }) => form)).toEqual(['vender', 'lo']);
    expect(parts[0]).toMatchObject({ lemma: null, kind: 'verb, "to" form' });
    expect(parts[1].kind).toBe('object pronoun');
    expect(concepts.map(({ id }) => id)).toEqual(['word-vender', 'word-lo', 'pron-on-infinitive']);
  });

  it('explains a word by its rule once taught, and not before', () => {
    expect(describeAt('intentar:pres.1s', 9).concepts.map(({ id }) => id)).toEqual(['expr-intento']);
    expect(describeAt('intentar:pres.1s', 10).concepts.map(({ id }) => id)).toEqual(['word-intentar', 'pres-o']);
  });

  it('never shows a concept past the finished track', () => {
    for (let track = 1; track <= 14; track += 1) {
      for (const { answers } of catalogAt(track).items.values()) {
        for (const word of answers.flatMap(({ words }) => words)) {
          const { concepts } = describeAt(word, track);
          expect(concepts.length).toBeGreaterThan(0);
          concepts.forEach((concept) => expect(concept.track).toBeLessThanOrEqual(track));
        }
      }
    }
  });
});

describe('examples', () => {
  const find = (word, track = 14, hidden = []) => examplesOfWord(word, { catalog: catalogAt(track), lexicon: content.lexicon, hidden });

  it('lists the same form first, then other forms of the word', () => {
    const examples = find('vender:pres.3p');
    expect(examples.map(({ es }) => es)).toEqual(['¿Por qué venden la casa?', 'Lo vende, pero no quiero comprarlo.']);
    expect(examples[0].en).toBeTruthy();
  });

  it('shows the version of the sentence that has the word', () => {
    const [example] = find('más-tarde:adv');
    expect(example.es).toContain('más tarde');
  });

  it('leaves out hidden sentences and later tracks, and stops at three', () => {
    const all = find('no:adv');
    expect(all).toHaveLength(3);
    expect(ids(find('no:adv', 14, ids(all))).some((id) => ids(all).includes(id))).toBe(false);
    const allowed = catalogAt(7).items;
    expect(find('no:adv', 7).every(({ id }) => allowed.has(id))).toBe(true);
  });

  it('finds sentences that use a concept in any way', () => {
    const using = (conceptId, hidden = []) => examplesOfConcept(conceptId, { catalog: catalogAt(14), lexicon: content.lexicon, hidden });
    expect(using('pron-before-verb')).toHaveLength(3);
    expect(using('word-firmar').map(({ es }) => es)).toEqual(['voy a firmar', 'lo firmo']);
    expect(ids(using('word-firmar', ['ex-0007']))).toEqual(['ex-0013']);
  });
});
