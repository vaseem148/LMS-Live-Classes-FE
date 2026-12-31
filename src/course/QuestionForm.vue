<script setup lang="ts">
// A question as its teacher writes it, and next to it what the learners will see.
import { computed, reactive, ref, watch } from 'vue';
import { post, put, why } from '../lib/api';
import { note } from '../lib/notes';
import { count } from '../lib/say';
import type { EditQuestion, Given, Kind, Verdict } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import { CHARTS } from './charts';
import { draft, KINDS, lacks, mark, shown, written } from './draft';
import Lines from './Lines.vue';
import QuestionCard from './QuestionCard.vue';

const {
  question = null,
  slug,
  course,
  lesson,
} = defineProps<{
  question?: EditQuestion | null;
  slug: string;
  course: number;
  /** None for a question that comes only in the final test. */
  lesson: number | null;
}>();
const emit = defineEmits<{ close: []; done: [] }>();
const form = reactive(draft(question ?? undefined));
const [tried, busy, error] = [ref(false), ref(false), ref('')];
const missing = computed(() => lacks(form));

function kind(to: Kind): void {
  form.kind = to;
  if (to === 'one') form.right = form.right.slice(0, 1);
}
function right(i: number): void {
  if (form.kind === 'one') form.right = [i];
  else form.right = form.right.includes(i) ? form.right.filter((one) => one !== i) : [...form.right, i];
}
/** The numbers of the right ones move up when an option above them goes away. */
const dropped = (i: number) => (form.right = form.right.filter((one) => one !== i).map((one) => (one > i ? one - 1 : one)));
function pair(add: number, i = form.left.length): void {
  form.left.splice(i, add ? 0 : 1, ...(add ? [''] : []));
  form.match.splice(i, add ? 0 : 1, ...(add ? [''] : []));
}
function touch(e: MouseEvent): void {
  const box = (e.currentTarget as Element).getBoundingClientRect();
  const part = (value: number) => Math.round(value * 1000) / 10;
  form.at = [part((e.clientX - box.left) / box.width), part((e.clientY - box.top) / box.height)];
}
function nudge(e: KeyboardEvent): void {
  const step = (
    { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>
  )[e.key];
  if (!step) return;
  e.preventDefault();
  const [x, y] = form.at ?? [50, 50];
  form.at = [Math.max(0, Math.min(100, x + step[0])), Math.max(0, Math.min(100, y + step[1]))];
}

// What the learners see. Whenever something is changed, it is a new question again.
const seen = computed(() => shown(form, slug));
const face = computed(() => JSON.stringify(seen.value));
const [given, verdict] = [ref<Given | null>(null), ref<Verdict | null>(null)];
watch(face, () => ([given.value, verdict.value] = [null, null]));
const attempt = (what: Given) => ([given.value, verdict.value] = [what, mark(form, what)]);

async function save(): Promise<void> {
  tried.value = true;
  if (missing.value) return;
  [busy.value, error.value] = [true, ''];
  const what = written(form, slug);
  try {
    if (question) await put(`/api/teach/questions/${question.id}`, what);
    else await post(`/api/teach/courses/${course}/questions`, { lesson, what });
    note(question ? 'The question is changed.' : 'The question is in.');
    emit('done');
  } catch (problem) {
    error.value = why(problem);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <Sheet
    :title="question ? 'Change the question' : lesson ? 'A question for this lesson' : 'A question for the test'"
    side
    :wide="1040"
    @close="emit('close')"
  >
    <div class="both">
      <form id="question" @submit.prevent="save">
        <fieldset class="kinds">
          <legend class="unseen">What kind of question</legend>
          <label v-for="(name, one) in KINDS" :key="one" :class="{ mine: form.kind === one }">
            <input type="radio" class="unseen" name="kind" :checked="form.kind === one" @change="kind(one)" />{{ name }}
          </label>
        </fieldset>
        <p v-if="question?.answers && form.kind !== question.kind" class="warn">
          <Icon name="info" :size="18" />This makes another question of it. The {{ count(question.answers, 'answer') }} so far
          will be gone.
        </p>

        <label class="field"><span>Question</span><textarea v-model="form.text" rows="2" maxlength="600" /></label>

        <div v-if="form.kind === 'one' || form.kind === 'many'" class="field">
          <span>Answers, with a mark at {{ form.kind === 'one' ? 'the right one' : 'all the right ones' }}</span>
          <Lines v-slot="{ i }" v-model="form.options" name="Answer" more="One more answer" @drop="dropped">
            <input
              :type="form.kind === 'one' ? 'radio' : 'checkbox'"
              name="right"
              :checked="form.right.includes(i)"
              :aria-label="`Answer ${i + 1} is right`"
              @change="right(i)"
            />
          </Lines>
        </div>
        <div v-else-if="form.kind === 'number'" class="three">
          <label class="field"
            ><span>The number</span><input v-model="form.number" type="text" inputmode="decimal" maxlength="20"
          /></label>
          <label class="field"
            ><span>Give or take</span><input v-model="form.within" type="text" inputmode="decimal" maxlength="20"
          /></label>
          <label class="field"
            ><span>Unit</span><input v-model="form.unit" type="text" maxlength="20" placeholder="days"
          /></label>
        </div>
        <div v-else-if="form.kind === 'word'" class="field">
          <span>The word, and what else is right</span>
          <Lines v-model="form.words" name="Word" :least="1" :most="12" more="Another word for it" />
          <small>One wrong letter in a long word is forgiven.</small>
        </div>
        <div v-else-if="form.kind === 'order'" class="field">
          <span>The rows, in the right order</span>
          <Lines v-model="form.items" name="Row" more="One more row" />
        </div>
        <div v-else-if="form.kind === 'pairs'" class="field">
          <span>What belongs together</span>
          <ol class="pairs">
            <li v-for="(_, i) in form.left" :key="i">
              <input v-model="form.left[i]" type="text" maxlength="200" :aria-label="`Left ${i + 1}`" />
              <input v-model="form.match[i]" type="text" maxlength="200" :aria-label="`Right ${i + 1}`" />
              <button v-if="form.left.length > 2" type="button" :aria-label="`Remove pair ${i + 1}`" @click="pair(0, i)">
                <Icon name="close" :size="17" />
              </button>
            </li>
          </ol>
          <button v-if="form.left.length < 8" type="button" class="btn bare tight more" @click="pair(1)">
            <Icon name="plus" :size="17" />One more pair
          </button>
        </div>
        <div v-else class="spot">
          <div class="field">
            <span>Touch the right place</span>
            <button
              type="button"
              :aria-label="`${CHARTS[slug]?.all} Move the ring with the arrow keys.`"
              @click="touch"
              @keydown="nudge"
            >
              <img :src="`/charts/${slug}-s.webp`" alt="" width="480" height="640" />
              <i
                v-if="form.at"
                :style="{
                  left: `${form.at[0] - form.wide}%`,
                  top: `${form.at[1] - form.wide}%`,
                  width: `${form.wide * 2}%`,
                  height: `${form.wide * 2}%`,
                }"
              />
            </button>
          </div>
          <label class="field"
            ><span>How near is near enough</span><input v-model.number="form.wide" type="range" min="2" max="20" step="0.5"
          /></label>
        </div>

        <label class="field"
          ><span>Why it is so</span><textarea v-model="form.why" rows="2" maxlength="900" /><small
            >Everybody reads this after the answer, also those who were right.</small
          ></label
        >
      </form>

      <section class="seen" aria-label="What learners see">
        <p class="soft small">What learners see. Try it.</p>
        <div class="sheet-paper">
          <QuestionCard v-if="!missing" :key="face" :question="seen" :given="given" :verdict="verdict" @answer="attempt">
            <template #after
              ><button type="button" class="btn light tight" @click="((given = null), (verdict = null))">
                <Icon name="again" :size="17" />Once more
              </button></template
            >
          </QuestionCard>
          <p v-else class="soft">{{ missing }}</p>
        </div>
      </section>
    </div>
    <template #foot>
      <p v-if="error || (tried && missing)" class="wrong" role="alert">{{ error || missing }}</p>
      <button type="button" class="btn light" @click="emit('close')">Never mind</button>
      <button form="question" class="btn" :disabled="busy">{{ question ? 'Save it' : 'Put it in' }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.both {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
  align-items: start;
  gap: 32px;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
fieldset {
  margin: 0;
  padding: 0;
  border: 0;
}
.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.kinds label {
  position: relative;
  padding: 7px 12px;
  border: 1.5px solid var(--edge);
  border-radius: 5px;
  font-size: 0.9375rem;
  cursor: pointer;
}
.kinds label:hover {
  background: var(--faint);
}
.kinds .mine {
  border-color: var(--low);
  background: var(--low);
  color: #fff;
}
.kinds label:has(:focus-visible) {
  outline: 3px solid var(--line);
  outline-offset: 2px;
}
.warn {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 5px;
  background: var(--mark-pale);
}
textarea {
  min-height: 66px;
}
.field > :deep(ol) input:not([type='text']) {
  justify-self: center;
}
.three {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.pairs {
  display: grid;
  gap: 7px;
}
.pairs li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) 34px;
  gap: 7px;
}
.pairs button {
  display: grid;
  place-items: center;
  border-radius: 5px;
  color: var(--soft);
}
.pairs button:hover {
  background: var(--wall);
  color: var(--wrong);
}
.more {
  justify-self: start;
}
.spot {
  display: grid;
  grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
  align-items: end;
  gap: 20px;
}
.spot button {
  position: relative;
  display: block;
  overflow: hidden;
  background: #17150f;
  cursor: crosshair;
}
.spot i {
  position: absolute;
  border: 3px dashed #8ee0a8;
  border-radius: 50%;
  pointer-events: none;
}
.seen {
  position: sticky;
  top: 0;
  display: grid;
  gap: 8px;
  padding: 14px;
  border-radius: 6px;
  background: var(--wall);
}
.seen .sheet-paper {
  padding: 18px;
}
.wrong {
  flex: 1;
  align-self: center;
  min-width: 200px;
  color: var(--wrong);
}
@media (max-width: 899px) {
  .both {
    grid-template-columns: minmax(0, 1fr);
  }
  .seen {
    position: static;
  }
}
@media (max-width: 559px) {
  .spot {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
