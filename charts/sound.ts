import {
  clamp,
  CREAM,
  css,
  curve,
  dice,
  figure,
  foot,
  form,
  hex,
  HIGH,
  mix,
  path,
  pixels,
  ramp,
  rough,
  smooth,
  tube,
  WIDE,
  within,
  words,
  type Colour,
  type Pen,
} from './brush.ts';
import type { Chart } from './main.ts';

type Place = [x: number, y: number];
const [SPRUCE, WALNUT, MAPLE, EBONY] = [
  [hex('#b87b32'), hex('#d9a14d'), hex('#efc678')],
  [hex('#3a1f10'), hex('#65371b'), hex('#8b5228')],
  [hex('#a8692c'), hex('#d49a4f'), hex('#edc583')],
  [hex('#17100c'), hex('#30211a'), hex('#4d382c')],
] as const;

/** Wood with its grain along y. */
function wood(tones: readonly Colour[], x: number, y: number, seed: number, fine = 5): Colour {
  const year = Math.sin((x + rough(x / 60, y / 420, seed, 3) * 46) / fine) * 0.5 + 0.5;
  return ramp(tones, 0.15 + year * 0.42 + rough(x / 9, y / 190, seed + 3, 4) * 0.5);
}

// ---- the string -----------------------------------------------------------------------------------------------------------------------------------

const ROWS = [168, 292, 408, 516, 616];
const [LEFT, RIGHT] = [196, 1300];
const TONES = [hex('#f0c14b'), hex('#ee9f4b'), hex('#e57a4e'), hex('#c9688c'), hex('#7f9fd0')];

function strings(pen: Pen): void {
  ROWS.forEach((y, i) => {
    const n = i + 1;
    const wide = [47, 40, 34, 29, 25][i]!;
    const line = (part: number) => {
      const points: Place[] = [];
      for (let x = LEFT; x <= RIGHT; x += 6)
        points.push([x, y + Math.sin(((x - LEFT) / (RIGHT - LEFT)) * Math.PI * n) * wide * part]);
      return path(points.map(([px, py], k) => `${k ? 'L' : 'M'}${px} ${py.toFixed(1)}`).join(''));
    };
    // Between the two ends of its way one sees it in many places at once.
    pen.save();
    pen.lineCap = 'round';
    for (let k = -4; k <= 4; k++) {
      pen.strokeStyle = css(mix(TONES[i]!, [20, 18, 14], 0.3), 0.85);
      pen.lineWidth = 3.4;
      pen.stroke(line(Math.sin((k / 5) * (Math.PI / 2))));
    }
    pen.restore();
    tube(pen, line(-1), 7.5, TONES[i]!, { light: 0.75 });
    tube(pen, line(1), 5, mix(TONES[i]!, [30, 24, 18], 0.25), { light: 0.4 });
    for (const x of [LEFT - 34, RIGHT + 4]) form(pen, path(`M${x} ${y - 34}h30v68h-30z`), hex('#8b5228'), { deep: 10 });
  });
}

// ---- the oud ---------------------------------------------------------------------------------------------------------------------------------------

/** Half of the outline, from the neck to the end, for a body that is one high. */
const HALF: Place[] = [
  [0.062, 0],
  [0.125, 0.085],
  [0.21, 0.2],
  [0.3, 0.34],
  [0.37, 0.48],
  [0.398, 0.62],
  [0.383, 0.76],
  [0.315, 0.885],
  [0.18, 0.972],
  [0, 1],
];
const body = ([x, y]: Place, high: number, grow = 0) =>
  curve(
    [
      ...HALF.map(([w, t]): Place => [x + w * high + (w ? grow : 0), y + t * high + (t === 1 ? grow : 0)]),
      ...HALF.slice(0, -1)
        .toReversed()
        .map(([w, t]): Place => [x - w * high - grow, y + t * high]),
    ],
    true,
  );

const MIDDLE = WIDE * 0.41;
const BRIDGE = HIGH * 0.74;

function grained(
  pen: Pen,
  form_: Path2D,
  tones: readonly Colour[],
  box: [x: number, y: number, wide: number, high: number],
  seed: number,
  fine: number,
): void {
  form(pen, form_, tones[1]!, { deep: 4 });
  within(pen, form_, () =>
    pixels(pen, ...box, (x, y) => [...wood(tones, x, y, seed, fine), 1] as [number, number, number, number]),
  );
  // The light on it, over the grain.
  pen.save();
  pen.globalCompositeOperation = 'soft-light';
  form(pen, form_, [128, 128, 128], { deep: 46, dark: 0.85, light: 0.6 });
  pen.restore();
}

function front(pen: Pen): void {
  const top: Place = [MIDDLE, 1030];
  const high = 690;
  form(pen, body(top, high, 15), WALNUT[1]!, { deep: 14 });
  grained(pen, body(top, high), SPRUCE, [MIDDLE - 300, 1020, 600, 720], 3, 2.6);
  pen.strokeStyle = css(EBONY[0]!);
  pen.lineWidth = 6;
  pen.stroke(body(top, high, -8));
  pen.strokeStyle = css(hex('#f2dfae'), 0.9);
  pen.lineWidth = 3;
  pen.stroke(body(top, high, -15));

  // The rose: a net of stars, cut out of thin wood.
  const [rx, ry, r] = [MIDDLE, 1268, 82];
  const hole = new Path2D();
  hole.arc(rx, ry, r, 0, 7);
  form(pen, hole, hex('#160d08'), { deep: 14, light: 0.1 });
  within(pen, hole, () => {
    pen.strokeStyle = css(hex('#c98f45'));
    pen.lineWidth = 6;
    for (const [far, turn, points, skip] of [
      [0.99, 0, 16, 5],
      [0.62, 0.196, 8, 3],
      [0.99, 0.196, 8, 3],
    ] as const) {
      const net = new Path2D();
      for (let i = 0; i < points; i++) {
        const [a, b] = [(i / points) * 6.2832 + turn, ((i + skip) / points) * 6.2832 + turn];
        net.moveTo(rx + Math.cos(a) * r * far, ry + Math.sin(a) * r * far);
        net.lineTo(rx + Math.cos(b) * r * far, ry + Math.sin(b) * r * far);
      }
      pen.stroke(net);
    }
    pen.fillStyle = css(hex('#c98f45'));
    pen.fill(
      path(
        Array.from(
          { length: 16 },
          (_, i) =>
            `${i ? 'L' : 'M'}${rx + Math.cos(i * 0.3927) * (i % 2 ? 15 : 27)} ${ry + Math.sin(i * 0.3927) * (i % 2 ? 15 : 27)}`,
        ).join(''),
        'z',
      ),
    );
  });
  const rim = new Path2D();
  rim.arc(rx, ry, r + 7, 0, 7);
  tube(pen, rim, 13, hex('#6b3c1c'));

  // Here the plectrum may hit the wood.
  form(
    pen,
    path(
      `M${MIDDLE - 52} ${ry + 104}Q${MIDDLE} ${ry + 88} ${MIDDLE + 52} ${ry + 104}Q${MIDDLE + 46} ${ry + 172} ${MIDDLE} ${ry + 204}Q${MIDDLE - 46} ${ry + 172} ${MIDDLE - 52} ${ry + 104}z`,
    ),
    EBONY[1]!,
    { deep: 9 },
  );

  // The neck, and the box with the pegs, which is bent back so far that one sees only a little of it.
  const nut = 806;
  for (const [y, side] of [
    [716, -1],
    [738, 1],
    [756, -1],
    [776, 1],
  ] as const) {
    tube(pen, path(`M${MIDDLE + side * 20} ${y}h${side * 66}`), 11, EBONY[2]!);
    form(
      pen,
      path(`M${MIDDLE + side * 82} ${y - 12}q${side * 38} -10 ${side * 40} 12q${side * -2} 22 ${side * -40} 12z`),
      EBONY[2]!,
      { deep: 7 },
    );
  }
  form(pen, path(`M${MIDDLE - 27} ${nut}L${MIDDLE - 18} 700q18 -13 36 0L${MIDDLE + 27} ${nut}z`), WALNUT[0]!, { deep: 10 });
  const neck = path(`M${MIDDLE - 29} ${nut}h58L${MIDDLE + 46} 1052h-92z`);
  grained(pen, neck, EBONY, [MIDDLE - 60, 790, 120, 280], 8, 3);
  form(pen, path(`M${MIDDLE - 31} ${nut - 7}h62v14h-62z`), hex('#efe4c8'), { deep: 5 });

  form(pen, path(`M${MIDDLE - 118} ${BRIDGE - 13}q-16 13 0 28h236q16 -15 0 -28z`), EBONY[1]!, { deep: 9 });
  // Five pairs and a single one.
  for (let i = 0; i < 11; i++) {
    const pair = Math.floor((i + 1) / 2);
    const shift = (pair - 2.5) * 32 + (i === 0 ? 0 : i % 2 ? -5 : 5);
    const line = path(`M${MIDDLE + shift} ${BRIDGE + 2}L${MIDDLE + shift * 0.27} ${nut}`);
    pen.strokeStyle = css(mix(hex('#f7efd6'), hex('#c9a45c'), i < 5 ? 0.7 : 0.1));
    pen.lineWidth = i < 5 ? 3.6 : 2.6;
    pen.stroke(line);
  }
}

/** The other side: strips of two kinds of wood, which run together at both ends. */
function back(pen: Pen): void {
  const [x, y, high] = [WIDE * 0.79, 1010, 560];
  const shape = body([x, y], high);
  const ribs = 11;
  form(pen, shape, WALNUT[1]!, { deep: 10 });
  within(pen, shape, () => {
    const half = (v: number) => {
      const i = HALF.findIndex(([, t]) => t >= v);
      if (i <= 0) return HALF[0]![0] * high;
      const [[aw, at], [bw, bt]] = [HALF[i - 1]!, HALF[i]!];
      return (aw + ((bw - aw) * (v - at)) / (bt - at)) * high;
    };
    pixels(pen, x - 240, y - 4, 480, high + 8, (px, py) => {
      const v = clamp((py - y) / high);
      const round = Math.max(8, half(v) * 1.02);
      const across = clamp((px - x) / round, -0.999, 0.999);
      // The belly is round, so the strips at the side look narrower.
      const turn = (Math.asin(across) / Math.PI + 0.5) * ribs;
      const n = Math.floor(turn);
      const part = turn - n;
      const tone = wood(n % 2 ? MAPLE : WALNUT, px - across * round * 0.92 + n * 40, py, 20 + n, 4);
      const seam = smooth(0.06, 0, Math.min(part, 1 - part));
      const lit = clamp(
        0.58 - across * 0.55 + 0.42 * Math.sqrt(1 - across * across) - 0.2 * smooth(0.6, 1, v) - Math.abs(part - 0.5) * 0.1,
        0.12,
        1.25,
      );
      const shine = Math.exp(-(((across + 0.42) / 0.1) ** 2) - ((v - 0.5) / 0.22) ** 2) * 0.45;
      const colour = mix(mix(tone, hex('#1c0e06'), seam * 0.75), [255, 244, 214], shine);
      return [colour[0] * lit, colour[1] * lit, colour[2] * lit, 1] as [number, number, number, number];
    });
  });
  form(pen, path(`M${x - 26} 842h52L${x + 37} ${y + 22}q-37 26 -74 0z`), WALNUT[1]!, { deep: 14 });
  form(pen, path(`M${x - 25} 846L${x - 17} 764q17 -12 34 0L${x + 25} 846z`), WALNUT[0]!, { deep: 9 });
  for (const [py, side] of [
    [776, -1],
    [792, 1],
    [810, -1],
    [826, 1],
  ] as const) {
    tube(pen, path(`M${x + side * 18} ${py}h${side * 46}`), 9, EBONY[2]!);
    form(pen, path(`M${x + side * 62} ${py - 10}q${side * 30} -8 ${side * 32} 10q${side * -2} 18 ${side * -32} 10z`), EBONY[2]!, {
      deep: 6,
    });
  }
}

// ---- pushes in the air ---------------------------------------------------------------------------------------------------------------------------------

const PUSHES: { name: string; x: number; y: number; waves: number; strong: number }[] = [
  { name: 'high', x: 200, y: 1768, waves: 10, strong: 0.86 },
  { name: 'low', x: 200, y: 1874, waves: 3, strong: 0.86 },
  { name: 'strong', x: 924, y: 1768, waves: 5, strong: 0.98 },
  { name: 'weak', x: 924, y: 1874, waves: 5, strong: 0.36 },
];

function pushes(pen: Pen): void {
  PUSHES.forEach(({ x, y, waves, strong }, i) => {
    const chance = dice(70 + i);
    const [wide, high] = [520, 78];
    const long = wide / waves;
    // Thin slices of air, as many in every band, and each is moved a little towards the place where they crowd.
    const slices = 90;
    for (let k = 0; k <= slices; k++) {
      const at = (k / slices) * wide;
      const moved = at + Math.sin((at / long) * 6.2832) * (long / 6.2832) * strong;
      pen.strokeStyle = css(mix(hex('#8fc0d2'), hex('#eef7f4'), chance()), 0.92);
      pen.lineWidth = 2.3 + chance() * 0.7;
      const [lean, above, below] = [(chance() - 0.5) * 2.4, chance() * 5, chance() * 5];
      pen.stroke(path(`M${x + moved} ${y + above}L${x + moved + lean} ${y + high - below}`));
    }
  });
}

const chart: Chart = {
  model(pen) {
    strings(pen);
    front(pen);
    back(pen);
    pushes(pen);
  },
  letters(pen) {
    figure(pen, 1, 92, 108);
    figure(pen, 2, 92, 838);
    figure(pen, 3, 92, 1700);
    ['1', '1/2', '1/3', '1/4', '1/5'].forEach((part, i) => words(pen, part, 1372, ROWS[i]! + 1, 38, { weight: 540 }));
    PUSHES.forEach(({ name, x, y }) => words(pen, name, x - 18, y + 40, 29, { slant: true, align: 'right', colour: CREAM }));
    foot(pen, 'Strings and sound', 6);
  },
};
export default chart;
