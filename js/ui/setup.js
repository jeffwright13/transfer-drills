import { FIRST_TRACK, LAST_TRACK } from '../core/curriculum.js';
import { el } from './dom.js';

/** A drop-down of every track. */
export function trackPicker(selected, onchange) {
  const options = [];
  for (let track = FIRST_TRACK; track <= LAST_TRACK; track += 1) {
    options.push(el('option', { value: track, selected: track === selected }, `Track ${track}`));
  }
  return el('label', {}, 'Highest track you’ve finished',
    el('select', { name: 'track', 'data-focus': 'track', onchange }, options),
    el('small', {}, 'Listening again to an earlier track doesn’t change this.'));
}

/** A file picker that hands over the text of the chosen backup. */
export function restorePicker(onImport) {
  const onchange = async ({ target }) => {
    const [file] = target.files;
    if (file) onImport(await file.text()); // there is none if choosing was cancelled
  };
  return el('label', {}, 'Restore a backup', el('input', { type: 'file', accept: '.json,application/json', onchange }));
}

/** Saved data the app can't use. It can be downloaded, and is never changed. */
export function damagedProfiles(profiles, onDownload) {
  return profiles.map(({ id, status }) => el('article', {},
    el('p', {}, status === 'newer'
      ? 'A saved profile comes from a newer version of this app. Reload the page to update.'
      : "A saved profile can't be read. It has not been changed."),
    el('button', { type: 'button', class: 'secondary', onclick: () => onDownload(id) }, 'Download it as it is')));
}

/** Create a profile, or restore one. */
export function setupScreen({ isFirst, damaged, onCreate, onImport, onDownloadDamaged, onCancel }) {
  const onsubmit = (event) => {
    event.preventDefault();
    const { name, track } = event.target.elements;
    onCreate({ name: name.value, finishedTrack: Number(track.value) });
  };
  return el('section', {},
    el('h2', { tabindex: -1 }, isFirst ? 'Welcome' : 'New profile'),
    isFirst && el('p', {}, 'Build Spanish sentences using only what the course has taught you so far. Everything you do '
      + 'is saved in this browser, and nowhere else.'),
    damagedProfiles(damaged, onDownloadDamaged),
    el('form', { onsubmit, novalidate: true },
      el('label', {}, 'Your name', el('input', { name: 'name', autocomplete: 'off', maxlength: 60 })),
      trackPicker(FIRST_TRACK),
      el('button', { type: 'submit' }, 'Create'),
      onCancel && el('button', { type: 'button', class: 'secondary', onclick: onCancel }, 'Cancel')),
    restorePicker(onImport));
}
