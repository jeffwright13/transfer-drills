import { describe, expect, it } from 'vitest';
import { indexById } from '../js/core/curriculum.js';
import { exportFileName, sentenceRows, toJson, toTsv, wordRows } from '../js/core/export.js';
import { createCatalog } from '../js/core/session.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const content = { concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON) };
// Invented: "voy a" sentences are track 12 (from "vender"), "-al" ones track 2.
const going = {
  id: 'go1', size: 'sentence', prompt: "I'm going to sell it.", cues: ['it = a "thing"'],
  answers: [
    { es: 'Voy a venderlo.', words: ['ir-a:pres.1s', 'vender:inf+lo:obj'], concepts: ['inf-after-verb', 'pron-on-infinitive'] },
    { es: 'Lo voy a vender.', words: ['lo:obj', 'ir-a:pres.1s', 'vender:inf'], concepts: ['inf-after-verb', 'pron-before-verb'] },
  ],
  focus: 'voy-a',
  steps: [{ es: 'Voy a', en: "I'm going to", concept: 'voy-a' }, { es: 'venderlo', en: 'sell it', concept: 'pron-on-infinitive' }],
  review: { status: 'checked' },
};
const legal = {
  id: 'legal1', size: 'word', prompt: 'legal', answers: [{ es: 'legal', words: ['legal:adj'], concepts: [] }],
  focus: 'al-words', steps: [{ es: 'legal', en: 'legal', concept: 'al-words' }],
  review: { status: 'approved', by: 'r', date: '2027-01-01' },
};
const catalog = createCatalog([going, legal], content, 14);
const when = { appVersion: '0.3.0', contentVersion: 4, now: new Date('2027-01-15T18:00:00Z') };

describe('sentenceRows', () => {
  it('gives every column for the chosen tracks only', () => {
    expect(sentenceRows(catalog, [12])).toEqual([{
      id: 'td:go1', english: "I'm going to sell it.", cues: ['it = a "thing"'], spanish: 'Voy a venderlo.',
      alternatives: ['Lo voy a vender.'], steps: [{ es: 'Voy a', en: "I'm going to" }, { es: 'venderlo', en: 'sell it' }],
      track: 12, tags: ['track-12', 'voy-a', 'sentence', 'not-reviewed'],
    }]);
  });

  it('leaves out the not-reviewed tag once approved, and sorts by track', () => {
    const rows = sentenceRows(catalog, [12, 2]);
    expect(rows.map(({ id }) => id)).toEqual(['td:legal1', 'td:go1']);
    expect(rows[0].tags).toEqual(['track-02', 'al-words', 'word']);
  });

  it('uses only the answers the catalog keeps, which leaves out later ones', () => {
    const trimmed = { items: new Map([['go1', { ...going, answers: going.answers.slice(0, 1), track: 12 }]]) };
    expect(sentenceRows(trimmed, [12])[0].alternatives).toEqual([]);
  });
});

describe('wordRows', () => {
  it('gives the words each chosen track unlocks, by their earliest route', () => {
    const rows = wordRows(content, [12]);
    expect(rows.map(({ id }) => id)).toEqual(['td:vender:inf', 'td:vender:pres.3s', 'td:vender:ger', 'td:comer:pres.1s', 'td:como:conj']);
    expect(rows[0]).toEqual({
      id: 'td:vender:inf', spanish: 'vender', english: 'vender:inf', type: 'verb', track: 12, tags: ['track-12', 'verb'],
    });
  });

  it('places a word with two routes at the earlier one', () => {
    expect(wordRows(content, [8]).map(({ id }) => id)).toContain('td:querer:pres.3s');
    expect(wordRows(content, [14]).map(({ id }) => id)).not.toContain('td:querer:pres.3s');
  });
});

describe('toTsv', () => {
  const lines = (text) => text.split('\n');

  it('starts with the headers Anki reads, then one line per row', () => {
    const text = toTsv('sentences', sentenceRows(catalog, [12]));
    expect(lines(text).slice(0, 5)).toEqual([
      '#separator:tab', '#html:false', '#guid column:1', '#tags column:8',
      '#columns:id\tEnglish\tcues\tSpanish\talternatives\tbuild steps\ttrack\ttags',
    ]);
    expect(lines(text)[5].split('\t')).toEqual([
      'td:go1', "I'm going to sell it.", '"it = a ""thing"""', 'Voy a venderlo.', 'Lo voy a vender.',
      "Voy a = I'm going to; venderlo = sell it", '12', 'track-12 voy-a sentence not-reviewed',
    ]);
    expect(text.endsWith('\n')).toBe(true);
  });

  it('names the word columns', () => {
    expect(lines(toTsv('words', wordRows(content, [12])))[4]).toBe('#columns:id\tSpanish\tEnglish\ttype\ttrack\ttags');
    expect(lines(toTsv('words', wordRows(content, [12])))[3]).toBe('#tags column:6');
  });

  it('still names the right columns with no rows', () => {
    expect(lines(toTsv('sentences', []))[4]).toContain('build steps');
    expect(lines(toTsv('sentences', []))).toHaveLength(6);
  });

  it('turns tabs and line breaks inside a field into spaces', () => {
    const [row] = sentenceRows(catalog, [12]);
    const text = toTsv('sentences', [{ ...row, english: 'one\ttwo\r\nthree' }]);
    expect(lines(text)[5].split('\t')[1]).toBe('one two three');
  });

  it('joins several cues and alternatives', () => {
    const [row] = sentenceRows(catalog, [12]);
    const fields = lines(toTsv('sentences', [{ ...row, cues: ['a', 'b'], alternatives: ['x', 'y'] }]))[5].split('\t');
    expect([fields[2], fields[4]]).toEqual(['a; b', 'x / y']);
  });
});

describe('toJson', () => {
  it('describes the file and keeps lists as lists', () => {
    const file = JSON.parse(toJson('sentences', sentenceRows(catalog, [12]), when));
    expect(file).toMatchObject({
      schema: 'transfer-drills-sentences-v1', exportedAt: '2027-01-15T18:00:00.000Z', appVersion: '0.3.0', contentVersion: 4,
    });
    expect(file.items[0].steps).toEqual([{ es: 'Voy a', en: "I'm going to" }, { es: 'venderlo', en: 'sell it' }]);
  });

  it('holds nothing about the learner', () => {
    const text = toJson('words', wordRows(content, [12]), when);
    expect(Object.keys(JSON.parse(text))).toEqual(['schema', 'exportedAt', 'appVersion', 'contentVersion', 'items']);
  });
});

it('names the file by what it holds, the date and the format', () => {
  expect(exportFileName('words', 'tsv', '2027-01-15')).toBe('transfer-drills-words-2027-01-15.tsv');
});
