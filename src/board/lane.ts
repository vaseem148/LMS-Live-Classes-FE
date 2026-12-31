// A class is a few lanes that only grow: what is on the board, what is said, what the room does. A lane is a row of records:
// the length of what follows, a kind, the milliseconds since the record before it, and the body. The server keeps the same
// bytes, see core/src/lane.rs there.

export const BOARD = 0;
export const VOICE = 1;
export const GUEST = 2;

/** One thing that happened. */
export interface Entry {
  at: number;
  kind: number;
  body: Uint8Array;
}

const LONGEST_NUMBER = 5;

function numberAt(bytes: Uint8Array, place: number, end: number): [value: number, long: number] | null {
  let value = 0;
  for (let i = 0; i < LONGEST_NUMBER; i++) {
    if (place + i >= end) return null;
    const byte = bytes[place + i]!;
    value += (byte & 0x7f) * 2 ** (7 * i);
    if (byte < 0x80) return [value, i + 1];
  }
  throw new Error('this is no lane');
}

function numberBytes(value: number): number[] {
  const out = [];
  while (value > 0x7f) {
    out.push((value & 0x7f) | 0x80);
    value = Math.floor(value / 128);
  }
  out.push(value);
  return out;
}

/** The bytes of a lane as far as this app has them, and the records in them. */
export class Lane {
  bytes = new Uint8Array(4096);
  /** So many bytes are here. */
  long = 0;
  /** The time of the last record. */
  at = 0;
  #read = 0;
  #readAt = 0;

  /** Takes a piece for this place. What is here already stays. False if something is missing in between. */
  take(place: number, piece: Uint8Array): boolean {
    if (place > this.long) return false;
    const fresh = piece.subarray(this.long - place);
    if (!fresh.length) return true;
    if (this.long + fresh.length > this.bytes.length) {
      const larger = new Uint8Array(Math.max(this.bytes.length * 2, this.long + fresh.length));
      larger.set(this.bytes.subarray(0, this.long));
      this.bytes = larger;
    }
    this.bytes.set(fresh, this.long);
    this.long += fresh.length;
    return true;
  }

  /** The records that are whole and have not been read yet. */
  *read(): Generator<Entry> {
    for (;;) {
      const head = numberAt(this.bytes, this.#read, this.long);
      if (!head) return;
      const from = this.#read + head[1];
      const end = from + head[0];
      if (end > this.long) return;
      const since = numberAt(this.bytes, from + 1, end);
      if (!since) throw new Error('this is no lane');
      this.#readAt += since[0];
      this.at = Math.max(this.at, this.#readAt);
      this.#read = end;
      yield { at: this.#readAt, kind: this.bytes[from]!, body: this.bytes.subarray(from + 1 + since[1], end) };
    }
  }

  /** Writes a record at the end. For whoever has the chalk, or the word, and has read everything before. */
  write(at: number, kind: number, body: ArrayLike<number>): void {
    const time = Math.max(this.at, Math.round(at));
    const since = numberBytes(time - this.at);
    const record = [...numberBytes(1 + since.length + body.length), kind, ...since];
    const piece = new Uint8Array(record.length + body.length);
    piece.set(record);
    piece.set(body, record.length);
    this.take(this.long, piece);
    this.at = time;
  }

  /** The next `read` begins at the first record again. */
  again(): void {
    this.#read = this.#readAt = 0;
  }

  /** The end of the last whole record that fits into so many bytes from this place on, or of the first one if it is larger. */
  fits(place: number, most: number): number {
    let end = place;
    while (end < this.long) {
      const head = numberAt(this.bytes, end, this.long);
      if (!head) break;
      const next = end + head[0] + head[1];
      if (next > this.long || (next - place > most && end > place)) break;
      end = next;
    }
    return end;
  }

  /** Forgets everything after this place. Returns false if the place is not between two records. */
  cut(place: number): boolean {
    let from = 0;
    let at = 0;
    while (from < place) {
      const head = numberAt(this.bytes, from, this.long);
      if (!head) return false;
      const since = numberAt(this.bytes, from + head[1] + 1, this.long);
      if (!since) return false;
      from += head[1] + head[0];
      at += since[0];
    }
    if (from !== place) return false;
    this.long = this.#read = place;
    this.at = this.#readAt = at;
    return true;
  }
}
