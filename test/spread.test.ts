import { expect, test } from 'vitest';
import { spread } from '../src/lib/spread';

test('places that have room stay where they are', () => {
  expect(spread([10, 60, 200], 24, 300)).toEqual([10, 60, 200]);
  expect(spread([], 24, 300)).toEqual([]);
});

test('neighbours meet halfway, and push the next ones on', () => {
  expect(spread([100, 106], 24, 300)).toEqual([91, 115]);
  expect(spread([100, 100, 100], 24, 300)).toEqual([76, 100, 124]);
  expect(spread([100, 106, 118, 250], 24, 300)).toEqual([84, 108, 132, 250]);
});

test('nothing leaves the line, and a full one shares its room', () => {
  expect(spread([0, 2], 24, 300)).toEqual([0, 24]);
  expect(spread([295, 300], 24, 300)).toEqual([276, 300]);
  const all = spread(new Array(30).fill(299), 24, 290);
  expect(all[0]).toBeCloseTo(0);
  expect(all.at(-1)).toBeCloseTo(290);
});
