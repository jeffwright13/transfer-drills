import { describe, expect, it } from 'vitest';
import { FLAGS, GRADES } from '../js/core/scheduler.js';
import { buildCustomPractice, buildFreePractice, buildSession, countDue, createCatalog, gradeCurrent, startPractice, undo } from '../js/core/session.js';
import { createProfile } from '../js/storage/profile.js';
import { indexById } from '../js/core/curriculum.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';

const content = { concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON) };
const TODAY = '2027-01-10';
const random = () => 0;

/** Several exercises for one concept. They repeat the same sentence, which the session builder never looks at. */
const several = (count, prefix, es, words, focus, concepts = []) => Array.from({ length: count }, (_empty, number) => ({
  id: `${prefix}${number + 1}`, size: 'sentence', prompt: 'A prompt.',
  answers: [{ es, words, concepts }], focus, steps: [{ es, en: 'x', concept: focus }],
}));
const LEGAL = several(5, 'legal', 'Legal.', ['legal:adj'], 'al-words');
const GO = several(4, 'go', 'Voy a vender.', ['ir-a:pres.1s', 'vender:inf'], 'voy-a', ['inf-after-verb']);
const EAT = several(4, 'eat', 'Como.', ['comer:pres.1s'], 'pres-o');
const NO = several(3, 'no', 'No.', ['no:adv'], 'word-no');
const ALL = [...LEGAL, ...GO, ...EAT, ...NO];

const catalogAt = (finishedTrack, exercises = ALL) => createCatalog(exercises, content, finishedTrack);
const profileWith = (changes = {}) => ({
  ...createProfile({ id: 'p1', name: 'Ana', finishedTrack: 14, today: '2027-01-01' }), ...changes,
});
const due = (step = 1, date = TODAY) => ({ step, due: date, lastUp: null });
const build = (profile, catalog = catalogAt(14)) => buildSession({ profile, catalog, today: TODAY, random });

describe('createCatalog', () => {
  it('never contains an exercise past the finished track, at any track', () => {
    for (let track = 1; track <= 90; track += 1) {
      for (const item of catalogAt(track).items.values()) expect(item.track).toBeLessThanOrEqual(track);
    }
    expect(catalogAt(11).items.size).toBe(8);
    expect(catalogAt(12).items.size).toBe(16);
  });

  it('shows an alternative answer only once its track is reached', () => {
    const [exercise] = several(1, 'x', 'Quiero vender.', ['querer:pres.1s', 'vender:inf'], 'expr-quiero', ['inf-after-verb']);
    exercise.answers.push({ es: 'Quiero vender para mí.', words: ['querer:pres.1s', 'vender:inf', 'para-mí:expr'], concepts: ['inf-after-verb'] });
    expect(catalogAt(14, [exercise]).items.get('x1').answers.map(({ es }) => es)).toEqual(['Quiero vender.']);
    expect(catalogAt(39, [exercise]).items.get('x1').answers).toHaveLength(2);
  });

  it('leaves out drafts', () => {
    const withStatus = (status) => catalogAt(90, [{ ...LEGAL[0], review: { status } }]).items.size;
    expect([withStatus('draft'), withStatus('checked'), withStatus('approved')]).toEqual([0, 1, 1]);
  });

  it('leaves out an exercise the checker refuses', () => {
    expect(catalogAt(90, [{ ...LEGAL[0], focus: 'voy-a' }]).items.size).toBe(0);
  });
});

describe('buildSession', () => {
  it('puts due concepts first, most overdue first', () => {
    const profile = profileWith({ concepts: { 'al-words': due(1, TODAY), 'voy-a': due(3, '2027-01-02'), 'pres-o': due(1, '2027-01-11') } });
    const session = build(profile);
    expect(session.slice(0, 2).map(({ focus, kind }) => [focus, kind])).toEqual([['voy-a', 'due'], ['al-words', 'due']]);
  });

  it('adds new concepts in track order, up to the limit, and only with four exercises', () => {
    const profile = profileWith();
    profile.settings.newPerSession = 2;
    const fresh = build(profile).filter(({ kind }) => kind === 'new');
    expect(fresh.map(({ focus }) => focus)).toEqual(['al-words', 'pres-o']);
    profile.settings.newPerSession = 9;
    expect(build(profile).filter(({ kind }) => kind === 'new').map(({ focus }) => focus)).toEqual(['al-words', 'pres-o', 'voy-a']);
  });

  it('fills up with extra practice, without repeating an exercise', () => {
    const session = build(profileWith());
    expect(session.filter(({ kind }) => kind === 'extra').every(({ flags }) => flags & FLAGS.FREE)).toBe(true);
    expect(new Set(session.map(({ exerciseId }) => exerciseId)).size).toBe(session.length);
    expect(session).toHaveLength(13); // every exercise of the three concepts
  });

  it('gives extra practice to the weakest concepts first', () => {
    const profile = profileWith({ concepts: { 'al-words': due(5, '2027-02-01'), 'voy-a': due(1, '2027-01-11') } });
    profile.settings = { ...profile.settings, newPerSession: 0, sessionLength: 1 };
    expect(build(profile)).toMatchObject([{ focus: 'voy-a', kind: 'extra' }]);
  });

  it('stops at the session length, leaving the rest due', () => {
    const profile = profileWith({ concepts: { 'al-words': due(), 'voy-a': due(), 'pres-o': due() } });
    profile.settings.sessionLength = 2;
    expect(build(profile)).toHaveLength(2);
    expect(countDue(profile, catalogAt(14), TODAY)).toBe(3);
  });

  it('prefers an exercise never shown, then the one shown longest ago', () => {
    const shown = (id, date) => [date, id, 'al-words', 3, 0];
    const profile = profileWith({ concepts: { 'al-words': due() } });
    profile.settings = { ...profile.settings, newPerSession: 0, sessionLength: 1 };
    profile.answers = [shown('legal1', '2027-01-03'), shown('legal2', '2027-01-02'), shown('legal3', '2027-01-05'), shown('legal4', '2027-01-06')];
    expect(build(profile)[0].exerciseId).toBe('legal5');
    // The last row has an earlier date, as happens when the clock goes back.
    profile.answers.push(shown('legal5', '2027-01-07'), shown('legal2', '2027-01-08'), shown('legal4', '2027-01-01'));
    expect(build(profile)[0].exerciseId).toBe('legal1');
  });

  it('avoids the same focus twice in a row while there is a choice', () => {
    const session = build(profileWith());
    const repeats = session.filter(({ focus }, position) => position > 0 && session[position - 1].focus === focus);
    expect(repeats).toHaveLength(0);
  });

  it('separates a due review from extra practice of the same concept', () => {
    // "al-words" is reviewed last and is also the weakest, so extra practice would start with it.
    const profile = profileWith({ concepts: { 'voy-a': due(4, '2027-01-02'), 'al-words': due(1) } });
    profile.settings.newPerSession = 0;
    expect(build(profile).slice(0, 4).map(({ focus }) => focus)).toEqual(['voy-a', 'al-words', 'voy-a', 'al-words']);
  });

  it('keeps hidden concepts out when the finished track is lowered', () => {
    const profile = profileWith({ concepts: { 'pres-o': due(), 'al-words': due() } });
    expect(build(profile, catalogAt(3)).map(({ focus }) => focus)).not.toContain('pres-o');
    expect(countDue(profile, catalogAt(3), TODAY)).toBe(1);
  });

  it('is empty when nothing is available', () => expect(build(profileWith(), catalogAt(1))).toEqual([]));
});

describe('buildFreePractice', () => {
  const free = (conceptIds, profile = profileWith()) => buildFreePractice({ profile, catalog: catalogAt(14), conceptIds, random });

  it('takes turns among the chosen concepts, and changes no schedules', () => {
    const queue = free(['al-words', 'voy-a']);
    expect(queue.slice(0, 4).map(({ focus }) => focus)).toEqual(['al-words', 'voy-a', 'al-words', 'voy-a']);
    expect(queue).toHaveLength(9);
    expect(queue.every(({ kind, flags }) => kind === 'extra' && flags === FLAGS.FREE)).toBe(true);
  });

  it('stops at the session length, and skips concepts with no exercises of their own', () => {
    const profile = profileWith();
    profile.settings.sessionLength = 3;
    expect(free(['inf-after-verb', 'al-words'], profile)).toHaveLength(3);
    expect(free(['inf-after-verb'])).toEqual([]);
  });

  it('can be practised', () => {
    const queue = free(['al-words']);
    expect(startPractice({ profile: profileWith(), queue })).toMatchObject({ queue, position: 0, isDone: false });
  });
});

describe('buildCustomPractice', () => {
  // Tracks: "al" 2, "no" 2, "voy a" and "eat" 12.
  const custom = (tracks, count, { finishedTrack = 14, answers = [], pick = random } = {}) => buildCustomPractice({
    profile: profileWith({ finishedTrack, answers }), catalog: catalogAt(14), tracks, count, random: pick,
  });
  const tracksOf = (queue) => queue.map(({ exerciseId }) => catalogAt(14).items.get(exerciseId).track);

  it('uses only the chosen tracks', () => {
    expect(new Set(tracksOf(custom([2], 50)))).toEqual(new Set([2]));
    expect(custom([2], 50)).toHaveLength(LEGAL.length + NO.length);
    expect(custom([5], 50)).toEqual([]);
    expect(custom([2, 2], 50)).toHaveLength(LEGAL.length + NO.length);
  });

  it('shares a short session among the tracks, without repeats', () => {
    const queue = custom([2, 12], 6);
    expect(tracksOf(queue).filter((track) => track === 2)).toHaveLength(3);
    expect(new Set(queue.map(({ exerciseId }) => exerciseId)).size).toBe(6);
  });

  it('prefers sentences never shown', () => {
    const answers = [...LEGAL, ...NO].slice(1).map(({ id, focus }) => ['2027-01-02', id, focus, 3, 0]);
    expect(custom([2], 1, { answers })[0].exerciseId).toBe('legal1');
  });

  it('mixes the order', () => {
    let seed = 3;
    const pick = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    expect(tracksOf(custom([2, 12], 50, { pick })).join()).not.toBe(tracksOf(custom([2, 12], 50, { pick })).join());
  });

  it('marks what is past the finished track, and is always free practice', () => {
    const queue = custom([2, 12], 50, { finishedTrack: 5 });
    queue.forEach(({ exerciseId, kind, flags }) => {
      expect(kind).toBe(catalogAt(14).items.get(exerciseId).track > 5 ? 'ahead' : 'custom');
      expect(flags).toBe(FLAGS.FREE);
    });
  });

  it('does not repeat a miss, change a rising schedule, or schedule anything new', () => {
    const profile = profileWith({ finishedTrack: 5, concepts: { 'al-words': due(3, '2027-01-20') } });
    let state = startPractice({ profile, queue: buildCustomPractice({ profile, catalog: catalogAt(14), tracks: [2, 12], count: 50, random }) });
    const total = state.queue.length;
    while (!state.isDone) state = gradeCurrent(state, { grade: GRADES.GOT_IT }, { catalog: catalogAt(14), today: TODAY, random });
    expect(state.profile.concepts).toEqual(profile.concepts);
    state = startPractice({ profile, queue: state.queue });
    while (!state.isDone) state = gradeCurrent(state, { grade: GRADES.MISSED }, { catalog: catalogAt(14), today: TODAY, random });
    expect(state.queue).toHaveLength(total);
    expect(state.profile.concepts).toEqual({ 'al-words': { ...due(3), due: '2027-01-11' } });
  });
});

describe('practice', () => {
  const start = (concepts = { 'al-words': due(3), 'voy-a': due(3) }, settings = { newPerSession: 0 }) => {
    const profile = profileWith({ concepts });
    profile.settings = { ...profile.settings, ...settings };
    const queue = buildSession({ profile, catalog: catalogAt(14), today: TODAY, random });
    return startPractice({ profile, queue });
  };
  const tools = { catalog: catalogAt(14), today: TODAY, random };
  const grade = (state, value, charged) => gradeCurrent(state, { grade: value, charged }, tools);

  it('records the answer, updates the schedule and moves on', () => {
    const first = start();
    const after = grade(first, GRADES.GOT_IT);
    expect(after.position).toBe(1);
    expect(after.profile.concepts['al-words'].step).toBe(4);
    expect(after.profile.answers).toEqual([[TODAY, first.queue[0].exerciseId, 'al-words', 3, FLAGS.FIRST]]);
  });

  it('marks only the first showing of an exercise', () => {
    const state = start();
    state.profile.answers = [['2027-01-02', state.queue[0].exerciseId, 'al-words', 3, FLAGS.FIRST]];
    expect(grade(state, GRADES.GOT_IT).profile.answers.at(-1)[4]).toBe(0);
  });

  it('brings a missed concept back 3 to 5 prompts later, in a different sentence', () => {
    for (const [value, distance] of [[0, 3], [0.5, 4], [0.99, 5]]) {
      const before = start();
      const after = gradeCurrent(before, { grade: GRADES.MISSED }, { ...tools, random: () => value });
      const retry = after.queue[distance];
      expect(retry).toMatchObject({ focus: 'al-words', kind: 'retry' });
      expect(retry.flags & FLAGS.RETRY).toBeTruthy();
      expect(retry.exerciseId).not.toBe(before.queue[0].exerciseId);
      // It was already coming up later, so it is moved forward instead of shown twice.
      expect(after.queue.filter(({ exerciseId }) => exerciseId === retry.exerciseId)).toHaveLength(1);
    }
  });

  it('puts the retry at the end of a short session, and does not repeat a missed retry', () => {
    let state = start({ 'al-words': due(3) }, { newPerSession: 0, sessionLength: 1 });
    state = grade(state, GRADES.MISSED);
    expect(state.queue).toHaveLength(2);
    const { concepts } = state.profile;
    state = grade(state, GRADES.MISSED);
    expect(state.queue).toHaveLength(2);
    expect(state.profile.concepts).toEqual(concepts);
    expect(state.isDone).toBe(true);
  });

  it('charges a miss to the part the learner picked', () => {
    const after = grade(start(), GRADES.MISSED, 'voy-a');
    expect(after.profile.concepts['al-words'].step).toBe(3);
    expect(after.profile.concepts['voy-a'].step).toBe(1);
    expect(after.profile.answers.at(-1)[4] & FLAGS.PART).toBeTruthy();
    expect(after.queue[3]).toMatchObject({ focus: 'voy-a', kind: 'retry' });
  });

  it('never uses up the counted review of another concept as a retry', () => {
    const before = start({ 'al-words': due(3) }, { newPerSession: 3 });
    const planned = before.queue.find(({ focus }) => focus === 'voy-a');
    expect(planned.kind).toBe('new');
    // Every exercise for this concept is already in the queue, so the retry has to move one of them.
    expect(before.queue.filter(({ focus }) => focus === 'voy-a')).toHaveLength(4);
    const after = grade(before, GRADES.MISSED, 'voy-a');
    expect(after.queue).toContainEqual(planned);
    expect(after.queue.find(({ kind }) => kind === 'retry').exerciseId).not.toBe(planned.exerciseId);
  });

  it('repeats the same sentence when the missed part has none of its own', () => {
    const before = start();
    const after = grade(before, GRADES.MISSED, 'inf-after-verb');
    expect(after.queue[3]).toMatchObject({ exerciseId: before.queue[0].exerciseId, kind: 'retry' });
  });

  it('undoes the last grade completely, once', () => {
    const before = start();
    const after = grade(before, GRADES.MISSED);
    expect(undo(after)).toEqual(before);
    expect(undo(before)).toBe(before);
    const twice = grade(after, GRADES.GOT_IT);
    expect(undo(undo(twice))).toEqual(undo(twice));
    expect(undo(twice).position).toBe(1);
  });
});
