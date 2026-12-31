import { describe, expect, it } from 'vitest';
import { KINDS, draft, lacks, mark, number, sameWord, shown, solution, written } from '../src/course/draft';
import { blocks, reading, spans } from '../src/course/markup';
import type { Given, Kind, What } from '../src/lib/types';

describe('the text of a lesson', () => {
  it('becomes headings, lists, key sentences and figures', () => {
    const text = '# Fuses\nA fuse is\nthe *weakest* place.\n\n- wire\n- foil\n= It melts first.\n! 3 | The fuse\n!4\nEnd';
    expect(blocks(text)).toEqual([
      { kind: 'heading', text: spans('Fuses') },
      {
        kind: 'text',
        text: [
          { text: 'A fuse is the ', strong: false },
          { text: 'weakest', strong: true },
          { text: ' place.', strong: false },
        ],
      },
      { kind: 'list', items: [spans('wire'), spans('foil')] },
      { kind: 'key', text: spans('It melts first.') },
      { kind: 'figure', n: 3, text: spans('The fuse') },
      { kind: 'text', text: spans('!4 End') },
    ]);
  });
  it('leaves stars alone that are not a pair', () => {
    expect(spans('2 * 3 is six')).toEqual([{ text: '2 * 3 is six', strong: false }]);
    expect(reading('word '.repeat(190))).toBeCloseTo(60, 0);
  });
});

const both = { text: 'Which one?', why: 'It is so.' };
const questions: Record<Kind, What> = {
  one: { ...both, kind: 'one', options: ['a', 'b', 'c', 'd'], right: 2 },
  many: { ...both, kind: 'many', options: ['a', 'b', 'c', 'd', 'e'], right: [0, 3] },
  number: { ...both, kind: 'number', right: 29.5, within: 0.3, unit: 'days' },
  word: { ...both, kind: 'word', right: ['waxing gibbous', 'gibbous'] },
  order: { ...both, kind: 'order', items: ['one', 'two', 'three', 'four'] },
  pairs: { ...both, kind: 'pairs', left: ['1', '2', '3'], right: ['I', 'II', 'III'] },
  place: { ...both, kind: 'place', chart: 'moon', x: 30, y: 60, within: 5 },
};
const kinds = Object.keys(KINDS) as Kind[];

describe('a question that a teacher writes', () => {
  it.each(kinds)('is the same after it was opened and kept again (%s)', (kind) => {
    const from = draft(questions[kind]);
    expect(lacks(from)).toBe('');
    expect(written(from, 'moon')).toEqual(questions[kind]);
    // What was typed for one kind is still there after a look at the others.
    for (const other of kinds) from.kind = other;
    from.kind = kind;
    expect(written(from, 'moon')).toEqual(questions[kind]);
  });

  it.each(kinds)('says what is missing (%s)', (kind) => {
    expect(lacks({ ...draft(), kind, text: 'Which one?' })).not.toBe('');
    expect(lacks({ ...draft(questions[kind]), text: ' ' })).toBe('The question itself is missing.');
  });

  it('leaves out the empty rows and still knows the right ones', () => {
    const from = { ...draft(questions.many), options: ['', 'a', ' ', 'b', 'c'], right: [1, 2, 4] };
    expect(written(from, '')).toMatchObject({ options: ['a', 'b', 'c'], right: [0, 2] });
  });

  it('never shows the options in the right order', () => {
    expect(shown(draft(questions.order), '').options).toEqual(['two', 'three', 'four', 'one']);
    expect(shown(draft(questions.pairs), '')).toMatchObject({ left: ['1', '2', '3'], options: ['II', 'III', 'I'] });
    expect(shown(draft(questions.word), '')).toEqual({ id: 0, kind: 'word', text: 'Which one?' });
  });

  it.each(kinds)('gives all the points for what it shows as right (%s)', (kind) => {
    const from = draft(questions[kind]);
    expect(mark(from, mark(from, {}).right).points).toBe(1);
    expect(mark(from, {}).points).toBe(0);
  });
});

// The same answers with the same points stand in the tests of mark.rs. A teacher who tries a question out must not see
// other marks than the learners will.
describe('the points for an answer', () => {
  const points = (kind: Kind, given: Given) => mark(draft(questions[kind]), given).points;

  it('has something for answers that are half right', () => {
    expect([[0], [2, 4], [0, 1, 2, 3, 4], [1]].map((pick) => points('many', { pick }))).toEqual([0, 1, 0, 0]);
    expect(points('many', { pick: [2] })).toBe(0.5);
    // As it is shown, one of the four has only gone to the end: two of three neighbours are right.
    expect(points('order', { pick: [0, 1, 2, 3] })).toBeCloseTo(2 / 3);
    expect(points('order', { pick: [3, 2, 1, 0] })).toBe(0);
    expect(points('order', { pick: [3] })).toBe(0);
    expect(points('pairs', { pick: [2, 1, 0] })).toBeCloseTo(1 / 3);
  });

  it('reads numbers as people type them', () => {
    for (const good of ['29.5', '29,5', ' 29.5 days', '29.2', '29.8', '٢٩٫٥', '+29.5'])
      expect(points('number', { text: good }), good).toBe(1);
    for (const bad of ['', 'days', '30', '2 9.5', '29.5.1', '-29.5', '1e9999'])
      expect(points('number', { text: bad }), bad).toBe(0);
    expect([number('−4,5 °C'), number('.5'), number('7.'), number('x7')]).toEqual([-4.5, 0.5, 7, null]);
  });

  it('forgives a slip of the finger', () => {
    for (const good of ['Gibbous', ' gibbous. ', 'gibous', 'gibbuos', 'gibbouss', 'Waxing  Gibbous'])
      expect(points('word', { text: good }), good).toBe(1);
    for (const bad of ['', ' ', 'gibos', 'crescent', 'full']) expect(points('word', { text: bad }), bad).toBe(0);
    // In a short word one letter makes another word.
    expect([sameWord('foil', 'fuse'), sameWord('fuze', 'fuse'), sameWord('Fuse', 'fuse')]).toEqual([false, false, true]);
  });

  it('measures how far away the finger was', () => {
    expect(points('place', { at: [33, 64] })).toBe(1);
    expect(points('place', { at: [34, 64] })).toBe(0);
  });
});

it('writes the right answer in one line', () => {
  expect(solution(questions.number)).toBe('29.5 days, give or take 0.3');
  expect(solution(questions.word)).toBe('waxing gibbous, or gibbous');
  expect(solution(questions.pairs)).toBe('1 – I; 2 – II; 3 – III');
});
