import {
  ball,
  clamp,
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
const CRUST = [hex('#2f1608'), hex('#5c2c10'), hex('#8f4c1a'), hex('#c07a2f'), hex('#dca552')];

// ---- the loaf ------------------------------------------------------------------------------------------------------------------------------------

const [CX, BASE] = [768, 640];
/** The dome of the cut face, and behind it the one of the whole loaf. */
const face = (x: number) => 438 * Math.max(0, 1 - Math.abs((x - CX) / 590) ** 2.7) ** 0.56 + (noise(x / 70, 2, 4) - 0.5) * 13;
const whole = (x: number) =>
  560 * Math.max(0, 1 - Math.abs((x - CX - 16) / 618) ** 2.5) ** 0.58 + (noise(x / 90, 6, 5) - 0.5) * 12;

function loaf(pen: Pen): void {
  pixels(pen, 120, 40, 1300, 660, (x, y) => {
    const up = BASE - 10 - y;
    const tall = whole(x);
    const over = Math.min(tall - up, up + 24 - 3400 / Math.max(1, tall));
    if (over < 0) return null;
    // The spiral of the basket in which the dough has rested, in flour, and the cut that has opened in the oven.
    const [dx, dy] = [(x - CX - 40) / 600, (y - 150) / 210];
    const far = Math.hypot(dx, dy);
    const lines = Math.sin(far * 34 + rough(x / 80, y / 80, 7, 3) * 3.4);
    const baked = rough(x / 74, y / 50, 8, 5);
    let tone = ramp(CRUST, 0.16 + baked * 0.62 + smooth(0, 90, over) * 0.14);
    tone = mix(
      tone,
      hex('#ecdcb8'),
      smooth(0.1, 0.9, lines) * 0.62 * smooth(0.36, 0.6, rough(x / 40, y / 40, 9, 3)) * smooth(8, 60, over),
    );
    const cut = Math.abs(y - 118 - ((x - 640) / 330) ** 2 * 34 - (noise(x / 40, 1, 10) - 0.5) * 16);
    if (x > 330 && x < 1020) {
      const wide = 27 * Math.sqrt(clamp(1 - ((x - 675) / 345) ** 2));
      tone = mix(tone, ramp([hex('#e9c98a'), hex('#c98f45')], rough(x / 24, y / 9, 11, 3)), 1 - smooth(wide * 0.75, wide, cut));
      tone = mix(tone, hex('#3a1b0a'), smooth(wide * 0.8, wide, cut) * (1 - smooth(wide, wide + 9, cut)) * 0.8);
    }
    const lit = 0.52 + 0.55 * clamp(over / 150) - 0.32 * smooth(CX, CX + 640, x);
    return [tone[0] * lit, tone[1] * lit, tone[2] * lit, clamp(over)] as [number, number, number, number];
  });

  const chance = dice(3);
  const inside = (x: number, y: number) => Math.min(face(x) - (BASE - y), BASE - y);
  // The crumb. What is near the crust was baked before it could rise far.
  pixels(pen, 160, 180, 1220, 480, (x, y) => {
    const deep = inside(x, y);
    if (deep < 0) return null;
    const crust = 17 + 7 * noise(x / 50, y / 50, 12) + 8 * smooth(520, 640, y);
    const pores = rough(x / 10, y / 9, 13, 4);
    let tone = mix(hex('#ecd8aa'), hex('#d8b878'), smooth(0.42, 0.74, pores));
    tone = mix(tone, hex('#b98a4a'), smooth(0.64, 0.76, rough(x / 7, y / 6, 14, 3)) * 0.8);
    tone = mix(tone, hex('#c99a57'), (1 - smooth(crust, crust + 44, deep)) * 0.75);
    tone = mix(ramp(CRUST, clamp(deep / crust) * 0.72 + 0.08), tone, smooth(crust * 0.72, crust * 1.08, deep));
    const shade = 1.03 - 0.2 * smooth(CX - 100, CX + 640, x) - 0.1 * smooth(500, 640, y);
    return [tone[0] * shade, tone[1] * shade, tone[2] * shade, clamp(deep)] as [number, number, number, number];
  });
  const holes: [x: number, y: number, r: number][] = [];
  for (let i = 0; i < 2600 && holes.length < 440; i++) {
    const [x, y] = [200 + chance() * 1140, 230 + chance() * 400];
    const r = 4 + 34 * chance() ** 4.2;
    if (inside(x, y) < r + 30 || holes.some(([ox, oy, or]) => Math.hypot(x - ox, y - oy) < (r + or) * 1.06)) continue;
    holes.push([x, y, r]);
  }
  for (const [x, y, r] of holes) {
    pen.save();
    pen.translate(x, y);
    pen.rotate((chance() - 0.5) * 1.3 + (x - CX) / 900);
    pen.scale(1 + chance() * 0.75, 0.72 + chance() * 0.2);
    // Large ones are several small ones that have found each other.
    const blob = curve(
      Array.from({ length: 9 }, (_, i): Place => [
        Math.cos((i / 9) * 6.283) * r * (0.78 + chance() * 0.4),
        Math.sin((i / 9) * 6.283) * r * (0.78 + chance() * 0.4),
      ]),
      true,
    );
    const fill = pen.createLinearGradient(-r * 0.5, -r, r * 0.5, r);
    fill.addColorStop(0, css(hex('#6e4218')));
    fill.addColorStop(0.5, css(hex('#a87334')));
    fill.addColorStop(1, css(hex('#e2c287')));
    pen.fillStyle = fill;
    pen.fill(blob);
    if (r > 10) {
      pen.strokeStyle = css(hex('#f7ebc8'), 0.85);
      pen.lineWidth = 3;
      pen.beginPath();
      pen.arc(0, 0, r * 1.03, 0.3, 2.3);
      pen.stroke();
    }
    pen.restore();
  }
}

// ---- yeast ---------------------------------------------------------------------------------------------------------------------------------------

const DISH: Place = [WIDE * 0.24, HIGH * 0.56];
const FIELD = 262;

function yeast(pen: Pen): void {
  ball(pen, ...DISH, FIELD + 15, () => hex('#3b3a34'));
  ball(pen, ...DISH, FIELD, (nx, ny) => {
    const far = Math.hypot(nx, ny);
    return mix(mix(hex('#eef0cd'), hex('#d3dcae'), rough(nx * 3, ny * 3, 15, 4)), hex('#7d8a58'), smooth(0.62, 1.02, far) * 0.75);
  });
  const disc = new Path2D();
  disc.arc(...DISH, FIELD - 2, 0, 7);
  const cell = (x: number, y: number, a: number, b: number, turn: number, seed: number) => {
    const chance = dice(seed);
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    const wall = new Path2D();
    wall.ellipse(0, 0, a, b, 0, 0, 7);
    const fill = pen.createLinearGradient(-a * 0.7, -b, a * 0.7, b);
    fill.addColorStop(0, css(hex('#f3d692')));
    fill.addColorStop(0.55, css(hex('#d9a24a')));
    fill.addColorStop(1, css(hex('#9b6524')));
    pen.fillStyle = fill;
    pen.fill(wall);
    pen.clip(wall);
    // Grains, and a store of water at one end.
    pen.fillStyle = css(hex('#f7e6b8'), 0.75);
    pen.fill(
      path(
        `M${-a * 0.72} ${b * 0.1}C${-a * 0.7} ${-b * 0.62} ${-a * 0.1} ${-b * 0.74} ${a * 0.08} ${-b * 0.5}C${-a * 0.2} ${-b * 0.3} ${-a * 0.32} ${b * 0.42} ${-a * 0.5} ${b * 0.44}z`,
      ),
    );
    pen.fillStyle = css(hex('#70430f'), 0.7);
    for (let i = 0; i < 9; i++) {
      pen.beginPath();
      pen.ellipse(
        a * (chance() * 1.1 - 0.3),
        b * (chance() * 1.3 - 0.6),
        2.5 + chance() * 3.5,
        2 + chance() * 2,
        chance() * 3,
        0,
        7,
      );
      pen.fill();
    }
    pen.lineWidth = 7;
    pen.strokeStyle = css(hex('#7b4d17'), 0.85);
    pen.stroke(wall);
    pen.restore();
  };
  within(pen, disc, () => {
    const at = (dx: number, dy: number, a: number, b: number, turn: number, seed: number) =>
      cell(DISH[0] + dx, DISH[1] + dy, a, b, turn, seed);
    // One that is having a child: it stays at its mother until it is almost as large.
    at(38, -62, 33, 27, -0.5, 1);
    at(-28, -22, 66, 53, -0.62, 2);
    for (const [dx, dy, a, b, turn] of [
      [-150, -118, 50, 39, 0.9],
      [122, 62, 57, 45, 0.35],
      [-120, 92, 52, 41, -1.1],
      [30, 152, 48, 37, 0.1],
      [176, -78, 44, 35, 1.3],
      [-196, 2, 40, 31, 0.2],
      [66, -186, 47, 36, -0.2],
      [-40, -196, 34, 27, 0.7],
      [212, 38, 36, 28, -0.8],
      [128, 176, 40, 31, 0.8],
      [-72, 204, 42, 33, -0.4],
      [-190, 158, 38, 29, 0.6],
      [178, -170, 40, 32, 0.4],
    ] as const)
      at(dx, dy, a, b, turn, Math.round(dx * 7 + dy));
    at(166, 20, 20, 16, -0.4, 40);
    at(-96, 142, 17, 14, 0.3, 41);
  });
}

// ---- wheat ---------------------------------------------------------------------------------------------------------------------------------------

function wheat(pen: Pen): void {
  const chance = dice(21);
  const ear = (points: Place[], long: number) => {
    const stem = curve(points);
    tube(pen, stem, 11, hex('#c99f4a'));
    const [end, before] = [points.at(-1)!, points.at(-2)!];
    const turn = Math.atan2(end[1] - before[1], end[0] - before[0]);
    const place = (along: number, side: number): Place => [
      end[0] + Math.cos(turn) * along - Math.sin(turn) * side,
      end[1] + Math.sin(turn) * along + Math.cos(turn) * side,
    ];
    for (let i = 0; i < 13; i++) {
      const along = (i / 12) * long;
      for (const side of i % 2 ? [-1, 1] : [1, -1]) {
        const [x, y] = place(along, side * 15);
        // The long bristles.
        const tip = place(along + 96 + chance() * 50, side * (30 + chance() * 20));
        pen.strokeStyle = css(mix(hex('#e0bd6a'), hex('#9b7430'), chance()));
        pen.lineWidth = 3.2;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.quadraticCurveTo(...place(along + 60, side * 34), ...tip);
        pen.stroke();
      }
    }
    for (let i = 0; i < 13; i++) {
      const along = (i / 12) * long;
      for (const side of [-1, 1]) {
        const [x, y] = place(along, side * (16 - i * 0.5));
        pen.save();
        pen.translate(x, y);
        pen.rotate(turn + side * 0.42);
        const grain = path('M-24 0C-14 -17 16 -18 34 0C16 14 -14 14 -24 0z');
        const fill = pen.createLinearGradient(0, -16, 0, 14);
        fill.addColorStop(0, css(hex('#f6dc93')));
        fill.addColorStop(0.5, css(hex('#dba943')));
        fill.addColorStop(1, css(hex('#8a5a1c')));
        pen.fillStyle = fill;
        pen.fill(grain);
        pen.strokeStyle = css(hex('#6d4412'), 0.8);
        pen.lineWidth = 2.6;
        pen.stroke(grain);
        pen.restore();
      }
    }
  };
  const blade = (d: string) => form(pen, path(d), hex('#a5a354'), { deep: 9 });
  blade('M905 1390C840 1300 800 1230 716 1190C790 1190 880 1260 916 1360z');
  blade('M934 1330C1010 1240 1060 1220 1130 1222C1060 1250 1000 1300 944 1390z');
  ear(
    [
      [880, 1552],
      [884, 1410],
      [860, 1260],
      [810, 1140],
    ],
    214,
  );
  ear(
    [
      [940, 1552],
      [946, 1410],
      [974, 1262],
      [1018, 1140],
    ],
    208,
  );
  ear(
    [
      [912, 1556],
      [915, 1390],
      [914, 1220],
      [910, 1090],
    ],
    226,
  );
  tube(pen, path('M868 1478q44 20 92 0'), 24, hex('#a8402b'));
}

// ---- warmth ----------------------------------------------------------------------------------------------------------------------------------------

const TUBE = WIDE * 0.86;
/** Where a temperature stands on the scale. */
const degree = (t: number) => HIGH * (0.72 - (t / 60) * 0.3);

function scale(pen: Pen): void {
  const [left, top, wide, high] = [TUBE - 116, degree(60) - 74, 232, degree(0) - degree(60) + 226];
  form(
    pen,
    path(`M${left - 16} ${top}q0 -52 ${wide / 2 + 16} -52t${wide / 2 + 16} 52v${high}q0 26 -26 26h${-wide + 20}q-26 0 -26 -26z`),
    hex('#7d5030'),
    { deep: 16 },
  );
  form(
    pen,
    path(`M${left} ${top + 6}q0 -40 ${wide / 2} -40t${wide / 2} 40v${high - 10}q0 16 -16 16h${-wide + 32}q-16 0 -16 -16z`),
    hex('#efe6cc'),
    { deep: 12, dark: 0.3 },
  );
  const zone = (from: number, to: number, tone: Colour) => {
    pen.fillStyle = css(tone);
    pen.fillRect(TUBE + 34, degree(to), 62, degree(from) - degree(to));
  };
  zone(0, 8, hex('#5f9fc0'));
  zone(8, 25, hex('#b9cfa0'));
  zone(25, 35, hex('#e0a52f'));
  zone(35, 55, hex('#dc7f3c'));
  zone(55, 62, hex('#9e2f22'));
  pen.fillStyle = css(hex('#2a2216'));
  for (let t = 0; t <= 60; t += 5) pen.fillRect(TUBE - (t % 10 ? 48 : 62), degree(t) - 2, t % 10 ? 22 : 36, 4);
  const low = degree(0) + 76;
  tube(pen, path(`M${TUBE} ${low}V${degree(60) - 26}`), 27, hex('#c9d6d2'), { dark: 0.6, light: 0.8 });
  tube(pen, path(`M${TUBE} ${low}V${degree(28)}`), 14, hex('#b8301f'));
  ball(pen, TUBE, low + 10, 31, (nx, ny, nz) =>
    mix(
      mix(hex('#4d0f08'), hex('#c5321f'), clamp(-nx * 0.5 - ny * 0.5 + nz * 0.7)),
      [255, 240, 230],
      Math.exp(-(((nx + 0.4) / 0.16) ** 2) - ((ny + 0.44) / 0.16) ** 2),
    ),
  );
}

// ---- waiting ----------------------------------------------------------------------------------------------------------------------------------------

const JARS = [112, 454, 796];
const [JAR, TOP, FLOOR] = [270, 1612, 1888];

function jars(pen: Pen): void {
  JARS.forEach((x, i) => {
    const full = [0.3, 0.56, 0.86][i]!;
    const glass = path(
      `M${x + 12} ${TOP + 18}q0 18 -12 34v${FLOOR - TOP - 82}q0 30 30 30h${JAR - 60}q30 0 30 -30v${-(FLOOR - TOP - 82)}q-12 -16 -12 -34z`,
    );
    pen.fillStyle = css(hex('#33474a'));
    pen.fill(glass);
    within(pen, glass, () => {
      const level = FLOOR - (FLOOR - TOP - 30) * full;
      pixels(pen, x, level - 40, JAR, FLOOR - level + 40, (px, py) => {
        const u = (px - x - JAR / 2) / (JAR / 2);
        const top = level - 24 * (1 - u * u) * (0.5 + full) + (noise(px / 24, i, 31) - 0.5) * 8;
        if (py < top) return null;
        const lit = 0.72 + 0.34 * Math.sqrt(Math.max(0, 1 - u * u)) - 0.18 * u;
        const tone = mix(hex('#ecdcb6'), hex('#cdb07a'), smooth(0.45, 0.75, rough(px / 30, py / 30, 33 + i, 4)));
        return [tone[0] * lit, tone[1] * lit, tone[2] * lit, clamp(py - top)] as [number, number, number, number];
      });
      const chance = dice(60 + i);
      for (let k = 0; k < [7, 26, 58][i]!; k++) {
        const r = 3 + chance() * [3, 8, 13][i]!;
        const [bx, by] = [x + 16 + chance() * (JAR - 32), level + 12 + chance() * (FLOOR - level - 26)];
        pen.fillStyle = css(hex('#a78348'), 0.75);
        pen.beginPath();
        pen.ellipse(bx, by, r * 1.15, r * 0.9, chance() * 3, 0, 7);
        pen.fill();
        pen.strokeStyle = css(hex('#fbf1d2'), 0.8);
        pen.lineWidth = 2.2;
        pen.beginPath();
        pen.arc(bx, by, r, 0.4, 2.4);
        pen.stroke();
      }
    });
    // The rubber band stays where the dough was at the beginning.
    const mark = FLOOR - (FLOOR - TOP - 30) * 0.33;
    tube(pen, path(`M${x + 1} ${mark}q${JAR / 2} 15 ${JAR - 2} 0`), 13, hex('#b8392a'));
    pen.save();
    pen.lineWidth = 6;
    pen.strokeStyle = css(hex('#a9c3c0'), 0.85);
    pen.stroke(glass);
    pen.lineWidth = 9;
    pen.lineCap = 'round';
    pen.strokeStyle = css(hex('#f2fbf6'), 0.8);
    pen.stroke(path(`M${x + 26} ${TOP + 66}V${FLOOR - 62}`));
    pen.strokeStyle = css(hex('#f2fbf6'), 0.35);
    pen.stroke(path(`M${x + JAR - 24} ${TOP + 74}V${FLOOR - 104}`));
    pen.restore();
    const rim = new Path2D();
    rim.ellipse(x + JAR / 2, TOP + 12, JAR / 2 - 4, 19, 0, 0, 7);
    pen.fillStyle = css(hex('#22312f'));
    pen.fill(rim);
    tube(pen, rim, 11, hex('#a9c3c0'), { light: 0.8 });
  });
}

const chart: Chart = {
  model(pen) {
    loaf(pen);
    yeast(pen);
    wheat(pen);
    scale(pen);
    jars(pen);
  },
  letters(pen) {
    figure(pen, 1, 92, 108);
    figure(pen, 2, 92, 838);
    figure(pen, 3, 92, 1548);
    figure(pen, 4, 1138, 760);
    figure(pen, 5, 1068, 1510);
    for (let t = 0; t <= 60; t += 10)
      words(pen, `${t}`, TUBE - 88, degree(t) + 1, 27, { align: 'center', colour: hex('#2a2216'), weight: 600 });
    words(pen, 'bud', DISH[0] + 176, 846, 29, { slant: true });
    // Pale outside of the field, dark inside.
    const [from, to]: [Place, Place] = [
      [DISH[0] + 166, 858],
      [DISH[0] + 52, DISH[1] - 74],
    ];
    const rim: Place = [from[0] + (to[0] - from[0]) * 0.27, from[1] + (to[1] - from[1]) * 0.27];
    leader(pen, from, rim);
    pen.strokeStyle = css(hex('#2a2216'), 0.9);
    pen.lineWidth = 2.4;
    pen.stroke(path(`M${rim}L${to}`));
    ['at the beginning', 'after one hour', 'after two'].forEach((text, i) =>
      words(pen, text, JARS[i]! + JAR / 2, 1926, 29, { slant: true, align: 'center' }),
    );
    foot(pen, 'Bread', 5);
  },
};
export default chart;
