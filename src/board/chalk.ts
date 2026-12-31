// The blackboard on the screen. The graphics card draws every line of chalk anew whenever it has to, so any moment of a class
// can be shown at once, and the grain of the slate stays where it is while the chalk goes over it.
import { HIGH, PER_PIECE, WIDE, type Page } from './ink.ts';

const COMMON = `#version 300 es
precision highp float;
`;

// One instance is a piece of a line: a small box around it, in which the fragment shader measures how far the line is.
const PIECE = `${COMMON}
layout(location = 0) in vec4 ends;
layout(location = 1) in vec4 body;
layout(location = 2) in vec4 time;
uniform vec4 view;
uniform float now;
out vec2 at;
flat out vec4 line;
flat out vec4 push;
void main() {
  if (time.x > now || time.z <= now) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float part = time.y > time.x ? clamp((now - time.x) / (time.y - time.x), 0.0, 1.0) : 1.0;
  vec2 a = ends.xy;
  vec2 b = mix(ends.xy, ends.zw, part);
  vec2 dir = b - a;
  dir = dot(dir, dir) > 0.0 ? normalize(dir) : vec2(1.0, 0.0);
  float r = body.z * 0.5 + 6.0;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 p = mix(a, b, corner.x * 0.5 + 0.5) + dir * corner.x * r + vec2(-dir.y, dir.x) * corner.y * r;
  at = p;
  line = vec4(a, b);
  push = vec4(body.x, mix(body.x, body.y, part), body.z, body.w);
  gl_Position = vec4((p * view.xy + view.zw) * vec2(1.0, -1.0), 0.0, 1.0);
}`;

const NEAREST = `
  vec2 ab = line.zw - line.xy;
  float h = clamp(dot(at - line.xy, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
  float d = length(at - line.xy - ab * h);`;

const CHALK = `${COMMON}
in vec2 at;
flat in vec4 line;
flat in vec4 push;
uniform vec3 tints[5];
out vec4 ink;
void main() {${NEAREST}
  float press = mix(push.x, push.y, h);
  float w = push.z * (0.36 + 0.16 * press);
  float body = 1.0 - smoothstep(0.42, 1.0, d / w);
  float much = body * (0.35 + 0.65 * press);
  ink = vec4(tints[int(push.w + 0.5)] * much, much);
}`;

const SPONGE = `${COMMON}
in vec2 at;
flat in vec4 line;
flat in vec4 push;
uniform float water;
out vec4 ink;
void main() {${NEAREST}
  float inside = 1.0 - smoothstep(0.72, 1.0, d / (push.z * 0.5));
  // Nobody gets it quite clean. A sponge that is wider than a hand is the one for the whole board.
  float left = push.z > 9000.0 ? 0.985 : 0.958;
  ink = vec4(mix(1.0 - inside * left, inside, water));
}`;

const FULL = `${COMMON}
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const SLATE = `${COMMON}
in vec2 uv;
uniform sampler2D layer;
uniform sampler2D noise;
uniform sampler2D wet;
uniform vec4 view;
uniform vec3 slate;
uniform float grit;
uniform sampler2D chart0;
uniform sampler2D chart1;
uniform sampler2D chart2;
uniform vec4 spots[3];
uniform float shows[3];
out vec4 color;
// A chart hangs in front of the slate and throws a shadow on it. The chalk goes over both.
vec3 hang(sampler2D chart, vec4 spot, float much, vec3 board, vec2 place, inout float paper) {
  vec2 p = (place - spot.xy) / max(spot.zw, vec2(1.0));
  vec4 paint = texture(chart, p);
  vec2 off = max(abs(place - spot.xy - spot.zw * 0.5 - vec2(50.0, 110.0)) - spot.zw * 0.5, 0.0);
  board *= 1.0 - 0.5 * much * (1.0 - smoothstep(0.0, 300.0, length(off)));
  vec2 in2 = step(vec2(0.0), p) * step(p, vec2(1.0));
  float there = paint.a * much * in2.x * in2.y;
  // Whether it is bright around here, whatever letter stands in this very place.
  float bright = dot(textureLod(chart, p, 5.0).rgb, vec3(0.3, 0.59, 0.11));
  paper = mix(paper, smoothstep(0.42, 0.62, bright), there);
  return mix(board, paint.rgb, there);
}
void main() {
  vec2 place = (vec2(uv.x, 1.0 - uv.y) * 2.0 - 1.0 - view.zw) / view.xy;
  vec4 ink = texture(layer, uv);
  float grain = texture(noise, place / 3400.0).r;
  float fine = texture(noise, place.yx / 1500.0 + 0.37).r;
  float cloud = texture(noise, place / 61000.0 + 0.21).r * 0.6 + texture(noise, place.yx / 26000.0).r * 0.4;
  float streak = texture(noise, vec2(place.x / 90000.0, place.y / 5200.0)).r;
  // Years of chalk have left a haze on it.
  vec3 board = slate * (0.93 + 0.16 * cloud + 0.05 * streak) + vec3(0.012, 0.013, 0.013) * (grain - 0.5) * grit;
  float w = texture(wet, vec2(place.x / ${WIDE}.0, place.y / ${HIGH}.0)).r;
  board *= 1.0 - 0.42 * smoothstep(0.05, 0.75, w + (fine - 0.5) * 0.25);
  float paper = 0.0;
  if (shows[0] > 0.0) board = hang(chart0, spots[0], shows[0], board, place, paper);
  if (shows[1] > 0.0) board = hang(chart1, spots[1], shows[1], board, place, paper);
  if (shows[2] > 0.0) board = hang(chart2, spots[2], shows[2], board, place, paper);
  float much = ink.a;
  vec3 tint = much > 0.002 ? ink.rgb / much : vec3(1.0);
  // Nobody would see chalk on a white page. There it writes like a crayon, and the white one like charcoal.
  float pale = min(tint.r, min(tint.g, tint.b)) / max(max(tint.r, max(tint.g, tint.b)), 0.01);
  tint = mix(tint, tint * tint * mix(0.78, 0.2, smoothstep(0.62, 0.95, pale)), paper);
  // Chalk stays on the high places of the slate, and only a hard hand gets it into the low ones.
  float rough = mix(0.5, grain * 0.7 + fine * 0.3, grit);
  float soft = mix(0.30, 0.13, grit);
  float cover = smoothstep(rough - soft, rough + soft, much * mix(1.12, 0.93, grit)) * smoothstep(0.05, 0.16, much);
  float light = 0.88 + 0.13 * fine * grit;
  board = mix(board, tint * light, cover * 0.97);
  // What a sponge has left behind, and the dust in the low places.
  board += tint * (1.0 - paper) * (1.0 - cover) * (min(much, 0.05) * (0.3 + 0.5 * cloud) + 0.16 * smoothstep(0.1, 0.9, much));
  color = vec4(board, 1.0);
}`;

const DRY = `${COMMON}
uniform float much;
out vec4 color;
void main() { color = vec4(much); }`;

/** Chalk of the five colours, as it looks on slate. */
export const TINTS = [
  [0.945, 0.945, 0.925],
  [0.98, 0.85, 0.36],
  [0.965, 0.56, 0.49],
  [0.55, 0.8, 0.94],
  [0.66, 0.86, 0.5],
] as const;
/** Slate, in the same colour as --slate in the style sheet. */
const SLATE_COLOUR = [0.118, 0.153, 0.157] as const;

/** A power of two, so that the tile goes on at its other side with a simple &. */
const NOISE = 512;
const COUNT = NOISE * NOISE;
let tile: Uint8Array<ArrayBuffer> | undefined;

/** A quarter from each side and half from the place itself, first across and then down. */
function blur(from: Float32Array, step: number): Float32Array {
  const [across, down] = [new Float32Array(COUNT), new Float32Array(COUNT)];
  for (let i = 0; i < COUNT; i++) {
    const row = i & -NOISE;
    across[i] = (from[row | ((i - step) & (NOISE - 1))]! + 2 * from[i]! + from[row | ((i + step) & (NOISE - 1))]!) / 4;
  }
  const rows = step * NOISE;
  for (let i = 0; i < COUNT; i++)
    down[i] = (across[(i - rows) & (COUNT - 1)]! + 2 * across[i]! + across[(i + rows) & (COUNT - 1)]!) / 4;
  return down;
}

/** A tile of noise in which every brightness is as frequent as every other one. A line of half the weight covers half of it. */
export function noise(): Uint8Array<ArrayBuffer> {
  if (tile) return tile;
  const white = new Float32Array(COUNT);
  for (let i = 0, state = 77; i < COUNT; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    white[i] = state / 2 ** 32;
  }
  const fine = blur(white, 1);
  const middle = blur(blur(fine, 2), 3);
  // Both lie between 0 and 1, so their sum lies between 0 and 3.5. Its brightness is the part of the tile that is darker.
  const steps = 1 << 16;
  const [height, below] = [new Uint16Array(COUNT), new Uint32Array(steps + 1)];
  for (let i = 0; i < COUNT; i++) {
    height[i] = ((fine[i]! * 1.1 + middle[i]! * 2.4) / 3.5) * (steps - 1);
    below[height[i]! + 1]!++;
  }
  for (let i = 0; i < steps; i++) below[i + 1]! += below[i]!;
  tile = new Uint8Array(COUNT);
  for (let i = 0; i < COUNT; i++) tile[i] = (below[height[i]!]! * 256) / COUNT;
  return tile;
}

/** Which part of the board is on the screen: its middle, and how many units are as wide as the screen. */
export interface View {
  x: number;
  y: number;
  wide: number;
}

const WET = [256, 144] as const;

/** The first piece that was cut short in the picture of this moment, and goes on in the next one. */
function unfinished(page: Page, now: number): number {
  const until = page.until(now);
  let first = until;
  for (let i = until - 1; i >= Math.max(0, until - 48); i--) if (page.pieces[i * PER_PIECE + 9]! * 1000 > now) first = i;
  return first;
}

/** So many charts can hang on one board. */
const HANGING = 3;
/** A chart needs a moment to come down. */
const UNROLL = 420;

export class Slate {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
  #charts = new Map<string, { texture: WebGLTexture; high: number }>();
  #programs: Record<
    'chalk' | 'sponge' | 'slate' | 'dry',
    { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
  >;
  #layer!: { texture: WebGLTexture; frame: WebGLFramebuffer };
  #wet: { texture: WebGLTexture; frame: WebGLFramebuffer };
  #noise: WebGLTexture;
  #pages = new Map<Page, { array: WebGLVertexArrayObject; buffer: WebGLBuffer; room: number; sent: number; version: number }>();
  #empty: WebGLVertexArrayObject;
  #last: { page?: Page; now: number; view: string; version: number; count: number } = { now: -1, view: '', version: 0, count: 0 };
  #dried = 0;
  #wetUntil = 0;
  #made = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error('This browser cannot draw the board.');
    this.gl = gl;
    this.#programs = {
      chalk: this.#program(PIECE, CHALK),
      sponge: this.#program(PIECE, SPONGE),
      slate: this.#program(FULL, SLATE),
      dry: this.#program(FULL, DRY),
    };
    this.#noise = this.#texture(NOISE, NOISE, gl.R8, gl.RED, noise());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.#wet = this.#target(...WET);
    this.#empty = gl.createVertexArray();
    this.size();
  }

  #program(vertex: string, fragment: string) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      return places.get(name)!;
    };
    return { program, at };
  }

  /** Whether it can draw. Browsers that can do so make their programs next to everything else, and then this takes a while. */
  ready(): boolean {
    if (this.#made) return true;
    const gl = this.gl;
    const programs = Object.values(this.#programs).map((one) => one.program);
    const beside = gl.getExtension('KHR_parallel_shader_compile');
    if (beside && !programs.every((program) => gl.getProgramParameter(program, beside.COMPLETION_STATUS_KHR))) return false;
    for (const program of programs) {
      if (gl.getProgramParameter(program, gl.LINK_STATUS) || gl.isContextLost()) continue;
      const logs = (gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader));
      throw new Error(`The board cannot be drawn: ${logs.join(' ')} ${gl.getProgramInfoLog(program)}`);
    }
    return (this.#made = true);
  }

  #texture(wide: number, high: number, inside: number, format: number, bytes: Uint8Array | null): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inside, wide, high, 0, format, gl.UNSIGNED_BYTE, bytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  #target(wide: number, high: number) {
    const gl = this.gl;
    const texture = this.#texture(wide, high, gl.RGBA8, gl.RGBA, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame };
  }

  /** Gives the picture for the charts with this name. */
  picture(name: string, source: ImageBitmap): void {
    const gl = this.gl;
    const kept = this.#charts.get(name);
    if (kept) gl.deleteTexture(kept.texture);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.#charts.set(name, { texture, high: source.height / source.width });
  }

  /** The charts that hang on the board at this moment. */
  #hang(page: Page, now: number, at: (name: string) => WebGLUniformLocation | null): void {
    const gl = this.gl;
    const [spots, shows] = [new Float32Array(HANGING * 4), new Float32Array(HANGING)];
    const there = page.charts.filter((chart) => chart.from <= now && chart.to > now && this.#charts.has(chart.slug));
    there.slice(-HANGING).forEach((chart, i) => {
      const { texture, high } = this.#charts.get(chart.slug)!;
      gl.activeTexture(gl.TEXTURE3 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const down = Math.min(1, (now - chart.from) / UNROLL);
      const ease = 1 - (1 - down) ** 3;
      spots.set([chart.x, chart.y - (1 - ease) * 700, chart.w, chart.w * high], i * 4);
      shows[i] = ease;
    });
    for (let i = 0; i < HANGING; i++) gl.uniform1i(at(`chart${i}`), 3 + i);
    gl.uniform4fv(at('spots'), spots);
    gl.uniform1fv(at('shows'), shows);
  }

  /** The board is needed for something else. */
  clear(): void {
    const gl = this.gl;
    for (const { texture } of this.#charts.values()) gl.deleteTexture(texture);
    for (const { array, buffer } of this.#pages.values()) {
      gl.deleteVertexArray(array);
      gl.deleteBuffer(buffer);
    }
    this.#charts.clear();
    this.#pages.clear();
    this.#last = { now: -1, view: '', version: 0, count: 0 };
    this.#wetUntil = 0;
  }

  /** Follows the size of the canvas. */
  size(): void {
    const gl = this.gl;
    if (this.#layer) {
      gl.deleteTexture(this.#layer.texture);
      gl.deleteFramebuffer(this.#layer.frame);
    }
    this.#layer = this.#target(Math.max(1, this.canvas.width), Math.max(1, this.canvas.height));
    this.#last.view = '';
  }

  /** Sends the pieces of a page that the graphics card does not have yet. */
  #send(page: Page) {
    const gl = this.gl;
    let kept = this.#pages.get(page);
    if (!kept) {
      kept = { array: gl.createVertexArray(), buffer: gl.createBuffer(), room: 0, sent: 0, version: page.version };
      this.#pages.set(page, kept);
    }
    if (kept.version !== page.version) [kept.sent, kept.version] = [0, page.version];
    gl.bindVertexArray(kept.array);
    if (kept.sent === page.count && kept.room) return kept;
    gl.bindBuffer(gl.ARRAY_BUFFER, kept.buffer);
    if (kept.room < page.count || !kept.room) {
      kept.room = page.pieces.length / PER_PIECE;
      kept.sent = 0;
      gl.bufferData(gl.ARRAY_BUFFER, page.pieces.byteLength, gl.DYNAMIC_DRAW);
      for (const place of [0, 1, 2]) {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribDivisor(place, 1);
      }
    }
    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      kept.sent * PER_PIECE * 4,
      page.pieces.subarray(kept.sent * PER_PIECE, page.count * PER_PIECE),
    );
    kept.sent = page.count;
    return kept;
  }

  /** Draws the pieces between two places of the list, chalk and sponge in their order. */
  #lines(page: Page, from: number, to: number, now: number, view: readonly number[], only?: 'sponge'): void {
    const gl = this.gl;
    const sponge = (piece: number) => page.pieces[piece * PER_PIECE + 11] === 1;
    for (let start = from; start < to;) {
      let end = start + 1;
      while (end < to && sponge(end) === sponge(start)) end++;
      const name = sponge(start) ? 'sponge' : 'chalk';
      if (!only || only === name) {
        const { program, at } = this.#programs[name];
        gl.useProgram(program);
        gl.uniform4f(at('view'), ...(view as [number, number, number, number]));
        gl.uniform1f(at('now'), now / 1000);
        if (name === 'chalk') gl.uniform3fv(at('tints'), TINTS.flat());
        else gl.uniform1f(at('water'), only ? 1 : 0);
        // Chalk over chalk is still chalk, and a clean place gets no cleaner. So it does no harm to draw a piece twice.
        gl.blendEquation(name === 'chalk' || only ? gl.MAX : gl.MIN);
        for (const place of [0, 1, 2])
          gl.vertexAttribPointer(place, 4, gl.FLOAT, false, PER_PIECE * 4, start * PER_PIECE * 4 + place * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, end - start);
      }
      start = end;
    }
  }

  /** Shows a page as it was at this moment, in milliseconds of the class. */
  draw(page: Page, now: number, view: View, clock: number): void {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    const { width, height } = this.canvas;
    const scale = [2 / view.wide, ((2 / view.wide) * width) / height] as const;
    const see = [scale[0], scale[1], -view.x * scale[0], -view.y * scale[1]] as const;
    const key = see.map((n) => n.toPrecision(6)).join(' ');
    const last = this.#last;
    const again = last.page !== page || last.view !== key || now < last.now || last.version !== page.version;
    const kept = this.#send(page);
    gl.bindBuffer(gl.ARRAY_BUFFER, kept.buffer);
    gl.enable(gl.BLEND);
    // Chalk that came in only now may belong to a moment that has been drawn already.
    const from = again ? 0 : Math.min(last.count, unfinished(page, last.now));
    const to = page.until(now);
    if (again || now !== last.now || page.count !== last.count) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.#layer.frame);
      gl.viewport(0, 0, width, height);
      if (again) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      this.#lines(page, from, to, now, see);
    }
    const jumped = last.page !== page || now < last.now || now > last.now + 1500;
    this.#water(page, jumped, from, to, now, clock);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    const { program, at } = this.#programs.slate;
    gl.useProgram(program);
    [this.#layer.texture, this.#noise, this.#wet.texture].forEach((texture, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.uniform1i(at('layer'), 0);
    gl.uniform1i(at('noise'), 1);
    gl.uniform1i(at('wet'), 2);
    this.#hang(page, now, at);
    gl.uniform4f(at('view'), ...see);
    gl.uniform3f(at('slate'), ...SLATE_COLOUR);
    // Seen from far away there is no grain, only less chalk.
    gl.uniform1f(at('grit'), Math.max(0.15, Math.min(1, (width / view.wide) * 11)));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.#empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.#last = { page, now, view: key, version: page.version, count: page.count };
  }

  /** A sponge is wet, and the board needs a few seconds to dry. */
  #water(page: Page, jumped: boolean, from: number, to: number, now: number, clock: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#wet.frame);
    gl.viewport(0, 0, ...WET);
    if (jumped) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.#dried = clock;
      return;
    }
    const less = Math.floor((clock - this.#dried) / 16);
    if (less > 0) {
      this.#dried += less * 16;
      const { program, at } = this.#programs.dry;
      gl.useProgram(program);
      gl.uniform1f(at('much'), Math.min(1, less / 255));
      gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(this.#empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(this.#pages.get(page)!.array);
    }
    for (let i = from; i < to; i++) if (page.pieces[i * PER_PIECE + 11] === 1) this.#wetUntil = performance.now() + 4300;
    this.#lines(page, from, to, now, [2 / WIDE, -2 / HIGH, -1, 1], 'sponge');
  }

  /** Whether a line is just being drawn, or a chart comes down. */
  moving(page: Page, now: number): boolean {
    return unfinished(page, now) < page.until(now) || page.charts.some((chart) => now >= chart.from && now < chart.from + UNROLL);
  }

  /** Whether the board still looks different in a moment without anybody touching it. */
  get drying(): boolean {
    return performance.now() < this.#wetUntil;
  }

  forget(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
