<script setup lang="ts">
// The questions that are about to be forgotten, one card after the other.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import QuestionCard from '../../course/QuestionCard.vue';
import { post } from '../../lib/api';
import { useLoad } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, DAY_LONG, day } from '../../lib/say';
import type { Given, Review, Verdict } from '../../lib/types';
import Icon from '../../ui/Icon.vue';

const { data: review, error, reload } = useLoad<Review>(() => '/api/learn/review');
const at = ref(0);
const points = ref<number[]>([]);
const [verdict, given, busy] = [ref<Verdict | null>(null), ref<Given | null>(null), ref(false)];
const cards = computed(() => review.value?.cards ?? []);
const card = computed(() => cards.value[at.value]);
const right = computed(() => points.value.filter((one) => one >= 0.99).length);
let shown = 0;
watch(card, () => (shown = Date.now()), { immediate: true });

async function answer(what: Given): Promise<void> {
  busy.value = true;
  const said = await attempt(() =>
    post<Verdict>(`/api/learn/questions/${card.value!.id}`, { given: what, seconds: (Date.now() - shown) / 1000, review: true }),
  );
  busy.value = false;
  if (!said) return;
  [verdict.value, given.value] = [said, what];
  points.value[at.value] = said.points;
  await nextTick();
  document.querySelector<HTMLElement>('#on')?.focus({ preventScroll: true });
}
function next(): void {
  [verdict.value, given.value] = [null, null];
  at.value++;
  scrollTo({ top: 0 });
}
async function more(): Promise<void> {
  await reload();
  [at.value, points.value] = [0, []];
}
const key = (e: KeyboardEvent) =>
  e.key === 'Enter' && verdict.value && !(e.target as Element).closest('button, a, input') && next();
onMounted(() => addEventListener('keydown', key));
onBeforeUnmount(() => removeEventListener('keydown', key));

/** The next two weeks, from today on. */
const days = computed(() => {
  const by = new Map(review.value?.days ?? []);
  const today = Date.now() / 1000;
  return Array.from({ length: 14 }, (_, i) => ({ at: today + i * DAY_LONG, many: by.get(i) ?? 0 }));
});
const most = computed(() => Math.max(1, ...days.value.map((one) => one.many)));
const over = ref<number | null>(null);
</script>

<template>
  <p v-if="error" class="sheet-paper none">{{ error }}</p>
  <div v-if="review" class="review">
    <section>
      <template v-if="card">
        <header>
          <h1>Review</h1>
          <p class="numbers">{{ at + 1 }} of {{ cards.length }}</p>
        </header>
        <ol class="marks" aria-hidden="true">
          <li
            v-for="(one, i) in cards"
            :key="one.id"
            :class="{ right: (points[i] ?? -1) >= 0.99, wrong: (points[i] ?? 1) < 0.99, here: i === at }"
          />
        </ol>
        <div class="pile" :class="{ last: at === cards.length - 1 }">
          <div :key="card.id" class="card">
            <p class="soft small">
              {{ card.in
              }}<template v-if="card.times">, asked {{ card.times === 1 ? 'once' : `${card.times} times` }} before</template>
            </p>
            <QuestionCard :question="card" :given="given" :verdict="verdict" :busy="busy" keys @answer="answer" />
            <button v-if="verdict" id="on" type="button" class="btn on" @click="next">
              {{ at === cards.length - 1 ? 'That was the last one' : 'Next' }}<Icon name="right" />
            </button>
          </div>
        </div>
      </template>
      <div v-else-if="points.length" class="card end">
        <h1>{{ right }} of {{ points.length }}</h1>
        <p>
          {{
            right === points.length
              ? 'You knew all of them.'
              : `${count(points.length - right, 'question comes', 'questions come')} back tomorrow. The others have time.`
          }}
        </p>
        <div class="two">
          <button
            v-if="(review.days[0]?.[0] === 0 ? review.days[0][1] : 0) > cards.length"
            type="button"
            class="btn"
            @click="more"
          >
            There are more
          </button>
          <RouterLink to="/learn" class="btn light">That is enough for today</RouterLink>
        </div>
      </div>
      <div v-else class="card end">
        <h1>Nothing to repeat</h1>
        <p>
          {{
            review.all
              ? 'A question comes back shortly before you would forget it, and not earlier. Today there is none.'
              : 'Questions that you have answered in a lesson come here, shortly before you would forget them.'
          }}
        </p>
        <RouterLink to="/learn" class="btn">Back to the courses</RouterLink>
      </div>
    </section>

    <aside v-if="review.all">
      <h2>What comes back when</h2>
      <p class="soft small">
        You know {{ count(review.all, 'question') }}. Whatever was easy stays away for weeks, and what you got wrong is here again
        tomorrow.
      </p>
      <div
        class="days"
        role="img"
        :aria-label="`Today ${days[0]!.many} questions, tomorrow ${days[1]!.many}`"
        @pointerleave="over = null"
      >
        <div v-for="(one, i) in days" :key="i" @pointerenter="over = i">
          <i :class="{ today: i === 0 }" :style="{ height: `${(one.many / most) * 100}%` }" />
        </div>
      </div>
      <p class="legend soft small numbers">
        <template v-if="over === null"><span>today</span><span>in two weeks</span></template>
        <span v-else
          >{{ day(days[over]!.at) }}: <b>{{ count(days[over]!.many, 'question') }}</b></span
        >
      </p>
    </aside>
  </div>
</template>

<style scoped>
.none {
  padding: 18px;
}
.review {
  display: grid;
  grid-template-columns: minmax(0, 680px) minmax(220px, 300px);
  align-items: start;
  gap: clamp(30px, 6vw, 90px);
}
header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
header p {
  color: var(--soft);
  font-size: 1.06rem;
}
.marks {
  display: flex;
  gap: 3px;
  margin: 12px 0 20px;
}
.marks li {
  flex: 1;
  height: 7px;
  border-radius: 1.5px;
  background: #bdd2c8;
}
.marks .here {
  background: var(--ink);
}
.marks .right {
  background: var(--right);
}
.marks .wrong {
  background: #cf7a6e;
}
/* The cards that are still to come lie below. */
.pile {
  position: relative;
}
.pile::before,
.pile::after {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  border: 1px solid var(--edge);
  border-radius: 5px;
  background: #f7faf8;
  rotate: 1.1deg;
}
.pile::after {
  rotate: -0.8deg;
}
.last::before,
.last::after {
  display: none;
}
.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  padding: clamp(18px, 3vw, 32px);
  border: 1px solid var(--edge);
  border-radius: 5px;
  background: var(--paper);
}
.on {
  justify-self: end;
}
.end {
  justify-items: start;
}
.end h1 {
  font-size: 2.6rem;
}
.two {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
aside {
  display: grid;
  gap: 8px;
  margin-top: 6px;
}
.days {
  display: grid;
  grid-template-columns: repeat(14, 1fr);
  height: 128px;
  margin-top: 8px;
  border-bottom: 1.5px solid var(--ink);
}
.days div {
  display: flex;
  align-items: end;
  padding: 0 1.5px;
}
.days div:hover {
  background: rgb(255 255 255 / 0.6);
}
.days i {
  width: 100%;
  min-height: 1px;
  border-radius: 3px 3px 0 0;
  background: #8cb0a4;
}
.days .today {
  background: var(--low);
}
.legend {
  display: flex;
  justify-content: space-between;
}
.legend b {
  color: var(--ink);
}
@media (prefers-reduced-motion: no-preference) {
  .card {
    animation: turn 0.22s ease-out;
  }
  @keyframes turn {
    from {
      opacity: 0;
      transform: translateX(26px) rotate(1deg);
    }
  }
}
@media (max-width: 1023px) {
  .review {
    grid-template-columns: minmax(0, 680px);
  }
}
@media (max-width: 599px) {
  .card {
    padding: 16px 14px;
  }
}
</style>
