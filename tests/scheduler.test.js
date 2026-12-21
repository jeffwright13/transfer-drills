import { describe, expect, it } from 'vitest';
import { FLAGS, GRADES, daysUntilNext, rebuildSchedules, recordAnswer } from '../js/core/scheduler.js';
import { createProfile, validateProfile } from '../js/storage/profile.js';

const { MISSED, SLOW, GOT_IT, KNOWN } = GRADES;
const TODAY = '2027-01-10';
const newProfile = () => createProfile({ id: 'p1', name: 'Ana', finishedTrack: 14, today: '2027-01-01' });
const withConcept = (entry) => ({ ...newProfile(), concepts: { c: entry } });
const answer = (profile, grade, changes = {}) => recordAnswer(profile, {
  date: TODAY, exerciseId: 'ex-1', charged: 'c', grade, flags: 0, ...changes,
});
const at = (step, lastUp = '2027-01-01') => withConcept({ step, due: TODAY, lastUp });

describe('normal answers', () => {
  it.each([
    ['Got it', GOT_IT, { step: 1, due: '2027-01-11', lastUp: TODAY }],
    ['Slow', SLOW, { step: 1, due: '2027-01-11', lastUp: null }],
    ['Missed', MISSED, { step: 1, due: '2027-01-11', lastUp: null }],
    ['I know this', KNOWN, { step: 4, due: '2027-01-24', lastUp: TODAY }],
  ])('starts a new concept after %s', (_name, grade, expected) => {
    expect(answer(newProfile(), grade).concepts.c).toEqual(expected);
  });

  it.each([
    [1, 2, '2027-01-13'], [2, 3, '2027-01-17'], [3, 4, '2027-01-24'], [4, 5, '2027-02-09'], [5, 6, '2027-03-11'],
    [6, 6, '2027-03-11'],
  ])('Got it moves step %i to %i, due %s', (step, next, due) => {
    expect(answer(at(step), GOT_IT).concepts.c).toEqual({ step: next, due, lastUp: TODAY });
  });

  it.each([[1, '2027-01-11'], [3, '2027-01-17'], [6, '2027-03-11']])('Slow stays on step %i and repeats its interval', (step, due) => {
    expect(answer(at(step), SLOW).concepts.c).toEqual({ step, due, lastUp: '2027-01-01' });
  });

  it.each([[1, 1], [2, 1], [3, 1], [4, 2], [5, 3], [6, 4]])('Missed moves step %i down to %i, due tomorrow', (step, next) => {
    expect(answer(at(step), MISSED).concepts.c).toEqual({ step: next, due: '2027-01-11', lastUp: '2027-01-01' });
  });

  it('moves up at most once a day', () => {
    const once = answer(at(2), GOT_IT);
    expect(answer(once, GOT_IT).concepts).toEqual(once.concepts);
  });

  it('does not move up when the clock has gone back past the last rise', () => {
    const ahead = at(2, '2027-01-11');
    expect(answer(ahead, GOT_IT).concepts).toEqual(ahead.concepts);
  });

  it('leaves the original profile alone', () => {
    const before = at(2);
    const copy = structuredClone(before);
    answer(before, MISSED);
    expect(before).toEqual(copy);
  });
});

describe('answers that count differently', () => {
  it.each([['Got it', GOT_IT], ['Slow', SLOW], ['Missed', MISSED]])('a same-session retry never changes the schedule: %s', (_name, grade) => {
    const after = answer(at(3), grade, { flags: FLAGS.RETRY });
    expect(after.concepts).toEqual(at(3).concepts);
    expect(after.answers).toHaveLength(1);
  });

  it('free practice changes nothing, except that a miss is due tomorrow', () => {
    const later = withConcept({ step: 4, due: '2027-01-20', lastUp: '2027-01-06' });
    expect(answer(later, GOT_IT, { flags: FLAGS.FREE }).concepts).toEqual(later.concepts);
    expect(answer(later, SLOW, { flags: FLAGS.FREE }).concepts).toEqual(later.concepts);
    expect(answer(later, MISSED, { flags: FLAGS.FREE }).concepts.c).toEqual({ step: 4, due: '2027-01-11', lastUp: '2027-01-06' });
  });

  it('a free practice miss never postpones a concept that is already due', () => {
    expect(answer(at(3), MISSED, { flags: FLAGS.FREE }).concepts.c.due).toBe(TODAY);
  });

  it('free practice does not start a new concept', () => {
    expect(answer(newProfile(), MISSED, { flags: FLAGS.FREE }).concepts).toEqual({});
  });

  it('a missed part other than the focus moves down only if it is already scheduled', () => {
    expect(answer(at(4), MISSED, { flags: FLAGS.PART }).concepts.c.step).toBe(2);
    const after = answer(newProfile(), MISSED, { flags: FLAGS.PART });
    expect(after.concepts).toEqual({});
    expect(after.answers).toEqual([[TODAY, 'ex-1', 'c', MISSED, FLAGS.PART]]);
  });

  it('keeps word cards apart from concepts', () => {
    const after = answer(newProfile(), GOT_IT, { charged: 'word:c', exerciseId: null });
    expect(after.words.cards.c).toEqual({ step: 1, due: '2027-01-11', lastUp: TODAY });
    expect(after.concepts).toEqual({});
  });
});

it.each([
  ['a new concept', undefined, [1, 1, 1]],
  ['step 3', { step: 3, due: TODAY, lastUp: '2027-01-01' }, [1, 7, 14]],
  ['one already raised today', { step: 3, due: '2027-01-17', lastUp: TODAY }, [1, 7, 7]],
])('tells the learner when %s would come back', (_name, entry, expected) => {
  expect([MISSED, SLOW, GOT_IT].map((grade) => daysUntilNext(entry, grade, 0, TODAY))).toEqual(expected);
});

it('shows no interval when the answer changes nothing', () => {
  expect(daysUntilNext(undefined, GOT_IT, FLAGS.FREE, TODAY)).toBeNull();
  expect(daysUntilNext(undefined, MISSED, FLAGS.PART, TODAY)).toBeNull();
  const overdue = { step: 3, due: '2027-01-05', lastUp: null };
  expect(daysUntilNext(overdue, MISSED, FLAGS.FREE, TODAY)).toBeNull();
  expect(daysUntilNext(overdue, MISSED, FLAGS.RETRY, TODAY)).toBeNull();
  expect(daysUntilNext({ ...overdue, due: '2027-01-20' }, MISSED, FLAGS.FREE, TODAY)).toBe(1);
});

it('rebuilds the same schedules from the log, whatever was answered', () => {
  // A small repeatable random generator, so a failure can be reproduced.
  let seed = 7;
  const pick = (count) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * count);
  };
  let profile = newProfile();
  for (let count = 0; count < 400; count += 1) {
    profile = recordAnswer(profile, {
      date: `2027-0${1 + Math.floor(count / 100)}-${String(1 + pick(28)).padStart(2, '0')}`,
      exerciseId: `ex-${pick(9)}`,
      charged: ['a', 'b', 'c', 'word:a'][pick(4)],
      grade: 1 + pick(4),
      flags: pick(16),
    });
  }
  expect(rebuildSchedules(profile)).toEqual({ concepts: profile.concepts, cards: profile.words.cards });
  expect(validateProfile(profile)).toEqual([]);
});
