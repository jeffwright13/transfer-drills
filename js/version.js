export const UNKNOWN_VERSION = 'v?.?.?';

/**
 * Read the app version from package.json, its only source.
 * Never rejects: a missing version shouldn't stop the page from loading.
 *
 * @param {typeof fetch} fetchFn
 * @returns {Promise<string>} for example "v0.1.0", or UNKNOWN_VERSION
 */
export async function readVersion(fetchFn) {
  try {
    const response = await fetchFn('./package.json');
    if (!response.ok) return UNKNOWN_VERSION;
    const { version } = await response.json();
    return typeof version === 'string' && version.trim() ? `v${version}` : UNKNOWN_VERSION;
  } catch {
    return UNKNOWN_VERSION;
  }
}

/**
 * @param {{ textContent: string | null }} element
 * @param {typeof fetch} fetchFn
 */
export async function showVersion(element, fetchFn) {
  element.textContent = await readVersion(fetchFn);
}
