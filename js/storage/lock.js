/**
 * Hold a browser lock, so that a second tab can tell the profile is open here. The browser keeps a lock for
 * as long as the promise returned by the callback is pending, and drops it if the tab closes.
 *
 * @param {LockManager | undefined} locks navigator.locks, which is missing outside HTTPS and localhost
 * @param {string} name
 * @param {{ steal?: boolean, onLost?: () => void }} [options]
 * @returns {Promise<{ status: 'held' | 'busy' | 'unavailable', release: () => void }>}
 */
export function holdLock(locks, name, { steal = false, onLost = () => {} } = {}) {
  const nothingToRelease = () => {};
  if (!locks) return Promise.resolve({ status: 'unavailable', release: nothingToRelease });

  return new Promise((resolve) => {
    let isHeld = false;
    const hold = (lock) => {
      if (!lock) {
        resolve({ status: 'busy', release: nothingToRelease });
        return undefined;
      }
      isHeld = true;
      return new Promise((release) => {
        resolve({ status: 'held', release });
      });
    };
    locks.request(name, steal ? { steal: true } : { ifAvailable: true }, hold).catch(() => {
      if (isHeld) onLost();
      else resolve({ status: 'unavailable', release: nothingToRelease });
    });
  });
}
