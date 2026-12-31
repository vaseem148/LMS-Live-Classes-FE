// A question while a teacher is writing it. What was typed for one kind stays there when another kind is chosen.
import type { Given, Kind, Question, Verdict, What } from '../lib/types';

export const KINDS: Record<Kind, string> = {
  one: 'One answer',
  many: 'Several answers',
  number: 'A number',
  word: 'A word',
  order: 'An order',
  pairs: 'Pairs',
  place: 'A place on the chart',
};

export interface Draft {
  kind: Kind;
  text: string;
  why: string;
  options: string[];
  /** Which of the options are right. */
  right: number[];
  number: string;
  within: string;
  unit: string;
  words: string[];
  items: string[];
  left: string[];
  match: string[];
  at: [x: number, y: number] | null;
  wide: number;
}

export function draft(what?: What): Draft {
  const is = (kind: Kind) => what?.kind === kind;
  const strings = (value: unknown) => [...(value as string[])];
  const options = is('one') || is('many');
  return {
    kind: what?.kind ?? 'one',
    text: what?.text ?? '',
    why: what?.why ?? '',
    options: options ? strings(what!.options) : ['', '', '', ''],
    right: is('many') ? [...(what!.right as number[])] : is('one') ? [what!.right as number] : [],
    number: is('number') ? String(what!.right) : '',
    within: is('number') ? String(what!.within) : '0',
    unit: is('number') ? String(what!.unit) : '',
    words: is('word') ? strings(what!.right) : [''],
    items: is('order') ? strings(what!.items) : ['', '', ''],
    left: is('pairs') ? strings(what!.left) : ['', '', ''],
    match: is('pairs') ? strings(what!.right) : ['', '', ''],
    at: is('place') ? [what!.x as number, what!.y as number] : null,
    wide: is('place') ? (what!.within as number) : 7,
  };
}

const filled = (list: string[]) => list.map((one) => one.trim()).filter(Boolean);
/** With a comma or a point, with the unit behind it, in Arabic digits. */
export function number(text: string): number | null {
  const plain = [...text.trim()]
    .map((c) =>
      c >= '٠' && c <= '٩' ? String(c.charCodeAt(0) - 1632) : c === '٫' || c === ',' ? '.' : c === '−' || c === '–' ? '-' : c,
    )
    .join('');
  const digits = /^[\d.+-]*/.exec(plain)![0];
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(digits) ? Number(digits) : null;
}
const letters = (word: string) => [
  ...word
    .replace(/[^\p{Alphabetic}\p{N}\s]/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' '),
];
/** Whether two words differ by one letter at most: one too many, one missing, another one, or two that changed places. */
function nearly(a: string[], b: string[]): boolean {
  const [long, short] = a.length >= b.length ? [a, b] : [b, a];
  let head = 0;
  while (head < short.length && long[head] === short[head]) head++;
  const [l, s] = [long.slice(head), short.slice(head)];
  const same = (x: string[], y: string[]) => x.join('') === y.join('');
  if (long.length - short.length > 1) return false;
  if (l.length > s.length) return same(l.slice(1), s);
  return (
    !l.length || same(l.slice(1), s.slice(1)) || (l.length > 1 && l[0] === s[1] && l[1] === s[0] && same(l.slice(2), s.slice(2)))
  );
}
/** A slip of the finger is no mistake. */
export function sameWord(said: string, wanted: string): boolean {
  const [a, b] = [letters(said), letters(wanted)];
  return a.length > 0 && (a.join('') === b.join('') || (b.length >= 5 && nearly(a, b)));
}
/** The options without the empty ones, and the places of the right ones among them. */
function kept({ options, right }: Draft): { options: string[]; right: number[] } {
  const all = options.map((text, i) => ({ text: text.trim(), good: right.includes(i) })).filter((one) => one.text);
  return { options: all.map((one) => one.text), right: all.flatMap((one, i) => (one.good ? [i] : [])) };
}
const pairs = ({ left, match }: Draft) =>
  left.map((one, i) => [one.trim(), (match[i] ?? '').trim()] as const).filter(([a, b]) => a || b);

/** As the server keeps it. */
export function written(from: Draft, chart: string): What {
  const both = { kind: from.kind, text: from.text.trim(), why: from.why.trim() };
  switch (from.kind) {
    case 'one':
      return { ...both, options: kept(from).options, right: kept(from).right[0] ?? 0 };
    case 'many':
      return { ...both, ...kept(from) };
    case 'number':
      return { ...both, right: number(from.number) ?? 0, within: Math.abs(number(from.within) ?? 0), unit: from.unit.trim() };
    case 'word':
      return { ...both, right: filled(from.words) };
    case 'order':
      return { ...both, items: filled(from.items) };
    case 'pairs':
      return { ...both, left: pairs(from).map(([a]) => a), right: pairs(from).map(([, b]) => b) };
    case 'place':
      return { ...both, chart, x: from.at?.[0] ?? 0, y: from.at?.[1] ?? 0, within: from.wide };
  }
}

/** What is still missing, in words. */
export function lacks(from: Draft): string {
  const { kind } = from;
  if (!from.text.trim()) return 'The question itself is missing.';
  if (kind === 'one' || kind === 'many') {
    const { options, right } = kept(from);
    if (options.length < 2) return 'It needs at least two answers.';
    if (!right.length) return kind === 'one' ? 'Mark the answer that is right.' : 'Mark the answers that are right.';
  }
  if (kind === 'number' && number(from.number) === null) return 'The number is missing.';
  if (kind === 'word' && !filled(from.words).length) return 'The word is missing.';
  if (kind === 'order' && filled(from.items).length < 2) return 'An order needs at least two rows.';
  if (kind === 'pairs' && (pairs(from).length < 2 || pairs(from).some(([a, b]) => !a || !b)))
    return 'It needs at least two pairs, with both sides.';
  if (kind === 'place' && !from.at) return 'Touch the chart where the right place is.';
  return '';
}

// ---- trying it out ------------------------------------------------------------------------------------------------------------------------

// The options are shown one step further on, because in the right order there would be nothing to do.
const turned = <T>(list: T[]): T[] => [...list.slice(1), ...list.slice(0, 1)];
const place = (item: number, count: number) => (item - 1 + count) % count;

/** As learners see it. */
export function shown(from: Draft, chart: string): Question {
  const { kind } = from;
  const both = { id: 0, kind, text: from.text.trim() || 'The question' };
  if (kind === 'one' || kind === 'many') return { ...both, options: turned(kept(from).options) };
  if (kind === 'order') return { ...both, options: turned(filled(from.items)) };
  if (kind === 'pairs') return { ...both, left: pairs(from).map(([a]) => a), options: turned(pairs(from).map(([, b]) => b)) };
  if (kind === 'place') return { ...both, chart };
  return kind === 'number' ? { ...both, unit: from.unit.trim() } : both;
}

/** What an answer would be worth. In lessons and tests only the server says that. */
export function mark(from: Draft, given: Given): Verdict {
  const say = (right: Given, points: number): Verdict => ({ right, points, why: from.why.trim() });
  const pick = given.pick ?? [];
  switch (from.kind) {
    case 'one':
    case 'many': {
      const { options, right } = kept(from);
      const wanted = right.map((one) => place(one, options.length));
      const hits = pick.filter((one) => wanted.includes(one)).length;
      return say({ pick: wanted }, Math.max(0, (2 * hits - pick.length) / wanted.length));
    }
    case 'order':
    case 'pairs': {
      const count = from.kind === 'order' ? filled(from.items).length : pairs(from).length;
      const wanted = Array.from({ length: count }, (_, i) => place(i, count));
      if (pick.length !== count) return say({ pick: wanted }, 0);
      const items = pick.map((one) => (one + 1) % count);
      const good =
        from.kind === 'pairs'
          ? items.filter((item, i) => item === i).length / count
          : items.filter((item, i) => item + 1 === items[i + 1]).length / (count - 1);
      return say({ pick: wanted }, good);
    }
    case 'number': {
      const [right, said] = [number(from.number)!, number(given.text ?? '')];
      return say(
        { text: String(right) },
        Number(said !== null && Math.abs(said - right) <= Math.abs(number(from.within) ?? 0) + 1e-9),
      );
    }
    case 'word': {
      const words = filled(from.words);
      return say({ text: words[0] }, Number(words.some((word) => sameWord(given.text ?? '', word))));
    }
    case 'place': {
      const [[x, y], [gx, gy]] = [from.at!, given.at ?? [-99, -99]];
      return say({ at: [x, y] }, Number(Math.hypot(gx - x, gy - y) <= from.wide));
    }
  }
}

/** The right answer in one line, for lists. */
export function solution(what: What): string {
  const { kind, right, items, left } = what;
  if (kind === 'number')
    return `${right as number} ${what.unit as string}${what.within ? `, give or take ${what.within as number}` : ''}`;
  if (kind === 'word') return (right as string[]).join(', or ');
  if (kind === 'order') return (items as string[]).join(', then ');
  if (kind === 'pairs') return (left as string[]).map((one, i) => `${one} – ${(right as string[])[i]}`).join('; ');
  return '';
}
