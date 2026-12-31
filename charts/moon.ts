import {
  ball,
  BLACK,
  clamp,
  CREAM,
  css,
  dice,
  figure,
  foot,
  hex,
  HIGH,
  leader,
  mix,
  noise,
  pixels,
  ramp,
  rough,
  smooth,
  WIDE,
  words,
  type Colour,
  type Pen,
} from './brush.ts';
import type { Chart } from './main.ts';

/** The dark plains of the near side: where they are, how large, and how much wider than high. The disc goes from -1 to 1. */
const SEAS: [x: number, y: number, r: number, wide: number][] = [
  [-0.27, 0.52, 0.31, 1.08],
  [0.26, 0.45, 0.19, 1.05],
  [0.44, 0.15, 0.23, 1.15],
  [0.83, 0.29, 0.13, 0.6],
  [0.76, -0.1, 0.18, 0.7],
  [0.55, -0.27, 0.1, 0.95],
  [-0.66, 0.24, 0.32, 0.75],
  [-0.5, -0.02, 0.22, 1.1],
  [-0.24, -0.33, 0.2, 1.15],
  [-0.56, -0.41, 0.13, 0.9],
  [0.0, 0.83, 0.09, 5.2],
  [0.05, 0.22, 0.08, 1.1],
];
/** Young craters, which have thrown bright dust around them. */
const RAYS: [x: number, y: number, r: number][] = [
  [-0.14, -0.68, 0.06],
  [-0.34, 0.17, 0.04],
  [-0.6, 0.14, 0.025],
  [-0.66, 0.4, 0.022],
  [0.6, -0.12, 0.018],
];
const chance = dice(12);
const CRATERS: [x: number, y: number, r: number][] = [];
for (let i = 0; i < 260; i++) {
  const a = chance() * 6.283;
  const far = Math.sqrt(chance()) * 0.9;
  const [x, y, r] = [Math.cos(a) * far, Math.sin(a) * far, 0.012 + 0.05 * chance() ** 3];
  if (CRATERS.every(([ox, oy, or]) => Math.hypot(x - ox, y - oy) > (r + or) * 1.7)) CRATERS.push([x, y, r]);
}

type Light = readonly [x: number, y: number, z: number];

/** The near side of the moon in this light. x goes to the right, y down, z to whoever looks. */
function surface(nx: number, ny: number, nz: number, light: Light, fine: boolean): Colour {
  const [x, y] = [nx, -ny];
  const [wx, wy] = [x + (rough(x * 5, y * 5, 3, 3) - 0.5) * 0.22, y + (rough(x * 5, y * 5, 9, 3) - 0.5) * 0.22];
  let sea = 0;
  for (const [sx, sy, r, wide] of SEAS) sea = Math.max(sea, 1 - smooth(0.78, 1.12, Math.hypot((wx - sx) / wide, wy - sy) / r));
  let tone: Colour = mix([212, 204, 184], [186, 176, 156], rough(x * 9, y * 9, 21, 4));
  tone = mix(tone, mix([104, 105, 104], [126, 122, 114], rough(x * 7, y * 7, 31, 3)), sea * 0.92);
  let [bumpX, bumpY, bright] = [0, 0, 0];
  if (fine) {
    for (const [cx, cy, r] of CRATERS) {
      const [dx, dy] = [nx - cx, ny - cy];
      const far = Math.hypot(dx, dy) / r;
      if (far > 1.5) continue;
      const wall = Math.exp(-(((far - 1) / 0.24) ** 2)) * Math.sign(far - 1 || 1);
      bumpX += (dx / r) * (far < 1 ? -0.55 * smooth(0.45, 1, far) : 0.5 * Math.abs(wall)) * (1 - sea * 0.6);
      bumpY += (dy / r) * (far < 1 ? -0.55 * smooth(0.45, 1, far) : 0.5 * Math.abs(wall)) * (1 - sea * 0.6);
    }
    for (const [cx, cy, r] of RAYS) {
      const [dx, dy] = [x - cx, y - cy];
      const far = Math.hypot(dx, dy);
      const beam = noise(Math.atan2(dy, dx) * 4.2, r * 90, 41) ** 2;
      bright = Math.max(bright, (1 - smooth(r * 0.7, r * 1.3, far)) * 0.75, beam * Math.exp(-far / (r * 7)) * 0.85);
    }
  }
  tone = mix(tone, [240, 234, 216], bright);
  const lit = (nx + bumpX) * light[0] + (ny + bumpY) * light[1] + nz * light[2];
  const day = smooth(-0.05, 0.36, lit);
  const edge = 0.72 + 0.28 * Math.sqrt(nz);
  return mix([25, 28, 34], [tone[0] * edge, tone[1] * edge, tone[2] * edge], day);
}

const [CX, CY, RING] = [WIDE * 0.5, HIGH * 0.35, WIDE * 0.27];
const NEAR = [386, 1604, 288] as const;

function sun(pen: Pen): void {
  const [x, y, r] = [-176, CY, 262];
  pixels(pen, 0, CY - 520, 560, 1040, (px, py) => {
    const [dx, dy] = [px - x, py - y];
    const far = Math.hypot(dx, dy) / r;
    const angle = Math.atan2(dy, dx);
    if (far < 1) {
      const grain = rough(px / 34, py / 34, 5, 4);
      const colour = ramp([hex('#fff3c4'), hex('#f8cf58'), hex('#e59a2b')], far * 0.8 + (grain - 0.5) * 0.7);
      return [...colour, 1] as [number, number, number, number];
    }
    const flame = 1 + 0.34 * noise(angle * 13, 2, 8) ** 1.6 + 0.1 * noise(angle * 40, 5, 9);
    const tongue = 1 - smooth(1, flame, far);
    const glow = Math.exp(-(far - 1) * 3.4) * 0.5;
    const colour = mix(hex('#8d3a15'), hex('#eda733'), clamp(tongue * 1.1 + glow * 0.5));
    return [...colour, clamp(tongue * 0.95 + glow)] as [number, number, number, number];
  });
}

function earth(pen: Pen, x: number, y: number, r: number, polar: boolean): void {
  ball(pen, x, y, r, (nx, ny, nz) => {
    const land = polar ? rough(nx * 2.7 + 4, ny * 2.7, 61, 5) : rough(nx * 2.3 + 1.2, ny * 2.3 + nz + 3, 67, 5);
    const pole = polar
      ? 1 - smooth(0.2, 0.36, Math.hypot(nx, ny) + (land - 0.5) * 0.4)
      : smooth(0.8, 0.95, Math.abs(ny) + (land - 0.5) * 0.3);
    let tone = mix(hex('#1f5876'), hex('#3b83a0'), rough(nx * 5, ny * 5, 71, 3));
    tone = mix(tone, mix(hex('#5d7f45'), hex('#b08d52'), rough(nx * 4, ny * 4, 73, 3)), smooth(0.5, 0.55, land));
    tone = mix(tone, hex('#eef0ea'), Math.max(pole, smooth(0.6, 0.74, rough(nx * 3.4 + 9, ny * 5, 79, 5)) * 0.85));
    const day = smooth(-0.08, 0.4, -nx * 0.97 + nz * 0.24);
    const edge = 0.66 + 0.34 * nz;
    return mix([13, 19, 28], [tone[0] * edge, tone[1] * edge, tone[2] * edge], day);
  });
}

function eclipse(pen: Pen): void {
  const [left, top, wide, high] = [884, 1300, 580, 552];
  const [ex, ey, er] = [left + 150, top + high * 0.52, 72];
  const tip = 1100;
  pixels(pen, left, top, wide, high, (x, y) => {
    const ragged = (noise(x / 26, y / 26, 91) - 0.5) * 15;
    const inside = Math.min(x - left, left + wide - x, y - top, top + high - y) - 9 + ragged;
    if (inside < 0) return null;
    const [dx, dy] = [x - ex, Math.abs(y - ey)];
    const sunlight = ramp(
      [hex('#f1cd72'), hex('#d9a544'), hex('#b27f33')],
      (x - left) / wide + (rough(x / 90, y / 24, 93, 3) - 0.5) * 0.42,
    );
    let tone: Colour = sunlight;
    if (dx > 0) {
      const half = er + dx * 0.2 + (noise(x / 30, 3, 95) - 0.5) * 3;
      const dark = er * (1 - dx / tip);
      tone = mix(tone, hex('#6b4a26'), (1 - smooth(half - 5, half + 3, dy)) * (0.45 + 0.55 * (1 - smooth(dark, half, dy))));
      tone = mix(tone, hex('#191512'), 1 - smooth(dark - 3, dark + 5, dy));
    }
    return [...tone, clamp(inside)] as [number, number, number, number];
  });
  earth(pen, ex, ey, er, false);
  const [ox, oy] = [left + 472, ey];
  ball(pen, ox, oy, 30, (nx, ny, nz) => {
    const tone = surface(nx, ny, nz, [-0.4, -0.3, 0.86], false);
    return mix([54, 14, 8], [226, 104, 58], clamp((tone[0] / 230) * (0.75 + 0.3 * (ny + 0.4))));
  });
  ball(pen, ox - 14, top + 78, 30, (nx, ny, nz) => surface(nx, ny, nz, [-0.86, 0, 0.5], false));
  ball(pen, ox - 14, top + high - 66, 30, (nx, ny, nz) => surface(nx, ny, nz, [-0.86, 0, 0.5], false));
}

const chart: Chart = {
  model(pen) {
    // A few stars, so that the black is a sky.
    const stars = dice(77);
    for (let i = 0; i < 130; i++) {
      const [x, y, size] = [stars() * WIDE, stars() * HIGH * 0.6, 1.4 + 2.2 * stars() ** 4];
      pen.fillStyle = css(mix(BLACK, CREAM, 0.35 + stars() * 0.5));
      pen.beginPath();
      pen.arc(x, y, size, 0, 7);
      pen.fill();
    }
    sun(pen);
    earth(pen, CX, CY, 118, true);
    for (let i = 0; i < 8; i++) {
      const phase = (i / 8) * Math.PI * 2;
      const angle = Math.PI - phase;
      const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
      ball(pen, CX + ux * RING, CY + uy * RING, 50, (nx, ny, nz) => surface(nx, ny, nz, [-0.98, 0, 0.18], false));
      ball(pen, CX + ux * (RING + 126), CY + uy * (RING + 126), 45, (nx, ny, nz) =>
        surface(nx, ny, nz, [Math.sin(phase), 0, -Math.cos(phase)], false),
      );
    }
    eclipse(pen);
    ball(pen, ...NEAR, (nx, ny, nz) => surface(nx, ny, nz, [-0.34, -0.22, 0.91], true));
  },
  letters(pen) {
    pen.strokeStyle = css(CREAM, 0.8);
    pen.lineWidth = 2.2;
    pen.setLineDash([9, 10]);
    for (let i = 0; i < 8; i++) {
      const [from, to] = [(i / 8) * 6.2832 + 0.165, ((i + 1) / 8) * 6.2832 - 0.165];
      pen.beginPath();
      pen.arc(CX, CY, RING, from, to);
      pen.stroke();
    }
    pen.setLineDash([]);
    // Which way the moon goes: against the clock, seen from the north.
    pen.beginPath();
    const [ax, ay] = [CX + Math.cos(2.02) * RING, CY + Math.sin(2.02) * RING];
    pen.moveTo(ax - 20, ay - 17);
    pen.lineTo(ax + 5, ay + 2);
    pen.lineTo(ax - 25, ay + 14);
    pen.stroke();
    figure(pen, 1, 92, 108);
    figure(pen, 2, 918, 1246);
    figure(pen, 3, 92, 1352);
    const [mx, my, mr] = NEAR;
    const name = (text: string, x: number, y: number, tx: number, ty: number, from: [x: number, y: number]) => {
      words(pen, text, tx, ty, 29, { slant: true });
      leader(pen, from, [mx + x * mr, my - y * mr]);
    };
    name('Sea of Rain', -0.3, 0.62, 176, 1262, [276, 1284]);
    name('Sea of\nTranquility', 0.52, 0.16, 706, 1440, [696, 1452]);
    name('Tycho', -0.11, -0.69, 640, 1878, [628, 1876]);
    foot(pen, 'The moon', 1);
  },
};
export default chart;
