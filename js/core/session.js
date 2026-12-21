import { checkExercise } from './checker.js';
import { FLAGS, GRADES, recordAnswer } from './scheduler.js';

/** A concept needs this many exercises before it is scheduled, or its sentences would soon be memorized. */
const MIN_EXERCISES = 4;
/** A retry isn't repeated, and custom practice is a test, so a miss there stays a miss. */
const WITHOUT_RETRY = ['retry', 'custom', 'ahead'];
const RETRY_GAP = { shortest: 3, choices: 3 };

/**
 * @typedef {object} QueueItem
 * @property {string} exerciseId
 * @property {string} focus
 * @property {'due' | 'new' | 'extra' | 'retry' | 'custom' | 'ahead'} kind
 * @property {number} flags
 */

/**
 * Everything the learner may see at their finished track. Later exercises are left out here, once, so nothing
 * that uses the catalog can show one.
 *
 * @param {object[]} exercises
 * @param {{ concepts: Map<string, object>, lexicon: Map<string, object> }} content
 * @param {number} finishedTrack
 */
export function createCatalog(exercises, content, finishedTrack) {
  const items = new Map();
  const byFocus = new Map();
  for (const exercise of exercises) {
    if (exercise.review?.status === 'draft') continue;
    const { track, answerTracks, problems } = checkExercise(exercise, content);
    if (problems.length > 0 || track > finishedTrack) continue;
    const answers = exercise.answers.filter((_answer, position) => answerTracks[position] <= finishedTrack);
    items.set(exercise.id, { ...exercise, answers, track });
    byFocus.set(exercise.focus, [...(byFocus.get(exercise.focus) ?? []), exercise.id]);
  }
  const trackOf = (conceptId) => content.concepts.get(conceptId).track;
  return { items, byFocus, trackOf, finishedTrack };
}

/** Scheduled concepts due today or earlier that can be practised now, most overdue first. */
function findDue(profile, catalog, today) {
  return Object.entries(profile.concepts)
    .filter(([id, { due }]) => due <= today && catalog.byFocus.has(id))
    .sort(([, a], [, b]) => a.due.localeCompare(b.due) || a.step - b.step)
    .map(([id]) => id);
}

/** @returns {number} */
export function countDue(profile, catalog, today) {
  return findDue(profile, catalog, today).length;
}

/**
 * Choose the exercises for a session (SPEC.md §5.3).
 *
 * @param {{ profile: object, catalog: ReturnType<typeof createCatalog>, today: string, random: () => number }} options
 * @returns {QueueItem[]}
 */
export function buildSession({ profile, catalog, today, random }) {
  const { newPerSession } = profile.settings;
  const byTrack = (a, b) => catalog.trackOf(a) - catalog.trackOf(b);
  const due = findDue(profile, catalog, today);
  const fresh = [...catalog.byFocus.keys()]
    .filter((id) => !Object.hasOwn(profile.concepts, id) && catalog.byFocus.get(id).length >= MIN_EXERCISES)
    .sort(byTrack)
    .slice(0, newPerSession);

  const picker = createPicker(profile, catalog, random);
  due.forEach((id) => picker.add(id, 'due', 0));
  fresh.forEach((id) => picker.add(id, 'new', 0));

  const stepOf = (id) => profile.concepts[id]?.step ?? 0;
  const weakestFirst = [...Object.keys(profile.concepts).filter((id) => catalog.byFocus.has(id)), ...fresh]
    .sort((a, b) => stepOf(a) - stepOf(b) || byTrack(a, b));
  picker.takeTurns(weakestFirst);
  return separateRepeats(picker.queue);
}

/** Fills a queue up to the session length, using each exercise once. */
function createPicker(profile, catalog, random) {
  const used = new Set();
  const lastShown = findLastShown(profile.answers);
  const queue = [];

  /** @returns {boolean} false if the queue is full or the concept has nothing left */
  function add(focus, kind, flags) {
    const choices = catalog.byFocus.get(focus).filter((id) => !used.has(id));
    if (choices.length === 0 || queue.length >= profile.settings.sessionLength) return false;
    const exerciseId = leastRecent(choices, lastShown, random);
    used.add(exerciseId);
    queue.push({ exerciseId, focus, kind, flags });
    return true;
  }

  function takeTurns(conceptIds) {
    let remaining = conceptIds;
    while (remaining.length > 0) remaining = remaining.filter((id) => add(id, 'extra', FLAGS.FREE));
  }

  return { queue, add, takeTurns };
}

/** Keep the order, but where two neighbours share a focus, bring the next different one forward. */
function separateRepeats(queue) {
  const waiting = [...queue];
  const ordered = [];
  while (waiting.length > 0) {
    const different = waiting.findIndex(({ focus }) => focus !== ordered.at(-1)?.focus);
    ordered.push(...waiting.splice(Math.max(different, 0), 1));
  }
  return ordered;
}

/** @returns {Map<string, string>} the date each exercise was last shown */
function findLastShown(answers) {
  const lastShown = new Map();
  for (const [date, exerciseId] of answers) {
    if (exerciseId !== null && date > (lastShown.get(exerciseId) ?? '')) lastShown.set(exerciseId, date);
  }
  return lastShown;
}

/** Never shown first, then shown longest ago. Ties are settled at random. */
function leastRecent(exerciseIds, lastShown, random) {
  const dateOf = (id) => lastShown.get(id) ?? '';
  const oldest = exerciseIds.map(dateOf).sort()[0];
  const tied = exerciseIds.filter((id) => dateOf(id) === oldest);
  return tied[Math.floor(random() * tied.length)];
}

/**
 * Practice of chosen concepts, outside the schedule.
 *
 * @param {{ profile: object, catalog: ReturnType<typeof createCatalog>, conceptIds: string[], random: () => number }} options
 * @returns {QueueItem[]}
 */
export function buildFreePractice({ profile, catalog, conceptIds, random }) {
  const picker = createPicker(profile, catalog, random);
  picker.takeTurns(conceptIds.filter((id) => catalog.byFocus.has(id)));
  return separateRepeats(picker.queue);
}

/**
 * A session on chosen tracks, finished or not, outside the schedule. A short one is shared among the tracks.
 *
 * @param {{ profile: object, catalog: ReturnType<typeof createCatalog>, tracks: number[], count: number,
 *   random: () => number }} options the catalog must reach the highest chosen track
 * @returns {QueueItem[]} "ahead" marks sentences past the finished track
 */
export function buildCustomPractice({ profile, catalog, tracks, count, random }) {
  const lastShown = findLastShown(profile.answers);
  let remaining = [...new Set(tracks)]
    .map((track) => [...catalog.items.values()].filter((item) => item.track === track).map(({ id }) => id));
  const chosen = [];
  while (chosen.length < count && remaining.some((ids) => ids.length > 0)) {
    remaining = remaining.map((ids) => {
      if (ids.length === 0 || chosen.length >= count) return ids;
      const next = leastRecent(ids, lastShown, random);
      chosen.push(next);
      return ids.filter((id) => id !== next);
    });
  }
  return separateRepeats(shuffle(chosen, random).map((exerciseId) => {
    const { focus, track } = catalog.items.get(exerciseId);
    return { exerciseId, focus, kind: track > profile.finishedTrack ? 'ahead' : 'custom', flags: FLAGS.FREE };
  }));
}

function shuffle(list, random) {
  const waiting = [...list];
  return list.map(() => waiting.splice(Math.floor(random() * waiting.length), 1)[0]);
}

/**
 * Start practising a queue. Practice states are never changed; each grade makes a new one.
 *
 * @param {{ profile: object, queue: QueueItem[] }} options
 */
export function startPractice({ profile, queue }) {
  return practiceState(profile, queue, 0, null);
}

function practiceState(profile, queue, position, previous) {
  return { profile, queue, position, isDone: position >= queue.length, previous };
}

/**
 * Grade the current exercise and move on.
 *
 * @param {ReturnType<typeof startPractice>} state
 * @param {{ grade: number, charged?: string }} result `charged` is the part a miss is blamed on, if not the focus
 * @param {{ catalog: ReturnType<typeof createCatalog>, today: string, random: () => number }} tools
 */
export function gradeCurrent(state, { grade, charged }, { catalog, today, random }) {
  const { profile, queue, position } = state;
  const item = queue[position];
  const isMiss = grade === GRADES.MISSED;
  const blamed = isMiss && charged ? charged : item.focus;
  const isFirst = !profile.answers.some(([, exerciseId]) => exerciseId === item.exerciseId);
  const flags = item.flags | (isFirst ? FLAGS.FIRST : 0) | (blamed === item.focus ? 0 : FLAGS.PART);

  const after = recordAnswer(profile, { date: today, exerciseId: item.exerciseId, charged: blamed, grade, flags });
  const nextQueue = isMiss && !WITHOUT_RETRY.includes(item.kind)
    ? withRetry(queue, position, blamed, { answers: after.answers, catalog, random })
    : queue;
  return practiceState(after, nextQueue, position + 1, { ...state, previous: null });
}

/** Reverse the last grade, including the schedule and the log. */
export function undo(state) {
  return state.previous ?? state;
}

function withRetry(queue, position, focus, { answers, catalog, random }) {
  const current = queue[position].exerciseId;
  const upcoming = new Map(queue.slice(position + 1).map(({ exerciseId, kind }) => [exerciseId, kind]));
  const others = (catalog.byFocus.get(focus) ?? []).filter((id) => id !== current);
  const unplanned = others.filter((id) => !upcoming.has(id));
  // Only extra practice may be moved forward. A due or new review counts, and a retry doesn't.
  const movable = others.filter((id) => upcoming.get(id) === 'extra');
  const choices = [unplanned, movable, [current]].find((list) => list.length > 0);
  const exerciseId = leastRecent(choices, findLastShown(answers), random);

  const next = queue.filter((item, index) => index <= position || item.exerciseId !== exerciseId);
  const gap = RETRY_GAP.shortest + Math.floor(random() * RETRY_GAP.choices);
  next.splice(position + gap, 0, { exerciseId, focus, kind: 'retry', flags: FLAGS.RETRY });
  return next;
}
