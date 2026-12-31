// The wall charts are painted by programs. A chart is drawn smoothly first, and then painted from that drawing with a brush:
// large strokes for the ground, smaller ones wherever something is still missing, always along the form and never across it.
// The way to choose the strokes is from A. Hertzmann, "Painterly Rendering with Curved Brush Strokes of Multiple Sizes", 1998.

export const WIDE = 1536;
export const HIGH = 2048;
export type Pen = CanvasRenderingContext2D;
export type Colour = readonly [r: number, g: number, b: number];

export function sheet(wide = WIDE, high = HIGH): Pen {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

// ---- chance --------------------------------------------------------------------------------------------------------------------------------

/** The same numbers every time, so that a chart looks the same every time it is painted. */
export function dice(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function lattice(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** Soft chance from 0 to 1, with hills about one unit wide. */
export function noise(x: number, y: number, seed = 1): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const top = lattice(ix, iy, seed) * (1 - u) + lattice(ix + 1, iy, seed) * u;
  const low = lattice(ix, iy + 1, seed) * (1 - u) + lattice(ix + 1, iy + 1, seed) * u;
  return top * (1 - v) + low * v;
}
/** The same with smaller hills on the hills. */
export function rough(x: number, y: number, seed = 1, times = 5): number {
  let [sum, size, all] = [0, 1, 0];
  for (let i = 0; i < times; i++) {
    sum += noise(x * 2 ** i + i * 17.3, y * 2 ** i - i * 9.1, seed + i) * size;
    all += size;
    size *= 0.5;
  }
  return sum / all;
}

// ---- colours -------------------------------------------------------------------------------------------------------------------------------

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const mix = (a: Colour, b: Colour, t: number): Colour => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** The colour at one place of a row of colours. */
export function ramp(colours: readonly Colour[], t: number): Colour {
  const at = clamp(t) * (colours.length - 1);
  const i = Math.min(colours.length - 2, Math.floor(at));
  return mix(colours[i]!, colours[i + 1]!, at - i);
}
export const css = ([r, g, b]: Colour, a = 1) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${a})`;
export const hex = (text: string): Colour => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) as unknown as Colour;

export const BLACK = hex('#15140f');
export const CREAM = hex('#ece3cb');

// ---- drawing the model -----------------------------------------------------------------------------------------------------------------------

/** Gives every pixel of a rectangle its colour. The fourth number says how much of it covers what is there. */
export function pixels(
  pen: Pen,
  x: number,
  y: number,
  wide: number,
  high: number,
  shade: (x: number, y: number) => readonly [number, number, number, number] | null,
): void {
  [x, y, wide, high] = [Math.floor(x), Math.floor(y), Math.ceil(wide), Math.ceil(high)];
  const layer = sheet(wide, high);
  const image = layer.createImageData(wide, high);
  for (let row = 0; row < high; row++)
    for (let column = 0; column < wide; column++) {
      const colour = shade(x + column + 0.5, y + row + 0.5);
      if (!colour || colour[3] <= 0) continue;
      const at = (row * wide + column) * 4;
      image.data[at] = colour[0];
      image.data[at + 1] = colour[1];
      image.data[at + 2] = colour[2];
      image.data[at + 3] = clamp(colour[3]) * 255;
    }
  layer.putImageData(image, 0, 0);
  pen.drawImage(layer.canvas, x, y);
}

/** The light comes from the upper left, a little from the front, in every chart. */
export const LIGHT = [-0.5, -0.62, 0.6] as const;

/** A ball. The colour is asked for with the direction in which that place of it looks. */
export function ball(pen: Pen, cx: number, cy: number, r: number, shade: (nx: number, ny: number, nz: number) => Colour): void {
  pixels(pen, cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2, (x, y) => {
    const [nx, ny] = [(x - cx) / r, (y - cy) / r];
    const far = Math.hypot(nx, ny);
    if (far > 1 + 1 / r) return null;
    const nz = Math.sqrt(Math.max(0, 1 - far * far));
    const [red, green, blue] = shade(nx, ny, nz);
    return [red, green, blue, (1 - far) * r + 0.5];
  });
}

/** A round thing along a line, like a wire or a branch: dark at its edges, with the light on one side. */
export function tube(pen: Pen, path: Path2D, wide: number, colour: Colour, { dark = 0.32, light = 0.55, steps = 7 } = {}): void {
  pen.save();
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lit = mix(mix(colour, [0, 0, 0], 1 - dark), colour, smooth(0, 0.6, t));
    pen.strokeStyle = css(mix(lit, [255, 248, 228], smooth(0.5, 1, t) * light));
    pen.lineWidth = Math.max(0.8, wide * (1 - t * 0.9));
    pen.setTransform(1, 0, 0, 1, -t * wide * 0.17, -t * wide * 0.2);
    pen.stroke(path);
  }
  pen.restore();
}

/** Fills a form and gives it a body: light where it looks up to the left, dark on the other side. */
export function form(
  pen: Pen,
  path: Path2D,
  colour: Colour,
  { deep = 26, dark = 0.6, light = 0.5, hue = [255, 246, 222] as Colour } = {},
): void {
  pen.save();
  pen.fillStyle = css(colour);
  pen.fill(path);
  pen.clip(path);
  const layer = sheet();
  layer.filter = `blur(${deep * 0.6}px)`;
  const ring = (tone: string, dx: number, dy: number) => {
    // Everything outside of the moved form, so that only one side of it remains inside.
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.clearRect(0, 0, WIDE, HIGH);
    const outside = new Path2D();
    outside.rect(-WIDE, -HIGH, WIDE * 3, HIGH * 3);
    outside.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
    layer.fillStyle = tone;
    layer.fill(outside, 'evenodd');
    pen.drawImage(layer.canvas, 0, 0);
  };
  ring(css(mix(colour, [8, 6, 4], 0.85), dark), -deep * 0.7, -deep * 0.85);
  ring(css(mix(colour, hue, 0.72), light), deep * 0.42, deep * 0.5);
  pen.restore();
}

/** Draws only inside of a form. */
export function within(pen: Pen, path: Path2D, draw: () => void): void {
  pen.save();
  pen.clip(path);
  draw();
  pen.restore();
}

export function path(...parts: string[]): Path2D {
  return new Path2D(parts.join(' '));
}
/** A line through points, round at every one of them. */
export function curve(points: readonly (readonly [number, number])[], closed = false): Path2D {
  const line = new Path2D();
  const n = points.length;
  const at = (i: number) => (closed ? points[(i + n) % n]! : points[Math.max(0, Math.min(n - 1, i))]!);
  line.moveTo(...at(0));
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    line.bezierCurveTo(
      b[0] + (c[0] - a[0]) / 6,
      b[1] + (c[1] - a[1]) / 6,
      c[0] - (d[0] - b[0]) / 6,
      c[1] - (d[1] - b[1]) / 6,
      c[0],
      c[1],
    );
  }
  if (closed) line.closePath();
  return line;
}

// ---- painting -------------------------------------------------------------------------------------------------------------------------------

const BRUSHES = [30, 15, 7.5, 4, 2.2];

export function paint(model: Pen, seed: number, { much = 0.72 } = {}): Pen {
  const [wide, high] = [model.canvas.width, model.canvas.height];
  const chance = dice(seed);
  const work = sheet(wide, high);
  work.fillStyle = css(BLACK);
  work.fillRect(0, 0, wide, high);
  work.lineCap = 'round';
  work.lineJoin = 'round';
  const soft = sheet(wide, high);

  for (const r of BRUSHES) {
    soft.filter = `blur(${r * 0.42}px)`;
    soft.clearRect(0, 0, wide, high);
    soft.drawImage(model.canvas, 0, 0);
    const seen = soft.getImageData(0, 0, wide, high).data;
    const done = work.getImageData(0, 0, wide, high).data;
    const light = new Float32Array(wide * high);
    for (let i = 0; i < light.length; i++) light[i] = seen[i * 4]! * 0.3 + seen[i * 4 + 1]! * 0.59 + seen[i * 4 + 2]! * 0.11;
    const wrong = (i: number) =>
      Math.abs(seen[i * 4]! - done[i * 4]!) +
      Math.abs(seen[i * 4 + 1]! - done[i * 4 + 1]!) +
      Math.abs(seen[i * 4 + 2]! - done[i * 4 + 2]!);

    const step = Math.max(2, Math.round(r * 0.9));
    const strokes: [x: number, y: number][] = [];
    for (let gy = 0; gy < high; gy += step)
      for (let gx = 0; gx < wide; gx += step) {
        let [sum, most, place, count] = [0, -1, 0, 0];
        for (let y = gy; y < Math.min(high, gy + step); y += r > 6 ? 2 : 1)
          for (let x = gx; x < Math.min(wide, gx + step); x += r > 6 ? 2 : 1) {
            const i = y * wide + x;
            const off = wrong(i);
            sum += off;
            count++;
            if (off > most) [most, place] = [off, i];
          }
        if (sum / count > (r > 6 ? 26 : 17)) strokes.push([place % wide, Math.floor(place / wide)]);
      }
    for (let i = strokes.length - 1; i > 0; i--) {
      const j = Math.floor(chance() * (i + 1));
      [strokes[i], strokes[j]] = [strokes[j]!, strokes[i]!];
    }

    const reach = r > 20 ? 5 : r > 10 ? 9 : 12;
    for (const [sx, sy] of strokes) {
      const at = (sy * wide + sx) * 4;
      const own: Colour = [seen[at]!, seen[at + 1]!, seen[at + 2]!];
      const tone = (chance() - 0.5) * (r > 6 ? 20 : 11);
      const warm = (chance() - 0.5) * (r > 6 ? 9 : 5);
      work.strokeStyle = `rgb(${own[0] + tone + warm} ${own[1] + tone} ${own[2] + tone - warm})`;
      work.lineWidth = r * 2 * (0.75 + chance() * 0.4);
      work.beginPath();
      work.moveTo(sx, sy);
      let [x, y, dx, dy] = [sx, sy, 0, 0];
      for (let i = 0; i < reach; i++) {
        const px = Math.max(1, Math.min(wide - 2, Math.round(x)));
        const py = Math.max(1, Math.min(high - 2, Math.round(y)));
        const here = py * wide + px;
        if (i > 2) {
          const off =
            Math.abs(seen[here * 4]! - own[0]) + Math.abs(seen[here * 4 + 1]! - own[1]) + Math.abs(seen[here * 4 + 2]! - own[2]);
          if (off > wrong(here)) break;
        }
        const [gx, gy] = [light[here + 1]! - light[here - 1]!, light[here + wide]! - light[here - wide]!];
        const slope = Math.hypot(gx, gy);
        // Where nothing changes, the brush goes on as it went, or down to the right like a right hand.
        let [nx, ny] = slope > 0.35 ? [-gy / slope, gx / slope] : dx || dy ? [dx, dy] : [0.86, 0.5];
        if (nx * dx + ny * dy < 0) [nx, ny] = [-nx, -ny];
        [nx, ny] = [nx * 0.7 + dx * 0.3, ny * 0.7 + dy * 0.3];
        const long = Math.hypot(nx, ny) || 1;
        [dx, dy] = [nx / long, ny / long];
        [x, y] = [x + dx * r, y + dy * r];
        work.lineTo(x, y);
      }
      work.stroke();
    }
  }

  // The brush alone would lose what is finer than a hair of it.
  work.globalAlpha = 1 - much;
  work.drawImage(model.canvas, 0, 0);
  work.globalAlpha = 1;
  return work;
}

/** A hand never draws a perfect edge: moves everything a little, and lets the linen under the paint be seen. */
export function weather(work: Pen, letters: Pen, seed: number): Pen {
  const [wide, high] = [work.canvas.width, work.canvas.height];
  const from = work.getImageData(0, 0, wide, high).data;
  const type = letters.getImageData(0, 0, wide, high).data;
  const out = sheet(wide, high);
  const image = out.createImageData(wide, high);
  const { data } = image;
  const chance = dice(seed + 5);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      const at = (y * wide + x) * 4;
      const mx = clamp(
        Math.round(x + (noise(x / 46, y / 46, seed) - 0.5) * 5.5 + (noise(x / 9, y / 9, seed + 1) - 0.5) * 1.6),
        0,
        wide - 1,
      );
      const my = clamp(
        Math.round(y + (noise(x / 46, y / 46, seed + 2) - 0.5) * 5.5 + (noise(x / 9, y / 9, seed + 3) - 0.5) * 1.6),
        0,
        high - 1,
      );
      const source = (my * wide + mx) * 4;
      const weave = Math.sin(x * 1.25) * Math.sin(y * 1.25) * 2.2;
      const grain = (chance() - 0.5) * 9 + weave;
      // Where a chart is rolled up again and again it gets a little paler, and so do its edges.
      const rolled = 0.036 * smooth(0.62, 0.9, noise(3, y / 120, seed + 7)) * noise(x / 260, y / 14, seed + 8);
      const edge =
        0.09 *
        smooth(0.985, 1, Math.max(Math.abs(x / wide - 0.5), Math.abs(y / high - 0.5)) * 2) *
        noise(x / 40, y / 40, seed + 9);
      const dust = rolled + edge + 0.035 * smooth(0.55, 0.85, rough(x / 330, y / 330, seed + 11, 4));
      const worn = clamp(type[at + 3]! / 255 - 0.5 * smooth(0.7, 0.86, rough(x / 13, y / 13, seed + 12, 3)));
      for (let c = 0; c < 3; c++) {
        const paint = from[source + c]! * (1 - worn) + type[at + c]! * worn;
        data[at + c] = paint + (226 - paint) * dust + grain;
      }
      data[at + 3] = 255;
    }
  out.putImageData(image, 0, 0);
  return out;
}

// ---- what is written on a chart ----------------------------------------------------------------------------------------------------------------

export function words(
  pen: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  { align = 'left' as CanvasTextAlign, colour = CREAM, weight = 480, slant = false } = {},
): void {
  pen.save();
  pen.font = `${slant ? 'italic ' : ''}${weight} ${size}px 'Besley Variable'`;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillStyle = css(colour);
  text.split('\n').forEach((line, i) => pen.fillText(line, x, y + i * size * 1.22));
  pen.restore();
}
/** The number of a figure. */
export function figure(pen: Pen, n: number, x: number, y: number): void {
  words(pen, `${n}`, x, y, 78, { align: 'center', weight: 620 });
}
/** A thin line from a word to what it means. */
export function leader(pen: Pen, ...points: [x: number, y: number][]): void {
  pen.save();
  pen.strokeStyle = css(CREAM, 0.9);
  pen.lineWidth = 2.4;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
  pen.restore();
}
/** The line at the foot of every chart. */
export function foot(pen: Pen, title: string, n: number): void {
  words(pen, title, 70, HIGH - 46, 30, { weight: 560 });
  words(pen, `School charts, no. ${n}`, WIDE - 70, HIGH - 46, 24, { align: 'right', colour: mix(CREAM, BLACK, 0.3) });
}
