import { addDays, daysBetween } from './dates.js';

export const GRADES = { MISSED: 1, SLOW: 2, GOT_IT: 3, KNOWN: 4 };

/** Added together in each logged answer. Saved data depends on these numbers, so they never change. */
export const FLAGS = { FIRST: 1, RETRY: 2, FREE: 4, PART: 8 };

const INTERVALS = [1, 3, 7, 14, 30, 60];
const FIRST_STEP = 1;
const LAST_STEP = INTERVALS.length;
const KNOWN_STEP = 4;
const MISS_PENALTY = 2;
const CARD_PREFIX = 'word:';

/**
 * @typedef {object} Schedule
 * @property {number} step 1 to 6
 * @property {string} due
 * @property {string | null} lastUp the last date the step went up
 */

/** @returns {Schedule} */
function onStep(step, today, lastUp) {
  return { step, due: addDays(today, INTERVALS[step - 1]), lastUp };
}

/**
 * The rules in SPEC.md §5.2.
 *
 * @param {Schedule | undefined} current
 * @param {number} grade
 * @param {number} flags
 * @param {string} today
 * @returns {Schedule | undefined} undefined if this answer doesn't start a schedule
 */
function nextSchedule(current, grade, flags, today) {
  if (flags & FLAGS.RETRY) return current;
  if (flags & FLAGS.FREE) {
    if (!current || grade !== GRADES.MISSED) return current;
    const tomorrow = addDays(today, 1);
    return { ...current, due: current.due < tomorrow ? current.due : tomorrow };
  }
  if (flags & FLAGS.PART && !current) return undefined;

  const lastUp = current?.lastUp ?? null;
  switch (grade) {
    case GRADES.KNOWN:
      return onStep(KNOWN_STEP, today, today);
    case GRADES.GOT_IT:
      if (!current) return onStep(FIRST_STEP, today, today);
      // Also true when the clock has gone back, so travelling west can't add a second step.
      if (lastUp !== null && lastUp >= today) return current;
      return onStep(Math.min(current.step + 1, LAST_STEP), today, today);
    case GRADES.SLOW:
      return onStep(current?.step ?? FIRST_STEP, today, lastUp);
    default:
      return { ...onStep(FIRST_STEP, today, lastUp), step: Math.max((current?.step ?? 0) - MISS_PENALTY, FIRST_STEP) };
  }
}

/** Apply one logged answer to a pair of schedule lists, returning new lists. */
function applyAnswer(schedules, [date, , charged, grade, flags]) {
  const isCard = charged.startsWith(CARD_PREFIX);
  const list = isCard ? 'cards' : 'concepts';
  const id = isCard ? charged.slice(CARD_PREFIX.length) : charged;
  const next = nextSchedule(schedules[list][id], grade, flags, date);
  return next ? { ...schedules, [list]: { ...schedules[list], [id]: next } } : schedules;
}

/**
 * Log an answer and update the schedule.
 *
 * @param {object} profile not changed
 * @param {{ date: string, exerciseId: string | null, charged: string, grade: number, flags: number }} answer
 *   `charged` is a concept id, or "word:" and a key for a word card
 * @returns {object} the new profile
 */
export function recordAnswer(profile, { date, exerciseId, charged, grade, flags }) {
  const row = [date, exerciseId, charged, grade, flags];
  const { concepts, cards } = applyAnswer({ concepts: profile.concepts, cards: profile.words.cards }, row);
  return { ...profile, concepts, words: { ...profile.words, cards }, answers: [...profile.answers, row] };
}

/**
 * Work the schedules out again from the log. They must always match the saved ones.
 *
 * @param {object} profile
 * @returns {{ concepts: Record<string, Schedule>, cards: Record<string, Schedule> }}
 */
export function rebuildSchedules({ answers, base }) {
  return answers.reduce(applyAnswer, { concepts: base.concepts, cards: base.cards });
}

/**
 * @param {Schedule | undefined} current
 * @param {number} grade
 * @param {number} flags
 * @param {string} today
 * @returns {number | null} days until the next review, or null if this answer wouldn't change it
 */
export function daysUntilNext(current, grade, flags, today) {
  if (flags & FLAGS.RETRY) return null;
  const next = nextSchedule(current, grade, flags, today);
  if (!next || (flags & FLAGS.FREE && next.due === current.due)) return null;
  return daysBetween(today, next.due);
}
