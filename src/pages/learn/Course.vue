<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import Whole from '../../course/Whole.vue';
import { post } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, hour, percent, shortDate, when } from '../../lib/say';
import type { Course, Test } from '../../lib/types';
import Bar from '../../ui/Bar.vue';
import Icon from '../../ui/Icon.vue';
import WallChart from '../../ui/WallChart.vue';

const [route, router] = [useRoute(), useRouter()];
const id = Number(route.params.id);
const { data: course, error, reload } = useLoad<Course>(() => `/api/learn/courses/${id}`, 30_000);
const now = useNow(5000);
const [whole, busy] = [ref(false), ref(false)];
const progress = computed(() => course.value?.progress);
const mine = computed(() => !!course.value?.joined);
const next = computed(() => course.value?.lessons.findIndex((one) => !one.done) ?? -1);
/** What is on or over, the newest first, and what comes. */
const held = computed(() => (course.value?.classes ?? []).filter((one) => one.state !== 'planned').reverse());
const coming = computed(() => (course.value?.classes ?? []).filter((one) => one.state === 'planned'));

const steps = computed(() => {
  const p = progress.value;
  if (!p) return [];
  return [
    { name: 'Lessons', part: p.done / Math.max(1, p.lessons), text: `${p.done} of ${p.lessons}`, done: p.done === p.lessons },
    {
      name: 'Classes heard',
      part: p.classes ? p.heard / p.classes : 1,
      text: p.classes ? `${p.heard} of ${p.classes}` : 'none so far',
      done: p.heard === p.classes,
    },
    {
      name: 'Test',
      part: (p.test ?? 0) / 100,
      goal: p.pass / 100,
      text: p.test === null ? 'not yet' : `${p.test} of 100`,
      done: (p.test ?? 0) >= p.pass,
    },
  ];
});

async function join(): Promise<void> {
  busy.value = true;
  await attempt(() => post(`/api/learn/courses/${id}/join`));
  await reload();
  busy.value = false;
}
async function test(): Promise<void> {
  busy.value = true;
  const begun = await attempt(() => post<Test>(`/api/learn/courses/${id}/test`));
  busy.value = false;
  if (begun) await router.push(`/learn/tests/${begun.id}`);
}
async function certify(): Promise<void> {
  busy.value = true;
  const made = await attempt(() => post<{ number: string }>(`/api/learn/courses/${id}/certificate`));
  busy.value = false;
  if (made) await router.push(`/learn/certificates/${made.number}`);
}
</script>

<template>
  <p v-if="error" class="sheet-paper none">{{ error }}</p>
  <div v-if="course" class="course">
    <aside>
      <button type="button" class="hang" aria-label="See the chart from near" @click="whole = true">
        <WallChart :slug="course.slug" />
      </button>
      <Whole v-if="whole" :slug="course.slug" @close="whole = false" />
    </aside>

    <div class="words">
      <header>
        <h1>{{ course.title }}</h1>
        <p class="line">{{ course.line }}</p>
        <p class="soft">
          <template v-if="course.teacher">{{ course.teacher }} teaches it. </template>{{ count(course.learners, 'learner') }} are
          in it.
        </p>
      </header>

      <div v-if="!mine" class="sheet-paper join">
        <p>
          {{ count(course.lessons.length, 'lesson') }}, live classes that you can also hear later, and a test at the end. If you
          pass it, there is a certificate.
        </p>
        <button v-if="course.open" type="button" class="btn" :disabled="busy" @click="join">Join this course</button>
        <p v-else class="soft">The office puts learners into this course. Ask there if you want to join.</p>
      </div>

      <section v-else-if="progress" class="sheet-paper way">
        <div class="do">
          <template v-if="progress.certificate">
            <h2>You have finished this course</h2>
            <RouterLink :to="`/learn/certificates/${progress.certificate}`" class="btn"
              ><Icon name="certificate" />Look at your certificate</RouterLink
            >
          </template>
          <template v-else-if="progress.earned">
            <h2>All of it is done</h2>
            <button type="button" class="btn" :disabled="busy" @click="certify">
              <Icon name="certificate" />Get your certificate
            </button>
          </template>
          <template v-else-if="next >= 0">
            <div>
              <p class="soft">Lesson {{ next + 1 }}</p>
              <h2>{{ course.lessons[next]!.title }}</h2>
            </div>
            <RouterLink :to="`/learn/lessons/${course.lessons[next]!.id}`" class="btn"
              >{{ next ? 'Go on' : 'Begin' }}<Icon name="right"
            /></RouterLink>
          </template>
          <template v-else-if="progress.ready">
            <h2>You can take the test</h2>
            <button type="button" class="btn" :disabled="busy || !course.test.left" @click="test">Begin the test</button>
          </template>
          <template v-else>
            <h2>Only the classes are missing</h2>
            <p>Hear at least {{ progress.need }}% of each one. The recording counts like being there.</p>
          </template>
        </div>
        <ul class="steps">
          <li v-for="step in steps" :key="step.name" :class="{ done: step.done }">
            <b><Icon v-if="step.done" name="check" :size="17" />{{ step.name }}</b>
            <span class="soft numbers">{{ step.text }}</span>
            <Bar :part="step.part" :goal="step.goal" :label="step.name" />
          </li>
        </ul>
      </section>

      <section>
        <h2>Lessons</h2>
        <ol class="sheet-paper rows">
          <li v-for="(lesson, i) in course.lessons" :key="lesson.id" :class="{ done: lesson.done, next: mine && i === next }">
            <b class="numbers"
              ><Icon v-if="lesson.done" name="check" :size="18" /><template v-else>{{ i + 1 }}</template></b
            >
            <RouterLink v-if="mine" :to="`/learn/lessons/${lesson.id}`">{{ lesson.title }}</RouterLink>
            <span v-else>{{ lesson.title }}</span>
            <span class="soft small numbers">{{
              lesson.right ? `${lesson.right} of ${lesson.questions} right` : count(lesson.questions, 'question')
            }}</span>
          </li>
        </ol>
      </section>

      <section v-if="course.classes.length">
        <h2>Classes</h2>
        <ul class="sheet-paper rows">
          <li v-for="one in held" :key="one.id" class="held">
            <span v-if="one.state === 'on'" class="tag on">On now</span>
            <b v-else class="numbers"><Icon name="play" :size="17" /></b>
            <component :is="mine ? RouterLink : 'span'" :to="`/learn/classes/${one.id}`">{{ one.title }}</component>
            <span class="soft small numbers">
              <template v-if="one.state === 'on'">began {{ hour((one.began ?? 0) / 1000) }}</template>
              <template v-else>{{ shortDate(one.starts) }}, {{ Math.max(1, Math.round(one.long / 60)) }} min</template>
            </span>
            <span
              v-if="mine && one.state === 'over'"
              class="heard small numbers"
              :title="`You have heard ${percent(one.heard ?? 0)}`"
              ><Bar :part="one.heard ?? 0" :goal="(progress?.need ?? 80) / 100" label="Heard" />{{
                percent(one.heard ?? 0)
              }}</span
            >
          </li>
          <li v-for="one in coming" :key="one.id">
            <b class="numbers"><Icon name="clock" :size="18" /></b>
            <component :is="mine ? RouterLink : 'span'" :to="`/learn/classes/${one.id}`">{{ one.title }}</component>
            <span class="soft small numbers">{{ when(one.starts, now) }}</span>
          </li>
        </ul>
      </section>

      <section v-if="mine && progress">
        <h2>The test</h2>
        <div class="sheet-paper test">
          <p>
            {{ count(course.test.questions, 'question') }} in {{ course.test.minutes }} minutes. You need {{ progress.pass }} of
            100 points. Some of the questions were not in the lessons.
          </p>
          <p v-if="!progress.ready" class="soft">It opens when all lessons are done and the classes are heard.</p>
          <p v-else-if="!course.test.left" class="soft">That was enough for one day. It opens again tomorrow.</p>
          <button
            v-else-if="!progress.certificate"
            type="button"
            class="btn"
            :class="{ light: progress.test !== null }"
            :disabled="busy"
            @click="test"
          >
            {{ progress.test === null ? 'Begin the test' : 'Take it once more' }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.none {
  padding: 18px;
}
.course {
  display: grid;
  grid-template-columns: minmax(200px, 340px) minmax(0, 740px);
  align-items: start;
  gap: clamp(24px, 4vw, 60px);
}
aside {
  position: sticky;
  top: 24px;
}
.hang {
  display: block;
  width: 100%;
  cursor: zoom-in;
}
.words {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 30px;
}
header {
  display: grid;
  gap: 6px;
}
.line {
  font: 460 1.25rem/1.4 var(--display);
}
section > h2 {
  margin-bottom: 11px;
}
.join {
  display: grid;
  justify-items: start;
  gap: 14px;
  padding: 20px 22px;
}
.way {
  display: grid;
  gap: 20px;
  padding: 20px 22px;
}
.do {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
}
.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
}
.steps li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 5px 8px;
}
.steps b {
  display: flex;
  align-items: center;
  gap: 5px;
  font-weight: 600;
}
.steps svg {
  color: var(--right);
}
.steps .bar {
  grid-column: 1 / -1;
}
.done :deep(.bar i) {
  background: var(--right);
}
.rows {
  padding: 0 18px;
}
.rows li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 7px 0;
  border-bottom: 1px solid var(--rule);
}
.rows li:last-child {
  border-bottom: 0;
}
.rows b {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 4px;
  background: var(--wall);
  color: var(--line);
}
.rows .done b {
  background: var(--right-pale);
  color: var(--right);
}
.rows .next b {
  background: var(--mark);
}
.rows a {
  color: var(--ink);
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
}
.rows a:hover {
  text-decoration: underline;
}
.rows .held {
  grid-template-columns: 34px minmax(0, 1fr) auto auto;
}
.rows .held:has(.tag) {
  grid-template-columns: auto minmax(0, 1fr) auto;
}
.heard {
  display: grid;
  grid-template-columns: 74px 38px;
  align-items: center;
  gap: 9px;
  text-align: right;
}
.test {
  display: grid;
  justify-items: start;
  gap: 12px;
  padding: 18px 20px;
}
@media (max-width: 899px) {
  .course {
    grid-template-columns: minmax(0, 1fr);
  }
  aside {
    position: static;
    width: 172px;
    justify-self: center;
  }
}
@media (max-width: 599px) {
  .way,
  .join {
    padding: 16px;
  }
  .steps {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .rows {
    padding: 0 13px;
  }
  .rows li {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 2px 11px;
  }
  .rows li > b {
    grid-row: 1 / 3;
  }
  .rows .held {
    grid-template-columns: 34px minmax(0, 1fr);
  }
  .rows .held:has(.tag) {
    grid-template-columns: minmax(0, 1fr);
  }
  .held > .tag {
    justify-self: start;
  }
  .heard {
    grid-column: 2;
    justify-content: start;
  }
}
</style>
