import { entryTrack } from './lexicon.js';

/**
 * Sentences and words as rows for TSV and JSON files (SPEC.md §8). Nothing here is about the learner.
 *
 * Every id starts with "td:" because Anki uses it as the note's identifier across a whole collection, where a
 * bare "ex-0001" could belong to some other deck. Importing a newer file then updates the same notes.
 */
const ID_PREFIX = 'td:';

const COLUMNS = {
  sentences: [
    ['id', 'id'], ['English', 'english'], ['cues', 'cues'], ['Spanish', 'spanish'], ['alternatives', 'alternatives'],
    ['build steps', 'steps'], ['track', 'track'], ['tags', 'tags'],
  ],
  words: [
    ['id', 'id'], ['Spanish', 'spanish'], ['English', 'english'], ['type', 'type'], ['track', 'track'], ['tags', 'tags'],
  ],
};

/** How a list is written in one TSV field. */
const JOINERS = {
  cues: (cues) => cues.join('; '),
  alternatives: (answers) => answers.join(' / '),
  steps: (steps) => steps.map(({ es, en }) => `${es} = ${en}`).join('; '),
  tags: (tags) => tags.join(' '), // Anki separates tags with spaces
};

const trackTag = (track) => `track-${String(track).padStart(2, '0')}`;
const byTrack = (a, b) => a.track - b.track;

/**
 * @param {{ items: Map<string, object> }} catalog its answers are already limited to the tracks it allows
 * @param {number[]} tracks
 */
export function sentenceRows({ items }, tracks) {
  return [...items.values()].filter(({ track }) => tracks.includes(track)).map((exercise) => {
    const { id, prompt, cues = [], answers: [main, ...others], steps, track, focus, size, review } = exercise;
    return {
      id: ID_PREFIX + id, english: prompt, cues, spanish: main.es, alternatives: others.map(({ es }) => es),
      steps: steps.map(({ es, en }) => ({ es, en })), track,
      tags: [trackTag(track), focus, size, ...(review?.status === 'approved' ? [] : ['not-reviewed'])],
    };
  }).sort(byTrack);
}

/**
 * The words that the chosen tracks unlock, each placed at its earliest route.
 *
 * @param {{ concepts: Map<string, object>, lexicon: Map<string, object> }} content
 * @param {number[]} tracks
 */
export function wordRows({ concepts, lexicon }, tracks) {
  return [...lexicon.values()]
    .map((entry) => ({ entry, track: entryTrack(entry, concepts) }))
    .filter(({ track }) => tracks.includes(track))
    .map(({ entry: { id, form, gloss, type }, track }) => ({
      id: ID_PREFIX + id, spanish: form, english: gloss, type, track, tags: [trackTag(track), type],
    }))
    .sort(byTrack);
}

/**
 * Anki can't take a tab or line break inside a field here, and a field with a quote must be quoted, with the
 * quote doubled, or Anki may read it as the start of a quoted field.
 */
function tsvField(value) {
  const flat = String(value).replace(/[\t\r\n]+/g, ' ');
  return flat.includes('"') ? `"${flat.replaceAll('"', '""')}"` : flat;
}

/**
 * @param {'sentences' | 'words'} kind
 * @param {object[]} rows from sentenceRows or wordRows
 * @returns {string} UTF-8 text, starting with the header lines Anki 2.1.54 and later read
 */
export function toTsv(kind, rows) {
  const columns = COLUMNS[kind];
  const names = columns.map(([name]) => name);
  const header = ['#separator:tab', '#html:false', '#guid column:1', `#tags column:${names.indexOf('tags') + 1}`,
    `#columns:${names.join('\t')}`];
  const lines = rows.map((row) => columns
    .map(([, key]) => tsvField(Array.isArray(row[key]) ? JOINERS[key](row[key]) : row[key])).join('\t'));
  return [...header, ...lines].join('\n') + '\n';
}

/**
 * @param {'sentences' | 'words'} kind
 * @param {object[]} rows
 * @param {{ appVersion: string, contentVersion: number, now: Date }} when
 */
export function toJson(kind, rows, { appVersion, contentVersion, now }) {
  const file = {
    schema: `transfer-drills-${kind}-v1`, exportedAt: now.toISOString(), appVersion, contentVersion, items: rows,
  };
  return JSON.stringify(file, null, 2);
}

/** @returns {string} such as "transfer-drills-words-2027-01-15.tsv" */
export function exportFileName(kind, format, today) {
  return `transfer-drills-${kind}-${today}.${format}`;
}
