<script setup lang="ts">
// The board on a page, with everything that fingers, mouse and pen can do with it.
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { Lesson } from '../class/lesson';
import Icon from '../ui/Icon.vue';
import { begin } from './begin';
import type { Stroke } from './ink';
import { sketch } from './sketch';
import { Stage, type Look } from './stage';

/** Whoever writes on the board, in its units. */
export interface Hand {
  down(x: number, y: number, p: number): void;
  move(points: { x: number; y: number; p: number }[]): void;
  up(): void;
  /** The line was no line, but the beginning of something with two fingers. */
  cancel(): void;
}
const {
  lesson,
  now,
  page = null,
  hand = null,
  captions = false,
  label,
  framed = true,
  whole = false,
  still = false,
} = defineProps<{
  lesson: Lesson;
  now: () => number;
  page?: number | null;
  hand?: Hand | null;
  captions?: boolean;
  label: string;
  framed?: boolean;
  /** Shows all of it on a small screen as well. */
  whole?: boolean;
  /** Nothing moves yet, so there is no chalk to follow. */
  still?: boolean;
}>();
const emit = defineEmits<{ touch: [stroke: Stroke | undefined, x: number, y: number]; over: [stroke: Stroke | undefined] }>();

const frame = useTemplateRef<HTMLDivElement>('frame');
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const map = useTemplateRef<HTMLCanvasElement>('map');
const chalk = useTemplateRef<HTMLDivElement>('chalk');
const look = ref<Look>('whole');
const said = ref('');
const over = ref(false);
const broken = ref('');
const ready = ref(false);
let stage: Stage | null = null;
let turn = 0;
let looked = 0;
/** Where the view was when it last went somewhere, and when that was. */
let went = { x: 0, y: 0, at: 0 };

/** On a small screen one does not see the whole board. */
let small = false;
const usual = (): Look => (small && !still ? 'follow' : 'whole');

function size(): void {
  const box = frame.value;
  if (!box || !stage) return;
  small = !whole && box.clientWidth < 640;
  const dense = Math.min(devicePixelRatio, 2);
  stage.resize(Math.round(box.clientWidth * dense), Math.round(box.clientHeight * dense), usual());
  look.value = stage.look;
}
function show(which: Look): void {
  stage?.show(which);
  look.value = which;
}
watch(
  () => lesson,
  () => (stage?.clear(), show(usual())),
);
watch(
  () => still,
  () => look.value !== 'free' && show(usual()),
);

function draw(): void {
  turn = requestAnimationFrame(draw);
  if (!stage || !chalk.value) return;
  const at = now();
  stage.page = page;
  stage.frame(lesson, at);
  const { tip } = stage;
  const { style } = chalk.value;
  const shows = tip.on && tip.x > -0.05 && tip.x < 1.05 && tip.y > -0.05 && tip.y < 1.05;
  style.opacity = shows ? '1' : '0';
  if (shows) {
    style.setProperty('--chalk', tip.colour);
    style.translate = `${tip.x * frame.value!.clientWidth}px ${tip.y * frame.value!.clientHeight}px`;
    chalk.value.classList.toggle('sponge', tip.sponge);
  }
  const clock = performance.now();
  if (clock - looked < 240) return;
  looked = clock;
  said.value = captions ? lesson.board.said(at) : '';
  if (look.value !== 'whole' && map.value) {
    const { x, y, wide } = stage.view;
    if (Math.hypot(x - went.x, y - went.y) > 90) went = { x, y, at: clock };
    keepAway(map.value.classList, clock);
    sketch(map.value, lesson.board.pages[stage.shown(lesson, at)], at);
    const pen = map.value.getContext('2d')!;
    const { width } = map.value;
    const part = width / 16000;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.strokeStyle = '#f2cf4a';
    pen.lineWidth = 2;
    pen.strokeRect((x - wide / 2) * part + 1, (y - stage.high / 2) * part + 1, wide * part - 2, stage.high * part - 2);
  }
}
/** The small map comes when the view goes somewhere, and is never in the half of the board where the chalk is. */
function keepAway(map: DOMTokenList, clock: number): void {
  const { tip } = stage!;
  const follows = look.value === 'follow';
  const low = follows && (tip.on ? tip.y < 0.5 : map.contains('low'));
  const moves = low !== map.contains('low');
  if (moves && map.contains('shy')) map.toggle('low', low);
  map.toggle('shy', moves || (follows && clock - went.at > 2600));
}

// ---- fingers ---------------------------------------------------------------------------------------------------------------------------

type Place = [x: number, y: number];
const fingers = new Map<number, Place>();
let writes: number | null = null;
let started = 0;
let moved = false;
/** Whoever has a pen rests a hand on the screen. */
let pen = false;
let quick = 0;
let before: { x: number; y: number; t: number } | null = null;

function place(e: { clientX: number; clientY: number }): Place {
  const box = canvas.value!.getBoundingClientRect();
  return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
}
/** A mouse knows nothing about pressure, but whoever draws fast presses less. */
function press(e: PointerEvent, x: number, y: number): number {
  if (e.pointerType === 'pen' && e.pressure) return Math.min(1, 0.3 + e.pressure * 0.8);
  const t = e.timeStamp;
  if (before && t > before.t) quick += (Math.hypot(x - before.x, y - before.y) / (t - before.t) - quick) * 0.3;
  before = { x, y, t };
  return Math.max(0.55, 0.96 - quick * 0.028);
}

function down(e: PointerEvent): void {
  if (!stage || (e.pointerType === 'mouse' && e.button !== 0)) return;
  canvas.value!.setPointerCapture(e.pointerId);
  if (e.pointerType === 'pen') pen = true;
  fingers.set(e.pointerId, place(e));
  if (fingers.size === 1) [started, moved] = [e.timeStamp, false];
  if (hand && fingers.size === 1 && !(pen && e.pointerType === 'touch')) {
    writes = e.pointerId;
    [quick, before] = [0, null];
    const [x, y] = stage.at(...place(e));
    hand.down(x, y, press(e, x, y));
  } else if (writes !== null && e.pointerType === 'touch') {
    [writes, moved] = [null, true];
    hand?.cancel();
  }
}

function move(e: PointerEvent): void {
  const last = fingers.get(e.pointerId);
  if (!last || !stage) return;
  const here = place(e);
  if (writes === e.pointerId) {
    const points = (e.getCoalescedEvents?.() ?? [e]).map((one) => {
      const [x, y] = stage!.at(...place(one));
      return { x, y, p: press(one, x, y) };
    });
    hand?.move(points);
    return;
  }
  const box = frame.value!;
  if (!moved && Math.hypot((here[0] - last[0]) * box.clientWidth, (here[1] - last[1]) * box.clientHeight) < 7) return;
  moved = true;
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) {
    const far = (a: Place, b: Place) => Math.hypot((a[0] - b[0]) * box.clientWidth, (a[1] - b[1]) * box.clientHeight);
    const middle = (a: Place, b: Place): Place => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    stage.grip(middle(last, other), middle(here, other), far(here, other) / Math.max(20, far(last, other)));
  } else if (look.value !== 'whole') stage.grip(last, here, 1);
  look.value = stage.look;
  fingers.set(e.pointerId, here);
}

function up(e: PointerEvent): void {
  const last = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  if (writes === e.pointerId) {
    writes = null;
    hand?.up();
    return;
  }
  if (!last || !stage || moved || fingers.size || e.type === 'pointercancel' || e.timeStamp - started > 600) return;
  const [x, y] = stage.at(...place(e));
  const at = now();
  // A finger is some twenty pixels wide, whatever is below it.
  const near = e.pointerType === 'mouse' ? 170 : (22 * stage.view.wide) / Math.max(1, frame.value!.clientWidth);
  emit('touch', lesson.board.pages[stage.shown(lesson, at)]!.touch(x, y, at, near), x, y);
}

/** A line that can be touched looks like it. */
function hover(e: PointerEvent): void {
  if (hand || !stage || fingers.size || e.pointerType !== 'mouse') return;
  const [x, y] = stage.at(...place(e));
  const at = now();
  const stroke = lesson.board.pages[stage.shown(lesson, at)]!.touch(x, y, at, 170);
  over.value = !!stroke;
  emit('over', stroke);
}

function wheel(e: WheelEvent): void {
  if (!stage || (!e.ctrlKey && look.value === 'whole')) return;
  e.preventDefault();
  const here = place(e);
  if (e.ctrlKey) stage.grip(here, here, Math.exp(-e.deltaY * 0.006));
  else stage.grip([0.5, 0.5], [0.5 - e.deltaX / 900, 0.5 - e.deltaY / 500], 1);
  if (stage.view.wide >= 15990) stage.show('whole');
  look.value = stage.look;
}

const watcher = new ResizeObserver(size);
let stop = () => {};
onMounted(() => {
  stop = begin(
    canvas.value!,
    (slate) => {
      [stage, ready.value] = [new Stage(slate), true];
      watcher.observe(frame.value!);
      size();
      canvas.value!.addEventListener('wheel', wheel, { passive: false });
      draw();
    },
    (why) => (broken.value = why),
  );
});
onBeforeUnmount(() => {
  cancelAnimationFrame(turn);
  watcher.disconnect();
  stop();
});

/** Where something on the board is on the page, in hundredths. */
function spot(x: number, y: number): { left: string; top: string } {
  if (!ready.value || !stage) return { left: '0', top: '0' };
  const { view, high } = stage;
  return { left: `${(0.5 + (x - view.x) / view.wide) * 100}%`, top: `${(0.5 + (y - view.y) / high) * 100}%` };
}
/** So many pixels of the page are as wide as a unit of the board. */
const unit = () => (ready.value && frame.value ? frame.value.clientWidth / stage!.view.wide : 0);
defineExpose({ show, spot, unit });
</script>

<template>
  <div class="board" :class="{ framed, whole }">
    <div ref="frame" class="slate dark">
      <canvas
        ref="canvas"
        role="img"
        :aria-label="label"
        :class="{ over, hand: !!hand, near: look !== 'whole' }"
        @pointerdown="down"
        @pointermove="(move($event), hover($event))"
        @pointerup="up"
        @pointercancel="up"
      />
      <p v-if="broken" class="broken">{{ broken }}</p>
      <div ref="chalk" class="chalk" aria-hidden="true">
        <svg viewBox="0 0 60 60" width="60" height="60">
          <g class="piece">
            <path d="m2 58 6.500-14L46 6.500a5.300 5.300 0 0 1 7.500 7.500L16 51.500z" fill="var(--chalk)" />
            <path d="M16 51.500 53.500 14a5.300 5.300 0 0 0-2-8.700L10.500 46.500z" fill="#000" opacity=".16" />
          </g>
          <g class="cloth">
            <path d="M8 34 40 8l14 15-32 26z" fill="#e2b95c" />
            <path d="m8 34 14 15v7L8 41zM22 49l32-26v7L22 56z" fill="#b98d35" />
          </g>
        </svg>
      </div>
      <canvas v-show="look !== 'whole'" ref="map" class="map" width="176" height="99" aria-hidden="true" />
      <div v-if="look === 'free'" class="looks">
        <button type="button" @click="show(small ? 'follow' : 'whole')">
          <Icon :name="small ? 'follow' : 'large'" :size="18" />{{ small ? 'Follow the chalk' : 'Whole board' }}
        </button>
      </div>
      <button
        v-else-if="small && !still"
        type="button"
        class="change"
        :aria-label="look === 'whole' ? 'Follow the chalk' : 'Whole board'"
        @click="show(look === 'whole' ? 'follow' : 'whole')"
      >
        <Icon :name="look === 'whole' ? 'follow' : 'large'" :size="20" />
      </button>
      <slot name="over" />
    </div>
    <div v-if="framed" class="ledge"><slot name="ledge" /></div>
    <p v-if="captions" class="said" :class="{ still }" aria-live="off">
      {{ still ? 'This is the board at the end. Press play to see it being written.' : said }}
    </p>
  </div>
</template>

<style scoped>
.board {
  --edge-wide: 12px;
  width: 100%;
}
.slate {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background: var(--slate);
}
.framed .slate {
  box-sizing: content-box;
  width: calc(100% - var(--edge-wide) * 2);
  border: var(--edge-wide) solid var(--wood);
  border-bottom-width: 7px;
  border-radius: 4px 4px 0 0;
  background-clip: padding-box;
}
/* Where the pieces of the frame meet, and where the slate lies in it. */
.framed .slate::after {
  content: '';
  position: absolute;
  inset: 0;
  box-shadow:
    inset 0 0 0 1.5px rgb(0 0 0 / 0.5),
    inset 0 5px 12px rgb(0 0 0 / 0.35);
  pointer-events: none;
}
canvas {
  width: 100%;
  height: 100%;
}
.slate > canvas:first-child {
  touch-action: pan-y pinch-zoom;
}
canvas.near,
canvas.hand {
  touch-action: none !important;
}
canvas.over {
  cursor: pointer;
}
canvas.hand {
  cursor: crosshair;
}
.broken {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
}
.chalk {
  position: absolute;
  top: -40px;
  left: 0;
  width: 42px;
  height: 42px;
  opacity: 0;
  pointer-events: none;
  filter: drop-shadow(3px 5px 3px rgb(0 0 0 / 0.45));
  transition: opacity 0.2s;
}
.chalk svg {
  width: 42px;
  height: 42px;
}
.chalk .cloth,
.chalk.sponge .piece {
  display: none;
}
.chalk.sponge .cloth {
  display: inline;
}
.chalk.sponge {
  margin: 16px 0 0 -20px;
}
.map {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 104px;
  height: auto;
  border: 1px solid rgb(255 255 255 / 0.35);
  border-radius: 3px;
  pointer-events: none;
  transition: opacity 0.2s;
}
.map.low {
  top: auto;
  right: auto;
  bottom: 10px;
  left: 10px;
}
.map.shy {
  opacity: 0;
}
.looks {
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.looks button,
.change {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 6px;
  background: rgb(255 255 255 / 0.93);
  color: var(--line);
  font-weight: 600;
  pointer-events: auto;
}
.change {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 42px;
  padding: 0;
  justify-content: center;
}
.ledge {
  position: relative;
  min-height: 15px;
  border-radius: 0 0 5px 5px;
  background: linear-gradient(#caa77b 0 4px, var(--wood-dark) 4px 5px, #a37e53 5px);
  box-shadow: 0 9px 16px rgb(15 59 56 / 0.24);
}
.said {
  display: grid;
  align-content: center;
  min-height: 3em;
  margin-top: 9px;
  padding: 0 4px;
  font-size: 1.0625rem;
  line-height: 1.42;
  text-align: center;
  text-wrap: balance;
}
.said.still {
  color: var(--soft);
}
@media (max-width: 699px) {
  .board {
    --edge-wide: 7px;
  }
  .board:not(.whole) .slate {
    aspect-ratio: 4 / 3.3;
  }
}
</style>
