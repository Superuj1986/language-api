import { score } from './score';
it.each([
  [0, 0, 1],
  [1, 0, 0],
  [null, 0, 0],
  [2, 2, 1],
])('scores choice %s against %s', (choice, correct, expected) => {
  expect(score([{ choice, correct: correct! }])).toBe(expected);
});
