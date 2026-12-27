import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import initSqlJs from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildDeck } from '../js/core/anki.js';

const sha1 = async (text) => createHash('sha1').update(text).digest('hex');
const now = new Date('2027-01-15T18:00:00Z');
const sentence = {
  id: 'td:go1', english: "I'm going to sell it.", cues: ['it = a "thing"'], spanish: 'Voy a venderlo.',
  alternatives: ['Lo voy a vender.'], steps: [{ es: 'Voy a', en: "I'm going to" }, { es: 'venderlo', en: 'sell <it> & more' }],
  track: 12, tags: ['track-12', 'voy-a', 'sentence', 'not-reviewed'],
};
const word = { id: 'td:vender:inf', spanish: 'vender', english: 'to sell', type: 'verb', track: 12, tags: ['track-12', 'verb'] };

let SQL;
beforeAll(async () => { SQL = await initSqlJs(); });

/** Unzip a deck and open its database. */
async function open(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  const db = new SQL.Database(await zip.file('collection.anki2').async('uint8array'));
  const rows = (sql) => {
    const [result] = db.exec(sql);
    return result ? result.values.map((values) => Object.fromEntries(result.columns.map((name, i) => [name, values[i]]))) : [];
  };
  return { zip, db, rows, col: rows('SELECT * FROM col')[0] };
}
const make = (kind, rows, at = now) => buildDeck(kind, rows, { SQL, JSZip, sha1, now: at });

describe('buildDeck', () => {
  it('is a zip holding an Anki database and an empty media list', async () => {
    const { zip, col } = await open(await make('sentences', [sentence]));
    expect(Object.keys(zip.files).sort()).toEqual(['collection.anki2', 'media']);
    expect(await zip.file('media').async('string')).toBe('{}');
    expect(col.ver).toBe(11);
    // Schema 11 keeps the collection's own times in milliseconds, apart from its creation day.
    expect([col.crt, col.mod, col.scm]).toEqual([now.getTime() / 1000, now.getTime(), now.getTime()]);
  });

  it('makes one note and one new card per row, using the row id as the note id Anki keeps', async () => {
    const { rows } = await open(await make('sentences', [sentence, { ...sentence, id: 'td:go2' }]));
    expect(rows('SELECT guid FROM notes ORDER BY guid').map(({ guid }) => guid)).toEqual(['td:go1', 'td:go2']);
    const cards = rows('SELECT * FROM cards');
    expect(cards).toHaveLength(2);
    expect(cards.map(({ type, queue, ord }) => [type, queue, ord])).toEqual([[0, 0, 0], [0, 0, 0]]);
    expect(cards.map(({ due }) => due).sort()).toEqual([1, 2]);
  });

  it('writes the fields as HTML, escaped, with lists joined', async () => {
    const { rows } = await open(await make('sentences', [sentence]));
    const [note] = rows('SELECT * FROM notes');
    expect(note.flds.split('\x1f')).toEqual([
      'I&#x27;m going to sell it.', 'it = a &quot;thing&quot;', 'Voy a venderlo.', 'Lo voy a vender.',
      'Voy a = I&#x27;m going to<br>venderlo = sell &lt;it&gt; &amp; more', '12',
    ]);
    expect(note.sfld).toBe("I'm going to sell it.");
    expect(note.tags).toBe(' track-12 voy-a sentence not-reviewed ');
    expect(note.mod).toBe(now.getTime() / 1000);
  });

  it('gives each note the checksum Anki computes, from SHA-1 of its first field', async () => {
    const { rows } = await open(await make('sentences', [sentence]));
    const expected = Number.parseInt((await sha1("I'm going to sell it.")).slice(0, 8), 16);
    expect(rows('SELECT csum FROM notes')[0].csum).toBe(expected);
  });

  it('puts sentences and words in their own decks and note types', async () => {
    const sentences = await open(await make('sentences', [sentence]));
    const words = await open(await make('words', [word]));
    const deckNames = (col) => Object.values(JSON.parse(col.decks)).map(({ name }) => name);
    expect(deckNames(sentences.col)).toContain('transfer-drills::Sentences');
    expect(deckNames(words.col)).toContain('transfer-drills::Words');
    const [model] = Object.values(JSON.parse(words.col.models));
    expect(model.name).toBe('transfer-drills word');
    expect(model.flds.map(({ name }) => name)).toEqual(['English', 'Spanish', 'Type', 'Track']);
    expect(words.rows('SELECT flds FROM notes')[0].flds.split('\x1f')).toEqual(['to sell', 'vender', 'verb', '12']);
    const [deckId] = Object.keys(JSON.parse(words.col.decks)).filter((id) => id !== '1');
    expect(words.rows('SELECT did FROM cards')[0].did).toBe(Number(deckId));
  });

  it('keeps the same note type, deck and note ids in a later export, so Anki updates the notes', async () => {
    const first = await open(await make('sentences', [sentence]));
    const later = await open(await make('sentences', [sentence], new Date('2027-03-01T08:00:00Z')));
    const ids = ({ rows, col }) => ({
      models: Object.keys(JSON.parse(col.models)), decks: Object.keys(JSON.parse(col.decks)),
      notes: rows('SELECT id, mid FROM notes'), cards: rows('SELECT id, nid, did FROM cards'),
    });
    expect(ids(later)).toEqual(ids(first));
    expect(later.rows('SELECT mod FROM notes')[0].mod).toBeGreaterThan(first.rows('SELECT mod FROM notes')[0].mod);
  });

  it('shows the English, with cues, on the front, and the Spanish and how it is built on the back', async () => {
    const { col } = await open(await make('sentences', [sentence]));
    const [{ tmpls: [card], flds }] = Object.values(JSON.parse(col.models));
    expect(flds.map(({ name }) => name)).toEqual(['English', 'Cues', 'Spanish', 'Alternatives', 'Steps', 'Track']);
    expect(card.qfmt).toContain('{{English}}');
    expect(card.qfmt).not.toContain('{{Spanish}}');
    expect(card.afmt).toMatch(/\{\{FrontSide\}\}.*\{\{Spanish\}\}.*\{\{Steps\}\}/s);
  });
});

it('keeps the copies of sql.js and JSZip in js/vendor/ the same as the tested ones', () => {
  const same = (vendored, tested) => expect(readFileSync(`js/vendor/${vendored}`).equals(readFileSync(`node_modules/${tested}`))).toBe(true);
  same('sql-wasm-browser.js', 'sql.js/dist/sql-wasm-browser.js');
  same('sql-wasm-browser.wasm', 'sql.js/dist/sql-wasm-browser.wasm');
  same('jszip.min.js', 'jszip/dist/jszip.min.js');
});
