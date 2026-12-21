/**
 * Split text into words that can be compared. Capitals and punctuation are dropped; accents are kept.
 *
 * NFC gives each accented letter one form. Without it, "ñ" typed as one character and "ñ" typed as
 * "n" plus a combining mark look the same but compare as different.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function splitWords(text) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
}
