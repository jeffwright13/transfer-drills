import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gitHubReportUrl } from '../js/ui/report.js';

const exercise = { id: 'ex-0016', prompt: "Why don't you visit us?", answers: [{ es: '¿Por qué no nos visitas?' }] };

it('fills in the sentence, and nothing about the learner', () => {
  const url = new URL(gitHubReportUrl(exercise, 2));
  expect(url.origin + url.pathname).toBe('https://github.com/jeffwright13/transfer-drills/issues/new');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    template: 'report-sentence.yml',
    title: 'Sentence ex-0016',
    exercise: 'ex-0016',
    prompt: "Why don't you visit us?",
    answer: '¿Por qué no nos visitas?',
    content_version: '2',
  });
});

it('uses field names that exist in the issue form', () => {
  const form = readFileSync('.github/ISSUE_TEMPLATE/report-sentence.yml', 'utf8');
  for (const field of ['exercise', 'prompt', 'answer', 'content_version']) expect(form).toContain(`id: ${field}\n`);
});
