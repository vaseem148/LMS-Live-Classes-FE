// The clock of a class, and its voice. While a class is on, everybody is a little behind the teacher, just as much as their
// line needs. Whoever comes late is further behind, hears the voice faster, sees the chalk run where nobody speaks, and is
// let past the pauses, until the two clocks meet. A recording is the same thing without anybody to catch up with.
import type { Board } from '../board/ink.ts';
import { HOP, Stretch } from './stretch.ts';
import { MS, RATE, Tape, opus, type Track } from './track.ts';

/** Seconds of sound that are always prepared. */
const AHEAD = 0.12;
/** A piece of sound is so many hops long. */
const HOPS = 2;
/** What the player itself needs before a sound can be heard, in milliseconds. */
const OWN = AHEAD * 1000 + 70;
const [LEAST, MOST] = [260, 3000];

/** The voice of somebody who comes late, and the chalk while nobody speaks. */
export const CATCH_UP = 1.6;
const RUN = 4;
/** What is left of a pause, so that a sentence still ends. */
const BREATH = 240;

/** A stretch of the time in this room, and the time of the class that belongs to it. */
interface Piece {
  from: number;
  to: number;
  at: number;
  until: number;
}

let context: AudioContext | null = null;

export class Player {
  readonly tape: Tape;
  board: Board;
  /** What time it is in the class, while it is on. A recording has none. */
  edge: (() => number) | null = null;
  /** The end of a recording. */
  long = Infinity;
  speed = 1;
  /** Leaves out the pauses of a recording. */
  brisk = false;
  /** How fast somebody hears who has come late. */
  hurry = CATCH_UP;
  playing = false;
  /** How far behind the teacher this app has to be, in milliseconds. */
  delay = 340;
  /** Rings when a recording is over. */
  onEnd: () => void = () => {};

  readonly #stretch = new Stretch();
  #pieces: Piece[] = [];
  /** Up to here everything is prepared: the time in this room, in samples, and the time of the class. */
  #ready = 0;
  #at = 0;
  #loud: GainNode | null = null;
  #volume = 1;
  #timer: Worker | null = null;
  #lates: number[] = [];
  #behind = 0;
  #run: [from: number, to: number] | null = null;
  #heard: [from: number, to: number][] = [];

  constructor(board: Board, ...tracks: Track[]) {
    this.board = board;
    this.tape = new Tape(...tracks);
  }

  // ---- the clock ---------------------------------------------------------------------------------------------------------------------

  /** Seconds in this room. Without sound it is an ordinary clock. */
  #clock(): number {
    return this.#loud ? context!.currentTime : performance.now() / 1000;
  }

  /** The moment of the class that is seen and heard now. */
  now(): number {
    if (!this.playing) return this.#at;
    const late = this.#loud ? context!.outputLatency || context!.baseLatency || 0 : 0;
    const here = this.#clock() - late;
    const piece = this.#pieces.findLast((one) => one.from <= here);
    if (!piece) return this.#pieces[0]?.at ?? this.#at;
    const part = Math.min(1, (here - piece.from) / (piece.to - piece.from));
    return piece.at + part * (piece.until - piece.at);
  }

  /** How far this app is behind the place where it could be. */
  get behind(): number {
    return this.edge ? Math.max(0, this.#behind) : 0;
  }

  /** In how many milliseconds it will have caught up, if it goes on like this. */
  catchesUpIn(): number {
    if (!this.edge || this.#behind < 1500) return 0;
    const now = this.#at;
    const end = this.edge() - this.delay;
    const spoken = Math.min(end - now, this.tape.spoken(now, end));
    const silent = this.board.chalked(now, end) * (1 - spoken / Math.max(1, end - now));
    const breaths = this.tape.pauses(now, end, BREATH) * BREATH;
    const pace = (end - now) / Math.max(1, spoken / this.hurry + silent / RUN + breaths);
    return pace > 1.02 ? (end - now) / (pace - 1) : Infinity;
  }

  // ---- what one can do with it ---------------------------------------------------------------------------------------------------------

  get audible(): boolean {
    return !!this.#loud && this.#volume > 0;
  }

  /** Browsers let a page speak only after somebody has touched it. Returns whether it can be heard now. */
  async sound(on: boolean, volume = 1): Promise<boolean> {
    this.#volume = on ? volume : 0;
    if (!on) {
      this.#loud?.gain.setTargetAtTime(0, context!.currentTime, 0.01);
      return false;
    }
    context ??= new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' });
    const decoders = this.tape.tracks.map(async (track) => (track.decoder ??= await opus()));
    const woken = Promise.race([context.resume().then(() => true), new Promise<false>((no) => setTimeout(no, 400, false))]);
    const [awake] = await Promise.all([woken, ...decoders]);
    if (!awake || context.state !== 'running') return false;
    if (this.#loud) this.#loud.gain.setTargetAtTime(volume, context.currentTime, 0.01);
    else {
      const now = this.now();
      this.#loud = context.createGain();
      this.#begin(now);
    }
    return true;
  }

  play(at = this.#at): void {
    this.playing = true;
    this.#begin(at);
    if (!this.#timer) {
      this.#timer = new Worker(new URL('./tick.js', import.meta.url));
      this.#timer.onmessage = () => this.tick();
    }
    this.tick();
  }

  pause(): void {
    this.#at = this.now();
    this.playing = false;
    this.#hush();
    this.#timer?.terminate();
    this.#timer = null;
  }

  seek(at: number): void {
    const to = Math.max(0, Math.min(at, this.edge ? this.edge() - this.delay : this.long));
    this.#closeRun();
    if (this.playing) this.#begin(to);
    else this.#at = to;
  }

  close(): void {
    this.pause();
    this.#loud?.disconnect();
    this.#loud = null;
  }

  /** Forgets what was prepared, and goes on from this moment of the class. */
  #begin(at: number): void {
    this.#hush();
    this.#at = at;
    this.#pieces = [];
    this.#ready = Math.ceil((this.#clock() + 0.05) * RATE);
    this.#stretch.jump(at * MS);
  }

  /** What is on its way to the loudspeaker is not heard any more. */
  #hush(): void {
    if (!this.#loud) return;
    const old = this.#loud;
    old.gain.setTargetAtTime(0, context!.currentTime, 0.004);
    setTimeout(() => old.disconnect(), 60);
    this.#loud = context!.createGain();
    this.#loud.gain.value = this.#volume;
    this.#loud.connect(context!.destination);
  }

  // ---- what happens next -----------------------------------------------------------------------------------------------------------------

  tick(): void {
    if (!this.playing) return;
    const here = this.#clock();
    // The computer was busy, or asleep. Nothing gets lost, it only comes later.
    if (this.#ready < (here + 0.005) * RATE) this.#ready = Math.ceil((here + 0.04) * RATE);
    for (let i = 0; i < 40 && this.playing && this.#ready < (here + AHEAD) * RATE; i++) {
      if (this.edge) this.#withTheClass(here, this.edge());
      else this.#fromTheTape();
    }
    while (this.#pieces.length > 1 && this.#pieces[1]!.from < here - 1) this.#pieces.shift();
    this.#note();
  }

  #withTheClass(here: number, edge: number): void {
    const at = this.#at;
    const goal = edge + (this.#ready / RATE - here) * 1000 - this.delay;
    const late = goal - at;
    this.#behind = late;
    if (this.tape.voiced(at, at + 25)) {
      const speed = late > 2500 ? this.hurry : late > 350 ? 1.2 : late > 70 ? 1.05 : late < -70 ? 0.93 : 1;
      return this.#speak(speed);
    }
    const until = Math.min(this.tape.next(at) ?? Infinity, goal);
    if (until - at < 1) this.#pass(at, 20);
    else if (late > 400) this.#rush(until);
    else this.#pass(at + Math.min(40, until - at), Math.min(40, until - at));
  }

  #fromTheTape(): void {
    const at = this.#at;
    if (at >= this.long) {
      if (this.now() < this.long - 1) return this.#pass(at, 40);
      this.pause();
      return this.onEnd();
    }
    if (this.tape.voiced(at, at + 25)) return this.#speak(this.speed);
    const until = Math.min(this.tape.next(at) ?? Infinity, this.long);
    if (this.brisk && until - at > BREATH) return this.#rush(until);
    const step = Math.min(until - at, 40 * this.speed);
    this.#pass(at + step, step / this.speed);
  }

  /** Nobody speaks until then. The chalk runs, and where nothing happens at all there is nothing to wait for. */
  #rush(until: number): void {
    const at = this.#at;
    const [busy, change] = this.board.busyAt(at);
    const to = Math.min(until - BREATH, change);
    if (to - at < 1) {
      const step = Math.min(40, until - at);
      this.#pass(at + step, step);
    } else if (busy) {
      const step = Math.min(40 * RUN, to - at);
      this.#pass(at + step, step / RUN);
    } else {
      this.#at = to;
      this.#stretch.jump(to * MS);
    }
  }

  /** Silence that takes so many milliseconds, while the class gets to `until`. */
  #pass(until: number, ms: number): void {
    const samples = Math.max(1, Math.round(ms * MS));
    this.#pieces.push({ from: this.#ready / RATE, to: (this.#ready + samples) / RATE, at: this.#at, until });
    this.#ready += samples;
    this.#at = until;
    this.#stretch.jump(until * MS);
  }

  #speak(speed: number): void {
    const from = this.#ready / RATE;
    const samples = HOP * HOPS;
    if (this.#loud) {
      const buffer = context!.createBuffer(1, samples, RATE);
      const sound = buffer.getChannelData(0);
      for (let i = 0; i < HOPS; i++) this.#stretch.next(this.tape, speed, sound.subarray(i * HOP, (i + 1) * HOP));
      const source = context!.createBufferSource();
      source.buffer = buffer;
      source.connect(this.#loud);
      source.start(from);
    } else this.#stretch.place += samples * speed;
    const until = this.#stretch.place / MS;
    this.#ready += samples;
    this.#pieces.push({ from, to: this.#ready / RATE, at: this.#at, until });
    this.#at = until;
  }

  // ---- a line that is not always quick --------------------------------------------------------------------------------------------------

  /** Something new that somebody says has come in. If it should have been heard already, the clock goes back for it. */
  arrived(first: number): void {
    if (!this.edge) return;
    const late = this.edge() - first;
    if (late < 5000 && this.#behind < 1000) {
      this.#lates.push(late);
      if (this.#lates.length > 160) this.#lates.shift();
      const sorted = this.#lates.toSorted((a, b) => a - b);
      const usual = sorted[Math.floor(sorted.length * 0.95)]!;
      if (sorted.length > 8) this.delay = Math.max(LEAST, Math.min(MOST, usual + OWN));
    }
    const missed = this.#at - first;
    if (!this.playing || missed < 15) return;
    // Two people at once are not worth a repetition, unless a whole sentence would be gone.
    if (missed < 1500 && this.tape.next(first)! < first - 1) return;
    this.#at = first;
    this.#stretch.jump(first * MS);
  }

  // ---- what was heard ----------------------------------------------------------------------------------------------------------------------

  #note(): void {
    const now = this.now();
    if (!this.#run) this.#run = [now, now];
    else if (now >= this.#run[1]) this.#run[1] = now;
    else if (this.#run[1] - now > 1000) {
      this.#closeRun();
      this.#run = [now, now];
    }
  }
  #closeRun(): void {
    if (this.#run && this.#run[1] - this.#run[0] > 400) this.#heard.push(this.#run);
    this.#run = null;
  }

  /** The seconds that have gone by since somebody asked the last time, from and to. */
  heard(): [from: number, to: number][] {
    const all = this.#heard;
    this.#heard = [];
    if (this.#run) {
      const end = Math.floor(this.#run[1] / 1000) * 1000;
      if (end > this.#run[0]) {
        all.push([this.#run[0], end]);
        this.#run[0] = end;
      }
    }
    const whole = all.map(([from, to]): [number, number] => [Math.round(from / 1000), Math.round(to / 1000)]);
    return whole.filter(([from, to]) => to > from);
  }
}
