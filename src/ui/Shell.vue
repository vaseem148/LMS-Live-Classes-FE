<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { get } from '../lib/api';
import { leave, sessions } from '../lib/session';
import type { Site, TeachHome } from '../lib/types';
import Icon from './Icon.vue';
import type { IconName } from './icons';
import Sign from './Sign.vue';

const PLACES: Record<Site, { name: string; ways: [to: string, icon: IconName, text: string][] }> = {
  learn: {
    name: 'Learning',
    ways: [
      ['/learn', 'today', 'Today'],
      ['/learn/review', 'again', 'Review'],
      ['/learn/certificates', 'certificate', 'Certificates'],
    ],
  },
  teach: { name: 'Teaching', ways: [['/teach', 'today', 'Today']] },
  office: {
    name: 'Office',
    ways: [
      ['/office', 'today', 'Today'],
      ['/office/people', 'people', 'People'],
      ['/office/courses', 'book', 'Courses'],
      ['/office/week', 'calendar', 'Timetable'],
      ['/office/certificates', 'certificate', 'Certificates'],
    ],
  },
};
const [route, router] = [useRoute(), useRouter()];
const site = computed(() => route.meta.site!);
const place = computed(() => PLACES[site.value]);
const session = computed(() => sessions[site.value]);
/** Teachers have their courses at hand. */
const courses = ref<TeachHome['courses']>([]);
watch(
  () => site.value === 'teach' && !!session.value && !session.value.me.fresh,
  (teaches) =>
    teaches &&
    get<TeachHome>('/api/teach/home').then(
      (home) => (courses.value = home.courses),
      () => {},
    ),
  { immediate: true },
);

async function out(): Promise<void> {
  await leave(site.value);
  await router.push(session.value?.school.practice ? '/practice' : `/${site.value}/enter`);
}
const here = (to: string) => route.path === to || (to !== `/${site.value}` && route.path.startsWith(to));
</script>

<template>
  <a class="skip" href="#main">Go to the page</a>
  <div class="shell">
    <header class="side">
      <RouterLink :to="`/${site}`" class="plate name">
        <b>{{ session?.school.name ?? 'Sabbura' }}</b>
        <span>{{ place.name }}</span>
      </RouterLink>
      <nav :aria-label="place.name">
        <RouterLink
          v-for="[to, icon, text] in place.ways"
          :key="to"
          :to="to"
          class="way"
          :class="{ here: here(to) }"
          :aria-current="here(to) ? 'page' : undefined"
        >
          <Icon :name="icon" />{{ text }}
        </RouterLink>
        <template v-if="site === 'teach'">
          <RouterLink
            v-for="{ id, title } in courses"
            :key="id"
            :to="`/teach/courses/${id}`"
            class="way"
            :class="{ here: here(`/teach/courses/${id}`) }"
            :aria-current="here(`/teach/courses/${id}`) ? 'page' : undefined"
          >
            <Icon name="book" /><span>{{ title }}</span>
          </RouterLink>
        </template>
      </nav>
      <div v-if="session" class="low dark">
        <RouterLink v-if="session.school.practice" to="/practice" class="practice">Practice school. Try another door</RouterLink>
        <div class="who">
          <Sign :name="session.me.sign" :size="38" />
          <RouterLink :to="`/${site}/password`" class="me" :title="`${session.me.login}: change the password`">{{
            session.me.name
          }}</RouterLink>
          <button type="button" class="leave" aria-label="Sign out" title="Sign out" @click="out"><Icon name="out" /></button>
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1">
      <RouterView :key="route.path" />
    </main>
  </div>
</template>

<style scoped>
.skip {
  position: absolute;
  z-index: 70;
  top: -60px;
  left: 12px;
  padding: 10px 14px;
  background: var(--paper);
}
.skip:focus {
  top: 12px;
}
.shell {
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  min-height: 100vh;
}
/* The wall of a corridor. Down to the height of a child it is painted, so that it can be wiped. */
.side {
  --paint: 132px;
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding: 20px 16px 0;
  background: linear-gradient(
    var(--wall-deep) calc(100% - var(--paint) - 4px),
    var(--line) 0 calc(100% - var(--paint)),
    var(--low) 0
  );
}
.name {
  display: grid;
  gap: 2px;
  padding: 15px 16px 14px;
  color: var(--line);
  text-decoration: none;
}
.name b {
  font: 620 1.13rem/1.15 var(--display);
  letter-spacing: -0.012em;
}
.name span {
  font-size: var(--small);
}
nav {
  display: grid;
  gap: 4px;
  margin-top: 22px;
}
.way {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 44px;
  padding: 0 13px;
  border-radius: 7px;
  color: var(--line);
  font-weight: 550;
  line-height: 1.25;
  text-decoration: none;
}
.way:hover {
  background: rgb(255 255 255 / 0.45);
}
.way.here {
  background: var(--paper);
  box-shadow: 0 1px 2px rgb(15 59 56 / 0.2);
}
.low {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  height: var(--paint);
  margin-top: auto;
  color: #fff;
}
.practice {
  color: #cfe5de;
  font-size: var(--small);
}
.who {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}
.me {
  color: #fff;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
}
.me:hover {
  text-decoration: underline;
}
.leave {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 6px;
}
.leave:hover {
  background: rgb(255 255 255 / 0.14);
}
main {
  min-width: 0;
  padding: 30px var(--gap) 56px;
  outline: 0;
}

@media (max-width: 899px) {
  .shell {
    display: block;
    padding-bottom: calc(62px + env(safe-area-inset-bottom));
  }
  .side {
    position: static;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    height: auto;
    padding: 10px 14px;
    background: var(--wall-deep);
  }
  .name {
    justify-self: start;
    grid-template-columns: auto auto;
    align-items: baseline;
    gap: 8px;
    padding: 10px 13px;
  }
  .name b {
    font-size: 1rem;
  }
  .low {
    height: auto;
    margin: 0;
    color: var(--line);
  }
  .practice,
  .me {
    display: none;
  }
  .leave:hover {
    background: rgb(255 255 255 / 0.5);
  }
  nav {
    position: fixed;
    z-index: 30;
    inset: auto 0 0;
    display: flex;
    justify-content: space-around;
    gap: 0;
    margin: 0;
    padding: 4px 4px calc(4px + env(safe-area-inset-bottom));
    border-top: 4px solid var(--line);
    background: var(--low);
  }
  .way {
    flex: 1;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    min-height: 50px;
    padding: 0 2px;
    color: #fff;
    font-size: 0.75rem;
  }
  .way span {
    overflow: hidden;
    max-width: 28vw;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .way:hover {
    background: none;
  }
  .way.here {
    background: rgb(255 255 255 / 0.16);
    box-shadow: none;
  }
  main {
    padding: 20px var(--gap) 40px;
  }
}
@media print {
  .side,
  .skip {
    display: none;
  }
  .shell {
    display: block;
  }
}
</style>
