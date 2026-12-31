// Times and numbers as people say them.
import type { Clash } from './types';

const HOUR = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const FULL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export const DAY_LONG = 86_400;

/** All of them take seconds since 1970. */
export const hour = (at: number) => HOUR.format(at * 1000);
export const date = (at: number) => FULL.format(at * 1000);
export const shortDate = (at: number) => SHORT.format(at * 1000);

export function midnight(at: number): number {
  const day = new Date(at * 1000);
  day.setHours(0, 0, 0, 0);
  return day.getTime() / 1000;
}
/** Whole days between the days of two moments. */
export const daysTo = (at: number, now = Date.now() / 1000) => Math.round((midnight(at) - midnight(now)) / DAY_LONG);

export function day(at: number, now = Date.now() / 1000): string {
  const days = daysTo(at, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return DAY.format(at * 1000);
  if (days < 0 && days > -7) return `Last ${DAY.format(at * 1000)}`;
  return DATE.format(at * 1000);
}
export const when = (at: number, now?: number) => `${day(at, now)}, ${hour(at)}`;
/** The same in the middle of a sentence. */
export function atTime(at: number, now?: number): string {
  const days = daysTo(at, now);
  return `${days === 0 ? '' : days === 1 ? 'tomorrow ' : `on ${day(at, now)} `}at ${hour(at)}`;
}

export function ago(at: number | null, now = Date.now() / 1000): string {
  if (!at) return 'never';
  const gone = now - at;
  if (gone < 90) return 'just now';
  if (gone < 3600) return `${Math.round(gone / 60)} min ago`;
  if (gone < DAY_LONG && daysTo(at, now) === 0) return `${Math.round(gone / 3600)} h ago`;
  const days = -daysTo(at, now);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** A place in a class: 4:07. Takes milliseconds. */
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
export const percent = (part: number) => `${Math.round(part * 100)}%`;

/** Something to do, and how long it takes. */
export const minutes = (seconds: number) =>
  seconds < 60 ? 'less than a minute' : `about ${count(Math.round(seconds / 60), 'minute')}`;

export function hello(name: string, at: number): string {
  const h = new Date(at * 1000).getHours();
  const first = name.split(' ')[0];
  if (h < 5) return `Still awake, ${first}?`;
  return `Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}, ${first}`;
}
export function list(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
export const letter = (n: number) => String.fromCharCode(65 + n);

/** What speaks against a class at some time. */
export const clash = (one: Clash) =>
  one.what === 'teacher'
    ? `${one.teacher ?? 'The teacher'} gives “${one.title}” at ${hour(one.starts)}.`
    : `${count(one.count, 'learner')} ${one.count === 1 ? 'has' : 'have'} “${one.title}” at ${hour(one.starts)}.`;
