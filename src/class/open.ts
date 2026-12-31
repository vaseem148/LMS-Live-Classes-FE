// The class that is on right now, for everybody who walks past. It runs by the clock of the school, so everybody sees the same.
import { onScopeDispose, reactive, ref, shallowRef } from 'vue';
import { GUEST, VOICE } from '../board/lane';
import { get, lane } from '../lib/api';
import type { Front, FrontClass } from '../lib/types';
import { Lesson } from './lesson';

const file = (name: string, which: string) => lane(`/api/front/${name}/${which}`);
/** The board of one of the prepared classes, with the captions. */
export const quiet = async (name: string) => Lesson.of([await file(name, 'board')]);
/** The voices are ten times as large as the board. */
export async function voices(lesson: Lesson, name: string): Promise<void> {
  const [voice, guest] = await Promise.all([file(name, 'voice'), file(name, 'guest')]);
  lesson.add(VOICE, voice);
  lesson.add(GUEST, guest);
}
async function script(name: string): Promise<Lesson> {
  return Lesson.of(await Promise.all(['board', 'voice', 'guest'].map((which) => file(name, which))));
}

export type Place = 'opening' | 'late' | 'there' | 'rest' | 'gone';

/** Nobody is as late as this by themselves. */
const LATE = 45;

export function useOpenClass(front: Front) {
  /** How many seconds after the class somebody comes in. */
  const late = ref(LATE);
  let chosen = false;
  const card = shallowRef<FrontClass | null>(null);
  const lesson = shallowRef(new Lesson());
  const place = ref<Place>('opening');
  const clock = reactive({ now: 0, edge: 0, long: 60_000, behind: 0, meets: 0, stamp: 0, took: 0 });
  const sound = ref(false);
  let skew = front.now - Date.now();
  let came = 0;
  let closed = false;
  const edge = () => Date.now() + skew - card.value!.began;

  /** Whoever comes in wants to have some of it before it is over. */
  function best(on: FrontClass[], now: number): FrontClass | undefined {
    const worth = (one: FrontClass) => Math.min(LATE * 1000, now - one.began) + Math.min(90_000, one.began + one.long - now);
    return on.filter((one) => one.began + one.long - now > 8000).toSorted((a, b) => worth(b) - worth(a))[0];
  }

  async function open(from: Front): Promise<void> {
    const next = best(from.on, Date.now() + skew);
    if (!next) return again();
    try {
      const whole = await script(next.script);
      if (closed) return whole.player.close();
      const heard = sound.value;
      lesson.value.player.close();
      [card.value, lesson.value] = [next, whole];
      whole.player.edge = edge;
      whole.player.long = clock.long = next.long;
      whole.player.onEnd = again;
      // Whoever has said nothing about it comes just so late that there is something left of the class afterwards.
      const [gone, left] = [edge() / 1000, (next.long - edge()) / 1000];
      const usual = chosen ? late.value : Math.max(0, Math.min(LATE, (left - 12) * 0.75));
      late.value = Math.floor(Math.min(usual, gone) / 5) * 5;
      come();
      if (heard) sound.value = await whole.player.sound(true);
    } catch {
      place.value = 'gone';
    }
  }
  /** Looks which class is on now, a little later. */
  function again(): void {
    setTimeout(() => {
      if (closed) return;
      get<Front>('/api/front').then(
        (found) => {
          skew = found.now - Date.now();
          void open(found);
        },
        () => (place.value = 'gone'),
      );
    }, 2500);
  }

  function come(): void {
    if (!card.value) return;
    const { player } = lesson.value;
    const now = edge();
    if (now >= card.value.long) return;
    player.edge = edge;
    came = performance.now();
    player.play(Math.max(0, now - Math.max(player.delay, late.value * 1000)));
    place.value = late.value ? 'late' : 'there';
    clock.took = 0;
    pulse();
  }
  /** Somebody wants to be so late. */
  function choose(seconds: number): void {
    [late.value, chosen] = [seconds, true];
    come();
  }
  function seek(at: number): void {
    lesson.value.player.seek(at);
    if (place.value === 'there') [place.value, came] = ['late', performance.now()];
    pulse();
  }
  async function hear(on: boolean): Promise<void> {
    sound.value = await lesson.value.player.sound(on);
  }

  function pulse(): void {
    if (!card.value) return;
    const { player } = lesson.value;
    if (player.edge && edge() >= card.value.long) player.edge = null;
    clock.now = player.now();
    clock.edge = Math.min(edge(), card.value.long);
    clock.behind = Math.max(0, clock.edge - clock.now);
    const wait = player.catchesUpIn();
    clock.meets = wait && Number.isFinite(wait) && wait < card.value.long - clock.edge ? Date.now() / 1000 + wait / 1000 : 0;
    if (!player.edge) place.value = 'rest';
    else if (place.value === 'late' && player.behind < 900 && performance.now() - came > 600) {
      place.value = 'there';
      clock.took = Math.round((performance.now() - came) / 1000);
    } else if (place.value === 'there' && player.behind > 4000) [place.value, came] = ['late', performance.now()];
    if (sound.value !== player.audible) sound.value = player.audible;
  }
  const timers = [setInterval(pulse, 200), setInterval(() => clock.stamp++, 1000)];
  onScopeDispose(() => {
    closed = true;
    timers.forEach(clearInterval);
    lesson.value.player.close();
  });

  void open(front);
  return { card, lesson, place, clock, sound, late, choose, seek, hear };
}
