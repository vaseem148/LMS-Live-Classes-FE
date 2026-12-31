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
  leader,
  mix,
  noise,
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
const HEART: Place = [WIDE * 0.47, HIGH * 0.27];
const GROUND = 1168;
/** So many pixels are a metre. */
const METRE = 59;
const DEEP = GROUND + METRE * 6.4;

function ground(pen: Pen): void {
  pixels(pen, 70, GROUND - 40, WIDE - 140, DEEP - GROUND + 50, (x, y) => {
    const top = GROUND + (noise(x / 210, 1, 3) - 0.5) * 26 + (noise(x / 22, 2, 4) - 0.5) * 5;
    const edge = Math.min(x - 88, WIDE - 88 - x, DEEP - y) + (noise(x / 20, y / 20, 5) - 0.5) * 22;
    const inside = Math.min(y - top, edge);
    if (inside < 0) return null;
    const depth = (y - top) / (DEEP - top) + (rough(x / 190, y / 46, 6, 4) - 0.5) * 0.17;
    let tone = ramp(
      [hex('#e2c58a'), hex('#d0a566'), hex('#b4814c'), hex('#94623c'), hex('#7a4f35'), hex('#5d4636')],
      depth * 1.04,
    );
    tone = mix(tone, hex('#2f7488'), smooth(0.86, 0.93, depth));
    const layers = Math.sin((y + rough(x / 160, y / 50, 7, 3) * 90) / 7.5);
    tone = mix(tone, [30, 18, 10], 0.09 * layers * layers);
    const stone = noise(x / 17, y / 12, 8);
    tone = mix(tone, hex('#e9d3a4'), smooth(0.8, 0.86, stone) * smooth(0.12, 0.4, depth) * (1 - smooth(0.8, 0.9, depth)) * 0.5);
    tone = mix(tone, hex('#f4dda9'), (1 - smooth(0, 13, y - top)) * 0.7);
    return [...tone, clamp(inside)] as [number, number, number, number];
  });
}

function roots(pen: Pen): void {
  const chance = dice(5);
  const grow = (
    from: Place,
    angle: number,
    long: number,
    wide: number,
    down: number,
    deepest = GROUND + METRE * (1.1 + chance() * 1.1),
  ) => {
    const points: Place[] = [from];
    let [[x, y], turn] = [from, angle];
    for (let i = 0; i < long / 24; i++) {
      turn += (chance() - 0.5) * 0.62 + down * (Math.PI / 2 - turn) * 0.13;
      // At its depth a root goes on to the side.
      if (y > deepest && Math.sin(turn) > 0.1) turn = Math.cos(turn) < 0 ? Math.PI - 0.1 : 0.1;
      [x, y] = [x + Math.cos(turn) * 24, Math.max(GROUND + 14, y + Math.sin(turn) * 24)];
      points.push([x, y]);
    }
    const colour = mix(hex('#c98f5f'), hex('#8d5535'), chance() * 0.8);
    tube(pen, curve(points), wide, colour, { dark: 0.45, light: 0.35, steps: 4 });
    return points;
  };
  for (let i = 0; i < 74; i++) {
    const side = (i / 73) * 2 - 1;
    const from: Place = [HEART[0] + side * 66 + (chance() - 0.5) * 12, GROUND + 6 + chance() * 12];
    const points = grow(from, Math.PI / 2 - side * (1.05 + chance() * 0.45), 130 + chance() * 330, 5 + chance() * 3.5, 0.09);
    if (i % 3 === 0)
      grow(points[Math.floor(points.length * 0.55)]!, Math.PI / 2 - side * chance() * 1.5, 70 + chance() * 60, 3.4, 0.05);
  }
  // Few go down to the water.
  for (const side of [-0.7, -0.3, 0.15, 0.62])
    grow([HEART[0] + side * 60, GROUND + 14], Math.PI / 2 - side * 1.1, 375, 8, 0.4, DEEP - 40);
}

/** Where a leaf goes: up and out of the heart, and down again under its own weight. */
function spine(from: Place, angle: number, long: number, heavy: number): Place[] {
  return Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    return [from[0] + Math.cos(angle) * long * t, from[1] + Math.sin(angle) * long * t + heavy * long * t ** 2.1];
  });
}
function leaf(
  pen: Pen,
  from: Place,
  angle: number,
  long: number,
  heavy: number,
  tone: Colour,
  light: Colour,
  chance: () => number,
  size = 1,
): void {
  const points = spine(from, angle, long, heavy);
  const count = Math.round(long / 6.4 / size);
  for (let i = Math.round(count * 0.13); i <= count; i++) {
    const t = i / count;
    const at = t * 14;
    const k = Math.min(13, Math.floor(at));
    const [a, b] = [points[k]!, points[k + 1]!];
    const [x, y] = [a[0] + (b[0] - a[0]) * (at - k), a[1] + (b[1] - a[1]) * (at - k)];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const reach = long * 0.2 * Math.sin(Math.PI * (0.13 + t * 0.8)) ** 0.7 * (0.85 + chance() * 0.3);
    for (const side of [-1, 1]) {
      const open = turn + side * (0.92 - t * 0.5) + (chance() - 0.5) * 0.16;
      const [ex, ey] = [x + Math.cos(open) * reach, y + Math.sin(open) * reach + reach * 0.13];
      const upper = Math.sin(open) < 0.1;
      pen.strokeStyle = css(mix(tone, light, clamp((upper ? 0.62 : 0.16) + (chance() - 0.5) * 0.5)));
      pen.lineWidth = (4.6 - t * 1.6) * size;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + Math.cos(open) * reach * 0.6, y + Math.sin(open) * reach * 0.6, ex, ey);
      pen.stroke();
    }
  }
  tube(pen, curve(points), 7.5 * size, mix(light, hex('#c7b56a'), 0.55), { steps: 3 });
}

function trunk(pen: Pen): void {
  const chance = dice(9);
  const side = (y: number) => {
    const t = (GROUND - y) / (GROUND - HEART[1]);
    return 47 + 17 * smooth(0.12, 0, t) + 9 * smooth(0.8, 1, t);
  };
  const centre = (y: number) => HEART[0] + Math.sin((y - HEART[1]) / 270) * 7;
  const body = new Path2D();
  for (let y = GROUND + 12; y >= HEART[1] + 10; y -= 10) body.lineTo(centre(y) - side(y), y);
  for (let y = HEART[1] + 10; y <= GROUND + 12; y += 10) body.lineTo(centre(y) + side(y), y);
  body.closePath();
  form(pen, body, hex('#6d4d34'), { deep: 40 });
  within(pen, body, () => {
    // What is left of every leaf that the palm ever had, row above row.
    for (let row = 0, y = GROUND + 20; y > HEART[1] + 14; row++, y -= 21) {
      for (let k = -4; k <= 4; k++) {
        const u = (k + (row % 2) * 0.5) / 3.6;
        if (Math.abs(u) > 1.12) continue;
        const wide = side(y);
        const x = centre(y) + Math.sin((u * Math.PI) / 2) * wide;
        const flat = Math.cos((clamp(u, -1, 1) * Math.PI) / 2);
        const half = 6 + 11 * flat;
        const stub = new Path2D(
          `M${x - half} ${y + 9}L${x - half * 0.72} ${y - 12}Q${x} ${y - 21 - chance() * 5} ${x + half * 0.72} ${y - 12}L${x + half} ${y + 9}Q${x} ${y + 18} ${x - half} ${y + 9}z`,
        );
        const lit = clamp(0.62 - u * 0.52 + (chance() - 0.5) * 0.25);
        pen.fillStyle = css(ramp([hex('#3b2819'), hex('#7b583a'), hex('#b88d5f'), hex('#d6b483')], lit));
        pen.fill(stub);
        pen.strokeStyle = css(hex('#2a1b10'), 0.75);
        pen.lineWidth = 2.4;
        pen.stroke(stub);
      }
    }
  });
}

function bunch(pen: Pen, angle: number, long: number, hang: number, chance: () => number): void {
  const [x0, y0] = [HEART[0] + Math.cos(angle) * 34, HEART[1] + 22];
  const [x1, y1] = [HEART[0] + Math.cos(angle) * long, HEART[1] + 34 + Math.sin(angle) * long * 0.5];
  const [x2, y2] = [x1 + Math.cos(angle) * 34, y1 + hang];
  tube(
    pen,
    curve([
      [x0, y0],
      [(x0 + x1) / 2, Math.min(y0, y1) - 12],
      [x1, y1],
      [(x1 + x2) / 2 + Math.cos(angle) * 10, (y1 + y2) / 2 - 10],
    ]),
    11,
    hex('#d18a2f'),
  );
  const dates: [x: number, y: number, depth: number][] = Array.from({ length: 92 }, () => {
    const t = chance();
    const spread = 15 + 43 * Math.sin(Math.PI * (0.1 + t * 0.8));
    return [x1 + (x2 - x1) * (0.25 + t * 0.75) + (chance() - 0.5) * 2 * spread, y1 + 8 + t * hang * 1.15, chance()];
  });
  for (const [x, y, depth] of dates.toSorted((a, b) => a[2] - b[2])) {
    pen.save();
    pen.translate(x, y);
    pen.rotate((chance() - 0.5) * 0.9);
    const tone = ramp([hex('#7c2d12'), hex('#c2551c'), hex('#e59a2b')], depth);
    for (const [r, colour, shift] of [
      [1, mix(tone, [20, 8, 4], 0.5), 0],
      [0.82, tone, -1],
      [0.34, mix(tone, [255, 236, 190], 0.6), -3],
    ] as const) {
      pen.fillStyle = css(colour);
      pen.beginPath();
      pen.ellipse(shift, shift * 1.3, 7.6 * r, 11 * r, 0, 0, 7);
      pen.fill();
    }
    pen.restore();
  }
}

function palm(pen: Pen): void {
  const chance = dice(31);
  // The oldest leaves hang down behind everything.
  for (const [angle, long] of [
    [2.32, 400],
    [0.86, 410],
    [2.02, 330],
    [1.16, 330],
    [2.62, 450],
    [0.5, 450],
  ] as const)
    leaf(pen, HEART, angle, long, 0.42, hex('#6b5327'), hex('#b8954e'), chance);
  const back = Array.from({ length: 13 }, (_, i) => Math.PI * (1.02 + (i / 12) * 0.96) + (chance() - 0.5) * 0.1);
  for (const angle of back)
    leaf(pen, HEART, angle, 455 + chance() * 60, 0.2 + 0.42 * Math.abs(Math.cos(angle)), hex('#24443a'), hex('#4f7a5a'), chance);
  trunk(pen);
  for (const [angle, long, hang] of [
    [2.75, 150, 150],
    [0.4, 150, 150],
    [2.2, 118, 176],
    [0.95, 118, 172],
    [1.62, 60, 190],
  ] as const)
    bunch(pen, angle, long, hang, chance);
  const front = [3.08, 0.06, 3.3, -0.16, 3.52, -0.38, 3.75, -0.6, 3.98, -0.86, 4.2, -1.1, 4.42, -1.32, 4.62];
  for (const angle of front)
    leaf(
      pen,
      HEART,
      angle,
      440 + chance() * 80,
      0.12 + 0.55 * Math.abs(Math.cos(angle)) ** 1.4,
      hex('#38644a'),
      hex('#a3b973'),
      chance,
    );
  // The youngest leaves are still folded, and stand upright in the middle.
  for (const angle of [-1.72, -1.44, -1.57]) tube(pen, curve(spine(HEART, angle, 250, 0)), 13, hex('#c9cf84'), { steps: 5 });
  const heart = new Path2D(
    `M${HEART[0] - 40} ${HEART[1] + 34}Q${HEART[0] - 34} ${HEART[1] - 44} ${HEART[0]} ${HEART[1] - 74}Q${HEART[0] + 34} ${HEART[1] - 44} ${HEART[0] + 40} ${HEART[1] + 34}Q${HEART[0]} ${HEART[1] + 54} ${HEART[0] - 40} ${HEART[1] + 34}z`,
  );
  form(pen, heart, hex('#dcd29a'), { deep: 24, dark: 0.45 });
}

function offshoots(pen: Pen): void {
  const chance = dice(44);
  for (const [x, size, many] of [
    [HEART[0] - 178, 0.95, 11],
    [HEART[0] + 164, 1.1, 12],
    [HEART[0] - 92, 0.62, 8],
  ] as const) {
    const from: Place = [x, GROUND + 4];
    for (let i = 0; i < many; i++) {
      const angle = Math.PI * (1.08 + (i / (many - 1)) * 0.84);
      leaf(
        pen,
        from,
        angle,
        (150 + chance() * 40) * size,
        0.05 + 0.5 * Math.abs(Math.cos(angle)),
        hex('#3c6b4b'),
        hex('#a9bd76'),
        chance,
        0.62,
      );
    }
    form(
      pen,
      new Path2D(
        `M${x - 17 * size} ${GROUND + 14}Q${x - 20 * size} ${GROUND - 30} ${x} ${GROUND - 44 * size}Q${x + 20 * size} ${GROUND - 30} ${x + 17 * size} ${GROUND + 14}z`,
      ),
      hex('#a88455'),
      { deep: 12 },
    );
  }
}

/** One fruit, x and y in its own size, with the light on it. */
function date(pen: Pen, cx: number, cy: number, rx: number, ry: number, age: 0 | 1 | 2 | 3): void {
  pen.save();
  tube(
    pen,
    curve([
      [cx + 3, cy - ry - 4],
      [cx + 6, cy - ry - 26],
      [cx + 19, cy - ry - 47],
    ]),
    11,
    hex('#c79a45'),
  );
  pen.restore();
  pixels(pen, cx - rx * 1.2, cy - ry * 1.1, rx * 2.4, ry * 2.2, (x, y) => {
    const v = (y - cy) / ry;
    const dry = age === 3 ? 1 : age === 2 ? smooth(-0.15, 0.4, v) * 0.35 : 0;
    const wave = (rough(x / 26 + age * 9, y / 74, 50 + age, 3) - 0.5) * dry;
    const barrel = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.5)) * (1 - 0.06 * v) * (1 + wave * 0.17);
    const u = (x - cx) / rx;
    if (barrel <= 0.01) return null;
    const over = (barrel - Math.abs(u)) * rx;
    if (over < -0.5) return null;
    const across = clamp(u / barrel, -1, 1);
    const nz = Math.sqrt(1 - across * across) * Math.sqrt(Math.max(0, 1 - v * v * 0.8));
    // Wrinkles run from the stalk to the tip.
    const fold = dry ? (rough(x / 13 + 3, y / 88, 60 + age, 4) - 0.5) * 2.4 * dry : (rough(x / 40, y / 40, 66, 3) - 0.5) * 0.12;
    const lit = clamp(-(across + fold) * 0.5 - v * 0.42 + nz * 0.62 + 0.06, 0, 1.2);
    let tones: Colour[];
    if (age === 0) tones = [hex('#1d3318'), hex('#4e7a32'), hex('#88a94a'), hex('#c6d483')];
    else if (age === 1) tones = [hex('#6e3a08'), hex('#d18d17'), hex('#f0bf37'), hex('#fbe58c')];
    else if (age === 3) tones = [hex('#1c0d07'), hex('#4b2411'), hex('#7e451f'), hex('#b9783a')];
    else tones = [hex('#6e3a08'), hex('#cd8a1b'), hex('#ecba3b'), hex('#f9e08a')];
    let tone = ramp(tones, lit * 0.95);
    if (age === 2) {
      const ripe = ramp([hex('#200e07'), hex('#5b2911'), hex('#8f4a1d'), hex('#cf8b45')], lit);
      tone = mix(tone, ripe, smooth(-0.1, 0.22, v + (rough(x / 30, y / 30, 71, 4) - 0.5) * 0.5));
    }
    const shine = Math.exp(-(((across + 0.42) / 0.13) ** 2) - ((v + 0.34) / 0.3) ** 2) * (age === 3 ? 0.18 : 0.72);
    tone = mix(tone, [255, 250, 232], shine);
    return [...tone, clamp(over + 0.5)] as [number, number, number, number];
  });
  // The little cap at the stalk.
  form(
    pen,
    new Path2D(
      `M${cx - 34} ${cy - ry + 25}Q${cx - 30} ${cy - ry - 9} ${cx} ${cy - ry - 13}Q${cx + 30} ${cy - ry - 9} ${cx + 34} ${cy - ry + 25}Q${cx + 17} ${cy - ry + 13} ${cx} ${cy - ry + 27}Q${cx - 17} ${cy - ry + 13} ${cx - 34} ${cy - ry + 25}z`,
    ),
    age === 0 ? hex('#a9b45d') : hex('#c39a55'),
    { deep: 12 },
  );
}

const chart: Chart = {
  model(pen) {
    pen.lineCap = 'round';
    ground(pen);
    roots(pen);
    palm(pen);
    offshoots(pen);
    const row = HIGH * 0.85;
    date(pen, WIDE * 0.17, row + 6, 68, 116, 0);
    date(pen, WIDE * 0.39, row, 80, 134, 1);
    date(pen, WIDE * 0.61, row, 81, 134, 2);
    date(pen, WIDE * 0.83, row + 8, 72, 124, 3);
  },
  letters(pen) {
    figure(pen, 1, 92, 108);
    figure(pen, 2, 92, 1636);
    ['June', 'July', 'August', 'September'].forEach((month, i) =>
      words(pen, month, WIDE * (0.17 + i * 0.22), 1926, 31, { slant: true, align: 'center' }),
    );
    // How deep it goes.
    const x = WIDE - 128;
    leader(pen, [x, GROUND + 6], [x, GROUND + METRE * 6]);
    for (const metres of [0, 2, 4, 6]) {
      leader(pen, [x - 13, GROUND + 6 + metres * (METRE - 1)], [x, GROUND + 6 + metres * (METRE - 1)]);
      if (metres) words(pen, `${metres} m`, x - 24, GROUND + 6 + metres * (METRE - 1), 25, { align: 'right', colour: CREAM });
    }
    foot(pen, 'The date palm', 2);
  },
};
export default chart;
