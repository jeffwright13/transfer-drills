import { describe, expect, it, vi } from 'vitest';
import { UNKNOWN_VERSION, readVersion, showVersion } from '../js/version.js';

const respondWith = (body, ok = true) => vi.fn(async () => ({ ok, json: async () => body }));

describe('readVersion', () => {
  it('reads the version from package.json', async () => {
    const fetchFn = respondWith({ version: '1.2.3' });
    expect(await readVersion(fetchFn)).toBe('v1.2.3');
    expect(fetchFn).toHaveBeenCalledWith('./package.json');
  });

  it.each([
    ['the file is missing', respondWith({}, false)],
    ['there is no version field', respondWith({ name: 'x' })],
    ['the version is not text', respondWith({ version: 3 })],
    ['the version is blank', respondWith({ version: ' ' })],
    ['the request fails', vi.fn(async () => { throw new Error('offline'); })],
  ])('falls back to the placeholder when %s', async (_reason, fetchFn) => {
    expect(await readVersion(fetchFn)).toBe(UNKNOWN_VERSION);
  });
});

describe('showVersion', () => {
  it('writes the version into the element as text', async () => {
    const element = { textContent: '' };
    await showVersion(element, respondWith({ version: '0.1.0' }));
    expect(element.textContent).toBe('v0.1.0');
  });
});
