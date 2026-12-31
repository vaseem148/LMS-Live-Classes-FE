<script setup lang="ts">
// A class from its beginning to its end: how loud it was, when the chalk was on the board, and what else happened.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { sketch } from '../board/sketch';
import { clock } from '../lib/say';
import { spread } from '../lib/spread';
import type { Lesson } from './lesson';

export interface Mark {
  at: number;
  kind: 'vote' | 'ask' | 'lost' | 'board';
  text: string;
}
const {
  lesson,
  now,
  long,
  edge = null,
  heard = null,
  marks = [],
  stamp,
} = defineProps<{
  lesson: Lesson;
  /** Milliseconds of the class, like all the times here. */
  now: number;
  long: number;
  /** Where the class is, as long as it is on. */
  edge?: number | null;
  /** What this learner has listened to, in seconds. */
  heard?: [from: number, to: number][] | null;
  marks?: Mark[];
  /** Goes up when there is something new in the class. */
  stamp: number;
}>();
const emit = defineEmits<{ seek: [at: number] }>();

const strip = useTemplateRef<HTMLDivElement>('strip');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const small = useTemplateRef<HTMLCanvasElement>('small');
const wide = ref(0);
const at = ref<number | null>(null);
const HIGH = 46;
/** The voice stands on this line, and the chalk is below it. */
const BASE = 35;

const part = (time: number) => Math.max(0, Math.min(1, time / Math.max(1, long)));
const left = (time: number) => `${part(time) * 100}%`;

function draw(): void {
  const paper = canvas.value;
  if (!paper || !wide.value) return;
  const dense = Math.min(2, devicePixelRatio);
  [paper.width, paper.height] = [Math.round(wide.value * dense), HIGH * dense];
  const pen = paper.getContext('2d')!;
  pen.scale(dense, dense);
  const columns = Math.floor(wide.value / 3);
  const loud = new Float32Array(columns);
  const own = new Uint8Array(columns);
  for (const [track, mine] of [
    [lesson.voice, 0],
    [lesson.guest, 1],
  ] as const) {
    track.at.forEach((time, i) => {
      const column = Math.min(columns - 1, Math.floor(part(time) * columns));
      if (track.level[i]! / 255 > loud[column]!) [loud[column], own[column]] = [track.level[i]! / 255, mine];
    });
  }
  // A class that is on is not known any further than this.
  const last = edge === null ? columns : Math.ceil(part(edge) * columns);
  const known = (column: number) => {
    const second = ((column + 0.5) / columns) * (long / 1000);
    return !heard || heard.some(([from, to]) => second >= from && second < to);
  };
  loud.forEach((level, column) => {
    const tall = level ? Math.max(2, (level * 1.25 - 0.3) * 30) : 0;
    if (!tall || column > last) return;
    pen.fillStyle = known(column) ? (own[column] ? '#b8742a' : '#1f5a55') : own[column] ? '#dcc19c' : '#a9c2b8';
    pen.fillRect(column * 3, BASE - tall, 2, tall);
  });
  pen.fillStyle = '#14211f';
  for (const [from, to] of lesson.board.busy) {
    if (edge !== null && from > edge) break;
    const [a, b] = [part(from) * wide.value, part(edge === null ? to : Math.min(to, edge)) * wide.value];
    pen.fillRect(a, BASE + 4, Math.max(1, b - a), 2.5);
  }
}
watch([() => stamp, () => long, () => heard, wide], draw, { flush: 'post' });

let watcher: ResizeObserver | null = null;
onMounted(() => {
  watcher = new ResizeObserver(() => (wide.value = strip.value?.clientWidth ?? 0));
  watcher.observe(strip.value!);
});
onBeforeUnmount(() => watcher?.disconnect());

// ---- finding a place --------------------------------------------------------------------------------------------------------------------

const last = computed(() => (edge === null ? long : Math.min(edge, long)));
/** Two words side by side need some room. */
const apart = computed(() => edge !== null && (part(edge) - part(now)) * wide.value > 76);
let held = false;
function timeAt(e: PointerEvent): number {
  const box = strip.value!.getBoundingClientRect();
  return Math.max(0, Math.min(last.value, ((e.clientX - box.left) / box.width) * long));
}
function look(e: PointerEvent): void {
  if (e.pointerType !== 'mouse' && !held) return;
  at.value = timeAt(e);
  if (small.value) sketch(small.value, lesson.board.pages[lesson.board.shown(at.value)], at.value);
}
function hold(e: PointerEvent): void {
  if (e.button !== 0) return;
  strip.value!.setPointerCapture(e.pointerId);
  held = true;
  look(e);
}
function drop(e: PointerEvent): void {
  if (!held) return;
  held = false;
  emit('seek', timeAt(e));
  if (e.pointerType !== 'mouse') at.value = null;
}
function key(e: KeyboardEvent): void {
  const steps: Record<string, number> = {
    ArrowLeft: -5000,
    ArrowDown: -5000,
    ArrowRight: 5000,
    ArrowUp: 5000,
    PageDown: -30_000,
    PageUp: 30_000,
  };
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? last.value : e.key in steps ? now + steps[e.key]! : null;
  if (to === null) return;
  e.preventDefault();
  emit('seek', Math.max(0, Math.min(last.value, to)));
}
const words = computed(() => (at.value === null ? '' : lesson.board.said(at.value)));

/** Each mark is where it belongs, but what a finger has to meet is next to the others and never below them. */
const FINGER = 24;
const signs = computed(() => {
  const all = marks.toSorted((a, b) => a.at - b.at).map((mark) => ({ mark, at: part(mark.at) * wide.value }));
  const free = spread(
    all.map((one) => one.at),
    FINGER,
    wide.value,
  );
  return all.map(({ mark, at }, i) => ({ mark, style: { left: `${free[i]}px`, '--from': `${at - free[i]!}px` } }));
});
</script>

<template>
  <div class="timeline" :class="{ on: edge !== null }">
    <div class="marks">
      <button
        v-for="{ mark, style } in signs"
        :key="`${mark.kind}${mark.at}`"
        type="button"
        :class="mark.kind"
        :style="style"
        :title="`${clock(mark.at)}  ${mark.text}`"
        :aria-label="`${clock(mark.at)}: ${mark.text}`"
        @click="emit('seek', mark.at)"
      />
    </div>
    <div
      ref="strip"
      class="strip"
      role="slider"
      tabindex="0"
      aria-label="Place in the class"
      :aria-valuemin="0"
      :aria-valuemax="Math.round(last / 1000)"
      :aria-valuenow="Math.round(now / 1000)"
      :aria-valuetext="clock(now)"
      @pointerdown="hold"
      @pointermove="look"
      @pointerup="drop"
      @pointercancel="((held = false), (at = null))"
      @pointerleave="held || (at = null)"
      @keydown="key"
    >
      <canvas ref="canvas" :style="{ height: `${HIGH}px` }" />
      <i v-if="edge !== null" class="edge" :style="{ left: left(edge) }"><b v-if="apart">the class</b></i>
      <i class="head" :style="{ left: left(now) }"><b v-if="apart">you</b></i>
      <div v-show="at !== null" class="look" :style="{ left: `clamp(100px, ${left(at ?? 0)}, calc(100% - 100px))` }">
        <canvas ref="small" width="320" height="180" />
        <p>
          <b class="numbers">{{ clock(at ?? 0) }}</b> {{ words }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.timeline {
  position: relative;
  user-select: none;
}
.marks {
  position: relative;
  height: 24px;
}
.marks button {
  position: absolute;
  top: 0;
  width: 24px;
  height: 24px;
  margin-left: -12px;
}
.marks button::after {
  content: '';
  position: absolute;
  bottom: 3px;
  left: 50%;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 2px;
  background: var(--low);
  translate: var(--from);
}
.marks button:hover::after {
  outline: 2px solid var(--mark);
}
.marks .vote::after {
  width: 13px;
  margin-left: -6.5px;
  background: var(--mark);
  box-shadow: inset 0 0 0 1.5px #7a5f00;
}
.marks .ask::after {
  border-radius: 50% 50% 50% 0;
}
.marks .lost::after {
  rotate: 45deg;
  background: var(--wrong);
}
.marks .board::after {
  width: 2px;
  height: 14px;
  margin-left: -1px;
  background: var(--edge);
}
.strip {
  position: relative;
  border-bottom: 1.5px solid var(--edge);
  cursor: pointer;
  touch-action: none;
}
.strip > canvas {
  width: 100%;
}
.head,
.edge {
  position: absolute;
  bottom: -5px;
  top: -4px;
  width: 2px;
  margin-left: -1px;
  background: var(--ink);
  pointer-events: none;
}
.head::after {
  content: '';
  position: absolute;
  bottom: -5px;
  left: -5px;
  width: 12px;
  height: 12px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--ink);
}
.edge {
  background: var(--on);
}
.strip b {
  position: absolute;
  bottom: -24px;
  left: 50%;
  translate: -50% 0;
  font-size: 0.8125rem;
  font-weight: 600;
  font-style: normal;
  line-height: 1;
  white-space: nowrap;
}
.edge b {
  left: auto;
  right: 0;
  bottom: -24px;
  translate: 8px 0;
  color: var(--on-ink);
}
.look {
  position: absolute;
  z-index: 5;
  bottom: calc(100% + 14px);
  width: 200px;
  margin-left: -100px;
  padding: 5px 5px 7px;
  border-radius: 6px;
  background: var(--paper);
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.35);
  pointer-events: none;
}
.look canvas {
  width: 100%;
  border-radius: 3px;
}
.look p {
  margin-top: 5px;
  padding: 0 3px;
  font-size: 0.8125rem;
  line-height: 1.35;
}
/* Here something else comes right below it, and the two words need their own room. */
@media (max-width: 1099px) {
  .timeline.on {
    padding-bottom: 22px;
  }
  .edge b {
    translate: none;
  }
}
</style>
