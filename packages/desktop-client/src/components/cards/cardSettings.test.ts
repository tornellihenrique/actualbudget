import { parseDay } from './cardSettings';

it.each([
  ['5', 5],
  [' 31 ', 31],
  ['', undefined],
  ['0', undefined],
  ['32', undefined],
  ['1.5', undefined],
  ['abc', undefined],
])('reads %j as %j', (value, day) => {
  expect(parseDay(value)).toBe(day);
});
