import { describe, expect, it } from 'vitest';
import { backupFileName, exportProfile, importProfile } from '../js/storage/backup.js';
import { fullProfile } from './fixtures/storage.js';

const when = { appVersion: '0.2.0', contentVersion: 2, now: new Date('2027-01-15T18:00:00Z'), today: '2027-01-15' };
const target = { id: 'new', takenNames: [] };
const edited = (change) => {
  const file = JSON.parse(exportProfile(fullProfile(), when).text);
  change(file);
  return JSON.stringify(file);
};

it('gives back equal data, apart from the id', () => {
  const { text, profile } = exportProfile(fullProfile(), when);
  expect(importProfile(text, target)).toEqual({ ok: true, profile: { ...profile, id: 'new' } });
  expect(profile).toEqual({ ...fullProfile(), lastExportAt: '2027-01-15' });
});

it('describes the file and leaves out the id', () => {
  const file = JSON.parse(exportProfile(fullProfile(), when).text);
  expect(file).toMatchObject({
    schema: 'transfer-drills-profile-v1', exportedAt: '2027-01-15T18:00:00.000Z', appVersion: '0.2.0', contentVersion: 2,
  });
  expect(file.profile).not.toHaveProperty('id');
});

it('renames an import whose name is taken', () => {
  const { text } = exportProfile(fullProfile(), when);
  expect(importProfile(text, { id: 'new', takenNames: ['Ana'] }).profile.name).toBe('Ana (2)');
});

describe('refused files', () => {
  it.each([
    ['text that is not JSON', 'hello', 'not-a-backup'],
    ['JSON that is not an object', 'null', 'not-a-backup'],
    ['another kind of file', '{"schema":"something-else"}', 'not-a-backup'],
    ['a format without a number', '{"schema":"transfer-drills-profile-v"}', 'not-a-backup'],
    ['format 0', '{"schema":"transfer-drills-profile-v0"}', 'not-a-backup'],
    ['a newer file format', edited((f) => { f.schema = 'transfer-drills-profile-v2'; }), 'newer'],
    ['a newer profile', edited((f) => { f.profile.schemaVersion = 2; }), 'newer'],
    ['a damaged profile', edited((f) => { f.profile.answers[0][3] = 9; }), 'damaged'],
    ['no profile', edited((f) => { delete f.profile; }), 'damaged'],
  ])('%s', (_name, text, reason) => {
    expect(importProfile(text, target)).toMatchObject({ ok: false, reason });
  });

  it('says what is damaged', () => {
    const result = importProfile(edited((f) => { f.profile.finishedTrack = 200; }), target);
    expect(result.detail).toContain('finishedTrack');
  });
});

it.each([
  ['Ana', 'transfer-drills-ana-2027-01-15.json'],
  ['José / ../x', 'transfer-drills-josé-x-2027-01-15.json'],
  ['???', 'transfer-drills-profile-2027-01-15.json'],
])('names the backup of %j safely', (name, expected) => {
  expect(backupFileName({ ...fullProfile(), name }, '2027-01-15')).toBe(expected);
});
