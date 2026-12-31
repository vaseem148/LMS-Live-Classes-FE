<script setup lang="ts">
// The corridor of the school. The door of a class is open, charts hang on the wall, and at the end are the three doors.
import { computed, ref, shallowRef, useTemplateRef } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import OpenClass from '../front/OpenClass.vue';
import Remembers from '../front/Remembers.vue';
import Signed from '../front/Signed.vue';
import { get, post, why } from '../lib/api';
import { note } from '../lib/notes';
import { count } from '../lib/say';
import { practise } from '../lib/session';
import type { Front, LearnHome, Site } from '../lib/types';
import DoorLeaf from '../ui/DoorLeaf.vue';
import WallChart from '../ui/WallChart.vue';

const router = useRouter();
const front = shallowRef<Front | null>(null);
const error = ref('');
async function load(): Promise<void> {
  try {
    [front.value, error.value] = [await get<Front>('/api/front'), ''];
  } catch (problem) {
    error.value = why(problem);
  }
}
void load();

const open = useTemplateRef<InstanceType<typeof OpenClass>>('open');
/** The board that remembers shows another class than the one that is on. */
const past = computed(() => (front.value?.on.some((one) => one.script === 'fuse') ? 'star' : 'fuse'));

const going = ref(false);
/** Everybody who only looks around gets a school of their own, and is Noor there. */
async function go(find: (home: LearnHome) => string | undefined | Promise<string | undefined>): Promise<void> {
  going.value = true;
  try {
    await practise('learn');
    await router.push((await find(await get<LearnHome>('/api/learn/home'))) ?? '/learn');
  } catch (problem) {
    note(why(problem), { bad: true });
    going.value = false;
  }
}
const visit = (slug: string) =>
  void go(({ courses }) => courses.filter((one) => one.slug === slug).map((one) => `/learn/courses/${one.id}`)[0]);
const sit = (slug: string, title: string) =>
  void go(async (home) => {
    const course = home.courses.find((one) => one.slug === slug);
    if (course && !course.joined) await post(`/api/learn/courses/${course.id}/join`);
    const { on } = course?.joined ? home : await get<LearnHome>('/api/learn/home');
    const found = on.find((one) => one.title === title) ?? on[0];
    return found && `/learn/classes/${found.id}`;
  });

const DOORS: [site: Site, name: string, text: string][] = [
  ['learn', 'Learners', 'Classes, lessons, and every day the few questions that you were about to forget.'],
  ['teach', 'Teachers', 'The board and the chalk, votes in two rounds, and a curve that shows where they stopped following.'],
  ['office', 'Office', 'Accounts and their slips, a timetable that refuses a clash, and certificates.'],
];
</script>

<template>
  <div class="corridor">
    <header>
      <RouterLink to="/" class="plate">Sabbura</RouterLink>
      <nav aria-label="Doors">
        <RouterLink v-for="[site, name] in DOORS" :key="site" :to="`/${site}/enter`">{{ name }}</RouterLink>
        <RouterLink to="/check">Check a certificate</RouterLink>
        <RouterLink to="/practice" class="btn light tight">Try it in a school of your own</RouterLink>
      </nav>
    </header>
    <main>
      <OpenClass v-if="front" ref="open" :front="front" :going="going" @go="sit" />
      <section v-else class="closed">
        <h1>Come in late. You miss nothing.</h1>
        <p v-if="error">{{ error }} <button type="button" class="btn light tight" @click="load">Try again</button></p>
        <div class="empty" />
      </section>

      <template v-if="front">
        <Remembers :name="past" @speaks="open?.quiet()" />

        <section aria-labelledby="taught">
          <h2 id="taught">What is taught here</h2>
          <ul class="rail">
            <li v-for="course in front.courses" :key="course.slug">
              <button type="button" :disabled="going" @click="visit(course.slug)">
                <WallChart :slug="course.slug" small />
                <b>{{ course.title }}</b>
              </button>
              <p>{{ course.line }}</p>
              <p class="soft small">
                {{ course.teacher }}<br />{{ count(course.lessons, 'lesson') }}, {{ count(course.questions, 'question') }}
              </p>
            </li>
          </ul>
        </section>

        <Signed :front="front" />
      </template>

      <section class="doors" aria-labelledby="doors">
        <div class="invites">
          <h2 id="doors">Three doors</h2>
          <p>
            Behind each of them is a website of its own. Nobody signs up here: the office makes the accounts, and hands out a slip
            with the password.
          </p>
          <p>
            Only looking around? <RouterLink to="/practice">Open a school that is only yours</RouterLink>. It has sixty learners,
            and you may break everything in it.
          </p>
        </div>
        <ul>
          <li v-for="[site, name, text] in DOORS" :key="site">
            <RouterLink :to="`/${site}/enter`">
              <span class="plate">{{ name }}</span>
              <DoorLeaf :site="site" />
            </RouterLink>
            <p>{{ text }}</p>
          </li>
        </ul>
      </section>
    </main>
    <footer class="dark">
      <p>Sabbura is the Arabic word for a blackboard.</p>
      <p>
        The classes that are always on have synthetic voices, and their learners are made up. The chalk is real: every line is
        drawn while you watch.
      </p>
      <p><RouterLink to="/check">Check a certificate</RouterLink></p>
    </footer>
  </div>
</template>

<style scoped>
.corridor {
  overflow: hidden;
  background: linear-gradient(transparent, var(--wall-deep) 100%);
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 24px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 16px var(--gap) 0;
}
header .plate {
  padding: 11px 17px;
  color: var(--line);
  font: 620 1.13rem/1.2 var(--display);
  text-decoration: none;
}
nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 22px;
}
nav a:not(.btn) {
  padding: 8px 0;
  color: var(--ink);
  text-decoration: none;
}
nav a:not(.btn):hover {
  text-decoration: underline;
}
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(72px, 9vw, 118px);
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px var(--gap) 0;
}
main > :not(.open) :deep(h2) {
  font-size: clamp(1.6rem, 1.1rem + 1.5vw, 2.25rem);
  font-weight: 600;
  letter-spacing: -0.016em;
}
main p {
  font-size: 1.0625rem;
}
.closed h1 {
  font-size: clamp(2.2rem, 0.9rem + 3.3vw, 3.7rem);
  font-weight: 640;
  line-height: 1.06;
}
.empty {
  aspect-ratio: 16 / 9;
  margin-top: 22px;
  border: 12px solid var(--wood);
  background: var(--slate);
}
.rail {
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 26px clamp(18px, 2.4vw, 34px);
  margin-top: 24px;
  padding: 9px 4px 0;
}
.rail::before {
  content: '';
  position: absolute;
  top: 0;
  left: -50vw;
  right: -50vw;
  height: 9px;
  background: linear-gradient(#d3ad7c, #b08a5e 55%, #7d5d3b);
  box-shadow: 0 3px 4px rgb(15 59 56 / 0.2);
}
.rail li {
  display: grid;
  align-content: start;
  gap: 7px;
}
.rail button {
  display: grid;
  gap: 14px;
  width: 100%;
}
.rail b {
  font: 600 1.13rem/1.25 var(--display);
}
.rail p {
  font-size: 0.9375rem;
  line-height: 1.42;
}
.rail :deep(.chart) {
  transform-origin: 50% 0;
  transition: transform 0.4s cubic-bezier(0.3, 1.8, 0.5, 1);
}
.rail button:hover :deep(.chart) {
  transform: rotate(-1.1deg);
}
.rail button:hover b {
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.18em;
}
/* The lower half of the wall has oil paint, and the doors stand on the floor. */
.doors {
  position: relative;
  display: grid;
  grid-template-columns: minmax(240px, 3fr) minmax(0, 7fr);
  gap: clamp(28px, 5vw, 76px);
}
.doors::before {
  content: '';
  position: absolute;
  z-index: 0;
  bottom: 0;
  left: -50vw;
  right: -50vw;
  height: 276px;
  border-top: 5px solid var(--line);
  background: linear-gradient(var(--low) calc(100% - 20px), var(--line) 0 calc(100% - 17px), #16403b 0);
}
.doors > * {
  position: relative;
}
.invites {
  display: grid;
  align-content: start;
  gap: 14px;
  padding-top: 12px;
}
.doors ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 4vw, 58px);
}
.doors li {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.doors li a {
  display: grid;
  gap: 16px;
  order: 2;
  margin-top: auto;
  color: var(--ink);
  text-decoration: none;
}
.doors li p {
  min-height: 6em;
  font-size: 0.9375rem;
  line-height: 1.45;
}
.doors .plate {
  padding: 11px 10px;
  font: 600 1.06rem/1.2 var(--display);
  text-align: center;
}
footer {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 60ch) auto;
  justify-content: space-between;
  gap: 10px 40px;
  padding: 26px max(var(--gap), calc((100% - 1440px) / 2 + var(--gap))) 34px;
  background: var(--low-deep);
  color: #dcebe6;
  font-size: 0.9375rem;
}
footer a {
  color: #fff;
}
@media (max-width: 1023px) {
  .rail {
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: clamp(150px, 26vw, 200px);
    margin-inline: calc(var(--gap) * -1);
    padding: 9px var(--gap) 14px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding: var(--gap);
  }
  .rail::before {
    right: auto;
    width: 1500px;
    left: 0;
  }
  .rail li {
    scroll-snap-align: start;
  }
  .doors {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 699px) {
  header {
    padding-top: 12px;
  }
  nav {
    gap: 2px 18px;
  }
  nav .btn {
    display: none;
  }
  .doors ul {
    gap: 14px;
  }
  .doors li p {
    display: none;
  }
  .doors .plate {
    padding: 10px 4px;
    font-size: 0.9375rem;
  }
  footer {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
