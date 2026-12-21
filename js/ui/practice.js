import { GRADES } from '../core/scheduler.js';
import { el, inDays, spanish } from './dom.js';

const KIND_LABELS = {
  due: 'Review', new: 'New', extra: 'Extra practice', retry: 'Once more', custom: 'Custom practice', ahead: 'Looking ahead',
};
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
    phase !== 'prompt' && answer(view),
    phase === 'answer' && gradeButtons(view),
    phase === 'blame' && blameButtons(view),
    phase !== 'prompt' && el('p', {}, el('small', {},
      el('a', { href: view.reportUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Report a problem on GitHub'))),
    el('p', { class: 'quiet' },
      onUndo && el('button', { type: 'button', class: 'outline secondary', onclick: onUndo }, 'Undo ', el('kbd', {}, 'U')),
      el('button', { type: 'button', class: 'outline secondary', onclick: onFinish }, 'Finish now')));
}

function answer({ exercise, phase, splitWords, onWord, onPart }) {
  const { answers: [main, ...others], steps, track } = exercise;
  const words = (each) => splitWords(each).map(({ before, text, after, word }, position) => [
    position > 0 && ' ', before, opener(text, () => onWord(text, word)), after,
  ]);
  return el('div', { class: 'answer', 'aria-live': 'polite' },
    el('p', { lang: 'es' }, words(main)),
    others.length > 0 && el('p', {}, 'Also: ', others.map((other, position) => [position > 0 && ' / ', el('span', { lang: 'es' }, words(other))])),
    phase === 'answer' && el('ul', {}, steps.map(({ es, en, concept }) => el('li', {},
      el('strong', { lang: 'es' }, opener(es, () => onPart(es, concept))), `: ${en}`))),
    phase === 'answer' && el('p', {}, el('small', {}, 'Select a word or part to see more.')),
    el('p', {}, el('small', {}, `Track ${track}`)));
}

/** Text that opens more about itself. */
function opener(text, onclick) {
  return el('button', { type: 'button', class: 'opener', onclick }, text);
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
