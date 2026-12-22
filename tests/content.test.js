import { describe, expect, it } from 'vitest';
import { loadContent } from '../js/content.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const files = {
  './data/version.json': { contentVersion: 7, exerciseFiles: ['a.json', 'b.json'] },
  './data/concepts.json': CONCEPTS,
  './data/lexicon.json': LEXICON,
  './data/mistakes.json': [{ id: 'mis-1' }],
  './data/exercises/a.json': [{ id: 'ex-1' }],
  './data/exercises/b.json': [{ id: 'ex-2' }],
};
const fetchFrom = (available) => async (url) => ({ ok: url in available, status: 404, json: async () => available[url] });

describe('loadContent', () => {
  it('loads every listed file', async () => {
    const content = await loadContent(fetchFrom(files));
    expect(content.contentVersion).toBe(7);
    expect(content.exercises.map(({ id }) => id)).toEqual(['ex-1', 'ex-2']);
    expect(content.mistakes.map(({ id }) => id)).toEqual(['mis-1']);
    expect(content.concepts.get('voy-a').track).toBe(7);
    expect(content.lexicon.get('legal:adj').form).toBe('legal');
  });

  it('says which file is missing', async () => {
    const { './data/lexicon.json': _missing, ...rest } = files;
    await expect(loadContent(fetchFrom(rest))).rejects.toThrow('./data/lexicon.json');
  });
});
