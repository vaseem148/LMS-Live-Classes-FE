<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import BeginSheet from '../../class/BeginSheet.vue';
import Answered from '../../course/Answered.vue';
import ClassBook from '../../course/ClassBook.vue';
import LessonDesk from '../../course/LessonDesk.vue';
import QuestionForm from '../../course/QuestionForm.vue';
import { post, remove } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, hour, shortDate, when } from '../../lib/say';
import type { ClassCard, EditQuestion, TeachCourse } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import PlanSheet from '../../ui/PlanSheet.vue';
import Sure from '../../ui/Sure.vue';
import WallChart from '../../ui/WallChart.vue';

const [route, router] = [useRoute(), useRouter()];
const id = Number(route.params.id);
const { data: course, error, reload } = useLoad<TeachCourse>(() => `/api/teach/courses/${id}`);
const now = useNow(30_000);

const PARTS = { lessons: 'Lessons', test: 'Final test', learners: 'Learners', classes: 'Classes' };
type Part = keyof typeof PARTS;
const part = computed((): Part => (String(route.query.show) in PARTS ? (route.query.show as Part) : 'lessons'));
const many = computed((): Record<Part, number> => ({
  lessons: course.value?.lessons.length ?? 0,
  test: course.value?.final.length ?? 0,
  learners: course.value?.learners.length ?? 0,
  classes: course.value?.classes.length ?? 0,
}));

// ---- the lessons --------------------------------------------------------------------------------------------------------------------------

const desk = useTemplateRef('desk');
/** What has been written since the course was loaded. */
const typed = reactive(new Map<number, { title: string; body: string }>());
const order = ref<number[]>([]);
watch(course, (now) => now && (order.value = now.lessons.map((one) => one.id)));
const lessons = computed(() =>
  order.value
    .flatMap((one) => course.value?.lessons.find((lesson) => lesson.id === one) ?? [])
    .map((one) => ({ ...one, ...typed.get(one.id) })),
);
const lesson = computed(() => lessons.value.find((one) => one.id === Number(route.query.lesson)) ?? lessons.value[0]);
const go = (to: number) => router.replace({ query: { lesson: to } });

const list = useTemplateRef<HTMLOListElement>('list');
const held = ref<number | null>(null);
let from = 0;
function grab(e: PointerEvent, one: number): void {
  if (e.button !== 0) return;
  (e.currentTarget as Element).setPointerCapture(e.pointerId);
  [held.value, from] = [one, order.value.indexOf(one)];
}
function drag(e: PointerEvent): void {
  if (held.value === null) return;
  const rows = [...list.value!.children].map((row) => row.getBoundingClientRect());
  const over = rows.findIndex((row) => e.clientY >= row.top && e.clientY < row.bottom);
  if (over >= 0) shift(held.value, over);
}
function shift(one: number, to: number): void {
  const rest = order.value.filter((other) => other !== one);
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, one);
  if (rest.join() !== order.value.join()) order.value = rest;
}
async function let_go(): Promise<void> {
  const one = held.value;
  held.value = null;
  if (one !== null && order.value.indexOf(one) !== from) await settle(one);
}
async function settle(one: number): Promise<void> {
  await attempt(() => post(`/api/teach/lessons/${one}/move`, { to: order.value.indexOf(one) }));
  await reload();
}
async function step(e: KeyboardEvent, one: number): Promise<void> {
  const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!by) return;
  e.preventDefault();
  const before = order.value.join();
  shift(one, order.value.indexOf(one) + by);
  if (order.value.join() !== before) await settle(one);
}
async function add(): Promise<void> {
  const made = await attempt(() => post<{ id: number }>(`/api/teach/courses/${id}/lessons`, { title: 'A new lesson', body: '' }));
  if (!made) return;
  await reload();
  await go(made.id);
  await nextTick();
  desk.value?.focus();
}

// ---- questions ----------------------------------------------------------------------------------------------------------------------------

const asks = ref<{ question: EditQuestion | null; lesson: number | null } | null>(null);
const gone = ref<{ what: 'lesson' | 'question' | 'class'; id: number; title: string; text: string } | null>(null);
function dropQuestion(one: EditQuestion): void {
  gone.value = {
    what: 'question',
    id: one.id,
    title: 'Delete this question?',
    text: `“${one.text}” ${one.answers ? `The ${count(one.answers, 'answer')} to it will be gone as well.` : 'Nobody has answered it yet.'}`,
  };
}
function dropLesson(): void {
  const one = lesson.value!;
  gone.value = {
    what: 'lesson',
    id: one.id,
    title: 'Delete this lesson?',
    text: `“${one.title}” goes away with its ${count(one.questions.length, 'question')} and with everything that learners have answered in it.`,
  };
}
function dropClass(one: ClassCard): void {
  gone.value = {
    what: 'class',
    id: one.id,
    title: 'Cancel this class?',
    text: `“${one.title}”, ${when(one.starts, now.value)}. Learners will not find it in their timetable any more.`,
  };
}
const drop = async () => {
  const one = gone.value!;
  const path = { lesson: 'lessons', question: 'questions', class: 'classes' }[one.what];
  await attempt(
    () => remove(`/api/teach/${path}/${one.id}`),
    `The ${one.what} is ${one.what === 'class' ? 'cancelled' : 'deleted'}.`,
  );
  gone.value = null;
  await reload();
};
function asked(): void {
  asks.value = null;
  void reload();
}
/** The questions that are answered wrong most often, from both ends of the course. */
const hard = computed(() =>
  lessons.value
    .flatMap((one, n) => one.questions.map((question) => ({ ...question, lesson: one.id, n: n + 1 })))
    .filter((one) => (one.answers ?? 0) >= 5 && one.share! < 0.6)
    .sort((a, b) => a.share! - b.share!)
    .slice(0, 3),
);

// ---- the rest -----------------------------------------------------------------------------------------------------------------------------

const held_ = computed(() => (course.value?.classes ?? []).filter((one) => one.state !== 'planned').reverse());
const coming = computed(() => (course.value?.classes ?? []).filter((one) => one.state === 'planned'));
const [sheet, moved] = [ref<'begin' | 'plan' | null>(null), ref<ClassCard | null>(null)];
function planned(): void {
  sheet.value = moved.value = null;
  void reload();
}
const line = ref<string | null>(null);
async function rewrite(): Promise<void> {
  line.value = course.value!.line;
  await nextTick();
  document.querySelector<HTMLInputElement>('#line')?.select();
}
async function about(): Promise<void> {
  const text = line.value?.trim();
  line.value = null;
  if (!text || text === course.value!.line) return;
  await attempt(() => post(`/api/teach/courses/${id}`, { line: text }), 'The line is changed.');
  await reload();
}
</script>

<template>
  <p v-if="error" class="sheet-paper none">{{ error }}</p>
  <div v-if="course" class="course">
    <header>
      <WallChart :slug="course.slug" small />
      <div class="about">
        <h1>{{ course.title }}</h1>
        <form v-if="line !== null" @submit.prevent="about">
          <input
            id="line"
            v-model="line"
            type="text"
            maxlength="160"
            aria-label="What the course is about, in one sentence"
            @blur="about"
            @keydown.esc="line = null"
          />
        </form>
        <p v-else class="line">
          {{ course.line
          }}<button type="button" aria-label="Change this sentence" @click="rewrite"><Icon name="edit" :size="18" /></button>
        </p>
        <p class="soft small numbers">
          {{ course.open ? 'Everybody can join.' : 'Only the office puts learners in.' }} For the certificate:
          {{ course.pass }} points in the test, {{ course.heard }}% of every class.
        </p>
      </div>
      <div class="do">
        <button type="button" class="btn" @click="sheet = 'begin'"><Icon name="chalk" />Teach now</button>
        <button type="button" class="btn light" @click="sheet = 'plan'">Plan a class</button>
      </div>
    </header>

    <nav aria-label="Parts of the course">
      <RouterLink
        v-for="(name, one) in PARTS"
        :key="one"
        replace
        :to="{ query: one === 'lessons' ? {} : { show: one } }"
        :class="{ here: part === one }"
        :aria-current="part === one ? 'page' : undefined"
        >{{ name }} <span class="numbers">{{ many[one] }}</span></RouterLink
      >
    </nav>

    <div v-if="part === 'lessons'" class="lessons">
      <aside>
        <ol ref="list">
          <li v-for="(one, i) in lessons" :key="one.id" :class="{ here: one.id === lesson?.id, held: held === one.id }">
            <button type="button" class="open" :aria-current="one.id === lesson?.id" @click="go(one.id)">
              <b class="numbers">{{ i + 1 }}</b><span
                >{{ one.title
                }}<small class="numbers">{{ count(one.questions.length, 'question') }}, done by {{ one.done }}</small></span
              >
            </button>
            <button
              type="button"
              class="grip"
              :aria-label="`Move “${one.title}” with the arrow keys`"
              title="Drag it to another place"
              @pointerdown="grab($event, one.id)"
              @pointermove="drag"
              @pointerup="let_go"
              @pointercancel="let_go"
              @keydown="step($event, one.id)"
            >
              <Icon name="menu" :size="17" />
            </button>
          </li>
        </ol>
        <button type="button" class="btn bare tight" @click="add"><Icon name="plus" :size="17" />New lesson</button>
      </aside>
      <div v-if="lesson" class="one">
        <LessonDesk
          :id="lesson.id"
          :key="lesson.id"
          ref="desk"
          :slug="course.slug"
          :title="lesson.title"
          :body="lesson.body"
          @saved="(title, body) => typed.set(lesson!.id, { title, body })"
        />
        <section class="questions">
          <div class="head">
            <h2>Questions of this lesson</h2>
            <button type="button" class="btn light" @click="asks = { question: null, lesson: lesson.id }">
              <Icon name="plus" />New question
            </button>
          </div>
          <div v-if="lesson.questions.length" class="sheet-paper all">
            <Answered
              v-for="(one, i) in lesson.questions"
              :id="`q${one.id}`"
              :key="one.id"
              :question="one"
              :n="i + 1"
              @edit="asks = { question: one, lesson: lesson.id }"
              @drop="dropQuestion(one)"
            />
          </div>
          <p v-else class="sheet-paper none soft">
            None so far. Two or three are enough to find out whether somebody has understood it.
          </p>
        </section>
        <button v-if="lessons.length > 1" type="button" class="btn bare tight end" @click="dropLesson">
          <Icon name="bin" :size="17" />Delete this lesson
        </button>
      </div>
    </div>

    <section v-else-if="part === 'test'" class="questions">
      <div class="head">
        <p>
          These questions come only in the final test. A test takes ten, from here and from the lessons, and never the same ones
          twice in a row.
        </p>
        <button type="button" class="btn light" @click="asks = { question: null, lesson: null }">
          <Icon name="plus" />New question
        </button>
      </div>
      <div v-if="course.final.length" class="sheet-paper all">
        <Answered
          v-for="(one, i) in course.final"
          :key="one.id"
          :question="one"
          :n="i + 1"
          @edit="asks = { question: one, lesson: null }"
          @drop="dropQuestion(one)"
        />
      </div>
      <p v-else class="sheet-paper none soft">None so far. The test takes its questions from the lessons then.</p>
    </section>

    <template v-else-if="part === 'learners'">
      <section v-if="hard.length" class="hard">
        <h2>Where most of them go wrong</h2>
        <ul>
          <li v-for="one in hard" :key="one.id" class="sheet-paper">
            <b class="numbers">{{ Math.round(one.share! * 100) }}<small>% right</small></b>
            <p>{{ one.text }}</p>
            <RouterLink :to="{ query: { lesson: one.lesson }, hash: `#q${one.id}` }" class="small">Lesson {{ one.n }}</RouterLink>
          </li>
        </ul>
      </section>
      <ClassBook :course="course" :now="now" />
    </template>

    <section v-else class="classes">
      <div>
        <h2>Planned</h2>
        <ul v-if="coming.length" class="sheet-paper rows">
          <li v-for="one in coming" :key="one.id">
            <RouterLink :to="`/teach/classes/${one.id}`">{{ one.title }}</RouterLink>
            <span class="soft small numbers">{{ when(one.starts, now) }}, {{ one.minutes }} minutes</span>
            <button type="button" class="btn light tight" @click="moved = one">Move</button>
            <button type="button" class="btn bare tight" @click="dropClass(one)">Cancel</button>
          </li>
        </ul>
        <p v-else class="sheet-paper none soft">Nothing is planned for this course.</p>
      </div>
      <div>
        <h2>Held</h2>
        <ul v-if="held_.length" class="sheet-paper rows">
          <li v-for="one in held_" :key="one.id">
            <RouterLink :to="`/teach/classes/${one.id}`">{{ one.title }}</RouterLink>
            <span class="soft small numbers"
              >{{ shortDate(one.starts) }}, {{ hour(one.starts) }}.
              {{ one.state === 'on' ? 'It is on now.' : `${one.most} of ${course.learners.length} were there.` }}</span
            >
            <RouterLink :to="`/teach/classes/${one.id}`" class="btn light tight">{{
              one.state === 'on' ? 'To the board' : 'Board and report'
            }}</RouterLink>
          </li>
        </ul>
        <p v-else class="sheet-paper none soft">No class has been held yet.</p>
      </div>
    </section>

    <QuestionForm
      v-if="asks"
      :question="asks.question"
      :lesson="asks.lesson"
      :slug="course.slug"
      :course="id"
      @close="asks = null"
      @done="asked"
    />
    <Sure
      v-if="gone"
      :title="gone.title"
      :yes="gone.what === 'class' ? 'Cancel it' : 'Delete it'"
      @close="gone = null"
      @yes="drop"
      >{{ gone.text }}</Sure
    >
    <BeginSheet v-if="sheet === 'begin'" :course="id" :name="course.title" :lessons="lessons" @close="sheet = null" />
    <PlanSheet v-if="sheet === 'plan'" :course="id" :lessons="lessons" @close="sheet = null" @done="planned" />
    <PlanSheet v-if="moved" :card="moved" @close="moved = null" @done="planned" />
  </div>
</template>

<style scoped>
.none {
  padding: 18px 20px;
}
.course > header {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
}
.about {
  display: grid;
  gap: 5px;
}
.line {
  font: 460 1.13rem/1.4 var(--display);
}
.line button {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 26px;
  margin-left: 4px;
  border-radius: 5px;
  color: var(--soft);
  vertical-align: middle;
}
.line button:hover {
  background: rgb(255 255 255 / 0.6);
  color: var(--ink);
}
.do {
  display: grid;
  gap: 8px;
}
/* The tabs of a file. */
nav {
  display: flex;
  gap: 5px;
  margin: 24px 0 20px;
  border-bottom: 3px solid var(--low);
  overflow-x: auto;
  scrollbar-width: none;
}
nav a {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 9px 17px 8px;
  border-radius: 7px 7px 0 0;
  background: var(--wall-deep);
  color: var(--line);
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}
nav a:hover {
  background: #bfd4c9;
}
nav .here {
  background: var(--low);
  color: #fff;
}
nav span {
  font-size: var(--small);
  font-weight: 400;
}
.lessons {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  align-items: start;
  gap: 22px;
}
aside {
  position: sticky;
  top: 18px;
}
aside li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32px;
  border-radius: 6px;
}
aside li:hover {
  background: rgb(255 255 255 / 0.5);
}
aside .here {
  background: var(--paper) !important;
  box-shadow: 0 1px 2px rgb(15 59 56 / 0.2);
}
aside .held {
  position: relative;
  z-index: 1;
  background: var(--paper);
  box-shadow: 0 5px 14px rgb(15 59 56 / 0.25);
}
.open {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 8px;
  padding: 9px 0 9px 10px;
  font-weight: 600;
  line-height: 1.25;
}
.open b {
  display: grid;
  place-items: center;
  align-self: start;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: var(--wall-deep);
  font-size: var(--small);
}
.here .open b {
  background: var(--mark);
}
.open small {
  display: block;
  padding-top: 2px;
  color: var(--soft);
  font-size: 0.8125rem;
  font-weight: 400;
}
.grip {
  display: grid;
  place-items: center;
  color: #8ba69c;
  cursor: grab;
  touch-action: none;
}
.grip:hover {
  color: var(--low);
}
aside > .btn {
  margin-top: 8px;
}
.one,
.questions {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}
.questions {
  gap: 12px;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
}
.head p {
  flex: 1 1 320px;
  max-width: 68ch;
}
.all > :not(:first-child) {
  border-top: 1px solid var(--rule);
}
.end {
  justify-self: start;
  color: var(--wrong);
}
.hard {
  margin-bottom: 26px;
}
.hard h2,
.classes h2 {
  margin-bottom: 11px;
}
.hard ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 14px;
}
.hard li {
  display: grid;
  align-content: start;
  gap: 5px;
  padding: 14px 18px;
}
.hard b {
  color: var(--wrong);
  font: 580 1.6rem/1.1 var(--display);
}
.hard small {
  font: 400 0.9375rem var(--text);
}
.classes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  align-items: start;
  gap: var(--gap);
}
.rows li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 2px 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--rule);
}
.rows li:first-child {
  border-top: 0;
}
.rows a:not(.btn) {
  color: var(--ink);
  font-weight: 600;
}
.rows span {
  grid-row: 2;
  grid-column: 1;
}
.rows .btn {
  grid-row: 1 / 3;
}
@media (max-width: 1023px) {
  .lessons {
    grid-template-columns: minmax(0, 1fr);
  }
  aside {
    position: static;
  }
}
@media (max-width: 699px) {
  .course > header {
    grid-template-columns: 70px minmax(0, 1fr);
    align-items: start;
    gap: 14px;
  }
  .do {
    grid-column: 1 / -1;
    grid-template-columns: 1fr 1fr;
  }
  nav {
    margin-inline: calc(var(--gap) * -1);
    padding-inline: var(--gap);
  }
  nav a {
    padding-inline: 13px;
  }
  nav span {
    display: none;
  }
}
</style>
