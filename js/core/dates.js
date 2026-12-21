const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Dates are "YYYY-MM-DD" text, which sorts correctly with < and >. The arithmetic is done in UTC, where every
// day has 24 hours, so daylight saving can't skip or repeat a day.
const toTime = (date) => Date.parse(`${date}T00:00:00Z`);

/**
 * @param {string} date
 * @param {number} days
 * @returns {string}
 */
export function addDays(date, days) {
  return new Date(toTime(date) + days * DAY_IN_MS).toISOString().slice(0, 10);
}

/** Whole days from one date to another. */
export function daysBetween(from, to) {
  return Math.round((toTime(to) - toTime(from)) / DAY_IN_MS);
}

/**
 * The calendar date where the learner is. toISOString() alone would give the date in London.
 *
 * @param {Date} now
 * @returns {string}
 */
export function localDate(now) {
  const twoDigits = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}
