import { highestTrack, isText } from './curriculum.js';
import { attachPronouns, entryTrack, isConjugated, isInfinitive, parseWord } from './lexicon.js';
import { splitWords } from './text.js';

const SIZES = ['word', 'phrase', 'sentence'];
const MAX_PRONOUNS = 2;

/** Constructions the checker can recognize, by concept id. Each content block adds its own. */
export const CONSTRUCTIONS = {
  infinitiveAfterVerb: 'inf-after-verb',
  pronounOnInfinitive: 'pron-on-infinitive',
  twoPronounsOnInfinitive: 'two-prons-on-infinitive',
  pronounBeforeVerb: 'pron-before-verb',
  twoPronounsBeforeVerb: 'two-prons-before-verb',
  question: 'question',
};

/** Words that can stand between a verb and its infinitive without breaking the link. */
const SKIPPED_BEFORE_INFINITIVE = ['adverb', 'subject-pronoun'];

/**
 * @typedef {object} Problem
 * @property {string} code
 * @property {string} message
 * @property {number | null} answer position of the answer at fault, or null for the whole exercise
 */

/**
 * @typedef {object} CheckResult
 * @property {number | null} track the exercise's track; null when it can't be worked out
 * @property {(number | null)[]} answerTracks
 * @property {Problem[]} problems empty when the exercise passes
 * @property {{ answer: number, used: string, others: string[] }[]} ambiguous words whose spelling has
 *   another meaning in the lexicon, for a reviewer to look at
 */

/**
 * Work out an exercise's track and find mistakes in its annotations.
 *
 * @param {object} exercise
 * @param {{ concepts: Map<string, import('./curriculum.js').Concept>,
 *           lexicon: Map<string, import('./lexicon.js').LexiconEntry> }} content
 * @returns {CheckResult}
 */
export function checkExercise(exercise, { concepts, lexicon }) {
  const malformed = findMalformed(exercise);
  if (malformed) {
    return {
      track: null,
      answerTracks: [],
      problems: [{ code: 'malformed', message: malformed, answer: null }],
      ambiguous: [],
    };
  }

  const answers = exercise.answers.map((answer) => checkAnswer(answer, concepts, lexicon));
  const [main] = answers;
  const teaching = checkTeaching(exercise, main, concepts);
  const taughtTrack = highestTrack([exercise.focus, ...exercise.steps.map((step) => step.concept)], concepts);
  main.track = latest([main.track, taughtTrack]);

  return {
    track: main.track,
    answerTracks: answers.map((answer) => answer.track),
    problems: [
      ...answers.flatMap((answer, position) => answer.problems.map((found) => ({ ...found, answer: position }))),
      ...teaching.map((found) => ({ ...found, answer: null })),
    ],
    ambiguous: answers.flatMap((answer, position) => findAmbiguous(answer.tokens, lexicon)
      .map((found) => ({ answer: position, ...found }))),
  };
}

/** @returns {string | null} what is wrong with the exercise's structure */
function findMalformed(exercise) {
  if (!exercise || typeof exercise !== 'object') return 'not an exercise';
  const { size, prompt, answers, focus, steps } = exercise;
  if (!SIZES.includes(size)) return `size must be one of ${SIZES.join(', ')}`;
  if (!isText(prompt)) return 'prompt is missing';
  if (!isText(focus)) return 'focus is missing';
  const isTextList = (list) => Array.isArray(list) && list.every(isText);
  if (!Array.isArray(answers) || answers.length === 0) return 'answers are missing';
  if (!answers.every((answer) => isText(answer?.es) && isTextList(answer.words) && isTextList(answer.concepts))) {
    return 'each answer needs es, words and concepts';
  }
  if (!Array.isArray(steps) || !steps.every((step) => isText(step?.es) && isText(step.en) && isText(step.concept))) {
    return 'steps are missing, or one lacks es, en or concept';
  }
  return null;
}

function checkAnswer(answer, concepts, lexicon) {
  const problems = [];
  const report = (code, message) => problems.push({ code, message });

  const tokens = [];
  let unknownWord = false;
  for (const word of answer.words) {
    const { id, attached } = parseWord(word);
    const missing = [id, ...attached].filter((part) => !lexicon.has(part));
    if (missing.length > 0) {
      unknownWord = true;
      missing.forEach((part) => report('unknown-word', `"${part}" is not in the lexicon`));
    } else {
      tokens.push({ entry: lexicon.get(id), attached: attached.map((part) => lexicon.get(part)) });
    }
  }
  reportUnknownConcepts(answer.concepts, concepts, report);

  // With a word missing, these would only repeat the same mistake in other terms.
  if (!unknownWord) {
    const rebuilt = splitWords(tokens.map(writeToken).join(' ')).join(' ');
    const written = splitWords(answer.es).join(' ');
    if (rebuilt !== written) report('text-mismatch', `words give "${rebuilt}", but the text is "${written}"`);
    checkConstructions(tokens, answer, report);
  }

  const entries = tokens.flatMap(({ entry, attached }) => [entry, ...attached]);
  const wordTracks = entries.map((entry) => entryTrack(entry, concepts));
  return {
    track: unknownWord ? null : latest([...wordTracks, highestTrack(answer.concepts, concepts)]),
    usedConcepts: new Set([...entries.flatMap((entry) => entry.needs.flat()), ...answer.concepts]),
    text: splitWords(answer.es),
    tokens,
    problems,
  };
}

function writeToken({ entry, attached }) {
  return attachPronouns(entry.form, attached.map((pronoun) => pronoun.form));
}

/** Compare the constructions found in the words with the ones the author listed. */
function checkConstructions(tokens, { es, concepts: listed }, report) {
  const found = findConstructions(tokens, report);
  if (es.includes('?')) found.add(CONSTRUCTIONS.question);
  for (const id of found) {
    if (!listed.includes(id)) report('construction-not-listed', `uses "${id}", which is not listed`);
  }
  for (const id of Object.values(CONSTRUCTIONS)) {
    if (listed.includes(id) && !found.has(id)) {
      report('construction-not-present', `lists "${id}", but the words don't show it`);
    }
  }
}

function findConstructions(tokens, report) {
  const found = new Set();
  tokens.forEach((token, position) => {
    if (token.attached.length > 0) findAttached(token, found, report);
    if (isInfinitive(token.entry)) findVerbBefore(tokens, position, found, report);
    if (token.entry.type === 'object-pronoun') findPronounUse(tokens, position, found, report);
  });
  return found;
}

function findAttached(token, found, report) {
  const { entry, attached } = token;
  const allowed = isInfinitive(entry) && attached.length <= MAX_PRONOUNS
    && attached.every((pronoun) => pronoun.type === 'object-pronoun');
  if (!allowed) {
    report('bad-attachment', `"${writeToken(token)}": only one or two object pronouns on an infinitive are supported`);
    return;
  }
  found.add(CONSTRUCTIONS.pronounOnInfinitive);
  if (attached.length > 1) found.add(CONSTRUCTIONS.twoPronounsOnInfinitive);
}

function findVerbBefore(tokens, position, found, report) {
  const previous = tokens.slice(0, position).findLast(({ entry }) => !SKIPPED_BEFORE_INFINITIVE.includes(entry.type));
  if (!previous) return;
  if (previous.entry.type === 'verb') found.add(CONSTRUCTIONS.infinitiveAfterVerb);
  // "te quiero" is complete. "te quiero ver" is a pronoun before a verb, and must be written as one.
  if (previous.entry.type === 'expression') {
    report('expression-extended', `"${previous.entry.form}" is a complete expression, so no infinitive can follow it`);
  }
}

/** Look at a run of pronouns as a whole, from its first one: "me lo vende" is one run of two. */
function findPronounUse(tokens, position, found, report) {
  const isPronoun = (token) => token?.entry.type === 'object-pronoun';
  if (isPronoun(tokens[position - 1])) return;

  let end = position;
  while (isPronoun(tokens[end])) end += 1;
  const count = end - position;
  const next = tokens[end];

  if (count > MAX_PRONOUNS || !next || !isConjugated(next.entry)) {
    const run = tokens.slice(position, end).map(({ entry }) => entry.form).join(' ');
    report('misplaced-pronoun', `"${run}": only one or two pronouns, right before a conjugated verb, are supported`);
    return;
  }
  found.add(CONSTRUCTIONS.pronounBeforeVerb);
  if (count > 1) found.add(CONSTRUCTIONS.twoPronounsBeforeVerb);
}

/** Check the focus and the build steps, which describe the main answer. */
function checkTeaching({ focus, steps }, main, concepts) {
  const problems = [];
  const report = (code, message) => problems.push({ code, message });

  const mentioned = new Set([focus, ...steps.map((step) => step.concept)]);
  reportUnknownConcepts(mentioned, concepts, report);
  for (const id of mentioned) {
    if (concepts.has(id) && !main.usedConcepts.has(id)) {
      report('concept-not-used', `the main answer doesn't use "${id}"`);
    }
  }
  for (const step of steps) {
    if (!containsPhrase(main.text, splitWords(step.es))) {
      report('step-not-in-answer', `step "${step.es}" is not in the main answer`);
    }
  }
  if (!steps.some((step) => step.concept === focus)) {
    report('focus-has-no-step', `no step practises the focus "${focus}"`);
  }
  return problems;
}

function reportUnknownConcepts(ids, concepts, report) {
  for (const id of ids) {
    if (!concepts.has(id)) report('unknown-concept', `"${id}" is not a known concept`);
  }
}

function containsPhrase(text, phrase) {
  return phrase.length > 0
    && text.some((_word, start) => phrase.every((word, offset) => text[start + offset] === word));
}

function findAmbiguous(tokens, lexicon) {
  return tokens.flatMap(({ entry, attached }) => [entry, ...attached]).flatMap((entry) => {
    const others = [...lexicon.values()]
      .filter((other) => other.id !== entry.id && other.form === entry.form)
      .map((other) => other.id);
    return others.length > 0 ? [{ used: entry.id, others }] : [];
  });
}

/** Highest track, or null if any is unknown. Math.max alone would treat null as 0. */
function latest(tracks) {
  return tracks.includes(null) ? null : Math.max(...tracks);
}
