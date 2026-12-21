import { FLAGS, GRADES } from '../core/scheduler.js';
import { el, inDays } from './dom.js';

/**
 * @param {[string, string | null, string, number, number][]} answers the ones given in this session
 * @returns {{ answered: number, gotIt: number, slow: number, missed: number, missedConcepts: string[] }}
 */
export function summarize(answers) {
  const counted = answers.filter(([, , , , flags]) => !(flags & FLAGS.RETRY));
  const withGrade = (wanted) => counted.filter(([, , , grade]) => grade === wanted);
  return {
    answered: counted.length,
    gotIt: withGrade(GRADES.GOT_IT).length,
    slow: withGrade(GRADES.SLOW).length,
    missed: withGrade(GRADES.MISSED).length,
    missedConcepts: [...new Set(withGrade(GRADES.MISSED).map(([, , charged]) => charged))],
  };
}

/**
 * @param {Parameters<typeof summarize>[0]} answers
 * @param {(exerciseId: string) => number} trackOf
 * @returns {{ track: number, gotIt: number, answered: number }[]} in track order
 */
export function resultsByTrack(answers, trackOf) {
  const tracks = [...new Set(answers.map(([, exerciseId]) => trackOf(exerciseId)))].sort((a, b) => a - b);
  return tracks.map((track) => {
    const { gotIt, answered } = summarize(answers.filter(([, exerciseId]) => trackOf(exerciseId) === track));
    return { track, gotIt, answered };
  });
}

/** `trackResults` is given only for custom practice. */
export function summaryScreen({ totals, trackResults, missedTitles, daysToNext, onPracticeMissed, onUndo, onHome }) {
  return el('section', {},
    el('h2', { tabindex: -1 }, trackResults ? 'Your results' : 'Done for now'),
    el('p', {}, `${totals.answered} answered: ${totals.gotIt} got it, ${totals.slow} slow, ${totals.missed} missed.`),
    trackResults && el('ul', {}, trackResults.map(({ track, gotIt, answered }) => el('li', {},
      `Track ${track}: ${gotIt} of ${answered} got it`))),
    missedTitles.length > 0 && [
      el('h3', {}, 'Worth another look'),
      el('ul', {}, missedTitles.map((title) => el('li', {}, title))),
    ],
    daysToNext !== null && el('p', {}, `Your next review is ${inDays(daysToNext)}.`),
    el('p', { class: 'quiet' },
      onPracticeMissed && el('button', { type: 'button', onclick: onPracticeMissed }, 'Practice these'),
      el('button', { type: 'button', class: 'secondary', onclick: onHome }, 'Home'),
      onUndo && el('button', { type: 'button', class: 'outline secondary', onclick: onUndo }, 'Undo ', el('kbd', {}, 'U'))));
}
