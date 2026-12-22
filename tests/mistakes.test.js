import { describe, expect, it } from 'vitest';
import { indexById } from '../js/core/curriculum.js';
import { findMistakeProblems, mistakesFor, prepareMistakes } from '../js/core/mistakes.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const content = { concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON) };
/** Invented: "voy a" without its "a". Track 12, from "vender". */
const mistake = (changes = {}) => ({
  id: 'mis-1', concept: 'voy-a', prompt: "I'm going to sell.",
  right: { es: 'Voy a vender.', words: ['ir-a:pres.1s', 'vender:inf'], concepts: ['inf-after-verb'] },
  wrong: 'Voy vender.', why: 'It needs a.', review: { status: 'checked' }, ...changes,
});
const answer = (es) => ({ answers: [{ es }] });

describe('findMistakeProblems', () => {
  const problemsOf = (changes, exercises = []) => findMistakeProblems([mistake(changes)], content, exercises).join('\n');

  it('accepts a valid mistake', () => expect(problemsOf({})).toBe(''));

  it.each([
    ['a right version the checker refuses', { right: { ...mistake().right, words: ['ir-a:pres.1s'] } }, /mis-1.*text-mismatch/],
    ['a concept the right version does not use', { concept: 'al-words' }, /mis-1.*al-words/],
    ['a missing right version', { right: undefined }, /mis-1/],
    ['a missing wrong version', { wrong: ' ' }, /mis-1.*wrong is missing/],
    ['a missing explanation', { why: undefined }, /mis-1.*why is missing/],
    ['a wrong version that is the right one', { wrong: 'voy a vender' }, /mis-1.*accepted answer/],
    ['an unknown extra concept', { alsoNeeds: ['nope'] }, /mis-1.*nope/],
  ])('reports %s', (_name, changes, message) => expect(problemsOf(changes)).toMatch(message));

  it('reports a wrong version that an exercise accepts', () => {
    expect(problemsOf({}, [answer('¡Voy vender!')])).toMatch(/mis-1.*accepted answer/);
  });

  it('reports repeated ids', () => {
    expect(findMistakeProblems([mistake(), mistake()], content, []).join('\n')).toMatch(/"mis-1" appears more than once/);
  });
});

describe('mistakesFor', () => {
  const find = (mistakes, options = {}) => mistakesFor('voy-a', {
    mistakes: prepareMistakes(mistakes, content), finishedTrack: 14, current: answer('Otra.'), upcoming: [], ...options,
  }).map(({ id }) => id);

  it('gives only those for the concept', () => {
    expect(find([mistake(), mistake({ id: 'mis-2', concept: 'word-vender' })])).toEqual(['mis-1']);
  });

  it('works out the track, and waits until the learner reaches it', () => {
    expect(find([mistake()], { finishedTrack: 11 })).toEqual([]);
    expect(find([mistake()], { finishedTrack: 12 })).toEqual(['mis-1']);
  });

  it('also waits for anything the wrong version or explanation relies on', () => {
    const later = [mistake({ alsoNeeds: ['expr-puedo'] })];
    expect(find(later, { finishedTrack: 12 })).toEqual([]);
    expect(find(later, { finishedTrack: 13 })).toEqual(['mis-1']);
  });

  it('leaves out drafts and any the checker refuses', () => {
    expect(find([mistake({ review: { status: 'draft' } }), mistake({ right: { ...mistake().right, words: ['nope:inf'] } })])).toEqual([]);
  });

  it('puts mistakes about the current sentence first, and shows at most three', () => {
    const other = { es: 'Voy a vender mañana.', words: ['ir-a:pres.1s', 'vender:inf', 'mañana:adv'], concepts: ['inf-after-verb'] };
    const several = ['a', 'b', 'c'].map((id) => mistake({ id }));
    expect(find([...several, mistake({ id: 'here', right: other })], { current: answer('Voy a vender mañana.') })).toEqual(['here', 'a', 'b']);
  });

  it('never gives away a sentence still to come', () => {
    expect(find([mistake()], { upcoming: [answer('voy a vender')] })).toEqual([]);
  });
});
