const NEW_ISSUE_URL = 'https://github.com/jeffwright13/transfer-drills/issues/new';

/**
 * A link to a filled-in GitHub issue form. It describes the sentence only, never the learner.
 *
 * @param {{ id: string, prompt: string, answers: { es: string }[] }} exercise
 * @param {number} contentVersion
 * @returns {string}
 */
export function gitHubReportUrl({ id, prompt, answers }, contentVersion) {
  const fields = new URLSearchParams({
    template: 'report-sentence.yml',
    title: `Sentence ${id}`,
    exercise: id,
    prompt,
    answer: answers[0].es,
    content_version: contentVersion,
  });
  return `${NEW_ISSUE_URL}?${fields}`;
}
