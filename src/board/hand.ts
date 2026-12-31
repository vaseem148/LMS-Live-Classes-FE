// Handwriting. A teacher who types instead of writing by hand still gets letters that are drawn one line after the other, and
// so do the classes that were prepared.
import casual from './hands/casual.json' with { type: 'json' };
import tech from './hands/tech.json' with { type: 'json' };
import type { Point } from './ink.ts';

/** For every letter its width, and its lines as x y x y …, in thousandths of the size. */
type Hand = Record<string, [width: number, lines: number[][]]>;
export const HANDS = { tech, casual } as unknown as Record<'tech' | 'casual', Hand>;
export type HandName = keyof typeof HANDS;

/** A line without its times: they come at the end, when it is known how fast it has to be. */
export type Path = [x: number, y: number][];

/** The same numbers for the same seed, so that a prepared class is the same one every time it is made. */
export function dice(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** A curve through all the points, and points on it that are at most so far apart. */
export function smooth(path: Path, step: number): Path {
  if (path.length < 3) return even(path, step);
  const out: Path = [path[0]!];
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b, c, d] = [path[Math.max(0, i - 1)]!, path[i]!, path[i + 1]!, path[Math.min(path.length - 1, i + 2)]!];
    const parts = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    // A corner stays a corner.
    const turn = (p: Path[number], q: Path[number], r: Path[number]) => {
      const [ux, uy, vx, vy] = [q[0] - p[0], q[1] - p[1], r[0] - q[0], r[1] - q[1]];
      return (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
    };
    const [soft1, soft2] = [turn(a, b, c) > 0.2 ? 1 : 0, turn(b, c, d) > 0.2 ? 1 : 0];
    const m1 = [((c[0] - a[0]) / 2) * soft1, ((c[1] - a[1]) / 2) * soft1] as const;
    const m2 = [((d[0] - b[0]) / 2) * soft2, ((d[1] - b[1]) / 2) * soft2] as const;
    for (let j = 1; j <= parts; j++) {
      const t = j / parts;
      const [t2, t3] = [t * t, t * t * t];
      const [h1, h2, h3, h4] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      out.push([h1 * b[0] + h2 * m1[0] + h3 * c[0] + h4 * m2[0], h1 * b[1] + h2 * m1[1] + h3 * c[1] + h4 * m2[1]]);
    }
  }
  return out;
}

export function even(path: Path, step: number): Path {
  const out: Path = path.length ? [path[0]!] : [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 1; j <= parts; j++) out.push([a[0] + ((b[0] - a[0]) * j) / parts, a[1] + ((b[1] - a[1]) * j) / parts]);
  }
  return out;
}

/** The parts of a text that are written as one: small numbers above and below the line are marked with ^ and _. */
interface Letter {
  letter: string;
  size: number;
  rise: number;
}
function letters(text: string, size: number): Letter[] {
  const out: Letter[] = [];
  let next = { size, rise: 0 };
  for (const letter of text) {
    if (letter === '^') next = { size: size * 0.62, rise: size * 0.42 };
    else if (letter === '_') next = { size: size * 0.62, rise: -size * 0.16 };
    else {
      out.push({ letter, ...next });
      next = { size, rise: 0 };
    }
  }
  return out;
}

const glyph = (hand: Hand, letter: string) => hand[letter] ?? hand[letter.normalize('NFD')[0]!] ?? hand['?']!;

/** How wide a line of text gets. */
export function width(text: string, size: number, name: HandName): number {
  return letters(text, size).reduce((sum, one) => sum + advance(HANDS[name], one), 0);
}
const advance = (hand: Hand, { letter, size }: Letter) => ((letter === ' ' ? 300 : glyph(hand, letter)[0]) * size) / 1000;

/** The lines of a text that begins at this place on the line. */
export function text(words: string, x: number, y: number, size: number, name: HandName, random: () => number): Path[] {
  const hand = HANDS[name];
  const paths: Path[] = [];
  let lean = 0;
  for (const one of letters(words, size)) {
    // Nobody writes two letters alike, and no line of writing is quite straight.
    lean = lean * 0.8 + (random() - 0.5) * size * 0.02;
    const [grow, up] = [1 + (random() - 0.5) * 0.05, lean - one.rise];
    const scale = (one.size / 1000) * grow;
    for (const line of glyph(hand, one.letter)[1]) {
      const path: Path = [];
      for (let i = 0; i + 1 < line.length; i += 2) path.push([x + line[i]! * scale, y - line[i + 1]! * scale + up]);
      // A dot is a small round with the chalk, or nobody sees it from the last row.
      if (path.length < 3 && lengthOf(path) < size * 0.05) {
        const [[px, py], r] = [path[0]!, size * 0.022];
        paths.push([
          [px - r, py],
          [px, py - r],
          [px + r, py],
          [px, py + r],
          [px - r, py],
        ]);
      } else paths.push(smooth(path, 40));
    }
    x += advance(hand, one);
  }
  return paths;
}

/** Makes a drawn line look drawn: it wanders a little, and never comes back to quite the same place. */
export function wobble(path: Path, much: number, random: () => number): Path {
  const waves = [5200, 2700, 1100].map((wave, i) => ({ a: random() * 6.3, b: random() * 6.3, f: 1 / wave, s: much / 2 ** i }));
  let long = 0;
  return path.map(([x, y], i) => {
    if (i) long += Math.hypot(x - path[i - 1]![0], y - path[i - 1]![1]);
    const by = (which: 'a' | 'b') => waves.reduce((sum, w) => sum + Math.sin(long * w.f * 6.3 + w[which]) * w.s, 0);
    return [x + by('a'), y + by('b')];
  });
}

export function lengthOf(path: Path): number {
  let long = 0;
  for (let i = 1; i < path.length; i++) long += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  return long;
}

/** Gives every point its time and its weight: a hand starts, runs, slows down in a bend, and stops. */
export function timed(path: Path, from: number, long: number, random: () => number, press = 0.86): Point[] {
  const cost: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const [a, b, c] = [path[i - 1]!, path[i]!, path[i + 1] ?? path[i]!];
    const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bend = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
    const near = Math.min(i, path.length - 1 - i) < 3 ? 1.5 : 1;
    cost.push(cost[i - 1]! + step * near * (1 + Math.min(bend, Math.PI * 2 - bend) * 0.9) + 1);
  }
  const all = cost.at(-1)! || 1;
  const [phase, drift] = [random() * 6.3, 0.05 + random() * 0.04];
  return path.map(([x, y], i) => {
    const part = cost[i]! / all;
    const ends = Math.min(1, 0.72 + Math.min(i, path.length - 1 - i) * 0.14);
    return { x, y, p: Math.min(1, (press + Math.sin(phase + part * 9) * drift) * ends), t: from + part * long };
  });
}
