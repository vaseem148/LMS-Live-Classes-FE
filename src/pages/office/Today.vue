<script setup lang="ts">
// What needs somebody comes first. Everything else is only for looking at.
import { computed, ref, shallowRef } from 'vue';
import { RouterLink } from 'vue-router';
import Answers from '../../office/Answers.vue';
import Mark from '../../office/Mark.vue';
import { cancel } from '../../office/plan';
import { put } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt, note } from '../../lib/notes';
import { ago, count, DAY_LONG, day, hour, when } from '../../lib/say';
import type { ClassCard, ClashPair, OfficeCourse, OfficeHome, PersonRow } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import PlanSheet from '../../ui/PlanSheet.vue';
import Sign from '../../ui/Sign.vue';

const now = useNow(10_000);
const start = Math.floor(Date.now() / 1000);
const { data: home, error, reload: again } = useLoad<OfficeHome>(() => '/api/office/home', 30_000);
const { data: plan, reload: replan } = useLoad<{ classes: ClassCard[]; clashes: ClashPair[] }>(
  () => `/api/office/timetable?from=${start - 3600}&to=${start + 14 * DAY_LONG}`,
  60_000,
);
const { data: people } = useLoad<{ people: PersonRow[] }>(() => '/api/office/people');
const { data: about, reload: ask } = useLoad<{ courses: OfficeCourse[] }>(() => '/api/office/courses');
const reload = () => Promise.all([again(), replan(), ask()]);

const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
/** Whoever has an account and has never used it is not away, but has not come yet. */
const away = computed(() => (home.value?.away ?? []).filter((one) => one.seen));
const teachers = computed(() => (people.value?.people ?? []).filter((one) => one.site === 'teach' && one.open));
const courses = computed(() => about.value?.courses ?? []);
const clashes = computed(() => (home.value?.clashes ?? []).filter((pair) => pair.one));
const quiet = computed(() => !!home.value && !clashes.value.length && !home.value.alone.length);

const sheet = shallowRef<ClassCard | null>(null);
const find = (id: number) => plan.value?.classes.find((one) => one.id === id);
async function done(): Promise<void> {
  sheet.value = null;
  await reload();
}
async function drop(card: ClassCard): Promise<void> {
  sheet.value = null;
  await cancel(card, reload);
}

const chosen = ref<Record<number, number>>({});
async function give(course: { id: number; title: string }): Promise<void> {
  const teacher = teachers.value.find((one) => one.id === chosen.value[course.id]);
  if (!teacher) return;
  const set = (id: number, done?: string) => attempt(() => put(`/api/office/courses/${course.id}`, { teacher: id }), done);
  if ((await set(teacher.id)) === undefined) return;
  note(`${teacher.name} teaches “${course.title}” now.`, {
    act: { text: 'Undo', run: () => void set(0, 'It is as it was.').then(reload) },
  });
  await reload();
}
/** The next classes by day. */
const next = computed(() => {
  const days: { day: string; classes: ClassCard[] }[] = [];
  for (const one of home.value?.next ?? []) {
    const name = day(one.starts, now.value);
    if (days.at(-1)?.day !== name) days.push({ day: name, classes: [] });
    days.at(-1)!.classes.push(one);
  }
  return days;
});
</script>

<template>
  <h1>{{ DATE.format(now * 1000) }}</h1>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <template v-if="home">
    <p v-if="!home.numbers.learners && !home.numbers.teachers" class="sum">
      Nobody is at the school yet. Begin with the teachers, give every course one, and then add the learners.
    </p>
    <p v-else class="numbers sum">
      <template v-if="home.numbers.learners">
        <RouterLink to="/office/people">{{ count(home.numbers.learners, 'learner') }}</RouterLink>, and
        {{ home.numbers.active || 'none' }} of them {{ home.numbers.active > 1 ? 'were' : 'was' }} here in the last seven days.
      </template>
      <template v-else>
        No learner has an account yet.
        <RouterLink :to="{ path: '/office/people', query: { add: 'learn' } }">Add the learners</RouterLink>.
      </template>
      <template v-if="home.numbers.teachers">
        {{ count(home.numbers.teachers, 'teacher gives', 'teachers give') }}
        <RouterLink to="/office/week">{{
          home.numbers.classes ? count(home.numbers.classes, 'class', 'classes') : 'no class'
        }}</RouterLink>
        in the next seven days.
      </template>
      <template v-if="home.numbers.certificates">
        The school has given out
        <RouterLink to="/office/certificates">{{ count(home.numbers.certificates, 'certificate') }}</RouterLink> in a month.
      </template>
    </p>

    <div class="both">
      <div class="do">
        <section class="sheet-paper needs">
          <h2>What needs you</h2>
          <p v-if="quiet" class="quiet">
            <Icon name="check" />No two classes are in each other's way in the next two weeks, and every course has a teacher.
          </p>
          <ul v-else class="todo">
            <li v-for="{ one, other } in clashes" :key="`${one!.class}-${other.class}-${other.what}`">
              <Icon name="calendar" />
              <div>
                <h3>
                  {{
                    other.what === 'teacher'
                      ? `${other.teacher} has two classes at once`
                      : `${count(other.count, 'learner')} would have to be in two classes`
                  }}
                </h3>
                <p v-if="one!.starts === other.starts">
                  {{ when(one!.starts, now) }}: “{{ one!.title }}” and “{{ other.title }}” begin at the same time.
                </p>
                <p v-else>
                  {{ day(other.starts, now) }}: “{{ one!.title }}” begins at {{ hour(one!.starts) }}, “{{ other.title }}” at
                  {{ hour(other.starts) }}.
                </p>
                <div class="acts">
                  <button
                    v-for="[id, title] in [
                      [one!.class, one!.title],
                      [other.class, other.title],
                    ] as const"
                    :key="id"
                    type="button"
                    class="btn light tight"
                    :disabled="!find(id)"
                    @click="sheet = find(id)!"
                  >
                    Move “{{ title }}”
                  </button>
                </div>
              </div>
            </li>
            <li v-if="home.alone.length && !home.numbers.teachers">
              <Icon name="book" />
              <div>
                <h3>The courses have no teachers</h3>
                <p>As soon as there are some, you give them their courses here.</p>
                <div class="acts">
                  <RouterLink :to="{ path: '/office/people', query: { add: 'teach' } }" class="btn">Add the teachers</RouterLink>
                </div>
              </div>
            </li>
            <li v-for="course in home.numbers.teachers ? home.alone : []" :key="course.id">
              <Icon name="book" />
              <div>
                <h3>Nobody teaches “{{ course.title }}”</h3>
                <form class="acts" @submit.prevent="give(course)">
                  <select v-model="chosen[course.id]" required :aria-label="`A teacher for ${course.title}`">
                    <option :value="undefined" disabled>Choose a teacher</option>
                    <option v-for="one in teachers" :key="one.id" :value="one.id">{{ one.name }}</option>
                  </select>
                  <button class="btn">Give the course</button>
                </form>
              </div>
            </li>
          </ul>
        </section>

        <section v-if="away.length" class="sheet-paper late">
          <header>
            <h2>Not here for two weeks</h2>
            <RouterLink :to="{ path: '/office/people', query: { show: 'away' } }">See them in the list</RouterLink>
          </header>
          <ul class="away">
            <li v-for="one in away" :key="one.id">
              <RouterLink :to="{ path: '/office/people', query: { id: one.id } }"
                ><Sign :name="one.sign" :size="32" /><span
                  ><b>{{ one.name }}</b
                  ><span class="soft small">{{ ago(one.seen, now) }}</span></span
                ></RouterLink
              >
            </li>
          </ul>
        </section>

        <section v-if="home.numbers.learners" class="sheet-paper late"><Answers :days="home.days" :now="now" /></section>
      </div>

      <aside>
        <section v-if="home.on.length">
          <h2>On now</h2>
          <ul class="live">
            <li v-for="one in home.on" :key="one.id" class="sheet-paper">
              <span class="tag on numbers">{{ hour((one.began ?? 0) / 1000) }}</span>
              <div class="what">
                <b>{{ one.title }}</b>
                <span class="soft small"
                  ><Mark :slug="one.slug" :title="one.in" long /><template v-if="one.teacher"
                    >, <span class="name">{{ one.teacher }}</span></template
                  ></span
                >
                <span v-if="one.prepared" class="soft small">Prepared, and held by the school itself.</span>
                <span v-else class="small">{{ count(one.here ?? 0, 'learner is', 'learners are') }} there.</span>
              </div>
            </li>
          </ul>
        </section>
        <section>
          <h2>The next classes</h2>
          <p v-if="!next.length" class="soft">None is planned.</p>
          <div class="next">
            <div v-for="group in next" :key="group.day">
              <h3>{{ group.day }}</h3>
              <ul>
                <li v-for="one in group.classes" :key="one.id">
                  <b class="numbers">{{ hour(one.starts) }}</b>
                  <div class="what">
                    <button type="button" :title="`Move or cancel “${one.title}”`" @click="sheet = one">{{ one.title }}</button>
                    <span class="soft small"
                      ><Mark :slug="one.slug" :title="one.in" long /><template v-if="one.teacher"
                        >, <span class="name">{{ one.teacher }}</span></template
                      ><b v-else class="wrong">, nobody teaches it</b></span
                    >
                  </div>
                </li>
              </ul>
            </div>
          </div>
          <RouterLink to="/office/week" class="all">The whole timetable</RouterLink>
        </section>
      </aside>
    </div>
  </template>
  <PlanSheet v-if="sheet" :card="sheet" site="office" :courses="courses" @close="sheet = null" @done="done" @drop="drop" />
</template>

<style scoped>
/* A name goes to the next line in one piece. */
.name {
  display: inline-block;
}
.none {
  margin-top: 16px;
  padding: 18px;
}
.sum {
  max-width: 78ch;
  margin: 8px 0 24px;
  font-size: 1.06rem;
  line-height: 1.6;
}
.sum a {
  font-weight: 650;
}
.both {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(290px, 340px);
  align-items: start;
  gap: 24px clamp(24px, 3.4vw, 48px);
}
.do {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
.do > section {
  padding: 18px 22px 20px;
}
.do header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 16px;
}
.quiet {
  display: flex;
  gap: 10px;
  margin-top: 9px;
  line-height: 1.45;
}
.quiet svg {
  flex: none;
  color: var(--right);
}
.todo {
  margin-top: 6px;
}
.todo li {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  gap: 13px;
  padding: 14px 0;
  border-bottom: 1px solid var(--rule);
}
.todo li:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.todo li > svg {
  margin-top: 1px;
  color: var(--low);
}
.todo p {
  margin-top: 3px;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.acts .btn.light {
  max-width: 100%;
  white-space: normal;
}
.acts select {
  width: auto;
  min-width: 210px;
}
.away {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 4px 12px;
  margin: 10px -8px -6px;
}
.away a {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 48px;
  padding: 5px 8px;
  border-radius: 5px;
  color: var(--ink);
  line-height: 1.25;
  text-decoration: none;
}
.away a:hover {
  background: var(--wall);
}
.away a > span {
  display: grid;
}
aside {
  display: grid;
  gap: 28px;
}
.live {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: 8px;
  margin-top: 10px;
}
.live li {
  display: flex;
  align-items: start;
  gap: 12px;
  padding: 12px 14px;
}
.what {
  display: grid;
  gap: 1px;
  line-height: 1.35;
}
.next {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: 18px 34px;
  margin-top: 12px;
}
aside h3 {
  padding-bottom: 5px;
  border-bottom: 1.5px solid var(--ink);
  font-size: 1rem;
}
.next li {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr);
  align-items: baseline;
  padding: 8px 0;
  border-bottom: 1px solid var(--edge);
}
.next li:last-child {
  border-bottom: 0;
}
.next button {
  font-weight: 600;
}
.next button:hover {
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
.wrong {
  color: var(--wrong);
}
.all {
  display: inline-block;
  margin-top: 14px;
}
/* In one column the classes of today come before those who have been away for long. */
@media (max-width: 1100px) {
  .both {
    grid-template-columns: minmax(0, 1fr);
  }
  .do {
    display: contents;
  }
  .late {
    order: 1;
  }
}
@media (max-width: 599px) {
  .do > section {
    padding: 16px;
  }
}
</style>
