<script setup lang="ts">
// A test. Every answer is kept by the server as soon as it is given, so a flat battery costs nothing but time.
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import QuestionCard from '../../course/QuestionCard.vue';
import { No, post, why } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt, note } from '../../lib/notes';
import { clock, count } from '../../lib/say';
import type { Course, Given, Test } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import Sheet from '../../ui/Sheet.vue';

const router = useRouter();
const id = Number(useRoute().params.id);
const { data: test, error, reload } = useLoad<Test>(() => `/api/learn/tests/${id}`);
const now = useNow(500);
const at = ref(0);
const given = reactive(new Map<number, Given>());
const keeping = reactive(new Set<number>());
watch(test, (one) =>
  one?.questions.forEach((question) => question.given && !given.has(question.id) && given.set(question.id, question.given)),
);

const over = computed(() => !!test.value?.ended);
const question = computed(() => test.value?.questions[at.value]);
const rest = computed(() => (test.value ? Math.max(0, test.value.until - now.value) : 0));
const open = computed(() => test.value?.questions.filter((one) => !given.has(one.id)).length ?? 0);

// ---- keeping the answers ------------------------------------------------------------------------------------------------------------------

const waiting = new Map<number, ReturnType<typeof setTimeout>>();
/** Answers that the school does not have, because the network was away. */
const unsent = reactive(new Set<number>());
async function keep(question: number): Promise<void> {
  clearTimeout(waiting.get(question));
  waiting.delete(question);
  keeping.add(question);
  try {
    await post(`/api/learn/tests/${id}`, { question, given: given.get(question) });
    unsent.delete(question);
  } catch (error) {
    const status = error instanceof No ? error.status : 0;
    if (status === 0 || status >= 500) unsent.add(question);
    else {
      unsent.delete(question);
      note(status === 404 ? 'Your teacher has just changed this question. It does not count any more.' : why(error), {
        bad: true,
      });
      await reload();
      go(at.value);
    }
  }
  keeping.delete(question);
}
/** While somebody is typing, not every letter is sent. */
function change(question: number, what: Given): void {
  given.set(question, what);
  clearTimeout(waiting.get(question));
  waiting.set(
    question,
    setTimeout(() => void keep(question), what.text === undefined ? 150 : 700),
  );
}
const all = () => Promise.all([...new Set([...waiting.keys(), ...unsent])].map(keep));
const again = setInterval(() => {
  if (over.value || !unsent.size || keeping.size) return;
  void (rest.value > 0 ? all() : end());
}, 3000);

const [asks, busy] = [ref(false), ref(false)];
async function end(): Promise<void> {
  if (busy.value) return;
  [asks.value, busy.value] = [false, true];
  await all();
  if (unsent.size) {
    busy.value = false;
    return note('There is no connection right now. Your answers stay here, and are sent as soon as there is one.', { bad: true });
  }
  const done = await attempt(() => post<Test>(`/api/learn/tests/${id}/end`));
  busy.value = false;
  if (done) [test.value, at.value] = [done, 0];
  scrollTo({ top: 0 });
}
watch(rest, (left) => test.value && !over.value && left <= 0 && void end());

function go(to: number): void {
  at.value = Math.max(0, Math.min((test.value?.questions.length ?? 1) - 1, to));
}
function leave(e: BeforeUnloadEvent): void {
  if (waiting.size || unsent.size) e.preventDefault();
}
onMounted(() => addEventListener('beforeunload', leave));
onBeforeUnmount(() => {
  clearInterval(again);
  removeEventListener('beforeunload', leave);
  if (!over.value) void all();
});

// ---- afterwards ----------------------------------------------------------------------------------------------------------------------------

const passed = computed(() => (test.value?.score ?? 0) >= (test.value?.pass ?? 100));
const { data: course } = useLoad<Course>(() => (over.value ? `/api/learn/courses/${test.value!.course}` : null));
async function certify(): Promise<void> {
  const made = await attempt(() => post<{ number: string }>(`/api/learn/courses/${test.value!.course}/certificate`));
  if (made) await router.push(`/learn/certificates/${made.number}`);
}
const state = (i: number) => {
  const one = test.value!.questions[i]!;
  if (one.answer) return one.answer.points >= 0.99 ? 'right' : one.answer.points > 0.01 ? 'part' : 'wrong';
  return given.has(one.id) ? 'done' : '';
};
</script>

<template>
  <div class="test">
    <header class="dark">
      <h1>{{ test?.in ?? 'Test' }}</h1>
      <p v-if="test && !over" class="time numbers" :class="{ soon: rest < 120 }">
        <Icon name="clock" :size="22" />{{ clock(rest * 1000) }}
      </p>
      <RouterLink v-else-if="test" :to="`/learn/courses/${test.course}`" class="btn light tight">Back to the course</RouterLink>
    </header>
    <main>
      <p v-if="error" class="sheet-paper none">{{ error }}</p>
      <template v-if="test">
        <section v-if="over" class="sheet-paper result" :class="{ passed }">
          <p class="score numbers">
            <b>{{ test.score }}</b> of 100
          </p>
          <div>
            <h2>{{ passed ? 'You have passed' : 'Not this time' }}</h2>
            <p v-if="passed">You needed {{ test.pass }} points.</p>
            <p v-else>
              You need {{ test.pass }} points. Look at the answers below. Every question comes back in your review, and tomorrow
              is another day.
            </p>
          </div>
          <template v-if="passed && course?.progress">
            <RouterLink v-if="course.progress.certificate" :to="`/learn/certificates/${course.progress.certificate}`" class="btn"
              ><Icon name="certificate" />Look at your certificate</RouterLink
            >
            <button v-else type="button" class="btn" @click="certify"><Icon name="certificate" />Get your certificate</button>
          </template>
        </section>

        <ol v-if="!over" class="numbers go" aria-label="Questions">
          <li v-for="(one, i) in test.questions" :key="one.id">
            <button
              type="button"
              :class="[state(i), { here: i === at }]"
              :aria-current="i === at ? 'step' : undefined"
              :aria-label="`Question ${i + 1}${given.has(one.id) ? ', answered' : ''}`"
              @click="go(i)"
            >
              {{ i + 1 }}
            </button>
          </li>
        </ol>
        <div v-if="!over && question" class="sheet-paper card">
          <QuestionCard
            :key="question.id"
            :question="question"
            :given="given.get(question.id)"
            keys
            test
            @change="change(question.id, $event)"
            @answer="go(at + 1)"
          />
          <footer>
            <button type="button" class="btn bare" :disabled="at === 0" @click="go(at - 1)"><Icon name="left" />Back</button>
            <span class="soft small" role="status">{{
              unsent.size
                ? 'No connection. It is sent later.'
                : keeping.size || waiting.size
                  ? 'Is being kept'
                  : given.has(question.id)
                    ? 'Kept'
                    : ''
            }}</span>
            <button v-if="at < test.questions.length - 1" type="button" class="btn" @click="go(at + 1)">
              Next<Icon name="right" />
            </button>
            <button v-else type="button" class="btn" :disabled="busy" @click="open ? (asks = true) : end()">Hand it in</button>
          </footer>
        </div>
        <p v-if="!over" class="early">
          <span class="soft small">You can go back and change an answer until you hand it in.</span>
          <button
            v-if="at < test.questions.length - 1"
            type="button"
            class="btn light tight"
            :disabled="busy"
            @click="open ? (asks = true) : end()"
          >
            Hand it in now
          </button>
        </p>

        <template v-if="over">
          <div v-for="(one, i) in test.questions" :key="one.id" class="sheet-paper card" :class="state(i)">
            <QuestionCard :question="one" :given="given.get(one.id)" :verdict="one.answer">
              <template #before
                ><span class="n">{{ i + 1 }}</span></template
              >
            </QuestionCard>
          </div>
        </template>
      </template>
    </main>
    <Sheet v-if="asks" title="Hand it in?" @close="asks = false">
      <p>
        {{ count(open, 'question has', 'questions have') }} no answer yet. There {{ rest < 120 ? 'is' : 'are' }}
        {{ rest < 60 ? 'less than a minute' : count(Math.floor(rest / 60), 'minute') }} left.
      </p>
      <template #foot>
        <button type="button" class="btn light" @click="asks = false">Go on with the test</button>
        <button type="button" class="btn" @click="end">Hand it in</button>
      </template>
    </Sheet>
  </div>
</template>

<style scoped>
.test {
  min-height: 100dvh;
}
header {
  position: sticky;
  z-index: 5;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 60px;
  padding: 8px var(--gap);
  border-bottom: 4px solid var(--line);
  background: var(--low);
  color: #fff;
}
h1 {
  overflow: hidden;
  font-size: 1.2rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.time {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 1.4rem;
  font-weight: 650;
}
.soon {
  padding: 1px 12px;
  border-radius: 5px;
  background: var(--mark);
  color: var(--ink);
}
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  max-width: 760px;
  margin: 0 auto;
  padding: 30px var(--gap) 60px;
}
.none {
  padding: 18px;
}
.go {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.go button {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1.5px solid var(--edge);
  border-radius: 5px;
  background: var(--paper);
  font-weight: 650;
}
.go .done {
  border-color: var(--low);
  background: var(--low);
  color: #fff;
}
.go .here {
  outline: 3px solid var(--mark);
  outline-offset: 1px;
}
.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 26px;
  padding: clamp(16px, 3.4vw, 34px);
}
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid var(--rule);
}
.early {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.result {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px 30px;
  padding: 24px 28px;
}
.score {
  color: var(--soft);
}
.score b {
  display: block;
  color: var(--ink);
  font: 640 4rem/1 var(--display);
}
.passed .score b {
  color: var(--right);
}
.n {
  display: inline-grid;
  place-items: center;
  width: 1.65em;
  height: 1.65em;
  margin-right: 0.55em;
  border-radius: 4px;
  background: var(--wall-deep);
  font: 700 0.95rem var(--text);
  vertical-align: 0.12em;
}
@media (max-width: 699px) {
  main {
    padding: 16px 10px 40px;
  }
  .go {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 4px;
  }
  .go button {
    width: 100%;
  }
  .result {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
