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

export function summaryScreen({ totals, missedTitles, daysToNext, onPracticeMissed, onUndo, onHome }) {
  return el('section', {},
    el('h2', { tabindex: -1 }, 'Done for now'),
    el('p', {}, `${totals.answered} answered: ${totals.gotIt} got it, ${totals.slow} slow, ${totals.missed} missed.`),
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
