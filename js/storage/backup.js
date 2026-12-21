import { readProfile, uniqueName } from './profile.js';

const SCHEMA_PREFIX = 'transfer-drills-profile-v';
const SCHEMA_VERSION = 1;

/**
 * @param {object} profile
 * @param {{ appVersion: string, contentVersion: number, now: Date, today: string }} when
 * @returns {{ text: string, profile: object }} the file, and the profile with its export date set, to save
 */
export function exportProfile(profile, { appVersion, contentVersion, now, today }) {
  const exported = { ...profile, lastExportAt: today };
  const { id, ...withoutId } = exported;
  const file = {
    schema: SCHEMA_PREFIX + SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    appVersion,
    contentVersion,
    profile: withoutId,
  };
  return { text: JSON.stringify(file, null, 2), profile: exported };
}

/**
 * Turn a backup into a new profile. Nothing is saved here, so a refused file changes nothing.
 *
 * @param {string} text
 * @param {{ id: string, takenNames: string[] }} target
 * @returns {{ ok: true, profile: object }
 *   | { ok: false, reason: 'not-a-backup' | 'newer' | 'damaged', detail?: string }}
 */
export function importProfile(text, { id, takenNames }) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-a-backup' };
  }
  const version = typeof file?.schema === 'string' && file.schema.startsWith(SCHEMA_PREFIX)
    ? Number(file.schema.slice(SCHEMA_PREFIX.length))
    : NaN;
  if (!Number.isInteger(version)) return { ok: false, reason: 'not-a-backup' };
  if (version > SCHEMA_VERSION) return { ok: false, reason: 'newer' };

  const result = readProfile({ ...file.profile, id });
  if (result.status === 'newer') return { ok: false, reason: 'newer' };
  if (result.status !== 'ok') return { ok: false, reason: 'damaged', detail: result.reason };
  return { ok: true, profile: { ...result.profile, name: uniqueName(result.profile.name, takenNames) } };
}

/**
 * @param {{ name: string }} profile
 * @param {string} today
 * @returns {string}
 */
export function backupFileName({ name }, today) {
  const safeName = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'profile';
  return `transfer-drills-${safeName}-${today}.json`;
}
