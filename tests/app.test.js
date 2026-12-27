// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { indexById } from '../js/core/curriculum.js';
import { createProfile } from '../js/storage/profile.js';
import { createStore } from '../js/storage/store.js';
import { createApp } from '../js/ui/app.js';
import { CONCEPTS, LEXICON } from './fixtures/content.js';
import { fakeStorage } from './fixtures/storage.js';

const TODAY = '2027-01-10';

/** Four exercises for "voy a", each with two parts to blame, and four for "-al". */
const exercises = [1, 2, 3, 4].flatMap((number) => [
  { id: `go${number}`, size: 'sentence', prompt: `I'm going to sell it (${number}).`, cues: ['it = a masculine thing'],
    answers: [
      { es: 'Voy a venderlo.', words: ['ir-a:pres.1s', 'vender:inf+lo:obj'], concepts: ['inf-after-verb', 'pron-on-infinitive'] },
      { es: 'Lo voy a vender.', words: ['lo:obj', 'ir-a:pres.1s', 'vender:inf'], concepts: ['inf-after-verb', 'pron-before-verb'] },
    ],
    focus: 'voy-a',
    steps: [{ es: 'Voy a', en: "I'm going to", concept: 'voy-a' }, { es: 'venderlo', en: 'sell it', concept: 'pron-on-infinitive' }],
    review: { status: 'checked' } },
  { id: `legal${number}`, size: 'word', prompt: `legal (${number})`,
    answers: [{ es: 'legal', words: ['legal:adj'], concepts: [] }], focus: 'al-words',
    steps: [{ es: 'legal', en: 'legal', concept: 'al-words' }], review: { status: 'checked' } },
]);

const mistakes = [{
  id: 'mis-1', concept: 'voy-a', prompt: "I'm going to sell.", wrong: 'Voy vender.', why: 'It needs a.',
  right: { es: 'Voy a vender.', words: ['ir-a:pres.1s', 'vender:inf'], concepts: ['inf-after-verb'] },
  review: { status: 'checked' },
}];

// jsdom has no showModal or close. The real ones are used in the browser check.
HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

let env;
let app;
const text = () => document.body.textContent;
const buttons = () => [...document.querySelectorAll('button')];
const button = (label) => {
  const found = buttons().find((each) => each.textContent.includes(label));
  if (!found) throw new Error(`No button "${label}" among: ${buttons().map((each) => each.textContent).join(' | ')}`);
  return found;
};
const click = (label) => button(label).click();
/** One of the choices for what went wrong. */
const part = (label) => [...document.querySelectorAll('.parts button')].find((each) => each.textContent.startsWith(label));
const press = (key, options = {}) => (document.activeElement ?? document.body)
  .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
const field = (label) => {
  const found = [...document.querySelectorAll('label')].find((each) => each.textContent.includes(label));
  return found.querySelector('input, select');
};
const fill = (label, value) => {
  field(label).value = value;
  field(label).dispatchEvent(new Event('change', { bubbles: true }));
};
const submit = (label) => button(label).closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
const saved = (id = 'p1') => env.store.load(id).profile;
const profile = (changes = {}) => ({ ...createProfile({ id: 'p1', name: 'Ana', finishedTrack: 14, today: '2027-01-01' }), ...changes });

/** Start the app with these profiles saved, the first one active. */
async function start({ profiles = [], raw = {}, changes = {} } = {}) {
  let next = 0;
  const storage = fakeStorage(raw);
  const makeId = () => `id-${next += 1}`;
  const store = createStore({ storage, makeId });
  profiles.forEach((each) => store.add(each));
  if (profiles.length > 0) store.saveDevice({ activeProfile: profiles[0].id });
  document.body.innerHTML = '<div id="status"></div><main></main>';
  env = {
    root: document.querySelector('main'), header: document.querySelector('#status'), page: window,
    storage, store, makeId, locks: undefined, random: () => 0, now: () => new Date(2027, 0, 10, 12),
    content: { contentVersion: 2, concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON), mistakes, exercises },
    appVersion: '0.1.0', saveFile: vi.fn(), ...changes,
  };
  app = createApp(env);
  await app.start();
}
const startPractising = async (changes) => {
  await start({ profiles: [profile(changes)] });
  click('Start');
};
afterEach(() => app?.stop());

describe('first run', () => {
  beforeEach(() => start());

  it('asks for a name and finished track, then offers a session', async () => {
    fill('Your name', 'Ana');
    fill('Highest track', '14');
    submit('Create');
    await vi.waitFor(() => expect(text()).toContain('Start'));
    expect(env.header.textContent).toMatch(/Ana.*track 14/i);
    expect(saved('id-1')).toMatchObject({ name: 'Ana', finishedTrack: 14, createdAt: TODAY });
  });

  it('says that listening again to an earlier track does not count', () => {
    expect(field('Highest track').closest('label').textContent).toContain('again');
  });

  it('explains a missing name and saves nothing', () => {
    fill('Your name', '   ');
    submit('Create');
    expect(document.querySelector('[role=alert]').textContent).toContain('name');
    expect(env.store.list()).toEqual([]);
  });
});

describe('home', () => {
  it('says when there are no sentences yet for this track', async () => {
    await start({ profiles: [profile({ finishedTrack: 1 })] });
    expect(text()).toContain('no sentences for track 1');
    expect(text()).toContain('track 2');
    expect(buttons().some((each) => each.textContent.includes('Start'))).toBe(false);
  });

  it('unlocks sentences as soon as the finished track changes, and saves it', async () => {
    await start({ profiles: [profile({ finishedTrack: 1 })] });
    fill('Highest track', '14');
    expect(button('Start')).toBeTruthy();
    expect(saved().finishedTrack).toBe(14);
  });

  it('shows how many reviews are due', async () => {
    await start({ profiles: [profile({ concepts: { 'voy-a': { step: 1, due: TODAY, lastUp: null } } })] });
    expect(text()).toContain('1 review due');
    expect(env.header.textContent).toContain('1 due');
  });

  it('shows names as text, never as HTML', async () => {
    await start({ profiles: [profile({ name: '<img src=x onerror=alert(1)>' })] });
    expect(document.querySelector('img')).toBeNull();
    expect(env.header.textContent).toContain('<img');
  });

  it('warns while sentences are unreviewed, and stops once all are approved', async () => {
    await start({ profiles: [profile()] });
    expect(text()).toContain('not yet reviewed');
    app.stop();
    const approved = exercises.map((each) => ({ ...each, review: { status: 'approved', by: 'r', date: TODAY } }));
    await start({ profiles: [profile()], changes: { content: { ...env.content, mistakes: [], exercises: approved } } });
    expect(text()).not.toContain('not yet reviewed');
  });
});

describe('practice', () => {
  // The first exercise is "-al", taught before "voy a".
  it('hides the Spanish until it is revealed', async () => {
    await startPractising();
    expect(text()).toContain('legal (1)');
    expect(document.querySelector('[lang=es]')).toBeNull();
    press(' ');
    expect(document.querySelector('[lang=es]').textContent).toBe('legal');
  });

  it('works with only the keyboard, saving each answer', async () => {
    await startPractising();
    press('3');
    expect(saved().answers).toEqual([]);
    press(' ');
    press('3');
    expect(saved().answers).toEqual([[TODAY, 'legal1', 'al-words', 3, 1]]);
    expect(text()).toContain("I'm going to sell it (1).");
    expect(text()).toContain('it = a masculine thing');
    press(' ');
    press('2');
    expect(saved().concepts['voy-a'].step).toBe(1);
  });

  it('ignores a held-down key and browser shortcuts', async () => {
    await startPractising();
    press(' ', { repeat: true });
    press(' ', { ctrlKey: true });
    expect(document.querySelector('[lang=es]')).toBeNull();
  });

  it('shows alternatives, build steps, and when each grade would come back', async () => {
    await startPractising({ concepts: { 'voy-a': { step: 2, due: TODAY, lastUp: '2027-01-07' } }, settings: { sessionLength: 5, newPerSession: 0, collectWords: true } });
    click('Reveal');
    expect(text()).toContain('Lo voy a vender.');
    expect(text()).toContain("I'm going to");
    expect(button('Missed').textContent).toContain('tomorrow');
    expect(button('Slow').textContent).toContain('3 days');
    expect(button('Got it').textContent).toContain('7 days');
  });

  it('asks which part went wrong, with the focus already chosen', async () => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
    press('1');
    expect(text()).toContain('Which part went wrong?');
    expect(document.activeElement.textContent).toContain('Voy a');
    expect(text()).not.toContain('Select a word'); // selecting a part grades it here
    expect(document.querySelectorAll('li')).toHaveLength(0); // the parts are the buttons now, not listed twice
    expect(saved().answers).toHaveLength(1);
    part('venderlo').click();
    expect(saved().answers[1]).toEqual([TODAY, 'go1', 'pron-on-infinitive', 1, 1 + 8]);
  });

  it('names the idea behind each part', async () => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
    press('1');
    const titleOf = (id) => env.content.concepts.get(id).title;
    expect(part('Voy a').textContent).toContain(titleOf('voy-a'));
    expect(part('venderlo').textContent).toContain(titleOf('pron-on-infinitive'));
  });

  it('does not name a part that is only a word, which would repeat it', async () => {
    const wordStep = { es: 'no', en: 'no', concept: 'word-no' };
    const legal = exercises.find(({ id }) => id === 'legal1');
    const answers = [{ es: 'no legal', words: ['no:adv', 'legal:adj'], concepts: [] }];
    const withWord = { ...legal, answers, steps: [wordStep, ...legal.steps] };
    const content = { contentVersion: 2, concepts: indexById(CONCEPTS), lexicon: indexById(LEXICON), mistakes: [], exercises: [withWord] };
    await start({ profiles: [profile({ concepts: { 'al-words': { step: 1, due: TODAY, lastUp: null } } })], changes: { content } });
    click('Start');
    press(' ');
    press('1');
    expect(part('no').textContent).toBe('no: no');
  });

  it('counts "Something else" as missing the main concept', async () => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
    press('1');
    click('Something else / not sure');
    expect(saved().answers[1]).toEqual([TODAY, 'go1', 'voy-a', 1, 1]);
    expect(saved().concepts['voy-a']).toMatchObject({ step: 1, due: '2027-01-11' });
  });

  it('can go back from choosing a part', async () => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
    press('1');
    click('Back');
    expect(button('Got it')).toBeTruthy();
    expect(saved().answers).toHaveLength(1);
  });

  it.each([['u', 'legal (1)'], ['Escape', '1 answered']])('finishes cleanly while choosing a part, then %s', async (key, expected) => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
    press('1');
    click('Finish now');
    press(key);
    expect(text()).toContain(expected);
    expect(document.querySelectorAll('h2')).toHaveLength(1);
    expect(saved().answers).toHaveLength(key === 'u' ? 0 : 1);
  });

  it('does not ask which part when there is only one', async () => {
    await startPractising();
    press(' ');
    press('1');
    expect(saved().answers).toEqual([[TODAY, 'legal1', 'al-words', 1, 1]]);
  });

  it('undoes the last grade', async () => {
    await startPractising();
    press(' ');
    press('3');
    press('u');
    expect(saved()).toMatchObject({ answers: [], concepts: {} });
    expect(text()).toContain('legal (1)');
  });

  it('links to a filled-in report', async () => {
    await startPractising();
    click('Reveal');
    const link = [...document.querySelectorAll('a')].find((each) => each.textContent.includes('Report'));
    expect(link.href).toContain('exercise=legal1');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('can be left at any time, keeping what was answered', async () => {
    await startPractising();
    press(' ');
    press('3');
    click('Finish now');
    expect(text()).toContain('1 answered');
    expect(saved().answers).toHaveLength(1);
  });
});

describe('custom practice', () => {
  // The invented "-al" sentences are track 2, and the "voy a" ones track 12.
  const openCustom = async (changes) => {
    await start({ profiles: [profile(changes)] });
    click('Custom practice');
  };
  const track = (number) => [...document.querySelectorAll('input[type=checkbox]')].find(({ value }) => value === String(number));
  const choose = (...numbers) => document.querySelectorAll('input[type=checkbox]').forEach((box) => {
    if (box.checked !== numbers.includes(Number(box.value))) box.click();
  });
  const answerAll = (keys) => keys.forEach((key) => { press(' '); press(key); if (document.querySelector('.parts')) press('Enter'); });

  it('says why some tracks are missing from the list', async () => {
    await openCustom();
    expect(document.body.textContent).toContain('Only tracks with sentences are listed. More are on the way.');
  });

  it('offers only tracks with sentences, with everything finished already chosen', async () => {
    await openCustom({ finishedTrack: 5 });
    expect([...document.querySelectorAll('input[type=checkbox]')].map(({ value }) => value)).toEqual(['2', '12']);
    expect([track(2).checked, track(12).checked]).toEqual([true, false]);
    expect(track(12).closest('label').textContent).toContain('ahead');
    expect(track(2).closest('label').textContent).toContain('4 sentences');
  });

  it('says how many sentences are chosen, and chooses in groups', async () => {
    await openCustom({ finishedTrack: 5 });
    expect(text()).toContain('4 sentences chosen');
    click('All tracks');
    expect(text()).toContain('8 sentences chosen');
    click('None');
    expect(text()).toContain('0 sentences chosen');
    click('Finished tracks');
    expect(text()).toContain('4 sentences chosen');
  });

  it('explains when nothing is chosen, and stays there', async () => {
    await openCustom();
    click('None');
    submit('Start');
    expect(document.querySelector('[role=alert]').textContent).toContain('at least one track');
    expect(document.querySelectorAll('input[type=checkbox]')).toHaveLength(2);
  });

  it('can look ahead without changing the finished track or the reviews', async () => {
    await openCustom({ finishedTrack: 5 });
    choose(12);
    submit('Start');
    expect(text()).toContain('Looking ahead');
    expect(text()).toContain("I'm going to sell it");
    press(' ');
    [...document.querySelectorAll('.answer button')].find((each) => each.textContent === 'venderlo').click();
    [...document.querySelectorAll('dialog button')].find((each) => each.textContent === 'More').click();
    expect(document.querySelector('dialog').textContent).toContain('Track 12');
    document.querySelector('dialog').close();
    press('3');
    expect(saved()).toMatchObject({ finishedTrack: 5, concepts: {} });
    expect(saved().answers).toHaveLength(1);
  });

  it('limits the number of sentences', async () => {
    await openCustom();
    fill('How many', '5');
    submit('Start');
    expect(text()).toContain('1 of 5');
  });

  it('ends with a score and a line for each track', async () => {
    await openCustom({ finishedTrack: 5 });
    submit('Start');
    answerAll(['3', '3', '1', '2']);
    expect(text()).toContain('Your results');
    expect(text()).toContain('4 answered: 2 got it, 1 slow, 1 missed');
    expect(text()).toContain('Track 2: 2 of 4');
    click('Practice these');
    expect(text()).toContain('Extra practice');
  });

  it('is offered even when daily practice has nothing yet', async () => {
    await openCustom({ finishedTrack: 1 });
    click('All tracks');
    submit('Start');
    expect(text()).toContain('1 of 8');
  });

  it('downloads the chosen tracks as TSV or JSON', async () => {
    await openCustom({ finishedTrack: 5 });
    click('All tracks');
    fill('Format', 'tsv');
    click('Download sentences');
    const [name, contents, type] = env.saveFile.mock.calls[0];
    expect(name).toBe(`transfer-drills-sentences-${TODAY}.tsv`);
    expect(type).toMatch(/tab-separated/);
    expect(contents.split('\n').filter((line) => line.startsWith('td:'))).toHaveLength(8);
    fill('Format', 'json');
    click('Download words');
    const [jsonName, json] = env.saveFile.mock.calls[1];
    expect(jsonName).toBe(`transfer-drills-words-${TODAY}.json`);
    expect(JSON.parse(json).items.map(({ track }) => track)).toEqual(expect.arrayContaining([2, 12]));
    expect(saved().answers).toEqual([]);
  });

  it('downloads an Anki deck, made only when asked for', async () => {
    const deck = new Uint8Array([1, 2, 3]);
    const makeDeck = vi.fn(async () => deck);
    await start({ profiles: [profile({ finishedTrack: 5 })], changes: { makeDeck } });
    click('Custom practice');
    click('All tracks');
    expect(makeDeck).not.toHaveBeenCalled();
    fill('Format', 'apkg');
    click('Download sentences');
    await vi.waitFor(() => expect(env.saveFile).toHaveBeenCalled());
    expect(makeDeck.mock.calls[0][0]).toBe('sentences');
    expect(makeDeck.mock.calls[0][1]).toHaveLength(8);
    expect(env.saveFile.mock.calls[0]).toEqual([`transfer-drills-sentences-${TODAY}.apkg`, deck, 'application/octet-stream']);
  });

  it('says when the Anki deck could not be made', async () => {
    const makeDeck = vi.fn(async () => { throw new Error('offline'); });
    await start({ profiles: [profile()], changes: { makeDeck } });
    click('Custom practice');
    fill('Format', 'apkg');
    click('Download words');
    await vi.waitFor(() => expect(document.querySelector('[role=alert]').textContent).toContain('Anki deck'));
    expect(env.saveFile).not.toHaveBeenCalled();
  });

  it('asks for a track before downloading', async () => {
    await openCustom();
    click('None');
    click('Download words');
    expect(env.saveFile).not.toHaveBeenCalled();
    expect(document.querySelector('[role=alert]').textContent).toContain('at least one track');
  });

  it('can be left without starting', async () => {
    await openCustom();
    click('Cancel');
    expect(text()).toContain('Highest track');
  });
});

describe('drill-downs', () => {
  const dialog = () => document.querySelector('dialog');
  const inDialog = (label) => [...dialog().querySelectorAll('button')].find((each) => each.textContent.includes(label));
  const openGo = async () => {
    await startPractising();
    press(' ');
    press('3');
    press(' ');
  };
  const wordButton = (label) => [...document.querySelectorAll('.answer button')].find((each) => each.textContent === label);

  it('opens a short card for a word, then more when asked', async () => {
    await openGo();
    wordButton('venderlo').click();
    expect(dialog().textContent).toContain('vender:inf'); // the invented gloss
    expect(dialog().textContent).toContain('lo:obj');
    expect(dialog().textContent).not.toContain('How it is built.');
    inDialog('More').click();
    expect(dialog().textContent).toContain('How it is built.');
    expect(dialog().textContent).toContain('Track 12');
    expect(inDialog('More')).toBeUndefined();
    inDialog('Close').click();
    expect(dialog()).toBeNull();
    expect(button('Got it')).toBeTruthy();
  });

  it('explains a part of the sentence', async () => {
    await openGo();
    [...document.querySelectorAll('.answer li button')].find((each) => each.textContent === 'venderlo').click();
    expect(dialog().textContent).toContain('pron-on-infinitive');
    expect(dialog().textContent).toContain('How it is built.');
  });

  it('shows common mistakes under the part they belong to', async () => {
    await openGo();
    const openStep = (es) => [...document.querySelectorAll('.answer li button')].find((each) => each.textContent === es).click();
    openStep('Voy a');
    expect(dialog().textContent).toContain('Common mistakes');
    expect(dialog().textContent).toContain('Wrong: Voy vender.Right: Voy a vender.It needs a.');
    expect(dialog().querySelector('s').lang).toBe('es');
    inDialog('Close').click();
    openStep('venderlo');
    expect(dialog().textContent).not.toContain('Common mistakes');
  });

  it('keeps the banner until the common mistakes are approved too', async () => {
    const approved = exercises.map((each) => ({ ...each, review: { status: 'approved', by: 'r', date: TODAY } }));
    await start({ profiles: [profile()], changes: { content: { ...env.content, exercises: approved } } });
    expect(text()).toContain('not yet reviewed');
  });

  it('does not give away a sentence that is still to come', async () => {
    await openGo();
    const upcoming = [2, 3, 4].map((number) => `(${number})`);
    wordButton('Voy a').click();
    inDialog('More').click();
    upcoming.forEach((number) => expect(dialog().textContent).not.toContain(number));
  });

  it('shows other sentences once they are no longer to come', async () => {
    await startPractising({ settings: { sessionLength: 2, newPerSession: 2, collectWords: true } });
    press(' ');
    press('3');
    press(' ');
    wordButton('Voy a').click();
    inDialog('More').click();
    expect(dialog().textContent).toContain('(2)');
  });

  it('ignores grading keys while open, and changes nothing saved', async () => {
    await openGo();
    const before = saved();
    wordButton('Voy a').click();
    ['1', '2', '3', 'u', ' '].forEach((key) => press(key));
    expect(saved()).toEqual(before);
    expect(dialog()).toBeTruthy();
  });

  it('disappears if another tab takes over', async () => {
    await openGo();
    wordButton('Voy a').click();
    env.store.open('p1');
    window.dispatchEvent(new StorageEvent('storage', { key: 'td_owner_p1' }));
    expect(dialog()).toBeNull();
  });
});

describe('summary', () => {
  it('counts answers without retries, and offers to practice what was missed', async () => {
    await startPractising({ settings: { sessionLength: 2, newPerSession: 3, collectWords: true } });
    press(' ');
    press('1'); // legal1 missed, so another "-al" exercise comes back at the end
    press(' ');
    press('3');
    press(' ');
    press('3');
    expect(text()).toContain('2 answered');
    expect(text()).toContain('1 missed');
    expect(text()).toContain('al-words');
    expect(text()).toContain('tomorrow');
    click('Practice these');
    expect(text()).toContain('legal (');
    press(' ');
    press('3');
    expect(saved().answers.at(-1)[4] & 4).toBe(4);
    expect(saved().concepts['al-words'].step).toBe(1);
  });

  it('still allows undo', async () => {
    await startPractising({ settings: { sessionLength: 1, newPerSession: 1, collectWords: true } });
    press(' ');
    press('3');
    expect(text()).toContain('1 answered');
    press('u');
    expect(text()).toContain('legal (1)');
    expect(saved().answers).toEqual([]);
  });
});

describe('when saving fails', () => {
  it('says so until a save works, and keeps the answers', async () => {
    await startPractising();
    env.storage.failWith = 'QuotaExceededError';
    press(' ');
    press('3');
    expect(document.querySelector('[role=alert]').textContent).toContain('full');
    press(' ');
    expect(document.querySelector('[role=alert]')).toBeTruthy();
    click('Download a backup');
    expect(JSON.parse(env.saveFile.mock.calls[0][1]).profile.answers).toHaveLength(1);
    env.storage.failWith = null;
    press('3');
    expect(document.querySelector('[role=alert]')).toBeNull();
    expect(saved().answers).toHaveLength(2);
  });
});

describe('two tabs', () => {
  const otherTabTakesOver = () => {
    env.store.open('p1');
    window.dispatchEvent(new StorageEvent('storage', { key: 'td_owner_p1' }));
  };

  it('stops when another tab takes over, and can take the profile back', async () => {
    await startPractising();
    otherTabTakesOver();
    expect(text()).toContain('open in another tab');
    click('Use it here');
    await vi.waitFor(() => expect(button('Start')).toBeTruthy());
  });

  it('notices at the next save even without being told', async () => {
    await startPractising();
    press(' ');
    env.store.open('p1');
    press('3');
    expect(text()).toContain('open in another tab');
    expect(saved().answers).toEqual([]);
  });

  it('asks before taking a profile that is open elsewhere', async () => {
    const request = vi.fn(async (_name, options, callback) => callback(options.steal ? {} : null));
    await start({ profiles: [profile()], changes: { locks: { request } } });
    expect(text()).toContain('open in another tab');
    click('Use it here');
    await vi.waitFor(() => expect(button('Start')).toBeTruthy());
  });
});

describe('a profile that is busy in another tab', () => {
  const eva = () => profile({ id: 'p2', name: 'Eva', finishedTrack: 2 });
  const locks = { request: async (name, options, callback) => callback(name === 'td_profile_p1' && !options.steal ? null : {}) };
  beforeEach(() => start({ profiles: [profile(), eva()], changes: { locks } }));

  it('can be left alone by switching to another profile', async () => {
    click('Switch to Eva');
    await vi.waitFor(() => expect(env.header.textContent).toContain('Eva'));
  });

  it('can be left alone by creating a profile, and that can be cancelled', async () => {
    click('New profile');
    expect(text()).not.toContain('Welcome');
    click('Cancel');
    await vi.waitFor(() => expect(text()).toContain('open in another tab'));
    click('New profile');
    fill('Your name', 'Leo');
    submit('Create');
    await vi.waitFor(() => expect(env.header.textContent).toContain('Leo'));
  });
});

describe('profiles', () => {
  const eva = () => profile({ id: 'p2', name: 'Eva', finishedTrack: 2 });
  const chooseFile = (contents) => {
    const input = document.querySelector('input[type=file]');
    Object.defineProperty(input, 'files', { value: [{ text: async () => contents }], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('switches between profiles and remembers the choice', async () => {
    await start({ profiles: [profile(), eva()] });
    click('Profiles');
    click('Switch to Eva');
    await vi.waitFor(() => expect(env.header.textContent).toContain('Eva'));
    expect(env.store.device().activeProfile).toBe('p2');
  });

  it('ends up with only the last profile open when two are chosen quickly', async () => {
    const waiting = [];
    const released = [];
    const request = (name, _options, callback) => new Promise((resolve) => {
      waiting.push(() => Promise.resolve(callback({})).then(() => { released.push(name); resolve(); }));
    });
    await start();
    env.store.add(profile());
    env.store.add(eva());
    app.stop();
    env.locks = { request };
    env.store.saveDevice({ activeProfile: 'p1' });
    app = createApp(env);
    const first = app.start();
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    env.store.saveDevice({ activeProfile: 'p2' });
    const second = app.start();
    await vi.waitFor(() => expect(waiting).toHaveLength(2));
    waiting.reverse().forEach((grant) => grant());
    await Promise.all([first, second]);
    expect(env.header.textContent).toContain('Eva');
    await vi.waitFor(() => expect(released).toEqual(['td_profile_p1']));
  });

  it('renames and changes settings', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    fill('Name', 'Ana María');
    fill('Prompts per session', '5');
    fill('New concepts per session', '1');
    submit('Save');
    expect(saved()).toMatchObject({ name: 'Ana María', settings: { sessionLength: 5, newPerSession: 1 } });
  });

  it('refuses settings that make no sense', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    fill('Prompts per session', '0');
    submit('Save');
    expect(document.querySelector('[role=alert]')).toBeTruthy();
    expect(saved().settings.sessionLength).toBe(15);
  });

  it('exports, deletes after asking, and restores', async () => {
    await start({ profiles: [profile({ answers: [[TODAY, 'go1', 'voy-a', 3, 1]] })] });
    click('Profiles');
    click('Download a backup');
    const [name, contents] = env.saveFile.mock.calls[0];
    expect(name).toBe('transfer-drills-ana-2027-01-10.json');
    expect(saved().lastExportAt).toBe(TODAY);
    click('Delete Ana');
    expect(env.store.list()).toHaveLength(1);
    click('Yes, delete');
    expect(env.store.list()).toEqual([]);
    chooseFile(contents);
    await vi.waitFor(() => expect(env.header.textContent).toContain('Ana'));
    expect(env.store.list()).toHaveLength(1);
    expect(env.store.load(env.store.list()[0].id).profile.answers).toHaveLength(1);
  });

  it('says how to move a profile to another device', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    expect(document.body.textContent).toContain('To use this profile on another device, download a backup here and '
      + 'restore it there. The two copies won’t stay in sync.');
  });

  it('can keep a profile after all', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    click('Delete Ana');
    click('Keep it');
    expect(env.store.list()).toHaveLength(1);
    expect(button('Delete Ana')).toBeTruthy();
  });

  it('explains a refused import and changes nothing', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    chooseFile('hello');
    await vi.waitFor(() => expect(document.querySelector('[role=alert]').textContent).toContain("isn't a transfer-drills backup"));
    expect(env.store.list()).toHaveLength(1);
  });

  it('does nothing when choosing a backup is cancelled', async () => {
    const rejections = [];
    const note = (reason) => rejections.push(reason);
    process.on('unhandledRejection', note);
    await start({ profiles: [profile()] });
    click('Profiles');
    const input = document.querySelector('input[type=file]');
    Object.defineProperty(input, 'files', { value: [] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => { setTimeout(resolve, 10); });
    process.off('unhandledRejection', note);
    expect(rejections).toEqual([]);
    expect(document.querySelector('[role=alert]')).toBeNull();
  });

  it('adds another profile', async () => {
    await start({ profiles: [profile()] });
    click('Profiles');
    click('New profile');
    fill('Your name', 'Ana');
    fill('Highest track', '5');
    submit('Create');
    await vi.waitFor(() => expect(env.header.textContent).toContain('Ana (2)'));
  });

  it('offers unreadable data as a download, and leaves it alone', async () => {
    await start({ raw: { td_profile_x: '{broken' } });
    expect(text()).toContain("can't be read");
    click('Download it as it is');
    expect(env.saveFile).toHaveBeenCalledWith('transfer-drills-unreadable-x.json', '{broken');
    expect(env.storage.getItem('td_profile_x')).toBe('{broken');
  });
});
