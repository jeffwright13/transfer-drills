import { expect, it } from 'vitest';
import { splitWords } from '../js/core/text.js';

it.each([
  ['¿No puedo venderlo, mañana?', ['no', 'puedo', 'venderlo', 'mañana']],
  ['  Sí...  ', ['sí']],
  ['', []],
])('splits %j into comparable words', (text, expected) => {
  expect(splitWords(text)).toEqual(expected);
});

it('keeps accents, and treats both ways of storing one as equal', () => {
  expect(splitWords('habló')).not.toEqual(splitWords('hablo'));
  expect(splitWords('man\u0303ana')).toEqual(splitWords('mañana'));
});
