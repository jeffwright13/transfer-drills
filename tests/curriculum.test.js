import { describe, expect, it } from 'vitest';
import { highestTrack, indexById, validateConcepts } from '../js/core/curriculum.js';
import { CONCEPTS } from './fixtures/content.js';

describe('highestTrack', () => {
  const concepts = indexById(CONCEPTS);
  it('returns the latest track among the concepts', () => {
    expect(highestTrack(['expr-es', 'word-vender', 'pres-o'], concepts)).toBe(12);
  });
  it('returns null when a concept is unknown, rather than guessing', () => {
    expect(highestTrack(['expr-es', 'nope'], concepts)).toBeNull();
  });
  it('is not fooled by names every JavaScript object has', () => {
    expect(highestTrack(['constructor'], concepts)).toBeNull();
  });
});

describe('validateConcepts', () => {
  const good = { ...CONCEPTS[0], id: 'a', track: 5 };
  it('accepts valid concepts', () => expect(validateConcepts(CONCEPTS)).toEqual([]));
  it.each([
    ['a repeated id', [good, good], /more than once/],
    ['an unknown kind', [{ ...good, kind: 'phrase' }], /kind/],
    ['a missing title', [{ ...good, title: '' }], /title/],
    ['a missing unit', [{ ...good, unit: undefined }], /unit/],
    ['a missing build', [{ ...good, build: '' }], /build/],
    ['no evidence', [{ ...good, evidence: undefined }], /evidence/],
    ['confirmation that is not true or false', [{ ...good, evidence: { source: 's', confirmedByEar: 'yes' } }], /evidence/],
    ['a missing id', [{ ...good, id: undefined }], /id/],
    ['track 0', [{ ...good, track: 0 }], /track/],
    ['track 91', [{ ...good, track: 91 }], /track/],
    ['a track stored as text', [{ ...good, track: '5' }], /track/],
  ])('reports %s', (_name, concepts, message) => {
    expect(validateConcepts(concepts).join('\n')).toMatch(message);
  });
});
