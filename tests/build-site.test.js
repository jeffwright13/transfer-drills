import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

let site;
beforeAll(() => {
  site = join(mkdtempSync(join(tmpdir(), 'site-')), 'out');
  execFileSync('sh', ['scripts/build-site.sh', site]);
});
afterAll(() => rmSync(join(site, '..'), { recursive: true, force: true }));

it('publishes only what the app needs', () => {
  expect(readdirSync(site).sort()).toEqual(['LICENSE', 'css', 'data', 'index.html', 'js', 'package.json']);
});

it('includes every file that a module or the page asks for', () => {
  const modules = readdirSync(join(site, 'js'), { recursive: true }).filter((name) => name.endsWith('.js'));
  expect(modules.length).toBeGreaterThan(15);
  for (const name of modules) {
    const text = readFileSync(join(site, 'js', name), 'utf8');
    for (const [, target] of text.matchAll(/^(?:import|\}) .*?from '(.+)';$/gm)) {
      expect(existsSync(join(site, 'js', name, '..', target)), `${name} imports ${target}`).toBe(true);
    }
  }
  const page = readFileSync(join(site, 'index.html'), 'utf8');
  for (const [, target] of page.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)) expect(existsSync(join(site, target))).toBe(true);
});

it('asks search engines not to list the preview', () => {
  expect(readFileSync(join(site, 'index.html'), 'utf8')).toContain('<meta name="robots" content="noindex">');
});

it('refuses to build into a folder that already exists', () => {
  expect(() => execFileSync('sh', ['scripts/build-site.sh', site], { stdio: 'pipe' })).toThrow();
});
