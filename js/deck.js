import { buildDeck } from './core/anki.js';

// The libraries are large (sql.js is about 700 KB), so they load only when the first deck is made.
const VENDOR = './js/vendor/';
let loading;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(script);
  });
}

async function loadTools() {
  // Both are older-style scripts that define a global, rather than ES modules.
  await Promise.all([loadScript(`${VENDOR}sql-wasm-browser.js`), loadScript(`${VENDOR}jszip.min.js`)]);
  const SQL = await window.initSqlJs({ locateFile: (file) => VENDOR + file });
  return { SQL, JSZip: window.JSZip };
}

async function sha1(text) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {'sentences' | 'words'} kind
 * @param {object[]} rows
 * @returns {Promise<Uint8Array>} the .apkg file
 */
export async function makeDeck(kind, rows) {
  loading ??= loadTools();
  try {
    const { SQL, JSZip } = await loading;
    return await buildDeck(kind, rows, { SQL, JSZip, sha1, now: new Date() });
  } catch (error) {
    loading = undefined; // so that a later try loads them again
    throw error;
  }
}
