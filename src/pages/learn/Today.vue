<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { post } from '../../lib/api';
import { useLoad, useNow } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, date, day, DAY_LONG, hello, hour, minutes, percent } from '../../lib/say';
import { sessions } from '../../lib/session';
import type { CourseCard, LearnHome } from '../../lib/types';
import Bar from '../../ui/Bar.vue';
import Classes from '../../ui/Classes.vue';
import Icon from '../../ui/Icon.vue';
import Strip from '../../ui/Strip.vue';
import WallChart from '../../ui/WallChart.vue';

const router = useRouter();
const { data: home, error, reload } = useLoad<LearnHome>(() => '/api/learn/home', 30_000);
const now = useNow(5000);

const first = computed(() => home.value?.on[0]);
const others = computed(() => home.value?.on.slice(1) ?? []);
const next = computed(() => home.value?.next[0]);
/** A class that has not reached anybody's ears for long is still worth coming to. */
const since = computed(() => {
  const gone = now.value - (first.value?.began ?? 0) / 1000;
  return gone < 75 ? 'It has just begun.' : `It began ${count(Math.round(gone / 60), 'minute')} ago. Come in, you will catch up.`;
});
const courses = computed(() => [...(home.value?.courses ?? [])].sort((a, b) => Number(!!b.joined) - Number(!!a.joined)));

const joining = ref(0);
async function join(course: CourseCard): Promise<void> {
  joining.value = course.id;
  await attempt(() => post(`/api/learn/courses/${course.id}/join`));
  await router.push(`/learn/courses/${course.id}`);
}
function step(course: CourseCard): string {
  const { progress, next } = course;
  if (!progress) return '';
  if (progress.certificate) return 'Finished';
  if (next) return `Lesson ${next.n + 1} of ${progress.lessons} is next`;
  if (progress.earned) return 'Get your certificate';
  if (progress.ready) return 'Ready for the test';
  return `Hear ${count(progress.classes - progress.heard, 'more class', 'more classes')}`;
}
</script>

<template>
  <header>
    <h1>{{ hello(sessions.learn?.me.name ?? '', now) }}</h1>
    <p class="soft">{{ date(now) }}</p>
  </header>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <template v-if="home">
    <div class="upper">
      <div class="now">
        <Strip v-if="first" :text="first.title">
          <template #top><span class="tag on">On now</span></template>
          <b>{{ first.in }}</b><template v-if="first.teacher"> with {{ first.teacher }}</template
          ><br />{{ since }}
          <template #act><RouterLink :to="`/learn/classes/${first.id}`" class="btn come">Come in</RouterLink></template>
        </Strip>
        <Strip v-else-if="next" :text="next.title">
          The next class is {{ day(next.starts, now).toLowerCase() }} at <b class="numbers">{{ hour(next.starts) }}</b><template
            v-if="next.teacher"
            >, with {{ next.teacher }}</template
          >.
          <template #act
            ><RouterLink :to="`/learn/courses/${next.course}`" class="btn light">{{ next.in }}</RouterLink></template
          >
        </Strip>
        <Strip v-else text="No class today" :size="44">Look into a lesson, or repeat something.</Strip>
        <ul v-if="others.length" class="sheet-paper others">
          <li v-for="one in others" :key="one.id">
            <span class="tag on">On now</span><RouterLink :to="`/learn/classes/${one.id}`">{{ one.title }}</RouterLink
            ><span class="soft small">{{ one.in }}</span>
          </li>
        </ul>
      </div>
      <RouterLink to="/learn/review" class="cards">
        <span class="card">
          <template v-if="home.due">
            <b class="numbers">{{ home.due }}</b>
            <strong>{{ home.due === 1 ? 'question comes' : 'questions come' }} back today</strong>
            <span
              >You would have forgotten {{ home.due === 1 ? 'it' : 'them' }} soon. It takes
              {{ minutes(Math.min(30, home.due) * 11) }}.</span
            >
            <em>Repeat them <Icon name="right" :size="18" /></em>
          </template>
          <template v-else>
            <b><Icon name="check" :size="44" /></b>
            <strong>Nothing to repeat today</strong>
            <span>A question comes back shortly before you would forget it, and not earlier.</span>
          </template>
        </span>
      </RouterLink>
    </div>

    <section class="wall" aria-labelledby="courses">
      <h2 id="courses">Your courses</h2>
      <ul class="rail">
        <li v-for="course in courses" :key="course.id" :class="{ other: !course.joined }">
          <RouterLink :to="`/learn/courses/${course.id}`" class="hang">
            <WallChart :slug="course.slug" small />
            <span class="title">{{ course.title }}</span>
          </RouterLink>
          <template v-if="course.progress">
            <Bar :part="course.progress.way" :label="`${course.title}: ${percent(course.progress.way)} of the way`" />
            <p class="small" :class="{ done: course.progress.certificate }">
              <Icon v-if="course.progress.certificate" name="certificate" :size="17" />{{ step(course) }}
            </p>
          </template>
          <button v-else type="button" class="btn light tight" :disabled="!!joining" @click="join(course)">Join</button>
        </li>
      </ul>
    </section>

    <section v-if="home.next.length" class="sheet-paper coming">
      <h2>The next classes</h2>
      <Classes :classes="home.next.filter((one) => one.starts < now + 14 * DAY_LONG)" site="learn" :now="now" />
    </section>
  </template>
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
  grid-template-columns: minmax(0, 1fr) minmax(250px, 300px);
  gap: calc(var(--gap) + 8px);
}
.now {
  display: grid;
  align-content: start;
  gap: 24px;
}
.others {
  padding: 4px 16px;
}
.others li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  padding: 9px 0;
}
.others a {
  color: var(--ink);
  font-weight: 600;
}
/* The cards that come back, in a pile. */
.cards {
  position: relative;
  display: block;
  color: inherit;
  text-decoration: none;
}
.cards::before,
.cards::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border: 1px solid var(--edge);
  border-radius: 5px;
  background: #f7faf8;
  rotate: 2.4deg;
}
.cards::after {
  rotate: -1.6deg;
}
.card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 226px;
  padding: 16px 20px 17px;
  border: 1px solid var(--edge);
  border-radius: 5px;
  background:
    linear-gradient(transparent 85px, #dd8f83 0 86.5px, transparent 0),
    repeating-linear-gradient(transparent 0 26px, #dbe8ee 0 27px) 0 87px no-repeat,
    var(--paper);
  transition: translate 0.15s;
}
.cards:hover .card {
  translate: 0 -5px;
}
.card b {
  height: 68px;
  font: 620 3.5rem/68px var(--display);
}
.card b svg {
  margin-top: 12px;
  color: var(--right);
}
.card strong {
  padding-top: 9px;
  font: 600 1.13rem/27px var(--display);
}
.card span {
  line-height: 27px;
}
.card em {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: auto;
  color: var(--low);
  font-style: normal;
  font-weight: 650;
}
.wall {
  margin-top: 40px;
}
.wall h2,
.coming h2 {
  margin-bottom: 14px;
}
/* A rail along the wall, as in rooms where nobody may hammer nails into the plaster. */
.rail {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 26px clamp(18px, 2.4vw, 34px);
  padding: 9px 4px 0;
}
.rail::before {
  content: '';
  position: absolute;
  top: 0;
  left: calc(var(--gap) * -1);
  right: calc(var(--gap) * -1);
  height: 9px;
  background: linear-gradient(#d3ad7c, #b08a5e 55%, #7d5d3b);
  box-shadow: 0 3px 4px rgb(15 59 56 / 0.2);
}
.rail li {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  max-width: 230px;
}
.hang {
  display: grid;
  gap: 13px;
  color: var(--ink);
  text-decoration: none;
}
.hang > :deep(.chart) {
  transform-origin: 50% 0;
  transition: transform 0.4s cubic-bezier(0.3, 1.8, 0.5, 1);
}
.hang:hover > :deep(.chart) {
  transform: rotate(-1.1deg);
}
.title {
  font: 580 1.06rem/1.25 var(--display);
}
.hang:hover .title {
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.18em;
}
.rail p {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--soft);
}
.rail .done {
  color: var(--right);
  font-weight: 600;
}
.rail .btn {
  align-self: start;
  min-width: 78px;
}
.coming {
  margin-top: 40px;
  padding: 20px 24px;
}
@media (max-width: 1023px) {
  .upper {
    grid-template-columns: minmax(0, 1fr);
  }
  .card {
    min-height: 0;
  }
  .card em {
    margin-top: 6px;
  }
}
@media (max-width: 699px) {
  header {
    margin-bottom: 14px;
  }
  .rail {
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: 42%;
    gap: 18px;
    margin-inline: calc(var(--gap) * -1);
    padding: 9px var(--gap) 12px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding: var(--gap);
  }
  .rail::before {
    left: 0;
    right: auto;
    width: 290vw;
  }
  .rail li {
    scroll-snap-align: start;
  }
  .coming {
    padding: 16px;
  }
}
</style>
