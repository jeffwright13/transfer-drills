import { indexById } from './core/curriculum.js';

/**
 * Load the concepts, words and exercises.
 *
 * @param {typeof fetch} fetchFn
 * @returns {Promise<{ contentVersion: number, concepts: Map<string, object>, lexicon: Map<string, object>,
 *   exercises: object[] }>} rejects, naming the file, if any is missing
 */
export async function loadContent(fetchFn) {
  const read = async (path) => {
    const url = `./data/${path}`;
    const response = await fetchFn(url);
    if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
    return response.json();
  };
  const { contentVersion, exerciseFiles } = await read('version.json');
  const [concepts, lexicon, ...exercises] = await Promise.all([
    read('concepts.json'),
    read('lexicon.json'),
    ...exerciseFiles.map((name) => read(`exercises/${name}`)),
  ]);
  return { contentVersion, concepts: indexById(concepts), lexicon: indexById(lexicon), exercises: exercises.flat() };
}
