<script setup lang="ts">
// A week on a wall. A click into an empty place plans a class there, and a class can be pulled to another time. While it is
// in the hand, it says who would be kept away.
import { computed, onBeforeUnmount, reactive, ref, useTemplateRef } from 'vue';
import { clash, DAY_LONG, hour, midnight, shortDate } from '../lib/say';
import type { ClassCard, Clash } from '../lib/types';
import Icon from '../ui/Icon.vue';
import { colour } from './courses';
import { type Block, blocks, dayAfter, hours, minuteOf, moment, SNAP } from './week';

const { classes, first, now, why, ask, only } = defineProps<{
  classes: ClassCard[];
  /** The midnight before Monday. */
  first: number;
  now: number;
  /** What is wrong with a class, by its id. */
  why: Map<number, string[]>;
  /** What the school says about another time for a class. */
  ask: (card: ClassCard, starts: number) => Promise<Clash[]>;
  /** The course that somebody looks at. The others step back. */
  only: number;
}>();
const emit = defineEmits<{ look: [card: ClassCard]; plan: [at: number]; move: [card: ClassCard, starts: number] }>();

const span = computed(() => hours(classes));
const rows = computed(() => Array.from({ length: span.value.to - span.value.from }, (_, i) => span.value.from + i));
const all = computed(() => blocks(classes, first));
const days = computed(() => Array.from({ length: 7 }, (_, i) => dayAfter(first, i)));
const today = computed(() => days.value.indexOf(midnight(now)));
const line = computed(() => minuteOf(now) - span.value.from * 60);
const place = (one: { start: number; long: number }) => ({ '--at': one.start - span.value.from * 60, '--long': one.long });
const state = (card: ClassCard) => (card.state === 'on' ? 'It is on now.' : card.state === 'over' ? 'It is over.' : '');
/** For those who hear the page: what stands there, also when there is no room for it, and the day. */
const spoken = (card: ClassCard) =>
  [
    `${card.title} ${hour(card.starts)}, ${card.minutes} minutes`,
    card.teacher ? `${card.in}, ${card.teacher}` : card.in,
    state(card).replace(/\.$/, ''),
    ...(why.get(card.id) ?? []),
    shortDate(card.starts),
  ]
    .filter(Boolean)
    .join('. ');

const plate = useTemplateRef<HTMLElement>('plate');
/** The day and the minute under the pointer. */
function under(x: number, y: number): { day: number; minute: number } {
  const box = plate.value!.getBoundingClientRect();
  const day = Math.max(0, Math.min(6, Math.floor(((x - box.left) / box.width) * 7)));
  return { day, minute: span.value.from * 60 + ((y - box.top) / box.height) * (span.value.to - span.value.from) * 60 };
}

// ---- an empty place -------------------------------------------------------------------------------------------------------------------

const spot = ref<{ day: number; start: number } | null>(null);
/** The half hour under the pointer, unless it is over already. */
function empty(e: PointerEvent | MouseEvent): { day: number; start: number } | null {
  if (held.value || (e.target as Element).closest('.block')) return null;
  const { day, minute } = under(e.clientX, e.clientY);
  const start = Math.floor(minute / 30) * 30;
  return moment(days.value[day]!, start) > now ? { day, start } : null;
}
function hover(e: PointerEvent): void {
  if (e.pointerType !== 'touch') spot.value = empty(e);
}
function plan(e: MouseEvent): void {
  const here = grip.moved ? null : empty(e);
  if (here) emit('plan', moment(days.value[here.day]!, here.start));
}

// ---- a class in the hand --------------------------------------------------------------------------------------------------------------

const held = ref<{
  card: ClassCard;
  long: number;
  day: number;
  start: number;
  at: number;
  over: boolean;
  said: Clash[] | null;
} | null>(null);
const grip = reactive({ x: 0, y: 0, top: 0, moved: false });
let timer: ReturnType<typeof setTimeout> | undefined;
let block: Block | null = null;

function grab(e: PointerEvent, one: Block): void {
  if (one.card.state !== 'planned' || e.button !== 0 || e.pointerType === 'touch') return;
  block = one;
  Object.assign(grip, { x: e.clientX, y: e.clientY, top: under(e.clientX, e.clientY).minute - one.start, moved: false });
  addEventListener('pointermove', drag);
  addEventListener('pointerup', drop);
  addEventListener('pointerup', settle, { once: true });
  addEventListener('pointercancel', letGo);
  addEventListener('keydown', escape, true);
}
/** The browser makes a click of the end of a pull, on whatever lies there. That click is none. */
const settle = () => setTimeout(() => (grip.moved = false));
function drag(e: PointerEvent): void {
  if (!block || (!grip.moved && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 5)) return;
  // The place it is pulled from would otherwise stay as large as the class that somebody looks at.
  if (!grip.moved) (document.activeElement as HTMLElement | null)?.blur();
  [grip.moved, spot.value] = [true, null];
  const { card, long } = block;
  const { day, minute } = under(e.clientX, e.clientY);
  const start = Math.max(
    span.value.from * 60,
    Math.min(span.value.to * 60 - card.minutes, Math.round((minute - grip.top) / SNAP) * SNAP),
  );
  const at = moment(days.value[day]!, start);
  if (held.value?.at === at) return;
  held.value = { card, long, day, start, at, over: at < now, said: null };
  clearTimeout(timer);
  if (at < now || at === card.starts) return;
  timer = setTimeout(async () => {
    const said = await ask(card, at).catch(() => null);
    if (held.value?.at === at) held.value.said = said;
  }, 110);
}
function letGo(): void {
  removeEventListener('pointermove', drag);
  removeEventListener('pointerup', drop);
  removeEventListener('pointercancel', letGo);
  removeEventListener('keydown', escape, true);
  clearTimeout(timer);
  [block, held.value] = [null, null];
}
function drop(): void {
  const last = held.value;
  letGo();
  if (last && !last.over && last.at !== last.card.starts) emit('move', last.card, last.at);
}
function escape(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.stopPropagation();
  letGo();
}
function look(card: ClassCard): void {
  if (!grip.moved) emit('look', card);
}
onBeforeUnmount(letGo);
</script>

<template>
  <div class="week" :class="{ holding: held }" :style="{ '--hours': rows.length }">
    <div class="heads">
      <div v-for="(day, i) in days" :key="day" :class="{ today: i === today }">
        <span>{{ shortDate(day).split(' ')[0]!.replace(',', '') }}</span>
        <b class="numbers">{{ new Date(day * 1000).getDate() }}</b>
        <button
          v-if="day + DAY_LONG > now"
          type="button"
          :aria-label="`Plan a class on ${shortDate(day)}`"
          title="Plan a class"
          @click="emit('plan', moment(day, Math.max(18 * 60, i === today ? Math.ceil((minuteOf(now) + 5) / 30) * 30 : 0)))"
        >
          <Icon name="plus" :size="17" />
        </button>
      </div>
    </div>
    <ol class="clock numbers" aria-hidden="true">
      <li v-for="row in rows" :key="row" :class="{ behind: today >= 0 && Math.abs(line - (row - span.from) * 60) < 14 }">
        {{ row }}:00
      </li>
    </ol>
    <div ref="plate" class="plate-of-days" @pointermove="hover" @pointerleave="spot = null" @click="plan">
      <i
        v-for="i in 7"
        :key="i"
        class="day"
        :class="{ today: i - 1 === today, past: today >= 0 ? i - 1 < today : days[6]! < now }"
      />
      <span v-if="spot" class="spot numbers" :style="{ '--day': spot.day, ...place({ start: spot.start, long: 30 }) }"
        ><Icon name="plus" :size="15" />{{ hour(moment(days[spot.day]!, spot.start)) }}</span
      >
      <button
        v-for="one in all"
        :key="one.card.id"
        type="button"
        class="block"
        :class="[
          one.card.state,
          {
            clash: why.has(one.card.id),
            gone: held?.card.id === one.card.id,
            aside: only && only !== one.card.course,
            short: one.long < 40,
            low: one.start + one.long > span.to * 60 - 100,
          },
        ]"
        :style="{ '--day': one.day, '--lane': one.lane, '--lanes': one.lanes, '--paint': colour(one.card.slug), ...place(one) }"
        :aria-label="spoken(one.card)"
        @pointerdown="grab($event, one)"
        @click.stop="look(one.card)"
      >
        <b>{{ one.card.title }}</b>{{ ' ' }}
        <span class="numbers"
          >{{ hour(one.card.starts) }}<span class="more">, {{ one.card.minutes }} minutes</span></span
        >
        <span class="more"
          >{{ one.card.in }}<template v-if="one.card.teacher">, {{ one.card.teacher }}</template></span
        >
        <span v-if="state(one.card)" class="more">{{ state(one.card) }}</span>
        <span v-for="reason in why.get(one.card.id)" :key="reason" class="more reason">{{ reason }}</span>
        <Icon v-if="why.has(one.card.id)" name="info" :size="16" />
      </button>
      <div
        v-if="held"
        class="block held"
        :class="{ clash: held.over || held.said?.length }"
        :style="{ '--day': held.day, '--lane': 0, '--lanes': 1, '--paint': colour(held.card.slug), ...place(held) }"
      >
        <b class="numbers">{{ hour(held.at) }}</b>
        <span v-if="held.over">This time is over.</span>
        <template v-else-if="held.said"
          ><span v-for="one in held.said" :key="one.class + one.what">{{ clash(one) }}</span
          ><span v-if="!held.said.length">Nobody is kept away.</span></template
        >
        <span v-else>{{ held.card.title }}</span>
      </div>
      <div
        v-if="today >= 0 && line >= 0 && line <= rows.length * 60"
        class="now"
        :style="{ '--at': line, '--day': today }"
        aria-hidden="true"
      >
        <b class="numbers">{{ hour(now) }}</b><i />
      </div>
    </div>
  </div>
</template>

<style scoped>
.week {
  --minute: calc(var(--row) / 60);
  --row: clamp(50px, calc((100dvh - 236px) / var(--hours)), 74px);
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr);
  user-select: none;
}
.heads {
  display: grid;
  grid-column: 2;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.heads div {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-height: 38px;
  padding: 7px 4px 5px 9px;
}
.heads b {
  font: 560 1.2rem/1 var(--display);
}
.heads .today {
  border-radius: 5px 5px 0 0;
  background: var(--low);
  color: #fff;
}
.heads button {
  display: grid;
  align-self: center;
  place-items: center;
  width: 28px;
  height: 28px;
  margin: -4px 0 -4px auto;
  border-radius: 4px;
  opacity: 0;
}
.heads div:hover button,
.heads button:focus-visible {
  opacity: 1;
}
.heads button:hover {
  background: rgb(31 90 85 / 0.14);
}
.heads .today button:hover {
  background: rgb(255 255 255 / 0.2);
}
.clock li {
  height: var(--row);
  padding-right: 9px;
  color: var(--soft);
  font-size: 0.8125rem;
  line-height: 0;
  text-align: right;
}
.clock li:first-child {
  line-height: 14px;
}
/* The time that it is now stands there. */
.behind {
  visibility: hidden;
}
.plate-of-days {
  position: relative;
  height: calc(var(--row) * var(--hours));
  border: 1px solid var(--edge);
  border-radius: 0 0 5px 5px;
  background: repeating-linear-gradient(
      transparent 0 calc(var(--row) / 2 - 1px),
      #edf3f0 0 calc(var(--row) / 2),
      transparent 0 calc(var(--row) - 1px),
      var(--rule) 0 var(--row)
    )
    var(--paper);
  cursor: copy;
}
.day {
  position: absolute;
  top: 0;
  bottom: 0;
  width: calc(100% / 7);
  border-left: 1px solid var(--rule);
}
.day:first-of-type {
  border-left: 0;
}
.day:nth-of-type(2) {
  left: calc(100% / 7);
}
.day:nth-of-type(3) {
  left: calc(200% / 7);
}
.day:nth-of-type(4) {
  left: calc(300% / 7);
}
.day:nth-of-type(5) {
  left: calc(400% / 7);
}
.day:nth-of-type(6) {
  left: calc(500% / 7);
}
.day:nth-of-type(7) {
  left: calc(600% / 7);
}
.day.today {
  background: rgb(31 90 85 / 0.055);
}
.day.past {
  background: rgb(157 181 171 / 0.13);
  cursor: default;
}
.block,
.spot {
  position: absolute;
  top: calc(var(--at) * var(--minute) + 1px);
  left: calc(100% / 7 * (var(--day) + var(--lane, 0) / var(--lanes, 1)) + 3px);
  width: calc(100% / 7 / var(--lanes, 1) - 6px);
  min-height: calc(var(--long) * var(--minute) - 2px);
}
.block {
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  overflow: hidden;
  height: calc(var(--long) * var(--minute) - 2px);
  padding: 2px 6px 2px 10px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--paint) 4px, color-mix(in oklab, var(--paint) 21%, #fff) 0);
  font-size: 0.8125rem;
  line-height: 1.2;
  cursor: grab;
  transition: opacity 0.15s;
}
.block b {
  display: block;
  overflow: hidden;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.block > * {
  flex: none;
}
.block > span {
  display: block;
}
.block.short:not(:hover, :focus-visible, .held) > span {
  display: none;
}
.block .more {
  display: none;
}
@container (max-width: 58px) {
  .block > .numbers {
    display: none;
  }
}
/* Whoever looks at a class sees all of it. */
.block:hover,
.block:focus-visible {
  z-index: 4;
  height: auto;
  min-width: 168px;
  padding-bottom: 7px;
  box-shadow: 0 4px 14px rgb(15 59 56 / 0.28);
}
.block:hover b,
.block:focus-visible b {
  padding-right: 16px;
  white-space: normal;
}
.block:hover .more,
.block:focus-visible .more {
  display: inline;
}
.block:hover > .more,
.block:focus-visible > .more {
  display: block;
}
.block:hover:nth-child(n),
.block:focus-visible {
  max-width: 240px;
}
/* At the end of the day it grows upwards. */
.low:hover,
.low:focus-visible {
  top: auto;
  bottom: calc(100% - (var(--at) + var(--long)) * var(--minute) + 1px);
}
.over {
  background: linear-gradient(90deg, var(--paint) 4px, color-mix(in oklab, var(--paint) 9%, #fff) 0);
  color: var(--soft);
  cursor: pointer;
}
.on::after {
  content: 'On now';
  position: absolute;
  top: 3px;
  right: 3px;
  padding: 0 6px;
  border-radius: 3px;
  background: var(--on);
  color: #fff;
  font-weight: 600;
}
.clash {
  box-shadow: inset 0 0 0 2px #c79a12;
}
.block svg {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px;
  border-radius: 50%;
  background: var(--mark);
}
.block:hover svg,
.block:focus-visible svg {
  top: 3px;
  bottom: auto;
}
.reason {
  margin-top: 3px;
  font-weight: 600;
}
.clash:hover,
.clash:focus-visible {
  box-shadow:
    inset 0 0 0 2px #c79a12,
    0 4px 14px rgb(15 59 56 / 0.28);
}
.aside {
  opacity: 0.25;
}
.gone {
  opacity: 0.35;
}
.holding,
.holding * {
  cursor: grabbing !important;
}
.holding .block:not(.held) {
  pointer-events: none;
}
.held {
  z-index: 6;
  height: auto;
  box-shadow: 0 8px 22px rgb(15 59 56 / 0.35);
  pointer-events: none;
}
.held.clash {
  box-shadow:
    inset 0 0 0 2px #c79a12,
    0 8px 22px rgb(15 59 56 / 0.35);
}
.spot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 1.5px dashed var(--low);
  border-radius: 4px;
  background: rgb(255 255 255 / 0.85);
  color: var(--low);
  font-size: 0.8125rem;
  font-weight: 600;
  pointer-events: none;
}
.now {
  position: absolute;
  z-index: 3;
  top: calc(var(--at) * var(--minute));
  inset-inline: 0;
  border-top: 1px solid rgb(20 33 31 / 0.3);
  pointer-events: none;
}
.now i {
  position: absolute;
  top: -2px;
  left: calc(100% / 7 * var(--day));
  width: calc(100% / 7);
  height: 3px;
  background: var(--ink);
}
.now b {
  position: absolute;
  top: -9px;
  right: 100%;
  padding: 0 6px;
  border-radius: 3px 0 0 3px;
  background: var(--ink);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 18px;
}
@media (max-width: 1100px) {
  .heads button {
    display: none;
  }
}
/* On paper no day is today, and nothing is over. */
@media print {
  .week {
    --row: calc(130mm / var(--hours));
    page: week;
    break-inside: avoid;
    print-color-adjust: exact;
  }
  .now,
  .spot,
  .heads button,
  .block svg {
    display: none;
  }
  .behind {
    visibility: visible;
  }
  .block {
    padding-block: 1px;
    background: linear-gradient(90deg, var(--paint) 4px, color-mix(in oklab, var(--paint) 21%, #fff) 0);
    box-shadow: none;
    color: inherit;
    font-size: 7.6pt;
  }
  .heads .today,
  .day.today,
  .day.past {
    background: none;
    color: inherit;
  }
  .block > .numbers > .more {
    display: inline;
  }
}
</style>
