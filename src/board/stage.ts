// The board on a page: which part of it one sees, and when it has to be drawn again. On a large screen that is all of it. On
// a phone it follows the chalk, because nobody can read a whole blackboard on a screen that is as wide as a hand.
import type { Lesson } from '../class/lesson.ts';
import { TINTS, type Slate, type View } from './chalk.ts';
import { Follower } from './follow.ts';
import { HIGH, WIDE, type Page } from './ink.ts';

export type Look = 'whole' | 'follow' | 'free';
/** On a small screen one sees so many units from left to right. */
const NEAR = 7300;
const NEAREST = 3000;

export interface Tip {
  /** Where the chalk is, in parts of the canvas, and whether it touches the board. */
  x: number;
  y: number;
  colour: string;
  sponge: boolean;
  on: boolean;
}

const css = (tint: readonly number[]) => `rgb(${tint.map((part) => Math.round(part * 255)).join(' ')})`;
export const CHALKS = TINTS.map(css);

export class Stage {
  readonly slate: Slate;
  view: View = { x: WIDE / 2, y: HIGH / 2, wide: WIDE };
  look: Look = 'whole';
  /** Shows this board, and not the one that the teacher has in front. */
  page: number | null = null;
  tip: Tip = { x: 0, y: 0, colour: '', sponge: false, on: false };
  #follower = new Follower();
  #last = { key: '', now: -1, time: 0 };
  #asked = new Map<string, number>();
  #stale = true;

  constructor(slate: Slate) {
    this.slate = slate;
  }

  /** Units that are visible from top to bottom. */
  get high(): number {
    const { width, height } = this.slate.canvas;
    return (this.view.wide * height) / Math.max(1, width);
  }

  resize(width: number, height: number, look: Look): void {
    const canvas = this.slate.canvas;
    if (canvas.width !== width || canvas.height !== height) {
      [canvas.width, canvas.height] = [width, height];
      this.slate.size();
      this.#stale = true;
    }
    if (this.look !== 'free') this.show(look);
    else this.#hold();
  }

  show(look: Look): void {
    this.look = look;
    if (look === 'whole') this.view = { x: WIDE / 2, y: HIGH / 2, wide: this.#widest() };
    if (look === 'follow') {
      this.view.wide = Math.min(NEAR, this.#widest());
      this.#follower.look();
    }
    this.#hold();
  }

  /** Another class begins on this board. */
  clear(): void {
    this.slate.clear();
    this.#asked.clear();
    this.#follower.clear();
    this.#stale = true;
    [this.view.x, this.view.y] = [WIDE / 2, HIGH / 2];
  }

  /** Everything is visible when so many units are. */
  #widest(): number {
    const { width, height } = this.slate.canvas;
    return Math.max(WIDE, (HIGH * width) / Math.max(1, height));
  }

  /** Never shows more of the wall than it has to. */
  #hold(): void {
    const { view, high } = this;
    const between = (value: number, half: number, most: number) =>
      half * 2 >= most ? most / 2 : Math.max(half, Math.min(most - half, value));
    view.x = between(view.x, view.wide / 2, WIDE);
    view.y = between(view.y, high / 2, HIGH);
  }

  /** The place on the board under a point of the canvas, both given from 0 to 1. */
  at(x: number, y: number): [x: number, y: number] {
    return [this.view.x + (x - 0.5) * this.view.wide, this.view.y + (y - 0.5) * this.high];
  }

  /** Moves and zooms, so that a place of the board stays under the fingers. */
  grip(from: [x: number, y: number], to: [x: number, y: number], zoom: number): void {
    const [bx, by] = this.at(...from);
    this.look = 'free';
    this.view.wide = Math.max(NEAREST, Math.min(this.#widest(), this.view.wide / zoom));
    this.view.x = bx - (to[0] - 0.5) * this.view.wide;
    this.view.y = by - (to[1] - 0.5) * this.high;
    this.#hold();
  }

  /** Which board is to be seen at this moment. */
  shown(lesson: Lesson, now: number): number {
    return Math.min(this.page ?? lesson.board.shown(now), lesson.board.pages.length - 1);
  }

  /** Draws the board as it was at this moment of the class. Returns whether anything had to be drawn. */
  frame(lesson: Lesson, now: number): boolean {
    const clock = performance.now();
    const n = this.shown(lesson, now);
    const page = lesson.board.pages[n]!;
    const point = page.chalk(now);
    if (this.look === 'follow') {
      this.#follower.step(page, now, this.view, this.high, Math.min(100, clock - this.#last.time));
      this.#hold();
    }
    this.#fetch(lesson, page, now);
    const { view } = this;
    const key = [
      lesson.version,
      n,
      page.until(now),
      page.version,
      view.x | 0,
      view.y | 0,
      view.wide | 0,
      page.charts.length,
    ].join();
    const still = key === this.#last.key && !this.#stale && !this.slate.drying && !this.slate.moving(page, now);
    if (!still) this.slate.draw(page, now, view, clock);
    this.#stale = false;
    this.#last = { key, now, time: clock };
    this.#show(page, point, now);
    return !still;
  }

  /** The charts and pictures of a board are loaded when they are needed. */
  #fetch(lesson: Lesson, page: Page, now: number): void {
    for (const chart of page.charts) {
      if (chart.to <= now) continue;
      const shot = chart.slug.startsWith('#') ? lesson.pictures.find(chart.slug, now) : undefined;
      const version = shot?.at ?? 0;
      if (this.#asked.get(chart.slug) === version || (chart.slug.startsWith('#') && !shot)) continue;
      this.#asked.set(chart.slug, version);
      const blob = shot
        ? Promise.resolve(new Blob([shot.bytes as Uint8Array<ArrayBuffer>]))
        : fetch(`/charts/${chart.slug}.webp`).then((answer) =>
            answer.ok ? answer.blob() : Promise.reject(new Error('no chart')),
          );
      blob
        .then((bytes) => createImageBitmap(bytes))
        .then((picture) => {
          if (this.#asked.get(chart.slug) !== version) return;
          this.slate.picture(chart.slug, picture);
          this.#stale = true;
        })
        .catch(() => this.#asked.delete(chart.slug));
    }
  }

  #show(page: Page, point: { x: number; y: number; at: number } | null, now: number): void {
    const stroke = point && page.strokes.findLast((one) => one.from <= now);
    const on = !!stroke && now - stroke.from < 1e6 && now < stroke.to + 260 && stroke.gone > now;
    this.tip.on = on;
    if (!on || !point) return;
    this.tip.x = 0.5 + (point.x - this.view.x) / this.view.wide;
    this.tip.y = 0.5 + (point.y - this.view.y) / this.high;
    this.tip.colour = CHALKS[stroke.colour]!;
    this.tip.sponge = stroke.sponge;
  }
}
