import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const HOOK = resolve('hooks/pre-commit');
const PASSING = 'process.exit(0);\n';
const FAILING = 'process.exit(1);\n';

// Git sets GIT_DIR and similar while a hook runs. Without removing them, these tests would act on the
// real repo when the commit hook runs the suite.
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

describe('pre-commit hook', () => {
  let repo;
  const git = (...args) => execFileSync('git', args, { cwd: repo, env: cleanEnv, encoding: 'utf8' });
  const write = (name, text) => writeFileSync(join(repo, name), text);
  const runHook = () => spawnSync('sh', [HOOK], { cwd: repo, env: cleanEnv, encoding: 'utf8' }).status;

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'hook-test-'));
    git('init', '-q');
    write('package.json', JSON.stringify({ scripts: { test: 'node check.js' } }));
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  it('passes when the staged files pass', () => {
    write('check.js', PASSING);
    git('add', 'package.json', 'check.js');
    expect(runHook()).toBe(0);
  });

  it('blocks a staged failure even when the fix is on disk but not staged', () => {
    write('check.js', FAILING);
    git('add', 'package.json', 'check.js');
    write('check.js', PASSING);
    expect(runHook()).toBe(1);
  });

  it('ignores unstaged breakage and leaves the working files alone', () => {
    write('check.js', PASSING);
    git('add', 'package.json', 'check.js');
    write('check.js', FAILING);
    expect(runHook()).toBe(0);
    expect(readFileSync(join(repo, 'check.js'), 'utf8')).toBe(FAILING);
  });
});

describe('serve script', () => {
  it('listens only on this computer, because the folder can hold course material', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(scripts.serve).toContain('--bind 127.0.0.1');
  });
});
