import { describe, expect, it } from 'vitest';
import { width } from '../src/board/hand';
import { HIGH, WIDE } from '../src/board/ink';
import { fit, notice } from '../src/class/notice';

describe('the board before a class', () => {
  const titles = [
    'Fuses',
    'Notes between the keys',
    'What a fuse knows about the wire behind the wall, and why it goes first',
    'Donaudampfschifffahrtsgesellschaft',
    'Why?',
  ];

  it('has the title in rows that fit, as large as possible', () => {
    for (const title of titles) {
      const { rows, size } = fit(title, 8000, 1240, 3);
      expect(rows.join(' ')).toBe(title);
      expect(rows.length).toBeLessThanOrEqual(3);
      for (const row of rows) expect(width(row, size, 'tech')).toBeLessThanOrEqual(8000);
    }
    expect(fit('Fuses', 8000, 1240, 3).size).toBe(1240);
  });

  it('is written next to the chart, and nothing goes over the edge', () => {
    for (const title of titles) {
      const { lesson, long } = notice({ title, when: 'on Friday 2 January at 19:30', teacher: 'Leila Farouk', slug: 'sound' });
      const [page] = lesson.board.pages;
      const [chart] = page!.charts;
      const points = page!.left(long + 500).flatMap((trace) => trace.points);
      expect(points.length).toBeGreaterThan(200);
      expect(Math.max(...points.map(([x]) => x))).toBeLessThan(chart!.x - 100);
      expect(Math.min(...points.map(([x]) => x))).toBeGreaterThan(300);
      expect(Math.min(...points.map(([, y]) => y))).toBeGreaterThan(200);
      expect(Math.max(...points.map(([, y]) => y))).toBeLessThan(HIGH - 200);
      expect(chart!.x + chart!.w).toBeLessThan(WIDE);
      expect(page!.strokes.every((stroke, i, all) => stroke.to <= long + 1 && (!i || stroke.from >= all[i - 1]!.to))).toBe(true);
    }
  });
});
