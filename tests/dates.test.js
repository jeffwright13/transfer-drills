import { expect, it } from 'vitest';
import { addDays, localDate } from '../js/core/dates.js';

it.each([
  ['2027-01-31', 1, '2027-02-01'],
  ['2027-12-31', 1, '2028-01-01'],
  ['2028-02-28', 1, '2028-02-29'],
  ['2027-03-13', 3, '2027-03-16'], // US clocks go forward on the 14th
  ['2027-11-06', 60, '2028-01-05'], // and back on the 7th
])('%s plus %i days is %s', (date, days, expected) => expect(addDays(date, days)).toBe(expected));

it('uses the calendar date where the learner is, not in London', () => {
  expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  expect(localDate(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05');
  expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  expect(localDate(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
});
