import { describe, expect, it } from 'vitest';
import { createProfile, readProfile, uniqueName, validateProfile } from '../js/storage/profile.js';
import { fullProfile } from './fixtures/storage.js';

describe('createProfile', () => {
  it('makes a valid, empty profile', () => {
    const profile = createProfile({ id: 'p1', name: '  Ana ', finishedTrack: 5, today: '2027-01-10' });
    expect(validateProfile(profile)).toEqual([]);
    expect(profile).toMatchObject({ name: 'Ana', finishedTrack: 5, createdAt: '2027-01-10', answers: [] });
  });

  it('gives each profile its own data', () => {
    const options = { id: 'p1', name: 'Ana', finishedTrack: 5, today: '2027-01-10' };
    const first = createProfile(options);
    first.words.course.x = {};
    first.settings.sessionLength = 99;
    expect(createProfile(options)).toMatchObject({ words: { course: {} }, settings: { sessionLength: 15 } });
  });
});

it.each([
  ['Ana', [], 'Ana'],
  ['Ana', ['Ana'], 'Ana (2)'],
  ['Ana', ['Ana', 'Ana (2)'], 'Ana (3)'],
  ['ana', ['Ana'], 'ana (2)'],
  ['a'.repeat(60), ['a'.repeat(60)], `${'a'.repeat(56)} (2)`],
])('names %j among %j as %j', (name, taken, expected) => expect(uniqueName(name, taken)).toBe(expected));

describe('validateProfile', () => {
  it('accepts every kind of stored data', () => expect(validateProfile(fullProfile())).toEqual([]));

  it.each([
    ['nothing', () => null, /not a profile/],
    ['a list', () => [], /not a profile/],
    ['no id', (p) => { p.id = ''; }, /id/],
    ['no name', (p) => { p.name = ' '; }, /name/],
    ['a very long name', (p) => { p.name = 'a'.repeat(61); }, /name/],
    ['a date that does not exist', (p) => { p.createdAt = '2027-02-30'; }, /createdAt/],
    ['a bad export date', (p) => { p.lastExportAt = 'yesterday'; }, /lastExportAt/],
    ['a track past the end', (p) => { p.finishedTrack = 91; }, /finishedTrack/],
    ['a track stored as text', (p) => { p.finishedTrack = '14'; }, /finishedTrack/],
    ['missing settings', (p) => { delete p.settings; }, /settings/],
    ['an empty session', (p) => { p.settings.sessionLength = 0; }, /settings/],
    ['a step off the ladder', (p) => { p.concepts['expr-puedo'].step = 7; }, /concepts.*expr-puedo/],
    ['a bad due date', (p) => { p.concepts['expr-puedo'].due = null; }, /concepts.*expr-puedo/],
    ['concepts as a list', (p) => { p.concepts = []; }, /concepts/],
    ['missing words', (p) => { delete p.words; }, /words/],
    ['a bad course word', (p) => { p.words.course['mañana:adv'].seen = -1; }, /words.course.*mañana/],
    ['a bad own word', (p) => { p.words.own['own-1'].spanish = ''; }, /words.own.*own-1/],
    ['a bad card', (p) => { p.words.cards['own-1'].step = 0; }, /words.cards.*own-1/],
    ['answers that are not a list', (p) => { p.answers = {}; }, /answers/],
    ['an unknown grade', (p) => { p.answers[0][3] = 5; }, /answers.*row 1/],
    ['an unknown flag', (p) => { p.answers[1][4] = 16; }, /answers.*row 2/],
    ['a short row', (p) => { p.answers[0].pop(); }, /answers.*row 1/],
    ['missing base', (p) => { delete p.base; }, /base/],
    ['bad totals', (p) => { p.base.totals['expr-puedo'] = [1, 2]; }, /base.totals.*expr-puedo/],
    ['a name that could change how objects work', (p) => { p.concepts = JSON.parse('{"__proto__": {}}'); }, /concepts/],
  ])('reports %s', (_name, change, message) => {
    const profile = fullProfile();
    const replaced = change(profile);
    expect(validateProfile(replaced === undefined ? profile : replaced).join('\n')).toMatch(message);
  });
});

describe('readProfile', () => {
  it('returns a current profile unchanged', () => {
    expect(readProfile(fullProfile())).toEqual({ status: 'ok', profile: fullProfile() });
  });

  it('refuses data from a newer app', () => {
    expect(readProfile({ ...fullProfile(), schemaVersion: 2 }).status).toBe('newer');
  });

  it.each([['text'], [null], [{ ...fullProfile(), schemaVersion: undefined }], [{ ...fullProfile(), answers: 3 }]])(
    'calls %j unreadable and says why', (value) => {
      const result = readProfile(value);
      expect(result.status).toBe('unreadable');
      expect(result.reason).toBeTruthy();
    },
  );

  it('upgrades step by step, on a copy', () => {
    const old = fullProfile();
    delete old.lastExportAt;
    const upgrades = [(p) => ({ ...p, step: 'one' }), (p) => ({ ...p, step: `${p.step}, two`, lastExportAt: null })];
    const result = readProfile(old, upgrades);
    expect(result).toMatchObject({ status: 'ok', profile: { schemaVersion: 3, step: 'one, two' } });
    expect(old).not.toHaveProperty('step');
    expect(old.schemaVersion).toBe(1);
  });

  it('refuses an upgrade that fails or gives a bad result', () => {
    expect(readProfile(fullProfile(), [() => { throw new Error('bug'); }]).status).toBe('unreadable');
    expect(readProfile(fullProfile(), [(p) => ({ ...p, name: '' })]).status).toBe('unreadable');
  });
});
