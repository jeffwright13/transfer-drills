import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { courseRows, findCourseProblems, loadTracks, writeCourseDeck } from '../scripts/build-course-deck.js';

// Invented content: course material must not appear in the repo.
const track = (changes = {}) => ({
  track: 2, points: ['Words in -al stay the same.'],
  cards: [
    { id: '02-001', en: 'local', es: 'local' },
    { id: '02-x01', en: "It's vital.", es: 'Es vital.', cues: ['it'], also: ['Vital es.'], note: 'No word for it.', extra: true },
  ],
  ...changes,
});

describe('courseRows', () => {
  it('turns cards into deck rows, in track order, tagging course and extra cards', () => {
    const rows = courseRows([track({ track: 11, cards: [{ id: '11-001', en: 'a', es: 'b' }] }), track()]);
    expect(rows.map(({ id }) => id)).toEqual(['td:course-02-001', 'td:course-02-x01', 'td:course-11-001']);
    expect(rows[0]).toEqual({
      id: 'td:course-02-001', english: 'local', cues: [], spanish: 'local', alternatives: [], note: '', track: 2,
      tags: ['track-02', 'course'], subdeck: 'Track 02',
    });
    expect(rows[1]).toMatchObject({
      cues: ['it'], alternatives: ['Vital es.'], note: 'No word for it.', tags: ['track-02', 'extra', 'not-reviewed'],
    });
  });
});

describe('findCourseProblems', () => {
  const problemsOf = (changes) => findCourseProblems([track(changes)]);
  const card = { id: '02-001', en: 'local', es: 'local' };

  it('accepts valid tracks', () => expect(findCourseProblems([track()])).toEqual([]));
  it('refuses a track number outside the course', () => expect(problemsOf({ track: 91, cards: [] })).toHaveLength(1));
  it('refuses missing teaching points', () => expect(problemsOf({ points: [] })).toHaveLength(1));
  it('refuses an id used twice', () => expect(problemsOf({ cards: [card, { ...card, en: 'other' }] })).toHaveLength(1));
  it('refuses an id from another track', () => expect(problemsOf({ cards: [{ ...card, id: '03-001' }] })).toHaveLength(1));
  it('refuses an id that disagrees with "extra"', () => expect(problemsOf({ cards: [{ ...card, extra: true }] })).toHaveLength(1));
  it('refuses a card without a Spanish side', () => expect(problemsOf({ cards: [{ ...card, es: ' ' }] })).toHaveLength(1));
  it('refuses the same question twice, unless the cues differ', () => {
    const again = { ...card, id: '02-002' };
    expect(problemsOf({ cards: [card, again] })).toHaveLength(1);
    expect(problemsOf({ cards: [card, { ...again, cues: ['formal'] }] })).toEqual([]);
  });
});

describe('writeCourseDeck', () => {
  let folder;
  beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'course-deck-')); });
  afterEach(() => rmSync(folder, { recursive: true }));
  const save = (name, content) => writeFileSync(join(folder, name), JSON.stringify(content));

  it('reads only the track files, and writes the deck beside them', async () => {
    save('track-02.json', track());
    save('notes.json', {});
    expect(loadTracks(folder)).toHaveLength(1);
    const { file, count } = await writeCourseDeck(folder);
    expect(count).toBe(2);
    expect(existsSync(file)).toBe(true);
  });

  it('writes nothing when there is a problem, or no tracks', async () => {
    await expect(writeCourseDeck(folder)).rejects.toThrow('No track files');
    save('track-02.json', track({ points: [] }));
    await expect(writeCourseDeck(folder)).rejects.toThrow('teaching points');
  });
});
