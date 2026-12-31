<script setup lang="ts">
// The class from the other side: the chalk, the voice, and what comes back from the room.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useTemplateRef } from 'vue';
import BoardView, { type Hand } from '../board/BoardView.vue';
import { width as widthOf } from '../board/hand';
import { HIGH, WIDE } from '../board/ink';
import { BOARD, VOICE } from '../board/lane';
import { CHALKS } from '../board/stage';
import { useLoad } from '../lib/load';
import { note } from '../lib/notes';
import { clock, count } from '../lib/say';
import type { TeachCourse } from '../lib/types';
import { Mic, NoVoice } from '../sound/mic';
import { SOUND } from '../sound/track';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import Sign from '../ui/Sign.vue';
import type { Attended } from './attend';
import Frame from './Frame.vue';
import { fromFile, Screen, type Shot } from './share';
import Timeline, { type Mark } from './Timeline.vue';
import Tray from './Tray.vue';
import VoteDesk from './VoteDesk.vue';
import { Writer } from './writer';

const { room } = defineProps<{ room: Attended }>();
const { card, lesson, line, view, state, pens, clock: times } = room;
const course = useLoad<TeachCourse>(() => (card.value ? `/api/teach/courses/${card.value.course}` : null));
const questions = computed(
  () =>
    course.data.value?.lessons.find((one) => one.id === card.value?.lesson)?.questions.filter((one) => one.kind === 'one') ?? [],
);

const writer = new Writer(lesson.value, {
  get lanes() {
    return line.value!.lanes;
  },
  now: () => line.value!.now(),
  writes: (lane) => !!line.value?.writes(lane),
  wrote: room.grew,
});
const may = computed(() => pens.value[BOARD] === 1);
const now = () => line.value?.now() ?? 0;

// ---- chalk -------------------------------------------------------------------------------------------------------------------------------

type Tool = 'chalk' | 'sponge' | 'letters' | 'line';
const SIZES = [
  { name: 'Thin', chalk: 44, sponge: 380, letters: 360 },
  { name: 'Middle', chalk: 62, sponge: 720, letters: 520 },
  { name: 'Thick', chalk: 100, sponge: 1500, letters: 820 },
] as const;
const [tool, colour, size] = [ref<Tool>('chalk'), ref(0), ref(1)];
const board = useTemplateRef<InstanceType<typeof BoardView>>('board');
const chalk = () => {
  const { chalk: thin, sponge } = SIZES[size.value]!;
  const wipes = tool.value === 'sponge';
  return { colour: colour.value, width: wipes ? sponge : thin, sponge: wipes };
};
function take(n: number): void {
  colour.value = n;
  if (tool.value === 'sponge') tool.value = 'chalk';
}

/** A line that is pulled from one point to another, before it is on the board. */
const pulled = ref<{ from: [number, number]; to: [number, number] } | null>(null);
let shift = false;
/** A text that is typed, and where it will stand. */
const typed = ref<{ x: number; y: number; text: string } | null>(null);
const typing = useTemplateRef<HTMLTextAreaElement>('typing');
let place: [x: number, y: number] | null = null;

const hand: Hand = {
  down(x, y, p) {
    if (tool.value === 'letters') place = [x, y];
    else if (tool.value === 'line' || shift) pulled.value = { from: [x, y], to: [x, y] };
    else writer.down(x, y, p, chalk());
  },
  move(points) {
    if (place) return;
    if (pulled.value) pulled.value.to = [points.at(-1)!.x, points.at(-1)!.y];
    else writer.move(points);
  },
  up() {
    if (place) {
      // Only now, because a browser gives the focus to whatever the mouse was pressed on.
      const [x, y] = place;
      place = null;
      if (typed.value) finishText();
      typed.value = { x, y: Math.min(HIGH - 200, y + SIZES[size.value]!.letters * 0.35), text: '' };
      return void nextTick(() => typing.value?.focus());
    }
    if (!pulled.value) return writer.up();
    const { from, to } = pulled.value;
    pulled.value = null;
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 120) writer.path([from, to], { ...chalk(), sponge: false });
  },
  cancel() {
    const drawn = !place && !pulled.value;
    [place, pulled.value] = [null, null];
    if (!drawn) return;
    writer.up();
    writer.undo();
  },
};

function finishText(): void {
  const one = typed.value;
  typed.value = null;
  if (one?.text.trim())
    writer.text(one.text.trimEnd(), one.x, one.y, SIZES[size.value]!.letters, {
      colour: colour.value,
      width: Math.max(44, Math.min(72, 30 + SIZES[size.value]!.letters * 0.052)),
      sponge: false,
    });
}
const typedStyle = computed(() => {
  if (!typed.value || !board.value) return {};
  const unit = board.value.unit();
  const { x, y, text } = typed.value;
  const { letters } = SIZES[size.value]!;
  const long = Math.max(6, ...text.split('\n').map((row) => widthOf(row, letters, 'tech') / letters + 1));
  return {
    ...board.value.spot(x, y - letters * 0.98),
    fontSize: `${letters * unit}px`,
    lineHeight: 1.45,
    width: `${long * letters * unit}px`,
    color: CHALKS[colour.value],
    maxWidth: `${(WIDE - x) * unit}px`,
  };
});

// ---- boards ------------------------------------------------------------------------------------------------------------------------------

const pages = computed(() => (times.stamp, void turned.value, lesson.value.board.pages.length));
const turned = ref(0);
const front = computed(() => (times.stamp, void turned.value, lesson.value.board.turns.at(-1)!.page));
function turn(to: number | null): void {
  writer.page(to);
  turned.value++;
}

// ---- charts, pictures, and the screen ----------------------------------------------------------------------------------------------------

const hangs = ref(false);
const screen = shallowRef<Screen | null>(null);
const charts = computed(
  () => (
    times.stamp,
    void turned.value,
    lesson.value.board.page.charts.filter((chart) => chart.to > 1e8).map((chart) => chart.slug)
  ),
);
const SLUGS = ['moon', 'palm', 'electricity', 'patterns', 'bread', 'sound'];
const own = computed(() => [...SLUGS].sort((a, b) => Number(b === card.value?.slug) - Number(a === card.value?.slug)));

/** Hangs something on the right of the board, as large as it fits. */
function hang(name: string, shape: number, most = 6200): void {
  const w = Math.min(most, (HIGH - 700) / shape);
  writer.hang(name, WIDE - w - 450, 350, w);
  turned.value++;
  hangs.value = false;
}
function down(name: string): void {
  writer.unhang(name);
  turned.value++;
}
async function picture(file: Blob | null | undefined): Promise<void> {
  if (!file) return;
  try {
    const { bytes, wide, high } = await fromFile(file);
    if (!writer.shows) return note('Another device shows pictures at the moment.', { bad: true });
    hang(writer.picture(bytes, wide, high), high / wide, 9000);
  } catch (error) {
    note(error instanceof Error ? error.message : 'This picture cannot be read.', { bad: true });
  }
}
async function share(): Promise<void> {
  if (screen.value) return stopSharing();
  let name: string | null = null;
  const show = ({ bytes, wide, high }: Shot) => {
    const n = name ? Number(name.slice(1)) : undefined;
    const first = !name;
    name = writer.picture(bytes, wide, high, n);
    shared = name;
    if (first) hang(name, high / wide, 14_600);
  };
  try {
    screen.value = await Screen.open(show, () => stopSharing());
  } catch {
    note('The screen was not shared.', { bad: true });
  }
}
let shared: string | null = null;
function stopSharing(): void {
  screen.value?.close();
  screen.value = null;
  if (shared) down(shared);
  shared = null;
}
function paste(e: ClipboardEvent): void {
  const file = [...(e.clipboardData?.files ?? [])].find((one) => one.type.startsWith('image/'));
  if (!file) return;
  e.preventDefault();
  void picture(file);
}

// ---- voice -------------------------------------------------------------------------------------------------------------------------------

const mic = shallowRef<Mic | null>(null);
const opening = ref(false);
const level = ref(0);
let meter: ReturnType<typeof setInterval> | undefined;
async function speak(): Promise<void> {
  if (mic.value) return quiet();
  opening.value = true;
  const from = line.value!;
  if (pens.value[VOICE] !== 1) from.ask(VOICE);
  try {
    mic.value = await Mic.open(
      () => from.now(),
      (at, body) => {
        if (!from.writes(VOICE)) return;
        from.lanes[VOICE]!.write(at, SOUND, body);
        lesson.value.read(VOICE, from.lanes[VOICE]!);
        room.grew();
      },
    );
    meter = setInterval(() => (level.value = mic.value?.level ?? 0), 80);
  } catch (error) {
    note(error instanceof NoVoice ? error.message : 'The microphone does not work.', { bad: true });
  } finally {
    opening.value = false;
  }
}
function quiet(): void {
  clearInterval(meter);
  mic.value?.close();
  mic.value = null;
  level.value = 0;
}

// ---- where people got lost -----------------------------------------------------------------------------------------------------------------

/** Those who said it within a few seconds could not follow the same thing. */
const lost = computed(() => {
  const groups: { at: number; many: number }[] = [];
  for (const at of view.value?.lost ?? []) {
    const last = groups.at(-1);
    if (last && at - last.at < 9000) last.many++;
    else groups.push({ at, many: 1 });
  }
  return groups;
});
/** For two minutes the place on the board glows at which the chalk was then. */
const glows = computed(() => {
  void times.stamp;
  const { board: chalked } = lesson.value;
  return lost.value.flatMap(({ at, many }) => {
    if (times.edge - at > 120_000) return [];
    const n = chalked.shown(at);
    const stroke = n === front.value ? chalked.pages[n]!.strokes.findLast((one) => !one.sponge && one.from <= at) : undefined;
    if (!stroke) return [];
    const i = (stroke.first + stroke.count - 1) * 12;
    const { pieces } = chalked.pages[n]!;
    return [{ at, many, x: pieces[i + 2]!, y: pieces[i + 3]! }];
  });
});
const marks = computed((): Mark[] => [
  ...lost.value.map(({ at, many }): Mark => ({ at, kind: 'lost', text: `${count(many, 'learner')} could not follow` })),
  ...(view.value?.vote ? [{ at: view.value.vote.at, kind: 'vote', text: view.value.vote.text } satisfies Mark] : []),
  ...(view.value?.asked ?? []).map(([, one]): Mark => ({ at: one.at, kind: 'ask', text: `${one.name}: ${one.text}` })),
]);

const ends = ref(false);
function end(): void {
  ends.value = false;
  quiet();
  stopSharing();
  line.value?.flush();
  setTimeout(() => room.say('end'), 150);
}

// ---- keys ----------------------------------------------------------------------------------------------------------------------------------

function key(e: KeyboardEvent): void {
  shift = e.shiftKey;
  if (
    e.type === 'keyup' ||
    /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) ||
    (e.target as HTMLElement).closest('dialog')
  )
    return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return writer.undo();
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tools: Record<string, Tool> = { c: 'chalk', s: 'sponge', t: 'letters', l: 'line' };
  const lower = e.key.toLowerCase();
  if (/^[1-5]$/.test(e.key)) take(Number(e.key) - 1);
  else if (lower in tools) {
    e.preventDefault();
    tool.value = tools[lower]!;
  }
}
/** Closing the window by mistake would leave a class without a teacher. */
const stay = (e: BeforeUnloadEvent) => mic.value && e.preventDefault();
onMounted(() => {
  addEventListener('keydown', key);
  addEventListener('keyup', key);
  addEventListener('paste', paste);
  addEventListener('beforeunload', stay);
});
onBeforeUnmount(() => {
  removeEventListener('keydown', key);
  removeEventListener('keyup', key);
  removeEventListener('paste', paste);
  removeEventListener('beforeunload', stay);
  writer.close();
  quiet();
  screen.value?.close();
});
const people = reactive({ all: false });
</script>

<template>
  <Frame back="/teach" :title="card?.title ?? ''" :sub="card?.in ?? ''">
    <template #top>
      <span class="tag on numbers">On, {{ clock(times.edge) }}</span>
      <button type="button" class="btn light tight" @click="ends = true">End the class</button>
    </template>

    <BoardView
      ref="board"
      :lesson="lesson"
      :now="now"
      :hand="may ? hand : null"
      label="Your board"
      class="mine"
      :data-tool="tool"
      @dragover.prevent
      @drop.prevent="picture($event.dataTransfer?.files[0])"
    >
      <template #ledge
        ><Tray :colour="colour" :sponge="tool === 'sponge'" :off="!may" @colour="take" @sponge="tool = 'sponge'"
      /></template>
      <template #over>
        <svg v-if="pulled" class="pulled" :viewBox="`0 0 ${WIDE} ${HIGH}`" preserveAspectRatio="none" aria-hidden="true">
          <line
            :x1="pulled.from[0]"
            :y1="pulled.from[1]"
            :x2="pulled.to[0]"
            :y2="pulled.to[1]"
            :stroke="CHALKS[colour]"
            stroke-width="40"
            stroke-dasharray="160 90"
          />
        </svg>
        <i v-for="glow in glows" :key="glow.at" class="glow" :style="board?.spot(glow.x, glow.y)"
          ><b v-if="glow.many > 1">{{ glow.many }}</b></i
        >
        <textarea
          v-if="typed"
          ref="typing"
          v-model="typed.text"
          class="typed"
          :style="typedStyle"
          :rows="typed.text.split('\n').length"
          aria-label="Text for the board"
          spellcheck="false"
          @keydown.enter.exact.prevent="finishText"
          @keydown.esc="typed = null"
          @blur="finishText"
        />
        <div v-if="!may && state === 'open'" class="taken">
          <p>Your other device has the chalk.</p>
          <button type="button" class="btn light" @click="line?.ask(BOARD)">Write here</button>
        </div>
      </template>
    </BoardView>

    <div class="tools">
      <button type="button" class="btn mic" :class="{ light: !mic }" :disabled="opening" :aria-pressed="!!mic" @click="speak">
        <Icon :name="mic ? 'mic' : 'micoff'" />{{ mic ? 'They hear you' : 'Speak' }}
        <i v-if="mic" :style="{ width: `${Math.max(0, level * 1.35 - 0.35) * 100}%` }" />
      </button>
      <div class="group" role="group" aria-label="How thick">
        <button
          v-for="(one, i) in SIZES"
          :key="one.name"
          type="button"
          :aria-pressed="size === i"
          :aria-label="one.name"
          :title="one.name"
          @click="size = i"
        >
          <i class="dot" :style="{ height: `${4 + i * 4}px` }" />
        </button>
      </div>
      <div class="group" role="group" aria-label="Tools">
        <button type="button" :aria-pressed="tool === 'chalk'" title="Chalk (C)" aria-label="Chalk" @click="tool = 'chalk'">
          <Icon name="chalk" />
        </button>
        <button
          type="button"
          :aria-pressed="tool === 'letters'"
          title="Type, and the hand writes it (T)"
          aria-label="Letters"
          @click="tool = 'letters'"
        >
          <Icon name="letters" />
        </button>
        <button
          type="button"
          :aria-pressed="tool === 'line'"
          title="Straight line (L, or hold Shift)"
          aria-label="Straight line"
          @click="tool = 'line'"
        >
          <Icon name="line" />
        </button>
      </div>
      <div class="group" role="group" aria-label="Changes">
        <button type="button" :disabled="!may" title="Take back the last line (Ctrl Z)" aria-label="Undo" @click="writer.undo()">
          <Icon name="undo" />
        </button>
        <button type="button" :disabled="!may" title="Wipe the whole board" aria-label="Wipe" @click="writer.wipe()">
          <Icon name="wipe" />
        </button>
      </div>
      <div class="group boards" role="group" aria-label="Boards">
        <button
          v-for="n in pages"
          :key="n"
          type="button"
          :disabled="!may"
          :aria-pressed="front === n - 1"
          :aria-label="`Board ${n}`"
          @click="turn(n - 1)"
        >
          {{ n }}
        </button>
        <button
          type="button"
          :disabled="!may || pages > 200"
          title="A new board. The others stay."
          aria-label="New board"
          @click="turn(null)"
        >
          <Icon name="plus" :size="18" />
        </button>
      </div>
      <button type="button" class="btn light" :disabled="!may" @click="hangs = true"><Icon name="chart" />Hang</button>
      <button v-if="screen" type="button" class="btn" @click="stopSharing"><Icon name="screen" />Stop screen</button>
    </div>
    <Timeline class="line" :lesson="lesson" :now="times.edge" :long="times.long" :marks="marks" :stamp="times.stamp" />

    <template #side>
      <p v-if="state === 'broken'" class="sheet-paper say wait">
        <Icon name="again" /> The line is broken. Go on, nothing is lost: it is sent as soon as the line is back.
      </p>
      <div v-if="view" class="sheet-paper say">
        <VoteDesk :vote="view.vote" :here="view.here" :questions="questions" @say="room.say" />
      </div>
      <div v-if="view && (view.word || view.hands.length)" class="sheet-paper say">
        <div v-if="view.word" class="word">
          <Sign :name="view.word.sign" :size="38" />
          <p>
            <b>{{ view.word.name }}</b><br /><span class="soft small">has the word</span>
          </p>
          <button type="button" class="btn light tight" @click="room.say({ word: null })">Thank you</button>
        </div>
        <ul v-if="view.hands.length" class="hands">
          <li v-for="one in view.hands" :key="one.id">
            <Sign :name="one.sign" :size="34" /><span>{{ one.name }}</span>
            <button type="button" class="btn tight" :class="{ light: !!view.word }" @click="room.say({ word: one.id })">
              Give the word
            </button>
          </li>
        </ul>
      </div>
      <div v-if="view?.asked.length" class="sheet-paper say">
        <h3>Questions</h3>
        <ul class="asked">
          <li v-for="[n, one] in view.asked" :key="n">
            <p>
              {{ one.text }} <span class="soft small">{{ one.name }}, {{ clock(one.at) }}</span>
            </p>
            <button type="button" class="btn light tight" aria-label="Answered" title="Answered" @click="room.say({ done: n })">
              <Icon name="check" :size="17" />
            </button>
          </li>
        </ul>
      </div>
      <div v-if="lost.length" class="sheet-paper say">
        <h3>Could not follow</h3>
        <ul class="gone numbers">
          <li v-for="one in lost.slice(-4).toReversed()" :key="one.at">
            <i />{{ count(one.many, 'learner') }} at {{ clock(one.at) }}
          </li>
        </ul>
        <p class="soft small">The place on the board glows for two minutes.</p>
      </div>
      <div v-if="view" class="sheet-paper say">
        <button type="button" class="here" :aria-expanded="people.all" @click="people.all = !people.all">
          <b class="numbers">{{ count(view.here, 'learner') }} here</b><Icon :name="people.all ? 'up' : 'down'" :size="18" />
        </button>
        <ul class="people" :class="{ all: people.all }">
          <li v-for="one in view.people ?? []" :key="one.id" :title="one.name">
            <Sign :name="one.sign" :size="30" /><span v-if="people.all">{{ one.name }}</span>
          </li>
        </ul>
        <p v-if="!view.here" class="soft">Nobody yet. The class finds you on the page Today.</p>
      </div>
    </template>

    <Sheet v-if="hangs" title="Hang something on the board" side :wide="460" @close="hangs = false">
      <div class="hang">
        <div class="ways">
          <label class="btn light"
            ><Icon name="picture" />A picture<input
              type="file"
              accept="image/*"
              class="unseen"
              @change="picture(($event.target as HTMLInputElement).files?.[0])"
          /></label>
          <button type="button" class="btn light" @click="(share(), (hangs = false))">
            <Icon name="screen" />{{ screen ? 'Stop the screen' : 'Your screen' }}
          </button>
        </div>
        <p class="soft small">
          You can also paste a picture, or drop one on the board. The screen goes out as pictures, whenever something on it
          changes, and you can write on it.
        </p>
        <h3>Wall charts</h3>
        <ul>
          <li v-for="slug in own" :key="slug">
            <button type="button" @click="charts.includes(slug) ? down(slug) : hang(slug, 4 / 3)">
              <img :src="`/charts/${slug}.webp`" alt="" loading="lazy" />{{ charts.includes(slug) ? 'Take it down' : 'Hang it' }}
            </button>
          </li>
        </ul>
        <template v-for="name in charts" :key="name">
          <button v-if="name.startsWith('#')" type="button" class="btn light tight" @click="down(name)">
            Take down picture {{ name.slice(1) }}
          </button>
        </template>
      </div>
    </Sheet>
    <Sheet v-if="ends" title="End the class?" :wide="440" @close="ends = false">
      <p>Whoever is behind hears the rest. Everybody can listen to it again, and the board stays as it is.</p>
      <template #foot>
        <button type="button" class="btn light" @click="ends = false">Go on</button>
        <button type="button" class="btn" @click="end">End the class</button>
      </template>
    </Sheet>
  </Frame>
</template>

<style scoped>
.mine {
  --rest: 330px;
}
.mine[data-tool='letters'] :deep(canvas.hand) {
  cursor: text;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 12px;
  margin-top: 20px;
}
.group {
  display: flex;
  border: 1.5px solid var(--edge);
  border-radius: 6px;
  background: var(--paper);
}
.group button {
  display: grid;
  place-items: center;
  min-width: 42px;
  height: 39px;
  color: var(--line);
  font-weight: 600;
}
.group button + button {
  border-left: 1px solid var(--rule);
}
.group button:hover:not(:disabled) {
  background: var(--faint);
}
.group button[aria-pressed='true'] {
  background: var(--low);
  color: #fff;
}
.group button:disabled {
  opacity: 0.45;
}
.dot {
  width: 22px;
  border-radius: 5px;
  background: currentcolor;
}
.mic {
  position: relative;
  overflow: hidden;
  min-width: 150px;
}
.mic i {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 4px;
  background: var(--mark);
}
.line {
  margin-top: 6px;
}
.pulled {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.typed {
  position: absolute;
  min-height: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  outline: 1.5px dashed rgb(255 255 255 / 0.5) !important;
  background: transparent;
  font-family: var(--text);
  resize: none;
  overflow: hidden;
}
.glow {
  position: absolute;
  width: 74px;
  height: 74px;
  margin: -37px 0 0 -37px;
  border-radius: 50%;
  background: radial-gradient(rgb(207 58 34 / 0.75), rgb(207 58 34 / 0) 68%);
  pointer-events: none;
}
.glow b {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
  font-style: normal;
}
.taken {
  position: absolute;
  bottom: 18px;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 8px 8px 16px;
  border-radius: 6px;
  background: var(--paper);
}
.say {
  display: grid;
  gap: 12px;
  padding: 16px 17px;
}
.wait {
  grid-template-columns: auto minmax(0, 1fr);
  background: var(--mark-pale);
}
.word,
.hands li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  line-height: 1.25;
}
.hands,
.asked {
  display: grid;
  gap: 9px;
}
.asked li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  line-height: 1.4;
}
.gone li {
  display: flex;
  align-items: center;
  gap: 9px;
}
.gone i {
  width: 9px;
  height: 9px;
  rotate: 45deg;
  border-radius: 2px;
  background: var(--wrong);
}
.here {
  display: flex;
  justify-content: space-between;
}
.people {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.people.all {
  display: grid;
}
.people.all li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hang {
  display: grid;
  gap: 14px;
}
.ways {
  display: flex;
  gap: 8px;
}
.hang ul {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px 12px;
}
.hang li button {
  display: grid;
  gap: 5px;
  width: 100%;
  color: var(--low);
  font-size: var(--small);
  font-weight: 600;
  text-align: center;
}
.hang li img {
  aspect-ratio: 3 / 4;
  width: 100%;
  background: #17191a;
}
</style>
