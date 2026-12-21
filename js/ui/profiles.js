import { el } from './dom.js';
import { damagedProfiles, restorePicker } from './setup.js';

/** One button for each profile that can be switched to. */
export function switchButtons(profiles, onSwitch) {
  return profiles.map(({ id, name, finishedTrack }) => el('p', {},
    el('button', { type: 'button', class: 'secondary', onclick: () => onSwitch(id) }, `Switch to ${name}`),
    ` Track ${finishedTrack}`));
}

/** The open profile's settings and backup, and switching to others. */
export function profilesScreen(view) {
  const { profile, others, damaged, isDeleting } = view;
  return el('section', {},
    el('h2', { tabindex: -1 }, 'Profiles'),
    settingsForm(view),
    el('h3', {}, 'Backup'),
    el('p', {}, profile.lastExportAt ? `Last backup: ${profile.lastExportAt}.` : 'No backup yet.',
      ' Clearing this site’s data in your browser erases everything, so keep a backup.'),
    el('p', {}, 'To use this profile on another device, download a backup here and restore it there. The two copies '
      + 'won’t stay in sync.'),
    el('button', { type: 'button', onclick: view.onExport }, 'Download a backup'),
    restorePicker(view.onImport),
    el('h3', {}, 'Other profiles'),
    switchButtons(others, view.onSwitch),
    damagedProfiles(damaged, view.onDownloadDamaged),
    el('button', { type: 'button', class: 'secondary', onclick: view.onNew }, 'New profile'),
    el('h3', {}, 'Delete'),
    isDeleting
      ? el('div', { role: 'group', 'aria-label': 'Confirm deleting' },
        el('p', {}, `Delete ${profile.name} and all its progress? Download a backup first if you might want it back.`),
        el('button', { type: 'button', class: 'contrast', onclick: view.onConfirmDelete }, 'Yes, delete'),
        el('button', { type: 'button', class: 'secondary', 'data-focus': 'keep', onclick: view.onCancelDelete }, 'Keep it'))
      : el('button', { type: 'button', class: 'outline contrast', onclick: view.onDelete }, `Delete ${profile.name}`));
}

function settingsForm({ profile, onSave }) {
  const { sessionLength, newPerSession } = profile.settings;
  const onsubmit = (event) => {
    event.preventDefault();
    // Not "length": form.elements.length is the number of fields.
    const { name, prompts, fresh } = event.target.elements;
    onSave({ name: name.value.trim(), sessionLength: Number(prompts.value), newPerSession: Number(fresh.value) });
  };
  return el('form', { onsubmit, novalidate: true },
    el('label', {}, 'Name', el('input', { name: 'name', value: profile.name, autocomplete: 'off', maxlength: 60 })),
    el('label', {}, 'Prompts per session (1 to 100)',
      el('input', { name: 'prompts', type: 'number', min: 1, max: 100, value: sessionLength })),
    el('label', {}, 'New concepts per session (0 to 20)',
      el('input', { name: 'fresh', type: 'number', min: 0, max: 20, value: newPerSession })),
    el('button', { type: 'submit' }, 'Save'));
}
