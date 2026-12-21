import { GRADES } from '../core/scheduler.js';
import { el, inDays, spanish } from './dom.js';

const KIND_LABELS = { due: 'Review', new: 'New', extra: 'Extra practice', retry: 'Once more' };
const GRADE_BUTTONS = [
  { grade: GRADES.MISSED, key: '1', label: 'Missed' },
  { grade: GRADES.SLOW, key: '2', label: 'Slow' },
  { grade: GRADES.GOT_IT, key: '3', label: 'Got it' },
];

/** The parts a miss can be blamed on: one per concept, in sentence order. */
export function blameableParts({ steps }) {
  return steps.filter((step, position) => steps.findIndex(({ concept }) => concept === step.concept) === position);
}

/**
 * One prompt. `phase` is "prompt", then "answer", then "blame" if a miss has more than one possible cause.
 */
export function practiceScreen(view) {
  const { exercise, kind, position, total, phase, onUndo, onFinish } = view;
  return el('section', { class: 'practice' },
    el('p', {}, el('small', {}, `${position + 1} of ${total} · ${KIND_LABELS[kind]}`)),
    el('h2', { tabindex: -1 }, exercise.prompt),
    exercise.cues?.length > 0 && el('p', { class: 'cues' }, `(${exercise.cues.join('; ')})`),
    phase === 'prompt' && el('button', { type: 'button', 'data-key': 'reveal', onclick: view.onReveal }, 'Reveal ', el('kbd', {}, 'Space')),
    phase !== 'prompt' && answer(exercise, phase === 'answer'),
    phase === 'answer' && gradeButtons(view),
    phase === 'blame' && blameButtons(view),
    phase !== 'prompt' && el('p', {}, el('small', {},
      el('a', { href: view.reportUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Report a problem on GitHub'))),
    el('p', { class: 'quiet' },
      onUndo && el('button', { type: 'button', class: 'outline secondary', onclick: onUndo }, 'Undo ', el('kbd', {}, 'U')),
      el('button', { type: 'button', class: 'outline secondary', onclick: onFinish }, 'Finish now')));
}

function answer({ answers: [main, ...others], steps, track }, showSteps) {
  return el('div', { class: 'answer', 'aria-live': 'polite' },
    spanish(main.es, 'p'),
    others.length > 0 && el('p', {}, 'Also: ', others.flatMap(({ es }, position) => [position > 0 && ' / ', spanish(es)])),
    showSteps && el('ul', {}, steps.map(({ es, en }) => el('li', {}, spanish(es, 'strong'), `: ${en}`))),
    el('p', {}, el('small', {}, `Track ${track}`)));
}

function gradeButtons({ intervals, onGrade }) {
  return el('div', { class: 'grades', role: 'group', 'aria-label': 'How did it go?' },
    GRADE_BUTTONS.map(({ grade, key, label }) => el('button', { type: 'button', onclick: () => onGrade(grade) },
      `${label} `, el('kbd', {}, key),
      intervals[grade] !== null && el('small', {}, ` ${inDays(intervals[grade])}`))));
}

function blameButtons({ exercise, ruleName, onBlame, onBack }) {
  return el('div', {},
    el('h3', {}, 'Which part went wrong?'),
    el('div', { class: 'parts' },
      blameableParts(exercise).map(({ es, en, concept }) => el('button', {
        type: 'button', class: 'outline', 'data-focus': concept === exercise.focus && 'part', onclick: () => onBlame(concept),
      }, spanish(es, 'strong'), `: ${en}`, ruleName(concept) && el('small', {}, ruleName(concept)))),
      // The app can't tell what went wrong, so this counts against what the sentence is mainly practising.
      el('button', { type: 'button', class: 'outline', onclick: () => onBlame(exercise.focus) }, 'Something else / not sure')),
    el('button', { type: 'button', class: 'outline secondary', onclick: onBack }, 'Back'));
}
