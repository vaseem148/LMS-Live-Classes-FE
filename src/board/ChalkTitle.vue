<script setup lang="ts">
// Words that are written on a strip of blackboard while one looks on. It is the same chalk as in the classes.
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { begin } from './begin';
import type { Slate } from './chalk';
import { dice, lengthOf, text as letters, width, wobble, type HandName, type Path } from './hand';
import { Board, WIDE } from './ink';
import { draw as chalk, type Drawn } from './writes';

const {
  text,
  size = 46,
  hand = 'tech',
  line = true,
  box = null,
} = defineProps<{
  text: string;
  /** In pixels, if there is room for it. */
  size?: number;
  hand?: HandName;
  /** With a yellow line below the words. */
  line?: boolean;
  /** The part of the board on which the words belong. */
  box?: HTMLElement | null;
}>();
const frame = useTemplateRef<HTMLDivElement>('frame');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const PAD = 26;

let slate: Slate | null = null;
let board = new Board();
let long = 0;
let began = 0;
let turn = 0;
let shape = '';

/** The words in one row, or in two if they do not fit. */
function rows(room: number): { rows: string[]; size: number } {
  const words = text.split(' ');
  const wide = (one: string, px: number) => width(one, px, hand);
  if (wide(text, size) <= room || words.length === 1)
    return { rows: [text], size: Math.min(size, (size * room) / wide(text, size)) };
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const widest = (two: string[]) => Math.max(...two.map((one) => wide(one, size)));
  const best = splits.reduce((a, b) => (widest(b) < widest(a) ? b : a));
  return { rows: best, size: Math.min(size, (size * room) / widest(best)) };
}

function prepare(w: number, from: number, h: number): void {
  const unit = WIDE / w;
  const random = dice([...text].reduce((sum, one) => sum * 31 + one.charCodeAt(0), 5));
  const fit = rows(w - PAD * 2);
  const high = fit.size * 1.22;
  const lines: Drawn[] = [];
  const thick = Math.max(2.6, fit.size * 0.068) * unit;
  const top = from + (h - high * fit.rows.length) / 2 + fit.size * (line ? 0.84 : 0.92);
  fit.rows.forEach((row, i) => {
    for (const path of letters(row, PAD * unit, (top + i * high) * unit, fit.size * unit, hand, random))
      lines.push({ path, colour: 0, width: thick });
  });
  if (line) {
    const [end, y] = [width(fit.rows.at(-1)!, fit.size, hand) + PAD, top + (fit.rows.length - 1) * high + fit.size * 0.36];
    const straight: Path = Array.from({ length: 30 }, (_, i) => [(PAD + ((end - PAD) * i) / 29) * unit, (y - i * 0.09) * unit]);
    lines.push({ path: wobble(straight, 1.6 * unit, random), colour: 1, width: thick });
  }
  board = new Board();
  const all = lines.reduce((sum, { path }) => sum + lengthOf(path) + 14 * unit, 0);
  long = Math.min(1900, 500 + (all / unit) * 0.45);
  chalk(board, lines, 0, long, 14 * unit, random);
}

function draw(): void {
  if (!slate || !frame.value) return;
  const clock = performance.now();
  const at = Math.min(long, clock - began);
  const { width: w, height: h } = slate.canvas;
  slate.draw(board.page, at, { x: WIDE / 2, y: (WIDE * h) / w / 2, wide: WIDE }, clock);
  if (at < long) turn = requestAnimationFrame(draw);
}
function put(fresh: boolean): void {
  if (!frame.value?.clientWidth || !slate) return;
  const [w, h] = [frame.value.clientWidth, frame.value.clientHeight];
  const [from, high] = box ? [box.offsetTop, box.offsetHeight] : [0, h];
  const next = `${w} ${h} ${from} ${text}`;
  if (next === shape) return;
  shape = next;
  const dense = Math.min(2, devicePixelRatio);
  [slate.canvas.width, slate.canvas.height] = [Math.round(w * dense), Math.round(h * dense)];
  slate.size();
  prepare(w, from, high);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  began = performance.now() - (fresh && !calm ? 0 : long);
  cancelAnimationFrame(turn);
  draw();
}

let first = true;
const watcher = new ResizeObserver(() => {
  put(first);
  first = false;
});
let stop = () => {};
onMounted(() => {
  stop = begin(
    canvas.value!,
    (made) => {
      slate = made;
      watcher.observe(frame.value!);
    },
    () => frame.value!.classList.add('plain'),
  );
});
watch(
  () => text,
  () => put(true),
);
onBeforeUnmount(() => {
  cancelAnimationFrame(turn);
  watcher.disconnect();
  stop();
});
</script>

<template>
  <div ref="frame" class="chalk-title" aria-hidden="true">
    <canvas ref="canvas" />
    <span>{{ text }}</span>
  </div>
</template>

<style scoped>
.chalk-title {
  position: absolute;
  inset: 0;
  background: var(--slate);
}
canvas {
  width: 100%;
  height: 100%;
}
span {
  display: none;
}
/* Without a graphics card there is no chalk. */
.plain canvas {
  display: none;
}
.plain span {
  position: absolute;
  inset: 26px;
  display: flex;
  align-items: center;
  color: #f1f1ec;
  font: 500 1.9rem/1.2 var(--display);
}
</style>
