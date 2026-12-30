/**
 * Build an Anki deck (.apkg) from export rows (SPEC.md §8). An .apkg is a zip file holding an SQLite database in
 * Anki's older format (schema 11), which every current Anki imports.
 *
 * The libraries and SHA-1 are passed in, so this runs the same in the browser and in tests.
 */

const SEPARATOR = '\x1f'; // Anki keeps a note's fields in one text column, split by this character
const ID_BASE = 1_000_000_000_000; // ids look like Anki's own, which are times in milliseconds
const ID_RANGE = 1_000_000_000_000;
const DEFAULT_DECK = 1;
const DEFAULT_CONFIG = 1;

const CSS = `.card { font-family: system-ui, sans-serif; font-size: 22px; text-align: center; }
.cues, .also, .steps, .track, .type { font-size: 16px; color: #666; }
.steps { text-align: left; display: inline-block; margin-top: 1em; }`;

const KINDS = {
  sentences: {
    deck: 'transfer-drills::Sentences',
    model: 'transfer-drills sentence',
    fields: [['English', 'english'], ['Cues', 'cues'], ['Spanish', 'spanish'], ['Alternatives', 'alternatives'],
      ['Steps', 'steps'], ['Track', 'track']],
    front: '<div class="en">{{English}}</div>{{#Cues}}<div class="cues">({{Cues}})</div>{{/Cues}}',
    back: '{{FrontSide}}<hr id="answer"><div lang="es">{{Spanish}}</div>'
      + '{{#Alternatives}}<div class="also">Also: <span lang="es">{{Alternatives}}</span></div>{{/Alternatives}}'
      + '{{#Steps}}<div class="steps">{{Steps}}</div>{{/Steps}}<div class="track">Track {{Track}}</div>',
  },
  words: {
    deck: 'transfer-drills::Words',
    model: 'transfer-drills word',
    fields: [['English', 'english'], ['Spanish', 'spanish'], ['Type', 'type'], ['Track', 'track']],
    front: '<div class="en">{{English}}</div>',
    back: '{{FrontSide}}<hr id="answer"><div lang="es">{{Spanish}}</div>'
      + '<div class="type">{{Type}}, track {{Track}}</div>',
  },
  // Built locally from course material by scripts/build-course-deck.js; the site doesn't offer it.
  course: {
    deck: 'Language Transfer Spanish',
    model: 'transfer-drills course',
    fields: [['English', 'english'], ['Cues', 'cues'], ['Spanish', 'spanish'], ['Alternatives', 'alternatives'],
      ['Note', 'note'], ['Track', 'track']],
    front: '<div class="en">{{English}}</div>{{#Cues}}<div class="cues">({{Cues}})</div>{{/Cues}}',
    back: '{{FrontSide}}<hr id="answer"><div lang="es">{{Spanish}}</div>'
      + '{{#Alternatives}}<div class="also">Also: <span lang="es">{{Alternatives}}</span></div>{{/Alternatives}}'
      + '{{#Note}}<div class="steps">{{Note}}</div>{{/Note}}<div class="track">Track {{Track}}</div>',
  },
};

/** Anki treats fields as HTML, so text must be escaped. */
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
const escape = (text) => String(text).replace(/[&<>"']/g, (character) => ESCAPES[character]);

/** How a list is written in one field. */
const LISTS = {
  cues: (cues) => cues.map(escape).join('; '),
  alternatives: (answers) => answers.map(escape).join(' / '),
  steps: (steps) => steps.map(({ es, en }) => `${escape(es)} = ${escape(en)}`).join('<br>'),
};

const listHtml = (items) => (items.length === 0 ? '' : `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`);

/** A number from a name that stays the same in every export, so Anki sees the same note, deck or note type. */
async function stableId(name, sha1) {
  return ID_BASE + (Number.parseInt((await sha1(name)).slice(0, 12), 16) % ID_RANGE);
}

function noteType(kind, id, mod) {
  const { model, fields, front, back } = KINDS[kind];
  return {
    id, name: model, type: 0, mod, usn: -1, sortf: 0, did: null, css: CSS,
    latexPre: '', latexPost: '', latexsvg: false, tags: [], vers: [], req: [[0, 'any', [0]]],
    flds: fields.map(([name], ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] })),
    tmpls: [{ name: 'English to Spanish', ord: 0, qfmt: front, afmt: back, bqfmt: '', bafmt: '', did: null }],
  };
}

function deck(id, name, mod, desc = '') {
  return {
    id, name, mod, usn: -1, desc, dyn: 0, conf: DEFAULT_CONFIG, collapsed: false, browserCollapsed: false,
    extendNew: 10, extendRev: 50, newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0],
  };
}

const DECK_CONFIG = {
  id: DEFAULT_CONFIG, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true,
  new: { bury: true, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 20, separate: true },
  lapse: { delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0 },
  rev: { bury: true, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, minSpace: 1, perDay: 100 },
};

const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null,
  ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null,
  models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null,
  usn integer not null, tags text not null, flds text not null, sfld text not null, csum integer not null,
  flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null,
  mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null,
  ivl integer not null, factor integer not null, reps integer not null, lapses integer not null,
  left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null,
  ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null,
  type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn ON notes (usn);
CREATE INDEX ix_cards_usn ON cards (usn);
CREATE INDEX ix_revlog_usn ON revlog (usn);
CREATE INDEX ix_cards_nid ON cards (nid);
CREATE INDEX ix_cards_sched ON cards (did, queue, due);
CREATE INDEX ix_revlog_cid ON revlog (cid);
CREATE INDEX ix_notes_csum ON notes (csum);`;

/**
 * @param {'sentences' | 'words' | 'course'} kind
 * @param {object[]} rows from sentenceRows or wordRows in export.js, or courseRows in scripts/build-course-deck.js.
 *   A row with a `subdeck` goes in that deck under the main one
 * @param {{ SQL: object, JSZip: Function, sha1: (text: string) => Promise<string>, now: Date }} tools `SQL` is
 *   sql.js once initialized, and `sha1` gives a hex digest
 * @param {Record<string, string[]>} [points] what each subdeck teaches, shown when it is opened in Anki
 * @returns {Promise<Uint8Array>} the .apkg file
 */
export async function buildDeck(kind, rows, { SQL, JSZip, sha1, now }, points = {}) {
  const { deck: deckName, fields } = KINDS[kind];
  const mod = Math.floor(now.getTime() / 1000);
  const modelId = await stableId(KINDS[kind].model, sha1);
  const deckId = await stableId(deckName, sha1);
  const decks = { [DEFAULT_DECK]: deck(DEFAULT_DECK, 'Default', mod), [deckId]: deck(deckId, deckName, mod) };
  const subdeckIds = new Map([[undefined, deckId]]);
  for (const { subdeck } of rows) {
    if (subdeckIds.has(subdeck)) continue;
    const name = `${deckName}::${subdeck}`; // Anki nests decks by "::" in their names
    const id = await stableId(name, sha1);
    subdeckIds.set(subdeck, id);
    decks[id] = deck(id, name, mod, listHtml(points[subdeck] ?? []));
  }
  const db = new SQL.Database();
  try {
    db.exec(SCHEMA);
    db.run('INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, ?)', [
      mod, mod * 1000, mod * 1000,
      JSON.stringify({ curDeck: deckId, activeDecks: [deckId], curModel: modelId, nextPos: rows.length + 1 }),
      JSON.stringify({ [modelId]: noteType(kind, modelId, mod) }),
      JSON.stringify(decks),
      JSON.stringify({ [DEFAULT_CONFIG]: DECK_CONFIG }),
      '{}',
    ]);
    for (const [position, row] of rows.entries()) {
      const values = fields.map(([, key]) => (key in LISTS ? LISTS[key](row[key]) : escape(row[key])));
      const sortField = String(row[fields[0][1]]);
      const checksum = Number.parseInt((await sha1(sortField)).slice(0, 8), 16);
      const noteId = await stableId(`${row.id} note`, sha1);
      db.run('INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, \'\')', [
        noteId, row.id, modelId, mod, ` ${row.tags.join(' ')} `, values.join(SEPARATOR), sortField, checksum,
      ]);
      db.run('INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, \'\')', [
        await stableId(`${row.id} card`, sha1), noteId, subdeckIds.get(row.subdeck), mod, position + 1,
      ]);
    }
    const zip = new JSZip();
    zip.file('collection.anki2', db.export());
    zip.file('media', '{}');
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  } finally {
    db.close();
  }
}
