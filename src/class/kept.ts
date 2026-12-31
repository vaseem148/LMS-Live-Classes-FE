// What stays of a class on paper: every board as it was before it was wiped or left, and next to it what was said over it.
import { HIGH, PER_PIECE, WIDE, type Board, type Chart, type Page, type Stroke } from '../board/ink.ts';
import { printed, type Ink } from '../board/sketch.ts';

export interface Said {
  /** From its first word to the first word of the next one. */
  at: number;
  until: number;
  text: string;
  /** The number that stands beside the chalk of this moment as well, or 0 when nothing was drawn. */
  n: number;
  /** Its lines were begun between these two moments. */
  chalk: [from: number, until: number];
}
export interface Spot {
  n: number;
  x: number;
  y: number;
}
export interface Kept {
  page: number;
  /** The moment that is shown, and between which moments all of it was written. */
  at: number;
  from: number;
  to: number;
  ink: Ink[];
  charts: Chart[];
  said: Said[];
  spots: Spot[];
}

/** So many units wide and high is a number on the board. */
export const SPOT = 420;

/** The words come in pieces that fit below the board. On paper they are sentences again. */
export function sentences(board: Board): { at: number; text: string }[] {
  const all: { at: number; text: string }[] = [];
  let end = -1;
  for (const { at, long, text } of board.words) {
    const last = all.at(-1);
    if (last && at - end < 40 && !/[.?!]$/.test(last.text)) last.text += ` ${text}`;
    else all.push({ at, text });
    end = at + long;
  }
  return all;
}

const wipedBefore = (page: Page, at: number) => page.wipes.findLast((wipe) => wipe <= at) ?? -1;
const seen = (page: Page, at: number) => {
  const wiped = wipedBefore(page, at);
  return page.strokes.filter((stroke) => !stroke.sponge && stroke.from > wiped && stroke.from <= at && stroke.gone > at);
};

export function kept(board: Board, end: number): Kept[] {
  const all = board.pages.flatMap((page, n) =>
    [...page.wipes.map((wipe) => wipe - 1), end].flatMap((at): Kept[] => {
      const strokes = seen(page, at);
      const charts = page.charts.filter((chart) => chart.from <= at && chart.to > at);
      if (!strokes.length && !charts.length) return [];
      const from = Math.min(...strokes.map((stroke) => stroke.from), ...charts.map((chart) => chart.from));
      const to = Math.max(from, ...strokes.map((stroke) => stroke.to));
      return [{ page: n, at, from, to, ink: printed(page, at), charts, said: [], spots: [] }];
    }),
  );
  all.sort((a, b) => a.from - b.from);
  if (!all.length) return all;

  const spoken = sentences(board);
  const begun = new Map(all.map((one) => [one, beginnings(board.pages[one.page]!, seen(board.pages[one.page]!, one.at))]));
  const drawnOn = new Map(all.map((one) => [one, dots(one.ink)]));
  let n = 0;
  spoken.forEach(({ at, text }, i) => {
    const until = spoken[i + 1]?.at ?? Infinity;
    // Whatever is said before the first line belongs to the board that is written on next.
    const over = (one: Kept) =>
      one.page === board.shown(at + 200) && at <= one.at && at >= wipedBefore(board.pages[one.page]!, one.at);
    const one = all.find(over) ?? all.find((later) => later.from > at) ?? all.at(-1)!;
    const drawn = begun.get(one)!.find(({ time }) => time >= at - 250 && time < until - 250);
    const last = one.said.at(-1);
    if (drawn) {
      const numbered = one.said.findLast((said) => said.n);
      if (numbered) numbered.chalk[1] = drawn.time;
      one.said.push({ at, until, text, n: ++n, chalk: [drawn.time, Infinity] });
      one.spots.push({ n, ...beside(drawn, one, drawnOn.get(one)!) });
    } else if (last) [last.text, last.until] = [`${last.text} ${text}`, until];
    else one.said.push({ at, until, text, n: 0, chalk: [0, 0] });
  });
  return all;
}

interface Beginning {
  time: number;
  x: number;
  y: number;
}
/** A word or a drawing has many lines. This is where each of them begins: after a rest, somewhere else, or with other chalk. */
function beginnings(page: Page, strokes: Stroke[]): Beginning[] {
  const all: Beginning[] = [];
  const end = (piece: number, side: 0 | 2): [number, number] => [
    page.pieces[piece * PER_PIECE + side]!,
    page.pieces[piece * PER_PIECE + side + 1]!,
  ];
  strokes.forEach((stroke, i) => {
    const before = strokes[i - 1];
    const [x, y] = end(stroke.first, 0);
    if (before) {
      const [bx, by] = end(before.first + before.count - 1, 2);
      const rest = stroke.from - before.to;
      if (rest < 900 && stroke.colour === before.colour && (rest < 250 || Math.hypot(x - bx, y - by) < 1400)) return;
    }
    all.push({ time: stroke.from, x, y });
  });
  return all;
}

/** A free place next to where something begins, so that the number covers nothing. */
function beside({ x: sx, y: sy }: Beginning, one: Kept, ink: Float32Array): { x: number; y: number } {
  const half = SPOT / 2;
  let best = { x: sx, y: sy };
  let least = Infinity;
  for (const far of [340, 480, 660, 900]) {
    for (let turn = 0; turn < 12; turn++) {
      const angle = Math.PI + (turn * Math.PI) / 6;
      const [x, y] = [sx + Math.cos(angle) * far, sy + Math.sin(angle) * far];
      if (x < half + 40 || y < half + 40 || x > WIDE - half - 40 || y > HIGH - half - 40) continue;
      // To the left of a line and above it is where one looks for a number.
      const cost =
        far / 14 +
        (Math.cos(angle) > 0.5 ? 14 : 0) +
        (Math.sin(angle) > 0.5 ? 6 : 0) +
        crossed(ink, x, y) * 9 +
        near(one, x, y) * 400;
      if (cost < least) [least, best] = [cost, { x, y }];
    }
  }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}
const near = (one: Kept, x: number, y: number) =>
  one.spots.filter((spot) => Math.abs(spot.x - x) < SPOT * 1.1 && Math.abs(spot.y - y) < SPOT * 1.1).length +
  one.charts.filter(
    (chart) =>
      x > chart.x - SPOT / 2 && x < chart.x + chart.w + SPOT / 2 && y > chart.y - SPOT / 2 && y < chart.y + chart.w * 1.34,
  ).length;

/** The lines as a row of dots, x and y in turn. */
function dots(ink: Ink[]): Float32Array {
  const all: number[] = [];
  for (const { points } of ink)
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1]!, points[i]!];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 90);
      for (let step = 0; step < steps; step++) all.push(ax + ((bx - ax) * step) / steps, ay + ((by - ay) * step) / steps);
    }
  return Float32Array.from(all);
}
/** How much chalk is below a number that stands here. */
function crossed(ink: Float32Array, x: number, y: number): number {
  const reach = SPOT * 0.6;
  let sum = 0;
  for (let i = 0; i < ink.length; i += 2) if (Math.abs(ink[i]! - x) < reach && Math.abs(ink[i + 1]! - y) < reach) sum++;
  return sum;
}
