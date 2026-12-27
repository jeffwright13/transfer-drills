import { daysBetween, localDate } from '../core/dates.js';
import { LAST_TRACK, isText } from '../core/curriculum.js';
import { GRADES, daysUntilNext } from '../core/scheduler.js';
import {
  buildCustomPractice, buildFreePractice, buildSession, countDue, createCatalog, gradeCurrent, startPractice, undo,
} from '../core/session.js';
import { backupFileName, exportProfile, importProfile } from '../storage/backup.js';
import { describeWord, examplesOfConcept, examplesOfWord, splitAnswer } from '../core/drilldown.js';
import { exportFileName, sentenceRows, toJson, toTsv, wordRows } from '../core/export.js';
import { mistakesFor, prepareMistakes } from '../core/mistakes.js';
import { holdLock } from '../storage/lock.js';
import { createProfile, uniqueName, validateProfile } from '../storage/profile.js';
import { watchOwner } from '../storage/store.js';
import { el } from './dom.js';
import { customScreen } from './custom.js';
import { openPart, openWord } from './drilldown.js';
import { homeScreen } from './home.js';
import { blameableParts, practiceScreen } from './practice.js';
import { profilesScreen, switchButtons } from './profiles.js';
import { gitHubReportUrl } from './report.js';
import { setupScreen } from './setup.js';
import { resultsByTrack, summarize, summaryScreen } from './summary.js';

const SAVE_ERRORS = {
  full: 'Your last change was not saved, because the browser’s storage for this site is full.',
  failed: 'Your last change was not saved, because the browser refused to store it.',
  invalid: 'Your last change was not saved, because of a mistake in the app. Please report it.',
};
const FILE_TYPES = {
  tsv: 'text/tab-separated-values;charset=utf-8', json: 'application/json', apkg: 'application/octet-stream',
};

const IMPORT_ERRORS = {
  'not-a-backup': "That file isn't a transfer-drills backup.",
  newer: 'That backup comes from a newer version of this app. Reload the page to update, then try again.',
  damaged: 'That backup is damaged, so nothing was restored.',
};

/**
 * The app: which screen is showing, and what each action does. Everything from the browser is passed in.
 *
 * @param {object} env
 * @param {HTMLElement} env.root where screens go
 * @param {HTMLElement} env.header where the profile's name, track and due count go
 * @param {Window} env.page
 * @param {ReturnType<typeof import('../storage/store.js').createStore>} env.store
 * @param {LockManager | undefined} env.locks
 * @param {Awaited<ReturnType<typeof import('../content.js').loadContent>>} env.content
 * @param {string} env.appVersion
 * @param {() => Date} env.now
 * @param {() => number} env.random
 * @param {() => string} env.makeId
 * @param {(name: string, contents: string | Uint8Array, type?: string) => void} env.saveFile
 * @param {(kind: string, rows: object[]) => Promise<Uint8Array>} env.makeDeck builds an Anki deck
 */
export function createApp(env) {
  const { root, header, page, store, content } = env;
  const isPreview = [...content.exercises, ...content.mistakes].some(({ review }) => review?.status !== 'approved');
  const mistakes = prepareMistakes(content.mistakes, content);
  const everyTrack = [...createCatalog(content.exercises, content, LAST_TRACK).items.values()]
    .map(({ track }) => track).sort((a, b) => a - b);
  const sentencesByTrack = new Map(everyTrack.map((track) => [track, everyTrack.filter((each) => each === track).length]));
  const coverage = everyTrack.length > 0 ? { first: Math.min(...everyTrack), last: Math.max(...everyTrack) } : null;

  let open = null; // { session, lock, stopWatching } for the profile being used
  let profile = null;
  let catalog = null;
  let practice = null; // { state, phase, answersBefore, catalog, isCustom }
  let screen = { name: 'setup' };
  let openings = 0; // counts attempts to open a profile, so that a slow one can tell it is out of date
  let saveError = null;
  let message = null;

  const today = () => localDate(env.now());

  // ---- Showing things ----

  function show(name, details = {}, focus = null) {
    screen = { name, ...details };
    message = null;
    render(focus);
  }

  /** Rebuild the page. Focus goes to the named control, or else to the heading, so keyboards don't lose their place. */
  function render(focus = null) {
    root.replaceChildren(...[
      isPreview && el('p', { class: 'preview' }, 'Preview: these sentences are not yet reviewed by a fluent speaker, so some may be wrong.'),
      saveError && el('div', { role: 'alert' }, el('p', {}, saveError, ' Keep this page open.'),
        el('button', { type: 'button', onclick: exportCurrent }, 'Download a backup')),
      message && el('p', { role: 'alert' }, message),
      screens[screen.name](),
    ].filter(Boolean));
    header.replaceChildren(...(profile ? headerParts() : []));
    (root.querySelector(focus ? `[data-focus="${focus}"]` : 'h2'))?.focus();
  }

  function headerParts() {
    const due = countDue(profile, catalog, today());
    return [
      el('span', {}, `${profile.name} · Track ${profile.finishedTrack} · ${due} due`),
      el('nav', {},
        el('button', { type: 'button', class: 'outline', onclick: goHome }, 'Home'),
        el('button', { type: 'button', class: 'outline', onclick: goToProfiles }, 'Profiles')),
    ];
  }

  const damaged = () => store.list().filter(({ status }) => status !== 'ok');
  const usable = () => store.list().filter(({ status }) => status === 'ok');

  const screens = {
    setup: () => setupScreen({
      isFirst: usable().length === 0,
      damaged: damaged(),
      onCreate: create,
      onImport: restore,
      onDownloadDamaged: downloadDamaged,
      onCancel: profile ? goToProfiles : usable().length > 0 && openAny,
    }),
    busy: () => el('section', {},
      el('h2', { tabindex: -1 }, 'This profile is open in another tab'),
      el('p', {}, 'Only one tab at a time can use a profile, so that they don’t overwrite each other.'),
      el('button', { type: 'button', onclick: () => openProfile(screen.id, { steal: true }) }, 'Use it here'),
      switchButtons(usable().filter(({ id }) => id !== screen.id), (id) => openProfile(id)),
      el('button', { type: 'button', class: 'secondary', onclick: () => show('setup') }, 'New profile')),
    home: () => homeScreen({
      finishedTrack: profile.finishedTrack,
      due: countDue(profile, catalog, today()),
      daysToNext: daysToNextReview(),
      available: catalog.items.size,
      coverage,
      onStart: () => begin(buildSession({ profile, catalog, today: today(), random: env.random })),
      onCustom: () => show('custom'),
      onTrack: changeTrack,
    }),
    custom: () => customScreen({
      sentencesByTrack,
      finishedTrack: profile.finishedTrack,
      chosen: screen.tracks ?? new Set(everyTrack.filter((track) => track <= profile.finishedTrack)),
      limit: screen.limit ?? Infinity,
      onStart: beginCustom,
      onCancel: goHome,
      onDownload: downloadTracks,
    }),
    practice: practiceView,
    summary: summaryView,
    profiles: () => profilesScreen({
      profile,
      others: usable().filter(({ id }) => id !== profile.id),
      damaged: damaged(),
      isDeleting: screen.isDeleting,
      onSave: saveSettings,
      onExport: exportCurrent,
      onImport: restore,
      onDownloadDamaged: downloadDamaged,
      onSwitch: (id) => openProfile(id),
      onNew: () => show('setup'),
      onDelete: () => show('profiles', { isDeleting: true }, 'keep'),
      onCancelDelete: () => show('profiles'),
      onConfirmDelete: deleteCurrent,
    }),
  };

  function goHome() {
    practice = null;
    show('home');
  }

  function goToProfiles() {
    practice = null;
    show('profiles');
  }

  // ---- Profiles ----

  function closeProfile() {
    open?.stopWatching();
    open?.lock.release();
    open = null;
    profile = null;
    practice = null;
    saveError = null;
    message = null;
  }

  async function openProfile(id, { steal = false } = {}) {
    closeProfile();
    openings += 1;
    const thisOpening = openings;
    const lock = await holdLock(env.locks, `td_profile_${id}`, { steal, onLost: () => loseProfile(id) });
    if (thisOpening !== openings) {
      lock.release();
      return;
    }
    const session = lock.status === 'busy' ? null : store.open(id);
    if (!session) {
      show('busy', { id });
      return;
    }
    if (session.status !== 'ok') {
      lock.release();
      show('setup');
      return;
    }
    open = { session, lock, stopWatching: watchOwner(page, session, () => loseProfile(id)) };
    useProfile(session.profile);
    store.saveDevice({ activeProfile: id });
    show('home');
  }

  /** Another tab has taken over. Anything more done here couldn't be saved. */
  function loseProfile(id) {
    if (profile?.id !== id) return;
    closeProfile();
    show('busy', { id });
  }

  function useProfile(next) {
    if (next.finishedTrack !== profile?.finishedTrack) {
      catalog = createCatalog(content.exercises, content, next.finishedTrack);
    }
    profile = next;
  }

  /** @returns {boolean} false if the profile now belongs to another tab */
  function save(next) {
    const result = open.session.save(next);
    if (result.reason === 'not-owner') {
      loseProfile(profile.id);
      return false;
    }
    // After any other failure the change stays in memory, where it can still be exported or saved later.
    useProfile(next);
    saveError = result.ok ? null : SAVE_ERRORS[result.reason];
    return true;
  }

  const takenNames = () => usable().map(({ name }) => name);

  function addAndOpen(next) {
    const result = store.add(next);
    if (result.ok) {
      openProfile(next.id);
      return;
    }
    message = SAVE_ERRORS[result.reason];
    render();
  }

  function create({ name, finishedTrack }) {
    if (!isText(name)) {
      message = 'Please enter a name.';
      render();
      return;
    }
    const uniquelyNamed = uniqueName(name.trim(), takenNames());
    addAndOpen(createProfile({ id: env.makeId(), name: uniquelyNamed, finishedTrack, today: today() }));
  }

  function restore(text) {
    const result = importProfile(text, { id: env.makeId(), takenNames: takenNames() });
    if (result.ok) {
      addAndOpen(result.profile);
      return;
    }
    message = IMPORT_ERRORS[result.reason];
    render();
  }

  function saveSettings({ name, ...settings }) {
    const next = { ...profile, name, settings: { ...profile.settings, ...settings } };
    if (validateProfile(next).length > 0) {
      message = 'Not saved. Check that there is a name, and that the numbers are in range.';
      render();
      return;
    }
    message = null;
    if (save(next)) render();
  }

  function changeTrack(finishedTrack) {
    if (save({ ...profile, finishedTrack })) render('track');
  }

  function exportCurrent() {
    const exported = exportProfile(profile, {
      appVersion: env.appVersion, contentVersion: content.contentVersion, now: env.now(), today: today(),
    });
    env.saveFile(backupFileName(profile, today()), exported.text);
    if (!save(exported.profile)) return;
    if (practice) practice.state = { ...practice.state, profile };
    render();
  }

  function downloadDamaged(id) {
    env.saveFile(`transfer-drills-unreadable-${id}.json`, store.load(id).raw);
  }

  function deleteCurrent() {
    const { id } = profile;
    closeProfile();
    store.remove(id);
    openAny();
  }

  /** Open the profile used last, or any other, or offer to create one. */
  function openAny() {
    const profiles = usable();
    const chosen = profiles.find(({ id }) => id === store.device().activeProfile) ?? profiles[0];
    if (chosen) return openProfile(chosen.id);
    show('setup');
    return undefined;
  }

  // ---- Practice ----

  function daysToNextReview() {
    const dates = Object.entries(profile.concepts).filter(([id]) => catalog.byFocus.has(id)).map(([, { due }]) => due);
    return dates.length > 0 ? daysBetween(today(), dates.sort()[0]) : null;
  }

  function downloadTracks({ tracks, kind, format }) {
    if (tracks.length === 0) {
      screen = { name: 'custom', tracks: new Set(), limit: screen.limit };
      message = 'Choose at least one track.';
      render();
      return;
    }
    // Tracks past the finished one can be chosen here, as in custom practice.
    const wider = createCatalog(content.exercises, content, Math.max(profile.finishedTrack, ...tracks));
    const rows = kind === 'sentences' ? sentenceRows(wider, tracks) : wordRows(content, tracks);
    const name = exportFileName(kind, format, today());
    if (format === 'apkg') {
      env.makeDeck(kind, rows).then((deck) => env.saveFile(name, deck, FILE_TYPES.apkg), () => {
        message = 'The Anki deck could not be made. Check the connection and try again, or download TSV instead.';
        render();
      });
      return;
    }
    const text = format === 'tsv'
      ? toTsv(kind, rows)
      : toJson(kind, rows, { appVersion: env.appVersion, contentVersion: content.contentVersion, now: env.now() });
    env.saveFile(name, text, FILE_TYPES[format]);
  }

  function beginCustom({ tracks, limit }) {
    if (tracks.length === 0) {
      screen = { name: 'custom', tracks: new Set(), limit };
      message = 'Choose at least one track.';
      render();
      return;
    }
    // Looking ahead needs sentences that daily practice hides.
    const wider = createCatalog(content.exercises, content, Math.max(profile.finishedTrack, ...tracks));
    const queue = buildCustomPractice({ profile, catalog: wider, tracks, count: limit, random: env.random });
    begin(queue, { from: wider, isCustom: true });
  }

  function begin(queue, { from = catalog, isCustom = false } = {}) {
    if (queue.length === 0) {
      message = 'There is nothing to practice with these settings. Allow at least one new concept per session.';
      render();
      return;
    }
    practice = {
      state: startPractice({ profile, queue }), phase: 'prompt', answersBefore: profile.answers.length, catalog: from, isCustom,
    };
    show('practice');
  }

  const currentItem = () => practice.state.queue[practice.state.position];
  const currentExercise = () => practice.catalog.items.get(currentItem().exerciseId);

  function practiceView() {
    const { state, phase } = practice;
    const { kind, focus, flags } = currentItem();
    const exercise = currentExercise();
    const interval = (grade) => daysUntilNext(profile.concepts[focus], grade, flags, today());
    return practiceScreen({
      exercise,
      kind,
      phase,
      position: state.position,
      total: state.queue.length,
      intervals: Object.fromEntries(Object.values(GRADES).map((grade) => [grade, interval(grade)])),
      reportUrl: gitHubReportUrl(exercise, content.contentVersion),
      splitWords: (answer) => splitAnswer(answer, content.lexicon),
      onWord: showWord,
      onPart: showPart,
      onReveal: () => setPhase('answer'),
      onGrade: chooseGrade,
      ruleName,
      onBlame: (concept) => grade(GRADES.MISSED, concept),
      onBack: () => setPhase('answer'),
      onUndo: state.previous && undoLast,
      onFinish: finish,
    });
  }

  /** Where examples come from. This sentence and those still to come are left out, so no answer is given away. */
  function exampleSource() {
    const { queue, position } = practice.state;
    return { catalog: practice.catalog, lexicon: content.lexicon, hidden: queue.slice(position).map(({ exerciseId }) => exerciseId) };
  }

  function showWord(text, word) {
    openWord(root, text, describeWord(word, content, practice.catalog.finishedTrack), examplesOfWord(word, exampleSource()));
  }

  function showPart(text, conceptId) {
    const { catalog: { items, finishedTrack }, state: { queue, position } } = practice;
    const [current, ...upcoming] = queue.slice(position).map(({ exerciseId }) => items.get(exerciseId));
    openPart(root, text, content.concepts.get(conceptId),
      mistakesFor(conceptId, { mistakes, finishedTrack, current, upcoming }), examplesOfConcept(conceptId, exampleSource()));
  }

  /** The title of a rule. For a word or expression it would only repeat the Spanish. */
  function ruleName(conceptId) {
    const { kind, title } = content.concepts.get(conceptId);
    return kind === 'rule' ? title : null;
  }

  function setPhase(phase) {
    practice.phase = phase;
    render(phase === 'blame' ? 'part' : null);
  }

  function finish() {
    practice.phase = 'prompt'; // or the summary's keys would act as if a part were still being chosen
    show('summary');
  }

  function chooseGrade(value) {
    if (value === GRADES.MISSED && blameableParts(currentExercise()).length > 1) setPhase('blame');
    else grade(value);
  }

  function grade(value, charged) {
    const state = gradeCurrent(practice.state, { grade: value, charged }, {
      catalog: practice.catalog, today: today(), random: env.random,
    });
    moveTo(state);
  }

  const undoLast = () => moveTo(undo(practice.state));

  function moveTo(state) {
    if (!save(state.profile)) return;
    practice = { ...practice, state, phase: 'prompt' };
    show(state.isDone ? 'summary' : 'practice');
  }

  function summaryView() {
    const { answersBefore, catalog: from, isCustom } = practice;
    const answers = profile.answers.slice(answersBefore);
    const totals = summarize(answers);
    const practicable = totals.missedConcepts.filter((id) => from.byFocus.has(id));
    return summaryScreen({
      totals,
      trackResults: isCustom && answers.length > 0 && resultsByTrack(answers, (id) => from.items.get(id).track),
      missedTitles: totals.missedConcepts.map((id) => content.concepts.get(id).title),
      daysToNext: daysToNextReview(),
      onPracticeMissed: practicable.length > 0
        && (() => begin(buildFreePractice({ profile, catalog: from, conceptIds: practicable, random: env.random }), { from })),
      onUndo: practice.state.previous && undoLast,
      onHome: goHome,
    });
  }

  // ---- Keyboard ----

  function onKey(event) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !practice) return;
    if (root.querySelector('dialog')) return; // an open panel has the keyboard
    const isPrompt = screen.name === 'practice' && practice.phase === 'prompt';
    const isAnswer = screen.name === 'practice' && practice.phase === 'answer';
    const control = event.target.closest?.('button, a');
    let action = null;
    // A focused button or link keeps its own use of Space, except Reveal, which does the same thing.
    if (event.key === ' ' && isPrompt && (!control || control.dataset.key === 'reveal')) action = () => setPhase('answer');
    else if (['1', '2', '3'].includes(event.key) && isAnswer) action = () => chooseGrade(Number(event.key));
    else if (event.key.toLowerCase() === 'u' && practice.state.previous && practice.phase !== 'blame') action = undoLast;
    else if (event.key === 'Escape' && practice.phase === 'blame') action = () => setPhase('answer');
    if (!action) return;
    event.preventDefault(); // Space would also scroll the page
    action();
  }

  return {
    start() {
      page.document.addEventListener('keydown', onKey);
      return openAny();
    },
    stop() {
      page.document.removeEventListener('keydown', onKey);
      closeProfile();
    },
  };
}
