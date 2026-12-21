import { expect, it, vi } from 'vitest';
import { holdLock } from '../js/storage/lock.js';

/** Copies the parts of navigator.locks we use, including how a stolen lock rejects its request. */
function fakeLocks() {
  const held = new Map();
  return {
    request: (name, options, callback) => new Promise((resolve, reject) => {
      if (held.has(name) && options.ifAvailable) {
        resolve(callback(null));
        return;
      }
      held.get(name)?.(Object.assign(new Error('stolen'), { name: 'AbortError' }));
      held.set(name, reject);
      Promise.resolve(callback({ name })).then((value) => {
        if (held.get(name) === reject) held.delete(name);
        resolve(value);
      });
    }),
  };
}

it('holds a lock until released', async () => {
  const locks = fakeLocks();
  const onLost = vi.fn();
  const first = await holdLock(locks, 'p1', { onLost });
  expect(first.status).toBe('held');
  expect((await holdLock(locks, 'p1')).status).toBe('busy');
  first.release();
  await vi.waitFor(async () => expect((await holdLock(locks, 'p1')).status).toBe('held'));
  expect(onLost).not.toHaveBeenCalled();
});

it('tells the first tab when its lock is taken', async () => {
  const locks = fakeLocks();
  const onLost = vi.fn();
  await holdLock(locks, 'p1', { onLost });
  expect((await holdLock(locks, 'p1', { steal: true })).status).toBe('held');
  await vi.waitFor(() => expect(onLost).toHaveBeenCalledTimes(1));
});

it('says when locks are missing or refused, so the owner token is used alone', async () => {
  expect((await holdLock(undefined, 'p1')).status).toBe('unavailable');
  const refusing = { request: async () => { throw new Error('SecurityError'); } };
  const onLost = vi.fn();
  expect((await holdLock(refusing, 'p1', { onLost })).status).toBe('unavailable');
  expect(onLost).not.toHaveBeenCalled();
});
