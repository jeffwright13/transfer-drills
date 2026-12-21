import { checkExercise } from './checker.js';
import { highestTrack, isText, repeatedIds } from './curriculum.js';
import { splitWords } from './text.js';

const MAX_SHOWN = 3;

/**
 * A typical wrong version of a sentence, and why it is wrong (SPEC.md §5.6).
 *
 * @typedef {object} Mistake
 * @property {string} id
 * @property {string} concept the concept it is shown under
 * @property {string} prompt in English
 * @property {{ es: string, words: string[], concepts: string[] }} right annotated like an exercise's answer
 * @property {string} wrong
 * @property {string} why
 * @property {string[]} [alsoNeeds] concepts that only the wrong version or the explanation relies on
 * @property {{ status: string }} review
 */

/** The right version goes through the same checker as every exercise, as an exercise with one step. */
function checkMistake({ concept, prompt, right, alsoNeeds = [] }, content) {
  const { track, problems } = checkExercise({
    size: 'sentence', prompt, answers: [right], focus: concept, steps: [{ es: right?.es, en: prompt, concept }],
  }, content);
  const extraTrack = highestTrack(alsoNeeds, content.concepts);
  return {
    track: track === null || extraTrack === null ? null : Math.max(track, extraTrack),
    problems: problems.map(({ code, message }) => `${message} (${code})`),
  };
}

const plain = (es) => splitWords(es).join(' ');
const accepts = ({ answers }, es) => answers.some((answer) => plain(answer.es) === plain(es));

/**
 * @param {Mistake[]} mistakes
 * @param {{ concepts: Map<string, object>, lexicon: Map<string, object> }} content
 * @param {{ answers: { es: string }[] }[]} exercises
 * @returns {string[]} problems found; empty when valid
 */
export function findMistakeProblems(mistakes, content, exercises) {
  const problems = repeatedIds(mistakes).map((id) => `mistake "${id}" appears more than once`);
  for (const mistake of mistakes) {
    const { id, right, wrong, why, alsoNeeds = [] } = mistake;
    const report = (message) => problems.push(`mistake "${id}": ${message}`);
    checkMistake(mistake, content).problems.forEach(report);
    alsoNeeds.filter((conceptId) => !content.concepts.has(conceptId))
      .forEach((conceptId) => report(`"${conceptId}" is not a known concept`));
    if (!isText(why)) report('why is missing');
    if (!isText(wrong)) report('wrong is missing');
    else if (isText(right?.es) && [{ answers: [right] }, ...exercises].some((exercise) => accepts(exercise, wrong))) {
      report(`"${wrong}" is an accepted answer`);
    }
  }
  return problems;
}

/**
 * Work out each mistake's track once. Drafts, and any the checker refuses, are left out.
 *
 * @param {Mistake[]} mistakes
 * @param {{ concepts: Map<string, object>, lexicon: Map<string, object> }} content
 * @returns {(Mistake & { track: number })[]}
 */
export function prepareMistakes(mistakes, content) {
  return mistakes.filter(({ review }) => review?.status !== 'draft').flatMap((mistake) => {
    const { track, problems } = checkMistake(mistake, content);
    return track === null || problems.length > 0 ? [] : [{ ...mistake, track }];
  });
}

/**
 * The mistakes to show under a concept, those about the current sentence first.
 *
 * @param {string} conceptId
 * @param {{ mistakes: ReturnType<typeof prepareMistakes>, finishedTrack: number, current: object, upcoming: object[] }}
 *   options `current` is the exercise on screen, and `upcoming` those still to come, whose answers must stay hidden
 */
export function mistakesFor(conceptId, { mistakes, finishedTrack, current, upcoming }) {
  const isCurrent = ({ right }) => accepts(current, right.es);
  const found = mistakes.filter((mistake) => mistake.concept === conceptId && mistake.track <= finishedTrack
    && (isCurrent(mistake) || !upcoming.some((exercise) => accepts(exercise, mistake.right.es))));
  return [...found.filter(isCurrent), ...found.filter((mistake) => !isCurrent(mistake))].slice(0, MAX_SHOWN);
}
