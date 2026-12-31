// With this a class is prepared: what the teacher says, and what the hand does meanwhile. A stroke in a sentence, |, is the
// place where the next drawing begins. {ood|oud} is spoken as the first and written as the second.
import * as hand from '../src/board/hand.ts';
import { COLOURS, HIGH, WIDE, type Colour } from '../src/board/ink.ts';

export interface Mark {
  path: hand.Path;
  colour: number;
  width: number;
  press: number;
  sponge?: boolean;
}
/** Something that the hand does in one go. */
export interface Drawing {
  marks: Mark[];
  /** Units in a millisecond. */
  speed: number;
}
export interface Vote {
  text: string;
  options: string[];
  right: number;
}
export interface Mind {
  first: number[];
  second: number[];
  reasons: string[];
}

export type Step =
  | { do: 'say'; text: string; drawings: Drawing[]; pause: number }
  | { do: 'draw'; drawing: Drawing }
  | { do: 'wait'; ms: number }
  | { do: 'cue'; what: object }
  | { do: 'page'; to: number | null }
  | { do: 'pluck'; hertz: number; ms: number }
  | { do: 'ask'; voice: number; text: string };

export interface Prepared {
  slug: string;
  title: string;
  voice: number;
  steps: Step[];
}

interface Look {
  colour?: Colour;
  width?: number;
  press?: number;
  speed?: number;
}
type At = readonly [x: number, y: number];

export class Desk {
  readonly steps: Step[] = [];
  readonly name: hand.HandName;
  readonly #random: () => number;

  constructor(seed: number, name: hand.HandName) {
    this.name = name;
    this.#random = hand.dice(seed);
  }

  // ---- what happens -----------------------------------------------------------------------------------------------------------------

  say(text: string, ...drawings: Drawing[]): this {
    const wanted = text.replace(/\{[^}]*\}/g, '').split('|').length - 1;
    if (wanted !== drawings.length) throw new Error(`${drawings.length} drawings for ${wanted} places: ${text}`);
    this.steps.push({ do: 'say', text, drawings, pause: /[?!]\|?$/.test(text) ? 1000 : 700 });
    return this;
  }
  draw(drawing: Drawing): this {
    this.steps.push({ do: 'draw', drawing });
    return this;
  }
  wait(ms: number): this {
    this.steps.push({ do: 'wait', ms });
    return this;
  }
  page(to: number | null = null): this {
    this.steps.push({ do: 'page', to });
    return this.wait(500);
  }
  pluck(hertz: number, ms: number): this {
    this.steps.push({ do: 'pluck', hertz, ms });
    return this;
  }
  cue(what: object): this {
    this.steps.push({ do: 'cue', what });
    return this;
  }
  /** It gets difficult here, for so many of ten. */
  hard(tenths: number): this {
    return this.cue({ hard: tenths });
  }
  types(text: string): this {
    return this.cue({ ask: text });
  }
  /** A learner asks aloud: 0 and 1 have a high voice, 2 and 3 a low one. */
  asks(voice: number, text: string): this {
    this.steps.push({ do: 'ask', voice, text });
    return this;
  }
  /** Everybody votes, talks to somebody who thinks something else, and votes once more. */
  vote(vote: Vote, mind: Mind, spoken: { question: string; talk: string; again: string }): this {
    return this.cue({ mind })
      .cue({ teacher: { vote } })
      .say(spoken.question)
      .wait(15_500)
      .cue({ teacher: 'talk' })
      .say(spoken.talk)
      .wait(17_000)
      .cue({ teacher: 'again' })
      .say(spoken.again)
      .wait(11_500)
      .cue({ teacher: 'shut' })
      .wait(1_200);
  }

  // ---- what the hand can do ---------------------------------------------------------------------------------------------------------

  #drawing(paths: hand.Path[], { colour = 'white', width = 58, press = 0.86, speed = 7 }: Look): Drawing {
    const clamp = ([x, y]: At): [number, number] => [Math.max(0, Math.min(WIDE, x)), Math.max(0, Math.min(HIGH, y))];
    const marks = paths.map((path) => ({ path: path.map(clamp), colour: COLOURS.indexOf(colour), width, press }));
    return { marks, speed };
  }
  write(text: string, x: number, y: number, size: number, look: Look = {}): Drawing {
    const width = Math.max(44, Math.min(72, 30 + size * 0.052));
    return this.#drawing(hand.text(text, x, y, size, this.name, this.#random), { width, speed: 8, ...look });
  }
  wide(text: string, size: number): number {
    return hand.width(text, size, this.name);
  }
  line(points: readonly At[], look: Look = {}): Drawing {
    const path = hand.even(
      points.map(([x, y]) => [x, y]),
      90,
    );
    return this.#drawing([hand.wobble(path, 14, this.#random)], { speed: 11, ...look });
  }
  curve(points: readonly At[], look: Look = {}): Drawing {
    const path = hand.smooth(
      points.map(([x, y]) => [x, y]),
      80,
    );
    return this.#drawing([hand.wobble(path, 8, this.#random)], { speed: 10, ...look });
  }
  /** From one angle to another, in degrees, clockwise from the right. */
  arc(x: number, y: number, r: number, from: number, to: number, look: Look = {}, flat = 1): Drawing {
    const count = Math.max(10, Math.ceil((Math.abs(to - from) / 360) * Math.min(150, 40 + r / 20)));
    const at = (i: number): [number, number] => {
      const angle = ((from + ((to - from) * i) / count) * Math.PI) / 180;
      return [x + r * Math.cos(angle), y + r * flat * Math.sin(angle)];
    };
    const path = Array.from({ length: count + 1 }, (_, i) => at(i));
    return this.#drawing([hand.wobble(path, Math.min(26, r * 0.012), this.#random)], { speed: 11, ...look });
  }
  circle(x: number, y: number, r: number, look: Look = {}): Drawing {
    return this.arc(x, y, r, -70, 296, look);
  }
  /** A line of short lines. */
  dashes(drawing: Drawing, dash: number, gap: number): Drawing {
    const marks: Mark[] = [];
    for (const mark of drawing.marks) {
      let [path, long]: [hand.Path, number] = [[mark.path[0]!], 0];
      mark.path.forEach((point, i) => {
        if (!i) return;
        const last = mark.path[i - 1]!;
        const before = long % (dash + gap);
        long += Math.hypot(point[0] - last[0], point[1] - last[1]);
        const now = long % (dash + gap);
        if (now < dash && now >= before) path.push(point);
        else if (path.length > 1) {
          marks.push({ ...mark, path });
          path = [];
        }
        if (now < before) path = [point];
      });
      if (path.length > 1) marks.push({ ...mark, path });
    }
    return { marks, speed: drawing.speed };
  }
  arrow(points: readonly At[], look: Look = {}, head = 300): Drawing {
    const line = this.curve(points, look);
    const path = line.marks[0]!.path;
    const [tip, before] = [path.at(-1)!, path[Math.max(0, path.length - 5)]!];
    const angle = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
    const side = (turn: number): At => [tip[0] - head * Math.cos(angle + turn), tip[1] - head * Math.sin(angle + turn)];
    return this.together(line, this.line([side(0.45), tip, side(-0.45)], look));
  }
  /** Fills a shape with the long side of the chalk. The shape says for every height where it begins and ends. */
  shade(top: number, bottom: number, edges: (y: number) => At, look: Look = {}): Drawing {
    const width = look.width ?? 230;
    const paths: hand.Path[] = [];
    for (let y = top + width * 0.42; y < bottom - width * 0.2; y += width * 0.7) {
      const [a, b] = edges(y);
      if (b - a < width * 0.5) continue;
      const slope = (this.#random() - 0.5) * 30;
      const line: At[] = [
        [a + width * 0.36, y - slope],
        [b - width * 0.36, y + slope],
      ];
      paths.push(
        hand.even(
          (paths.length % 2 ? line.reverse() : line).map(([px, py]) => [px, py]),
          120,
        ),
      );
    }
    return this.#drawing(paths, { press: 0.42, speed: 16, ...look, width });
  }
  /** The half of a ball that the light falls on, or as much of it as one sees. `lit` goes from -1 to 1. */
  moon(x: number, y: number, r: number, side: 'left' | 'right', lit: number, look: Look = {}): Drawing {
    const edges = (py: number): At => {
      const half = Math.sqrt(Math.max(0, (r * 0.96) ** 2 - (py - y) ** 2));
      return side === 'right' ? [x - half * lit, x + half] : [x - half, x + half * lit];
    };
    return this.shade(y - r, y + r, edges, { width: Math.max(90, r * 0.26), ...look });
  }
  sponge(points: readonly At[], width = 700): Drawing {
    const path = hand.even(
      points.map(([x, y]) => [x, y]),
      150,
    );
    return { marks: [{ path, colour: 0, width, press: 0.8, sponge: true }], speed: 13 };
  }
  under(x: number, y: number, long: number, look: Look = {}): Drawing {
    return this.curve(
      [
        [x, y],
        [x + long * 0.4, y - 36],
        [x + long * 0.75, y + 14],
        [x + long, y - 30],
      ],
      look,
    );
  }
  cross(x: number, y: number, r: number, look: Look = {}): Drawing {
    return this.together(
      this.line(
        [
          [x - r, y - r],
          [x + r, y + r],
        ],
        look,
      ),
      this.line(
        [
          [x + r, y - r],
          [x - r, y + r],
        ],
        look,
      ),
    );
  }
  together(...all: Drawing[]): Drawing {
    return { marks: all.flatMap((one) => one.marks), speed: Math.max(...all.map((one) => one.speed)) };
  }
}
