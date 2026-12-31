// The board without the graphics card: small pictures of it, and paper for the printer.
import { HIGH, WIDE, type Page, type Trace } from './ink.ts';
import { CHALKS } from './stage.ts';

/** Draws a whole board into a small canvas. */
export function sketch(canvas: HTMLCanvasElement, page: Page | undefined, now: number): void {
  const pen = canvas.getContext('2d')!;
  const scale = canvas.width / WIDE;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = 'rgb(30 39 40)';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  if (!page) return;
  pen.setTransform(scale, 0, 0, canvas.height / HIGH, 0, 0);
  for (const { slug, x, y, w, from, to } of page.charts) {
    if (from > now || to <= now) continue;
    pen.fillStyle = slug.startsWith('#') ? '#dfe5e2' : '#17191a';
    pen.fillRect(x, y, w, slug.startsWith('#') ? w * 0.62 : w * 1.333);
  }
  [pen.lineCap, pen.lineJoin] = ['round', 'round'];
  for (const { colour, width, points } of page.left(now)) {
    pen.strokeStyle = CHALKS[colour]!;
    pen.lineWidth = Math.max(width * 0.7, 0.9 / scale);
    pen.beginPath();
    points.forEach(([px, py], i) => (i ? pen.lineTo(px, py) : pen.moveTo(px, py)));
    pen.stroke();
  }
}

/** White chalk becomes black ink. The other colours keep their names, but get dark enough for paper. */
const INKS = ['#1c2526', '#9a7400', '#b8432f', '#1f6f9c', '#4a7a22'];
/** An area that was filled with chalk was meant to be bright, and on paper it stays that. */
const FILLS = ['#f8e7ab', '#f4d774', '#f3bfb3', '#b7d8ea', '#c8dfae'];

export interface Ink {
  colour: string;
  width: number;
  points: [x: number, y: number][];
  /** The same line for an SVG. */
  d: string;
}
/** The lines of a board for the printer, the filled areas first. */
export function printed(page: Page, now: number): Ink[] {
  const traces = page.left(now);
  const fills = filled(traces);
  const ink = ({ colour, width, points }: Trace, fill: boolean): Ink => ({
    colour: (fill ? FILLS : INKS)[colour]!,
    width: Math.round(width * (fill ? 1.05 : 0.62)),
    points,
    d: `M${points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}`,
  });
  return [
    ...traces.filter((one) => fills.has(one)).map((one) => ink(one, true)),
    ...traces.filter((one) => !fills.has(one)).map((one) => ink(one, false)),
  ];
}

/** Lines that lie side by side, each one right next to the one before it, are not writing. They fill something. */
function filled(traces: Trace[]): Set<Trace> {
  const all = new Set<Trace>();
  let run: Trace[] = [];
  const middle = ({ points }: Trace) =>
    [(points[0]![0] + points.at(-1)![0]) / 2, (points[0]![1] + points.at(-1)![1]) / 2] as const;
  const follows = (a: Trace, b: Trace): boolean => {
    if (a.colour !== b.colour || a.width !== b.width) return false;
    const [[ax, ay], [bx, by]] = [middle(a), middle(b)];
    const [from, to] = [b.points[0]!, b.points.at(-1)!];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    // How far apart they are, measured across the line and not along it.
    const apart = Math.abs((bx - ax) * (to[1] - from[1]) - (by - ay) * (to[0] - from[0])) / long;
    const along = Math.abs((bx - ax) * (to[0] - from[0]) + (by - ay) * (to[1] - from[1])) / long;
    return apart > a.width * 0.3 && apart < a.width * 1.7 && along < Math.max(long, a.width * 4);
  };
  const end = () => {
    if (run.length > 5) run.forEach((one) => all.add(one));
    run = [];
  };
  for (const trace of traces) {
    if (run.length && !follows(run.at(-1)!, trace)) end();
    run.push(trace);
  }
  end();
  return all;
}
