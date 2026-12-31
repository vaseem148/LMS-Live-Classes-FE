// The packets of a lane in which somebody speaks, and the sound that is in them.
import type { Lane } from '../board/lane.ts';

export const RATE = 48_000;
/** Samples in a millisecond. */
export const MS = RATE / 1000;
/** A packet has so many milliseconds. */
export const FRAME = 20;
const SAMPLES = FRAME * MS;
/** The only kind of record: how loud it is, and the packet. */
export const SOUND = 1;
/** After a jump the decoder needs a few packets before it knows the voice again. */
const BEFORE = 6;
const KEPT = 600;
const SILENCE = new Float32Array(SAMPLES);

/** Anything that can turn packets into sound, one after the other. */
export interface Decoder {
  decode(packet: Uint8Array): Float32Array;
}

/** The decoder itself is a small program that is loaded with the first sound. */
export async function opus(): Promise<Decoder> {
  const { OpusDecoder } = await import('opus-decoder');
  const decoder = new OpusDecoder({ channels: 1, streamCount: 1, coupledStreamCount: 0, channelMappingTable: [0] });
  await decoder.ready;
  return { decode: (packet) => decoder.decodeFrame(packet).channelData[0] ?? SILENCE };
}

export class Track {
  /** When each packet begins, in milliseconds of the class. */
  at: number[] = [];
  level: number[] = [];
  decoder: Decoder | null = null;
  #packets: Uint8Array[] = [];
  #sounds = new Map<number, Float32Array>();
  #last = -2;

  /** Takes what is new in the lane, and returns when the first new packet begins. */
  read(lane: Lane): number | null {
    let first: number | null = null;
    for (const { at, kind, body } of lane.read()) {
      if (kind !== SOUND || body.length < 2) continue;
      this.at.push(at);
      this.level.push(body[0]!);
      this.#packets.push(body.subarray(1));
      first ??= at;
    }
    return first;
  }

  forget(): void {
    [this.at, this.level, this.#packets, this.#last] = [[], [], [], -2];
    this.#sounds.clear();
  }

  /** The first packet that is not over yet at this time. */
  find(time: number): number {
    let [low, high] = [0, this.at.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.at[middle]! + FRAME <= time) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** How loud it is at this time, from 0 to 1. */
  loud(time: number): number {
    const i = this.find(time);
    return i < this.at.length && this.at[i]! <= time ? this.level[i]! / 255 : 0;
  }

  sound(i: number): Float32Array {
    const kept = this.#sounds.get(i);
    if (kept) return kept;
    if (!this.decoder) return SILENCE;
    if (i !== this.#last + 1) for (let j = Math.max(0, i - BEFORE); j < i; j++) this.decoder.decode(this.#packets[j]!);
    const sound = this.decoder.decode(this.#packets[i]!);
    this.#last = i;
    this.#sounds.set(i, sound);
    if (this.#sounds.size > KEPT) this.#sounds.delete(this.#sounds.keys().next().value!);
    return sound;
  }

  /** The start of the sentence in which this moment lies, or of the one just before it. */
  sentence(time: number, pause = 320): number {
    let i = Math.min(this.find(time), this.at.length - 1);
    if (i < 0) return time;
    if (this.at[i]! > time && i > 0) i--;
    // Nobody has spoken for a while.
    if (time - this.at[i]! > 4000) return time;
    // Some people never stop. Then it is the longest breath of the last seconds.
    let [best, longest] = [i, 0];
    for (; i > 0; i--) {
      const breath = this.at[i]! - this.at[i - 1]! - FRAME;
      if (breath >= pause) return Math.min(time, this.at[i]!);
      if (time - this.at[i]! > 12_000) return this.at[best]!;
      if (breath > longest) [best, longest] = [i, breath];
    }
    return Math.min(time, this.at[0]!);
  }
}

/** Several voices on one tape. It can be read from any place, forwards and backwards. */
export class Tape {
  readonly tracks: readonly Track[];
  /** Who speaks into the microphone of this computer does not want to hear it again. */
  readonly muted = new Set<Track>();

  constructor(...tracks: Track[]) {
    this.tracks = tracks;
  }

  voiced(from: number, to: number): boolean {
    return this.tracks.some((track) => {
      const i = track.find(from);
      return !this.muted.has(track) && i < track.at.length && track.at[i]! < to;
    });
  }

  /** When the next sound begins, as far as it is known. */
  next(time: number): number | null {
    let best: number | null = null;
    for (const track of this.tracks) {
      const at = track.at[track.find(time)];
      if (at !== undefined && !this.muted.has(track)) best = Math.min(best ?? Infinity, Math.max(at, time));
    }
    return best;
  }

  /** Milliseconds of sound between two times. */
  spoken(from: number, to: number): number {
    return this.tracks.reduce((sum, track) => sum + (this.muted.has(track) ? 0 : (track.find(to) - track.find(from)) * FRAME), 0);
  }

  /** How often nobody says anything for so long. */
  pauses(from: number, to: number, long: number): number {
    const { at } = this.tracks[0]!;
    const end = this.tracks[0]!.find(to);
    let count = 0;
    for (let i = this.tracks[0]!.find(from) + 1; i < end; i++) if (at[i]! - at[i - 1]! - FRAME > long) count++;
    return count;
  }

  /** Fills `out` with the sound from this sample of the class on. */
  read(from: number, out: Float32Array): void {
    out.fill(0);
    const to = from + out.length;
    for (const track of this.tracks) {
      if (this.muted.has(track)) continue;
      for (let i = track.find(from / MS); i < track.at.length; i++) {
        const start = track.at[i]! * MS;
        if (start >= to) break;
        const sound = track.sound(i);
        const [a, b] = [Math.max(from, start), Math.min(to, start + sound.length)];
        for (let n = a; n < b; n++) out[n - from]! += sound[n - start]!;
      }
    }
  }
}
