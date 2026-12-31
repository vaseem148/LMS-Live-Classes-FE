import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dice } from '../src/board/hand';
import { BOARD, Lane } from '../src/board/lane';
import { Line, type Ears, type Pen, type Socket } from '../src/class/line';

let random = dice(1);

/** The other end of the line. It does what server/src/live.rs does. */
class School {
  readonly lanes = [0, 1, 2, 3].map(() => new Lane());
  readonly pens: (string | null)[] = [null, null, null, null];
  readonly wires = new Set<Wire>();
  opened = 0;
  now = () => performance.now() + 60_000;
  bytes = (lane: number) => [...this.lanes[lane]!.bytes.subarray(0, this.lanes[lane]!.long)];
  /** Whoever writes comes through another door than whoever listens. */
  door = (writes: boolean) => (): Socket => new Wire(this, writes);
}

class Wire implements Socket {
  binaryType: BinaryType = 'arraybuffer';
  bufferedAmount = 0;
  readyState = 1 as const;
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly #school: School;
  readonly #writes: boolean;
  #app = '';
  #places = [0, 0, 0, 0];
  #whole = true;
  readonly #way: (() => void)[][] = [[], []];

  constructor(school: School, writes: boolean) {
    [this.#school, this.#writes] = [school, writes];
    school.wires.add(this);
    school.opened++;
    this.#soon(0, () => this.onopen?.());
  }
  /** Everything takes its time, and stays in its order. What is on its way when the line breaks never arrives. */
  #soon(way: 0 | 1, then: () => void): void {
    const all = this.#way[way]!;
    all.push(then);
    setTimeout(() => this.#whole && all.shift()!(), 5 + random() * 60);
  }
  #tell(data: object | Uint8Array): void {
    this.#soon(0, () => this.onmessage?.({ data: data instanceof Uint8Array ? data.slice().buffer : JSON.stringify(data) }));
  }
  /** One piece after the other of what this app does not have. */
  feed(): void {
    if (!this.#app) return;
    this.#school.lanes.forEach((lane, n) => {
      if (this.#school.pens[n] === this.#app) this.#places[n] = lane.long;
      while (this.#places[n]! < lane.long) {
        const from = this.#places[n]!;
        const to = lane.fits(from, 700);
        const message = new Uint8Array(5 + to - from);
        message[0] = n;
        new DataView(message.buffer).setUint32(1, from);
        message.set(lane.bytes.subarray(from, to), 5);
        this.#places[n] = to;
        this.#tell(message);
      }
    });
  }
  #pens = (): Pen[] => this.#school.pens.map((app) => (app === this.#app ? 1 : app ? 2 : 0));

  send(data: unknown): void {
    this.#soon(1, () =>
      typeof data === 'string' ? this.#hear(JSON.parse(data) as Record<string, unknown>) : this.#take(data as Uint8Array),
    );
  }
  #hear(said: Record<string, unknown>): void {
    const { pens, lanes, now } = this.#school;
    if (typeof said.app === 'string') {
      this.#app = said.app;
      this.#places = said.from as number[];
      if (this.#writes) pens.forEach((app, n) => (pens[n] = app ?? this.#app));
      this.#tell({ k: 'hello', me: null, now: now(), ends: lanes.map((lane) => lane.long), pens: this.#pens() });
      this.feed();
    } else if (typeof said.pen === 'number') {
      pens[said.pen] = this.#app;
      this.#tell({ k: 'pen', lane: said.pen, long: lanes[said.pen]!.long });
    }
  }
  #take(message: Uint8Array): void {
    const lane = message[0]!;
    const may = this.#school.pens[lane] === this.#app;
    const mine = this.#school.lanes[lane]!;
    if (may && !mine.take(new DataView(message.buffer).getUint32(1), message.subarray(5))) return this.cut(4008);
    this.#tell({ k: 'ack', lane, long: mine.long, may });
    for (const wire of this.#school.wires) wire.feed();
  }
  cut(code = 1006): void {
    if (!this.#whole) return;
    this.#whole = false;
    this.#school.wires.delete(this);
    setTimeout(() => this.onclose?.({ code }), 10);
  }
  close = () => this.cut(1000);
}

const quiet: Ears = { lane: () => {}, cut: () => {}, room: () => {}, pens: () => {}, state: () => {}, no: () => {} };
const lineTo = (school: School, writes: boolean, ears: Partial<Ears> = {}) =>
  new Line('ws://school', { ...quiet, ...ears }, school.door(writes));
const bytes = (line: Line, lane = BOARD) => [...line.lanes[lane]!.bytes.subarray(0, line.lanes[lane]!.long)];

beforeEach(
  () => void vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'performance'] }),
);
afterEach(() => void vi.useRealTimers());

describe('the line into a class', () => {
  it.each([1, 2, 3, 4, 5, 6])('loses nothing, however often it breaks (%i)', (seed) => {
    random = dice(seed * 77);
    const school = new School();
    const [teacher, learner] = [lineTo(school, true), lineTo(school, false)];
    vi.advanceTimersByTime(500);
    expect(teacher.writes(BOARD)).toBe(true);
    let written = 0;
    for (let i = 0; i < 1500; i++) {
      vi.advanceTimersByTime(random() * 40);
      // A teacher goes on writing while there is no line.
      teacher.lanes[BOARD]!.write(
        teacher.now(),
        1,
        Uint8Array.from({ length: random() * 60 }, () => random() * 256),
      );
      written++;
      if (random() < 0.03) [...school.wires][Math.floor(random() * school.wires.size)]?.cut();
    }
    vi.advanceTimersByTime(30_000);
    expect(school.opened).toBeGreaterThan(20);
    expect(teacher.waiting).toBe(0);
    const lane = new Lane();
    lane.take(0, Uint8Array.from(school.bytes(BOARD)));
    expect([...lane.read()]).toHaveLength(written);
    expect(bytes(teacher)).toEqual(school.bytes(BOARD));
    expect(bytes(learner)).toEqual(school.bytes(BOARD));
  });

  it('gives the chalk to another device, and forgets what came too late', () => {
    const school = new School();
    const cut = vi.fn();
    const first = lineTo(school, true, { cut });
    vi.advanceTimersByTime(300);
    const [second, learner] = [lineTo(school, true), lineTo(school, false)];
    vi.advanceTimersByTime(300);
    expect([first.writes(BOARD), second.writes(BOARD)]).toEqual([true, false]);
    first.lanes[BOARD]!.write(first.now(), 1, [1, 1, 1]);
    vi.advanceTimersByTime(300);
    // The first one loses its line and draws on, while the second one takes the chalk.
    [...school.wires][0]!.cut();
    vi.advanceTimersByTime(20);
    first.lanes[BOARD]!.write(first.now(), 1, [2, 2, 2, 2]);
    second.ask(BOARD);
    vi.advanceTimersByTime(200);
    expect(second.writes(BOARD)).toBe(true);
    second.lanes[BOARD]!.write(second.now(), 1, [3, 3]);
    vi.advanceTimersByTime(6000);
    expect(cut).toHaveBeenCalledWith(BOARD);
    expect([first.writes(BOARD), second.writes(BOARD)]).toEqual([false, true]);
    for (const line of [first, second, learner]) expect(bytes(line)).toEqual(school.bytes(BOARD));
    expect([...learner.lanes[BOARD]!.read()].map(({ body }) => [...body])).toEqual([
      [1, 1, 1],
      [3, 3],
    ]);
  });

  it('knows what time it is in the class, by the message that was the quickest', () => {
    const school = new School();
    const line = lineTo(school, false);
    vi.advanceTimersByTime(300);
    expect(school.now() - line.now()).toBeGreaterThanOrEqual(0);
    expect(school.now() - line.now()).toBeLessThan(70);
  });

  it('does not knock again after the class, or at a door that is closed', () => {
    for (const [code, state] of [
      [4000, 'over'],
      [4003, 'gone'],
    ] as const) {
      const school = new School();
      const line = lineTo(school, false);
      vi.advanceTimersByTime(300);
      [...school.wires][0]!.cut(code);
      vi.advanceTimersByTime(60_000);
      expect([line.state, school.opened]).toEqual([state, 1]);
    }
  });

  it('gives up when the door never opens', () => {
    const school = new School();
    const shut = () => {
      const wire = school.door(false)() as Wire;
      wire.cut();
      return wire;
    };
    const line = new Line('ws://school', quiet, shut);
    vi.advanceTimersByTime(120_000);
    expect([line.state, school.opened]).toEqual(['gone', 4]);
  });
});
