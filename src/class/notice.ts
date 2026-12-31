// What stands on the board before a class: what it is about, when it begins and who gives it, next to the chart of the course.
import { dice, text, width, wobble, type HandName } from '../board/hand.ts';
import { HIGH, Kind, WIDE, write } from '../board/ink.ts';
import { draw, type Drawn } from '../board/writes.ts';
import { Lesson } from './lesson.ts';

const HAND: HandName = 'tech';
const [LEFT, CHART, LONG] = [760, 6200, 3400];

/** The words in rows that are not wider than the room, and as large as possible. */
export function fit(words: string, room: number, size: number, most: number): { rows: string[]; size: number } {
  for (let now = size; ; now *= 0.94) {
    const rows: string[] = [];
    for (const word of words.trim().split(/\s+/)) {
      const longer = `${rows.at(-1)} ${word}`;
      if (rows.length && width(longer, now, HAND) <= room) rows[rows.length - 1] = longer;
      else rows.push(word);
    }
    if (now < 220 || (rows.length <= most && rows.every((row) => width(row, now, HAND) <= room))) return { rows, size: now };
  }
}

export interface Notice {
  title: string;
  when: string;
  teacher: string | null;
  slug: string;
}
/** The board, and how long the chalk needs for it. */
export function notice({ title, when, teacher, slug }: Notice): { lesson: Lesson; long: number } {
  const lesson = new Lesson();
  const random = dice([...title].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) >>> 0, 7));
  const at = WIDE - CHART - 450;
  lesson.board.read({ at: 0, kind: Kind.Hang, body: Uint8Array.from(write.hang({ slug, x: at, y: 350, w: CHART })) });

  const room = at - LEFT - 420;
  const two = fit(title, room, 1240, 2);
  const { rows, size } = two.size > 900 ? two : fit(title, room, 1240, 3);
  const small = Math.min(...[when, teacher ?? ''].map((row) => fit(row, room, Math.min(720, size), 1).size));
  const high = rows.length * size * 1.24 + small * 1.9 + (teacher ? small * 1.4 : 0);
  const lines: Drawn[] = [];
  let y = (HIGH - high) / 2 + size * 0.8;
  const put = (words: string, large: number, colour: number) => {
    for (const path of text(words, LEFT, y, large, HAND, random))
      lines.push({ path, colour, width: Math.max(44, Math.min(84, 30 + large * 0.052)) });
  };
  for (const row of rows) {
    put(row, size, 0);
    y += size * 1.24;
  }
  y -= size * 0.9;
  const end = LEFT + width(rows.at(-1)!, size, HAND);
  lines.push({
    path: wobble(
      Array.from({ length: 30 }, (_, i) => [LEFT + ((end - LEFT) * i) / 29, y - i * 2]),
      16,
      random,
    ),
    colour: 1,
    width: 62,
  });
  y += small * 1.5;
  put(when, small, 1);
  y += small * 1.4;
  if (teacher) put(teacher, small, 3);
  draw(lesson.board, lines, 500, LONG, 300, random);
  return { lesson, long: 500 + LONG };
}
