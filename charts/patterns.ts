import {
  BLACK,
  clamp,
  css,
  dice,
  figure,
  foot,
  form,
  hex,
  HIGH,
  mix,
  noise,
  path,
  pixels,
  ramp,
  rough,
  smooth,
  tube,
  WIDE,
  within,
  type Colour,
  type Pen,
} from './brush.ts';
import type { Chart } from './main.ts';

type Place = [x: number, y: number];
const [GOLD, BLUE, TURQUOISE, PAPER] = [hex('#d79f3a'), hex('#2f6a96'), hex('#2a9a96'), hex('#eadfc4')];
const eighth = Math.PI / 4;
const at = ([x, y]: Place, r: number, turn: number): Place => [x + Math.cos(turn) * r, y + Math.sin(turn) * r];
const polygon = (points: Place[]) =>
  path(points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''), 'z');
const square = (middle: Place, r: number, turn: number) => polygon([0, 1, 2, 3].map((i) => at(middle, r, turn + i * eighth * 2)));
/** Two squares in one outline. The corners between the points lie where their sides cross. */
const starPoints = (middle: Place, r: number, turn = 0): Place[] =>
  Array.from({ length: 16 }, (_, i) =>
    at(middle, i % 2 ? (r * Math.SQRT1_2) / Math.cos(eighth / 2) : r, turn + (i * eighth) / 2),
  );
const star = (middle: Place, r: number, turn = 0) => polygon(starPoints(middle, r, turn));

// ---- how the star is made -----------------------------------------------------------------------------------------------------------------------

const R = 186;
const STEPS: Place[] = [
  [430, 284],
  [1106, 284],
  [430, 716],
  [1106, 716],
];

function steps(pen: Pen): void {
  STEPS.forEach((middle, i) => {
    const disc = new Path2D();
    disc.arc(...middle, R, 0, 7);
    form(pen, disc, PAPER, { deep: 20, dark: 0.28, light: 0.3 });
    if (i === 1) form(pen, square(middle, R, eighth), GOLD, { deep: 16, dark: 0.35 });
    if (i === 2) {
      form(pen, square(middle, R, eighth), GOLD, { deep: 16, dark: 0.35 });
      pen.save();
      pen.globalAlpha = 0.86;
      form(pen, square(middle, R, 0), BLUE, { deep: 16, dark: 0.35 });
      pen.restore();
    }
    if (i === 3) form(pen, star(middle, R), TURQUOISE, { deep: 22, dark: 0.4 });
    // The lines that were drawn on the way.
    pen.save();
    pen.strokeStyle = css(hex('#2a2418'));
    pen.lineWidth = 4;
    if (i < 3) pen.stroke(disc);
    if (i === 0) {
      pen.lineWidth = 3;
      for (let k = 0; k < 4; k++) pen.stroke(polygon([at(middle, R, k * eighth), at(middle, R, k * eighth + Math.PI)]));
    }
    if (i === 3) {
      pen.strokeStyle = css(PAPER, 0.85);
      pen.stroke(square(middle, R, eighth));
      pen.stroke(square(middle, R, 0));
    }
    pen.restore();
  });
}

/** Brass, with a steel point and a piece of lead. */
function compass(pen: Pen): void {
  const [cx, cy] = STEPS[0]!;
  const top: Place = [cx + 124, cy - 196];
  const lead = at([cx, cy], R, 0.16);
  const leg = (end: Place, wide: number) => {
    const [dx, dy] = [end[0] - top[0], end[1] - top[1]];
    const long = Math.hypot(dx, dy);
    const [ux, uy, vx, vy] = [dx / long, dy / long, -dy / long, dx / long];
    const p = (along: number, side: number): Place => [
      top[0] + ux * long * along + vx * side,
      top[1] + uy * long * along + vy * side,
    ];
    form(
      pen,
      polygon([p(0, -wide), p(0.55, -wide * 0.82), p(0.8, -wide * 0.36), p(0.8, wide * 0.36), p(0.55, wide * 0.82), p(0, wide)]),
      hex('#cfa044'),
      { deep: 9 },
    );
    return p;
  };
  const steel = leg([cx, cy], 17);
  form(pen, polygon([steel(0.79, -5), steel(1, 0), steel(0.79, 5)]), hex('#b8bdb9'), { deep: 4 });
  const black = leg(lead, 17);
  form(pen, polygon([black(0.76, -10), black(0.93, -9), black(1, 0), black(0.93, 9), black(0.76, 10)]), hex('#2c2a28'), {
    deep: 5,
  });
  const hinge = new Path2D();
  hinge.arc(...top, 29, 0, 7);
  form(pen, hinge, hex('#d9ab4d'), { deep: 16 });
  tube(pen, path(`M${top[0] + 6} ${top[1] - 28}l7 -24`), 19, hex('#cfa044'));
}

/** A ruler of pear wood along one side of the first square. */
function ruler(pen: Pen): void {
  const [cx, cy] = STEPS[1]!;
  const y = cy + R * Math.SQRT1_2 + 6;
  pixels(pen, cx - 262, y, 560, 52, (px, py) => {
    const v = (py - y) / 52;
    const grain = rough(px / 130, py / 5, 14, 4);
    const tone = mix(
      ramp([hex('#d6a665'), hex('#b67d42'), hex('#98632f')], grain * 0.8 + v * 0.3),
      [255, 236, 196],
      (1 - smooth(0, 0.12, v)) * 0.6,
    );
    return [...mix(tone, [30, 18, 8], smooth(0.88, 1, v) * 0.5), clamp(Math.min(px - cx + 262, cx + 298 - px))] as [
      number,
      number,
      number,
      number,
    ];
  });
  pen.fillStyle = css(hex('#33210f'));
  for (let i = 0; i <= 46; i++) pen.fillRect(cx - 246 + i * 11.4, y + 2, 2.4, i % 10 === 0 ? 24 : i % 5 === 0 ? 17 : 10);
}

// ---- the wall ------------------------------------------------------------------------------------------------------------------------------------

/** From one star to the next. */
const STEP = 452;
const CROSS: Place = [WIDE * 0.5, HIGH * 0.71];
const [LEFT, TOP, RIGHT, LOW] = [86, 986, WIDE - 86, 1938];

/** Fired glaze: it is thicker in some places than in others, shines, and has fine cracks. */
function glaze(pen: Pen, tile: Path2D, [cx, cy]: Place, tone: Colour, seed: number): void {
  form(pen, tile, tone, { deep: 14, dark: 0.55, light: 0.45, hue: [255, 250, 236] });
  within(pen, tile, () => {
    pixels(pen, cx - STEP / 2, cy - STEP / 2, STEP, STEP, (x, y) => {
      const depth = rough(x / 70 + seed, y / 70, seed, 4);
      return depth > 0.5
        ? ([...mix(tone, [8, 20, 26], 0.8), (depth - 0.5) * 1.1] as [number, number, number, number])
        : ([...mix(tone, [250, 252, 240], 0.8), (0.5 - depth) * 0.9] as [number, number, number, number]);
    });
  });
}

/** Leaves on a stem that winds around the middle of a star, as the potters of Kashan painted them. */
function ornament(pen: Pen, middle: Place, r: number, kind: number): void {
  const [ink, warm] = kind % 2 ? [hex('#7a4a1c'), hex('#b8742a')] : [hex('#224e78'), hex('#8f5a22')];
  const chance = dice(kind * 7 + 3);
  pen.save();
  pen.lineCap = 'round';
  pen.strokeStyle = css(ink);
  pen.lineWidth = 6;
  pen.stroke(star(middle, r * 0.93));
  pen.lineWidth = 3;
  pen.stroke(star(middle, r * 0.83));
  // Dots between the two lines.
  pen.fillStyle = css(warm);
  const outline = starPoints(middle, r * 0.88);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % 16]!;
    for (const t of [0.12, 0.31, 0.5, 0.69, 0.88]) {
      pen.beginPath();
      pen.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 3.4, 0, 7);
      pen.fill();
    }
  });
  const leafAt = ([x, y]: Place, turn: number, long: number, tone: Colour) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = css(tone);
    pen.fill(
      path(
        `M0 0C${long * 0.28} ${-long * 0.4} ${long * 0.74} ${-long * 0.34} ${long} 0C${long * 0.74} ${long * 0.24} ${long * 0.3} ${long * 0.26} 0 0z`,
      ),
    );
    pen.restore();
  };
  if (kind % 3 === 0) {
    // A flower with eight leaves, and buds in the points of the star.
    for (let i = 0; i < 8; i++) {
      const turn = i * eighth + eighth / 2;
      leafAt(at(middle, r * 0.13, turn), turn, r * 0.36, i % 2 ? ink : warm);
      const bud = i * eighth;
      pen.lineWidth = 3.4;
      pen.beginPath();
      pen.moveTo(...at(middle, r * 0.14, bud));
      pen.quadraticCurveTo(...at(middle, r * 0.36, bud + 0.24), ...at(middle, r * 0.54, bud));
      pen.stroke();
      leafAt(at(middle, r * 0.52, bud), bud, r * 0.23, warm);
      leafAt(at(middle, r * 0.44, bud), bud + 0.9, r * 0.14, ink);
      leafAt(at(middle, r * 0.44, bud), bud - 0.9, r * 0.14, ink);
    }
    form(pen, star(middle, r * 0.15), warm, { deep: 5 });
  } else {
    // Four stems, each of them rolled up at its end.
    for (let i = 0; i < 4; i++) {
      const base = i * eighth * 2 + (kind % 3 === 1 ? eighth : 0);
      const way = kind % 2 ? 1 : -1;
      pen.lineWidth = 5;
      pen.beginPath();
      const roll: Place[] = [];
      for (let k = 0; k <= 40; k++) {
        const t = k / 40;
        const hub = at(middle, r * 0.44, base);
        roll.push(at(hub, r * (0.27 - 0.23 * t), base + Math.PI + way * t * 7.4));
      }
      roll.forEach((p, k) => (k ? pen.lineTo(...p) : pen.moveTo(...p)));
      pen.stroke();
      for (const k of [3, 8, 13, 18, 24]) {
        const [a, b] = [roll[k]!, roll[k + 1]!];
        leafAt(
          a,
          Math.atan2(b[1] - a[1], b[0] - a[0]) - way * (0.9 + chance() * 0.3),
          r * (0.19 - k * 0.003),
          k % 2 ? warm : ink,
        );
      }
      leafAt(at(middle, r * 0.62, base + eighth), base + eighth, r * 0.2, warm);
      leafAt(at(middle, r * 0.05, base), base, r * 0.12, ink);
    }
  }
  pen.restore();
}

function wall(pen: Pen): void {
  const panel = path(`M${LEFT} ${TOP}H${RIGHT}V${LOW}H${LEFT}z`);
  within(pen, panel, () => {
    pen.fillStyle = css(hex('#cbbd9d'));
    pen.fill(panel);
    // The crosses first, in the colour of the glaze that everybody wanted from Persia.
    for (let row = -1; row <= 1; row++)
      for (let column = -2; column <= 2; column++) {
        const middle: Place = [CROSS[0] + column * STEP, CROSS[1] + row * STEP];
        const r = STEP / 2;
        const inner = (r * Math.SQRT1_2) / Math.cos(eighth / 2);
        const outline: Place[] = [];
        // Every corner of the cross belongs to one of the four stars around it.
        for (const [sx, sy, first] of [
          [1, -1, 3],
          [1, 1, 5],
          [-1, 1, 7],
          [-1, -1, 1],
        ] as const) {
          const hub: Place = [middle[0] + sx * r, middle[1] + sy * r];
          const turn = first * eighth;
          for (const [far, off] of [
            [r, 1],
            [inner, 0.5],
            [r, 0],
            [inner, -0.5],
            [r, -1],
          ] as const)
            outline.push(at(hub, far, turn + off * eighth));
        }
        const small = outline.map(([x, y]): Place => [middle[0] + (x - middle[0]) * 0.972, middle[1] + (y - middle[1]) * 0.972]);
        glaze(
          pen,
          polygon(small),
          middle,
          mix(TURQUOISE, hex('#1c7f8c'), noise(row * 3.3, column * 2.7, 6)),
          11 + row * 5 + column,
        );
        pen.strokeStyle = css(hex('#0f4f54'), 0.55);
        pen.lineWidth = 3;
        pen.stroke(polygon(outline.map(([x, y]) => [middle[0] + (x - middle[0]) * 0.9, middle[1] + (y - middle[1]) * 0.9])));
      }
    let kind = 0;
    for (let row = -2; row <= 1; row++)
      for (let column = -2; column <= 1; column++) {
        const middle: Place = [CROSS[0] + (column + 0.5) * STEP, CROSS[1] + (row + 0.5) * STEP];
        const r = (STEP / 2) * 0.985;
        form(pen, star(middle, r), mix(hex('#efe4c9'), hex('#e2cfa4'), noise(row * 2.1, column * 3.9, 8)), {
          deep: 12,
          dark: 0.4,
        });
        ornament(pen, middle, r, (kind++ * 5 + row * 2 + 7) % 12);
      }
  });
  // Time has taken the corners.
  pixels(pen, LEFT - 12, TOP - 12, RIGHT - LEFT + 24, LOW - TOP + 24, (x, y) => {
    const edge = Math.min(x - LEFT, RIGHT - x, y - TOP, LOW - y);
    const bite = 5 + 15 * noise(x / 55, y / 55, 21) ** 2 + 5 * noise(x / 9, y / 9, 22);
    return [...BLACK, clamp(bite - edge)] as [number, number, number, number];
  });
}

const chart: Chart = {
  model(pen) {
    steps(pen);
    wall(pen);
    ruler(pen);
    compass(pen);
  },
  letters(pen) {
    figure(pen, 1, 92, 108);
    figure(pen, 2, 92, 928);
    foot(pen, 'Star and cross', 4);
  },
};
export default chart;
