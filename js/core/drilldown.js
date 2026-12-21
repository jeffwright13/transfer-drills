import { CONSTRUCTIONS } from './checker.js';
import { highestTrack } from './curriculum.js';
import { attachPronouns, parseWord } from './lexicon.js';

const MAX_EXAMPLES = 3;

const FORMS = {
  inf: '"to" form',
  'pres.1s': '"I"',
  'pres.2s': 'informal "you"',
  'pres.3s': '"he", "she", "it" or formal "you"',
  'pres.3p': '"they" or plural "you"',
};
const KINDS = { question: 'question word', other: null };

/**
 * Pair the words of an answer with their entries, so that each can be opened. Joining the pieces with spaces
 * gives the answer back.
 *
 * @param {{ es: string, words: string[] }} answer already accepted by the checker
 * @param {Map<string, import('./lexicon.js').LexiconEntry>} lexicon
 * @returns {{ before: string, text: string, after: string, word: string }[]} `before` and `after` are punctuation
 */
export function splitAnswer({ es, words }, lexicon) {
  const written = es.split(' ');
  return words.map((word) => {
    const { id, attached } = parseWord(word);
    const form = attachPronouns(lexicon.get(id).form, attached.map((pronoun) => lexicon.get(pronoun).form));
    const text = written.splice(0, form.split(' ').length).join(' ');
    const [, before, middle, after] = text.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
    return { before, text: middle, after, word };
  });
}

/**
 * What a word means and how it is built, using only what the learner has been taught.
 *
 * @param {string} word an annotation such as "vender:inf+lo:obj"
 * @param {{ concepts: Map<string, object>, lexicon: Map<string, object> }} content
 * @param {number} finishedTrack
 * @returns {{ parts: { form: string, gloss: string, lemma: string | null, kind: string | null }[], concepts: object[] }}
 *   `lemma` is null when it is the same as the form
 */
export function describeWord(word, { concepts, lexicon }, finishedTrack) {
  const { id, attached } = parseWord(word);
  const entries = [id, ...attached].map((entryId) => lexicon.get(entryId));
  const conceptIds = entries.flatMap((entry) => bestRoute(entry, concepts, finishedTrack));
  if (attached.length > 0) {
    conceptIds.push(attached.length > 1 ? CONSTRUCTIONS.twoPronounsOnInfinitive : CONSTRUCTIONS.pronounOnInfinitive);
  }
  return {
    parts: entries.map(({ id: entryId, form, gloss, lemma, type }) => ({
      form, gloss, lemma: lemma === form ? null : lemma, kind: describeKind(entryId, type),
    })),
    concepts: [...new Set(conceptIds)].map((conceptId) => concepts.get(conceptId)),
  };
}

/** The latest route the learner has reached, because a rule explains more than a memorized expression. */
function bestRoute({ needs }, concepts, finishedTrack) {
  const trackOf = (route) => highestTrack(route, concepts);
  return needs.filter((route) => trackOf(route) <= finishedTrack).sort((a, b) => trackOf(b) - trackOf(a))[0];
}

function describeKind(entryId, type) {
  const form = type === 'verb' && FORMS[entryId.split(':')[1]];
  if (form) return `verb, ${form}`;
  return type in KINDS ? KINDS[type] : type.replace('-', ' ');
}

/**
 * Other sentences with a word: the same form first, then other forms of it.
 *
 * @param {string} word
 * @param {{ catalog: object, lexicon: Map<string, object>, hidden: string[] }} options `hidden` lists exercises not
 *   to show, such as the ones still to come in a session
 * @returns {{ id: string, es: string, en: string }[]}
 */
export function examplesOfWord(word, { catalog, lexicon, hidden }) {
  const { id } = parseWord(word);
  const { lemma } = lexicon.get(id);
  const answersWith = (matches) => findAnswers(catalog, hidden, ({ words }) => entriesIn(words).some(matches));
  const sameForm = answersWith((entryId) => entryId === id);
  const sameWord = answersWith((entryId) => lexicon.get(entryId).lemma === lemma);
  const shown = new Set(sameForm.map((example) => example.id));
  return [...sameForm, ...sameWord.filter((example) => !shown.has(example.id))].slice(0, MAX_EXAMPLES);
}

/** Other sentences that use a concept, whether as the focus, in a build step, or in one of their words. */
export function examplesOfConcept(conceptId, { catalog, lexicon, hidden }) {
  const isReached = (route) => route.every((id) => catalog.trackOf(id) <= catalog.finishedTrack);
  const inWords = (words) => entriesIn(words)
    .some((entryId) => lexicon.get(entryId).needs.some((route) => route.includes(conceptId) && isReached(route)));
  return findAnswers(catalog, hidden, ({ words, concepts }, { focus, steps }, isMain) => concepts.includes(conceptId)
    || (isMain && (focus === conceptId || steps.some(({ concept }) => concept === conceptId))) || inWords(words))
    .slice(0, MAX_EXAMPLES);
}

const entriesIn = (words) => words.flatMap((word) => word.split('+'));

/** The first matching answer of each exercise. */
function findAnswers({ items }, hidden, matches) {
  const found = [];
  for (const exercise of items.values()) {
    if (hidden.includes(exercise.id)) continue;
    const answer = exercise.answers.find((each, position) => matches(each, exercise, position === 0));
    if (answer) found.push({ id: exercise.id, es: answer.es, en: exercise.prompt });
  }
  return found;
}
