// Speech that is faster or slower without getting higher or lower. Short pieces of the voice are laid over each other, a
// little closer together or further apart than they were spoken, each of them moved to where its waves fit the last one.
import type { Tape } from './track.ts';

/** So many samples come out at a time. A piece is twice as long and overlaps the next one by half. */
export const HOP = 720;
/** A piece may be moved so far. That is the longest wave of a deep voice. */
const REACH = 480;
const COARSE = 6;

const RISE = Float32Array.from({ length: HOP }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / HOP));

function thin(sound: Float32Array, out: Float32Array): void {
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let j = 0; j < COARSE; j++) sum += sound[i * COARSE + j]!;
    out[i] = sum;
  }
}

/** How far into `where` the sound of `what` fits best. */
function fit(what: Float32Array, where: Float32Array, from: number, to: number, step: number): number {
  let [best, most] = [from, -Infinity];
  for (let shift = from; shift <= to; shift++) {
    let [same, power] = [0, 1e-9];
    for (let i = 0; i < what.length; i += step) {
      const value = where[shift + i]!;
      same += what[i]! * value;
      power += value * value;
    }
    const good = same / Math.sqrt(power);
    if (good > most) [best, most] = [shift, good];
  }
  return best;
}

export class Stretch {
  /** Where the next piece should come from, in samples of the class. */
  place = 0;
  /** Where the last piece would go on if nothing were moved. */
  #goesOn = -1;
  #fall = new Float32Array(HOP);
  #piece = new Float32Array(HOP * 2);
  #what = new Float32Array(HOP);
  #where = new Float32Array(HOP + 2 * REACH);
  #thinWhat = new Float32Array(HOP / COARSE);
  #thinWhere = new Float32Array((HOP + 2 * REACH) / COARSE);

  jump(place: number): void {
    this.place = place;
    this.#goesOn = -1;
  }

  /** Writes the next piece into `out`, and goes on by as much of the class as this speed says. */
  next(tape: Pick<Tape, 'read'>, speed: number, out: Float32Array): void {
    let start = Math.round(this.place);
    const begins = this.#goesOn < 0;
    if (!begins && start !== this.#goesOn) {
      // At its own speed the voice stays as it is.
      if (speed === 1 && Math.abs(start - this.#goesOn) <= REACH) this.place = start = this.#goesOn;
      else start = this.#best(tape, start);
    }
    const piece = this.#piece;
    tape.read(start, piece);
    for (let i = 0; i < HOP; i++) {
      out[i] = begins ? piece[i]! * Math.min(1, i / 96) : this.#fall[i]! + piece[i]! * RISE[i]!;
      this.#fall[i] = piece[HOP + i]! * (1 - RISE[i]!);
    }
    this.#goesOn = start + HOP;
    this.place += HOP * speed;
  }

  #best(tape: Pick<Tape, 'read'>, start: number): number {
    tape.read(this.#goesOn, this.#what);
    tape.read(start - REACH, this.#where);
    thin(this.#what, this.#thinWhat);
    thin(this.#where, this.#thinWhere);
    const near = fit(this.#thinWhat, this.#thinWhere, 0, (2 * REACH) / COARSE, 1) * COARSE;
    const exact = fit(this.#what, this.#where, Math.max(0, near - COARSE), Math.min(2 * REACH, near + COARSE), 3);
    return start - REACH + exact;
  }
}
