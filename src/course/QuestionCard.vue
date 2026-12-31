<script setup lang="ts">
// A question, in each of the seven ways in which one can be asked. The right answer comes from the server, after somebody
// has given one.
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue';
import { count, letter, list } from '../lib/say';
import type { Given, Question, Verdict } from '../lib/types';
import Icon from '../ui/Icon.vue';
import { CHARTS } from './charts';
import Rows from './Rows.vue';

const {
  question,
  verdict = null,
  given = null,
  busy = false,
  keys = false,
  test = false,
} = defineProps<{
  question: Question;
  verdict?: Verdict | null;
  given?: Given | null;
  busy?: boolean;
  /** The only question on the page, so the keyboard belongs to it. */
  keys?: boolean;
  /** In a test nobody hears at once whether it was right. */
  test?: boolean;
}>();
const emit = defineEmits<{ change: [given: Given]; answer: [given: Given] }>();

const rows = computed(() => question.kind === 'order' || question.kind === 'pairs');
const inOrder = () => question.options!.map((_, i) => i);
const mine = reactive<{ pick: number[]; text: string; at: [number, number] | null }>({ pick: [], text: '', at: null });
watch(
  () => question.id,
  () => {
    mine.pick = [...(given?.pick ?? (rows.value ? inOrder() : []))];
    mine.text = given?.text ?? '';
    mine.at = given?.at ?? null;
  },
  { immediate: true },
);
const told = computed((): Given => {
  if (question.kind === 'number' || question.kind === 'word') return { text: mine.text.trim() };
  if (question.kind === 'place') return { at: mine.at ?? undefined };
  return { pick: mine.pick };
});
/** Nobody ever gets the rows in the right order, so whoever has moved nothing has not answered yet. */
const ready = computed(() => {
  if (question.kind === 'number' || question.kind === 'word') return mine.text.trim() !== '';
  if (question.kind === 'place') return mine.at !== null;
  return rows.value ? mine.pick.some((item, i) => item !== i) : mine.pick.length > 0;
});
const shut = computed(() => !!verdict);

function change(): void {
  if (ready.value) emit('change', told.value);
}
function choose(i: number): void {
  if (shut.value) return;
  if (question.kind === 'one') mine.pick = [i];
  else mine.pick = mine.pick.includes(i) ? mine.pick.filter((one) => one !== i) : [...mine.pick, i].sort((a, b) => a - b);
  emit('change', told.value);
}
function order(next: number[]): void {
  mine.pick = next;
  change();
}
function tap(e: MouseEvent): void {
  if (shut.value) return;
  const box = (e.currentTarget as Element).getBoundingClientRect();
  const part = (value: number) => Math.round(value * 1000) / 10;
  mine.at = [part((e.clientX - box.left) / box.width), part((e.clientY - box.top) / box.height)];
  change();
}
/** Without a mouse the place is moved with the arrows. */
function nudge(e: KeyboardEvent): void {
  const steps: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
  const step = steps[e.key];
  if (!step || shut.value) return;
  e.preventDefault();
  const [x, y] = mine.at ?? [50, 50];
  mine.at = [Math.max(0, Math.min(100, x + step[0])), Math.max(0, Math.min(100, y + step[1]))];
  change();
}
function answer(): void {
  if (ready.value && !shut.value && !busy) emit('answer', told.value);
}

function key(e: KeyboardEvent): void {
  if (
    !keys ||
    shut.value ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    (e.target as Element).closest('input, textarea, select, dialog')
  )
    return;
  const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : e.key.length === 1 ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
  if ((question.kind === 'one' || question.kind === 'many') && n >= 0 && n < question.options!.length) choose(n);
  else if (e.key === 'Enter' && !(e.target as Element).closest('button, a')) answer();
}
onMounted(() => addEventListener('keydown', key));
onBeforeUnmount(() => removeEventListener('keydown', key));

// ---- afterwards ---------------------------------------------------------------------------------------------------------------------------

const state = (i: number) => {
  if (!verdict) return mine.pick.includes(i) ? 'mine' : '';
  const [right, picked] = [verdict.right.pick?.includes(i), mine.pick.includes(i)];
  return right ? (picked ? 'right' : 'missed') : picked ? 'wrong' : '';
};
const good = computed(() => (verdict && rows.value ? mine.pick.map((item, i) => verdict.right.pick?.[i] === item) : []));
const real = computed(() => {
  if (!verdict || verdict.points >= 0.99) return '';
  const { right } = verdict;
  if (question.kind === 'number') return `It is ${right.text} ${question.unit ?? ''}.`;
  if (question.kind === 'word') return `The word is “${right.text}”.`;
  return '';
});
const outcome = computed(() => {
  if (!verdict) return '';
  if (verdict.points >= 0.99) return 'Right';
  return verdict.points > 0.01 ? 'Partly right' : 'Not right';
});
const sorted = computed(() =>
  verdict && rows.value && verdict.points < 0.99 ? verdict.right.pick!.map((item) => question.options![item]!) : [],
);
const back = computed(() =>
  verdict?.days === undefined ? '' : `It comes back in ${count(Math.max(1, Math.round(verdict.days)), 'day')}.`,
);
</script>

<template>
  <form class="question" @submit.prevent="answer">
    <h2><slot name="before" />{{ question.text }}</h2>
    <p v-if="question.kind === 'many' && !shut" class="soft small">More than one can be right.</p>
    <p v-if="question.kind === 'pairs' && !shut" class="soft small">
      Move the right side until everything stands next to what it belongs to.
    </p>

    <div
      v-if="question.kind === 'one' || question.kind === 'many'"
      class="options"
      :role="question.kind === 'one' ? 'radiogroup' : 'group'"
      :aria-label="question.text"
    >
      <button
        v-for="(option, i) in question.options"
        :key="i"
        type="button"
        :class="[state(i), { shut }]"
        :role="question.kind === 'one' ? 'radio' : 'checkbox'"
        :aria-checked="mine.pick.includes(i)"
        :disabled="shut"
        @click="choose(i)"
      >
        <b :class="{ round: question.kind === 'one' }">{{ letter(i) }}</b>
        <span>{{ option }}</span>
        <Icon v-if="state(i) === 'right' || state(i) === 'missed'" name="check" />
        <Icon v-else-if="state(i) === 'wrong'" name="close" />
      </button>
    </div>

    <Rows
      v-else-if="rows"
      :items="question.options!"
      :order="mine.pick"
      :left="question.left"
      :shut="shut"
      :good="good"
      @order="order"
    />

    <p v-else-if="question.kind !== 'place'" class="line" :class="{ wide: question.kind === 'word' }">
      <input
        v-model="mine.text"
        type="text"
        :inputmode="question.kind === 'number' ? 'decimal' : 'text'"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        maxlength="80"
        :disabled="shut"
        :aria-label="question.text"
        @input="change"
      />
      <span v-if="question.unit">{{ question.unit }}</span>
    </p>

    <!-- The arrow keys do the same as the mouse. -->
    <button
      v-else
      type="button"
      class="place"
      :disabled="shut"
      :aria-label="`${CHARTS[question.chart!]?.all} Move the ring with the arrow keys.`"
      @click="tap"
      @keydown="nudge"
    >
      <img :src="`/charts/${question.chart}.webp`" alt="" width="1440" height="1920" />
      <i v-if="verdict?.right.at" class="there" :style="{ left: `${verdict.right.at[0]}%`, top: `${verdict.right.at[1]}%` }" />
      <i
        v-if="mine.at"
        :class="{ good: verdict && verdict.points > 0.5, bad: verdict && verdict.points < 0.5 }"
        :style="{ left: `${mine.at[0]}%`, top: `${mine.at[1]}%` }"
      />
    </button>

    <div v-if="verdict" class="verdict" :class="{ good: verdict.points >= 0.99 }" role="status">
      <p class="outcome"><Icon :name="verdict.points >= 0.99 ? 'check' : 'close'" :size="22" />{{ outcome }}</p>
      <p v-if="real">{{ real }}</p>
      <p v-if="sorted.length">{{ question.kind === 'order' ? 'The order is' : 'It would be' }}: {{ list(sorted) }}.</p>
      <p>
        {{ verdict.why }} <span v-if="back" class="soft">{{ back }}</span>
      </p>
      <slot name="after" />
    </div>
    <div v-else-if="!test" class="foot">
      <button class="btn" :disabled="!ready || busy">Answer</button>
    </div>
  </form>
</template>

<style scoped>
.question {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
h2 {
  font-size: 1.22rem;
  line-height: 1.3;
}
.options {
  display: grid;
  gap: 8px;
}
.options button {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 50px;
  padding: 8px 13px 8px 9px;
  border: 1.5px solid var(--edge);
  border-radius: 6px;
  background: var(--paper);
  line-height: 1.35;
}
.options button:not(.shut):hover {
  border-color: var(--low);
  background: var(--faint);
}
b {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  background: var(--wall);
  color: var(--line);
}
.round {
  border-radius: 50%;
}
.options .mine {
  border-color: var(--low);
  background: var(--low) !important;
  color: #fff;
}
.options .mine b {
  background: #fff;
}
.options .shut {
  cursor: default;
}
.options .right,
.options .missed {
  border-color: var(--right);
  background: var(--right-pale);
}
.options .missed {
  border-style: dashed;
}
.options .right b {
  background: var(--right);
  color: #fff;
}
.right svg,
.missed svg {
  color: var(--right);
}
.options .wrong {
  border-color: var(--wrong);
  background: var(--wrong-pale);
}
.options .wrong b {
  background: var(--wrong);
  color: #fff;
}
.wrong svg {
  color: var(--wrong);
}
.line {
  display: grid;
  grid-template-columns: 150px auto;
  align-items: baseline;
  justify-content: start;
  gap: 10px;
}
.line.wide {
  grid-template-columns: minmax(0, 340px);
}
.line input {
  min-height: 50px;
  font-size: 1.25rem;
}
.place {
  position: relative;
  width: min(100%, 420px);
  background: #17150f;
  cursor: crosshair;
}
.place i {
  position: absolute;
  width: 34px;
  height: 34px;
  margin: -17px 0 0 -17px;
  border: 4px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgb(0 0 0 / 0.6);
}
.place .there {
  width: 15%;
  height: auto;
  aspect-ratio: 1;
  margin: 0;
  translate: -50% -50%;
  border: 3px dashed #8ee0a8;
}
.place .good {
  border-color: #8ee0a8;
}
.place .bad {
  border-color: #ff9d8c;
}
.verdict {
  display: grid;
  justify-items: start;
  gap: 7px;
  padding: 14px 16px 15px;
  border-radius: 6px;
  background: var(--wrong-pale);
  line-height: 1.5;
}
.verdict.good {
  background: var(--right-pale);
}
.outcome {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--wrong);
  font: 600 1.13rem/1.2 var(--display);
}
.good .outcome {
  color: var(--right);
}
.foot {
  display: flex;
}
.foot .btn {
  min-width: 128px;
}
</style>
