/**
 * Create an element. Children are added as text or elements, never parsed as HTML, so a profile name or an
 * imported word can't inject anything.
 *
 * @param {string} tag
 * @param {Record<string, unknown>} [options] attributes, or handlers such as `onclick`. False, null and
 *   undefined are left out
 * @param {...(Node | string | null | undefined | false | (Node | string | null | undefined | false)[])} children
 * @returns {HTMLElement}
 */
export function el(tag, options = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(options)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? '' : String(value));
  }
  element.append(...children.flat(Infinity).filter((child) => child !== undefined && child !== null && child !== false));
  return element;
}

/** Spanish text, marked so that browsers and screen readers pronounce it as Spanish. */
export function spanish(text, tag = 'span') {
  return el(tag, { lang: 'es' }, text);
}

/** @returns {string} "1 review", "2 reviews" */
export function count(number, noun) {
  return `${number} ${noun}${number === 1 ? '' : 's'}`;
}

/** @param {number} days */
export function inDays(days) {
  if (days <= 0) return 'today';
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}
