import { describe, expect, it } from 'vitest';
import { table } from '../src/lib/csv';
import { ago, atTime, clock, count, day, hello, list, minutes, when } from '../src/lib/say';
import type { ClassCard } from '../src/lib/types';
import { finder } from '../src/office/courses';
import { blocks, dayAfter, hours, iso, minuteOf, moment, monday, reasons } from '../src/office/week';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime() / 1000;
const card = (id: number, starts: number, minutes = 60) => ({ id, starts, minutes }) as ClassCard;

describe('the week of the office', () => {
  const first = at(28, 0);

  it('begins on a Monday', () => {
    for (let day = 28; day < 35; day++) expect(monday(at(day, 23, 59))).toBe(first);
    expect(monday(at(35, 0))).toBe(at(35, 0));
    expect(iso(first)).toBe('2026-12-28');
    expect(dayAfter(first, 4)).toBe(at(32, 0));
  });

  it('puts classes at the same time next to each other', () => {
    const all = blocks(
      [
        card(1, at(29, 18)),
        card(2, at(29, 18, 30)),
        card(3, at(29, 19)),
        card(4, at(29, 20)),
        card(5, at(30, 18), 5),
        card(6, at(36, 18)),
      ],
      first,
    );
    expect(all.map(({ card, day, start, long, lane, lanes }) => [card.id, day, start, long, lane, lanes])).toEqual([
      [1, 1, 1080, 60, 0, 2],
      [2, 1, 1110, 60, 1, 2],
      [3, 1, 1140, 60, 0, 2],
      [4, 1, 1200, 60, 0, 1],
      [5, 2, 1080, 30, 0, 1],
    ]);
  });

  it('shows the hours in which there is something, and never less than ten', () => {
    expect(hours([])).toEqual({ from: 9, to: 21 });
    expect(hours([card(1, at(29, 18))])).toEqual({ from: 10, to: 20 });
    expect(hours([card(1, at(29, 0, 30)), card(2, at(29, 23), 90)])).toEqual({ from: 0, to: 24 });
    expect(hours([card(1, at(29, 0, 30))])).toEqual({ from: 0, to: 10 });
  });

  it('comes back to the minute from which it started', () => {
    for (const minute of [0, 1, 599, 1080, 1439]) expect(minuteOf(moment(at(29, 15), minute))).toBe(minute);
  });

  it('says for both classes why they cannot be held', () => {
    const other = {
      what: 'learners',
      count: 3,
      class: 8,
      title: 'Volts',
      in: '',
      slug: '',
      teacher: null,
      starts: at(29, 18),
      minutes: 60,
    } as const;
    const one = { class: 7, title: 'Phases', in: '', slug: '', starts: at(29, 18, 30) };
    const all = reasons([
      { one, other },
      { one, other: { ...other, what: 'teacher', count: 0, teacher: 'Idris Okafor' } },
      { one: null, other },
    ]);
    expect(all.get(7)).toEqual(['3 learners have “Volts” at 18:00', 'Idris Okafor also gives “Volts” at 18:00']);
    expect(all.get(8)).toEqual(['3 learners have “Phases” at 18:30', 'Idris Okafor also gives “Phases” at 18:30']);
  });

  it('finds people without their accents', () => {
    const found = finder(' jose ALV');
    expect([found('José Álvarez'), found('Alva', 'JOSÉ'), found('José')]).toEqual([true, true, false]);
  });
});

describe('a table for Excel', () => {
  it('keeps commas, quotes and names that look like a formula', () => {
    expect(
      table([
        ['Name', 'Way'],
        ['Haddad, Mariam', 0.5],
        ['the "moon"', null],
        ['=1+1', -3],
        ['@home', ''],
      ]),
    ).toBe('\uFEFFName,Way\r\n"Haddad, Mariam",0.5\r\n"the ""moon""",\r\n\'=1+1,-3\r\n\'@home,');
  });
});

describe('times as people say them', () => {
  const now = at(30, 21, 15);
  it('are near or far', () => {
    expect([at(30, 8), at(31, 8), at(29, 23), at(28, 1), at(34, 9), at(40, 9)].map((one) => day(one, now))).toEqual([
      'Today',
      'Tomorrow',
      'Yesterday',
      'Last Monday',
      'Sunday',
      '9 January',
    ]);
    expect(when(at(31, 18, 5), now)).toBe('Tomorrow, 18:05');
    expect([at(30, 19, 30), at(31, 19, 30), at(33, 19, 30)].map((one) => atTime(one, now))).toEqual([
      'at 19:30',
      'tomorrow at 19:30',
      'on Saturday at 19:30',
    ]);
    expect([null, now - 20, now - 600, now - 7300, at(29, 23), at(20, 9)].map((one) => ago(one, now))).toEqual([
      'never',
      'just now',
      '10 min ago',
      '2 h ago',
      'yesterday',
      '10 days ago',
    ]);
  });
  it('are short in a class', () => {
    expect([0, 59_999, 247_000, 3_725_000, -5].map(clock)).toEqual(['0:00', '0:59', '4:07', '1:02:05', '0:00']);
    expect([30, 80, 600].map(minutes)).toEqual(['less than a minute', 'about 1 minute', 'about 10 minutes']);
    expect([count(1, 'class', 'classes'), count(1200, 'learner')]).toEqual(['1 class', '1,200 learners']);
  });
  it('greet by the clock on the wall', () => {
    expect([3, 9, 15, 20].map((hour) => hello('Noor Rahman', at(30, hour)))).toEqual([
      'Still awake, Noor?',
      'Good morning, Noor',
      'Good afternoon, Noor',
      'Good evening, Noor',
    ]);
    expect([list([]), list(['a']), list(['a', 'b', 'c'])]).toEqual(['', 'a', 'a, b and c']);
  });
});
