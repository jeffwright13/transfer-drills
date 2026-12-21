export const FIRST_TRACK = 1;
export const LAST_TRACK = 90;

const CONCEPT_KINDS = ['word', 'expression', 'rule'];

/**
 * @typedef {object} Concept
 * @property {string} id
 * @property {'word' | 'expression' | 'rule'} kind
 * @property {string} title
 * @property {number} track
 * @property {string} unit
 * @property {string} build
 * @property {{ source: string, confirmedByEar: boolean, note: string }} evidence
 */

/**
 * A Map rather than a plain object, because plain objects already "contain" names such as
 * "constructor", so an unknown id could look known.
 *
 * @template {{ id: string }} T
 * @param {T[]} items
 * @returns {Map<string, T>}
 */
export function indexById(items) {
  return new Map(items.map((item) => [item.id, item]));
}

/** True for a string with something other than spaces in it. */
export function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * @param {{ id: string }[]} items
 * @returns {string[]} ids that appear more than once
 */
export function repeatedIds(items) {
  const ids = items.map((item) => item.id);
  return [...new Set(ids.filter((id, position) => ids.indexOf(id) !== position))];
}

/**
 * @param {Iterable<string>} conceptIds
 * @param {Map<string, Concept>} concepts
 * @returns {number | null} null if any concept is unknown, so a gap in the data can't unlock anything
 */
export function highestTrack(conceptIds, concepts) {
  let highest = FIRST_TRACK;
  for (const id of conceptIds) {
    const concept = concepts.get(id);
    if (!concept) return null;
    highest = Math.max(highest, concept.track);
  }
  return highest;
}

/**
 * @param {Concept[]} concepts
 * @returns {string[]} problems found; empty when valid
 */
export function validateConcepts(concepts) {
  const problems = repeatedIds(concepts).map((id) => `concept "${id}" appears more than once`);
  for (const { id, kind, title, track, unit, build, evidence } of concepts) {
    const report = (message) => problems.push(`concept "${id}": ${message}`);
    if (!isText(id)) report('id is missing');
    if (!CONCEPT_KINDS.includes(kind)) report(`unknown kind "${kind}"`);
    for (const [name, value] of Object.entries({ title, unit, build })) {
      if (!isText(value)) report(`${name} is missing`);
    }
    if (!isText(evidence?.source) || typeof evidence.confirmedByEar !== 'boolean') {
      report('evidence needs a source, and confirmedByEar as true or false');
    }
    if (!Number.isInteger(track) || track < FIRST_TRACK || track > LAST_TRACK) {
      report(`track must be a whole number from ${FIRST_TRACK} to ${LAST_TRACK}`);
    }
  }
  return problems;
}
