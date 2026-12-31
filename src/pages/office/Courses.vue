<script setup lang="ts">
// The rules of every course. What is changed here counts at once, and can be taken back.
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { colour } from '../../office/courses';
import { put } from '../../lib/api';
import { useLoad } from '../../lib/load';
import { attempt, note } from '../../lib/notes';
import { count } from '../../lib/say';
import type { OfficeCourse, PersonRow } from '../../lib/types';
import WallChart from '../../ui/WallChart.vue';

type Rules = Partial<{ open: boolean; pass: number; heard: number; teacher: number }>;

const { data, error, reload } = useLoad<{ courses: OfficeCourse[] }>(() => '/api/office/courses');
const { data: people } = useLoad<{ people: PersonRow[] }>(() => '/api/office/people');
const courses = computed(() => data.value?.courses ?? []);
const teachers = computed(() => (people.value?.people ?? []).filter((one) => one.site === 'teach' && one.open));

async function change(course: OfficeCourse, what: Rules, done: string): Promise<boolean> {
  const before = Object.fromEntries(Object.keys(what).map((key) => [key, course[key as keyof Rules] ?? 0]));
  const set = async (rules: object, done?: string) => {
    const said = await attempt(() => put(`/api/office/courses/${course.id}`, rules), done);
    await reload();
    return said !== undefined;
  };
  if (!(await set(what))) return false;
  note(done, { act: { text: 'Undo', run: () => void set(before, 'It is as it was.') } });
  return true;
}
function teacher(course: OfficeCourse, e: Event): void {
  const id = Number((e.target as HTMLSelectElement).value);
  const name = teachers.value.find((one) => one.id === id)?.name;
  void change(course, { teacher: id }, name ? `${name} teaches “${course.title}” now.` : `Nobody teaches “${course.title}” now.`);
}
async function share(course: OfficeCourse, rule: 'pass' | 'heard', e: Event): Promise<void> {
  const field = e.target as HTMLInputElement;
  const value = Math.round(Number(field.value));
  if (value === course[rule]) return;
  const done =
    rule === 'pass'
      ? `The test of “${course.title}” is passed with ${value} points now.`
      : `${value}% of every class of “${course.title}” have to be heard now.`;
  if (!(await change(course, { [rule]: value }, done))) field.value = String(course[rule]);
}
function join(course: OfficeCourse): void {
  void change(
    course,
    { open: !course.open },
    course.open
      ? `Only the office puts learners into “${course.title}” now.`
      : `Learners can join “${course.title}” by themselves now.`,
  );
}
</script>

<template>
  <header class="top">
    <h1>Courses</h1>
    <p class="soft">What you change counts at once. Certificates that are out stay as they are.</p>
  </header>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <div v-if="data" class="sheet-paper all">
    <div class="names small" aria-hidden="true">
      <span>Course</span><span>Teacher</span><span>Points to pass</span><span>Share of a class</span><span>Learners</span
      ><span>Certificates</span>
    </div>
    <ul>
      <li v-for="one in courses" :key="one.id" :style="{ '--paint': colour(one.slug) }">
        <WallChart :slug="one.slug" small />
        <div class="course">
          <h2>{{ one.title }}</h2>
          <p class="soft small">{{ count(one.lessons, 'lesson') }}, {{ count(one.questions, 'question') }}</p>
          <label class="join"
            ><input type="checkbox" :checked="one.open" @click.prevent="join(one)" />Learners can join by themselves</label
          >
        </div>
        <label class="field teacher">
          <span>Teacher</span>
          <select :value="one.teacher ?? 0" :class="{ nobody: !one.teacher }" @change="teacher(one, $event)">
            <option :value="0">Nobody</option>
            <option v-for="person in teachers" :key="person.id" :value="person.id">{{ person.name }}</option>
          </select>
        </label>
        <label class="field share">
          <span>Points to pass</span>
          <span class="of"
            ><input
              type="number"
              class="numbers"
              min="10"
              max="100"
              step="5"
              :value="one.pass"
              @change="share(one, 'pass', $event)"
            />of 100</span
          >
        </label>
        <label class="field share">
          <span>Share of a class</span>
          <span class="of"
            ><input
              type="number"
              class="numbers"
              min="10"
              max="100"
              step="5"
              :value="one.heard"
              @change="share(one, 'heard', $event)"
            />% heard</span
          >
        </label>
        <p class="many">
          <RouterLink class="numbers" :to="{ path: '/office/people', query: { course: one.id } }">{{
            one.learners
          }}</RouterLink><span>learners</span>
        </p>
        <p class="many">
          <RouterLink class="numbers" :to="{ path: '/office/certificates', query: { course: one.slug } }">{{
            one.certificates
          }}</RouterLink><span>certificates</span>
        </p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.top {
  display: grid;
  gap: 4px;
  max-width: 100ch;
  margin-bottom: 18px;
}
.none {
  padding: 18px;
}
.names,
.all li {
  display: grid;
  grid-template-columns: 58px minmax(190px, 1.5fr) minmax(150px, 1fr) 128px 142px 70px 84px;
  align-items: center;
  column-gap: 20px;
  padding: 0 20px;
}
.names {
  min-height: 42px;
  border-bottom: 1.5px solid var(--edge);
  color: var(--soft);
  font-weight: 600;
}
.names span:first-child {
  grid-column: 1 / 3;
}
.names span:nth-child(n + 5) {
  text-align: right;
}
.all li {
  min-height: 112px;
  border-bottom: 1px solid var(--rule);
}
.all li:last-child {
  border-bottom: 0;
}
.course {
  display: grid;
  gap: 2px;
}
h2 {
  font-size: 1.13rem;
}
.join {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  font-size: var(--small);
  cursor: pointer;
}
.join input {
  width: 17px;
  height: 17px;
}
.field > span:first-child {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.field > .of {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 400;
  font-size: 1rem;
  white-space: nowrap;
}
.of input {
  width: 72px;
}
.nobody {
  border-color: var(--wrong);
  color: var(--wrong);
}
.many {
  text-align: right;
}
.many a {
  font-weight: 600;
}
.many span {
  display: none;
}
@media (max-width: 1240px) {
  .names {
    display: none;
  }
  .all li {
    grid-template-columns: 74px repeat(3, minmax(0, 1fr));
    gap: 12px 18px;
    padding: 18px 20px;
  }
  .chart {
    grid-row: 1 / 3;
    align-self: start;
  }
  .course {
    grid-column: 2 / 4;
  }
  .many {
    grid-row: 1;
    grid-column: 4;
    align-self: start;
  }
  .many + .many {
    margin-top: 26px;
  }
  .many span {
    display: inline;
    margin-left: 5px;
  }
  .field > span:first-child {
    position: static;
    width: auto;
    height: auto;
    clip-path: none;
  }
}
@media (max-width: 699px) {
  .all li {
    /* The first two together are as wide as the third. */
    grid-template-columns: 62px minmax(0, 1fr) minmax(0, 1.85fr);
    gap: 12px;
    padding: 16px 14px;
  }
  .chart {
    grid-row: 1;
  }
  .course {
    grid-column: 2 / 4;
  }
  .teacher {
    grid-column: 1 / -1;
  }
  .share {
    grid-column: 1 / 3;
  }
  .share + .share {
    grid-column: 3;
  }
  .many,
  .many + .many {
    grid-row: auto;
    grid-column: 1 / 3;
    margin: 0;
    text-align: left;
  }
  .many + .many {
    grid-column: 3;
  }
}
</style>
