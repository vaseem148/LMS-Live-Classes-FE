// The hand of a teacher. Every line becomes a few records at the end of the board's lane, at the moment at which it is drawn.
// Whoever would rather type than write gets the letters drawn by the same hand, one after the other.
import { BOARD, type Lane } from '../board/lane.ts';
import * as hand from '../board/hand.ts';
import { Kind, write, type Point } from '../board/ink.ts';
import type { Lesson } from './lesson.ts';
import { PICTURES } from './line.ts';
import { PICTURE, nameOf, pictureBody } from './pictures.ts';

/** So many milliseconds of a line go out together. */
const PART = 40;

export interface Chalk {
  colour: number;
  width: number;
  sponge: boolean;
}

export interface Desk {
  lanes: readonly Lane[];
  now(): number;
  writes(lane: number): boolean;
  wrote(): void;
}

interface Planned {
  points: Point[];
  chalk: Chalk;
  /** How many of the points are on the board. */
  done: number;
}

export class Writer {
  readonly #lesson: Lesson;
  readonly #desk: Desk;
  #last: Point | null = null;
  #part: Point[] = [];
  #byHand = false;
  #plan: Planned[] = [];
  #late = 0;
  #random = hand.dice(Date.now());
  #timer: ReturnType<typeof setInterval>;

  constructor(lesson: Lesson, desk: Desk) {
    this.#lesson = lesson;
    this.#desk = desk;
    this.#timer = setInterval(() => this.tick(), PART);
  }

  get may(): boolean {
    return this.#desk.writes(BOARD);
  }
  /** The hand still has something to write. */
  get busy(): boolean {
    return this.#plan.length > 0;
  }
  close(): void {
    clearInterval(this.#timer);
  }

  #write(lane: number, kind: number, body: ArrayLike<number>, at = this.#desk.now()): void {
    if (!this.#desk.writes(lane)) return;
    const to = this.#desk.lanes[lane]!;
    to.write(at, kind, body);
    this.#lesson.read(lane, to);
    this.#desk.wrote();
  }

  // ---- by hand ---------------------------------------------------------------------------------------------------------------------------

  down(x: number, y: number, p: number, chalk: Chalk): void {
    if (!this.may) return;
    if (this.#byHand) this.up();
    this.#rest();
    this.#byHand = true;
    this.#begin({ x, y, p, t: this.#desk.now() }, chalk);
  }
  move(points: readonly Omit<Point, 't'>[]): void {
    if (!this.#byHand || !this.#last) return;
    const now = this.#desk.now();
    for (const { x, y, p } of points) {
      const before = this.#part.at(-1) ?? this.#last;
      if (Math.hypot(x - before.x, y - before.y) >= 6) this.#part.push({ x, y, p, t: now });
    }
    if (this.#part.length && now - this.#last.t >= PART) this.#flush();
  }
  up(): void {
    if (!this.#byHand) return;
    this.#byHand = false;
    this.#end();
  }

  #begin(point: Point, chalk: Chalk): void {
    const { colour, width, sponge } = chalk;
    this.#write(
      BOARD,
      sponge ? Kind.Sponge : Kind.Down,
      sponge ? write.sponge(point, width) : write.down(point, colour, width),
      point.t,
    );
    this.#last = point;
    this.#part = [];
  }
  #flush(): void {
    if (!this.#last || !this.#part.length) return;
    // Points that came together were not drawn together.
    const [from, until] = [this.#last.t, this.#part.at(-1)!.t];
    const even = this.#byHand
      ? this.#part.map((point, i) => ({ ...point, t: from + ((until - from) * (i + 1)) / this.#part.length }))
      : this.#part;
    this.#write(BOARD, Kind.Move, write.move(this.#last, even), until);
    this.#last = even.at(-1)!;
    this.#part = [];
  }
  #end(): void {
    this.#flush();
    this.#write(BOARD, Kind.Up, []);
    this.#last = null;
  }

  // ---- by typing -------------------------------------------------------------------------------------------------------------------------

  /** Writes a text whose first line stands at this place. */
  text(words: string, x: number, y: number, size: number, chalk: Chalk): void {
    const paths = words.split('\n').flatMap((line, i) => hand.text(line, x, y + i * size * 1.45, size, 'tech', this.#random));
    this.#draw(paths, chalk, 8.5);
  }
  /** A straight line, or any other that was made and not drawn. */
  path(path: hand.Path, chalk: Chalk): void {
    this.#draw([hand.wobble(hand.even(path, 90), 10, this.#random)], chalk, 14);
  }

  #draw(paths: hand.Path[], chalk: Chalk, speed: number): void {
    if (!this.may) return;
    let at = Math.max(this.#desk.now() + 60, this.#plan.at(-1)?.points.at(-1)?.t ?? 0);
    let last = paths[0]?.[0] ?? [0, 0];
    for (const path of paths) {
      at += 40 + Math.min(300, Math.hypot(path[0]![0] - last[0], path[0]![1] - last[1]) / 16);
      const points = hand.timed(path, at, Math.max(40, hand.lengthOf(path) / speed), this.#random);
      this.#plan.push({ points, chalk, done: 0 });
      at = points.at(-1)!.t;
      last = path.at(-1)!;
    }
  }

  /** The hand cannot do two things at once. What it was writing waits until the other line is drawn. */
  #rest(): void {
    if (!this.#plan.length) return;
    if (this.#last) this.#end();
    this.#late = this.#desk.now();
  }

  tick(): void {
    const now = this.#desk.now();
    if (this.#byHand) {
      if (this.#part.length && now - this.#last!.t >= PART) this.#flush();
      return;
    }
    if (this.#late) {
      const wait = now - this.#late + 120;
      this.#plan.forEach((one) => (one.points = one.points.map((point) => ({ ...point, t: point.t + wait }))));
      this.#late = 0;
    }
    while (this.#plan.length) {
      const one = this.#plan[0]!;
      if (one.points[one.done]!.t > now) return;
      if (!this.#last) this.#begin({ ...one.points[one.done++]! }, one.chalk);
      while (one.done < one.points.length && one.points[one.done]!.t <= now) this.#part.push(one.points[one.done++]!);
      this.#flush();
      if (one.done < one.points.length) return;
      this.#end();
      this.#plan.shift();
    }
  }

  // ---- everything else ----------------------------------------------------------------------------------------------------------------------

  /** Slides a board to the front, or a new one. */
  page(to: number | null): void {
    this.up();
    this.#plan = [];
    this.#write(BOARD, Kind.Page, write.page(to));
  }
  undo(): void {
    if (!this.#byHand) this.#write(BOARD, Kind.Undo, []);
  }
  wipe(): void {
    this.up();
    this.#plan = [];
    this.#write(BOARD, Kind.Wipe, []);
  }
  hang(slug: string, x: number, y: number, w: number): void {
    this.#write(BOARD, Kind.Hang, write.hang({ slug, x, y, w }));
  }
  /** Takes a chart off the board. */
  unhang(slug: string): void {
    this.hang(slug, 0, 0, 0);
  }

  /** Puts a picture into its lane, a new one or a later version of one that hangs already, and returns its name. */
  picture(bytes: Uint8Array, wide: number, high: number, n = this.#lesson.pictures.next): string {
    this.#write(PICTURES, PICTURE, pictureBody(n, wide, high, bytes));
    return nameOf(n);
  }
  get shows(): boolean {
    return this.#desk.writes(PICTURES);
  }
}
