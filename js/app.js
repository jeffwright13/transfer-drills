import { loadContent } from './content.js';
import { createStore, randomId } from './storage/store.js';
import { makeDeck } from './deck.js';
import { createApp } from './ui/app.js';
import { el } from './ui/dom.js';
import { UNKNOWN_VERSION, readVersion } from './version.js';

// Wrapped in an arrow function because browsers reject fetch when it is called detached from window.
const fetchFn = (url) => fetch(url);
const root = document.querySelector('main');

/** Offer text as a download. A browser has no direct way to save a file, so this clicks a temporary link. */
function saveFile(name, contents, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  el('a', { href: url, download: name }).click();
  // Freed later, because some browsers read it after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function start() {
  const [content, version] = await Promise.all([loadContent(fetchFn), readVersion(fetchFn)]);
  document.querySelector('#version').textContent = version;
  const makeId = () => randomId(crypto);
  await createApp({
    root,
    header: document.querySelector('#status'),
    page: window,
    store: createStore({ storage: localStorage, makeId }),
    locks: navigator.locks,
    content,
    appVersion: version === UNKNOWN_VERSION ? 'unknown' : version.slice(1),
    now: () => new Date(),
    random: Math.random,
    makeId,
    saveFile,
    makeDeck,
  }).start();
}

start().catch((error) => {
  console.error(error);
  root.replaceChildren(el('p', { role: 'alert' },
    'The app could not start. Check your connection, and that this browser allows sites to store data, then reload.'));
});
