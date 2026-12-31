// Pictures that a teacher has hung on the board: a photo, a page of a book, or the screen, which gives a new picture whenever
// something on it changes. They have a lane of their own, because they are large and come after chalk and voice.
import type { Lane } from '../board/lane.ts';

/** The only kind of record: the number of the picture, how wide and how high it is, and its bytes. */
export const PICTURE = 1;
export interface Shot {
  at: number;
  n: number;
  wide: number;
  high: number;
  bytes: Uint8Array;
}

export const nameOf = (n: number) => `#${n}`;

export class Pictures {
  all: Shot[] = [];

  read(lane: Lane): void {
    for (const { at, kind, body } of lane.read()) {
      if (kind !== PICTURE || body.length < 8) continue;
      const u16 = (i: number) => (body[i]! << 8) | body[i + 1]!;
      this.all.push({ at, n: u16(0), wide: u16(2), high: u16(4), bytes: body.subarray(6) });
    }
  }
  /** The picture with this name as it was at this moment. */
  find(name: string, now: number): Shot | undefined {
    return (
      this.all.findLast((shot) => shot.at <= now && nameOf(shot.n) === name) ?? this.all.find((shot) => nameOf(shot.n) === name)
    );
  }
  get next(): number {
    return this.all.reduce((most, shot) => Math.max(most, shot.n), 0) + 1;
  }
}

export function pictureBody(n: number, wide: number, high: number, bytes: Uint8Array): Uint8Array {
  const body = new Uint8Array(6 + bytes.length);
  new DataView(body.buffer).setUint16(0, n);
  new DataView(body.buffer).setUint16(2, wide);
  new DataView(body.buffer).setUint16(4, high);
  body.set(bytes, 6);
  return body;
}
