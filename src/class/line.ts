// The line into a class that is on. It brings the lanes, and says what happens in the room. A line that breaks is opened
// again, and goes on where it stopped: whoever listens misses nothing, and whoever writes loses nothing.
import { Lane } from '../board/lane.ts';
import type { View } from '../lib/types.ts';

/** The lane with the pictures that hang on the board. */
export const PICTURES = 3;
const LANES = 4;
const HEAD = 5;
/** What has been written goes out so often. */
const FLUSH = 40;
/** The server takes no larger pieces. */
const PIECE = 200_000;

export type State = 'opening' | 'open' | 'broken' | 'over' | 'gone';
export type Act = 'lost' | 'talk' | 'again' | 'shut' | 'end' | Record<string, unknown>;

/** Who writes a lane: nobody, this app, or another one. */
export type Pen = 0 | 1 | 2;

export interface Ears {
  /** A lane has grown. `missed` is said of what should have been here earlier, because the line was broken. */
  lane(lane: number): void;
  /** Another app has the pen, and what was written here last does not count. */
  cut(lane: number): void;
  room(view: View, teacher: boolean): void;
  /** Somebody else writes from now on, or this app does. */
  pens(pens: readonly Pen[]): void;
  state(state: State): void;
  no(text: string): void;
}

/** The part of a socket that is needed here, so that a test can bring its own. */
export type Socket = Pick<WebSocket, 'send' | 'close' | 'binaryType' | 'bufferedAmount' | 'readyState'> & {
  onopen: (() => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
};

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i]);

export class Line {
  readonly lanes = Array.from({ length: LANES }, () => new Lane());
  state: State = 'opening';
  pens: Pen[] = [0, 0, 0, 0];
  me: number | null = null;
  /** Everything that was there when the line was opened has arrived. */
  caughtUp = false;
  readonly #url: string;
  readonly #ears: Ears;
  readonly #open: (url: string) => Socket;
  /** An app keeps its name as long as the page is open. */
  readonly #app = Math.random().toString(36).slice(2, 12);
  #socket: Socket | null = null;
  /** The server has so much of each lane for certain, and so much is on its way. */
  #sure = [0, 0, 0, 0];
  #sent = [0, 0, 0, 0];
  /** Before that is here, this app cannot write. */
  #wait = [0, 0, 0, 0];
  #ahead: number | null = null;
  #tries = 0;
  #again: ReturnType<typeof setTimeout> | undefined;
  #flusher: ReturnType<typeof setInterval>;

  constructor(url: string, ears: Ears, open: (url: string) => Socket = (url) => new WebSocket(url) as Socket) {
    this.#url = url;
    this.#ears = ears;
    this.#open = open;
    this.#connect();
    this.#flusher = setInterval(() => this.flush(), FLUSH);
    globalThis.addEventListener?.('online', this.#hurry);
  }

  /** What time it is in the class. The message that took the shortest way knows it best. */
  now(): number {
    return performance.now() + (this.#ahead ?? 0);
  }
  get started(): boolean {
    return this.#ahead !== null;
  }

  #connect(): void {
    clearTimeout(this.#again);
    const socket = (this.#socket = this.#open(this.#url));
    socket.binaryType = 'arraybuffer';
    socket.onopen = () => socket.send(JSON.stringify({ from: this.#sure, app: this.#app }));
    socket.onmessage = ({ data }) => {
      this.#tries = 0;
      if (typeof data === 'string') this.#hear(JSON.parse(data) as Record<string, unknown>);
      else this.#take(new Uint8Array(data as ArrayBuffer));
    };
    socket.onclose = ({ code }) => {
      if (this.#socket !== socket) return;
      this.#socket = null;
      if (code === 4000) return this.#end('over');
      // Somebody who is no longer in the course, or whose account is closed, does not come back by trying.
      if (code === 4003) return this.#end('gone');
      if (this.state === 'gone' || this.state === 'over') return;
      // A line that never opened belongs to a class that is not on, or to somebody who may not be in it.
      if (!this.started && this.#tries >= 3) return this.#end('gone');
      this.#set('broken');
      this.#again = setTimeout(() => this.#connect(), Math.min(8000, 400 * 2 ** this.#tries++) * (0.7 + Math.random() * 0.6));
    };
  }

  readonly #hurry = () => {
    if (this.state !== 'broken' || this.#socket) return;
    this.#tries = 0;
    this.#connect();
  };

  #set(state: State): void {
    if (this.state === state) return;
    this.state = state;
    this.#ears.state(state);
  }
  #end(state: 'over' | 'gone'): void {
    clearInterval(this.#flusher);
    clearTimeout(this.#again);
    globalThis.removeEventListener?.('online', this.#hurry);
    this.#set(state);
  }

  close(): void {
    const socket = this.#socket;
    this.#socket = null;
    this.flush();
    socket?.close();
    this.#end('gone');
  }

  say(act: Act): void {
    if (this.state === 'open') this.#socket?.send(JSON.stringify(act));
  }

  // ---- what comes in ---------------------------------------------------------------------------------------------------------------------

  #clock(now: number): void {
    this.#ahead = Math.max(this.#ahead ?? -Infinity, now - performance.now());
  }

  #hear(message: Record<string, unknown>): void {
    switch (message.k) {
      case 'hello':
        this.#ahead = null;
        this.#clock(message.now as number);
        this.me = message.me as number | null;
        this.pens = message.pens as Pen[];
        this.#wait = message.ends as number[];
        this.#sent = [...this.#wait];
        this.#set('open');
        this.#look();
        this.#ears.pens(this.pens);
        break;
      case 'clock':
        this.#clock(message.now as number);
        break;
      case 'room':
        if (message.pens) {
          this.pens = message.pens as Pen[];
          this.#ears.pens(this.pens);
        }
        this.#ears.room(message.view as View, message.teacher as boolean);
        break;
      case 'ack': {
        const [lane, long] = [message.lane as number, message.long as number];
        this.#sure[lane] = Math.max(this.#sure[lane]!, long);
        if (message.may || !this.writes(lane)) break;
        this.pens[lane] = 2;
        this.#drop(lane);
        this.#ears.pens(this.pens);
        break;
      }
      case 'pen': {
        const lane = message.lane as number;
        this.pens[lane] = 1;
        this.#sent[lane] = this.#wait[lane] = message.long as number;
        this.#ears.pens(this.pens);
        break;
      }
      case 'no':
        this.#ears.no(message.text as string);
        break;
    }
  }

  #take(message: Uint8Array): void {
    const lane = message[0]!;
    const kept = this.lanes[lane];
    if (!kept) return;
    const place = new DataView(message.buffer, message.byteOffset).getUint32(1);
    const piece = message.subarray(HEAD);
    // What was written here while the line was broken may be in the way of what another app has written since.
    const both = Math.min(kept.long - place, piece.length);
    if (both > 0 && !same(kept.bytes.subarray(place, place + both), piece.subarray(0, both))) this.#drop(lane);
    // Something is missing in between. That must not be, but if it is, a new line brings it.
    if (!kept.take(place, piece)) return this.#socket?.close();
    this.#sure[lane] = Math.max(this.#sure[lane]!, place + piece.length);
    this.#look();
    this.#ears.lane(lane);
  }

  #look(): void {
    if (!this.caughtUp) this.caughtUp = this.#sure.every((long, lane) => long >= this.#wait[lane]!);
  }

  /** Forgets what the server has not taken. */
  #drop(lane: number): void {
    const long = this.#sure[lane]!;
    this.#sent[lane] = long;
    if (this.lanes[lane]!.long === long) return;
    this.lanes[lane]!.cut(long);
    this.#ears.cut(lane);
  }

  // ---- what goes out ---------------------------------------------------------------------------------------------------------------------

  /** Whether this app may write into a lane now. It may go on for a while without a line, too. */
  writes(lane: number): boolean {
    return this.started && this.pens[lane] === 1 && this.lanes[lane]!.long >= this.#wait[lane]!;
  }

  /** Asks for the pen of a lane. It comes with the end of what is there. */
  ask(lane: number): void {
    this.say({ pen: lane });
  }

  /** So many bytes have not reached the server. */
  get waiting(): number {
    return this.lanes.reduce((sum, lane, i) => sum + (this.pens[i] === 1 ? Math.max(0, lane.long - this.#sure[i]!) : 0), 0);
  }

  flush(): void {
    const socket = this.#socket;
    if (!socket || this.state !== 'open') return;
    this.lanes.forEach((lane, i) => {
      if (!this.writes(i)) return;
      while (this.#sent[i]! < lane.long && socket.bufferedAmount < 1_000_000) {
        const from = this.#sent[i]!;
        const to = lane.fits(from, PIECE);
        if (to <= from) return;
        const message = new Uint8Array(HEAD + to - from);
        message[0] = i;
        new DataView(message.buffer).setUint32(1, from);
        message.set(lane.bytes.subarray(from, to), HEAD);
        socket.send(message);
        this.#sent[i] = to;
      }
    });
  }
}
