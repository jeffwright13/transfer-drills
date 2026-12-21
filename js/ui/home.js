import { count, el, inDays } from './dom.js';
import { trackPicker } from './setup.js';

/**
 * @param {{ finishedTrack: number, due: number, daysToNext: number | null, available: number,
 *   coverage: { first: number, last: number } | null, onStart: () => void,
 *   onCustom: () => void, onTrack: (track: number) => void }} view
 */
export function homeScreen({ finishedTrack, due, daysToNext, available, coverage, onStart, onCustom, onTrack }) {
  return el('section', {},
    el('h2', { tabindex: -1 }, 'Practice'),
    available > 0
      ? [
        el('p', {}, reviewMessage(due, daysToNext)),
        el('button', { type: 'button', onclick: onStart }, 'Start'),
      ]
      : el('p', {}, `There are no sentences for track ${finishedTrack} yet.`,
        coverage && ` The first ones need track ${coverage.first}.`),
    coverage && el('p', {}, el('button', { type: 'button', class: 'outline', onclick: onCustom }, 'Custom practice')),
    trackPicker(finishedTrack, ({ target }) => onTrack(Number(target.value))),
    coverage && finishedTrack > coverage.last
      && el('p', {}, el('small', {}, `Sentences so far cover tracks ${coverage.first} to ${coverage.last}.`)));
}

function reviewMessage(due, daysToNext) {
  if (due > 0) return `${count(due, 'review')} due.`;
  if (daysToNext === null) return 'Read the English, say the Spanish aloud, then check yourself.';
  return `Nothing is due. Your next review is ${inDays(daysToNext)}, but you can still practice.`;
}
