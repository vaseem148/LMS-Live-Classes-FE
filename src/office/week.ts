// The geometry of a timetable: which hours are shown, and which classes have to share the width of a day.
import type { ClassCard, ClashPair } from '../lib/types';
import { count, hour, midnight } from '../lib/say';

/** A class is drawn at least as high as one of half an hour, so that its name can be read. */
const LEAST = 30;
/** A class that is moved snaps to the quarter of an hour. */
export const SNAP = 15;

export const minuteOf = (at: number) => {
  const time = new Date(at * 1000);
  return time.getHours() * 60 + time.getMinutes();
};
/** A minute of a day, also on the two days of the year that do not have twenty-four hours. */
export function moment(day: number, minute: number): number {
  const time = new Date(day * 1000);
  return new Date(time.getFullYear(), time.getMonth(), time.getDate(), 0, minute).getTime() / 1000;
}
export function dayAfter(day: number, days: number): number {
  const time = new Date(day * 1000);
  return new Date(time.getFullYear(), time.getMonth(), time.getDate() + days).getTime() / 1000;
}
const DAY = new Intl.DateTimeFormat('sv-SE');
/** 2026-12-30, by the clock of this computer. */
export const iso = (at: number) => DAY.format(at * 1000);
export const monday = (at: number) => dayAfter(midnight(at), -((new Date(at * 1000).getDay() + 6) % 7));

/** From the hour before the first class to the hour after the last one, but never less than ten hours. */
export function hours(classes: readonly ClassCard[]): { from: number; to: number } {
  if (!classes.length) return { from: 9, to: 21 };
  const starts = classes.map((one) => minuteOf(one.starts));
  let from = Math.max(0, Math.floor(Math.min(...starts) / 60) - 1);
  const to = Math.min(24, Math.ceil(Math.max(...classes.map((one, i) => starts[i]! + Math.max(LEAST, one.minutes))) / 60) + 1);
  from = Math.max(0, Math.min(from, to - 10));
  return { from, to: Math.min(24, Math.max(to, from + 10)) };
}

export interface Block {
  card: ClassCard;
  day: number;
  /** Minutes since midnight. */
  start: number;
  long: number;
  lane: number;
  lanes: number;
}
/** Classes at the same time stand next to each other. */
export function blocks(classes: readonly ClassCard[], first: number): Block[] {
  const all: Block[] = [];
  for (let day = 0; day < 7; day++) {
    const [from, to] = [dayAfter(first, day), dayAfter(first, day + 1)];
    const here = classes
      .filter((one) => one.starts >= from && one.starts < to)
      .sort((a, b) => a.starts - b.starts || a.id - b.id);
    let group: Block[] = [];
    let until = -1;
    const close = () => {
      const lanes = Math.max(0, ...group.map((one) => one.lane + 1));
      for (const one of group) one.lanes = lanes;
      all.push(...group);
      group = [];
    };
    for (const card of here) {
      const [start, long] = [minuteOf(card.starts), Math.max(LEAST, card.minutes)];
      if (start >= until) close();
      const busy = new Set(group.filter((one) => one.start + one.long > start).map((one) => one.lane));
      let lane = 0;
      while (busy.has(lane)) lane++;
      group.push({ card, day, start, long, lane, lanes: 1 });
      until = Math.max(until, start + long);
    }
    close();
  }
  return all;
}

/** For every class that cannot be held as it stands, the reasons. */
export function reasons(clashes: readonly ClashPair[]): Map<number, string[]> {
  const all = new Map<number, string[]>();
  const add = (id: number, why: string) => all.set(id, [...(all.get(id) ?? []), why]);
  for (const { one, other } of clashes) {
    if (!one) continue;
    const who =
      other.what === 'teacher'
        ? `${other.teacher} also gives`
        : `${count(other.count, 'learner')} ${other.count === 1 ? 'has' : 'have'}`;
    add(one.class, `${who} “${other.title}” at ${hour(other.starts)}`);
    add(other.class, `${who} “${one.title}” at ${hour(one.starts)}`);
  }
  return all;
}
