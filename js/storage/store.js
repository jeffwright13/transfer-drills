import { readProfile, validateProfile } from './profile.js';

const DEVICE_KEY = 'td_device';
const PROFILE_PREFIX = 'td_profile_';
const OWNER_PREFIX = 'td_owner_';
const FULL_ERRORS = ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'];
const ID_BYTES = 16;

/**
 * crypto.randomUUID would be shorter, but browsers offer it only on HTTPS and localhost.
 *
 * @param {Crypto} source
 * @returns {string}
 */
export function randomId(source) {
  const bytes = source.getRandomValues(new Uint8Array(ID_BYTES));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Everything the app keeps in the browser. Failures are returned as { ok: false, reason }, not thrown,
 * so a caller has to decide what to tell the learner.
 *
 * @param {{ storage: Storage, makeId: () => string }} tools
 */
export function createStore({ storage, makeId }) {
  const write = (key, value) => {
    try {
      storage.setItem(key, value);
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: FULL_ERRORS.includes(error.name) ? 'full' : 'failed' };
    }
  };

  const writeProfile = (profile) => {
    const problems = validateProfile(profile);
    if (problems.length > 0) return { ok: false, reason: 'invalid', detail: problems.join('; ') };
    return write(PROFILE_PREFIX + profile.id, JSON.stringify(profile));
  };

  /** Data that can't be used comes back as `raw`, so it can be downloaded. It is never changed. */
  function load(id) {
    const raw = storage.getItem(PROFILE_PREFIX + id);
    if (raw === null) return { status: 'missing' };
    const result = readProfile(parse(raw));
    if (result.status !== 'ok') return { ...result, raw };
    if (result.profile.id !== id) return { status: 'unreadable', reason: 'stored under the wrong id', raw };
    return result;
  }

  function list() {
    const keys = Array.from({ length: storage.length }, (_empty, position) => storage.key(position));
    const found = keys.filter((key) => key?.startsWith(PROFILE_PREFIX)).map((key) => {
      const id = key.slice(PROFILE_PREFIX.length);
      const { status, profile } = load(id);
      return { id, status, name: profile?.name, finishedTrack: profile?.finishedTrack };
    });
    const usable = found.filter(({ status }) => status === 'ok').sort((a, b) => a.name.localeCompare(b.name));
    return [...usable, ...found.filter(({ status }) => status !== 'ok')];
  }

  function add(profile) {
    if (storage.getItem(PROFILE_PREFIX + profile.id) !== null) return { ok: false, reason: 'exists' };
    return writeProfile(profile);
  }

  /**
   * Open a profile for saving. This tab becomes its owner, and any other tab loses the right to save it.
   * Ownership is claimed before reading, so another tab can't save between the two.
   */
  function open(id) {
    const before = load(id);
    if (before.status !== 'ok') return before;
    const ownerKey = OWNER_PREFIX + id;
    const token = makeId();
    write(ownerKey, token);
    const isOwner = () => storage.getItem(ownerKey) === token;
    return {
      ...load(id),
      ownerKey,
      isOwner,
      save(profile) {
        if (!isOwner()) return { ok: false, reason: 'not-owner' };
        // Saving uses the id inside the profile, so a mix-up here would overwrite somebody else's data.
        if (profile.id !== id) return { ok: false, reason: 'invalid', detail: 'this is a different profile' };
        return writeProfile(profile);
      },
    };
  }

  function remove(id) {
    storage.removeItem(PROFILE_PREFIX + id);
    storage.removeItem(OWNER_PREFIX + id);
    const { activeProfile, ...rest } = device();
    if (activeProfile === id) write(DEVICE_KEY, JSON.stringify(rest));
  }

  function device() {
    const saved = parse(storage.getItem(DEVICE_KEY));
    return typeof saved === 'object' && saved !== null && !Array.isArray(saved) ? saved : {};
  }

  const saveDevice = (changes) => write(DEVICE_KEY, JSON.stringify({ ...device(), ...changes }));

  return { list, load, add, open, remove, device, saveDevice };
}

/**
 * Call onLost once when another tab takes over this profile. Browsers send "storage" events only to the
 * other tabs, never to the one that made the change. Their key is null when everything was cleared.
 *
 * @param {EventTarget} page normally `window`
 * @param {{ ownerKey: string, isOwner: () => boolean }} session
 * @param {() => void} onLost
 * @returns {() => void} stops watching
 */
export function watchOwner(page, session, onLost) {
  const stop = () => page.removeEventListener('storage', check);
  function check({ key }) {
    if ((key !== session.ownerKey && key !== null) || session.isOwner()) return;
    stop();
    onLost();
  }
  page.addEventListener('storage', check);
  return stop;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
