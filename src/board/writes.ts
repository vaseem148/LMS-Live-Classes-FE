// Puts lines on a board that no class has: titles, and what stands there before a class begins.
import { lengthOf, timed, type Path } from './hand.ts';
import { Kind, write, type Board } from './ink.ts';

export interface Drawn {
  path: Path;
  colour: number;
  width: number;
}

/** Draws one line after the other, all of them in so many milliseconds. `rest` is the way between two lines. */
export function draw(
  board: Board,
  lines: readonly Drawn[],
  from: number,
  long: number,
  rest: number,
  random: () => number,
): void {
  const all = lines.reduce((sum, { path }) => sum + lengthOf(path) + rest, 0);
  const record = (at: number, kind: number, bytes: number[]) =>
    board.read({ at: Math.round(at), kind, body: Uint8Array.from(bytes) });
  let at = from;
  for (const { path, colour, width } of lines) {
    const part = (lengthOf(path) / all) * long;
    const points = timed(path, at, part, random, 0.92);
    record(at, Kind.Down, write.down(points[0]!, colour, width));
    record(at + part, Kind.Move, write.move(points[0]!, points.slice(1)));
    record(at + part, Kind.Up, []);
    at += part + (rest / all) * long;
  }
}
