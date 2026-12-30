// Builds a local Anki deck, with a subdeck per track, from the track files in sources/course-deck/.
// Those files hold course material, so git ignores them and the deck. Run with: npm run build:course-deck
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import JSZip from 'jszip';
import initSqlJs from 'sql.js';
import { buildDeck } from '../js/core/anki.js';
import { FIRST_TRACK, LAST_TRACK, isText } from '../js/core/curriculum.js';

const FOLDER = 'sources/course-deck';
const DECK_FILE = 'language-transfer-spanish.apkg';
const TRACK_FILE = /^track-\d\d\.json$/;

const twoDigits = (track) => String(track).padStart(2, '0');
const subdeckName = (track) => `Track ${twoDigits(track)}`; // two digits, so that Anki sorts them in order
const sha1 = async (text) => createHash('sha1').update(text).digest('hex');

/** @param {string} folder */
export function loadTracks(folder) {
  return readdirSync(folder).filter((name) => TRACK_FILE.test(name)).sort()
    .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')));
}

/**
 * @param {{ track: number, points: string[], cards: object[] }[]} tracks
 * @returns {string[]} problems found; empty when valid
 */
export function findCourseProblems(tracks) {
  const problems = [];
  const ids = new Set();
  const questions = new Map();
  for (const { track, points, cards } of tracks) {
    if (!Number.isInteger(track) || track < FIRST_TRACK || track > LAST_TRACK) problems.push(`track ${track} doesn't exist`);
    if (!points?.length || !points.every(isText)) problems.push(`track ${track}: needs teaching points`);
    for (const { id, en, es, cues = [], extra = false } of cards) {
      const pattern = new RegExp(`^${twoDigits(track)}-${extra ? 'x' : ''}\\d+$`);
      if (!pattern.test(id)) problems.push(`card "${id}": id doesn't fit track ${track}${extra ? ' extras' : ''}`);
      if (ids.has(id)) problems.push(`card "${id}" appears more than once`);
      ids.add(id);
      if (!isText(en) || !isText(es)) problems.push(`card "${id}": needs both English and Spanish`);
      const question = JSON.stringify([en, cues]);
      if (questions.has(question)) problems.push(`card "${id}": asks the same as "${questions.get(question)}"`);
      else questions.set(question, id);
    }
  }
  return problems;
}

/** Deck rows in course order. Each track's extras stay where its file puts them. */
export function courseRows(tracks) {
  return [...tracks].sort((a, b) => a.track - b.track).flatMap(({ track, cards }) => cards
    .map(({ id, en, es, cues = [], also = [], note = '', extra = false }) => ({
      id: `td:course-${id}`, english: en, cues, spanish: es, alternatives: also, note, track,
      tags: [`track-${twoDigits(track)}`, ...(extra ? ['extra', 'not-reviewed'] : ['course'])],
      subdeck: subdeckName(track),
    })));
}

/**
 * @param {string} folder holds the track files, and gets the deck
 * @returns {Promise<{ file: string, count: number }>}
 */
export async function writeCourseDeck(folder) {
  const tracks = loadTracks(folder);
  if (tracks.length === 0) throw new Error(`No track files in ${folder}`);
  const problems = findCourseProblems(tracks);
  if (problems.length > 0) throw new Error(problems.join('\n'));

  const rows = courseRows(tracks);
  const points = Object.fromEntries(tracks.map(({ track, points: list }) => [subdeckName(track), list]));
  const deck = await buildDeck('course', rows, { SQL: await initSqlJs(), JSZip, sha1, now: new Date() }, points);
  const file = join(folder, DECK_FILE);
  writeFileSync(file, deck);
  return { file, count: rows.length };
}

// The JavaScript form of Python's: if __name__ == "__main__"
/* v8 ignore next 4 -- @preserve */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { file, count } = await writeCourseDeck(FOLDER);
  console.log(`${count} cards written to ${file}`);
}
