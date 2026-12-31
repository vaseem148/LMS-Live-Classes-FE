import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Kind, write } from '../src/board/ink';
import { BOARD, Lane, VOICE } from '../src/board/lane';
import { Lesson } from '../src/class/lesson';
import { Gate, Stamp } from '../src/sound/mic';
import { HOP, Stretch } from '../src/sound/stretch';
import { FRAME, MS, RATE, SOUND, Track } from '../src/sound/track';

/** A lane in which somebody speaks between these times, packet after packet. */
function speech(...parts: [from: number, to: number][]): Lane {
  const lane = new Lane();
  for (const [from, to] of parts) for (let at = from; at < to; at += FRAME) lane.write(at, SOUND, [200, 1, 2, 3]);
  return lane;
}
function chalk(...parts: [from: number, to: number][]): Lane {
  const lane = new Lane();
  for (const [from, to] of parts) {
    const start = { x: 1000, y: 1000, p: 0.8, t: from };
    lane.write(from, Kind.Down, write.down(start, 0, 60));
    lane.write(to, Kind.Move, write.move(start, [{ x: 9000, y: 1000, p: 0.8, t: to }]));
    lane.write(to, Kind.Up, []);
  }
  return lane;
}

describe('the tape', () => {
  it('finds the packet of every moment', () => {
    const track = new Track();
    expect(track.read(speech([1000, 1100], [2000, 2060]))).toBe(1000);
    expect(track.at).toEqual([1000, 1020, 1040, 1060, 1080, 2000, 2020, 2040]);
    expect([0, 1019, 1020, 1099, 1100, 2059, 2060].map((time) => track.find(time))).toEqual([0, 0, 1, 4, 5, 7, 8]);
    expect(track.sentence(2050)).toBe(2000);
    expect(track.sentence(1500)).toBe(1000);
  });

  it('decodes the packets in their order, and a few before them after a jump', () => {
    const track = new Track();
    track.read(speech([0, 1000]));
    const asked: Uint8Array[] = [];
    track.decoder = { decode: (packet) => (asked.push(packet), new Float32Array(FRAME * MS)) };
    track.sound(10);
    expect(asked).toHaveLength(7);
    track.sound(11);
    track.sound(11);
    expect(asked).toHaveLength(8);
  });
});

describe('the time of the voice', () => {
  const wave = (hertz: number) => ({
    read: (from: number, out: Float32Array) =>
      out.forEach((_, i) => (out[i] = Math.sin(((from + i) * hertz * 2 * Math.PI) / RATE))),
  });
  const run = (speed: number, hertz = 180) => {
    const stretch = new Stretch();
    stretch.jump(4800);
    const out = new Float32Array(HOP * 80);
    for (let i = 0; i < 80; i++) stretch.next(wave(hertz), speed, out.subarray(i * HOP, (i + 1) * HOP));
    return { out, place: stretch.place };
  };

  it('is the voice itself at its own speed', () => {
    const { out, place } = run(1);
    const same = new Float32Array(out.length);
    wave(180).read(4800, same);
    expect(place).toBe(4800 + out.length);
    for (let i = 100; i < out.length; i++) expect(Math.abs(out[i]! - same[i]!)).toBeLessThan(1e-3);
  });

  it.each([0.75, 1.25, 1.6, 2])('gets no higher or lower at %f', (speed) => {
    const { out, place } = run(speed);
    expect(place).toBeCloseTo(4800 + out.length * speed, 0);
    let ups = 0;
    for (let i = 1; i < out.length; i++) if (out[i - 1]! < 0 && out[i]! >= 0) ups++;
    expect((ups * RATE) / out.length).toBeGreaterThan(176);
    expect((ups * RATE) / out.length).toBeLessThan(184);
    // Where two pieces meet there is no hole.
    for (let i = HOP; i < out.length; i += HOP)
      expect(Math.max(...out.subarray(i - 150, i + 150).map(Math.abs))).toBeGreaterThan(0.8);
  });
});

describe('the clock', () => {
  let time = 0;
  beforeEach(() => {
    time = 50_000;
    vi.spyOn(performance, 'now').mockImplementation(() => time);
  });
  afterEach(() => void vi.restoreAllMocks());
  const lesson = (voice: Lane, board: Lane) => {
    const one = new Lesson();
    one.read(VOICE, voice);
    one.read(BOARD, board);
    return one;
  };
  const wait = (one: Lesson, ms: number, each = () => {}) => {
    for (let gone = 0; gone < ms; gone += 25) {
      time += 25;
      each();
      one.player.tick();
    }
  };

  it('plays a recording at the speed that is asked for', () => {
    const one = lesson(speech([500, 4000]), chalk([200, 900]));
    one.player.long = 9000;
    one.player.play(0);
    wait(one, 2000);
    expect(one.player.now()).toBeGreaterThan(1900);
    expect(one.player.now()).toBeLessThan(2010);
    one.player.speed = 2;
    wait(one, 1000);
    expect(one.player.now()).toBeGreaterThan(3700);
    const end = vi.fn();
    one.player.onEnd = end;
    wait(one, 4000);
    expect(end).toHaveBeenCalledOnce();
    expect(one.player.heard().at(-1)![1]).toBe(9);
  });

  it('leaves out the pauses, but not the chalk', () => {
    const one = lesson(speech([0, 1000], [21_000, 22_000]), chalk([9000, 13_000]));
    one.player.long = 22_000;
    one.player.brisk = true;
    one.player.play(0);
    wait(one, 1200);
    // The hand writes for four seconds, and that takes one.
    expect(one.player.now()).toBeGreaterThan(9000);
    wait(one, 700);
    expect(one.player.now()).toBeGreaterThan(11_000);
    expect(one.player.now()).toBeLessThan(13_100);
    wait(one, 1600);
    expect(one.player.now()).toBeGreaterThan(21_000);
  });

  it('catches up with a class that is on', () => {
    // Two minutes of class: sentences of four seconds, a second of chalk after each, and a second of nothing.
    const parts = Array.from({ length: 40 }, (_, i): [number, number] => [i * 6000, i * 6000 + 4000]);
    const one = lesson(speech(...parts), chalk(...parts.map(([, to]): [number, number] => [to, to + 1000])));
    const began = time - 120_000;
    one.player.edge = () => time - began;
    one.player.play(0);
    wait(one, 300);
    const promised = one.player.catchesUpIn();
    let took = 0;
    while (one.player.behind > 1500 && took < 200_000) {
      wait(one, 250);
      took += 250;
    }
    expect(took).toBeGreaterThan(100_000);
    expect(took).toBeLessThan(135_000);
    expect(Math.abs(took - promised)).toBeLessThan(promised * 0.18);
    // From now on it stays with the others.
    wait(one, 20_000);
    const behind = time - began - one.player.now();
    expect(behind).toBeGreaterThan(200);
    expect(behind).toBeLessThan(700);
  });

  it('goes back for what came too late', () => {
    const one = lesson(speech([0, 3000]), new Lane());
    const began = time;
    one.player.edge = () => time - began;
    one.player.play(0);
    wait(one, 5000);
    expect(one.player.now()).toBeGreaterThan(4000);
    const more = new Lane();
    more.write(3000, 0, []);
    for (let at = 3100; at < 5000; at += FRAME) more.write(at, SOUND, [200, 1, 2]);
    one.player.arrived(one.read(VOICE, more)!);
    wait(one, 150);
    expect(one.player.now()).toBeLessThan(3400);
    wait(one, 9000);
    expect(time - began - one.player.now()).toBeLessThan(900);
  });
});

describe('the microphone', () => {
  it('opens for speech and not for the fan', () => {
    const gate = new Gate();
    for (let i = 0; i < 200; i++) expect(gate.hears(48 + (i % 5))).toBe(false);
    expect(gate.hears(140)).toBe(true);
    for (let i = 0; i < 20; i++) expect(gate.hears(50)).toBe(true);
    for (let i = 0; i < 20; i++) gate.hears(50);
    expect(gate.hears(50)).toBe(false);
  });

  it('knows when a packet was spoken, however late it hears of it', () => {
    const stamp = new Stamp();
    const at = Array.from({ length: 200 }, (_, i) => stamp.at(1000 + i * FRAME, 7000 + i * FRAME + (i % 7 ? 9 : 0)));
    at.slice(1).forEach((time, i) => expect(time - at[i]!).toBe(FRAME));
    expect(at[0]).toBeGreaterThanOrEqual(6980);
    // After a pause of ten seconds it is still right.
    expect(Math.abs(stamp.at(1000 + 700 * FRAME, 7000 + 700 * FRAME) - (6980 + 700 * FRAME))).toBeLessThan(5);
  });
});
