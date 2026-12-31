// What is on the board, read from its lane. Everything keeps its time, so the board can be shown as it was at any moment, and
// a line can tell when it was drawn.
import type { Entry } from './lane.ts';

/** The board is so many units wide and high, whatever the screen is. */
export const WIDE = 16000;
export const HIGH = 9000;

export const Kind = { Down: 1, Move: 2, Up: 3, Sponge: 4, Page: 5, Words: 6, Hang: 9, Undo: 10, Wipe: 11 } as const;

/** The pieces of chalk in the tray. */
export const COLOURS = ['white', 'yellow', 'coral', 'sky', 'leaf'] as const;
export type Colour = (typeof COLOURS)[number];

/** Numbers that the screen needs for every piece of a line, see chalk.ts. */
export const PER_PIECE = 12;

export interface Point {
  x: number;
  y: number;
  /** How hard the chalk is pressed, from 0 to 1. */
  p: number;
  /** Milliseconds of the class. */
  t: number;
}

export interface Stroke {
  sponge: boolean;
  colour: number;
  width: number;
  from: number;
  to: number;
  /** When it was taken back. */
  gone: number;
  /** Its pieces in the list of the page. */
  first: number;
  count: number;
}

export interface Chart {
  slug: string;
  x: number;
  y: number;
  w: number;
  from: number;
  to: number;
}

/** A line as it is left on the board: the points that no sponge has gone over. */
export interface Trace {
  colour: number;
  width: number;
  points: [x: number, y: number][];
}

/** One board. A teacher who needs more room slides the next one in front of it. */
export class Page {
  pieces = new Float32Array(PER_PIECE * 256);
  count = 0;
  strokes: Stroke[] = [];
  wipes: number[] = [];
  charts: Chart[] = [];
  /** Goes up when something in the middle of the list has changed. */
  version = 0;

  add(piece: readonly number[]): void {
    if ((this.count + 1) * PER_PIECE > this.pieces.length) {
      const larger = new Float32Array(this.pieces.length * 2);
      larger.set(this.pieces);
      this.pieces = larger;
    }
    this.pieces.set(piece, this.count * PER_PIECE);
    this.count++;
  }

  /** Whether there is anything to see at this moment. */
  blank(now: number): boolean {
    const wiped = this.wipes.findLast((at) => at <= now) ?? -1;
    return !this.strokes.some((stroke) => !stroke.sponge && stroke.from > wiped && stroke.from <= now && stroke.gone > now);
  }

  /** How many pieces have begun before this moment. The list is in order. */
  until(now: number): number {
    let [low, high] = [0, this.count];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.pieces[middle * PER_PIECE + 8]! * 1000 <= now) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Where the chalk is at this moment, or where it was used last, and when. */
  chalk(now: number): { x: number; y: number; at: number } | null {
    const i = this.until(now) - 1;
    if (i < 0) return null;
    const [ax, ay, bx, by, , , , , from, to] = this.pieces.subarray(i * PER_PIECE, (i + 1) * PER_PIECE) as unknown as number[];
    const part = to! > from! ? Math.min(1, (now / 1000 - from!) / (to! - from!)) : 1;
    return { x: ax! + (bx! - ax!) * part, y: ay! + (by! - ay!) * part, at: Math.min(now, to! * 1000) };
  }

  /** The line that is under a finger at this moment, if there is one that near. */
  touch(x: number, y: number, now: number, near = 160): Stroke | undefined {
    const wiped = this.wipes.findLast((at) => at <= now) ?? -1;
    let best: Stroke | undefined;
    let least = near;
    for (const stroke of this.strokes) {
      if (stroke.sponge || stroke.from > now || stroke.gone <= now || stroke.from <= wiped) continue;
      for (let i = stroke.first; i < stroke.first + stroke.count; i++) {
        const [ax, ay, bx, by] = this.pieces.subarray(i * PER_PIECE, i * PER_PIECE + 4) as unknown as [
          number,
          number,
          number,
          number,
        ];
        const far = distance(x, y, ax, ay, bx, by) - stroke.width / 2;
        if (far < least && !this.#sponged(i, ax, ay, bx, by, now)) [least, best] = [far, stroke];
      }
    }
    return best;
  }

  /** Everything that can be read on the board at this moment, for whoever draws it in another way. Or only what was begun
   *  between two moments. */
  left(now: number, since = -Infinity, until = Infinity): Trace[] {
    const wiped = this.wipes.findLast((at) => at <= now) ?? -1;
    const sponges = this.strokes.some((stroke) => stroke.sponge && stroke.from <= now);
    const traces: Trace[] = [];
    for (const { sponge, from, gone, first, count, colour, width } of this.strokes) {
      if (sponge || from > now || gone <= now || from <= wiped || from < since || from >= until) continue;
      let trace: Trace | null = null;
      for (let i = first; i < first + count && this.pieces[i * PER_PIECE + 8]! * 1000 <= now; i++) {
        const [ax, ay, bx, by] = this.pieces.subarray(i * PER_PIECE, i * PER_PIECE + 4) as unknown as [
          number,
          number,
          number,
          number,
        ];
        if (sponges && this.#sponged(i, ax, ay, bx, by, now)) {
          trace = null;
          continue;
        }
        if (!trace) traces.push((trace = { colour, width, points: [[ax, ay]] }));
        trace.points.push([bx, by]);
      }
    }
    return traces;
  }

  /** Whether a sponge has gone over this piece later on. */
  #sponged(piece: number, ax: number, ay: number, bx: number, by: number, now: number): boolean {
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    return this.strokes.some((stroke) => {
      if (!stroke.sponge || stroke.first <= piece || stroke.from > now) return false;
      for (let i = stroke.first; i < stroke.first + stroke.count; i++) {
        const at = i * PER_PIECE;
        if (this.pieces[at + 8]! * 1000 > now) break;
        const [px, py, qx, qy] = this.pieces.subarray(at, at + 4) as unknown as [number, number, number, number];
        if (distance(mx, my, px, py, qx, qy) < stroke.width * 0.42) return true;
      }
      return false;
    });
  }
}

/** From a point to a line between two others. */
export function distance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const part = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)) : 0;
  return Math.hypot(x - ax - part * dx, y - ay - part * dy);
}

const u16 = (body: Uint8Array, at: number) => (body[at]! << 8) | body[at + 1]!;
const NEVER = 1e9;

function* numbers(body: Uint8Array, from: number): Generator<number, undefined> {
  let [value, shift] = [0, 0];
  for (let i = from; i < body.length; i++) {
    value |= (body[i]! & 0x7f) << shift;
    shift += 7;
    if (body[i]! < 0x80) {
      yield value;
      [value, shift] = [0, 0];
    }
  }
}
const signed = (value: number) => (value & 1 ? -(value + 1) / 2 : value / 2);

export interface Words {
  at: number;
  long: number;
  text: string;
}

export class Board {
  pages: Page[] = [new Page()];
  /** Which board was in front, and since when. */
  turns: { at: number; page: number }[] = [{ at: 0, page: 0 }];
  words: Words[] = [];
  /** The moments at which the chalk was on the board, for whoever wants to skip the others. */
  busy: [from: number, to: number][] = [];
  #stroke: Stroke | null = null;
  #last: Point = { x: 0, y: 0, p: 0, t: 0 };
  readonly #text = new TextDecoder();

  get page(): Page {
    return this.pages[this.turns.at(-1)!.page]!;
  }
  /** Which board is in front at this moment. */
  shown(now: number): number {
    return (this.turns.findLast((turn) => turn.at <= now) ?? this.turns[0]!).page;
  }
  /** The last moment until then at which something was on the board. Many a teacher wipes it before leaving. */
  full(end: number): number {
    const changes = [...this.turns.map((turn) => turn.at), ...this.pages.flatMap((page) => page.wipes)].map((at) => at - 1);
    const moments = [end, ...changes.filter((at) => at >= 0 && at < end).sort((a, b) => b - a)];
    return moments.find((at) => !this.pages[this.shown(at)]!.blank(at)) ?? end;
  }
  /** What is being said, as far as somebody has written it down. */
  said(now: number): string {
    const words = this.words.findLast((one) => one.at <= now);
    return words && now < words.at + words.long + 600 ? words.text : '';
  }

  /** The stretch of time around this moment in which the chalk is on the board. */
  #near(now: number): number {
    let [low, high] = [0, this.busy.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.busy[middle]![1] <= now) low = middle + 1;
      else high = middle;
    }
    return low;
  }
  /** Whether the hand is at work at this moment, and when that changes. */
  busyAt(now: number): [busy: boolean, until: number] {
    const next = this.busy[this.#near(now)];
    if (!next) return [false, Infinity];
    return next[0] <= now ? [true, next[1]] : [false, next[0]];
  }
  /** Milliseconds of work between two moments. */
  chalked(from: number, to: number): number {
    let sum = 0;
    for (let i = this.#near(from); i < this.busy.length && this.busy[i]![0] < to; i++)
      sum += Math.min(to, this.busy[i]![1]) - Math.max(from, this.busy[i]![0]);
    return sum;
  }

  read({ at, kind, body }: Entry): void {
    const page = this.page;
    switch (kind) {
      case Kind.Down:
      case Kind.Sponge: {
        const sponge = kind === Kind.Sponge;
        const width = body[1]! * (sponge ? 16 : 4);
        this.#last = { x: u16(body, 2), y: u16(body, 4), p: body[6]! / 255, t: at };
        const colour = Math.min(body[0]!, COLOURS.length - 1);
        this.#stroke = { sponge, colour, width, from: at, to: at, gone: NEVER, first: page.count, count: 0 };
        page.strokes.push(this.#stroke);
        this.#piece(page, this.#last, this.#last);
        this.#keepBusy(at, at);
        break;
      }
      case Kind.Move: {
        if (!this.#stroke) break;
        const all = [...numbers(body, 0)];
        // The record has the time of its last point, and every point says how long before the next one it was.
        let t = at;
        for (let i = 0; i + 3 < all.length; i += 4) t -= all[i]!;
        for (let i = 0; i + 3 < all.length; i += 4) {
          t += all[i]!;
          const from = this.#last;
          const [x, y] = [from.x + signed(all[i + 1]!), from.y + signed(all[i + 2]!)];
          this.#last = { x, y, p: all[i + 3]! / 255, t: Math.max(from.t, t) };
          this.#piece(page, from, this.#last);
        }
        this.#stroke.to = at;
        this.#keepBusy(this.#stroke.from, at);
        break;
      }
      case Kind.Up:
        this.#stroke = null;
        break;
      case Kind.Page: {
        const to = body[0]! === 255 ? this.pages.push(new Page()) - 1 : Math.min(body[0]!, this.pages.length - 1);
        this.turns.push({ at, page: to });
        this.#stroke = null;
        break;
      }
      case Kind.Words:
        this.words.push({ at, long: u16(body, 0), text: this.#text.decode(body.subarray(2)) });
        break;
      case Kind.Hang: {
        const slug = this.#text.decode(body.subarray(6));
        const old = page.charts.find((chart) => chart.slug === slug && chart.to === NEVER);
        if (old) old.to = at;
        const w = u16(body, 4);
        if (w) page.charts.push({ slug, x: u16(body, 0), y: u16(body, 2), w, from: at, to: NEVER });
        this.#keepBusy(at, at + 800);
        break;
      }
      case Kind.Undo: {
        const stroke = page.strokes.findLast((one) => one.gone === NEVER && one.from > (page.wipes.at(-1) ?? -1));
        if (!stroke) break;
        stroke.gone = at;
        for (let i = stroke.first; i < stroke.first + stroke.count; i++) page.pieces[i * PER_PIECE + 10] = at / 1000;
        page.version++;
        break;
      }
      case Kind.Wipe: {
        page.wipes.push(at);
        const across = [0, HIGH / 2, WIDE, HIGH / 2, 1, 1, HIGH * 1.2, 0, at / 1000, at / 1000 + 0.45, NEVER, 1];
        page.add(across);
        this.#stroke = null;
        this.#keepBusy(at, at + 450);
        break;
      }
      // Whatever else a later version may write is not for us.
    }
  }

  #piece(page: Page, a: Point, b: Point): void {
    const { sponge, colour, width } = this.#stroke!;
    page.add([a.x, a.y, b.x, b.y, a.p, b.p, width, colour, a.t / 1000, b.t / 1000, NEVER, sponge ? 1 : 0]);
    this.#stroke!.count++;
  }

  #keepBusy(from: number, to: number): void {
    const last = this.busy.at(-1);
    if (last && from <= last[1] + 400) last[1] = Math.max(last[1], to);
    else this.busy.push([from, to]);
  }
}

// ---- writing it down ----------------------------------------------------------------------------------------------------------------

const clamp = (value: number, most: number) => Math.max(0, Math.min(most, Math.round(value)));
const pair = (value: number) => [value >> 8, value & 255];
function varint(value: number, out: number[]): void {
  while (value > 0x7f) {
    out.push((value & 0x7f) | 0x80);
    value >>>= 7;
  }
  out.push(value);
}

export const write = {
  down: (point: Point, colour: number, width: number) => [
    colour,
    clamp(width / 4, 255),
    ...pair(clamp(point.x, WIDE)),
    ...pair(clamp(point.y, HIGH)),
    clamp(point.p * 255, 255),
  ],
  sponge: (point: Point, width: number) => [
    0,
    clamp(width / 16, 255),
    ...pair(clamp(point.x, WIDE)),
    ...pair(clamp(point.y, HIGH)),
    clamp(point.p * 255, 255),
  ],
  /** The next points of a line, after this one. */
  move(last: Point, points: readonly Point[]): number[] {
    const out: number[] = [];
    let [x, y, t] = [clamp(last.x, WIDE), clamp(last.y, HIGH), Math.round(last.t)];
    for (const point of points) {
      const [nx, ny, nt] = [clamp(point.x, WIDE), clamp(point.y, HIGH), Math.max(t, Math.round(point.t))];
      const zigzag = (value: number) => (value < 0 ? -value * 2 - 1 : value * 2);
      varint(nt - t, out);
      varint(zigzag(nx - x), out);
      varint(zigzag(ny - y), out);
      varint(clamp(point.p * 255, 255), out);
      [x, y, t] = [nx, ny, nt];
    }
    return out;
  },
  page: (to: number | null) => [to ?? 255],
  words: (long: number, text: string) => [...pair(clamp(long, 65535)), ...new TextEncoder().encode(text)],
  hang: (chart: { slug: string; x: number; y: number; w: number }) => [
    ...pair(clamp(chart.x, WIDE)),
    ...pair(clamp(chart.y, HIGH)),
    ...pair(clamp(chart.w, WIDE)),
    ...new TextEncoder().encode(chart.slug),
  ],
};
