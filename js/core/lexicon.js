import { highestTrack, isText, repeatedIds } from './curriculum.js';

const ENTRY_TYPES = [
  'verb', 'noun', 'adjective', 'adverb', 'article', 'subject-pronoun', 'object-pronoun', 'preposition',
  'conjunction', 'question', 'expression', 'other',
];
const ENTRY_ID = /^[^\s:+]+:[^\s:+]+$/;
// The checker finds infinitives by their tag, so a misspelled tag would hide a construction.
const VERB_TAG = /^(inf|ger|part|[a-z]+\.[123][sp])$/;

const ACCENTED = { a: 'á', e: 'é', i: 'í' };

/**
 * @typedef {object} LexiconEntry
 * @property {string} id lemma and tag, for example "vender:inf"
 * @property {string} form
 * @property {string} lemma
 * @property {string} type
 * @property {string} gloss
 * @property {string[][]} needs routes, each a list of concept ids
 */

/**
 * @param {string} word an annotation such as "vender:inf+lo:obj"
 * @returns {{ id: string, attached: string[] }}
 */
export function parseWord(word) {
  const [id, ...attached] = word.split('+');
  return { id, attached };
}

/** @param {LexiconEntry} entry */
export function isInfinitive(entry) {
  return entry.type === 'verb' && entry.id.endsWith(':inf');
}

/** @param {LexiconEntry} entry */
export function isConjugated(entry) {
  return entry.type === 'verb' && !/:(inf|ger|part)$/.test(entry.id);
}

/**
 * Write pronouns onto an infinitive. Two pronouns move the stress far enough back to need a written
 * accent on the infinitive's last vowel: vender + me + lo = vendérmelo.
 *
 * @param {string} infinitive
 * @param {string[]} pronouns
 * @returns {string}
 */
export function attachPronouns(infinitive, pronouns) {
  const stem = pronouns.length > 1
    ? infinitive.replace(/[aei](?=r$)/, (vowel) => ACCENTED[vowel])
    : infinitive;
  return stem + pronouns.join('');
}

/**
 * @param {Pick<LexiconEntry, 'needs'>} entry
 * @param {Map<string, import('./curriculum.js').Concept>} concepts
 * @returns {number | null} the track of the earliest route, or null if any concept is unknown
 */
export function entryTrack(entry, concepts) {
  const tracks = entry.needs.map((route) => highestTrack(route, concepts));
  return tracks.includes(null) ? null : Math.min(...tracks);
}

function hasRoutes(needs) {
  return Array.isArray(needs) && needs.length > 0
    && needs.every((route) => Array.isArray(route) && route.length > 0);
}

/**
 * @param {LexiconEntry[]} entries
 * @param {Map<string, import('./curriculum.js').Concept>} concepts
 * @returns {string[]} problems found; empty when valid
 */
export function validateLexicon(entries, concepts) {
  const problems = repeatedIds(entries).map((id) => `word "${id}" appears more than once`);
  for (const { id, form, gloss, lemma, type, needs } of entries) {
    const report = (message) => problems.push(`word "${id}": ${message}`);
    if (!ENTRY_ID.test(id)) report('id must look like "lemma:tag"');
    else if (type === 'verb' && !VERB_TAG.test(id.split(':')[1])) report('unknown verb tag');
    for (const [name, value] of Object.entries({ form, gloss, lemma })) {
      if (!isText(value)) report(`${name} is missing`);
    }
    if (!ENTRY_TYPES.includes(type)) report(`unknown type "${type}"`);
    if (!hasRoutes(needs)) {
      report('needs must be a list of routes, each a list of concepts');
      continue;
    }
    for (const conceptId of new Set(needs.flat())) {
      if (!concepts.has(conceptId)) report(`unknown concept "${conceptId}"`);
    }
  }
  return problems;
}
