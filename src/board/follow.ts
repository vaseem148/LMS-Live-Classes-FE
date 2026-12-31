// What a small screen shows while somebody writes: the chalk, and as many of the words before it as fit.
import type { View } from './chalk.ts';
import { PER_PIECE, type Page } from './ink.ts';

/** Where the chalk will be in so many milliseconds is usually known, so the view can be there when it comes. */
const AHEAD = 400;
/** Whoever pauses that long, or puts the chalk that far away, begins something new. */
const PAUSE = 900;
const APART = 2200;

/** How far to the left it begins what is being written at this moment. */
export function begins(page: Page, now: number): number {
  const { pieces, strokes } = page;
  let left = Infinity;
  let [when, where] = [now, NaN];
  for (let i = strokes.findLastIndex((one) => one.from <= now); i >= 0; i--) {
    const { from, to, first, count } = strokes[i]!;
    if (!count) continue;
    const end = pieces[(first + count - 1) * PER_PIECE + 2]!;
    if (when - to > PAUSE || Math.abs(end - where) > APART) break;
    for (let n = first; n < first + count && pieces[n * PER_PIECE + 8]! * 1000 <= now; n++)
      left = Math.min(left, pieces[n * PER_PIECE]!, pieces[n * PER_PIECE + 2]!);
    [when, where] = [from, pieces[first * PER_PIECE]!];
  }
  return left;
}

/** The middle of the view from which one sees the chalk, all of what it has just written, and room for more. */
export function aim(pen: number, left: number, wide: number): number {
  if (left < pen - wide * 0.68) return pen + wide * 0.05;
  return Math.min(pen + wide * 0.27, left + wide * 0.42);
}

export class Follower {
  #goal: { x: number; y: number } | null = null;
  #lost = true;

  /** The view was somewhere else, so it looks for the chalk, however long ago that was used. */
  look(): void {
    this.#lost = true;
  }

  /** Moves the view a little further, for so many milliseconds. */
  step(page: Page, now: number, view: View, high: number, ms: number): void {
    const pen = page.chalk(now + AHEAD);
    const goal = (this.#goal ??= { x: view.x, y: view.y });
    if (pen && (this.#lost || now - pen.at < 4000)) {
      // The chalk may walk around in the middle. Only near an edge the view goes along.
      if (Math.abs(pen.x - view.x) > view.wide * 0.3) goal.x = aim(pen.x, begins(page, now + AHEAD), view.wide);
      if (Math.abs(pen.y - view.y) > high * 0.3) goal.y = pen.y + high * 0.06;
      this.#lost = false;
    }
    // But it does not leave while a line is being drawn.
    const here = page.chalk(now);
    if (here && here.at >= now) {
      goal.x = Math.max(here.x - view.wide * 0.45, Math.min(here.x + view.wide * 0.45, goal.x));
      goal.y = Math.max(here.y - high * 0.45, Math.min(here.y + high * 0.45, goal.y));
    }
    const part = 1 - Math.exp(-ms / 260);
    view.x += (goal.x - view.x) * part;
    view.y += (goal.y - view.y) * part;
  }

  clear(): void {
    [this.#goal, this.#lost] = [null, true];
  }
}
