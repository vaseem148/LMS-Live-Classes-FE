import { describe, expect, it } from 'vitest';
import { aim, begins, Follower } from '../src/board/follow';
import { HIGH, PER_PIECE, Page, WIDE } from '../src/board/ink';

const wide = 7300;
const high = 6000;

/** Writes letters, one next to the other: where they stand, and when they are begun. */
function write(page: Page, letters: [x: number, y: number, at: number][]): void {
  for (const [x, y, at] of letters) {
    page.strokes.push({
      sponge: false,
      colour: 0,
      width: 60,
      from: at,
      to: at + 160,
      gone: Infinity,
      first: page.count,
      count: 2,
    });
    for (const [n, dx] of [0, 100].entries()) {
      const piece = new Array<number>(PER_PIECE).fill(0);
      [piece[0], piece[1], piece[2], piece[3]] = [x + dx, y, x + dx + 100, y];
      [piece[8], piece[9]] = [(at + n * 80) / 1000, (at + n * 80 + 80) / 1000];
      page.add(piece);
    }
  }
}
const word = (x: number, y: number, at: number, letters: number): [number, number, number][] =>
  Array.from({ length: letters }, (_, n) => [x + n * 300, y, at + n * 200]);

/** Watches the board on a phone, and says from where to where one sees at every moment. */
function watch(page: Page, until: number): { now: number; left: number; right: number; top: number; bottom: number }[] {
  const view = { x: WIDE / 2, y: HIGH / 2, wide };
  const one = new Follower();
  const seen = [];
  for (let now = 0; now < until; now += 16) {
    one.step(page, now, view, high, 16);
    view.x = Math.max(wide / 2, Math.min(WIDE - wide / 2, view.x));
    view.y = Math.max(high / 2, Math.min(HIGH - high / 2, view.y));
    seen.push({ now, left: view.x - wide / 2, right: view.x + wide / 2, top: view.y - high / 2, bottom: view.y + high / 2 });
  }
  return seen;
}

describe('the chalk', () => {
  const page = new Page();
  write(page, word(500, 900, 1000, 3));
  it('is where the last line has come to at this moment', () => {
    expect(page.chalk(0)).toBeNull();
    const [writes, rests] = [page.chalk(1040)!, page.chalk(9000)!];
    expect([writes.x, writes.y, writes.at].map(Math.round)).toEqual([550, 900, 1040]);
    expect([rests.x, rests.y, rests.at].map(Math.round)).toEqual([1300, 900, 1560]);
  });
});

describe('a small screen', () => {
  it('knows where the words begin that are being written', () => {
    const page = new Page();
    write(page, [
      ...word(500, 900, 1000, 5),
      ...word(4000, 900, 4000, 3),
      ...word(4000, 2000, 4700, 2),
      ...word(12000, 2000, 5200, 2),
    ]);
    expect(begins(page, 1700)).toBe(500);
    // After a pause something new begins, and so it does in another place of the board.
    expect(begins(page, 4500)).toBe(4000);
    expect(begins(page, 5000)).toBe(4000);
    expect(begins(page, 5500)).toBe(12000);
    expect(begins(page, 500)).toBe(Infinity);
  });

  it('has the chalk, all the words before it and room for more', () => {
    for (const long of [0, 0.2, 0.5, 0.67]) {
      const pen = 9000;
      const left = pen - long * wide;
      const x = aim(pen, left, wide);
      expect(left).toBeGreaterThan(x - wide * 0.5);
      expect(pen).toBeLessThan(x + wide * 0.3);
    }
    // Of a line that is too long for it one sees the end.
    const x = aim(9000, 9000 - wide, wide);
    expect(Math.abs(9000 - x)).toBeLessThan(wide * 0.1);
  });

  it('does not move while a title is written at the top', () => {
    const page = new Page();
    write(page, word(500, 900, 2000, 15));
    const seen = watch(page, 6000).filter(({ now }) => now > 2000);
    expect(seen.every(({ left, top }) => left < 450 && top < 1)).toBe(true);
  });

  it('is there when the chalk comes, even from one end of the board to the other', () => {
    const page = new Page();
    write(page, [...word(500, 900, 1000, 4), ...word(12000, 7500, 4000, 6), ...word(500, 4000, 7000, 6)]);
    for (const { now, left, right, top, bottom } of watch(page, 9000)) {
      const pen = page.chalk(now);
      if (!pen || pen.at < now || page.strokes.some(({ from }) => now >= from && now < from + 100)) continue;
      expect(pen.x > left && pen.x < right && pen.y > top && pen.y < bottom, `at ${now}`).toBe(true);
    }
  });
});
