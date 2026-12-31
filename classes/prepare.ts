// Makes the prepared classes: node classes/prepare.ts [slug …]
//
// The sentences are spoken by classes/speak.py, on this computer. The drawings get their times from the words, and everything
// is written into the same lanes that a teacher at the board leaves behind. Opus comes from the browser.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';
import { launch } from '../scripts/browser.mjs';
import * as hand from '../src/board/hand.ts';
import { Kind, write, type Point } from '../src/board/ink.ts';
import { Lane } from '../src/board/lane.ts';
import type { Drawing, Prepared } from './desk.ts';

const HERE = new URL('.', import.meta.url);
const CACHE = new URL('../.cache/classes/', HERE);
const DATA = new URL(process.env.DATA ?? '../../sabbura-api/data/', HERE);
const PYTHON = process.env.PYTHON ?? 'python';
const MODELS = process.env.MODELS ?? 'models';

const RATE = 48_000;
const FRAME = RATE / 50;
/** The voices of the learners, two high ones and two low ones. */
const LEARNERS = [2, 3, 8, 5];
/** What a learner says who gets the word in a class that nobody has prepared. */
const CLIPS = [
  'I have a question. Could you say the last part once more, please?',
  'Sorry, I did not get that. Is it always like this, or only in this example?',
  'Could you draw it once more, please, a little bigger?',
  'What was the word at the top? I could not read it.',
];

const path = (url: URL) => decodeURIComponent(url.pathname).replace(/^\/([A-Z]:)/, '$1');
const spoken = (text: string) => text.replace(/\{([^|]*)\|[^}]*\}/g, '$1');
const written = (text: string) => text.replace(/\{[^|]*\|([^}]*)\}/g, '$1');
const plain = (text: string) => text.replaceAll('|', '');
const key = (text: string, voice: number) => createHash('sha256').update(`${voice} ${text}`).digest('hex').slice(0, 16);

interface Sound {
  sound: Float32Array;
  words: [word: string, start: number][];
}
function read(text: string, voice: number): Sound {
  const name = key(text, voice);
  const wav = readFileSync(new URL(`${name}.wav`, CACHE));
  const data = wav.indexOf('data', 12, 'latin1') + 8;
  const count = (wav.length - data) >> 1;
  const sound = Float32Array.from({ length: Math.ceil(count / FRAME) * FRAME }, (_, i) =>
    i < count ? wav.readInt16LE(data + i * 2) / 32768 : 0,
  );
  return { sound, words: JSON.parse(readFileSync(new URL(`${name}.json`, CACHE), 'utf8')).words };
}

/** Two strings next to each other that are nearly in tune, as on an oud. */
function pluck(hertz: number, ms: number): Float32Array {
  const random = hand.dice(Math.round(hertz));
  const out = new Float32Array(Math.ceil((ms / 20) * 1) * FRAME);
  for (const [tune, much] of [
    [1, 0.6],
    [1.0011, 0.5],
  ] as const) {
    const exact = RATE / (hertz * tune) - 0.5;
    const size = Math.floor(exact);
    const part = exact - size;
    let soft = 0;
    const loop = Float32Array.from({ length: size + 2 }, () => (soft = soft * 0.55 + (random() * 2 - 1) * 0.45));
    let last = 0;
    for (let i = 0; i < out.length; i++) {
      const place = i % size;
      const next = loop[(place + 1) % size]!;
      const value = loop[place]!;
      const mixed = (value * (1 - part) + next * part + last) / 2;
      last = value;
      loop[place] = mixed * 0.9985;
      out[i]! += value * much;
    }
  }
  const end = RATE * 0.12;
  return out.map((value, i) => Math.tanh(value * 1.5) * 0.42 * Math.min(1, i / 60) * Math.min(1, (out.length - i) / end));
}

interface Entry {
  at: number;
  kind: number;
  body: ArrayLike<number>;
}
interface Clip {
  at: number;
  sound: Float32Array;
}

/** Puts the times to everything. Milliseconds of the class. */
function arrange(lesson: Prepared) {
  const random = hand.dice(lesson.slug.length * 7919);
  const entries: Entry[] = [];
  const cues: { at: number; [what: string]: unknown }[] = [];
  const clips: Record<'voice' | 'guest', Clip[]> = { voice: [], guest: [] };
  let now = 0;
  let free = 0;
  let last: [number, number] = [8000, 9000];

  /** How long the hand needs: the lines, and the way from one to the next. */
  const timing = (drawing: Drawing) => {
    let from = last;
    return drawing.marks.map((mark) => {
      const [start, end] = [mark.path[0]!, mark.path.at(-1)!];
      const lift = 45 + Math.min(420, Math.hypot(start[0] - from[0], start[1] - from[1]) / 14);
      from = end;
      return { lift, long: Math.max(50, hand.lengthOf(mark.path) / drawing.speed) };
    });
  };
  const draw = (drawing: Drawing, from: number, room: number) => {
    const times = timing(drawing);
    const natural = times.reduce((sum, { lift, long }) => sum + lift + long, 0);
    const pace = Math.min(1, Math.max(0.55, room / natural));
    let at = Math.max(from, free);
    drawing.marks.forEach((mark, i) => {
      at += times[i]!.lift * pace;
      const points = hand.timed(mark.path, at, times[i]!.long * pace, random, mark.press);
      const first = points[0]!;
      const down = mark.sponge ? write.sponge(first, mark.width) : write.down(first, mark.colour, mark.width);
      entries.push({ at: first.t, kind: mark.sponge ? Kind.Sponge : Kind.Down, body: down });
      let [before, part]: [Point, Point[]] = [first, []];
      for (const point of points.slice(1)) {
        part.push(point);
        if (point.t - before.t < 40 && point !== points.at(-1)) continue;
        entries.push({ at: point.t, kind: Kind.Move, body: write.move(before, part) });
        [before, part] = [point, []];
      }
      at = points.at(-1)!.t;
      entries.push({ at, kind: Kind.Up, body: [] });
    });
    last = drawing.marks.at(-1)!.path.at(-1)!;
    free = at + 60;
  };
  const caption = (text: string, at: number, long: number) => {
    // A long sentence is shown in two parts.
    const words = text.split(' ');
    const middle = text.length > 84 ? Math.ceil(words.length / 2) : 0;
    const comma = middle
      ? words.findIndex((word, i) => i > words.length * 0.3 && i < words.length * 0.7 && /[,.?!]$/.test(word)) + 1
      : 0;
    const cut = comma || middle;
    const share = words.slice(0, cut).join(' ').length / text.length;
    if (cut) entries.push({ at, kind: Kind.Words, body: write.words(long * share, words.slice(0, cut).join(' ')) });
    entries.push({ at: at + long * share, kind: Kind.Words, body: write.words(long * (1 - share), words.slice(cut).join(' ')) });
  };

  for (const step of lesson.steps) {
    switch (step.do) {
      case 'say': {
        const { sound, words } = read(plain(spoken(step.text)), lesson.voice);
        now = Math.max(now, free - 700);
        const long = (sound.length / RATE) * 1000;
        clips.voice.push({ at: now, sound });
        caption(plain(written(step.text)), now, long);
        // Where in the sound the strokes of the text are: after as many words, or after the same share of the letters.
        const parts = spoken(step.text).split('|');
        const all = plain(spoken(step.text));
        const count = all.split(/\s+/).length;
        const spots = step.drawings.map((_, i) => {
          const before = parts.slice(0, i + 1).join('');
          const n = before.trim().split(/\s+/).length;
          if (before.length >= all.length - 1) return long;
          return Math.abs(words.length - count) <= 1 && words[n] ? words[n][1] * 1000 : (before.length / all.length) * long;
        });
        step.drawings.forEach((drawing, i) => {
          const natural = timing(drawing).reduce((sum, { lift, long }) => sum + lift + long, 0);
          const earliest = i ? spots[i - 1]! + 150 : 0;
          const start = now + Math.max(earliest, spots[i]! - Math.min(natural * 0.7, 2800));
          const until = i + 1 < spots.length ? now + spots[i + 1]! + 300 : now + long + 900;
          draw(drawing, start, until - Math.max(start, free));
        });
        now += long + step.pause;
        break;
      }
      case 'draw':
        draw(step.drawing, now, Infinity);
        now = free;
        break;
      case 'wait':
        now = Math.max(now, free) + step.ms;
        break;
      case 'page':
        now = Math.max(now, free);
        entries.push({ at: now, kind: Kind.Page, body: write.page(step.to) });
        break;
      case 'cue':
        now = Math.max(now, free);
        cues.push({ at: Math.round(now), ...step.what });
        break;
      case 'pluck':
        now = Math.max(now, free);
        clips.voice.push({ at: now, sound: pluck(step.hertz, Math.max(step.ms, 900)) });
        now += step.ms;
        break;
      case 'ask': {
        now = Math.max(now, free) + 500;
        const { sound } = read(step.text, LEARNERS[step.voice]!);
        const long = (sound.length / RATE) * 1000;
        clips.guest.push({ at: now, sound });
        caption(step.text, now, long);
        cues.push({ at: Math.round(now - 4200), speaks: { voice: step.voice, hand: 3500, long: Math.round(long) + 1100 } });
        now += long + 750;
        break;
      }
    }
  }
  entries.sort((a, b) => a.at - b.at);
  cues.sort((a, b) => a.at - b.at);
  return { entries, cues, clips, long: Math.round(Math.max(now, free)) };
}

/** An Opus encoder that lives in a page of the browser. */
async function encoder() {
  // A browser encodes only for pages that come from somewhere.
  const server = createServer((_, answer) =>
    answer.setHeader('content-type', 'text/html').end('<!doctype html><title>Opus</title>'),
  );
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const browser = await launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
  await page.evaluate((rate) => {
    const w = window as unknown as Record<string, unknown>;
    w.sent = [] as string[];
    w.at = 0;
    const text = (bytes: Uint8Array) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
    const encoder = new AudioEncoder({
      output(chunk) {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        (w.sent as string[]).push(text(bytes));
      },
      error: (error) => (w.broken = String(error)),
    });
    const opus = { frameDuration: 20_000, application: 'audio', complexity: 10 };
    encoder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 24_000, opus } as AudioEncoderConfig);
    w.encode = async (sound: string) => {
      const bytes = Uint8Array.from(atob(sound), (c) => c.charCodeAt(0));
      const data = new Int16Array(bytes.buffer);
      w.sent = [];
      encoder.encode(
        new AudioData({
          format: 's16',
          sampleRate: rate,
          numberOfFrames: data.length,
          numberOfChannels: 1,
          timestamp: w.at as number,
          data,
        }),
      );
      w.at = (w.at as number) + Math.round((data.length / rate) * 1e6);
      await encoder.flush();
      if (w.broken) throw new Error(String(w.broken));
      return w.sent;
    };
  }, RATE);
  return {
    async encode(sound: Float32Array): Promise<Buffer[]> {
      const data = Buffer.alloc(sound.length * 2);
      sound.forEach((value, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), i * 2));
      const packets = await page.evaluate(
        (text) => (window as unknown as { encode(text: string): Promise<string[]> }).encode(text),
        data.toString('base64'),
      );
      return packets.map((packet) => Buffer.from(packet, 'base64'));
    },
    async close() {
      await browser.close();
      server.close();
    },
  };
}
type Encoder = Awaited<ReturnType<typeof encoder>>;

/** How loud a piece of sound is: 0 is silence, 255 as loud as it gets. */
const loud = (sound: Float32Array) => {
  const power = Math.sqrt(sound.reduce((sum, value) => sum + value * value, 0) / sound.length);
  return Math.max(0, Math.min(255, Math.round(((20 * Math.log10(power + 1e-6) + 60) / 60) * 255)));
};

async function speech(clips: Clip[], opus: Encoder): Promise<Lane> {
  const lane = new Lane();
  let from = 0;
  for (const { at, sound } of clips) {
    const start = Math.max(from, Math.round(at));
    const packets = await opus.encode(sound);
    packets.slice(0, sound.length / FRAME).forEach((packet, i) => {
      const level = loud(sound.subarray(i * FRAME, (i + 1) * FRAME));
      lane.write(start + i * 20, 1, [level, ...packet]);
      from = start + i * 20 + 20;
    });
  }
  return lane;
}
const bytes = (lane: Lane) => lane.bytes.subarray(0, lane.long);

const wanted = process.argv.slice(2);
const slugs = wanted.length ? wanted : ['moon', 'fuse', 'star', 'string'];
const lessons = await Promise.all(slugs.map(async (slug) => (await import(`./${slug}.ts`)).default as Prepared));

mkdirSync(CACHE, { recursive: true });
const speak = async (name: string, list: { text: string; voice: number }[]) => {
  const all = list.map(({ text, voice }) => ({ key: key(text, voice), text, voice, speed: 0.98 }));
  const file = new URL(`${name}.json`, CACHE);
  writeFileSync(file, JSON.stringify(all));
  await promisify(execFile)(PYTHON, [path(new URL('speak.py', HERE)), MODELS, path(file), path(CACHE)], { maxBuffer: 1 << 26 });
};
await speak(
  'clips',
  CLIPS.map((text, i) => ({ text, voice: LEARNERS[i]! })),
);
await Promise.all(
  lessons.map((lesson) =>
    speak(
      `${lesson.slug}-list`,
      lesson.steps.flatMap((step) => {
        if (step.do === 'say') return [{ text: plain(spoken(step.text)), voice: lesson.voice }];
        return step.do === 'ask' ? [{ text: step.text, voice: LEARNERS[step.voice]! }] : [];
      }),
    ),
  ),
);

const opus = await encoder();
for (const [i, text] of CLIPS.entries()) {
  const lane = await speech([{ at: 0, sound: read(text, LEARNERS[i]!).sound }], opus);
  mkdirSync(new URL('voices/', DATA), { recursive: true });
  writeFileSync(new URL(`voices/${i}`, DATA), bytes(lane));
}
for (const lesson of lessons) {
  const { entries, cues, clips, long } = arrange(lesson);
  const board = new Lane();
  for (const { at, kind, body } of entries) board.write(at, kind, body);
  const [voice, guest] = [await speech(clips.voice, opus), await speech(clips.guest, opus)];
  const folder = new URL(`classes/${lesson.slug}/`, DATA);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('board', folder), bytes(board));
  writeFileSync(new URL('voice', folder), bytes(voice));
  writeFileSync(new URL('guest', folder), bytes(guest));
  writeFileSync(new URL('about.json', folder), `${JSON.stringify({ title: lesson.title, long, cues }, null, 1)}\n`);
  const talk = clips.voice.reduce((sum, clip) => sum + clip.sound.length / RATE, 0);
  const size = [board, voice, guest].map((lane) => `${Math.round(lane.long / 1024)} KB`).join(', ');
  console.log(`${lesson.slug}: ${(long / 1000).toFixed(0)} s, ${talk.toFixed(0)} s of it spoken; board, voice, guest ${size}`);
  if (long < 180_000 || long > 360_000) console.warn(`  a prepared class takes between 180 and 360 s`);
}
await opus.close();
