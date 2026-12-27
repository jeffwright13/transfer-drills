import { count, el } from './dom.js';

const LIMITS = [5, 10, 20, 50];

/**
 * Choose tracks for one session, finished or not.
 *
 * @param {{ sentencesByTrack: Map<number, number>, finishedTrack: number, chosen: Set<number>, limit: number,
 *   onStart: (choice: { tracks: number[], limit: number }) => void, onCancel: () => void,
 *   onDownload: (choice: { tracks: number[], kind: 'sentences' | 'words', format: 'tsv' | 'json' }) => void }} view
 *   `limit` is Infinity for all sentences
 */
export function customScreen({ sentencesByTrack, finishedTrack, chosen, limit, onStart, onCancel, onDownload }) {
  const total = el('p', { role: 'status' });
  const boxes = [...sentencesByTrack].map(([track]) => el('input', {
    type: 'checkbox', name: 'track', value: track, checked: chosen.has(track), onchange: () => showTotal(),
  }));
  const chosenTracks = () => boxes.filter(({ checked }) => checked).map(({ value }) => Number(value));
  function showTotal() {
    const sentences = chosenTracks().reduce((sum, track) => sum + sentencesByTrack.get(track), 0);
    total.textContent = `${count(sentences, 'sentence')} chosen.`;
  }
  const choose = (label, isChosen) => el('button', { type: 'button', class: 'outline secondary', onclick: () => {
    boxes.forEach((box) => { box.checked = isChosen(Number(box.value)); });
    showTotal();
  } }, label);
  showTotal();

  const onsubmit = (event) => {
    event.preventDefault();
    const { value } = event.target.elements.limit;
    onStart({ tracks: chosenTracks(), limit: value === 'all' ? Infinity : Number(value) });
  };
  return el('section', {},
    el('h2', { tabindex: -1 }, 'Custom practice'),
    el('p', {}, 'Check older tracks, test yourself on everything, or look ahead. Correct answers here don’t change your '
      + 'reviews. If you miss something you’re already reviewing, it comes back by tomorrow.'),
    el('form', { onsubmit, novalidate: true },
      el('fieldset', {},
        el('legend', {}, 'Tracks'),
        el('div', { class: 'quiet' },
          choose('Finished tracks', (track) => track <= finishedTrack), choose('All tracks', () => true), choose('None', () => false)),
        boxes.map((box) => {
          const track = Number(box.value);
          return el('label', {}, box, `Track ${track}`,
            // Not <small>: Pico moves that onto its own line inside a fieldset.
            el('span', { class: 'note' }, ` · ${count(sentencesByTrack.get(track), 'sentence')}${track > finishedTrack ? ', ahead' : ''}`));
        }),
        el('p', { class: 'note' }, 'Only tracks with sentences are listed. More are on the way.')),
      el('label', {}, 'How many',
        el('select', { name: 'limit' },
          el('option', { value: 'all', selected: limit === Infinity }, 'All of them'),
          LIMITS.map((number) => el('option', { value: number, selected: limit === number }, `Up to ${number}`)))),
      total,
      el('button', { type: 'submit' }, 'Start'),
      el('button', { type: 'button', class: 'secondary', onclick: onCancel }, 'Cancel'),
      downloads(chosenTracks, onDownload)));
}

/** Download the chosen tracks instead of practising them. */
function downloads(chosenTracks, onDownload) {
  const format = el('select', { name: 'format' },
    el('option', { value: 'apkg' }, 'Anki deck, ready to import'), el('option', { value: 'tsv' }, 'TSV, for Anki or a spreadsheet'),
    el('option', { value: 'json' }, 'JSON, for other programs'));
  const download = (kind, label) => el('button', { type: 'button', class: 'outline',
    onclick: () => onDownload({ tracks: chosenTracks(), kind, format: format.value }) }, label);
  return el('section', {},
    el('h3', {}, 'Download'),
    el('p', {}, 'The sentences of the chosen tracks, or the words they teach, to study elsewhere. Downloading '
      + 'again later updates the same cards in Anki. Use one format there: a deck doesn’t replace cards from TSV.'),
    el('label', {}, 'Format', format),
    el('div', { class: 'quiet' }, download('sentences', 'Download sentences'), download('words', 'Download words')));
}
