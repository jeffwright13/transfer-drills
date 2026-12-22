// Checks everything in data/. Run with: npm run check:content
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkExercise } from '../js/core/checker.js';
import { indexById, isText, repeatedIds, validateConcepts } from '../js/core/curriculum.js';
import { validateLexicon } from '../js/core/lexicon.js';
import { findMistakeProblems } from '../js/core/mistakes.js';

const REVIEW_STATUSES = ['draft', 'checked', 'approved'];

/** @param {string} folder */
export function loadContent(folder) {
  const read = (...path) => JSON.parse(readFileSync(join(folder, ...path), 'utf8'));
  const exerciseFolder = join(folder, 'exercises');
  const files = existsSync(exerciseFolder)
    ? readdirSync(exerciseFolder).filter((name) => name.endsWith('.json'))
    : [];
  return {
    concepts: read('concepts.json'),
    lexicon: read('lexicon.json'),
    aliases: read('aliases.json'),
    version: read('version.json'),
    mistakes: read('mistakes.json'),
    exercises: Object.fromEntries(files.map((name) => [name, read('exercises', name)])),
  };
}

/**
 * @param {ReturnType<typeof loadContent>} content
 * @returns {string[]} problems found; empty when valid
 */
export function findContentProblems({ concepts, lexicon, aliases, version, mistakes, exercises }) {
  const byId = { concepts: indexById(concepts), lexicon: indexById(lexicon) };
  const broken = [...validateConcepts(concepts), ...validateLexicon(lexicon, byId.concepts)];
  // The checker trusts its lookups, so its results would mean nothing if they are broken.
  if (broken.length > 0) return broken;

  const all = Object.values(exercises).flat();
  return [
    ...findVersionProblems(version, Object.keys(exercises)),
    ...findAliasProblems(aliases, byId.concepts),
    ...repeatedIds(all).map((id) => `exercise "${id}" appears more than once`),
    ...all.flatMap((exercise) => findReviewProblems('exercise', exercise)),
    ...mistakes.flatMap((mistake) => findReviewProblems('mistake', mistake)),
    ...findMistakeProblems(mistakes, byId, all),
    ...all.flatMap((exercise) => checkExercise(exercise, byId).problems
      .map(({ code, message, answer }) => {
        const where = answer === null ? '' : `, answer ${answer + 1}`;
        return `exercise "${exercise?.id}"${where}: ${message} (${code})`;
      })),
  ];
}

function findReviewProblems(kind, { id, review }) {
  if (!REVIEW_STATUSES.includes(review?.status)) {
    return [`${kind} "${id}": review status must be one of ${REVIEW_STATUSES.join(', ')}`];
  }
  if (review.status === 'approved' && !(isText(review.by) && isText(review.date))) {
    return [`${kind} "${id}": must say who approved it and when`];
  }
  return [];
}

function findVersionProblems({ contentVersion, exerciseFiles }, present) {
  const problems = [];
  if (!Number.isInteger(contentVersion)) problems.push('version.json: contentVersion must be a whole number');
  if (!Array.isArray(exerciseFiles)) return [...problems, 'version.json: exerciseFiles must be a list'];
  for (const name of exerciseFiles) {
    if (!present.includes(name)) problems.push(`version.json: "${name}" is listed but does not exist`);
  }
  for (const name of present) {
    if (!exerciseFiles.includes(name)) problems.push(`version.json: "${name}" is not listed`);
  }
  return problems;
}

function findAliasProblems(aliases, concepts) {
  return Object.entries(aliases).flatMap(([oldId, newIds]) => {
    if (concepts.has(oldId)) return [`alias "${oldId}": this id is still in use`];
    const valid = Array.isArray(newIds) && newIds.length > 0 && newIds.every((id) => concepts.has(id));
    return valid ? [] : [`alias "${oldId}" must be a list of known concepts`];
  });
}

/**
 * @param {string} folder
 * @param {(line: string) => void} log
 * @returns {number} exit code
 */
export function main(folder, log) {
  const content = loadContent(folder);
  const problems = findContentProblems(content);
  problems.forEach((problem) => log(problem));

  const { concepts, lexicon, mistakes } = content;
  const exercises = Object.values(content.exercises).flat();
  const countApproved = (items) => items.filter(({ review }) => review?.status === 'approved').length;
  const unconfirmed = concepts.filter((concept) => !concept.evidence?.confirmedByEar).length;
  log(`${concepts.length} concepts, ${lexicon.length} words, ${exercises.length} exercises, `
    + `${problems.length} problems`);
  log(`${countApproved(exercises)} of ${exercises.length} exercises approved`);
  log(`${countApproved(mistakes)} of ${mistakes.length} common mistakes approved`);
  log(`${unconfirmed} of ${concepts.length} concepts not yet confirmed by ear`);
  return problems.length > 0 ? 1 : 0;
}

// The JavaScript form of Python's: if __name__ == "__main__"
/* v8 ignore next 3 -- @preserve */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main('data', console.log);
}
