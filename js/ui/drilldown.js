import { el, spanish } from './dom.js';

/**
 * Show a panel over the page. The browser keeps the keyboard inside it, closes it with Escape, and returns
 * focus to whatever opened it.
 *
 * @param {HTMLElement} root
 * @param {string} title in Spanish
 * @param {...(Node | string | null | false)} children
 */
function openPanel(root, title, ...children) {
  const dialog = el('dialog', {
    'aria-label': title,
    onclose: () => dialog.remove(),
    // Only the shaded area around the panel is the dialog itself; everything else is inside the article.
    onclick: ({ target }) => { if (target === dialog) dialog.close(); },
  }, el('article', {},
    el('h2', { lang: 'es', tabindex: -1, autofocus: true }, title),
    ...children,
    el('button', { type: 'button', onclick: () => dialog.close() }, 'Close')));
  root.append(dialog);
  dialog.showModal();
}

/**
 * A word: its meaning and form first, and how it is built when asked.
 *
 * @param {HTMLElement} root
 * @param {string} title
 * @param {ReturnType<typeof import('../core/drilldown.js').describeWord>} description
 * @param {{ es: string, en: string }[]} examples
 */
export function openWord(root, title, { parts, concepts }, examples) {
  const more = el('button', { type: 'button', class: 'secondary', onclick: () => {
    const details = el('div', { tabindex: -1 },
      concepts.map(conceptNote),
      exampleList(examples));
    more.replaceWith(details);
    details.focus();
  } }, 'More');
  openPanel(root, title,
    parts.map(({ form, gloss, lemma, kind }) => el('p', {}, parts.length > 1 && [spanish(form, 'strong'), ': '], gloss,
      (kind || lemma) && el('small', {}, kind, kind && lemma && ', ', lemma && ['from ', spanish(lemma)]))),
    more);
}

/** A part of a sentence: the idea behind it, and what often goes wrong with it. */
export function openPart(root, title, concept, mistakes, examples) {
  openPanel(root, title, conceptNote(concept), mistakeList(mistakes), exampleList(examples));
}

function conceptNote({ title, build, track }) {
  return el('div', {}, el('h3', {}, title), el('p', {}, build, el('small', {}, ` Track ${track}`)));
}

function mistakeList(mistakes) {
  return mistakes.length > 0 && [
    el('h3', {}, 'Common mistakes'),
    el('ul', {}, mistakes.map(({ prompt, right, wrong, why }) => el('li', {},
      prompt, el('br'), 'Wrong: ', spanish(wrong, 's'), el('br'), 'Right: ', spanish(right.es, 'strong'), el('small', {}, why)))),
  ];
}

function exampleList(examples) {
  return examples.length > 0 && [
    el('h3', {}, 'Other sentences'),
    el('ul', {}, examples.map(({ es, en }) => el('li', {}, spanish(es), el('small', {}, ` ${en}`)))),
  ];
}
