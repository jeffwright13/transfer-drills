import { FIRST_TRACK, LAST_TRACK, isText } from '../core/curriculum.js';

const MAX_NAME_LENGTH = 60;
const LAST_STEP = 6;
const LAST_GRADE = 4;
const ALL_FLAGS = 15;
const DEFAULT_SETTINGS = { sessionLength: 15, newPerSession: 3, collectWords: true };

/**
 * One function per schema change, in order: UPGRADES[0] turns version 1 into version 2. Each gets its own
 * copy to change. The current version follows from how many there are.
 *
 * @type {((profile: object) => object)[]}
 */
const UPGRADES = [];

/**
 * @param {{ id: string, name: string, finishedTrack: number, today: string }} options
 * @returns {object} an empty profile (SPEC.md §9)
 */
export function createProfile({ id, name, finishedTrack, today }) {
  return {
    schemaVersion: UPGRADES.length + 1,
    id,
    name: name.trim(),
    createdAt: today,
    lastExportAt: null,
    settings: { ...DEFAULT_SETTINGS },
    finishedTrack,
    concepts: {},
    words: { course: {}, own: {}, cards: {} },
    answers: [],
    base: { through: null, concepts: {}, cards: {}, totals: {} },
  };
}

/**
 * @param {string} name
 * @param {string[]} takenNames
 * @returns {string} the name, with a number added if it is taken
 */
export function uniqueName(name, takenNames) {
  const taken = new Set(takenNames.map((each) => each.toLowerCase()));
  let candidate = name;
  for (let number = 2; taken.has(candidate.toLowerCase()); number += 1) {
    const suffix = ` (${number})`;
    candidate = name.slice(0, MAX_NAME_LENGTH - suffix.length) + suffix;
  }
  return candidate;
}

/**
 * Check stored or imported data, and bring older versions up to date.
 *
 * @param {unknown} data
 * @param {((profile: object) => object)[]} [upgrades]
 * @returns {{ status: 'ok', profile: object } | { status: 'newer' } | { status: 'unreadable', reason: string }}
 */
export function readProfile(data, upgrades = UPGRADES) {
  const currentVersion = upgrades.length + 1;
  const version = data?.schemaVersion;
  if (!Number.isInteger(version) || version < 1) return { status: 'unreadable', reason: 'no version number' };
  if (version > currentVersion) return { status: 'newer' };

  let profile = structuredClone(data);
  try {
    for (const upgrade of upgrades.slice(version - 1)) profile = upgrade(profile);
  } catch (error) {
    return { status: 'unreadable', reason: `upgrade failed: ${error.message}` };
  }
  profile.schemaVersion = currentVersion;
  const problems = validateProfile(profile);
  return problems.length > 0 ? { status: 'unreadable', reason: problems.join('; ') } : { status: 'ok', profile };
}

/**
 * @param {unknown} profile
 * @returns {string[]} problems found; empty when valid
 */
export function validateProfile(profile) {
  if (!isRecord(profile)) return ['not a profile'];
  const problems = [];
  const require = (valid, field) => {
    if (!valid) problems.push(`${field} is missing or not valid`);
  };
  const requireEach = (record, isValid, field) => {
    if (!isRecord(record)) {
      require(false, field);
      return;
    }
    for (const [key, value] of Object.entries(record)) require(isValid(value), `${field}: "${key}"`);
  };

  const { id, name, createdAt, lastExportAt, finishedTrack, settings, concepts, words, answers, base } = profile;
  require(isText(id), 'id');
  require(isText(name) && name.length <= MAX_NAME_LENGTH, 'name');
  require(isDate(createdAt), 'createdAt');
  require(isDateOrNull(lastExportAt), 'lastExportAt');
  require(isWhole(finishedTrack, FIRST_TRACK, LAST_TRACK), 'finishedTrack');
  require(isSettings(settings), 'settings');
  requireEach(concepts, isSchedule, 'concepts');
  requireEach(words?.course, isCourseWord, 'words.course');
  requireEach(words?.own, isOwnWord, 'words.own');
  requireEach(words?.cards, isSchedule, 'words.cards');
  if (Array.isArray(answers)) {
    answers.forEach((row, position) => require(isAnswer(row), `answers: row ${position + 1}`));
  } else {
    require(false, 'answers');
  }
  require(isDateOrNull(base?.through), 'base.through');
  requireEach(base?.concepts, isSchedule, 'base.concepts');
  requireEach(base?.cards, isSchedule, 'base.cards');
  requireEach(base?.totals, isTotals, 'base.totals');
  return problems;
}

/** A plain object used for named values. "__proto__" is refused: assigning it changes how an object behaves. */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !Object.hasOwn(value, '__proto__');
}

function isWhole(value, low, high = Number.MAX_SAFE_INTEGER) {
  return Number.isInteger(value) && value >= low && value <= high;
}

/** True for a real calendar date written as YYYY-MM-DD. JavaScript turns 2027-02-30 into 2 March, so compare. */
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const isDateOrNull = (value) => value === null || isDate(value);
const isYesNo = (value) => typeof value === 'boolean';

function isSettings(value) {
  return isRecord(value) && isWhole(value.sessionLength, 1, 100) && isWhole(value.newPerSession, 0, 20)
    && isYesNo(value.collectWords);
}

function isSchedule(value) {
  return isRecord(value) && isWhole(value.step, 1, LAST_STEP) && isDate(value.due) && isDateOrNull(value.lastUp);
}

function isCourseWord(value) {
  return isRecord(value) && isWhole(value.seen, 0) && isDateOrNull(value.lastSeen)
    && Array.isArray(value.recent) && value.recent.every(isText) && isYesNo(value.starred) && isYesNo(value.hidden);
}

function isOwnWord(value) {
  return isRecord(value) && [value.spanish, value.english, value.type].every(isText)
    && [value.gender, value.note].every((text) => typeof text === 'string')
    && isDate(value.createdAt) && isYesNo(value.starred) && isYesNo(value.hidden);
}

function isAnswer(row) {
  if (!Array.isArray(row) || row.length !== 5) return false;
  const [date, exerciseId, charged, grade, flags] = row;
  return isDate(date) && (exerciseId === null || isText(exerciseId)) && isText(charged)
    && isWhole(grade, 1, LAST_GRADE) && isWhole(flags, 0, ALL_FLAGS);
}

function isTotals(value) {
  return Array.isArray(value) && value.length === LAST_GRADE && value.every((count) => isWhole(count, 0));
}
