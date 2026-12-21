import { showVersion } from './version.js';

// Wrapped in an arrow function because browsers reject fetch when it is called detached from window.
showVersion(document.querySelector('#version'), (url) => fetch(url));
