import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOARD, Lane } from '../src/board/lane';
import { Lesson } from '../src/class/lesson';
import { PICTURES } from '../src/class/line';
import { Writer } from '../src/class/writer';

const CHALK = { colour: 0, width: 60, sponge: false };

function desk(pen = true) {
  const [lesson, lanes] = [new Lesson(), [0, 1, 2, 3].map(() => new Lane())];
  const may = { pen };
  const wrote = vi.fn();
  const writer = new Writer(lesson, {
    lanes,
    now: () => performance.now(),
    writes: (lane) => may.pen && (lane === BOARD || lane === PICTURES),
    wrote,
  });
  /** What the learners have got: only what is in the lane. */
  const seen = () => {
    const other = new Lesson();
    const copy = new Lane();
    copy.take(0, lanes[BOARD]!.bytes.slice(0, lanes[BOARD]!.long));
    other.read(BOARD, copy);
    return other.board.pages;
  };
  return { writer, lesson, lanes, may, wrote, seen };
}

beforeEach(() => void vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] }));
afterEach(() => void vi.useRealTimers());

describe('the hand of a teacher', () => {
  /** A line of a second, with a point every 8 ms, as a pen sends them. */
  const drag = (writer: Writer, y: number, long = 1000) => {
    writer.down(1000, y, 0.5, CHALK);
    for (let at = 8; at <= long; at += 8) {
      vi.advanceTimersByTime(8);
      writer.move([{ x: 1000 + at * 5, y, p: 0.5 }]);
    }
    writer.up();
  };

  it('is on the board of the learners at once', () => {
    const { writer, seen, lesson, wrote } = desk();
    drag(writer, 2000);
    const [stroke] = seen()[0]!.strokes;
    const [line] = seen()[0]!.left(5000);
    expect(line!.points.at(-1)![0]).toBeCloseTo(6000, -2);
    expect(stroke!.to - stroke!.from).toBeCloseTo(1000, -2);
    expect(seen()[0]!.strokes).toEqual(lesson.board.pages[0]!.strokes);
    // A piece every 40 ms, and not one for every point.
    expect(wrote.mock.calls.length).toBeGreaterThan(20);
    expect(wrote.mock.calls.length).toBeLessThan(30);
    writer.close();
  });

  it('writes what was typed, and stops while somebody draws', () => {
    const { writer, seen } = desk();
    writer.text('volts\n230', 1000, 1000, 800, CHALK);
    expect(writer.busy).toBe(true);
    vi.advanceTimersByTime(700);
    const before = seen()[0]!.strokes.length;
    drag(writer, 6000, 400);
    vi.advanceTimersByTime(60_000);
    expect(writer.busy).toBe(false);
    const { strokes } = seen()[0]!;
    // The line by hand is somewhere in the middle, and nobody writes two lines at the same time.
    const lines = seen()[0]!
      .left(100_000)
      .map(({ points }) => points.map(([, y]) => y));
    const mine = lines.findIndex((line) => line.every((y) => y === 6000));
    expect(before).toBeGreaterThan(0);
    expect(mine).toBeGreaterThanOrEqual(before);
    expect(mine).toBeLessThan(lines.length - 1);
    for (let i = 1; i < strokes.length; i++) expect(strokes[i]!.from).toBeGreaterThanOrEqual(strokes[i - 1]!.to);
    writer.close();
  });

  it('takes a line back, wipes the board, and slides the next one to the front', () => {
    const { writer, lesson, lanes } = desk();
    drag(writer, 2000, 200);
    drag(writer, 3000, 200);
    writer.undo();
    expect(lesson.board.pages[0]!.left(performance.now() + 1)).toHaveLength(1);
    writer.page(null);
    vi.advanceTimersByTime(5);
    drag(writer, 3000, 200);
    expect(lesson.board.pages.map((page) => page.strokes.length)).toEqual([2, 1]);
    writer.text('gone before it was written', 1000, 1000, 600, CHALK);
    writer.wipe();
    const long = lanes[BOARD]!.long;
    vi.advanceTimersByTime(5000);
    expect(lanes[BOARD]!.long).toBe(long);
    writer.close();
  });

  it('writes nothing when another device has the chalk', () => {
    const { writer, lanes, may } = desk(false);
    drag(writer, 2000, 200);
    writer.text('volts', 1000, 1000, 800, CHALK);
    writer.wipe();
    expect([lanes[BOARD]!.long, writer.busy, writer.may]).toEqual([0, false, false]);
    may.pen = true;
    drag(writer, 2000, 200);
    expect(lanes[BOARD]!.long).toBeGreaterThan(0);
    writer.close();
  });

  it('hangs a picture beside the text', () => {
    const { writer, lesson } = desk();
    const name = writer.picture(new Uint8Array([1, 2, 3]), 640, 480);
    writer.hang(name, 8000, 1000, 6000);
    vi.advanceTimersByTime(10);
    expect(lesson.board.pages[0]!.charts.map((one) => one.slug)).toEqual([name]);
    writer.close();
  });
});
