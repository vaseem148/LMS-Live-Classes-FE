// The microphone. The voice goes out in packets of twenty milliseconds, and nothing goes out while nobody speaks.
import { FRAME, RATE } from './track.ts';

const SAMPLES = (RATE / 1000) * FRAME;
/** What was said just before it got loud enough belongs to it. */
const BEFORE = 4;
/** People breathe between two words. */
const HANG = 450 / FRAME;

export type Refusal = 'browser' | 'microphone';
export class NoVoice extends Error {
  readonly why: Refusal;
  constructor(why: Refusal) {
    super(why === 'browser' ? 'This browser cannot send a voice.' : 'The microphone was not allowed.');
    this.why = why;
  }
}

/** From 0 to 255, in decibels, the same measure as in the prepared classes. */
export function loudness(sound: Float32Array): number {
  let sum = 0;
  for (const value of sound) sum += value * value;
  const decibels = 20 * Math.log10(Math.sqrt(sum / sound.length) + 1e-6);
  return Math.max(0, Math.min(255, Math.round(((decibels + 60) / 60) * 255)));
}

/** Tells speech from the noise of the room, which it gets to know while nobody speaks. */
export class Gate {
  #floor = 40;
  #open = 0;
  hears(level: number): boolean {
    this.#floor += (level - this.#floor) * (level < this.#floor ? 0.2 : 0.004);
    if (level > this.#floor + 34 && level > 62) this.#open = HANG;
    else if (this.#open) this.#open--;
    return this.#open > 0;
  }
}

/** Says when a piece of sound was spoken, although the messages about it come irregularly. */
export class Stamp {
  #ahead = Infinity;
  #last = -Infinity;
  /** `sound` is the clock of the microphone at the end of the piece, `now` the time of the class when it was heard of. */
  at(sound: number, now: number): number {
    this.#ahead = Math.min(this.#ahead + 0.004, now - sound);
    const guess = sound + this.#ahead - FRAME;
    // Within a sentence one packet follows the other. After a pause the clocks may meet again.
    const next = this.#last + FRAME;
    return (this.#last = Math.abs(guess - next) < 90 ? next : Math.max(next, Math.round(guess)));
  }
}

export class Mic {
  level = 0;
  speaking = false;
  /** Switched off by hand. */
  off = false;
  readonly #context: AudioContext;
  readonly #stream: MediaStream;
  readonly #encoder: AudioEncoder;
  readonly #queue: { at: number; level: number }[] = [];
  readonly #before: Float32Array[] = [];
  readonly #gate = new Gate();
  readonly #stamp = new Stamp();
  readonly #now: () => number;

  private constructor(
    context: AudioContext,
    stream: MediaStream,
    now: () => number,
    out: (at: number, body: Uint8Array) => void,
  ) {
    this.#context = context;
    this.#stream = stream;
    this.#now = now;
    this.#encoder = new AudioEncoder({
      output: (chunk) => {
        const known = this.#queue.shift();
        if (!known) return;
        const body = new Uint8Array(1 + chunk.byteLength);
        body[0] = known.level;
        chunk.copyTo(body.subarray(1));
        out(known.at, body);
      },
      error: (error) => console.error('the voice is not sent', error),
    });
    const opus = { frameDuration: FRAME * 1000, application: 'voip', complexity: 8 };
    this.#encoder.configure({
      codec: 'opus',
      sampleRate: RATE,
      numberOfChannels: 1,
      bitrate: 24_000,
      opus,
    } as AudioEncoderConfig);
  }

  static async open(now: () => number, out: (at: number, body: Uint8Array) => void): Promise<Mic> {
    if (!('AudioEncoder' in globalThis) || !navigator.mediaDevices?.getUserMedia) throw new NoVoice('browser');
    const known = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 24_000 });
    if (!known.supported) throw new NoVoice('browser');
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    const stream = await navigator.mediaDevices.getUserMedia({ audio }).catch(() => {
      throw new NoVoice('microphone');
    });
    const context = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' });
    await context.audioWorklet.addModule(new URL('./ear.js', import.meta.url));
    const mic = new Mic(context, stream, now, out);
    const ear = new AudioWorkletNode(context, 'ear', { numberOfOutputs: 0 });
    ear.port.onmessage = ({ data }: MessageEvent<{ sound: Float32Array; at: number }>) => mic.#hear(data.sound, data.at * 1000);
    context.createMediaStreamSource(stream).connect(ear);
    await context.resume();
    return mic;
  }

  #hear(sound: Float32Array, ended: number): void {
    // A few pieces are still on their way when the microphone is switched off.
    if (this.#encoder.state === 'closed') return;
    const level = this.off ? 0 : loudness(sound);
    this.level += (level / 255 - this.level) * 0.35;
    const spoken = this.#gate.hears(level) && !this.off;
    if (!spoken) {
      this.speaking = false;
      this.#before.push(sound);
      if (this.#before.length > BEFORE) this.#before.shift();
      return;
    }
    if (!this.speaking) {
      this.speaking = true;
      this.#before.forEach((piece, i) => this.#send(piece, ended - (this.#before.length - i) * FRAME));
      this.#before.length = 0;
    }
    this.#send(sound, ended);
  }

  #send(sound: Float32Array, ended: number): void {
    const late = this.#context.currentTime * 1000 - ended;
    const at = this.#stamp.at(ended, this.#now() - Math.max(0, late));
    this.#queue.push({ at, level: loudness(sound) });
    const data = sound as Float32Array<ArrayBuffer>;
    const piece = {
      format: 'f32',
      sampleRate: RATE,
      numberOfFrames: SAMPLES,
      numberOfChannels: 1,
      timestamp: at * 1000,
      data,
    } as const;
    this.#encoder.encode(new AudioData(piece));
  }

  close(): void {
    this.#stream.getTracks().forEach((track) => track.stop());
    if (this.#encoder.state !== 'closed') this.#encoder.close();
    void this.#context.close();
  }
}
