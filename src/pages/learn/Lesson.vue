<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import LessonText from '../../course/LessonText.vue';
import { reading } from '../../course/markup';
import QuestionCard from '../../course/QuestionCard.vue';
import { post } from '../../lib/api';
import { useLoad } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, minutes } from '../../lib/say';
import type { Course, Given, Lesson, Progress, Verdict } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import WallChart from '../../ui/WallChart.vue';

const router = useRouter();
const id = Number(useRoute().params.id);
const { data: lesson, error } = useLoad<Lesson>(() => `/api/learn/lessons/${id}`);
const { data: course } = useLoad<Course>(() => (lesson.value ? `/api/learn/courses/${lesson.value.course.id}` : null));

const verdicts = reactive(new Map<number, Verdict>());
const given = reactive(new Map<number, Given>());
/** Goes up when a question is tried once more, so that its card begins anew. */
const turns = reactive(new Map<number, number>());
function keep(question: number, verdict: Verdict, what: Given): void {
  verdicts.set(question, verdict);
  given.set(question, what);
}
watch(lesson, (now) => {
  for (const { id, answer } of now?.questions ?? []) if (answer) keep(id, answer, answer.given);
});
const busy = ref(0);
const began = Date.now();
async function answer(question: number, what: Given): Promise<void> {
  busy.value = question;
  const verdict = await attempt(() =>
    post<Verdict>(`/api/learn/questions/${question}`, { given: what, seconds: (Date.now() - began) / 1000 }),
  );
  busy.value = 0;
  if (verdict) keep(question, verdict, what);
}
function again(question: number): void {
  verdicts.delete(question);
  given.delete(question);
  turns.set(question, (turns.get(question) ?? 0) + 1);
}

const open = computed(() => (lesson.value?.questions ?? []).filter((one) => !verdicts.has(one.id)).length);
async function done(): Promise<void> {
  const now = lesson.value!;
  const said = await attempt(() => post<{ progress: Progress }>(`/api/learn/lessons/${id}/done`));
  if (said)
    await router.push(now.after && !said.progress.ready ? `/learn/lessons/${now.after.id}` : `/learn/courses/${now.course.id}`);
}
</script>

<template>
  <p v-if="error" class="sheet-paper none">{{ error }}</p>
  <div v-if="lesson" class="lesson">
    <article class="sheet-paper">
      <header>
        <p class="soft">
          <RouterLink :to="`/learn/courses/${lesson.course.id}`">{{ lesson.course.title }}</RouterLink>, lesson
          {{ lesson.n + 1 }} of {{ lesson.of }}. {{ minutes(reading(lesson.body)).replace(/^./, (one) => one.toUpperCase()) }} to
          read.
        </p>
        <h1>{{ lesson.title }}</h1>
      </header>
      <LessonText :body="lesson.body" :slug="lesson.course.slug" />
      <section v-if="lesson.questions.length" class="questions" aria-label="Questions">
        <QuestionCard
          v-for="(question, i) in lesson.questions"
          :key="`${question.id} ${turns.get(question.id) ?? 0}`"
          :question="question"
          :given="given.get(question.id)"
          :verdict="verdicts.get(question.id)"
          :busy="busy === question.id"
          @answer="answer(question.id, $event)"
        >
          <template #before
            ><span class="number">{{ i + 1 }}</span></template
          >
          <template #after>
            <button
              v-if="(verdicts.get(question.id)?.points ?? 1) < 0.99"
              type="button"
              class="btn light tight"
              @click="again(question.id)"
            >
              <Icon name="again" :size="17" />Try it once more
            </button>
          </template>
        </QuestionCard>
      </section>
      <footer>
        <RouterLink v-if="lesson.before" :to="`/learn/lessons/${lesson.before.id}`" class="btn bare"
          ><Icon name="left" />{{ lesson.before.title }}</RouterLink
        >
        <div>
          <p v-if="open && !lesson.done" class="soft small">{{ count(open, 'question is', 'questions are') }} still open.</p>
          <button type="button" class="btn" :class="{ light: open && !lesson.done }" @click="done">
            {{ lesson.after ? `Go on to lesson ${lesson.n + 2}` : 'That was the last lesson' }}<Icon name="right" />
          </button>
        </div>
      </footer>
    </article>
    <aside>
      <RouterLink :to="`/learn/courses/${lesson.course.id}`" class="hang"
        ><WallChart :slug="lesson.course.slug" small
      /></RouterLink>
      <ol v-if="course" aria-label="Lessons of this course">
        <li v-for="(one, i) in course.lessons" :key="one.id" :class="{ here: one.id === id, done: one.done }">
          <b class="numbers"
            ><Icon v-if="one.done" name="check" :size="15" /><template v-else>{{ i + 1 }}</template></b
          >
          <RouterLink :to="`/learn/lessons/${one.id}`" :aria-current="one.id === id ? 'page' : undefined">{{
            one.title
          }}</RouterLink>
        </li>
      </ol>
    </aside>
  </div>
</template>

<style scoped>
.none {
  padding: 18px;
}
.lesson {
  display: grid;
  grid-template-columns: minmax(0, 800px) minmax(190px, 250px);
  align-items: start;
  gap: clamp(24px, 4vw, 64px);
}
article {
  padding: clamp(18px, 4.6vw, 56px) clamp(16px, 5.4vw, 68px) clamp(20px, 4vw, 44px);
}
header {
  margin-bottom: 1.7em;
}
h1 {
  margin-top: 6px;
  font-size: clamp(1.8rem, 1.3rem + 2vw, 2.7rem);
}
.questions {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 38px;
  margin-top: 46px;
  padding-top: 34px;
  border-top: 1.5px solid var(--ink);
}
.number {
  display: inline-grid;
  place-items: center;
  width: 1.65em;
  height: 1.65em;
  margin-right: 0.55em;
  border-radius: 4px;
  background: var(--mark);
  font: 700 0.95rem var(--text);
  vertical-align: 0.12em;
}
footer {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
  margin-top: 40px;
  padding-top: 24px;
  border-top: 1px solid var(--rule);
}
footer > div {
  display: grid;
  justify-items: end;
  gap: 8px;
  margin-left: auto;
}
footer .bare {
  margin-left: -10px;
  white-space: normal;
  text-align: left;
}
aside {
  position: sticky;
  top: 24px;
  display: grid;
  gap: 24px;
}
.hang {
  display: block;
  width: 78%;
}
ol {
  display: grid;
  gap: 2px;
}
li {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding: 6px 0;
  line-height: 1.3;
}
b {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 4px;
  background: var(--wall-deep);
  color: var(--line);
  font-size: var(--small);
}
.done b {
  background: var(--right-pale);
  color: var(--right);
}
.here b {
  background: var(--mark);
  color: var(--ink);
}
li a {
  color: var(--ink);
  text-decoration: none;
}
li a:hover {
  text-decoration: underline;
}
.here a {
  font-weight: 700;
}
@media (max-width: 1099px) {
  .lesson {
    grid-template-columns: minmax(0, 800px);
  }
  aside {
    position: static;
  }
  .hang {
    display: none;
  }
}
@media (max-width: 699px) {
  article {
    margin: -8px -8px 0;
  }
}
</style>
