import { describe, expect, it } from 'vitest';
import { dice } from '../src/board/hand';
import { Board, HIGH, Kind, WIDE, write, type Point } from '../src/board/ink';
import { Lane } from '../src/board/lane';
import { kept, sentences } from '../src/class/kept';

const random = dice(7);
const between = (from: number, to: number) => from + Math.floor(random() * (to - from));

describe('a lane', () => {
  const lane = new Lane();
  const all = Array.from({ length: 400 }, () => ({
    at: 0,
    kind: between(1, 12),
    body: Uint8Array.from({ length: between(0, 300) }, () => between(0, 256)),
  }));
  let at = 0;
  for (const one of all) lane.write((one.at = at += random() < 0.1 ? between(0, 400_000) : between(0, 40)), one.kind, one.body);

  it('gives back what was written, in whatever pieces it comes', () => {
    const other = new Lane();
    const read = [];
    for (let place = 0; place < lane.long;) {
      // Some of it comes twice, because the line was opened again.
      const from = Math.max(0, place - between(0, 50));
      const to = Math.min(lane.long, place + between(1, 900));
      expect(other.take(from, lane.bytes.subarray(from, to))).toBe(true);
      read.push(...other.read());
      place = to;
    }
    expect(read.map(({ at, kind, body }) => ({ at, kind, body: body.slice() }))).toEqual(all);
    expect(other.at).toBe(at);
  });

  it('takes nothing when something is missing in between', () => {
    const other = new Lane();
    expect(other.take(5, new Uint8Array(3))).toBe(false);
    expect(other.long).toBe(0);
  });

  it('is cut between two records only', () => {
    const other = new Lane();
    other.take(0, lane.bytes.subarray(0, lane.long));
    const end = other.fits(0, 2000);
    expect(end).toBeLessThanOrEqual(2000);
    expect(other.cut(end - 1)).toBe(false);
    expect(other.cut(end)).toBe(true);
    const before = [...other.read()];
    other.again();
    expect([...other.read()].length).toBeGreaterThan(before.length);
    expect(other.long).toBe(end);
    // It goes on from there as if nothing had happened.
    other.write(other.at + 5, 3, []);
    expect(other.long).toBeGreaterThan(end);
  });

  it('sends a record that is larger than a piece in one', () => {
    const other = new Lane();
    other.write(0, 1, new Uint8Array(5000));
    other.write(10, 1, new Uint8Array(10));
    expect(other.fits(0, 100)).toBeGreaterThan(5000);
  });
});

/** Writes on a board, one line after the other. */
function drawing() {
  const lane = new Lane();
  const board = new Board();
  const put = (at: number, kind: number, body: number[]) => {
    lane.write(at, kind, body);
    for (const entry of lane.read()) board.read(entry);
  };
  const line = (
    from: number,
    to: number,
    [ax, ay]: [number, number],
    [bx, by]: [number, number],
    { colour = 0, sponge = 0 } = {},
  ) => {
    const start: Point = { x: ax, y: ay, p: 0.8, t: from };
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 200);
    const points = Array.from({ length: steps }, (_, i): Point => {
      const part = (i + 1) / steps;
      return { x: ax + (bx - ax) * part, y: ay + (by - ay) * part, p: 0.8, t: from + (to - from) * part };
    });
    put(from, sponge ? Kind.Sponge : Kind.Down, sponge ? write.sponge(start, sponge) : write.down(start, colour, 60));
    put(to, Kind.Move, write.move(start, points));
    put(to, Kind.Up, []);
  };
  const say = (at: number, long: number, text: string) => put(at, Kind.Words, write.words(long, text));
  return { board, put, line, say };
}

describe('the board', () => {
  it('keeps the place and the time of everything that is drawn', () => {
    const { board, line } = drawing();
    line(1000, 2000, [1000, 1000], [9000, 1000]);
    line(3000, 3500, [WIDE, HIGH], [0, 0], { colour: 3 });
    const [first, second] = board.pages[0]!.strokes;
    expect([first!.from, first!.to, second!.from, second!.colour]).toEqual([1000, 2000, 3000, 3]);
    const [half] = board.pages[0]!.left(1500);
    expect(half!.points.at(-1)![0]).toBeGreaterThan(4700);
    expect(half!.points.at(-1)![0]).toBeLessThan(5300);
    expect(board.pages[0]!.left(4000)[1]!.points.at(-1)).toEqual([0, 0]);
  });

  it('knows which line is touched, and forgets what was wiped off', () => {
    const { board, line, put } = drawing();
    line(1000, 2000, [1000, 1000], [9000, 1000]);
    line(3000, 3500, [1000, 5000], [9000, 5000]);
    const page = board.pages[0]!;
    const touched = (y: number, now: number, x = 5000) => page.touch(x, y, now)?.from;
    expect([touched(1080, 4000), touched(5060, 4000), touched(3000, 4000), touched(5000, 2900)]).toEqual([
      1000,
      3000,
      undefined,
      undefined,
    ]);
    line(5000, 5400, [5000, 200], [5000, 2000], { sponge: 700 });
    expect([touched(1000, 6000), touched(1000, 6000, 2000), touched(1000, 4900)]).toEqual([undefined, 1000, 1000]);
    expect(page.left(6000)).toHaveLength(3);
    put(7000, Kind.Undo, []);
    expect(page.left(8000)).toHaveLength(3);
    put(9000, Kind.Wipe, []);
    expect([page.blank(8999), page.blank(9001), touched(5000, 9001), touched(5000, 8999)]).toEqual([
      false,
      true,
      undefined,
      3000,
    ]);
  });

  it('takes back the last line, and not one that is gone', () => {
    const { board, line, put } = drawing();
    line(0, 100, [100, 100], [900, 100]);
    put(200, Kind.Wipe, []);
    put(300, Kind.Undo, []);
    line(400, 500, [100, 300], [900, 300]);
    put(600, Kind.Undo, []);
    put(700, Kind.Undo, []);
    expect(board.pages[0]!.strokes.map((stroke) => stroke.gone < 1e8)).toEqual([false, true]);
    expect(board.pages[0]!.left(150)).toHaveLength(1);
  });

  it('slides from one to the next', () => {
    const { board, line, put } = drawing();
    line(0, 100, [100, 100], [900, 100]);
    put(1000, Kind.Page, write.page(null));
    line(1100, 1200, [100, 100], [900, 100]);
    put(2000, Kind.Page, write.page(0));
    expect([500, 1500, 2500].map((now) => board.shown(now))).toEqual([0, 1, 0]);
    expect(board.pages.map((page) => page.strokes.length)).toEqual([1, 1]);
  });

  it('says when the hand is at work', () => {
    const { board, line } = drawing();
    line(1000, 2000, [1000, 1000], [9000, 1000]);
    line(2300, 3000, [1000, 1000], [9000, 1000]);
    line(8000, 9000, [1000, 1000], [9000, 1000]);
    expect([board.busyAt(0), board.busyAt(2100), board.busyAt(4000), board.busyAt(9500)]).toEqual([
      [false, 1000],
      [true, 3000],
      [false, 8000],
      [false, Infinity],
    ]);
    expect(board.chalked(2000, 8500)).toBe(1500);
  });
});

describe('what stays of a class on paper', () => {
  const { board, line, say, put } = drawing();
  say(0, 900, 'Good evening.');
  say(1000, 1000, 'This is a line,');
  line(1200, 1900, [1000, 1000], [5000, 1000]);
  say(2010, 900, 'and it is long.');
  say(5000, 1000, 'Look out of the window.');
  say(7000, 900, 'Another line.');
  line(7200, 7900, [1000, 6000], [5000, 6000], { colour: 2 });
  put(10_000, Kind.Wipe, []);
  say(11_000, 900, 'Now the last one.');
  line(11_200, 11_900, [9000, 3000], [13_000, 3000]);

  it('puts the words together again', () => {
    expect(sentences(board).map(({ text }) => text)).toEqual([
      'Good evening.',
      'This is a line, and it is long.',
      'Look out of the window.',
      'Another line.',
      'Now the last one.',
    ]);
  });

  it('keeps every board as it was before it was wiped', () => {
    const all = kept(board, 20_000);
    expect(all.map(({ from, ink, spots }) => [from, ink.length, spots.length])).toEqual([
      [1200, 2, 2],
      [11_200, 1, 1],
    ]);
    expect(all[0]!.said).toEqual([
      { at: 0, until: 1000, text: 'Good evening.', n: 0, chalk: [0, 0] },
      { at: 1000, until: 7000, text: 'This is a line, and it is long. Look out of the window.', n: 1, chalk: [1200, 7200] },
      { at: 7000, until: 11_000, text: 'Another line.', n: 2, chalk: [7200, Infinity] },
    ]);
    // The number stands beside the line, and not on it.
    const [spot] = all[0]!.spots;
    expect(Math.hypot(spot!.x - 1000, spot!.y - 1000)).toBeGreaterThan(300);
    expect(Math.hypot(spot!.x - 1000, spot!.y - 1000)).toBeLessThan(950);
  });

  it('has nothing to print when nobody has drawn', () => expect(kept(new Board(), 1000)).toEqual([]));

  it('knows when it was full the last time', () => {
    expect(board.full(20_000)).toBe(20_000);
    // It was wiped at 10 s, and written on again a second later.
    expect(board.full(10_500)).toBe(9999);
    expect(new Board().full(1000)).toBe(1000);
  });
});
