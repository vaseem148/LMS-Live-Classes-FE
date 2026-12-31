<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import BeginSheet from '../../class/BeginSheet.vue';
import { get } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, date, day, hello, hour, percent, shortDate } from '../../lib/say';
import { sessions } from '../../lib/session';
import type { ClassCard, TeachCourse, TeachCourseCard, TeachHome } from '../../lib/types';
import Bar from '../../ui/Bar.vue';
import Classes from '../../ui/Classes.vue';
import Icon from '../../ui/Icon.vue';
import PlanSheet from '../../ui/PlanSheet.vue';
import Strip from '../../ui/Strip.vue';
import WallChart from '../../ui/WallChart.vue';

const { data: home, error, reload } = useLoad<TeachHome>(() => '/api/teach/home', 20_000);
const now = useNow(5000);

/** The class in which this teacher stands. The prepared ones run without anybody. */
const own = computed(() => home.value?.on.find((one) => !one.prepared));
const alone = computed(() => home.value?.on.filter((one) => one.prepared) ?? []);
const next = computed(() => home.value?.next[0]);
const wait = computed(() => {
  const left = Math.round(((next.value?.starts ?? 0) - now.value) / 60);
  if (left > 0) return `It begins in ${count(left, 'minute')}.`;
  return left > -2 ? 'It is time.' : `It should have begun ${count(-left, 'minute')} ago.`;
});
const learners = computed(() => new Map(home.value?.courses.map((one) => [one.id, one.learners])));

const sheet = ref<{ what: 'begin' | 'plan'; course: TeachCourse } | null>(null);
const moved = ref<ClassCard | null>(null);
async function open(what: 'begin' | 'plan', card: TeachCourseCard): Promise<void> {
  const course = await attempt(() => get<TeachCourse>(`/api/teach/courses/${card.id}`));
  if (course) sheet.value = { what, course };
}
function planned(): void {
  sheet.value = moved.value = null;
  void reload();
}
</script>

<template>
  <header>
    <h1>{{ hello(sessions.teach?.me.name ?? '', now) }}</h1>
    <p class="soft">{{ date(now) }}</p>
  </header>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <template v-if="home">
    <div class="upper">
      <Strip v-if="own" :text="own.title">
        <template #top><span class="tag on">On now</span></template>
        <b>{{ own.in }}</b><br />{{
          own.here ? `${count(own.here, 'learner is', 'learners are')} here and waiting for your chalk.` : 'Nobody is here yet.'
        }}
        <template #act><RouterLink :to="`/teach/classes/${own.id}`" class="btn come">Back to the board</RouterLink></template>
      </Strip>
      <Strip v-else-if="next" :text="next.title">
        <b>{{ next.in }}</b><br />
        <template v-if="next.starts - now < 900">{{ wait }}</template>
        <template v-else
          >Your next class is {{ day(next.starts, now).toLowerCase() }} at
          <b class="numbers">{{ hour(next.starts) }}</b>.</template
        >
        <template #act
          ><RouterLink :to="`/teach/classes/${next.id}`" class="btn" :class="next.starts - now < 900 ? 'come' : 'light'">{{
            next.starts - now < 900 ? 'To the class' : 'Look at it'
          }}</RouterLink></template
        >
      </Strip>
      <Strip v-else text="No class planned" :size="44">Plan one for one of your courses, or begin right now.</Strip>

      <section class="sheet-paper coming">
        <h2>Your next classes</h2>
        <Classes v-if="home.next.length" v-slot="{ card }" :classes="home.next.slice(0, 4)" site="teach" :now="now">
          <button type="button" class="btn bare tight" @click="moved = card">Move</button>
        </Classes>
        <p v-else class="soft">Nothing is planned.</p>
      </section>
    </div>

    <section aria-labelledby="courses">
      <h2 id="courses">Your courses</h2>
      <ul class="courses">
        <li v-for="course in home.courses" :key="course.id" class="sheet-paper">
          <RouterLink :to="`/teach/courses/${course.id}`" class="hang" :aria-label="course.title"
            ><WallChart :slug="course.slug" small
          /></RouterLink>
          <div class="about">
            <h3>
              <RouterLink :to="`/teach/courses/${course.id}`">{{ course.title }}</RouterLink>
            </h3>
            <p class="soft">{{ course.line }}</p>
            <dl class="numbers">
              <div>
                <dt>{{ course.learners === 1 ? 'learner' : 'learners' }}</dt>
                <dd>{{ course.learners }}</dd>
              </div>
              <div>
                <dt>of the way</dt>
                <dd>{{ percent(course.way) }}</dd>
              </div>
              <div>
                <dt>finished</dt>
                <dd>{{ course.finished }}</dd>
              </div>
            </dl>
            <Bar :part="course.way" :label="`${course.title}: ${percent(course.way)} of the way on average`" />
            <div class="do">
              <button type="button" class="btn" :disabled="!!own" @click="open('begin', course)">
                <Icon name="chalk" />Teach now
              </button>
              <button type="button" class="btn light" @click="open('plan', course)">Plan a class</button>
            </div>
          </div>
        </li>
      </ul>
      <p v-if="!home.courses.length" class="sheet-paper none">You have no course yet. The office decides who teaches what.</p>
    </section>

    <section v-if="home.past.length || alone.length" aria-labelledby="past">
      <h2 id="past">Boards of the last classes</h2>
      <div class="sheet-paper">
        <table class="list">
          <thead>
            <tr>
              <th>Class</th>
              <th class="wide">Course</th>
              <th>When</th>
              <th class="num">There at most</th>
              <th class="num wide">Length</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="one in alone" :key="one.id">
              <td>
                <RouterLink :to="`/teach/classes/${one.id}`">{{ one.title }}</RouterLink>
                <span class="soft small">runs by itself</span>
              </td>
              <td class="wide soft">{{ one.in }}</td>
              <td><span class="tag on">On now</span></td>
              <td class="num">{{ one.here ?? 0 }}</td>
              <td class="num wide">{{ Math.max(1, Math.round(one.long / 60)) }} min</td>
            </tr>
            <tr v-for="one in home.past" :key="one.id">
              <td>
                <RouterLink :to="`/teach/classes/${one.id}`">{{ one.title }}</RouterLink>
              </td>
              <td class="wide soft">{{ one.in }}</td>
              <td class="numbers">
                {{ shortDate(one.starts) }}<span class="wide">, {{ hour(one.starts) }}</span>
              </td>
              <td class="num">
                {{ one.most }} <span class="soft">of {{ learners.get(one.course) }}</span>
              </td>
              <td class="num wide">{{ Math.max(1, Math.round(one.long / 60)) }} min</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>

  <BeginSheet
    v-if="sheet?.what === 'begin'"
    :course="sheet.course.id"
    :name="sheet.course.title"
    :lessons="sheet.course.lessons"
    @close="sheet = null"
  />
  <PlanSheet v-else-if="sheet" :course="sheet.course.id" :lessons="sheet.course.lessons" @close="sheet = null" @done="planned" />
  <PlanSheet v-if="moved" :card="moved" @close="moved = null" @done="planned" />
</template>

<style scoped>
header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 18px;
  margin-bottom: 20px;
}
.none {
  padding: 18px;
}
.upper {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: var(--gap);
}
.upper > :deep(.strip) {
  min-height: 290px;
}
section[aria-labelledby] {
  margin-top: 38px;
}
h2 {
  margin-bottom: 13px;
}
.coming {
  padding: 18px 22px;
}
.coming :deep(.days) {
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
.courses {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 430px), 1fr));
  gap: var(--gap);
}
.courses li {
  display: grid;
  grid-template-columns: minmax(96px, 150px) minmax(0, 1fr);
  gap: 24px;
  max-width: 720px;
  padding: 18px 22px 22px 20px;
}
.about {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.about h3 {
  font-size: 1.22rem;
}
.about h3 a {
  color: var(--ink);
  text-decoration: none;
}
.about h3 a:hover {
  text-decoration: underline;
}
dl {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin: auto 0 0;
  padding-top: 8px;
}
dl div {
  display: flex;
  flex-direction: column-reverse;
}
dt {
  color: var(--soft);
  font-size: var(--small);
}
dd {
  margin: 0;
  font: 560 1.4rem/1.15 var(--display);
}
.do {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.list a {
  color: var(--ink);
  font-weight: 600;
}
@media (max-width: 1023px) {
  .upper {
    grid-template-columns: minmax(0, 1fr);
  }
  .upper > :deep(.strip) {
    min-height: 236px;
  }
}
@media (max-width: 599px) {
  .wide {
    display: none;
  }
  .courses li {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 16px;
    padding: 14px 16px 16px;
  }
  .coming {
    padding: 16px;
  }
  .list td,
  .list th {
    padding-inline: 10px;
    white-space: normal;
  }
}
</style>
