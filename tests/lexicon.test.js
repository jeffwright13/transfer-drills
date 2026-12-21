import { describe, expect, it } from 'vitest';
import { indexById } from '../js/core/curriculum.js';
import { attachPronouns, entryTrack, parseWord, validateLexicon } from '../js/core/lexicon.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const concepts = indexById(CONCEPTS);
const byId = indexById(LEXICON);

it('separates a word from its attached pronouns', () => {
  expect(parseWord('vender:inf+me:obj+lo:obj')).toEqual({ id: 'vender:inf', attached: ['me:obj', 'lo:obj'] });
  expect(parseWord('no:adv')).toEqual({ id: 'no:adv', attached: [] });
});

describe('attachPronouns', () => {
  it.each([
    ['vender', [], 'vender'],
    ['vender', ['lo'], 'venderlo'],
    ['vender', ['me', 'lo'], 'vendérmelo'],
    ['preparar', ['te', 'la'], 'preparártela'],
    ['decir', ['me', 'lo'], 'decírmelo'],
    ['oír', ['lo'], 'oírlo'],
    ['oír', ['me', 'lo'], 'oírmelo'],
  ])('%s + %j = %s', (infinitive, pronouns, expected) => {
    expect(attachPronouns(infinitive, pronouns)).toBe(expected);
  });
});

describe('entryTrack', () => {
  it('uses the latest concept in a route', () => {
    expect(entryTrack(byId.get('constantemente:adv'), concepts)).toBe(3);
    expect(entryTrack(byId.get('vender:pres.3s'), concepts)).toBe(12);
  });
  it('uses the earliest of several routes', () => {
    expect(entryTrack(byId.get('querer:pres.3s'), concepts)).toBe(8);
  });
  it('returns null when any route has an unknown concept', () => {
    expect(entryTrack({ needs: [['expr-es'], ['nope']] }, concepts)).toBeNull();
  });
});

describe('validateLexicon', () => {
  const good = byId.get('legal:adj');
  it('accepts valid entries', () => expect(validateLexicon(LEXICON, concepts)).toEqual([]));
  it.each([
    ['a repeated id', [good, good], /more than once/],
    ['an id without a tag', [{ ...good, id: 'legal' }], /id/],
    ['a missing form', [{ ...good, form: '' }], /form/],
    ['a missing gloss', [{ ...good, gloss: undefined }], /gloss/],
    ['an unknown type', [{ ...good, type: 'adj' }], /type/],
    ['a verb tag the checker does not know', [{ ...byId.get('vender:inf'), id: 'vender:infinitive' }], /verb tag/],
    ['no routes', [{ ...good, needs: [] }], /needs/],
    ['an empty route', [{ ...good, needs: [[]] }], /needs/],
    ['routes written as a flat list', [{ ...good, needs: ['al-words'] }], /needs/],
    ['an unknown concept', [{ ...good, needs: [['nope']] }], /unknown concept "nope"/],
  ])('reports %s', (_name, entries, message) => {
    expect(validateLexicon(entries, concepts).join('\n')).toMatch(message);
  });
});
