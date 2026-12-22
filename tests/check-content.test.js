import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkExercise } from '../js/core/checker.js';
import { indexById } from '../js/core/curriculum.js';
import { entryTrack } from '../js/core/lexicon.js';
import { findContentProblems, loadContent, main } from '../scripts/check-content.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const legal = {
  id: 'ex-1', size: 'phrase', prompt: "It's legal.",
  answers: [{ es: 'Es legal.', words: ['ser:pres.3s', 'legal:adj'], concepts: [] }],
  focus: 'al-words', steps: [{ es: 'legal', en: 'legal', concept: 'al-words' }],
  review: { status: 'checked' },
};
const mistake = {
  id: 'mis-1', concept: 'expr-es', prompt: "It's legal.", right: legal.answers[0], wrong: 'Lo es legal.',
  why: 'No word for "it".', review: { status: 'checked' },
};
const reviewed = (review) => ({ exercises: { 'a.json': [{ ...legal, review }] } });
const content = (changes = {}) => ({
  concepts: CONCEPTS, lexicon: LEXICON, aliases: {},
  version: { contentVersion: 1, exerciseFiles: ['a.json'] },
  exercises: { 'a.json': [legal] },
  mistakes: [mistake],
  ...changes,
});

describe('findContentProblems', () => {
  it('accepts valid content', () => {
    expect(findContentProblems(content())).toEqual([]);
    const approved = { status: 'approved', by: 'reviewer-1', date: '2027-01-15' };
    expect(findContentProblems(content(reviewed(approved)))).toEqual([]);
  });

  it.each([
    ['a bad concept', { concepts: [...CONCEPTS, CONCEPTS[0]] }, /more than once/],
    ['a bad word', { lexicon: [...LEXICON, LEXICON[0]] }, /more than once/],
    ['a listed file that does not exist', { version: { contentVersion: 1, exerciseFiles: ['a.json', 'b.json'] } }, /"b.json" is listed/],
    ['a file that is not listed', { version: { contentVersion: 1, exerciseFiles: [] } }, /"a.json" is not listed/],
    ['a bad content version', { version: { contentVersion: '1', exerciseFiles: ['a.json'] } }, /contentVersion/],
    ['a missing exercise file list', { version: { contentVersion: 1 } }, /exerciseFiles must be a list/],
    ['an alias to an unknown concept', { aliases: { old: ['nope'] } }, /alias "old"/],
    ['an alias for an id still in use', { aliases: { 'al-words': ['ant-ente'] } }, /still in use/],
    ['an alias that is not a list', { aliases: { old: 'al-words' } }, /alias "old"/],
    ['a repeated exercise id', { exercises: { 'a.json': [legal, legal] } }, /"ex-1" appears more than once/],
    ['a missing review', reviewed(undefined), /ex-1.*review status/],
    ['an unknown review status', reviewed({ status: 'good' }), /ex-1.*review status/],
    ['approval without a name', reviewed({ status: 'approved', date: '2027-01-15' }), /ex-1.*who approved/],
    ['approval without a date', reviewed({ status: 'approved', by: 'reviewer-1' }), /ex-1.*who approved/],
    ['an exercise the checker refuses', { exercises: { 'a.json': [{ ...legal, focus: 'voy-a' }] } }, /ex-1.*voy-a/],
    ['a mistake with a problem', { mistakes: [{ ...mistake, wrong: 'es legal' }] }, /mis-1.*accepted answer/],
    ['a mistake without a review', { mistakes: [{ ...mistake, review: undefined }] }, /mis-1.*review status/],
  ])('reports %s', (_name, changes, message) => {
    expect(findContentProblems(content(changes)).join('\n')).toMatch(message);
  });
});

describe('main', () => {
  let folder;
  let output;
  const log = (line) => output.push(line);
  const write = (name, value) => writeFileSync(join(folder, name), JSON.stringify(value));

  beforeEach(() => {
    output = [];
    folder = mkdtempSync(join(tmpdir(), 'content-test-'));
    mkdirSync(join(folder, 'exercises'));
    write('concepts.json', CONCEPTS);
    write('lexicon.json', LEXICON);
    write('aliases.json', {});
    write('version.json', { contentVersion: 1, exerciseFiles: ['a.json'] });
    write('exercises/a.json', [legal]);
    write('mistakes.json', [mistake]);
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('reports success and what still needs confirming', () => {
    expect(main(folder, log)).toBe(0);
    expect(output.join('\n')).toContain('0 of 1 exercises approved');
    expect(output.join('\n')).toContain('0 of 1 common mistakes approved');
    expect(output.join('\n')).toMatch(new RegExp(`${CONCEPTS.length} of ${CONCEPTS.length} concepts not yet confirmed`));
  });

  it('works before any exercises exist', () => {
    rmSync(join(folder, 'exercises'), { recursive: true });
    write('version.json', { contentVersion: 1, exerciseFiles: [] });
    expect(main(folder, log)).toBe(0);
  });

  it('fails and lists the problems', () => {
    write('exercises/a.json', [{ ...legal, focus: 'voy-a' }]);
    expect(main(folder, log)).toBe(1);
    expect(output.join('\n')).toContain('voy-a');
  });
});

describe('the real content in data/', () => {
  const real = loadContent('data');
  const concepts = indexById(real.concepts);
  const lexicon = indexById(real.lexicon);
  const trackOf = (id) => entryTrack(lexicon.get(id), concepts);

  it('has no problems', () => expect(findContentProblems(real)).toEqual([]));

  it('has at least one common mistake for every focus concept', () => {
    const covered = new Set(real.mistakes.map(({ concept }) => concept));
    const focuses = new Set(Object.values(real.exercises).flat().map(({ focus }) => focus));
    expect([...focuses].filter((id) => !covered.has(id))).toEqual([]);
  });

  it('has no aliases, because nothing applies them to saved profiles yet (SPEC.md §3.1)', () => {
    expect(real.aliases).toEqual({});
  });

  it.each([
    ['intentar:pres.1s', 6], ['cancelar:pres.1s', 10], ['querer:pres.3s', 8], ['tener:pres.1s', 10],
    ['hablar:pres.2s', 11], ['vender:pres.3s', 12], ['vender:pres.2s', 13], ['poder:pres.1s', 13],
    ['tener-que:pres.1s', 14], ['ver:inf', 7], ['general:adj', 3], ['habitual:adj', 6], ['horrible:adj', 6],
  ])('unlocks %s at track %i', (id, track) => expect(trackOf(id)).toBe(track));

  it('puts the SPEC.md §3.3 example at track 13', () => {
    const example = {
      id: 'ex-0413', size: 'sentence', prompt: "I can't sell it tomorrow.", focus: 'expr-puedo',
      answers: [
        { es: 'No puedo venderlo mañana.', words: ['no:adv', 'poder:pres.1s', 'vender:inf+lo:obj', 'mañana:adv'],
          concepts: ['inf-after-verb', 'pron-on-infinitive'] },
        { es: 'No lo puedo vender mañana.', words: ['no:adv', 'lo:obj', 'poder:pres.1s', 'vender:inf', 'mañana:adv'],
          concepts: ['inf-after-verb', 'pron-before-verb'] },
      ],
      steps: [{ es: 'No puedo', en: "I can't", concept: 'expr-puedo' }],
    };
    expect(checkExercise(example, { concepts, lexicon })).toMatchObject({ answerTracks: [13, 13], problems: [] });
  });

  it('leaves out "I" forms whose spelling changes before that is taught', () => {
    const forms = real.lexicon.map((entry) => entry.form);
    for (const wrong of ['continuo', 'situo', 'mostro', 'demostro', 'sabo', 'salo', 'teno', 'haco']) {
      expect(forms).not.toContain(wrong);
    }
  });

  it('marks question words so an infinitive can follow them', () => {
    expect(lexicon.get('por-qué:question').type).toBe('question');
  });
});
