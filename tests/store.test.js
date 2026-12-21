import { describe, expect, it, vi } from 'vitest';
import { createStore, randomId, watchOwner } from '../js/storage/store.js';
import { fakeStorage, fullProfile } from './fixtures/storage.js';

const setUp = (initial = { td_profile_p1: JSON.stringify(fullProfile()) }) => {
  const storage = fakeStorage(initial);
  let next = 0;
  const makeId = () => `token-${next += 1}`;
  return { storage, store: createStore({ storage, makeId }) };
};

it('makes ids that are long and different', () => {
  const ids = [randomId(crypto), randomId(crypto)];
  expect(ids[0]).toMatch(/^[0-9a-f]{32}$/);
  expect(ids[0]).not.toBe(ids[1]);
});

describe('reading', () => {
  it('lists profiles by name, and keeps going past damaged ones', () => {
    const { store } = setUp({
      other_app: 'x', td_device: '{}', td_owner_p1: 'x',
      td_profile_p1: JSON.stringify({ ...fullProfile(), name: 'Zoe' }),
      td_profile_p2: JSON.stringify({ ...fullProfile(), id: 'p2', name: 'Ana' }),
      td_profile_p3: '{not json',
      td_profile_p4: JSON.stringify({ ...fullProfile(), schemaVersion: 9 }),
    });
    expect(store.list().map(({ id, status, name }) => [id, status, name])).toEqual([
      ['p2', 'ok', 'Ana'], ['p1', 'ok', 'Zoe'], ['p3', 'unreadable', undefined], ['p4', 'newer', undefined],
    ]);
  });

  it('returns the original text of data it cannot use, and leaves it stored', () => {
    const { store, storage } = setUp({ td_profile_p1: '{not json' });
    expect(store.load('p1')).toMatchObject({ status: 'unreadable', raw: '{not json' });
    expect(storage.getItem('td_profile_p1')).toBe('{not json');
  });

  it('copes with another tab removing data while it lists', () => {
    const { store, storage } = setUp();
    storage.key = () => null;
    expect(store.list()).toEqual([]);
  });

  it('says when a profile is missing', () => expect(setUp().store.load('nope').status).toBe('missing'));

  it('treats a profile stored under the wrong id as unreadable', () => {
    expect(setUp({ td_profile_p9: JSON.stringify(fullProfile()) }).store.load('p9').status).toBe('unreadable');
  });
});

describe('saving', () => {
  it('adds, opens, saves and reloads a profile', () => {
    const { store } = setUp({});
    expect(store.add(fullProfile())).toEqual({ ok: true });
    const session = store.open('p1');
    expect(session.profile).toEqual(fullProfile());
    expect(session.save({ ...session.profile, name: 'Eva' })).toEqual({ ok: true });
    expect(store.load('p1').profile.name).toBe('Eva');
  });

  it('refuses to add over an existing profile', () => {
    const { store } = setUp();
    expect(store.add({ ...fullProfile(), name: 'Eva' })).toEqual({ ok: false, reason: 'exists' });
    expect(store.load('p1').profile.name).toBe('Ana');
  });

  it('refuses to save an invalid profile', () => {
    const { store } = setUp();
    expect(store.open('p1').save({ ...fullProfile(), finishedTrack: 0 })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(store.add({ ...fullProfile(), id: 'p2', name: '' })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(store.load('p1').profile).toEqual(fullProfile());
  });

  it('refuses to save a different profile through an open one', () => {
    const { store } = setUp();
    store.add({ ...fullProfile(), id: 'p2', name: 'Eva' });
    const session = store.open('p1');
    expect(session.save({ ...fullProfile(), id: 'p2' })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(store.load('p2').profile.name).toBe('Eva');
  });

  it.each([['QuotaExceededError', 'full'], ['SecurityError', 'failed']])('reports %s as "%s" and keeps the old data', (name, reason) => {
    const { store, storage } = setUp();
    const session = store.open('p1');
    storage.failWith = name;
    expect(session.save({ ...fullProfile(), name: 'Eva' })).toEqual({ ok: false, reason });
    storage.failWith = null;
    expect(store.load('p1').profile.name).toBe('Ana');
    expect(session.save({ ...fullProfile(), name: 'Eva' })).toEqual({ ok: true });
  });

  it('does not open data it cannot use, or take ownership of it', () => {
    const { store, storage } = setUp({ td_profile_p1: '{not json' });
    const result = store.open('p1');
    expect(result.status).toBe('unreadable');
    expect(result).not.toHaveProperty('save');
    expect(storage.getItem('td_owner_p1')).toBeNull();
  });

  it('opens read-only when ownership cannot be written', () => {
    const { store, storage } = setUp();
    storage.failWith = 'QuotaExceededError';
    const session = store.open('p1');
    expect(session.profile.name).toBe('Ana');
    storage.failWith = null;
    expect(session.save(fullProfile())).toEqual({ ok: false, reason: 'not-owner' });
  });
});

describe('two tabs', () => {
  it('lets only the latest tab save', () => {
    const { store } = setUp();
    const first = store.open('p1');
    const second = store.open('p1');
    expect(second.save({ ...fullProfile(), name: 'Second' })).toEqual({ ok: true });
    expect(first.save({ ...fullProfile(), name: 'First' })).toEqual({ ok: false, reason: 'not-owner' });
    expect(first.isOwner()).toBe(false);
    expect(store.load('p1').profile.name).toBe('Second');
  });

  it('does not bring back a profile deleted in another tab', () => {
    const { store } = setUp();
    const session = store.open('p1');
    store.remove('p1');
    expect(session.save(fullProfile())).toEqual({ ok: false, reason: 'not-owner' });
    expect(store.list()).toEqual([]);
  });

  it('tells a tab when another one takes over, and only then', () => {
    const { store } = setUp();
    const first = store.open('p1');
    const page = new EventTarget();
    const onLost = vi.fn();
    const stop = watchOwner(page, first, onLost);
    const storageEvent = (key) => page.dispatchEvent(Object.assign(new Event('storage'), { key }));
    storageEvent('td_owner_p1');
    expect(onLost).not.toHaveBeenCalled();
    store.open('p1');
    storageEvent('td_device');
    expect(onLost).not.toHaveBeenCalled();
    storageEvent('td_owner_p1');
    storageEvent('td_owner_p1');
    expect(onLost).toHaveBeenCalledTimes(1);
    stop();
  });

  it('notices when all site data is cleared', () => {
    const { store, storage } = setUp();
    const first = store.open('p1');
    const page = new EventTarget();
    const onLost = vi.fn();
    watchOwner(page, first, onLost);
    storage.removeItem('td_owner_p1');
    page.dispatchEvent(Object.assign(new Event('storage'), { key: null }));
    expect(onLost).toHaveBeenCalledTimes(1);
  });
});

describe('device settings', () => {
  it('saves and merges them', () => {
    const { store } = setUp({});
    expect(store.device()).toEqual({});
    store.saveDevice({ theme: 'dark' });
    store.saveDevice({ activeProfile: 'p1' });
    expect(store.device()).toEqual({ theme: 'dark', activeProfile: 'p1' });
  });

  it.each([['{oops'], ['[]'], ['null']])('starts again from %s, since nothing there is worth keeping', (text) => {
    expect(setUp({ td_device: text }).store.device()).toEqual({});
  });

  it('forgets the active profile when it is deleted', () => {
    const { store, storage } = setUp();
    store.saveDevice({ theme: 'dark', activeProfile: 'p1' });
    store.open('p1');
    store.remove('p1');
    expect(store.device()).toEqual({ theme: 'dark' });
    expect(storage.length).toBe(1);
  });

  it('keeps another active profile when one is deleted', () => {
    const { store } = setUp();
    store.saveDevice({ activeProfile: 'p2' });
    store.remove('p1');
    expect(store.device()).toEqual({ activeProfile: 'p2' });
  });
});
