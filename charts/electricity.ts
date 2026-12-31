import {
  ball,
  clamp,
  CREAM,
  css,
  curve,
  figure,
  foot,
  form,
  hex,
  HIGH,
  leader,
  mix,
  noise,
  path,
  pixels,
  ramp,
  rough,
  smooth,
  tube,
  WIDE,
  words,
  type Colour,
  type Pen,
} from './brush.ts';
import type { Chart } from './main.ts';

type Place = [x: number, y: number];
const [BRASS, COPPER, STEEL, IVORY] = [hex('#c99a3c'), hex('#c56f3d'), hex('#9aa09c'), hex('#e8dcc0')];
const [LIVE, NEUTRAL] = [hex('#8a4a22'), hex('#2d6ca0')];

/** A cylinder that stands or lies, with its colours along it. */
function cylinder(
  pen: Pen,
  x: number,
  y: number,
  wide: number,
  high: number,
  tone: (along: number, across: number) => Colour,
  { lying = false, round = 0.1, shine = 0.55 } = {},
): void {
  const [long, half] = lying ? [wide, high / 2] : [high, wide / 2];
  pixels(pen, x - 2, y - 2, wide + 4, high + 4, (px, py) => {
    const along = (lying ? px - x : py - y) / long;
    const across = (lying ? py - y - half : px - x - half) / half;
    if (along < 0 || along > 1 || Math.abs(across) > 1) return null;
    const cap = round * half * 2;
    const end = Math.min(along, 1 - along) * long;
    const narrow = end < cap ? Math.sqrt(1 - (1 - end / cap) ** 2 * 0.36) : 1;
    if (Math.abs(across) > narrow) return null;
    const n = across / narrow;
    const lit = clamp(-n * 0.6 + Math.sqrt(1 - n * n) * 0.62 + 0.12);
    const base = tone(along, n);
    const body = mix(mix(base, [10, 8, 8], 0.78), base, smooth(0, 0.72, lit));
    const gloss = Math.exp(-(((n + 0.46) / 0.15) ** 2)) * shine;
    return [...mix(body, [255, 250, 235], gloss), clamp((narrow - Math.abs(across)) * half)] as [number, number, number, number];
  });
}

function screw(pen: Pen, x: number, y: number, r: number, turn: number, tone = BRASS): void {
  const head = new Path2D();
  head.arc(x, y, r, 0, 7);
  form(pen, head, tone, { deep: r * 0.8 });
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = css(mix(tone, [0, 0, 0], 0.72));
  pen.fillRect(-r * 0.86, -r * 0.16, r * 1.72, r * 0.32);
  pen.restore();
}

/** Copper wire with cotton around it. */
function wire(pen: Pen, points: Place[], wide: number, tone: Colour): void {
  const line = curve(points);
  tube(pen, line, wide, tone, { dark: 0.36, light: 0.35 });
  pen.save();
  pen.strokeStyle = css(mix(tone, [20, 8, 4], 0.6), 0.5);
  pen.lineWidth = wide * 0.8;
  pen.setLineDash([2.5, 7]);
  pen.stroke(line);
  pen.restore();
}

function ring(pen: Pen): void {
  const RED = hex('#a8402b');
  wire(
    pen,
    [
      [262, 300],
      [262, 200],
      [300, 158],
      [420, 150],
      [768, 146],
      [1220, 150],
      [1390, 158],
      [1434, 206],
      [1438, 420],
      [1436, 572],
      [1402, 622],
      [1270, 627],
    ],
    19,
    RED,
  );
  wire(
    pen,
    [
      [1196, 640],
      [1196, 756],
      [1160, 806],
      [1060, 818],
      [930, 820],
    ],
    19,
    RED,
  );
  wire(
    pen,
    [
      [610, 820],
      [420, 818],
      [300, 808],
      [262, 760],
      [262, 680],
    ],
    19,
    RED,
  );

  // The battery, as it used to stand in every physics room.
  cylinder(
    pen,
    152,
    330,
    220,
    360,
    (along, across) => {
      if (along < 0.09 || along > 0.93) return mix(STEEL, [60, 60, 60], 0.25);
      const band = along > 0.3 && along < 0.72;
      const worn = rough(across * 4 + 3, along * 9, 4, 4);
      return mix(band ? hex('#e6b63f') : hex('#28576b'), hex('#e9ddc0'), smooth(0.66, 0.78, worn) * 0.5);
    },
    { round: 0.12 },
  );
  cylinder(pen, 234, 292, 56, 48, () => BRASS, { round: 0.2 });

  // The lamp.
  const [lx, ly, lr] = [1196, 372, 118];
  pixels(pen, lx - 330, ly - 330, 660, 660, (x, y) => {
    const far = Math.hypot(x - lx, y - ly) / lr;
    if (far < 0.8) return null;
    return [
      246,
      176,
      62,
      clamp(Math.exp(-(far - 1) * 1.7) * 0.5 - 0.06) * (0.86 + 0.28 * noise(Math.atan2(y - ly, x - lx) * 9, 3, 7)),
    ] as [number, number, number, number];
  });
  ball(pen, lx, ly, lr, (nx, ny, nz) => {
    const inner = Math.exp(-((nx * 1.5) ** 2 + ((ny + 0.05) * 2) ** 2) * 1.5);
    const glass = mix(hex('#e79a2f'), hex('#fff0b8'), clamp(inner + 0.2 * nz));
    const shine = Math.exp(-(((nx + 0.46) / 0.13) ** 2) - ((ny + 0.42) / 0.2) ** 2);
    return mix(mix(glass, hex('#a85f1d'), smooth(0.45, 0, nz) * 0.6), [255, 255, 246], shine * 0.9);
  });
  form(
    pen,
    path(
      `M${lx - 74} ${ly + 88}C${lx - 56} ${ly + 128} ${lx - 48} ${ly + 132} ${lx - 46} ${ly + 160}h92C${lx + 48} ${ly + 132} ${lx + 56} ${ly + 128} ${lx + 74} ${ly + 88}z`,
    ),
    hex('#efb84f'),
    { deep: 14, dark: 0.35 },
  );
  const thread = curve([
    [lx - 36, ly + 130],
    [lx - 40, ly + 40],
    [lx - 44, ly - 8],
    [lx - 26, ly - 30],
    [lx - 14, ly + 2],
    [lx, ly - 30],
    [lx + 14, ly + 2],
    [lx + 26, ly - 30],
    [lx + 44, ly - 8],
    [lx + 40, ly + 40],
    [lx + 36, ly + 130],
  ]);
  pen.strokeStyle = '#fffbe6';
  pen.lineWidth = 7;
  pen.stroke(thread);
  cylinder(pen, lx - 50, ly + 154, 100, 74, (along) => mix(BRASS, hex('#7a5518'), 0.5 + 0.5 * Math.sin(along * 26)), {
    round: 0.04,
  });
  cylinder(pen, lx - 74, ly + 222, 148, 66, () => IVORY, { round: 0.12, shine: 0.3 });

  // The switch: a copper arm that is pressed between two jaws.
  const [sx, sy] = [768, 820];
  form(pen, path(`M${sx - 206} ${sy - 32}h412q16 0 16 16v44q0 16-16 16h-412q-16 0-16-16v-44q0-16 16-16z`), IVORY, { deep: 22 });
  for (const x of [sx - 136, sx + 136]) form(pen, path(`M${x - 24} ${sy - 74}h48v64h-48z`), COPPER, { deep: 14 });
  screw(pen, sx - 184, sy + 8, 13, 0.6, STEEL);
  screw(pen, sx + 188, sy + 4, 13, 2.2, STEEL);
  form(pen, path(`M${sx - 156} ${sy - 82}h332v28h-332z`), hex('#d98650'), { deep: 12 });
  cylinder(pen, sx + 172, sy - 92, 128, 48, () => hex('#33302c'), { lying: true, round: 0.3, shine: 0.7 });
}

/** The cable of a kettle, opened from the right. */
function cable(pen: Pen): void {
  const y = 1052;
  const cores: [tone: Colour, end: number, dy: number][] = [
    [LIVE, 1150, -52],
    [hex('#4f8f45'), 1270, 4],
    [NEUTRAL, 1190, 58],
  ];
  for (const [tone, end, dy] of cores) {
    const bend: Place[] = [
      [600, y + dy * 0.45],
      [760, y + dy * 0.55],
      [900, y + dy * 0.95],
      [end - 90, y + dy * 1.05],
      [end, y + dy * 1.1],
    ];
    for (let i = -3; i <= 3; i++) {
      const spread = i * 5.5;
      tube(
        pen,
        curve([
          [end - 20, y + dy * 1.1 + spread * 0.8],
          [end + 46, y + dy * 1.1 + spread],
          [end + 98, y + dy * 1.1 + spread * 1.55 + noise(i, 3, 5) * 8],
        ]),
        7.5,
        COPPER,
        { steps: 4, light: 0.6 },
      );
    }
    tube(pen, curve(bend), 45, tone);
    if (dy === 4) {
      // Earth is green and yellow, so that nobody takes it for another one.
      pen.save();
      pen.setLineDash([26, 30]);
      tube(pen, curve(bend.map(([x, yy]) => [x, yy - 5])), 25, hex('#e6c63d'), { steps: 3 });
      pen.restore();
    }
  }
  cylinder(
    pen,
    96,
    y - 82,
    560,
    164,
    (along, across) => mix(hex('#d8d4c6'), hex('#b9b3a2'), rough(along * 16, across * 3, 8, 4)),
    { lying: true, round: 0.03, shine: 0.4 },
  );
  const cut = new Path2D();
  cut.ellipse(655, y, 22, 81, 0, 0, 7);
  form(pen, cut, hex('#a9a494'), { deep: 10 });
}

function fuse(pen: Pen, x: number, y: number, high: number, whole: boolean): void {
  const wide = 92;
  const cap = 66;
  pixels(pen, x - wide / 2, y + cap - 8, wide, high - cap * 2 + 16, (px, py) => {
    const n = (px - x) / (wide / 2 - 5);
    if (Math.abs(n) > 1) return null;
    const v = (py - y - cap) / (high - cap * 2);
    const soot = whole
      ? 0
      : Math.exp(-(((v - 0.5 + 0.06 * noise(px / 20, 4, 3)) / 0.25) ** 2)) * (0.6 + 0.4 * rough(px / 22, py / 22, 13, 4));
    const glass = mix(hex('#3f5a5b'), hex('#a9c2bd'), smooth(0.55, 1, Math.abs(n)) * 0.8 + 0.12);
    const tone = mix(glass, hex('#120d0a'), soot * 0.92);
    const shine = Math.exp(-(((n + 0.55) / 0.1) ** 2)) * 0.85 * (1 - soot * 0.5) + Math.exp(-(((n - 0.68) / 0.06) ** 2)) * 0.35;
    return [...mix(tone, [250, 252, 246], shine), 1] as [number, number, number, number];
  });
  const [top, low] = [y + cap - 6, y + high - cap + 6];
  if (whole)
    tube(
      pen,
      curve([
        [x + 3, top],
        [x - 4, y + high * 0.36],
        [x + 5, y + high * 0.6],
        [x - 1, low],
      ]),
      8,
      hex('#d9dcd4'),
      { light: 0.8 },
    );
  else {
    tube(
      pen,
      curve([
        [x + 3, top],
        [x - 3, y + high * 0.3],
        [x + 1, y + high * 0.385],
      ]),
      8,
      hex('#c9ccc4'),
    );
    tube(
      pen,
      curve([
        [x - 1, low],
        [x + 5, y + high * 0.7],
        [x + 2, y + high * 0.635],
      ]),
      8,
      hex('#c9ccc4'),
    );
    for (const [px, py, r] of [
      [x + 1, y + high * 0.393, 9],
      [x + 2, y + high * 0.628, 10],
    ] as const)
      ball(pen, px, py, r, (nx, ny, nz) => ramp([hex('#4d504c'), hex('#d8dbd2')], clamp(-nx * 0.5 - ny * 0.5 + nz * 0.6)));
  }
  for (const at of [y, y + high - cap])
    cylinder(pen, x - wide / 2, at, wide, cap, () => mix(STEEL, BRASS, 0.25), { round: 0.1, shine: 0.75 });
}

function plug(pen: Pen): void {
  const [cx, cy] = [900, 1566];
  const shell = (grow: number) =>
    path(
      `M${cx - 214 - grow} ${cy - 246 - grow}Q${cx} ${cy - 306 - grow} ${cx + 214 + grow} ${cy - 246 - grow}Q${cx + 296 + grow} ${cy - 214 - grow} ${cx + 292 + grow} ${cy - 90}`,
      `C${cx + 296 + grow} ${cy + 110} ${cx + 244 + grow} ${cy + 214 + grow} ${cx + 116 + grow} ${cy + 282 + grow}L${cx + 84 + grow} ${cy + 330}H${cx - 84 - grow}L${cx - 116 - grow} ${cy + 282 + grow}`,
      `C${cx - 244 - grow} ${cy + 214 + grow} ${cx - 296 - grow} ${cy + 110} ${cx - 292 - grow} ${cy - 90}Q${cx - 296 - grow} ${cy - 214 - grow} ${cx - 214 - grow} ${cy - 246 - grow}z`,
    );
  form(pen, shell(20), IVORY, { deep: 30 });
  const inside = shell(-14);
  pen.save();
  pen.fillStyle = css(hex('#b3a384'));
  pen.fill(inside);
  pen.clip(inside);
  pen.filter = 'blur(22px)';
  pen.lineWidth = 74;
  pen.strokeStyle = css(hex('#4b3f2c'), 0.85);
  pen.translate(16, 20);
  pen.stroke(inside);
  pen.restore();
  // Two walls that keep the wires away from each other.
  for (const [x, from, to] of [
    [cx - 72, cy - 60, cy + 116],
    [cx + 66, cy - 60, cy + 120],
  ] as const)
    form(pen, path(`M${x - 8} ${from}h16v${to - from}h-16z`), hex('#d9ccad'), { deep: 7 });

  tube(
    pen,
    curve([
      [cx + 10, HIGH + 90],
      [cx + 4, cy + 420],
      [cx - 3, cy + 330],
      [cx, cy + 200],
    ]),
    104,
    hex('#d8d4c6'),
  );
  const [EARTH, YELLOW] = [hex('#4f8f45'), hex('#e6c63d')];
  tube(
    pen,
    curve([
      [cx - 24, cy + 196],
      [cx - 76, cy + 128],
      [cx - 152, cy + 104],
      [cx - 160, cy + 30],
    ]),
    33,
    NEUTRAL,
  );
  const up = curve([
    [cx + 2, cy + 190],
    [cx - 10, cy + 90],
    [cx + 12, cy - 30],
    [cx, cy - 130],
  ]);
  tube(pen, up, 33, EARTH);
  pen.save();
  pen.setLineDash([20, 24]);
  tube(pen, up, 18, YELLOW, { steps: 3 });
  pen.restore();
  tube(
    pen,
    curve([
      [cx + 26, cy + 196],
      [cx + 74, cy + 206],
      [cx + 112, cy + 212],
      [cx + 142, cy + 196],
    ]),
    33,
    LIVE,
  );

  const block = (x: number, y: number, wide: number, high: number) =>
    form(pen, path(`M${x - wide / 2} ${y - high / 2}h${wide}v${high}h${-wide}z`), BRASS, { deep: 15 });
  block(cx, cy - 178, 88, 112);
  screw(pen, cx, cy - 196, 25, 0.5);
  block(cx - 160, cy - 22, 78, 116);
  screw(pen, cx - 160, cy - 40, 24, 2.4);

  // The fuse stands in the way of the live wire.
  const [fx, fy] = [WIDE * 0.68, HIGH * 0.78];
  for (const y of [fy - 116, fy + 116])
    form(pen, path(`M${fx - 50} ${y - 27}h100v54h-100z`), mix(BRASS, COPPER, 0.35), { deep: 13 });
  cylinder(pen, fx - 34, fy - 146, 68, 292, (along) => (along < 0.2 || along > 0.8 ? mix(STEEL, BRASS, 0.3) : hex('#efe6d2')), {
    round: 0.12,
    shine: 0.6,
  });

  // The bar that holds the cable, so that nobody can pull it out of its screws.
  form(pen, path(`M${cx - 104} ${cy + 236}q104-26 208 0v40q-104-26-208 0z`), hex('#c9bb99'), { deep: 12 });
  screw(pen, cx - 86, cy + 252, 13, 1.1, STEEL);
}

const chart: Chart = {
  model(pen) {
    ring(pen);
    cable(pen);
    fuse(pen, 178, 1346, 430, true);
    fuse(pen, 372, 1346, 430, false);
    plug(pen);
  },
  letters(pen) {
    figure(pen, 1, 92, 108);
    figure(pen, 2, 92, 906);
    figure(pen, 3, 92, 1268);
    figure(pen, 4, 634, 1268);
    pen.strokeStyle = css(CREAM);
    pen.lineWidth = 3;
    // Which way the current goes.
    for (const [x, y, turn] of [
      [560, 106, 0],
      [980, 106, 0],
      [1250, 712, Math.PI / 2],
      [1080, 866, Math.PI],
      [430, 866, Math.PI],
    ] as const) {
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.beginPath();
      pen.moveTo(-34, 0);
      pen.lineTo(34, 0);
      pen.moveTo(16, -13);
      pen.lineTo(34, 0);
      pen.lineTo(16, 13);
      pen.stroke();
      pen.restore();
    }
    words(pen, '+', 262, 372, 52, { align: 'center', colour: hex('#f3ecd8'), weight: 560 });
    words(pen, '1.5 V', 262, 512, 46, { align: 'center', colour: hex('#2b2416'), weight: 640 });
    words(pen, 'live', 1290, 960, 30, { slant: true });
    leader(pen, [1278, 966], [1222, 990]);
    words(pen, 'earth', 1384, 1056, 30, { slant: true });
    words(pen, 'neutral', 1322, 1150, 30, { slant: true });
    leader(pen, [1310, 1144], [1260, 1118]);
    foot(pen, 'Electricity at home', 3);
  },
};
export default chart;
