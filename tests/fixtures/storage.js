/** A stand-in for localStorage. Set `failWith` to make writes fail the way a browser would. */
export function fakeStorage(initial = {}) {
  const items = new Map(Object.entries(initial));
  return {
    failWith: null,
    get length() { return items.size; },
    key: (position) => [...items.keys()][position] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      if (this.failWith) throw Object.assign(new Error('write failed'), { name: this.failWith });
      items.set(key, String(value));
    },
    removeItem: (key) => items.delete(key),
  };
}

/** A profile using every kind of stored data. */
export const fullProfile = () => ({
  schemaVersion: 1, id: 'p1', name: 'Ana', createdAt: '2027-01-10', lastExportAt: null,
  settings: { sessionLength: 15, newPerSession: 3, collectWords: true },
  finishedTrack: 14,
  concepts: { 'expr-puedo': { step: 2, due: '2027-01-18', lastUp: '2027-01-15' } },
  words: {
    course: { 'mañana:adv': { seen: 4, lastSeen: '2027-01-15', recent: ['ex-0010'], starred: false, hidden: false } },
    own: { 'own-1': { spanish: 'la mochila', english: 'backpack', type: 'noun', gender: 'f', note: '',
      createdAt: '2027-01-15', starred: true, hidden: false } },
    cards: { 'own-1': { step: 1, due: '2027-01-16', lastUp: null } },
  },
  answers: [['2027-01-15', 'ex-0010', 'expr-puedo', 3, 1], ['2027-01-15', null, 'word:own-1', 1, 1]],
  base: { through: '2027-01-12', concepts: {}, cards: {}, totals: { 'expr-puedo': [1, 0, 2, 0] } },
});
